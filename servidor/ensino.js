// As perguntas que o app não entendeu, para o dono ensinar o app. Só chega o que a pessoa
// autorizou e mandou depois de ver (app/js/telas/ensinar.js), já sem nomes nem valores; os
// números são tirados de novo aqui. É preciso ter conta para mandar, mas o id e o e-mail nem
// chegam ao depósito. Fica a semana, sem dia nem hora, e tudo some em até 90 dias.
//
//   POST /ensino          manda as perguntas ({ perguntas: [texto] })
//   GET  /ensino          só o dono: { perguntas: [{ id, semana, texto }] }
//   POST /ensino/apagar   só o dono: { id } ou { tudo: true }
import { semNumeros } from '../app/js/motor/mascara-numeros.js';
import { ehDono } from './dono.js';
import { semanaDe } from './recados.js';

export const POR_VEZ = 20, LETRAS = 200, POR_DIA = 60, CABEM = 5000, GUARDA = 90; // perguntas, letras, por conta, ao todo, dias
const DIA = 864e5;

const responder = (dados, status = 200) => Response.json(dados, { status, headers: { 'Cache-Control': 'no-store' } });
const falar = async (env, corpo) => {
  const r = await env.ENSINO.get(env.ENSINO.idFromName('geral')).fetch('https://ensino/', { method: 'POST', body: JSON.stringify(corpo) });
  if (!r.ok) throw new Error('ensino');
  return r.json();
};

// quantas cada conta mandou hoje: só na memória do servidor, sem ligação com o texto
let dia = '', mandadas = new Map();
function passouDoDia(uid, quantas, agora) {
  const hoje = new Date(agora - 3 * 36e5).toISOString().slice(0, 10);
  if (hoje !== dia) { dia = hoje; mandadas = new Map(); }
  const n = (mandadas.get(uid) || 0) + quantas;
  if (n > POR_DIA) return true;
  mandadas.set(uid, n);
  return false;
}

/** `cracha`: já conferido por servidor/app.js. */
export async function atenderEnsino(pedido, env, cracha, agora = Date.now()) {
  const apagar = new URL(pedido.url).pathname.endsWith('/apagar');
  const mandar = !apagar && pedido.method === 'POST';
  if (!mandar && pedido.method !== (apagar ? 'POST' : 'GET')) return responder({ erro: 'metodo' }, 405);
  if (!mandar && !ehDono(env, cracha)) return responder({ erro: 'dono' }, 403);
  let corpo = {};
  if (pedido.method === 'POST') {
    const cru = await pedido.text();
    if (cru.length > POR_VEZ * LETRAS * 7) return responder({ erro: 'grande' }, 413);
    try { corpo = JSON.parse(cru) || {}; } catch { return responder({ erro: 'formato' }, 400); }
  }
  try {
    if (mandar) {
      const { perguntas } = corpo;
      if (!Array.isArray(perguntas) || !perguntas.length || perguntas.length > POR_VEZ || perguntas.some((p) => typeof p !== 'string' || !p.trim() || p.length > LETRAS)) return responder({ erro: 'formato' }, 400);
      if (passouDoDia(cracha.sub, perguntas.length, agora)) return responder({ erro: 'muitos' }, 429);
      // cada uma com o seu código: nada diz quais vieram juntas
      const novas = perguntas.map((p) => ({ id: crypto.randomUUID(), texto: semNumeros(p).slice(0, LETRAS) }));
      const r = await falar(env, { acao: 'guardar', novas, semana: semanaDe(agora), agora });
      return r.cheio ? responder({ erro: 'cheio' }, 503) : responder({ ok: true });
    }
    if (!apagar) return responder(await falar(env, { acao: 'listar', agora }));
    if (corpo.tudo !== true && typeof corpo.id !== 'string') return responder({ erro: 'formato' }, 400);
    return responder(await falar(env, { acao: 'apagar', id: corpo.tudo === true ? '' : corpo.id, tudo: corpo.tudo === true }));
  } catch (e) {
    console.warn('ensino', String(e?.name || 'erro')); // nada do que foi escrito vai para os registros
    return responder({ erro: 'ensino' }, 502);
  }
}

/** O depósito das perguntas (Durable Object com SQLite), um só para o app inteiro. */
export class Ensino {
  constructor(estado) {
    this.guarda = estado.storage;
    this.sql = estado.storage.sql;
    // sem a ordem de chegada (WITHOUT ROWID), pelo mesmo motivo da semana
    this.sql.exec('CREATE TABLE IF NOT EXISTS perguntas (id TEXT PRIMARY KEY, semana TEXT NOT NULL, texto TEXT NOT NULL) WITHOUT ROWID');
  }

  /** Conta do começo da semana, para nenhuma passar dos 90 dias. */
  limpar(agora) { this.sql.exec('DELETE FROM perguntas WHERE semana <= ?', new Date(agora - 3 * 36e5 - (GUARDA - 1) * DIA).toISOString().slice(0, 10)); }
  quantas() { return [...this.sql.exec('SELECT COUNT(*) AS n FROM perguntas')][0].n; }

  /** Uma vez por dia, enquanto houver alguma: o prazo vale mesmo sem ninguém abrir a lista. */
  async alarm(agora = Date.now()) {
    this.limpar(typeof agora === 'number' ? agora : Date.now());
    if (this.quantas()) await this.guarda.setAlarm(Date.now() + DIA);
  }

  async fetch(pedido) {
    const { acao, id, tudo, novas, semana, agora } = await pedido.json();
    if (acao === 'apagar') {
      if (tudo) this.sql.exec('DELETE FROM perguntas'); else this.sql.exec('DELETE FROM perguntas WHERE id = ?', id);
      return Response.json({ ok: true });
    }
    this.limpar(agora);
    if (acao === 'listar') return Response.json({ perguntas: [...this.sql.exec('SELECT id, semana, texto FROM perguntas ORDER BY semana DESC, id')] });
    if (this.quantas() + novas.length > CABEM) return Response.json({ cheio: true });
    for (const n of novas) this.sql.exec('INSERT INTO perguntas (id, semana, texto) VALUES (?, ?, ?)', n.id, semana, n.texto);
    if (await this.guarda.getAlarm() === null) await this.guarda.setAlarm(Date.now() + DIA);
    return Response.json({ ok: true });
  }
}
