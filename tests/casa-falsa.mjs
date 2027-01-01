// O depósito da casa compartilhada (servidor/casa.js) rodando no Node, com o SQLite do Node.
import { DatabaseSync } from 'node:sqlite';
import { Casa, atenderCasa } from '../servidor/casa.js';

export function ligarCasa() {
  const banco = new DatabaseSync(':memory:');
  const caixa = new Casa({ storage: { sql: { exec: (comando, ...v) => { const c = banco.prepare(comando); return /^SELECT/.test(comando) ? c.all(...v) : (c.run(...v), []); } } } });
  const env = { CASA: { idFromName: (n) => n, get: () => ({ fetch: (u, o) => caixa.fetch(new Request(u, o)) }) } };
  let relogio = Date.UTC(2026, 11, 31, 15);
  /** Como a pessoa `uid` faria: { status, ...resposta }. */
  const pedir = async (uid, corpo, { mes = '2026-12', agora = relogio += 1000 } = {}) => {
    const r = await atenderCasa(new Request(`https://x/casa?mes=${mes}`, corpo ? { method: 'POST', body: JSON.stringify({ mes, ...corpo }) } : {}), env, { sub: uid }, agora);
    return { status: r.status, ...await r.json() };
  };
  return { env, pedir, linhas: (t) => banco.prepare(`SELECT * FROM ${t}`).all() };
}
