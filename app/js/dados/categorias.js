// Categorias: as do usuário (subcoleção categorias) ou, se não houver, as
// padrão do app atual (js/core/categorias.js). Nada é gravado aqui.
export const CATEGORIAS_PADRAO = [
  { id: 'c1', nome: 'Moradia', icon: 'home', subcategorias: ['Aluguel', 'Condomínio', 'Energia', 'Água', 'Internet'] },
  { id: 'c2', nome: 'Alimentação', icon: 'shopping-bag', subcategorias: ['Supermercado', 'Delivery', 'Restaurantes', 'Padaria'] },
  { id: 'c3', nome: 'Transporte', icon: 'car', subcategorias: ['Combustível', 'Aplicativo', 'Transporte Público', 'Manutenção'] },
  { id: 'c4', nome: 'Saúde', icon: 'heart', subcategorias: ['Convênio', 'Farmácia', 'Consultas', 'Exames'] },
  { id: 'c5', nome: 'Educação', icon: 'book', subcategorias: ['Faculdade', 'Cursos', 'Material Escolar'] },
  { id: 'c6', nome: 'Lazer', icon: 'film', subcategorias: ['Assinaturas', 'Saídas', 'Viagens', 'Hobbies'] },
  { id: 'c7', nome: 'Pagto. Dívida', icon: 'credit-card', subcategorias: ['Cartão de Crédito', 'Empréstimo', 'Financiamento'] },
  { id: 'c8', nome: 'Renda Extra', icon: 'currency-dollar', subcategorias: ['Freelance', 'Vendas', 'Rendimentos'] },
  { id: 'c9', nome: 'Outros', icon: 'tag', subcategorias: ['Pets', 'Presentes', 'Impostos', 'Taxas Bancárias'] },
];

export const listaDeCategorias = (dados) => (dados.categorias?.length ? dados.categorias : CATEGORIAS_PADRAO)
  .filter((c) => c && c.nome && c.nome !== 'Transferência');
