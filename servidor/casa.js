// A casa compartilhada (rodada 4, 1.3): quem mora junto vê as despesas comuns, e só elas.
// Nada das finanças de cada um passa por aqui. Cada morador é um código próprio da casa:
// o id da conta fica só neste depósito e nunca vai para os outros. Quem sai deixa de ver
// na hora; o que lançou continua na história de quem ficou. Saiu o último, tudo é apagado.
//
//   GET  /casa?mes=AAAA-MM   a casa de quem pede, com os gastos do mês, ou { casa: null }
//   POST /casa               { acao, ... }: criar, olhar, entrar, convidar, cancelar, sair,
//                            tirar, renomear, anotar, apagar, etiqueta, semEtiqueta, esquecer
const ACOES = ['criar', 'olhar', 'entrar', 'convidar', 'cancelar', 'sair', 'tirar', 'renomear', 'anotar', 'apagar', 'etiqueta', 'semEtiqueta', 'esquecer'];
export const VALE = 7 * 864e5; // o convite, em milissegundos
export const MORADORES = 12, ETIQUETAS = 30, GASTOS = 6000;
const LETRAS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; // sem as que se confundem
const MAX_CORPO = 4000;

const responder = (dados, status = 200) => Response.json(dados, { status, headers: { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' } });
const deposito = (env) => env.CASA.get(env.CASA.idFromName('geral'));
const falar = async (env, corpo) => {
  const r = await deposito(env).fetch('https://casa/', { method: 'POST', body: JSON.stringify(corpo) });
  if (!r.ok) throw new Error('casa');
  return r.json();
};

/** Apagaram a conta: sai da casa e o nome some do que ficou. */
export const esquecerDaCasa = (env, uid) => (env?.CASA ? falar(env, { acao: 'esquecer', uid }) : null);

/** `cracha`: já conferido por servidor/app.js. */
export async function atenderCasa(pedido, env, cracha, agora = Date.now()) {
  const mes = new URL(pedido.url).searchParams.get('mes') || '';
  let corpo = { acao: 'ver', mes };
  if (pedido.method === 'POST') {
    const cru = await pedido.text();
    if (cru.length > MAX_CORPO) return responder({ erro: 'grande' }, 413);
    try { corpo = JSON.parse(cru) || {}; } catch { return responder({ erro: 'formato' }, 400); }
    if (!ACOES.includes(corpo.acao)) return responder({ erro: 'formato' }, 400);
  } else if (pedido.method !== 'GET') return responder({ erro: 'metodo' }, 405);
  try {
    const r = await falar(env, { ...corpo, uid: cracha.sub, agora });
    return responder(r, r.erro ? r.status || 400 : 200);
  } catch (e) {
    console.warn('casa', String(e?.name || 'erro')); // nada do que é da casa vai para os registros
    return responder({ erro: 'casa' }, 502);
  }
}

const texto = (v, max) => (typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, max) : '');
const nao = (erro, status = 400) => ({ erro, status });
const MES = /^\d{4}-(0[1-9]|1[0-2])$/, DIA = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;

/** O depósito (Durable Object com SQLite), um só: um pedido por vez, sem corrida entre eles. */
export class Casa {
  constructor(estado) {
    this.sql = estado.storage.sql;
    for (const t of ['casas (id TEXT PRIMARY KEY, nome TEXT NOT NULL)',
      // uid vazio: já saiu; o nome fica para a história
      "moradores (id TEXT PRIMARY KEY, casa TEXT NOT NULL, uid TEXT NOT NULL DEFAULT '', nome TEXT NOT NULL, dono INTEGER NOT NULL DEFAULT 0, entrou INTEGER NOT NULL)",
      'convites (codigo TEXT PRIMARY KEY, casa TEXT NOT NULL, vence INTEGER NOT NULL)',
      'etiquetas (id TEXT PRIMARY KEY, casa TEXT NOT NULL, nome TEXT NOT NULL, tipo TEXT NOT NULL)',
      'gastos (id TEXT PRIMARY KEY, casa TEXT NOT NULL, descricao TEXT NOT NULL, centavos INTEGER NOT NULL, dia TEXT NOT NULL, pagou TEXT NOT NULL, criou TEXT NOT NULL, etiqueta TEXT NOT NULL)']) this.sql.exec(`CREATE TABLE IF NOT EXISTS ${t}`);
    this.sql.exec('CREATE INDEX IF NOT EXISTS moradores_uid ON moradores (uid)');
    this.sql.exec('CREATE INDEX IF NOT EXISTS moradores_casa ON moradores (casa)');
    this.sql.exec('CREATE INDEX IF NOT EXISTS gastos_casa ON gastos (casa, dia)');
  }

  ler(comando, ...v) { return [...this.sql.exec(comando, ...v)]; }

  async fetch(pedido) {
    const p = await pedido.json();
    return Response.json(this.atender(p));
  }

  eu(uid) { return uid ? this.ler('SELECT * FROM moradores WHERE uid = ?', uid)[0] : null; }
  moram(casa) { return this.ler("SELECT * FROM moradores WHERE casa = ? AND uid != '' ORDER BY entrou, id", casa); }

  atender(p) {
    const eu = this.eu(p.uid);
    if (p.acao === 'ver') return this.ver(eu, p.mes);
    if (p.acao === 'esquecer') {
      if (eu) this.sai(eu, true);
      return { ok: true };
    }
    if (p.acao === 'olhar' || p.acao === 'entrar') {
      const convite = this.ler('SELECT * FROM convites WHERE codigo = ?', texto(p.codigo, 20).toUpperCase().replace(/[^A-Z0-9]/g, ''))[0];
      if (!convite || convite.vence < p.agora) return nao('convite', 404);
      if (eu) return nao(eu.casa === convite.casa ? 'ja' : 'outra', 409);
      const moram = this.moram(convite.casa);
      const [{ nome }] = this.ler('SELECT nome FROM casas WHERE id = ?', convite.casa);
      if (moram.length >= MORADORES) return nao('cheia', 409);
      if (p.acao === 'olhar') return { convite: { casa: nome, moradores: moram.map((m) => m.nome) } };
      const meu = texto(p.nome, 30);
      if (!meu) return nao('nome');
      this.sql.exec('DELETE FROM convites WHERE codigo = ?', convite.codigo); // vale uma vez
      this.sql.exec('INSERT INTO moradores (id, casa, uid, nome, entrou) VALUES (?, ?, ?, ?, ?)', crypto.randomUUID(), convite.casa, p.uid, meu, p.agora);
      return this.ver(this.eu(p.uid), p.mes);
    }
    if (p.acao === 'criar') {
      if (eu) return nao('ja', 409);
      const nome = texto(p.casa, 40), meu = texto(p.nome, 30);
      if (!nome || !meu) return nao('nome');
      const casa = crypto.randomUUID();
      this.sql.exec('INSERT INTO casas (id, nome) VALUES (?, ?)', casa, nome);
      this.sql.exec('INSERT INTO moradores (id, casa, uid, nome, dono, entrou) VALUES (?, ?, ?, ?, 1, ?)', crypto.randomUUID(), casa, p.uid, meu, p.agora);
      return this.ver(this.eu(p.uid), p.mes);
    }
    // daqui para baixo, só para quem mora na casa: tudo é procurado dentro dela
    if (!eu) return nao('fora', 403);
    const { casa } = eu;
    if (p.acao === 'sair') { this.sai(eu); return { casa: null }; }
    if (['convidar', 'cancelar', 'tirar', 'renomear'].includes(p.acao) && !eu.dono) return nao('dono', 403);
    if (p.acao === 'convidar') {
      if (this.moram(casa).length >= MORADORES) return nao('cheia', 409);
      this.sql.exec('DELETE FROM convites WHERE casa = ? OR vence < ?', casa, p.agora); // um convite aberto por vez
      const codigo = [...crypto.getRandomValues(new Uint8Array(8))].map((b) => LETRAS[b % LETRAS.length]).join('');
      this.sql.exec('INSERT INTO convites (codigo, casa, vence) VALUES (?, ?, ?)', codigo, casa, p.agora + VALE);
    } else if (p.acao === 'cancelar') this.sql.exec('DELETE FROM convites WHERE casa = ?', casa);
    else if (p.acao === 'tirar') {
      const alvo = this.moram(casa).find((m) => m.id === p.id);
      if (!alvo || alvo.id === eu.id) return nao('sumiu', 404);
      this.sai(alvo);
    } else if (p.acao === 'renomear') {
      const nome = texto(p.casa, 40);
      if (!nome) return nao('nome');
      this.sql.exec('UPDATE casas SET nome = ? WHERE id = ?', nome, casa);
    } else if (p.acao === 'etiqueta') {
      const nome = texto(p.nome, 30), lista = this.ler('SELECT nome FROM etiquetas WHERE casa = ?', casa);
      if (!nome || !['pessoa', 'pet'].includes(p.tipo)) return nao('nome');
      if (lista.some((e) => e.nome.toLowerCase() === nome.toLowerCase())) return nao('repetida', 409);
      if (lista.length >= ETIQUETAS) return nao('cheia', 409);
      this.sql.exec('INSERT INTO etiquetas (id, casa, nome, tipo) VALUES (?, ?, ?, ?)', crypto.randomUUID(), casa, nome, p.tipo);
    } else if (p.acao === 'semEtiqueta') {
      this.sql.exec("UPDATE gastos SET etiqueta = '' WHERE casa = ? AND etiqueta = ?", casa, String(p.id));
      this.sql.exec('DELETE FROM etiquetas WHERE casa = ? AND id = ?', casa, String(p.id));
    } else if (p.acao === 'anotar') {
      const descricao = texto(p.descricao, 80), centavos = p.centavos;
      if (!descricao || !Number.isInteger(centavos) || centavos <= 0 || centavos > 1e10 || !DIA.test(p.dia)) return nao('formato');
      if (!this.moram(casa).some((m) => m.id === p.pagou)) return nao('pagou');
      if (p.etiqueta && !this.ler('SELECT id FROM etiquetas WHERE casa = ? AND id = ?', casa, String(p.etiqueta)).length) return nao('etiqueta');
      if (this.ler('SELECT COUNT(*) AS n FROM gastos WHERE casa = ?', casa)[0].n >= GASTOS) return nao('cheia', 409);
      this.sql.exec('INSERT INTO gastos (id, casa, descricao, centavos, dia, pagou, criou, etiqueta) VALUES (?, ?, ?, ?, ?, ?, ?, ?)', crypto.randomUUID(), casa, descricao, centavos, p.dia, p.pagou, eu.id, String(p.etiqueta || ''));
    } else if (p.acao === 'apagar') {
      const g = this.ler('SELECT criou FROM gastos WHERE casa = ? AND id = ?', casa, String(p.id))[0];
      if (!g) return nao('sumiu', 404);
      if (g.criou !== eu.id && !eu.dono) return nao('dono', 403);
      this.sql.exec('DELETE FROM gastos WHERE casa = ? AND id = ?', casa, String(p.id));
    }
    return this.ver(eu, p.mes);
  }

  /** Quem sai perde o acesso já. `sumir`: a conta foi apagada, o nome também sai. */
  sai(m, sumir = false) {
    this.sql.exec("UPDATE moradores SET uid = '', dono = 0 WHERE id = ?", m.id);
    if (sumir) this.sql.exec("UPDATE moradores SET nome = 'Quem saiu' WHERE id = ?", m.id);
    const ficam = this.moram(m.casa);
    if (!ficam.length) for (const [t, c] of [['gastos', 'casa'], ['etiquetas', 'casa'], ['convites', 'casa'], ['moradores', 'casa'], ['casas', 'id']]) this.sql.exec(`DELETE FROM ${t} WHERE ${c} = ?`, m.casa);
    else if (!ficam.some((x) => x.dono)) this.sql.exec('UPDATE moradores SET dono = 1 WHERE id = ?', ficam[0].id); // cuida quem está há mais tempo
  }

  ver(eu, mes) {
    if (!eu) return { casa: null };
    const { casa } = eu;
    const gastos = MES.test(mes || '') ? this.ler("SELECT id, descricao, centavos, dia, pagou, criou, etiqueta FROM gastos WHERE casa = ? AND dia LIKE ? || '%' ORDER BY dia DESC, id", casa, mes) : [];
    const convite = eu.dono ? this.ler('SELECT codigo, vence FROM convites WHERE casa = ?', casa)[0] : null;
    return { casa: {
      nome: this.ler('SELECT nome FROM casas WHERE id = ?', casa)[0].nome, eu: eu.id, dono: !!eu.dono, convite: convite || null,
      // só quem mora ou aparece nos gastos do mês; o id da conta não sai daqui
      moradores: this.ler('SELECT id, nome, uid, dono FROM moradores WHERE casa = ? ORDER BY entrou, id', casa).filter((m) => m.uid || gastos.some((g) => g.pagou === m.id)).map((m) => ({ id: m.id, nome: m.nome, mora: !!m.uid, dono: !!m.dono })),
      etiquetas: this.ler('SELECT id, nome, tipo FROM etiquetas WHERE casa = ? ORDER BY tipo, nome', casa), gastos,
    } };
  }
}
