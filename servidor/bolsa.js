// As cotações da bolsa (brapi.dev). Duas páginas trazem os papéis todos e
// servem para todo mundo; os preços mudam lá a cada 30 minutos, então o que veio fica
// guardado até valer a pena perguntar de novo. A lista é aberta; o Ibovespa pede a
// chave grátis (mil consultas por mês), que fica no segredo BRAPI_TOKEN da Cloudflare,
// nunca no app. Sem ela, a bolsa funciona e a tela mostra o BOVA11 no lugar do Ibovespa.
const ORIGEM = 'https://brapi.dev/api';
const MEIA_HORA = 30 * 60;
const FECHADA = 12 * 60 * 60;
const ESPERA = 12000;
const PAPEL = /^[A-Z0-9]{4}\d{1,2}B?$/; // deixa de fora o fracionário (PETR4F)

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

const FORMALIDADES = /\b(fundos? de investimentos? imobili[áa]rios?|(de )?responsabilidade limitada|resp\.? limitada|fii)\b/gi;
const LIGACAO = /^(de|da|do|das|dos|e|em)$/i;
/** O nome vem em maiúsculas e com a parte jurídica: "KINEA RENDIMENTOS… RESPONSABILIDADE LIMITADA" vira "Kinea Rendimentos". */
export function nomeCurto(nome, codigo) {
  const limpo = String(nome || '').replace(FORMALIDADES, ' ').replace(/\s+/g, ' ').replace(/(\s*-)+\s*$|^\s*(-\s*)+/g, '').replace(/( -)+ /g, ' - ').trim();
  if (!limpo || limpo === codigo) return '';
  return limpo.split(' ').map((p, i) => (i && LIGACAO.test(p) ? p.toLowerCase() : /^[A-ZÀ-Ý]{4,}[,.]?$/.test(p) ? p[0] + p.slice(1).toLowerCase() : p)).join(' ').slice(0, 80);
}

/** Quem não tem logo vem com o da própria brapi. */
const temLogo = (x) => /\/icons\/[A-Z0-9]+\.svg$/.test(x.logo || '') && !x.logo.endsWith('/BRAPI.svg');

/** Só o que o app mostra, de quem movimenta mais dinheiro para quem movimenta menos: { c: código, n: nome, t: tipo, p: preço, v: variação %, l: 1 se tem logo }. */
export function resumir(lista) {
  return (Array.isArray(lista) ? lista : [])
    // o IBOV11 é só a referência das opções do índice, não se compra
    .filter((x) => PAPEL.test(x?.stock) && x.stock !== 'IBOV11' && x.subType !== 'warrant' && numero(x.close) > 0)
    .sort((a, b) => b.close * b.volume - a.close * a.volume)
    .map((x) => ({ c: x.stock, n: nomeCurto(x.name, x.stock), t: TIPOS[x.subType] || (x.type === 'fund' ? 'fundo' : 'acao'), p: numero(x.close), v: numero(x.change), ...(temLogo(x) ? { l: 1 } : {}) }));
}

async function consultar(caminho, chave, agora) {
  const r = await fetch(ORIGEM + caminho, {
    headers: chave ? { Authorization: `Bearer ${chave}` } : {}, signal: AbortSignal.timeout(ESPERA),
    cf: { cacheEverything: true, cacheTtlByStatus: { '200-299': validade(agora), '300-599': 0 } },
  });
  if (!r.ok) throw Object.assign(new Error(`brapi ${r.status}`), { name: `brapi ${r.status}` });
  // a resposta pode ter saído do que a Cloudflare guardou: `Age` diz há quantos segundos
  return { corpo: await r.json(), em: agora - (Number(r.headers.get('Age')) || 0) * 1000 };
}

const UM_MES = 30 * 24 * 60 * 60;
/** O logo de um papel (SVG), pelo mesmo endereço que a brapi devolve em cada cotação. */
export async function logo(codigo) {
  if (!PAPEL.test(codigo)) return null;
  const r = await fetch(`https://icons.brapi.dev/icons/${codigo}.svg`, { signal: AbortSignal.timeout(ESPERA), cf: { cacheEverything: true, cacheTtlByStatus: { '200-299': UM_MES, '300-599': 0 } } });
  if (!r.ok || !/svg/.test(r.headers.get('content-type') || '')) return null;
  return new Response(r.body, { headers: {
    'Content-Type': 'image/svg+xml', 'Cache-Control': `public, max-age=${UM_MES}`, 'X-Content-Type-Options': 'nosniff',
    'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'; sandbox", // é desenho de fora: nada nele roda
  } });
}

let guardada = null; // { ate, dados }
export const esquecer = () => { guardada = null; };

/** { em, ibovespa: { p, v } | null, papeis }. `em` é a hora em que a cotação foi buscada lá. */
export async function cotacoes(chave, { agora = Date.now() } = {}) {
  if (guardada && agora < guardada.ate) return guardada.dados;
  const pagina = (n) => consultar(`/quote/list?sortBy=volume&sortOrder=desc&limit=2000&page=${n}`, '', agora);
  const [papeis, resto, indice] = await Promise.allSettled([
    pagina(1), pagina(2),
    chave ? consultar('/quote/%5EBVSP', chave, agora) : null,
  ]);
  if (papeis.status === 'rejected') throw papeis.reason;
  // a segunda página traz os menos negociados: sem ela, a bolsa abre assim mesmo e tenta de novo logo
  const lista = resumir([...(papeis.value.corpo.stocks || []), ...(resto.value?.corpo.stocks || [])]);
  if (!lista.length) throw Object.assign(new Error('brapi vazia'), { name: 'brapi vazia' });
  const i = indice.value?.corpo.results?.[0];
  const p = numero(i?.regularMarketPrice);
  const { em } = papeis.value;
  const dados = { em, ibovespa: p > 0 ? { p, v: numero(i.regularMarketChangePercent) } : null, papeis: lista };
  guardada = { ate: resto.value ? Math.max(agora + 60000, em + validade(em) * 1000) : agora + 60000, dados };
  return dados;
}
