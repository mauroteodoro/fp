// As ações dos Estados Unidos que o app conhece. O preço vem do gráfico, em dólar; aqui
// ficam só o código e o nome, para buscar. O código leva a bolsa na frente (NASDAQ:AAPL),
// o que também separa a ação de lá do BDR dela na B3 (AAPL34).
import { semAcento } from './busca.js';

const NASDAQ = {
  AAPL: 'Apple', MSFT: 'Microsoft', NVDA: 'Nvidia', AMZN: 'Amazon', GOOGL: 'Alphabet (Google)', META: 'Meta (Facebook, Instagram, WhatsApp)',
  TSLA: 'Tesla', AVGO: 'Broadcom', COST: 'Costco', NFLX: 'Netflix', AMD: 'AMD', ADBE: 'Adobe', PEP: 'PepsiCo', CSCO: 'Cisco', QCOM: 'Qualcomm',
  INTC: 'Intel', TXN: 'Texas Instruments', AMGN: 'Amgen', INTU: 'Intuit', SBUX: 'Starbucks', BKNG: 'Booking', PYPL: 'PayPal', ABNB: 'Airbnb',
  MELI: 'Mercado Livre', MU: 'Micron', ASML: 'ASML', PLTR: 'Palantir', COIN: 'Coinbase', MAR: 'Marriott', MRNA: 'Moderna',
  ZM: 'Zoom', DUOL: 'Duolingo', XP: 'XP', STNE: 'StoneCo', GILD: 'Gilead', CMCSA: 'Comcast', MDLZ: 'Mondelez',
};
const NYSE = {
  'BRK.B': 'Berkshire Hathaway', JPM: 'JPMorgan', V: 'Visa', MA: 'Mastercard', JNJ: 'Johnson & Johnson', PG: 'Procter & Gamble', KO: 'Coca-Cola',
  MCD: "McDonald's", DIS: 'Disney', NKE: 'Nike', HD: 'Home Depot', XOM: 'ExxonMobil', CVX: 'Chevron', PFE: 'Pfizer', LLY: 'Eli Lilly', UNH: 'UnitedHealth',
  BAC: 'Bank of America', WFC: 'Wells Fargo', GS: 'Goldman Sachs', C: 'Citigroup', AXP: 'American Express', BA: 'Boeing', CAT: 'Caterpillar', GE: 'GE Aerospace',
  F: 'Ford', T: 'AT&T', VZ: 'Verizon', IBM: 'IBM', ORCL: 'Oracle', CRM: 'Salesforce', UBER: 'Uber', SPOT: 'Spotify', NU: 'Nubank',
  RACE: 'Ferrari', TM: 'Toyota', SONY: 'Sony', BABA: 'Alibaba', TSM: 'TSMC', CL: 'Colgate-Palmolive', MMM: '3M', UPS: 'UPS', FDX: 'FedEx', DAL: 'Delta Air Lines',
  ABBV: 'AbbVie', MRK: 'Merck', SHOP: 'Shopify', PBR: 'Petrobras (ADR)', VALE: 'Vale (ADR)', ITUB: 'Itaú (ADR)', BBD: 'Bradesco (ADR)',
};
const lista = (bolsa, papeis) => Object.entries(papeis).map(([c, n]) => ({ s: `${bolsa}:${c}`, c, n }));

export const EUA = [...lista('NASDAQ', NASDAQ), ...lista('NYSE', NYSE)];

const grupo = (...codigos) => codigos.map((c) => EUA.find((x) => x.c === c)).map((x) => [x.s, x.n]);
/** O que aparece pronto, em abas. */
export const DESTAQUES = [
  ['Tecnologia', grupo('AAPL', 'MSFT', 'AMZN', 'TSLA', 'GOOGL', 'NVDA')],
  ['Outras', grupo('KO', 'MCD', 'DIS', 'NKE', 'V', 'MELI')],
];

export const daEUA = (codigo) => codigo.includes(':');
/** A ação pelo código com a bolsa; fora da lista, vale o próprio código. */
export const acaoEUA = (s) => EUA.find((x) => x.s === s) || { s, c: s.split(':')[1], n: '' };

export function procurarEUA(texto, limite = 20) {
  const q = semAcento(texto).trim();
  if (q.length < 1) return [];
  const nota = (x) => {
    const c = x.c.toLowerCase(), n = semAcento(x.n);
    if (c === q) return 0;
    if (c.startsWith(q)) return 1;
    return n.startsWith(q) ? 2 : q.length > 1 && n.includes(q) ? 3 : 9;
  };
  return EUA.map((x) => [nota(x), x]).filter(([k]) => k < 9).sort((a, b) => a[0] - b[0]).slice(0, limite).map(([, x]) => x);
}
