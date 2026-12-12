// Bancos com logo local (pasta assets/bancos do app). Mesmos ids do app atual.
export const BANCOS = {
  itau: { nome: 'Itaú' }, nubank: { nome: 'Nubank' }, inter: { nome: 'Inter' }, mp: { nome: 'Mercado Pago' },
  bradesco: { nome: 'Bradesco' }, santander: { nome: 'Santander' }, bb: { nome: 'B. do Brasil' }, caixa: { nome: 'Caixa' },
  c6: { nome: 'C6 Bank' }, sicredi: { nome: 'Sicredi' }, sicoob: { nome: 'Sicoob' }, picpay: { nome: 'PicPay' },
  btg: { nome: 'BTG Pactual' }, xp: { nome: 'XP' }, neon: { nome: 'Neon' }, safra: { nome: 'Safra' }, stone: { nome: 'Stone' },
  carteira: { nome: 'Carteira Física', icone: 'dinheiro' }, outros: { nome: 'Outra Conta', icone: 'carteira' },
};

export const logoDoBanco = (id) => (BANCOS[id] && !BANCOS[id].icone ? `../assets/bancos/${id}.svg` : null);
