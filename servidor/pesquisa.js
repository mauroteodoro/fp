// A pesquisa de público (opcional), guardada longe das contas do Vard. Cada resposta
// é uma linha solta: o código dela sai de uma conta com um segredo deste servidor, o id
// da pessoa e a pergunta. Assim não há nome, e-mail, id nem hora, e as respostas da
// mesma pessoa não aparecem ligadas umas às outras; mas ela consegue rever, mudar e
// retirar as suas de qualquer aparelho.
//
//   GET    /pesquisa          as respostas de quem pede ({ respostas, dono })
//   PUT    /pesquisa          troca as respostas (exige { aceito: true })
//   DELETE /pesquisa          retira tudo (também ao apagar a conta)
//   GET    /pesquisa/totais   só o dono do app: totais, sem grupos pequenos
import { PERGUNTAS, limparRespostas, chaveDaResposta, montarTotais } from '../app/js/motor/pesquisa.js';
import { ehDono } from './dono.js';

const MAXIMO = 2000;
const PARTICIPA = 'participa';
const CAMPOS = [PARTICIPA, ...Object.keys(PERGUNTAS)];

const responder = (dados, status = 200) => Response.json(dados, { status, headers: { 'Cache-Control': 'no-store' } });

const falar = (env, corpo) => env.PESQUISA.get(env.PESQUISA.idFromName('geral')).fetch('https://pesquisa/', { method: 'POST', body: JSON.stringify(corpo) });
/** Retira as respostas de uma conta que o dono apagou (servidor/pessoas.js). */
export async function esquecerRespostas(env, uid) {
  if (!(await falar(env, { acao: 'retirar', uid })).ok) throw new Error('pesquisa');
}

/** `cracha`: já conferido por servidor/app.js. */
export async function atenderPesquisa(pedido, env, cracha) {
  const totais = new URL(pedido.url).pathname.endsWith('/totais');
  const metodo = pedido.method;
  if (totais ? metodo !== 'GET' : !['GET', 'PUT', 'DELETE'].includes(metodo)) return responder({ erro: 'metodo' }, 405);
  const dono = ehDono(env, cracha);
  if (totais && !dono) return responder({ erro: 'dono' }, 403);
  let respostas;
  if (metodo === 'PUT') {
    const cru = await pedido.text();
    if (cru.length > MAXIMO) return responder({ erro: 'grande' }, 413);
    let corpo;
    try { corpo = JSON.parse(cru); } catch { return responder({ erro: 'formato' }, 400); }
    if (corpo?.aceito !== true) return responder({ erro: 'aceite' }, 400);
    respostas = limparRespostas(corpo.respostas);
  }
  const acao = totais ? 'totais' : { GET: 'ler', PUT: 'guardar', DELETE: 'retirar' }[metodo];
  const r = await falar(env, { acao, uid: cracha.sub, respostas });
  if (!r.ok) return responder({ erro: 'pesquisa' }, 502);
  return responder({ ...await r.json(), ...(acao === 'ler' ? { dono } : {}) });
}

const texto = (bytes) => btoa(String.fromCharCode(...new Uint8Array(bytes)));

/** O depósito das respostas (Durable Object com SQLite), um só para o app inteiro. */
export class Pesquisa {
  constructor(estado) {
    this.guarda = estado.storage;
    this.sql = estado.storage.sql;
    // sem a ordem de chegada (WITHOUT ROWID): ela ligaria as respostas de uma pessoa
    this.sql.exec('CREATE TABLE IF NOT EXISTS respostas (codigo TEXT PRIMARY KEY, campo TEXT NOT NULL, chave TEXT NOT NULL, valor TEXT NOT NULL) WITHOUT ROWID');
  }

  /** O código de cada pergunta para esta pessoa: [[campo, codigo]]. */
  async codigos(uid) {
    let segredo = await this.guarda.get('segredo');
    if (!segredo) { segredo = crypto.getRandomValues(new Uint8Array(32)); await this.guarda.put('segredo', segredo); }
    const chave = await crypto.subtle.importKey('raw', segredo, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
    return Promise.all(CAMPOS.map(async (campo) => [campo, texto(await crypto.subtle.sign('HMAC', chave, new TextEncoder().encode(`${campo}:${uid}`)))]));
  }

  async fetch(pedido) {
    const { acao, uid, respostas } = await pedido.json();
    if (acao === 'totais') {
      const [{ n }] = [...this.sql.exec('SELECT COUNT(*) AS n FROM respostas WHERE campo = ?', PARTICIPA)];
      const linhas = [...this.sql.exec('SELECT campo, chave, valor, COUNT(*) AS n FROM respostas WHERE campo <> ? GROUP BY campo, chave, valor', PARTICIPA)];
      return Response.json(montarTotais(n, linhas));
    }
    const codigos = await this.codigos(uid);
    if (acao === 'ler') {
      const achadas = codigos.flatMap(([campo, codigo]) => [...this.sql.exec('SELECT valor FROM respostas WHERE codigo = ?', codigo)].map((l) => [campo, l.valor]));
      const { [PARTICIPA]: participa, ...minhas } = Object.fromEntries(achadas);
      return Response.json({ respostas: participa ? minhas : null });
    }
    this.guarda.transactionSync(() => {
      for (const [, codigo] of codigos) this.sql.exec('DELETE FROM respostas WHERE codigo = ?', codigo);
      if (acao !== 'guardar') return;
      for (const [campo, codigo] of codigos) {
        const valor = campo === PARTICIPA ? 'sim' : respostas[campo];
        if (valor) this.sql.exec('INSERT INTO respostas (codigo, campo, chave, valor) VALUES (?, ?, ?, ?)', codigo, campo, campo === PARTICIPA ? 'sim' : chaveDaResposta(campo, valor), valor);
      }
    });
    return Response.json({ ok: true });
  }
}
