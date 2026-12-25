// Categorias: as do usuário (subcoleção categorias) ou, se não houver, as
// padrão do app atual (js/core/categorias.js). Nada é gravado aqui.
export const CATEGORIAS_PADRAO = [
  { id: 'c1', nome: 'Moradia', icon: 'home', icone: 'l-house', subcategorias: ['Aluguel', 'Condomínio', 'Energia', 'Água', 'Gás', 'Internet', 'Celular', 'Seguro residencial'] },
  { id: 'c21', nome: 'Casa', icon: 'home', icone: 'l-lamp', subcategorias: ['Eletrodomésticos', 'Móveis', 'Decoração', 'Utensílios', 'Cama, mesa e banho', 'Limpeza', 'Reforma e consertos'] },
  { id: 'c2', nome: 'Alimentação', icon: 'shopping-bag', icone: 'l-utensils', subcategorias: ['Supermercado', 'Delivery', 'Restaurantes', 'Padaria', 'Feira', 'Açougue', 'Lanches', 'Bebidas'] },
  { id: 'c3', nome: 'Transporte', icon: 'car', icone: 'l-car', subcategorias: ['Combustível', 'Aplicativo', 'Transporte Público', 'Manutenção', 'Estacionamento e pedágio', 'Seguro', 'Lavagem', 'Peças e pneus'] },
  { id: 'c4', nome: 'Saúde', icon: 'heart', icone: 'l-heart-pulse', subcategorias: ['Convênio', 'Farmácia', 'Consultas', 'Exames', 'Academia', 'Dentista', 'Terapia', 'Ótica', 'Suplementos'] },
  { id: 'c5', nome: 'Educação', icon: 'book', icone: 'l-graduation-cap', subcategorias: ['Faculdade', 'Cursos', 'Material Escolar', 'Escola', 'Idiomas', 'Livros'] },
  { id: 'c6', nome: 'Lazer', icon: 'film', icone: 'l-party-popper', subcategorias: ['Saídas', 'Hobbies', 'Jogos', 'Esportes', 'Cinema e shows'] },
  { id: 'c10', nome: 'Compras', icon: 'shopping-bag', icone: 'l-shopping-bag', subcategorias: ['Roupas e calçados', 'Eletrônicos', 'Online', 'Celulares', 'Acessórios'] },
  { id: 'c11', nome: 'Assinaturas', icon: 'refresh', icone: 'l-repeat', subcategorias: ['Streaming', 'Apps e nuvem', 'Clubes', 'Música', 'Games'] },
  { id: 'c12', nome: 'Cuidados pessoais', icon: 'sparkles', icone: 'l-sparkles', subcategorias: ['Beleza', 'Cabelo e barba', 'Higiene', 'Perfumes', 'Unhas'] },
  { id: 'c13', nome: 'Pets', icon: 'heart', icone: 'l-paw-print', subcategorias: ['Ração', 'Veterinário', 'Banho e tosa', 'Pet shop'] },
  { id: 'c14', nome: 'Família', icon: 'users', icone: 'l-users', subcategorias: ['Filhos', 'Mesada', 'Ajuda a parentes', 'Creche', 'Brinquedos', 'Fraldas'] },
  { id: 'c15', nome: 'Viagem', icon: 'paper-airplane', icone: 'l-luggage', subcategorias: ['Passagens', 'Hospedagem', 'Passeios', 'Aluguel de carro', 'Seguro viagem'] },
  { id: 'c16', nome: 'Presentes e doações', icon: 'gift', icone: 'l-gift', subcategorias: ['Presentes', 'Doações'] },
  { id: 'c17', nome: 'Trabalho', icon: 'briefcase', icone: 'l-briefcase-business', subcategorias: ['Ferramentas', 'Material', 'Alimentação no trabalho', 'Equipamentos'] },
  { id: 'c18', nome: 'Impostos e taxas', icon: 'document', icone: 'l-landmark', subcategorias: ['Impostos', 'Taxas Bancárias', 'Multas', 'IPTU', 'IPVA', 'Imposto de Renda', 'Cartório'] },
  { id: 'c19', nome: 'Investimentos', icon: 'chart', icone: 'l-trending-up', subcategorias: ['Reserva de emergência', 'Renda fixa', 'Ações e fundos', 'Poupança', 'Previdência', 'Criptomoedas'] },
  { id: 'c7', nome: 'Pagto. Dívida', icon: 'credit-card', icone: 'l-credit-card', subcategorias: ['Cartão de Crédito', 'Empréstimo', 'Financiamento', 'Renegociação', 'Cheque especial'] },
  { id: 'c20', nome: 'Salário', icon: 'currency-dollar', icone: 'l-banknote', subcategorias: ['Salário', 'Adiantamento', '13º', 'Férias', 'Bônus', 'PLR'] },
  { id: 'c8', nome: 'Renda Extra', icon: 'currency-dollar', icone: 'l-coins', subcategorias: ['Freelance', 'Vendas', 'Rendimentos', 'Aluguel recebido', 'Cashback', 'Reembolso'] },
  { id: 'c9', nome: 'Outros', icon: 'tag', icone: 'l-tag', subcategorias: [] },
];

