// O depósito dos recados (servidor/recados.js) rodando no Node, com o SQLite do Node.
import { DatabaseSync } from 'node:sqlite';
import { Recados, atenderRecados } from '../servidor/recados.js';

export function ligarRecados({ dono = '' } = {}) {
  const banco = new DatabaseSync(':memory:');
  const pedidos = [];
  const caixa = new Recados({ storage: { sql: { exec: (comando, ...v) => { const c = banco.prepare(comando); return /^SELECT/.test(comando) ? c.all(...v) : (c.run(...v), []); } } } });
  const env = { DONO: dono, RECADOS: { idFromName: (n) => n, get: () => ({ fetch: (u, o) => { pedidos.push(o.body); return caixa.fetch(new Request(u, o)); } }) } };
  return {
    env, pedidos,
    pedir: (cracha, method, corpo, caminho = '', agora) => atenderRecados(new Request(`https://x/recados${caminho}`, { method, body: corpo && JSON.stringify(corpo) }), env, cracha, agora),
    linhas: () => banco.prepare('SELECT * FROM recados').all(),
  };
}
