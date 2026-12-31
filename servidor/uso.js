// A contagem de uso do app, anônima: só o dia, o nome do evento (de uma lista fechada,
// app/js/motor/uso.js) e quantas vezes. O id e o e-mail de quem mandou não chegam ao depósito.
//
//   POST /uso                  soma os números ({ eventos: { nome: n } })
//   GET  /uso/totais?dias=7    só o dono do app: { totais, teste }
// O que o próprio dono manda vai à parte ("teste"), para não sujar os números.
import { limparEventos } from '../app/js/motor/uso.js';
import { ehDono } from './dono.js';

const MAXIMO = 6000, GUARDA = 90; // letras por envio; dias guardados
const responder = (dados, status = 200) => Response.json(dados, { status, headers: { 'Cache-Control': 'no-store' } });
/** O dia no horário de Brasília, `atras` dias antes: AAAA-MM-DD. */
export const diaDe = (agora, atras = 0) => new Date(agora - 3 * 36e5 - atras * 864e5).toISOString().slice(0, 10);

const falar = async (env, corpo) => {
  const r = await env.USO.get(env.USO.idFromName('geral')).fetch('https://uso/', { method: 'POST', body: JSON.stringify(corpo) });
  if (!r.ok) throw new Error('uso');
  return r.json();
};

/** `cracha`: já conferido por servidor/app.js. */
export async function atenderUso(pedido, env, cracha) {
  const url = new URL(pedido.url), totais = url.pathname.endsWith('/totais');
  if (pedido.method !== (totais ? 'GET' : 'POST')) return responder({ erro: 'metodo' }, 405);
  const dono = ehDono(env, cracha);
  try {
    if (totais) {
      if (!dono) return responder({ erro: 'dono' }, 403);
      const dias = url.searchParams.get('dias') === '30' ? 30 : 7;
      return responder(await falar(env, { acao: 'totais', desde: diaDe(Date.now(), dias - 1) }));
    }
    const cru = await pedido.text();
    if (cru.length > MAXIMO) return responder({ erro: 'grande' }, 413);
    let eventos;
    try { eventos = limparEventos(JSON.parse(cru).eventos); } catch { return responder({ erro: 'formato' }, 400); }
    await falar(env, { acao: 'somar', eventos, teste: dono ? 1 : 0, dia: diaDe(Date.now()), velho: diaDe(Date.now(), GUARDA) });
    return responder({ ok: true });
  } catch { return responder({ erro: 'uso' }, 502); }
}

/** O depósito (Durable Object com SQLite), um só para o app inteiro. */
export class Uso {
  constructor(estado) {
    this.guarda = estado.storage;
    this.sql = estado.storage.sql;
    this.sql.exec('CREATE TABLE IF NOT EXISTS uso (dia TEXT NOT NULL, teste INTEGER NOT NULL, evento TEXT NOT NULL, n INTEGER NOT NULL, PRIMARY KEY (dia, teste, evento))');
  }

  async fetch(pedido) {
    const { acao, eventos, teste, dia, velho, desde } = await pedido.json();
    if (acao === 'somar') {
      this.guarda.transactionSync(() => {
        this.sql.exec('DELETE FROM uso WHERE dia < ?', velho);
        for (const [evento, n] of Object.entries(eventos)) this.sql.exec('INSERT INTO uso (dia, teste, evento, n) VALUES (?, ?, ?, ?) ON CONFLICT (dia, teste, evento) DO UPDATE SET n = n + excluded.n', dia, teste, evento, n);
      });
      return Response.json({ ok: true });
    }
    const somas = { totais: {}, teste: {} };
    for (const l of this.sql.exec('SELECT teste, evento, SUM(n) AS n FROM uso WHERE dia >= ? GROUP BY teste, evento', desde)) somas[l.teste ? 'teste' : 'totais'][l.evento] = l.n;
    return Response.json(somas);
  }
}