const semAcento = (t) => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

// Nome de categoria ou subcategoria -> ícone; do mais específico ao mais geral.
const POR_NOME = [
  [/condominio/, 'l-building-2'],
  [/aluguel(?! de carro)/, 'l-key-round'],
  [/energia|\bluz\b/, 'l-lightbulb'],
  [/\bagua\b/, 'l-droplet'],
  [/\bgas\b/, 'l-flame'],
  [/internet|wi-?fi/, 'l-wifi'],
  [/celular|telefon/, 'l-smartphone'],
  [/eletrodomest/, 'l-refrigerator'],
  [/movel|moveis/, 'l-sofa'],
  [/reforma|conserto/, 'l-paint-roller'],
  [/decorac/, 'l-lamp'],
  [/utensilio/, 'l-cooking-pot'],
  [/cama, mesa/, 'l-bed'],
  [/limpeza|diarista/, 'l-brush-cleaning'],
  [/supermercado|mercado/, 'l-shopping-cart'],
  [/feira|hortifruti/, 'l-apple'],
  [/acougue|churrasc/, 'l-beef'],
  [/delivery|lanche/, 'l-hamburger'],
  [/restaurante|almoco|jantar/, 'l-utensils'],
  [/padaria|\bpao\b/, 'l-croissant'],
  [/\bcafe\b/, 'l-coffee'],
  [/\bbar\b|cerveja|bebida/, 'l-beer'],
  [/combustivel|gasolina|etanol/, 'l-fuel'],
  [/aplicativo|uber/, 'l-car-front'],
  [/taxi/, 'l-car-taxi-front'],
  [/transporte public|onibus/, 'l-bus'],
  [/metro\b|trem/, 'l-train-front'],
  [/estacionamento/, 'l-circle-parking'],
  [/pedagio/, 'l-road'],
  [/manutenc|oficina/, 'l-wrench'],
  [/lavagem/, 'l-droplet'],
  [/pneu/, 'l-life-buoy'],
  [/aluguel de carro/, 'l-car'],
  [/seguro/, 'l-shield-check'],
  [/\bmoto\b/, 'l-motorbike'],
  [/bicicleta/, 'l-bike'],
  [/convenio|plano de saude/, 'l-heart-pulse'],
  [/farmacia|remedio/, 'l-pill'],
  [/consulta|medic|dentista|odonto/, 'l-stethoscope'],
  [/suplement/, 'l-pill-bottle'],
  [/creche/, 'l-school'],
  [/brinquedo/, 'l-toy-brick'],
  [/fralda/, 'l-baby'],
  [/perfume/, 'l-spray-can'],
  [/livro/, 'l-book'],
  [/acessorio/, 'l-watch'],
  [/games/, 'l-gamepad-2'],
  [/previdencia/, 'l-umbrella'],
  [/cashback|reembolso/, 'l-coins'],
  [/renegoc|cheque/, 'l-hand-coins'],
  [/cartorio/, 'l-scroll-text'],
  [/exame|laboratorio/, 'l-test-tube'],
  [/academia|treino/, 'l-dumbbell'],
  [/psico|terapia/, 'l-brain'],
  [/otica|oculos/, 'l-glasses'],
  [/faculdade/, 'l-graduation-cap'],
  [/curso/, 'l-book-open'],
  [/material escolar|mochila/, 'l-backpack'],
  [/escola/, 'l-school'],
  [/idioma|ingles/, 'l-languages'],
  [/saida|balada|festa/, 'l-party-popper'],
  [/hobb/, 'l-puzzle'],
  [/jogo/, 'l-gamepad-2'],
  [/esporte|futebol/, 'l-volleyball'],
  [/cinema|filme/, 'l-clapperboard'],
  [/show|musica/, 'l-music'],
  [/streaming/, 'l-tv'],
  [/apps|nuvem/, 'l-cloud'],
  [/clube/, 'l-ticket'],
  [/roupa|calcado|vestuario/, 'l-shirt'],
  [/eletronic/, 'l-laptop'],
  [/online|internet/, 'l-package'],
  [/para a casa/, 'l-lamp'],
  [/beleza/, 'l-sparkles'],
  [/cabelo|barba|barbe/, 'l-scissors'],
  [/higiene/, 'l-bath'],
  [/manicure|unha/, 'l-hand'],
  [/racao/, 'l-bone'],
  [/veterinar/, 'l-stethoscope'],
  [/banho e tosa/, 'l-bath'],
  [/\bpets?\b|cachorro/, 'l-paw-print'],
  [/gato/, 'l-cat'],
  [/filh|bebe|crianca/, 'l-baby'],
  [/mesada/, 'l-hand-coins'],
  [/parente|famil/, 'l-users'],
  [/passage|aere/, 'l-plane'],
  [/hospedagem|hotel/, 'l-hotel'],
  [/passeio/, 'l-binoculars'],
  [/viag/, 'l-luggage'],
  [/doac|dizimo|oferta/, 'l-heart-handshake'],
  [/present/, 'l-gift'],
  [/aniversario/, 'l-cake'],
  [/ferramenta/, 'l-toolbox'],
  [/aliment.*trabalho/, 'l-sandwich'],
  [/material/, 'l-notebook-pen'],
  [/trabalho|empresa/, 'l-briefcase-business'],
  [/taxas bancarias|tarifa/, 'l-landmark'],
  [/multa/, 'l-triangle-alert'],
  [/imposto|ipva|iptu/, 'l-receipt-text'],
  [/taxa/, 'l-percent'],
  [/reserva|poupanc|cofrinho/, 'l-piggy-bank'],
  [/renda fixa/, 'l-vault'],
  [/acoes|fundos/, 'l-chart-line'],
  [/cripto/, 'l-bitcoin'],
  [/invest/, 'l-trending-up'],
  [/cartao/, 'l-credit-card'],
  [/emprestimo/, 'l-hand-coins'],
  [/financiamento/, 'l-landmark'],
  [/divida/, 'l-credit-card'],
  [/adiantamento/, 'l-banknote'],
  [/13|decimo/, 'l-tree-pine'],
  [/ferias/, 'l-sun'],
  [/bonus|plr/, 'l-badge-dollar-sign'],
  [/salario/, 'l-banknote'],
  [/freela/, 'l-laptop'],
  [/venda/, 'l-store'],
  [/rendimento/, 'l-coins'],
  [/renda/, 'l-coins'],
  [/morad|\bcasa\b/, 'l-house'],
  [/aliment|comida/, 'l-utensils'],
  [/transp|carro|veic/, 'l-car'],
  [/saud/, 'l-heart-pulse'],
  [/educ/, 'l-graduation-cap'],
  [/lazer|divers/, 'l-party-popper'],
  [/compra/, 'l-shopping-bag'],
  [/assinat/, 'l-repeat'],
  [/cuidado/, 'l-sparkles'],
  [/outro/, 'l-tag'],
];
const peloNome = (nome) => { const n = semAcento(nome); return POR_NOME.find(([r]) => r.test(n))?.[1] || ''; };

