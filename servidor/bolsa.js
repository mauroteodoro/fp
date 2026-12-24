// As cotações da bolsa (brapi.dev). Uma consulta traz todos os papéis de uma vez e
// serve para todo mundo: o plano grátis dá mil consultas por mês e muda os preços a
// cada 30 minutos, então o que veio fica guardado até valer a pena perguntar de novo.
// A chave fica no segredo BRAPI_TOKEN da Cloudflare, nunca no app.
const ORIGEM = 'https://brapi.dev/api';
const MEIA_HORA = 30 * 60;
const FECHADA = 12 * 60 * 60;
const ESPERA = 12000;
const PAPEL = /^[A-Z][A-Z0-9]{3}\d{1,2}$/; // deixa de fora o fracionário (PETR4F)

/** Por quantos segundos a cotação pedida em `agora` vale: pregão de segunda a sexta, das 10h às 18h30 de Brasília. */
export function validade(agora = Date.now()) {
  const d = new Date(agora - 3 * 60 * 60 * 1000); // Brasília, UTC-3 o ano todo
  const minuto = d.getUTCHours() * 60 + d.getUTCMinutes();
  const util = d.getUTCDay() >= 1 && d.getUTCDay() <= 5;
  if (util && minuto >= 600 && minuto < 1110) return MEIA_HORA;
  // antes de abrir, não passa da abertura
  if (util && minuto < 600) return Math.max(60, (600 - minuto) * 60);
  return FECHADA;
}

const TIPOS = { fii: 'fii', etf: 'etf', bdr: 'bdr', stock: 'acao', unit: 'acao' };
const numero = (x) => (x === null || x === undefined || x === '' || !Number.isFinite(Number(x)) ? null : Number(x));

/** Só o que o app mostra, do mais negociado para o menos: { c: código, n: nome, t: tipo, p: preço, v: variação % }. */
export function resumir(lista) {
  return (Array.isArray(lista) ? lista : []).map((x) => ({
    c: String(x?.symbol || ''), n: String(x?.longName || x?.name || '').slice(0, 80), t: TIPOS[x?.subType] || (x?.assetType === 'fund' ? 'fundo' : 'acao'),
    p: numero(x?.quote?.lastPrice), v: numero(x?.quote?.changePercent),
  })).filter((x) => PAPEL.test(x.c) && x.p > 0);
}

async function consultar(caminho, chave, agora) {
  const r = await fetch(ORIGEM + caminho, {
    headers: { Authorization: `Bearer ${chave}` }, signal: AbortSignal.timeout(ESPERA),
    cf: { cacheEverything: true, cacheTtlByStatus: { '200-299': validade(agora), '300-599': 0 } },
  });
  if (!r.ok) throw Object.assign(new Error(`brapi ${r.status}`), { name: `brapi ${r.status}` });
  return r.json();
}

let guardada = null; // { ate, dados }
export const esquecer = () => { guardada = null; };

/** { em, ibovespa: { p, v } | null, papeis }. `em` é a hora em que a cotação foi buscada lá. */
export async function cotacoes(chave, { agora = Date.now() } = {}) {
  if (guardada && agora < guardada.ate) return guardada.dados;
  const [papeis, indice] = await Promise.allSettled([
    consultar('/v2/tickers?sortBy=volume&sortOrder=desc&limit=2000', chave, agora),
    consultar('/quote/%5EBVSP', chave, agora),
  ]);
  if (papeis.status === 'rejected') throw papeis.reason;
  const lista = resumir(papeis.value.results);
  if (!lista.length) throw Object.assign(new Error('brapi vazia'), { name: 'brapi vazia' });
  const i = indice.value?.results?.[0];
  const p = numero(i?.regularMarketPrice);
  // a resposta pode ter saído do que a Cloudflare guardou: a hora que vale é a de lá
  const em = Date.parse(papeis.value.requestedAt) || agora;
  const dados = { em, ibovespa: p > 0 ? { p, v: numero(i.regularMarketChangePercent) } : null, papeis: lista };
  guardada = { ate: Math.max(agora + 60000, em + validade(em) * 1000), dados };
  return dados;
}
