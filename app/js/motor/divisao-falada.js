// "Uma TV de 3000, 1000 no Pix e o resto no crédito em 10 vezes": as partes ditas na fala, e a
// frase sem elas para o app entender o resto como sempre. Sem DOM.
import { semAcento } from './busca.js';
import { numerosFalados, lerValor, lerBanco } from './assistente.js';
import { arredondar } from './dinheiro.js';

const VALOR = String.raw`(?:r\$ ?)?(\d{1,3}(?:\.\d{3})+|\d+)(,\d{1,2})?( mil)?(?: (?:reais|real|contos?|pilas?))?`;
const QUANTO = `(?:${VALOR}|(?:a |outra )?(metade)|(?:o )?(resto|restante|que falt(?:a|ou)))`;
const FORMA = '(?:(?:eu )?(?:paguei |dei |foi |foram |recebi |veio |vieram )?(?:com |no |na |em |por |pelo |via )*(?:cartao (?:de |no )?)?(pix|debito|credito|dinheiro))';
const VEZES = String.raw`(?:,? (?:parcelad[oa] )?(?:em )?(\d{1,3}) ?(?:x|vezes|parcelas))`;
const LIGA = /^[\s,.;]*(?:(?:e|mais|outros?|outras?|depois|ai|paguei|dei|foi|foram|recebi|os|as)[\s,]+)*$/;

/** Sem acento e com o mesmo tamanho, para as posições valerem na frase original. */
const plano = (t) => [...t].map((c) => { const s = semAcento(c); return s.length === c.length ? s : c; }).join('');

/**
 * Devolve null se a frase não diz dois ou mais pagamentos, ou { base, partes: [{ valor, forma, contaId, vezes }] }.
 * Entre um e outro não pode haver outro assunto: "mercado 50 no Pix e farmácia 30 em dinheiro" são dois gastos.
 */
export function lerDivisaoFalada(frase, dados) {
  const texto = numerosFalados(String(frase || '').replace(/\s+/g, ' ').trim()), t = plano(texto);
  // a conta vem depois da forma ("no Pix do Itaú"): vai até a vírgula, o "e" ou a próxima palavra que não é nome de conta
  const contas = dados.contas.map((c) => semAcento(c.nome)).filter((n) => n.length > 1).sort((a, b) => b.length - a.length).map((n) => n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  const CONTA = contas.length ? `(?: (?:d[oa]|n[oa]|pel[oa]) (?:conta (?:d[oa] )?)?(${contas.join('|')})(?![a-z0-9]))?` : '()';
  const achados = [...t.matchAll(new RegExp(`(?<![a-z0-9.,])${QUANTO} ${FORMA}(?![a-z0-9])${CONTA}${VEZES}?(?![a-z0-9])`, 'g'))];
  if (achados.length < 2) return null;
  for (let i = 1; i < achados.length; i++) if (!LIGA.test(t.slice(achados[i - 1].index + achados[i - 1][0].length, achados[i].index))) return null;
  const fim = achados.at(-1).index + achados.at(-1)[0].length;
  let base = `${texto.slice(0, achados[0].index)} ${texto.slice(fim)}`.replace(/[\s,]+(?:e |sendo |e sendo |paguei |e paguei |dividid[oa] em |sendo que )*(?= |$)/i, ' ').replace(/\s+/g, ' ').replace(/^[\s,]+|[\s,]+$/g, '').replace(/^(?:eu )?paguei (?:numa?|n[oa]|pel[oa]) /i, 'comprei ');
  const partes = achados.map(([, n, cents, mil, metade, resto, forma, conta, vezes]) => ({
    valor: n ? arredondar(Number(`${n.replace(/\./g, '')}.${(cents || ',0').slice(1)}`) * (mil ? 1000 : 1)) : 0, metade: !!metade, resto: !!resto, forma,
    contaId: conta ? dados.contas.find((c) => semAcento(c.nome) === conta)?.id || lerBanco(conta, dados)?.ids?.[0] || '' : '', vezes: forma === 'credito' && vezes ? Number(vezes) : 1,
  }));
  const dito = lerValor(plano(base))?.valor || 0;
  if (!dito && partes.some((p) => p.metade || p.resto)) return null;
  const total = dito || arredondar(partes.reduce((s, p) => s + p.valor, 0));
  for (const p of partes) if (p.metade) p.valor = Math.floor(total * 50) / 100;
  // a segunda metade leva o centavo que sobra, como o "resto"
  const ultima = partes.findLast((p) => p.resto) || (partes.every((p) => p.metade) ? partes.at(-1) : null);
  if (ultima) ultima.valor = Math.max(0, arredondar(total - partes.reduce((s, p) => s + (p === ultima ? 0 : p.valor), 0)));
  if (!dito) base = `${base} ${String(total).replace('.', ',')} reais`.trim();
  return { base, partes: partes.map(({ metade: _m, resto: _r, ...p }) => p) };
}