/** O ícone que a pessoa escolheu ou, sem escolha, o que combina com o nome. */
export const iconeDaCategoria = (c) => c?.icone || peloNome(c?.nome ?? c) || 'l-tag';
/** O mesmo para uma subcategoria; sem nada que combine, o da categoria. */
export const iconeDaSubcategoria = (c, sub) => c?.iconesSub?.[sub] || peloNome(sub) || iconeDaCategoria(c);

// ---------- Subcategorias que chegaram depois ----------

/** Muda quando o app ganha subcategorias: quem já tem as suas recebe as que faltam, uma vez. */
const VERSAO = 1;
const NOVAS = {
  'Moradia': ['Seguro residencial'],
  'Alimentação': ['Feira', 'Açougue', 'Lanches', 'Bebidas'],
  'Transporte': ['Lavagem', 'Peças e pneus'],
  'Saúde': ['Dentista', 'Terapia', 'Ótica', 'Suplementos'],
  'Educação': ['Escola', 'Idiomas', 'Livros'],
  'Lazer': ['Cinema e shows'],
  'Compras': ['Celulares', 'Acessórios'],
  'Assinaturas': ['Música', 'Games'],
  'Cuidados pessoais': ['Perfumes', 'Unhas'],
  'Pets': ['Pet shop'],
  'Família': ['Creche', 'Brinquedos', 'Fraldas'],
  'Viagem': ['Aluguel de carro', 'Seguro viagem'],
  'Trabalho': ['Equipamentos'],
  'Impostos e taxas': ['IPTU', 'IPVA', 'Imposto de Renda', 'Cartório'],
  'Investimentos': ['Poupança', 'Previdência', 'Criptomoedas'],
  'Pagto. Dívida': ['Renegociação', 'Cheque especial'],
  'Salário': ['PLR'],
  'Renda Extra': ['Aluguel recebido', 'Cashback', 'Reembolso'],
};
const completas = new WeakMap(); // a lista da pessoa → a lista já completa

