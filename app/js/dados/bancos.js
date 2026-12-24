// Bancos oferecidos para as contas, com logo local (pasta assets/bancos do app).
// Mesmos ids do app atual. Só os bancos que o Mauro pediu (dez/2026);
// contas antigas com outro banco continuam intactas e aparecem com o ícone neutro.
export const BANCOS = {
  revolut: { nome: 'Revolut' }, inter: { nome: 'Inter' }, mp: { nome: 'Mercado Pago' }, itau: { nome: 'Itaú' },
  caixa: { nome: 'Caixa' }, pagbank: { nome: 'PagBank' },
  bradesco: { nome: 'Bradesco' }, santander: { nome: 'Santander' },
  nubank: { nome: 'Nubank' }, original: { nome: 'Original' }, picpay: { nome: 'PicPay' },
  c6: { nome: 'C6 Bank' }, bb: { nome: 'Banco do Brasil' }, next: { nome: 'Next' }, btg: { nome: 'BTG' },
  pan: { nome: 'Pan' }, neon: { nome: 'Neon' }, agibank: { nome: 'Agibank' }, bmg: { nome: 'BMG' }, xp: { nome: 'XP' }, rico: { nome: 'Rico' },
  carteira: { nome: 'Carteira Física', icone: 'dinheiro' }, outros: { nome: 'Outra Conta', icone: 'carteira' },
};

let logosNaMemoria = null;
/** Baixa e decodifica os logos antes de qualquer lista pedir (senão piscam). */
export function preCarregarLogos() {
  logosNaMemoria ||= Object.keys(BANCOS).map(logoDoBanco).filter(Boolean).map((src) => {
    const img = new Image();
    img.src = src;
    img.decode?.().catch(() => {});
    return img;
  });
  return logosNaMemoria;
}

/** Ordem em que os bancos aparecem para escolher. */
export const BANCOS_ORDEM = ['revolut', 'inter', 'mp', 'itau', 'caixa', 'pagbank', 'bradesco', 'santander', 'nubank', 'original', 'picpay', 'c6', 'bb', 'next', 'btg', 'pan', 'neon', 'agibank', 'bmg', 'xp', 'rico', 'carteira', 'outros'];

/**
 * Logo do banco nas listas: só a marca oficial, em PNG sem fundo (gerado por
 * tools/gerar-logos.cjs a partir das artes dos próprios bancos, sem redesenhar).
 */
export const logoDoBanco = (id) => (BANCOS[id] && !BANCOS[id].icone ? `../assets/bancos/logos/${id}.png` : null);
