// Categorias: as do usuário (subcoleção categorias) ou, se não houver, as
// padrão do app atual (js/core/categorias.js). Nada é gravado aqui.
export const CATEGORIAS_PADRAO = [
  { id: 'c1', nome: 'Moradia', icon: 'home', icone: 'casa', subcategorias: ['Aluguel', 'Condomínio', 'Energia', 'Água', 'Gás', 'Internet', 'Celular', 'Móveis e reforma'] },
  { id: 'c2', nome: 'Alimentação', icon: 'shopping-bag', icone: 'garfo', subcategorias: ['Supermercado', 'Delivery', 'Restaurantes', 'Padaria'] },
  { id: 'c3', nome: 'Transporte', icon: 'car', icone: 'carro', subcategorias: ['Combustível', 'Aplicativo', 'Transporte Público', 'Manutenção', 'Estacionamento e pedágio', 'Seguro'] },
  { id: 'c4', nome: 'Saúde', icon: 'heart', icone: 'coracao', subcategorias: ['Convênio', 'Farmácia', 'Consultas', 'Exames', 'Academia'] },
  { id: 'c5', nome: 'Educação', icon: 'book', icone: 'livro', subcategorias: ['Faculdade', 'Cursos', 'Material Escolar'] },
  { id: 'c6', nome: 'Lazer', icon: 'film', icone: 'filme', subcategorias: ['Saídas', 'Hobbies', 'Jogos', 'Esportes'] },
  { id: 'c10', nome: 'Compras', icon: 'shopping-bag', icone: 'sacola', subcategorias: ['Roupas e calçados', 'Eletrônicos', 'Online', 'Para a casa'] },
  { id: 'c11', nome: 'Assinaturas', icon: 'refresh', icone: 'repetir', subcategorias: ['Streaming', 'Apps e nuvem', 'Clubes'] },
  { id: 'c12', nome: 'Cuidados pessoais', icon: 'sparkles', icone: 'tesoura', subcategorias: ['Beleza', 'Cabelo e barba', 'Higiene'] },
  { id: 'c13', nome: 'Pets', icon: 'heart', icone: 'pata', subcategorias: ['Ração', 'Veterinário', 'Banho e tosa'] },
  { id: 'c14', nome: 'Família', icon: 'users', icone: 'pessoa', subcategorias: ['Filhos', 'Mesada', 'Ajuda a parentes'] },
  { id: 'c15', nome: 'Viagem', icon: 'paper-airplane', icone: 'mala', subcategorias: ['Passagens', 'Hospedagem', 'Passeios'] },
  { id: 'c16', nome: 'Presentes e doações', icon: 'gift', icone: 'presente', subcategorias: ['Presentes', 'Doações'] },
  { id: 'c17', nome: 'Trabalho', icon: 'briefcase', icone: 'maleta', subcategorias: ['Ferramentas', 'Material', 'Alimentação no trabalho'] },
  { id: 'c18', nome: 'Impostos e taxas', icon: 'document', icone: 'documento', subcategorias: ['Impostos', 'Taxas Bancárias', 'Multas'] },
  { id: 'c19', nome: 'Investimentos', icon: 'chart', icone: 'alvo', subcategorias: ['Reserva de emergência', 'Renda fixa', 'Ações e fundos'] },
  { id: 'c7', nome: 'Pagto. Dívida', icon: 'credit-card', icone: 'cartao', subcategorias: ['Cartão de Crédito', 'Empréstimo', 'Financiamento'] },
  { id: 'c20', nome: 'Salário', icon: 'currency-dollar', icone: 'dinheiro', subcategorias: ['Salário', 'Adiantamento', '13º', 'Férias', 'Bônus'] },
  { id: 'c8', nome: 'Renda Extra', icon: 'currency-dollar', icone: 'dinheiro', subcategorias: ['Freelance', 'Vendas', 'Rendimentos'] },
  { id: 'c9', nome: 'Outros', icon: 'tag', icone: 'etiqueta', subcategorias: [] },
];

/** Ícones que a pessoa pode escolher para uma categoria. */
export const ICONES_DE_CATEGORIA = ['casa', 'garfo', 'carro', 'coracao', 'livro', 'filme', 'sacola', 'repetir', 'tesoura', 'pata', 'pessoa', 'mala', 'presente', 'maleta', 'documento', 'alvo', 'cartao', 'dinheiro', 'entrega', 'posto', 'carroApp', 'pizza', 'aparelho', 'ferramenta', 'bussola', 'etiqueta'];

const POR_NOME = [[/celular|telefon/, 'aparelho'], [/assinat/, 'repetir'], [/morad|casa|alug/, 'casa'], [/aliment|comida|mercado/, 'garfo'], [/transp|carro|veic/, 'carro'], [/saud/, 'coracao'],
  [/educ|escol|curso/, 'livro'], [/cuidado|beleza/, 'tesoura'], [/famil|filho/, 'pessoa'], [/viag/, 'mala'], [/trabalho/, 'maleta'], [/imposto|taxa/, 'documento'], [/invest|poupan/, 'alvo'], [/salario|renda/, 'dinheiro'],
  [/lazer|divers/, 'filme'], [/divida|cartao|emprest|financ/, 'carteira'], [/compra|roupa/, 'sacola'], [/pet/, 'pata'], [/present/, 'presente']];
/** O ícone que a pessoa escolheu ou, sem escolha, o que combina com o nome. */
export function iconeDaCategoria(c) {
  if (ICONES_DE_CATEGORIA.includes(c?.icone)) return c.icone;
  const nome = String(c?.nome ?? c ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  return POR_NOME.find(([r]) => r.test(nome))?.[1] || 'etiqueta';
}

export const listaDeCategorias = (dados) => (dados.categorias?.length ? dados.categorias : CATEGORIAS_PADRAO)
  .filter((c) => c && c.nome && c.nome !== 'Transferência');