/** A lista salva já passou por esta versão? (a marca vai junto na primeira vez que a pessoa mexe nas categorias) */
export const categoriasEmDia = (lista) => lista.some((c) => c?.padroes >= VERSAO);
export const marcarEmDia = (c) => ({ ...c, padroes: VERSAO });

/**
 * Junta às categorias da pessoa o que falta, sem tirar nem renomear nada e sem gravar:
 * os lançamentos continuam com o nome que têm. O que ela apagar depois não volta.
 */
export function completarCategorias(lista) {
  if (categoriasEmDia(lista)) return lista;
  const feita = completas.get(lista);
  if (feita?.de === lista.length) return feita.lista;
  const nome = (t) => semAcento(t).trim();
  const casa = CATEGORIAS_PADRAO.find((c) => c.nome === 'Casa');
  const novas = Object.fromEntries([...Object.entries(NOVAS), ['Casa', casa.subcategorias]].map(([n, subs]) => [nome(n), subs]));
  const saida = lista.map((c) => {
    const tem = new Set((c?.subcategorias || []).map(nome));
    const faltam = (novas[nome(c?.nome)] || []).filter((s) => !tem.has(nome(s)));
    return faltam.length ? { ...c, subcategorias: [...(c.subcategorias || []), ...faltam] } : c;
  });
  if (!saida.some((c) => nome(c?.nome) === 'casa')) saida.push(structuredClone(casa));
  completas.set(lista, { de: lista.length, lista: saida });
  return saida;
}

export const listaDeCategorias = (dados) => (dados.categorias?.length ? completarCategorias(dados.categorias) : CATEGORIAS_PADRAO)
  .filter((c) => c && c.nome && c.nome !== 'Transferência');
