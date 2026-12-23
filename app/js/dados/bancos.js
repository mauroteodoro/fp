// Bancos oferecidos para as contas, com logo local (pasta assets/bancos do app).
// Mesmos ids do app atual. Por enquanto só os bancos que o Mauro usa (dez/2026);
// contas antigas com outro banco continuam intactas e aparecem com o ícone neutro.
export const BANCOS = {
  revolut: { nome: 'Revolut' }, inter: { nome: 'Inter' }, mp: { nome: 'Mercado Pago' }, itau: { nome: 'Itaú' },
  caixa: { nome: 'Caixa' }, pagbank: { nome: 'PagBank' },
  bradesco: { nome: 'Bradesco' }, santander: { nome: 'Santander' },
  nubank: { nome: 'Nubank' }, original: { nome: 'Original' }, picpay: { nome: 'PicPay' },
  carteira: { nome: 'Carteira Física', icone: 'dinheiro' }, outros: { nome: 'Outra Conta', icone: 'carteira' },
};

/** Ordem em que os bancos aparecem para escolher. */
export const BANCOS_ORDEM = ['revolut', 'inter', 'mp', 'itau', 'caixa', 'pagbank', 'bradesco', 'santander', 'nubank', 'original', 'picpay', 'carteira', 'outros'];

/**
 * Logo do banco nas listas: só a marca oficial, em PNG sem fundo (gerado por
 * tools/gerar-logos.cjs a partir das artes dos próprios bancos, sem redesenhar).
 */
export const logoDoBanco = (id) => (BANCOS[id] && !BANCOS[id].icone ? `../assets/bancos/logos/${id}.png` : null);
