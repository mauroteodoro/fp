// De que banco é o arquivo? Pelo número dele, pelo nome do arquivo ou pelo texto. Sem DOM.
import { BANCOS } from '../../dados/bancos.js';
import { simples } from './valores.js';

const DO_NUMERO = new Map();
for (const [id, b] of Object.entries(BANCOS)) for (const n of (b.busca || '').match(/\b\d{3}\b/g) || []) if (!DO_NUMERO.has(n)) DO_NUMERO.set(n, id);
DO_NUMERO.set('237', 'bradesco');
DO_NUMERO.set('348', 'xp');
DO_NUMERO.set('102', 'xp');
export const bancoDoNumero = (n) => { const x = String(n || '').replace(/\D/g, '').replace(/^0+/, ''); return x && x.length <= 3 ? DO_NUMERO.get(x.padStart(3, '0')) || '' : ''; };

// como cada banco assina os próprios arquivos (o nome dele numa transferência não conta)
const ASSINATURA = {
  nubank: /\bnubank\b|\bnu pagamentos\b|\bnu financeira\b|^nu_\d/, inter: /\bbanco inter\b|bancointer|\binter&?co\b|extrato-inter/,
  mp: /mercado ?pago|account_statement/, itau: /\bitau\b|itaucard|itau unibanco/, caixa: /\bcaixa economica\b|\bcaixa\.gov|gerenciador caixa|sac caixa/,
  pagbank: /pagbank|pagseguro/, bradesco: /\bbradesco\b|bradescard/, santander: /\bsantander\b/, original: /banco original/, picpay: /\bpicpay\b/,
  c6: /\bc6 ?(?:bank|s\.?a)|\bbanco c6\b/, bb: /\bbanco do brasil\b|\bbb\.com\.br|\bourocard\b/, next: /\bnext\b.*(?:conta|cartao|fatura)|banco next/, btg: /\bbtg\b/,
  pan: /\bbanco pan\b/, neon: /\bneon pagamentos|banco neon|\bneon\b/, agibank: /\bagibank\b/, bmg: /\bbanco bmg\b|\bbmg\b/, xp: /\bbanco xp\b|\bxp investimentos|\bcartao xp\b|\bxp visa\b/,
  rico: /\brico investimentos|\bcartao rico\b/, revolut: /\brevolut\b/, sicoob: /\bsicoob\b/, sicredi: /\bsicredi\b/, '99pay': /\b99 ?pay\b/, infinitepay: /infinite ?pay|cloudwalk/,
};
/** O primeiro banco que assina o texto, ou ''. */
export function bancoNoTexto(texto) {
  const t = simples(texto);
  let melhor = '', onde = Infinity;
  for (const [id, re] of Object.entries(ASSINATURA)) { const i = t.search(re); if (i >= 0 && i < onde) { onde = i; melhor = id; } }
  return melhor;
}
