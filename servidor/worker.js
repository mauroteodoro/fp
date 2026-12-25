// O servidor do Varde (Cloudflare Workers, plano grátis). O app Atalhos manda para cá
// a notificação do banco; daqui ela vai para a caixa da pessoa no Firestore, como
// sempre foi, e o iPhone recebe um aviso que põe o número no ícone do Varde.
//
//   POST /{uid}/{chave}            do Atalhos: guarda na caixa e avisa os aparelhos
//   POST /{uid}/{chave}/aparelho   do Varde: este aparelho quer receber o número
//   POST /{uid}/{chave}/sair       do Varde: este aparelho não quer mais
//   POST /{uid}/{chave}/visto      do Varde: quantos movimentos faltam confirmar
//   POST /{uid}/{chave}/estado     do Varde: quando o atalho mandou algo pela última vez
//   GET  /chave                    a chave pública com que os avisos são assinados
//
// Nada do banco fica guardado aqui: só os aparelhos, a contagem e a hora do último
// envio. Quem confere a chave da pessoa é a regra do Firestore (firestore-caixa.rules):
// se ela recusar, ninguém é avisado. Como publicar: servidor/LEIA-ME.md.
import { DurableObject } from 'cloudflare:workers';
import { APP, ENDERECOS, ehMovimento, ehTeste, avisoDe, corpoDaCaixa, cifrar, assinar, novaChave } from './aviso.js';

const CAIXA = 'https://firestore.googleapis.com/v1/projects/financas-pessoais-mauro/databases/(default)/documents/caixa';
const DE_ANTES = 'https://mauroteodoro.github.io'; // aparelho cadastrado antes de o app mudar de endereço
const CAMINHO = /^\/([A-Za-z0-9]{6,128})\/([a-z0-9]{32})(?:\/(aparelho|sair|visto|estado))?$/;
// só os serviços de aviso dos próprios navegadores
const DESTINOS = /^https:\/\/(?:[a-z0-9-]+\.)*(?:push\.apple\.com|fcm\.googleapis\.com|push\.services\.mozilla\.com|notify\.windows\.com)\//;
const MAXIMO = 4096;
const APARELHOS = 5;

const cors = { 'Access-Control-Allow-Headers': 'Content-Type', 'Access-Control-Allow-Methods': 'GET, POST', 'Access-Control-Max-Age': '86400', Vary: 'Origin' };
const json = (v, status = 200) => Response.json(v, { status, headers: cors });

export default {
  async fetch(pedido, env, ctx) {
    const origem = pedido.headers.get('Origin');
    const r = await responder(pedido, env, ctx, origem);
    r.headers.set('Access-Control-Allow-Origin', Object.hasOwn(ENDERECOS, origem) ? origem : new URL(APP).origin);
    return r;
  },
};

async function responder(pedido, env, ctx, origem) {
  if (pedido.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
  const { pathname } = new URL(pedido.url);
  if (pedido.method === 'GET' && pathname === '/chave') return json({ chave: (await cofre(env).chaves()).publica });
  const [, uid, chave, acao] = pathname.match(CAMINHO) || [];
  if (!uid || pedido.method !== 'POST') return json({ erro: 'não existe' }, 404);
  const corpo = await pedido.text();
  if (corpo.length > MAXIMO) return json({ erro: 'grande demais' }, 413);
  const pessoa = env.PESSOA.getByName(`${uid}/${chave}`);

  if (!acao) {
    const r = await fetch(`${CAIXA}/${uid}/${chave}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: corpoDaCaixa(corpo) });
    const resposta = await r.text();
    if (r.ok) {
      let texto = '';
      try { texto = JSON.parse(resposta).fields.texto.stringValue; } catch { /* sem texto, sem aviso */ }
      ctx.waitUntil(cofre(env).chaves().then((chaves) => (ehTeste(texto) ? null : pessoa.chegou(ehMovimento(texto), chaves))));
    }
    return new Response(resposta, { status: r.status, headers: { ...cors, 'Content-Type': 'application/json' } });
  }
  let dados;
  try { dados = JSON.parse(corpo); } catch { return json({ erro: 'não entendi' }, 400); }
  if (acao === 'visto') { await pessoa.visto(Number(dados?.n)); return json({ ok: true }); }
  if (acao === 'estado') return json({ ultimo: await pessoa.ultimoEnvio() });
  if (acao === 'sair') { await pessoa.sair(String(dados?.endpoint)); return json({ ok: true }); }
  const { endpoint, keys } = dados || {};
  if (typeof endpoint !== 'string' || !DESTINOS.test(endpoint) || !/^[\w-]{87}=?$/.test(keys?.p256dh) || !/^[\w-]{22}=*$/.test(keys?.auth)) return json({ erro: 'aparelho inválido' }, 400);
  return json(await pessoa.aparelho({ endpoint, p256dh: keys.p256dh, auth: keys.auth, origem: Object.hasOwn(ENDERECOS, origem) ? origem : null }));
}

const cofre = (env) => env.PESSOA.getByName('cofre');

/** Um por pessoa (uid/chave), mais o "cofre", que cria e guarda as chaves de assinatura. */
export class Pessoa extends DurableObject {
  async chaves() {
    let c = await this.ctx.storage.get('chaves');
    if (!c) { c = await novaChave(); await this.ctx.storage.put('chaves', c); }
    return c;
  }

  async aparelho(novo) {
    const lista = (await this.ctx.storage.get('aparelhos') || []).filter((a) => a.endpoint !== novo.endpoint);
    await this.ctx.storage.put('aparelhos', [...lista, novo].slice(-APARELHOS));
    return { ok: true, ultimo: await this.ultimoEnvio() };
  }

  async ultimoEnvio() {
    return await this.ctx.storage.get('ultimo') || null;
  }

  async sair(endpoint) {
    await this.ctx.storage.put('aparelhos', (await this.ctx.storage.get('aparelhos') || []).filter((a) => a.endpoint !== endpoint));
  }

  async visto(n) {
    if (Number.isInteger(n) && n >= 0 && n < 1000) await this.ctx.storage.put('faltam', n);
  }

  async chegou(conta, chaves) {
    await this.ctx.storage.put('ultimo', Date.now());
    const aparelhos = await this.ctx.storage.get('aparelhos') || [];
    if (!conta || !aparelhos.length) return;
    const n = (await this.ctx.storage.get('faltam') || 0) + 1;
    await this.ctx.storage.put('faltam', n);
    const mortos = [];
    await Promise.all(aparelhos.map(async (a) => {
      try {
        const r = await fetch(a.endpoint, {
          method: 'POST',
          headers: { Authorization: await assinar(a.endpoint, chaves), 'Content-Encoding': 'aes128gcm', 'Content-Type': 'application/octet-stream', TTL: '86400', Urgency: 'high' },
          body: await cifrar(JSON.stringify(avisoDe(n, ENDERECOS[a.origem || DE_ANTES])), a),
        });
        if (r.status === 404 || r.status === 410) mortos.push(a.endpoint);
        else if (!r.ok) console.warn('aviso recusado', r.status, await r.text());
      } catch (e) { console.warn('aviso não saiu', e.message); }
    }));
    for (const e of mortos) await this.sair(e);
  }
}
