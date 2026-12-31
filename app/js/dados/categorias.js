// Categorias: as do usuário (subcoleção categorias) ou, se não houver, as
// padrão do app atual (js/core/categorias.js). Nada é gravado aqui.
export const CATEGORIAS_PADRAO = [
  { id: 'c1', nome: 'Moradia', icon: 'home', icone: 'l-house', subcategorias: ['Aluguel', 'Condomínio', 'Energia', 'Água', 'Gás', 'Internet', 'Celular', 'Seguro residencial', 'Compra do imóvel'] },
  { id: 'c21', nome: 'Casa', icon: 'home', icone: 'l-lamp', subcategorias: ['Eletrodomésticos', 'Móveis/Decoração', 'Utensílios', 'Cama, mesa e banho', 'Limpeza', 'Reforma e consertos'] },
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
  [/sorvet/, 'l-ice-cream-cone'],
  [/\bdoces?\b|bombon|chocolate/, 'l-candy'],
  [/vinho/, 'l-wine'],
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

/**
 * Muda quando as subcategorias do app mudam. 1: quem já tem as suas recebe as que faltam.
 * 2: as que o app tinha acrescentado ao lado de outra igual saem ("Móveis" ao lado de "Móveis/Decoração").
 * 3: entra "Compra do imóvel", em Moradia.
 */
const VERSAO = 3;
const NA_VERSAO_3 = { moradia: ['Compra do imóvel'] };
const NOVAS = {
  'Moradia': ['Seguro residencial', 'Compra do imóvel'],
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
const doTexto = (t) => semAcento(t).trim();
const CASA = CATEGORIAS_PADRAO.find((c) => c.nome === 'Casa');
const SEPARADAS = ['Móveis', 'Decoração']; // eram duas no app; hoje são uma só, em Casa
const ACRESCENTADAS = Object.fromEntries([...Object.entries(NOVAS), ['Casa', CASA.subcategorias]].map(([n, subs]) => [doTexto(n), subs]));
/** Nomes que o app pôs naquela categoria, hoje ou antes: só esses podem sair ou trocar de nome. */
const doApp = (categoria) => { const n = doTexto(categoria); return [...(ACRESCENTADAS[n] || []), ...(n === 'casa' ? SEPARADAS : [])]; };

/** "Móveis/Decoração" → movei, decoracao; "Livros" e "Livro" dão no mesmo. */
const partes = (sub) => doTexto(sub).split(/\s*[/,]\s*|\s+e\s+/).map((p) => p.trim().replace(/s$/, '')).filter(Boolean);
const mesmaCoisa = (a, b) => { const de = new Set(partes(a)); return partes(b).some((p) => de.has(p)); };

/** Como a pessoa pode chamar a subcategoria: o nome inteiro e cada lado da barra. */
export const nomesDaSubcategoria = (sub) => [...new Set([sub, ...sub.split('/')].map((s) => s.trim()).filter(Boolean))];

/** A subcategoria da lista com esse nome ou, sem ela, a que diz a mesma coisa ("Móveis" → "Móveis/Decoração"); '' se não há. */
export function subcategoriaParecida(c, nome) {
  const subs = c?.subcategorias || [];
  return subs.find((s) => doTexto(s) === doTexto(nome)) || (nome && subs.find((s) => mesmaCoisa(s, nome))) || '';
}

/** O nome de hoje da subcategoria de um lançamento: a que saiu por ser repetida aparece na que ficou. */
export function subcategoriaDeHoje(dados, categoria, sub) {
  if (!sub || !doApp(categoria).includes(sub)) return sub;
  const c = listaDeCategorias(dados).find((x) => x.nome === categoria);
  return subcategoriaParecida(c, sub) || sub;
}

/** Tira o que o app repetiu ao lado de uma da pessoa; em Casa, "Móveis" e "Decoração" viram uma. */
function semRepetir(c, versao) {
  let subs = c?.subcategorias || [];
  const app = doApp(c?.nome);
  if (versao === 1) subs = subs.filter((s) => !app.includes(s) || !subs.some((x) => !app.includes(x) && mesmaCoisa(x, s)));
  if (doTexto(c?.nome) === 'casa') {
    const junta = subs.find((s) => SEPARADAS.every((x) => partes(s).includes(partes(x)[0])));
    if (junta) subs = subs.filter((s) => !SEPARADAS.includes(s));
    else if (SEPARADAS.every((x) => subs.includes(x))) subs = subs.filter((s) => s !== 'Decoração').map((s) => (s === 'Móveis' ? 'Móveis/Decoração' : s));
  }
  return subs.length === (c?.subcategorias || []).length ? c : { ...c, subcategorias: subs };
}

const completas = new WeakMap(); // a lista da pessoa → a lista já completa

/** A lista salva já passou por esta versão? (a marca vai junto na primeira vez que a pessoa mexe nas categorias) */
export const categoriasEmDia = (lista) => lista.some((c) => c?.padroes >= VERSAO);
export const marcarEmDia = (c) => ({ ...c, padroes: VERSAO });

/**
 * Junta às categorias da pessoa o que falta, sem repetir o que ela já tem com outro nome e
 * sem gravar. O que ela apagar depois não volta.
 */
export function completarCategorias(lista) {
  if (categoriasEmDia(lista)) return lista;
  const feita = completas.get(lista);
  if (feita?.de === lista.length) return feita.lista;
  const versao = Math.max(0, ...lista.map((c) => c?.padroes || 0));
  const saida = lista.map((c) => (versao < 2 ? semRepetir(c, versao) : c)).map((c) => {
    const faltam = ((versao ? NA_VERSAO_3 : ACRESCENTADAS)[doTexto(c?.nome)] || []).filter((s) => !subcategoriaParecida(c, s));
    return faltam.length ? { ...c, subcategorias: [...(c.subcategorias || []), ...faltam] } : c;
  });
  if (!versao && !saida.some((c) => doTexto(c?.nome) === 'casa')) saida.push(structuredClone(CASA));
  completas.set(lista, { de: lista.length, lista: saida });
  return saida;
}

export const listaDeCategorias = (dados) => (dados.categorias?.length ? completarCategorias(dados.categorias) : CATEGORIAS_PADRAO)
  .filter((c) => c && c.nome && c.nome !== 'Transferência');
