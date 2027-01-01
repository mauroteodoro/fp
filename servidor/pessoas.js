// Quem usa o Vard. Todo mundo vê quantas pessoas são; só o dono do app (o e-mail do
// segredo DONO, conferido aqui, no crachá assinado pelo Google) vê quem são e pode
// congelar ou apagar um acesso. Nada fica guardado neste servidor: tudo vem do login do
// Firebase na hora. As finanças de ninguém passam por aqui.
//
//   GET  /pessoas           { total, novas, lugar, desde, dono }
//   GET  /pessoas/lista     só o dono: nome, e-mail, cadastro e último uso de cada um
//   POST /pessoas/congelar  só o dono: { uid, congelar }
//   POST /pessoas/apagar    só o dono: { uid, email }, e só quem está congelado há ESPERA dias
import { administrador } from './firebase.js';
import { cota } from './cota.js';
import { esquecerRespostas } from './pesquisa.js';
import { ehDono } from './dono.js';
import { esquecerDaCasa } from './casa.js';

export const ESPERA = 7; // dias entre congelar e poder apagar
const DIA = 864e5;
const VALE = 60 * 1000; // a contagem é refeita no máximo uma vez por minuto

const responder = (dados, status = 200) => Response.json(dados, { status, headers: { 'Cache-Control': 'no-store' } });
const minusculo = (t) => String(t || '').trim().toLowerCase();

/** Os recados presos ao cadastro no Firebase; aqui, só desde quando está congelado. */
const recados = (u) => { try { return JSON.parse(u.customAttributes || '{}') || {}; } catch { return {}; } };
const congeladaEm = (u) => (u.disabled ? Number(recados(u).congelada) || null : null);
const criada = (u) => Number(u.createdAt) || 0;

/** O que qualquer pessoa vê. Quem está congelado não conta. */
export function resumo(usuarios, uid, agora = Date.now()) {
  const ativos = usuarios.filter((u) => !u.disabled).sort((a, b) => criada(a) - criada(b));
  const i = ativos.findIndex((u) => u.localId === uid);
  return {
    total: ativos.length,
    novas: ativos.filter((u) => agora - criada(u) < 30 * DIA).length,
    lugar: i + 1 || null,
    desde: i < 0 ? null : criada(ativos[i]),
  };
}

/** Uma linha do controle do dono: só o que é do cadastro. */
export const pessoa = (u, dono) => ({
  uid: u.localId,
  nome: u.displayName || u.providerUserInfo?.find((p) => p.displayName)?.displayName || '',
  email: u.email || '',
  confirmado: !!u.emailVerified,
  entra: (u.providerUserInfo || []).map((p) => ({ 'google.com': 'google', password: 'senha' })[p.providerId]).filter(Boolean),
  criada: criada(u),
  usou: Math.max(Date.parse(u.lastRefreshAt) || 0, Number(u.lastLoginAt) || 0),
  congelada: !!u.disabled,
  congeladaEm: congeladaEm(u),
  eu: u.localId === dono,
});

let guardada = null; // { quando, usuarios }
/** Só para os testes. */
export const esquecerContagem = () => { guardada = null; };

async function congelar(admin, alvo, sim) {
  const { congelada, ...outros } = recados(alvo);
  await admin.mudar(alvo.localId, { disableUser: sim, customAttributes: JSON.stringify(sim ? { ...outros, congelada: congeladaEm(alvo) || Date.now() } : outros) });
  return { ok: true };
}

async function apagar(admin, env, alvo, email) {
  if (!alvo.email || minusculo(email) !== minusculo(alvo.email)) return responder({ erro: 'email' }, 400);
  const desde = congeladaEm(alvo);
  if (!desde || Date.now() - desde < ESPERA * DIA) return responder({ erro: 'espera' }, 409);
  const uid = alvo.localId;
  // o acesso sai por último: se algo falhar antes, a pessoa continua na lista e dá para repetir
  for (const caminho of [`caixa/${uid}`, `userData/${uid}`]) if (!await admin.apagarTudo(caminho)) return responder({ falta: true });
  await esquecerRespostas(env, uid);
  await cota(env, uid, 'esquecer');
  await esquecerDaCasa(env, uid);
  await admin.apagarAcesso(uid);
  return responder({ ok: true });
}

/** `cracha`: já conferido por servidor/app.js. */
export async function atenderPessoas(pedido, env, cracha, projeto) {
  const acao = new URL(pedido.url).pathname.split('/')[2] || '';
  const dono = ehDono(env, cracha);
  if (acao && !dono) return responder({ erro: 'dono' }, 403);
  if (pedido.method !== (['', 'lista'].includes(acao) ? 'GET' : 'POST')) return responder({ erro: 'metodo' }, 405);
  try {
    const admin = administrador(env, projeto);
    if (!acao) {
      if (!guardada || Date.now() - guardada.quando > VALE || !guardada.usuarios.some((u) => u.localId === cracha.sub)) {
        // só o que a contagem usa: nome e e-mail não ficam na memória
        const usuarios = (await admin.listar()).map(({ localId, createdAt, disabled }) => ({ localId, createdAt, disabled }));
        guardada = { quando: Date.now(), usuarios };
      }
      return responder({ ...resumo(guardada.usuarios, cracha.sub), dono });
    }
    if (acao === 'lista') {
      const pessoas = (await admin.listar()).map((u) => pessoa(u, cracha.sub)).sort((a, b) => b.criada - a.criada);
      return responder({ pessoas, espera: ESPERA });
    }
    let corpo;
    try { corpo = JSON.parse(await pedido.text()); } catch { corpo = null; }
    const uid = corpo?.uid;
    if (typeof uid !== 'string' || !/^[A-Za-z0-9_-]{1,128}$/.test(uid)) return responder({ erro: 'formato' }, 400);
    if (acao === 'congelar' && typeof corpo.congelar !== 'boolean') return responder({ erro: 'formato' }, 400);
    const alvo = await admin.achar(uid);
    if (!alvo) return responder({ erro: 'sumiu' }, 404);
    if (uid === cracha.sub || minusculo(alvo.email) === minusculo(env.DONO)) return responder({ erro: 'voce' }, 400);
    guardada = null;
    return acao === 'congelar' ? responder(await congelar(admin, alvo, corpo.congelar)) : await apagar(admin, env, alvo, corpo.email);
  } catch (e) {
    console.warn('pessoas', e?.codigo || String(e?.name || 'erro')); // nada de quem é vai para os registros
    // sem a chave (ou com ela errada) o dono precisa saber o que fazer; os outros, só que não deu
    return responder({ erro: e?.codigo === 'chave' ? 'chave' : 'google', dono }, 503);
  }
}
