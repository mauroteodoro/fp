// Bancos oferecidos para as contas, com logo local (pasta assets/bancos do app).
// Conta com um banco fora da lista continua intacta e aparece com o ícone neutro.
export const BANCOS = {
  revolut: { nome: 'Revolut' }, inter: { nome: 'Inter' }, mp: { nome: 'Mercado Pago' }, itau: { nome: 'Itaú' },
  caixa: { nome: 'Caixa' }, pagbank: { nome: 'PagBank' },
  bradesco: { nome: 'Bradesco' }, santander: { nome: 'Santander' },
  nubank: { nome: 'Nubank' }, original: { nome: 'Original' }, picpay: { nome: 'PicPay' },
  c6: { nome: 'C6 Bank' }, bb: { nome: 'Banco do Brasil' }, next: { nome: 'Next' }, btg: { nome: 'BTG' },
  pan: { nome: 'Pan' }, neon: { nome: 'Neon' }, agibank: { nome: 'Agibank' }, bmg: { nome: 'BMG' }, xp: { nome: 'XP' }, rico: { nome: 'Rico' },
  carteira: { nome: 'Carteira Física', icone: 'dinheiro' }, outros: { nome: 'Outra Conta', icone: 'carteira' },
};

/**
 * Os outros bancos do país (25/12/2026): da lista de participantes do Banco Central, os que
 * atendem gente comum, autônomo e MEI. Ficam na busca, fora da primeira tela da escolha.
 * `busca`: outras palavras que acham o banco (o número dele, a loja, o nome do app).
 * `comum`: o nome também é palavra, loja ou nome de gente ("Cora", "Stone", "Carrefour"), então
 * numa frase ele só vale como banco se a pessoa tiver conta nele.
 */
const OUTROS_BANCOS = {
  sicoob: ['Sicoob', '756 cooperativa'], sicredi: ['Sicredi', '748 cooperativa'],
  '99pay': ['99Pay', '769 99'], infinitepay: ['InfinitePay', '542 cloudwalk maquininha'],
  digio: ['Digio', '335 bitz'], bv: ['BV', '413 655 votorantim'], safra: ['Safra', '422 safrapay alfa', 1],
  daycoval: ['Daycoval', '707'], sofisa: ['Sofisa', '637 sofisa direto'], mercantil: ['Mercantil', '389', 1],
  crefisa: ['Crefisa', '069'], bs2: ['BS2', '218 bonsucesso'], parana: ['Paraná Banco', '254'],
  bari: ['Bari', '330 268', 1], senff: ['Senff', '276'], tribanco: ['Tribanco', '634 triangulo'],
  digimais: ['Digimais', '654'], semear: ['Semear', '743', 1], omni: ['Omni', '613', 1],
  banrisul: ['Banrisul', '041 rio grande do sul'], brb: ['BRB', '070 brasilia'], banestes: ['Banestes', '021 espirito santo'],
  banese: ['Banese', '047 sergipe'], banpara: ['Banpará', '037 para'], basa: ['Banco da Amazônia', '003 basa'],
  bnb: ['Banco do Nordeste', '004 bnb'],
  unicred: ['Unicred', '136 cooperativa'], cresol: ['Cresol', '133 cooperativa'], ailos: ['Ailos', '085 viacredi cooperativa'],
  sisprime: ['Sisprime', '084 cooperativa'],
  recargapay: ['RecargaPay', ''], magalupay: ['MagaluPay', '396 magazine luiza'], ifood: ['iFood Pago', '595', 1],
  shopee: ['ShopeePay', 'shopee'], ngcash: ['NG.CASH', 'ng cash'], wise: ['Wise', 'transferwise', 1],
  mb: ['Mercado Bitcoin', '576 cripto'],
  stone: ['Stone', '197 ton maquininha', 1], cora: ['Cora', '403 pj mei', 1], sumup: ['SumUp', '404 maquininha', 1],
  efi: ['Efí', '364 gerencianet efi bank pj', 1], asaas: ['Asaas', '461 pj'], pagueveloz: ['PagueVeloz', '517 serasa'],
  carrefour: ['Cartão Carrefour', '368 csf'], atacadao: ['Cartão Atacadão', '368 csf'], casasbahia: ['Casas Bahia Pay', '675 banqi'],
  midway: ['Midway', '358 riachuelo', 1], realize: ['Realize', '374 renner', 1], pefisa: ['Pefisa', '174 pernambucanas'],
  credsystem: ['Mais!', '428 credsystem', 1],
  genial: ['Genial', '125 investimentos corretora', 1], agora: ['Ágora', '565 investimentos corretora', 1], warren: ['Warren', '101 investimentos corretora', 1],
};
const PRINCIPAIS = Object.keys(BANCOS).filter((id) => !BANCOS[id].icone);
for (const [id, [nome, busca, comum]] of Object.entries(OUTROS_BANCOS)) BANCOS[id] = { nome, busca, comum: !!comum };
for (const [id, busca] of Object.entries({ revolut: '620', inter: '077', mp: '323', itau: '341 iti', caixa: '104 caixa tem poupanca', pagbank: '290 pagseguro', bradesco: '237', santander: '033', nubank: '260 nu', original: '212', picpay: '380 079', c6: '336', bb: '001', next: '237', btg: '208 pactual', pan: '623', neon: '536', agibank: '121 agi', bmg: '318', xp: '348 102', rico: '102 investimentos', carteira: 'dinheiro', outros: 'outro banco' })) BANCOS[id].busca = busca;

/** Os que uma frase pode citar pelo nome: todos, menos os de nome comum em que a pessoa não tem conta. */
export const bancosCitaveis = (contas = []) => Object.entries(BANCOS).filter(([id, b]) => !b.icone && (!b.comum || contas.some((c) => c.banco === id)));

let logosNaMemoria = null;
/** Baixa e decodifica os logos antes de qualquer lista pedir (senão piscam). */
export function preCarregarLogos() {
  logosNaMemoria ||= [...PRINCIPAIS, ...Object.keys(OUTROS_BANCOS)].map(logoDoBanco).map((src, i) => {
    const img = new Image();
    if (i >= PRINCIPAIS.length) img.fetchPriority = 'low';
    img.src = src;
    img.decode?.().catch(() => {});
    return img;
  });
  return logosNaMemoria;
}

/** Os da primeira tela da escolha, na ordem; os de mais clientes fora desta lista entram por último. */
const NA_FRENTE = ['revolut', 'inter', 'mp', 'itau', 'caixa', 'pagbank', 'bradesco', 'santander', 'nubank', 'original', 'picpay', 'c6', 'bb', 'next', 'btg', 'pan', 'neon', 'agibank', 'bmg', 'xp', 'rico', 'sicoob', 'sicredi', '99pay', 'infinitepay'];
/** Todos, na ordem em que aparecem para escolher. Os da busca vão em ordem alfabética, depois da frente. */
export const BANCOS_ORDEM = [...NA_FRENTE, 'carteira', 'outros', ...Object.keys(OUTROS_BANCOS).filter((id) => !NA_FRENTE.includes(id)).sort((a, b) => BANCOS[a].nome.localeCompare(BANCOS[b].nome, 'pt-BR'))];
export const naFrente = (id) => NA_FRENTE.includes(id) || !!BANCOS[id]?.icone;

/**
 * Logo do banco nas listas: só a marca oficial, em PNG sem fundo (gerado por
 * tools/gerar-logos.cjs a partir das artes dos próprios bancos, sem redesenhar).
 */
export const logoDoBanco = (id) => (BANCOS[id] && !BANCOS[id].icone ? `../assets/bancos/logos/${id}.png` : null);
