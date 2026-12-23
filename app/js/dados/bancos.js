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
 * Ícone do banco nas listas, sempre o oficial, sem redesenhar: o do app do
 * banco na App Store (PNG; o do Inter é o do app Inter Empresas, sem enfeite de
 * fim de ano) ou, em SVG, o que o banco registrou no Open Finance.
 */
const ICONES_SVG = ['santander', 'pagbank', 'original'];
export const logoDoBanco = (id) => (BANCOS[id] && !BANCOS[id].icone ? `../assets/bancos/icones/${id}.${ICONES_SVG.includes(id) ? 'svg' : 'png'}` : null);
