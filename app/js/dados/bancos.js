// Bancos oferecidos para as contas, com logo local (pasta assets/bancos do app).
// Mesmos ids do app atual. Por enquanto só os bancos que o Mauro usa (dez/2026);
// contas antigas com outro banco continuam intactas e aparecem com o ícone neutro.
export const BANCOS = {
  revolut: { nome: 'Revolut' }, inter: { nome: 'Inter' }, mp: { nome: 'Mercado Pago' }, itau: { nome: 'Itaú' },
  caixa: { nome: 'Caixa' }, pagbank: { nome: 'PagBank' },
  bradesco: { nome: 'Bradesco' }, santander: { nome: 'Santander' },
  nubank: { nome: 'Nubank' }, original: { nome: 'Original' },
  carteira: { nome: 'Carteira Física', icone: 'dinheiro' }, outros: { nome: 'Outra Conta', icone: 'carteira' },
};

/** Ordem em que os bancos aparecem para escolher. */
export const BANCOS_ORDEM = ['revolut', 'inter', 'mp', 'itau', 'caixa', 'pagbank', 'bradesco', 'santander', 'nubank', 'original', 'carteira', 'outros'];

/** Ícone do banco nas listas: todos do mesmo tamanho (os em SVG são vetor). */
const ICONES_SVG = ['bradesco', 'inter', 'mp', 'pagbank', 'revolut', 'nubank', 'original'];
export const logoDoBanco = (id) => (BANCOS[id] && !BANCOS[id].icone ? `../assets/bancos/${ICONES_SVG.includes(id) ? `icones/${id}.svg` : `transparente/${id}.png`}` : null);
