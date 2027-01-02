// O depósito das perguntas para ensinar o app (servidor/ensino.js) no Node, com o SQLite do Node.
import { DatabaseSync } from 'node:sqlite';
import { Ensino, atenderEnsino } from '../servidor/ensino.js';

export function ligarEnsino({ dono = '' } = {}) {
  const banco = new DatabaseSync(':memory:');
  const pedidos = [];
  let alarme = null;
  const storage = {
    sql: { exec: (comando, ...v) => { const c = banco.prepare(comando); return /^SELECT/.test(comando) ? c.all(...v) : (c.run(...v), []); } },
    getAlarm: async () => alarme, setAlarm: async (q) => { alarme = q; },
  };
  const caixa = new Ensino({ storage });
  const env = { DONO: dono, ENSINO: { idFromName: (n) => n, get: () => ({ fetch: (u, o) => { pedidos.push(o.body); return caixa.fetch(new Request(u, o)); } }) } };
  return {
    env, pedidos, caixa, alarme: () => alarme,
    pedir: (cracha, method, corpo, caminho = '', agora) => atenderEnsino(new Request(`https://x/ensino${caminho}`, { method, body: corpo && JSON.stringify(corpo) }), env, cracha, agora),
    linhas: () => banco.prepare('SELECT * FROM perguntas').all(),
  };
}
