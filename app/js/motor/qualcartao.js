// "Qual cartão uso?" (arquivo 04, item 10): para um valor, o cartão que dá mais
// prazo e cabe no limite sem atrapalhar contas e metas; e as contas, para quem
// paga na hora (Pix ou débito). Dinheiro na conta e limite são coisas diferentes.
import { faturaDaCompra, limiteUsado } from './cartoes.js';
import { saldoDaConta } from './saldos.js';
import { ehCofrinho } from './contas.js';
import { mesQueQuebra, possoGastar } from './caixa.js';
import { arredondar, formatarMoeda, paraNumero } from './dinheiro.js';
import { dataBR, nomeMes } from './datas.js';
import { semAcento } from './busca.js';

/** "qual cartão uso para 300 reais?" → { valor } (0 quando não disse quanto); outra frase → null. */
export function perguntaDeCartao(texto) {
  const t = semAcento(texto);
  if (!/\b(qual|que|melhor)\b.*\bcartao\b/.test(t) && !/\bcartao\b.*\b(uso|usar|usa|compro|passo)\b.*\?/.test(t)) return null;
  if (!/\b(uso|usar|usa|compro|comprar|passo|passar|melhor|pago|pagar)\b/.test(t)) return null;
  const m = t.match(/(\d{1,3}(?:\.\d{3})+|\d+)(?:,(\d{1,2}))?\s*(mil)?/);
  if (!m) return { valor: 0 };
  return { valor: arredondar((Number(m[1].replace(/\./g, '')) + Number(`0.${m[2] || 0}`)) * (m[3] ? 1000 : 1)) };
}

/** Opções da melhor para a pior. `nomeDe(cartao)` dá o nome que aparece. */
export function melhorCartao(dados, valor, hoje = new Date(), nomeDe = (c) => c.apelido || `Cartão final ${c.final}`) {
  const zero = new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate());
  const compra = { id: 'simulada', natureza: 'Despesa', valor: valor.toFixed(2), dataLancamento: dataBR(zero), descricao: 'Compra' };
  const quebra = (doc) => (valor > 0 ? mesQueQuebra(dados, [doc], hoje) : null);
  const cartoes = (dados.cartoes || []).filter((c) => c.tipo === 'credito').map((c) => {
    const vence = faturaDaCompra(c, zero).vencimento;
    const limite = paraNumero(c.limite);
    const livre = limite > 0 ? arredondar(limite - limiteUsado(dados.lancamentos, c, hoje)) : null;
    const cabe = livre === null || livre >= valor;
    const q = cabe ? quebra({ ...compra, vencimento: dataBR(vence), contaId: c.contaId, forma: 'credito', cartaoId: c.id }) : null;
    const dias = Math.round((vence - zero) / 864e5);
    const limiteTxt = livre === null ? 'Limite não informado.' : livre < 0 ? `Limite passado em ${formatarMoeda(-livre)}.` : `Limite livre de ${formatarMoeda(livre)}.`;
    const porque = !cabe ? `Não cabe: ${limiteTxt.charAt(0).toLowerCase()}${limiteTxt.slice(1)}` : q ? `A fatura deixaria ${nomeMes(q.mes)} no vermelho.` : `Paga só em ${dataBR(vence)}, daqui a ${dias} dias. ${limiteTxt}`;
    return { tipo: 'cartao', id: c.id, nome: nomeDe(c), ok: cabe && !q, dias, porque };
  });
  const teto = possoGastar(dados, hoje).valor;
  const contas = (dados.contas || []).filter((c) => !ehCofrinho(c)).map((c) => {
    const saldo = arredondar(saldoDaConta(c, dados.lancamentos));
    const tem = saldo >= valor && saldo > 0;
    const livre = valor <= teto;
    const porque = !tem ? `Só tem ${formatarMoeda(saldo)}.` : !livre ? `Tem ${formatarMoeda(saldo)}, mas faltaria para contas e metas já lançadas.` : `Sai na hora, por Pix ou débito. Tem ${formatarMoeda(saldo)}.`;
    return { tipo: 'conta', id: c.id, nome: c.nome, ok: tem && livre, saldo, porque };
  }).filter((c) => c.saldo > 0).sort((a, b) => b.saldo - a.saldo);
  cartoes.sort((a, b) => Number(b.ok) - Number(a.ok) || b.dias - a.dias);
  return [...cartoes.filter((c) => c.ok), ...contas.filter((c) => c.ok), ...cartoes.filter((c) => !c.ok), ...contas.filter((c) => !c.ok)];
}

/** A resposta em uma frase. */
export function resumoDoCartao(opcoes, valor) {
  const m = opcoes.find((o) => o.ok);
  const para = valor > 0 ? `Para ${formatarMoeda(valor)}, ` : '';
  if (!m) return `${para}nenhum cartão ou conta aguenta sem atrapalhar o que já está lançado. Melhor esperar ou diminuir o valor.`;
  const frase = m.tipo === 'cartao' ? `use o ${m.nome}: é o que dá mais prazo, ${m.dias} dias até vencer.` : `pague com o dinheiro da conta ${m.nome}, por Pix ou débito.`;
  return `${para}${frase}`.replace(/^./, (l) => l.toUpperCase());
}
