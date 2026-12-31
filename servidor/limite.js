// Limite de tentativas nas rotas do app (servidor/app.js), por IP e por conta.
// Conta de duas formas: os contadores da Cloudflare (LIMITE_IA e LIMITE_GERAL, no
// wrangler.toml; são por centro de dados e aproximados) e a memória deste servidor,
// que dobra a espera de quem insiste. O teto diário da IA é outro (cota.js).

/** Por minuto, de cada conta e de cada IP. A IA é o que custa. */
export const LIMITES = { ia: 20, geral: 60, semCracha: 10 };
export const ESPERA_BASE = 30; // segundos; dobra a cada novo estouro
export const ESPERA_TETO = 15 * 60;
const MINUTO = 60000;

const contas = new Map(); // chave -> { quando: [..], castigo, ate }

/** Segundos que `chave` precisa esperar, ou 0 se pode passar. */
export function esperaDe(chave, maximo, agora = Date.now()) {
  if (contas.size > 2000) contas.clear();
  const c = contas.get(chave) || { quando: [], vezes: 0, ate: 0 };
  contas.set(chave, c);
  if (agora < c.ate) return Math.ceil((c.ate - agora) / 1000);
  c.quando = c.quando.filter((t) => agora - t < MINUTO);
  c.quando.push(agora);
  if (c.quando.length <= maximo) return 0;
  // passou do limite: espera, e da próxima vez o dobro (esquece depois de uma hora calmo)
  if (agora - c.ate > 60 * MINUTO) c.vezes = 0;
  const s = Math.min(ESPERA_TETO, ESPERA_BASE * 2 ** c.vezes);
  c.vezes += 1;
  c.ate = agora + s * 1000;
  c.quando = [];
  return s;
}
/** Só para os testes. */
export const esquecerLimites = () => contas.clear();

export const ipDe = (pedido) => pedido.headers.get('cf-connecting-ip') || 'sem-ip';

/** A resposta é a mesma para todo motivo: não diz qual limite foi nem de quem. */
export const devagar = (s) => Response.json({ erro: 'devagar' }, { status: 429, headers: { 'Cache-Control': 'no-store', 'Retry-After': String(s), 'X-Content-Type-Options': 'nosniff' } });

/** null se pode passar; senão a resposta 429. `quem` é 'ip:…' ou 'uid:…'. */
export async function segurar(env, tipo, quem, agora) {
  const maximo = LIMITES[tipo];
  const s = esperaDe(`${tipo}:${quem}`, maximo, agora);
  if (s) return devagar(s);
  const contador = tipo === 'ia' ? env?.LIMITE_IA : env?.LIMITE_GERAL;
  if (contador && !(await contador.limit({ key: `${tipo}:${quem}` })).success) return devagar(60);
  return null;
}
