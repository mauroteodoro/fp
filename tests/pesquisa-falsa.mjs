// O depósito da pesquisa (servidor/pesquisa.js) rodando no Node: o mesmo código, com o
// SQLite do Node no lugar do SQLite da Cloudflare.
import { DatabaseSync } from 'node:sqlite';
import { Pesquisa, atenderPesquisa } from '../servidor/pesquisa.js';

export function ligarPesquisa({ dono = '' } = {}) {
  const banco = new DatabaseSync(':memory:');
  const chaves = new Map();
  const storage = {
    get: async (k) => chaves.get(k), put: async (k, v) => { chaves.set(k, v); }, transactionSync: (fn) => fn(),
    sql: { exec: (comando, ...valores) => { const c = banco.prepare(comando); return /^SELECT/.test(comando) ? c.all(...valores) : (c.run(...valores), []); } },
  };
  const caixa = new Pesquisa({ storage });
  const env = { DONO: dono, PESQUISA: { idFromName: (n) => n, get: () => ({ fetch: (u, o) => caixa.fetch(new Request(u, o)) }) } };
  return {
    pedir: (cracha, metodo, corpo, caminho = '') => atenderPesquisa(new Request(`https://x/pesquisa${caminho}`, { method: metodo, body: corpo && JSON.stringify(corpo) }), env, cracha),
    linhas: () => banco.prepare('SELECT * FROM respostas').all(),
  };
}
