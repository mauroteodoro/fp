// Os recados: problemas e sugestões que qualquer pessoa manda e só o dono do app lê, no
// Controle da Comunidade. São anônimos de verdade: é preciso ter conta para mandar, mas o
// id e o e-mail de quem mandou nem chegam ao depósito. Fica a semana, não o dia nem a hora,
// porque o dono vê o último uso de cada conta e poderia juntar uma coisa com a outra.
//
//   POST /recados         manda um ({ tipo, texto, aparelho })
//   GET  /recados         só o dono: { recados }
//   POST /recados/mudar   só o dono: { id, acao: 'resolver' | 'reabrir' | 'apagar' }
import { ehDono } from './dono.js';

const TIPOS = ['problema', 'sugestao'];
const APARELHOS = ['iPhone', 'Android', 'Computador'];
const ACOES = ['resolver', 'reabrir', 'apagar'];
export const MAXIMO = 1000; // letras por recado
export const POR_DIA = 10; // por conta
export const CABEM = 2000; // recados guardados ao todo

const responder = (dados, status = 200) => Response.json(dados, { status, headers: { 'Cache-Control': 'no-store' } });
const falar = async (env, corpo) => {
  const r = await env.RECADOS.get(env.RECADOS.idFromName('geral')).fetch('https://recados/', { method: 'POST', body: JSON.stringify(corpo) });
  if (!r.ok) throw new Error('recados');
  return r.json();
};

/** A segunda-feira da semana, no horário de Brasília: AAAA-MM-DD. */
export function semanaDe(agora) {
  const d = new Date(agora - 3 * 36e5);
  d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7));
  return d.toISOString().slice(0, 10);
}

// quantos cada conta mandou hoje: só na memória do servidor, sem ligação com o que foi escrito
let dia = '', mandados = new Map();
function passouDoDia(uid, agora) {
  const hoje = new Date(agora - 3 * 36e5).toISOString().slice(0, 10);
  if (hoje !== dia) { dia = hoje; mandados = new Map(); }
  const n = (mandados.get(uid) || 0) + 1;
  mandados.set(uid, n);
  return n > POR_DIA;
}

/** `cracha`: já conferido por servidor/app.js. */
export async function atenderRecados(pedido, env, cracha, agora = Date.now()) {
  const mudar = new URL(pedido.url).pathname.endsWith('/mudar');
  const mandar = !mudar && pedido.method === 'POST';
  if (!mandar && pedido.method !== (mudar ? 'POST' : 'GET')) return responder({ erro: 'metodo' }, 405);
  if (!mandar && !ehDono(env, cracha)) return responder({ erro: 'dono' }, 403);
  let corpo = {};
  if (pedido.method === 'POST') {
    const cru = await pedido.text();
    if (cru.length > MAXIMO * 7) return responder({ erro: 'grande' }, 413); // folga para acentos e quebras de linha
    try { corpo = JSON.parse(cru) || {}; } catch { return responder({ erro: 'formato' }, 400); }
  }
  try {
    if (mandar) {
      const texto = typeof corpo.texto === 'string' ? corpo.texto.trim() : '';
      if (!TIPOS.includes(corpo.tipo) || !texto) return responder({ erro: 'formato' }, 400);
      if (texto.length > MAXIMO) return responder({ erro: 'grande' }, 413);
      if (passouDoDia(cracha.sub, agora)) return responder({ erro: 'muitos' }, 429);
      const aparelho = APARELHOS.includes(corpo.aparelho) ? corpo.aparelho : '';
      const r = await falar(env, { acao: 'guardar', recado: { id: crypto.randomUUID(), semana: semanaDe(agora), tipo: corpo.tipo, texto, aparelho } });
      return r.cheio ? responder({ erro: 'cheio' }, 503) : responder({ ok: true });
    }
    if (!mudar) return responder(await falar(env, { acao: 'listar' }));
    if (!ACOES.includes(corpo.acao) || typeof corpo.id !== 'string') return responder({ erro: 'formato' }, 400);
    return responder(await falar(env, { acao: corpo.acao, id: corpo.id }));
  } catch (e) {
    console.warn('recados', String(e?.name || 'erro')); // nada do que foi escrito vai para os registros
    return responder({ erro: 'recados' }, 502);
  }
}

/** O depósito dos recados (Durable Object com SQLite), um só para o app inteiro. */
export class Recados {
  constructor(estado) {
    this.sql = estado.storage.sql;
    // sem a ordem de chegada (WITHOUT ROWID), pelo mesmo motivo da semana
    this.sql.exec('CREATE TABLE IF NOT EXISTS recados (id TEXT PRIMARY KEY, semana TEXT NOT NULL, tipo TEXT NOT NULL, texto TEXT NOT NULL, aparelho TEXT NOT NULL, resolvido INTEGER NOT NULL DEFAULT 0) WITHOUT ROWID');
  }

  async fetch(pedido) {
    const { acao, id, recado } = await pedido.json();
    if (acao === 'listar') {
      const linhas = [...this.sql.exec('SELECT id, semana, tipo, texto, aparelho, resolvido FROM recados ORDER BY semana DESC, id')];
      return Response.json({ recados: linhas.map((l) => ({ ...l, resolvido: l.resolvido === 1 })) });
    }
    if (acao === 'guardar') {
      const [{ n }] = [...this.sql.exec('SELECT COUNT(*) AS n FROM recados')];
      if (n >= CABEM) return Response.json({ cheio: true });
      this.sql.exec('INSERT INTO recados (id, semana, tipo, texto, aparelho) VALUES (?, ?, ?, ?, ?)', recado.id, recado.semana, recado.tipo, recado.texto, recado.aparelho);
    } else if (acao === 'apagar') this.sql.exec('DELETE FROM recados WHERE id = ?', id);
    else this.sql.exec('UPDATE recados SET resolvido = ? WHERE id = ?', acao === 'resolver' ? 1 : 0, id);
    return Response.json({ ok: true });
  }
}
