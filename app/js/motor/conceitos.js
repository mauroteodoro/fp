// Explicações que servem para qualquer pessoa e não mudam com o mercado: nada de
// taxa, preço ou data que envelhece. O app responde na hora, sem gastar a IA.
const CONCEITOS = [
  [/\breserva de emergencia\b/, 'Reserva de emergência é o dinheiro guardado para imprevisto: perda de emprego, saúde, conserto. A referência comum é de três a seis meses do que você gasta por mês, em um lugar seguro e que dê para sacar no mesmo dia.'],
  [/\bcdi\b/, 'CDI é a taxa que os bancos usam para emprestar entre si, e anda colada na Selic. Ela serve de régua: um investimento que paga 100% do CDI rende o mesmo que essa taxa, antes do imposto.'],
  [/\bselic\b/, 'Selic é a taxa básica de juros do país, definida pelo Banco Central. Quando ela sobe, empréstimo e cartão ficam mais caros e a renda fixa rende mais. Quando cai, acontece o contrário.'],
  [/\bipca\b|\binflacao\b/, 'Inflação é o aumento geral dos preços, e o IPCA é o índice oficial que mede isso. Se o seu dinheiro rende menos que a inflação, você tem mais reais, mas compra menos com eles.'],
  [/\bcdb\b/, 'CDB é um empréstimo que você faz ao banco em troca de juros. É coberto pelo Fundo Garantidor de Créditos até o limite por pessoa e por banco. Tem imposto de renda sobre o lucro, menor quanto mais tempo ficar. Confira se dá para sacar antes do vencimento.'],
  [/\btesouro (direto|selic)\b/, 'No Tesouro Direto você empresta dinheiro ao governo federal e recebe juros. O Tesouro Selic oscila pouco e serve para reserva. Os prefixados e os ligados à inflação podem cair de preço se você vender antes do vencimento.'],
  [/\blc[ia]s?\b/, 'LCI e LCA são empréstimos ao banco ligados a imóveis e ao agronegócio. Para a pessoa física não têm imposto de renda, e contam com o Fundo Garantidor. Costumam ter um prazo mínimo sem poder sacar.'],
  [/\brotativo\b/, 'Rotativo é o crédito que entra quando você paga menos que o total da fatura. O que faltou vira dívida com um dos juros mais altos que existem. Se não der para pagar tudo, parcelar a fatura ou um empréstimo mais barato costuma sair melhor.'],
  [/\bjuros compostos\b|\bjuros sobre juros\b/, 'Juros compostos são juros calculados também sobre os juros anteriores. A favor, fazem o dinheiro guardado crescer cada vez mais rápido. Contra, fazem a dívida crescer do mesmo jeito.'],
  [/\bscore\b/, 'Score é uma nota que os birôs de crédito dão para a chance de você pagar em dia. Ajuda pagar as contas no prazo, quitar o que está negativado e manter o cadastro atualizado.'],
  [/\bconsignado\b/, 'Consignado é o empréstimo descontado direto do salário ou do benefício. Os juros costumam ser menores, mas a parcela sai antes de o dinheiro chegar a você, então o seu mês encolhe até o fim do contrato.'],
];
const PEDE = /\b(o que (e|eh|seria|significa|quer dizer)|que (e|eh) (um|uma|o|a)|como funciona|(me )?expli(ca|que)|significado|para que serve|pra que serve)\b/;
const DELA = /\b(meu|minha|meus|minhas|eu|posso|devo|tenho|vale a pena|melhor|ou|hoje)\b|\d/;

/** A explicação de um único assunto, ou ''. Comparação e caso pessoal ficam para a conversa. */
export function conceito(t) {
  if (!PEDE.test(t) || DELA.test(t)) return '';
  const achados = CONCEITOS.filter(([re]) => re.test(t));
  return achados.length === 1 ? achados[0][1] : '';
}
