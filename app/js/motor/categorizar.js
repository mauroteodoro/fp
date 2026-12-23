// Que categoria combina com a descrição? Primeiro, o que a própria pessoa fez
// antes; depois, o nome de uma categoria ou subcategoria dela; por último,
// palavras conhecidas. Sem DOM; devolve { categoria, subcategoria } ou null.

export const semAcento = (t) => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

// [palavras, nomes de categoria que servem (na ordem), subcategoria]
const PISTAS = [
  [/ifood|i-food|rappi|delivery|lanche|pizza|hamburg|burger|mc ?donald|sushi|acai|sorvete|marmita/, ['Alimentação'], 'Delivery'],
  [/restaurante|almoco|jantar|churrasc|lanchonete|\bbar\b|cerveja|boteco/, ['Alimentação'], 'Restaurantes'],
  [/padaria|\bpao\b|\bcafe\b|confeitaria/, ['Alimentação'], 'Padaria'],
  [/mercado(?! pago| livre)|supermercado|atacad|feira|acougue|hortifruti|sacolao|assai|atacadao|carrefour/, ['Alimentação'], 'Supermercado'],
  [/gasolina|etanol|combustivel|alcool|diesel|\bposto\b|abastec|shell|ipiranga/, ['Transporte', 'Carro'], 'Combustível'],
  [/uber(?! ?eats)|\b99\b|taxi|corrida|indrive/, ['Transporte'], 'Aplicativo'],
  [/onibus|metro\b|passagem|\btrem\b|bilhete/, ['Transporte'], 'Transporte Público'],
  [/oficina|mecanico|pneu|lavagem|lava ?rapido|revisao|oleo/, ['Transporte', 'Carro'], 'Manutenção'],
  [/estacionamento|pedagio|zona azul/, ['Transporte', 'Carro'], 'Estacionamento e pedágio'],
  [/farmacia|drogaria|remedio|droga ?raia|drogasil/, ['Saúde'], 'Farmácia'],
  [/medico|consulta|dentista|psicolog|fisioterap|nutricion/, ['Saúde'], 'Consultas'],
  [/exame|laboratorio/, ['Saúde'], 'Exames'],
  [/convenio|plano de saude|unimed|amil|hapvida|odonto/, ['Saúde'], 'Convênio'],
  [/academia|smart ?fit|pilates|crossfit|natacao/, ['Saúde', 'Cuidados pessoais'], 'Academia'],
  [/aluguel/, ['Moradia', 'Casa'], 'Aluguel'], [/condominio/, ['Moradia', 'Casa'], 'Condomínio'],
  [/\bluz\b|energia|cpfl|enel|neoenergia/, ['Moradia', 'Casa'], 'Energia'], [/\bagua\b|saae|sabesp/, ['Moradia', 'Casa'], 'Água'],
  [/\bgas\b|botijao/, ['Moradia', 'Casa'], 'Gás'], [/internet|wi-?fi|fibra/, ['Moradia', 'Casa'], 'Internet'],
  [/celular|recarga|\bvivo\b|\btim\b|\bclaro\b|telefone/, ['Moradia', 'Casa', 'Assinaturas'], 'Celular'],
  [/movel|sofa|geladeira|fogao|colchao|decoracao|material de construcao|tinta/, ['Moradia', 'Casa'], 'Móveis e reforma'],
  [/netflix|spotify|prime video|amazon prime|disney|\bhbo\b|\bmax\b|youtube|icloud|google one|assinatura|deezer|globoplay/, ['Assinaturas', 'Lazer'], 'Assinaturas'],
  [/cinema|\bshow\b|teatro|ingresso|balada|passeio|parque|festa/, ['Lazer'], 'Saídas'],
  [/\bjogo\b|steam|playstation|xbox|nintendo|hobby/, ['Lazer'], 'Hobbies'],
  [/hotel|pousada|airbnb|passagem aerea|latam|\bgol\b|azul linhas|viagem/, ['Viagem', 'Lazer'], 'Viagens'],
  [/roupa|camisa|camiseta|calca|vestido|tenis|sapato|calcado|renner|riachuelo|c&a|shein/, ['Compras'], 'Roupas e calçados'],
  [/shopee|mercado livre|amazon|aliexpress|magalu|magazine/, ['Compras'], 'Online'],
  [/fone|notebook|computador|monitor|tablet|eletronic|televisao|\btv\b/, ['Compras'], 'Eletrônicos'],
  [/cabelo|barbeiro|barbearia|salao|manicure|estetica|perfume|cosmetic|maquiagem|boticario|natura/, ['Cuidados pessoais', 'Saúde'], 'Beleza'],
  [/\bpet\b|racao|veterinari|banho e tosa|petz|cobasi/, ['Pets', 'Outros'], 'Pets'],
  [/fralda|creche|brinquedo|mesada|filh[oa]/, ['Família', 'Outros'], 'Filhos'],
  [/presente|aniversario|doacao|dizimo|oferta/, ['Presentes e doações', 'Outros'], 'Presentes'],
  [/ipva|iptu|imposto|\bdas\b|licenciamento|multa|cartorio|detran/, ['Impostos e taxas', 'Outros'], 'Impostos'],
  [/tarifa|anuidade|juros|\biof\b|taxa bancaria/, ['Impostos e taxas', 'Outros'], 'Taxas Bancárias'],
  [/faculdade|mensalidade escolar|curso|escola|livro|apostila|material escolar/, ['Educação'], ''],
  [/emprestimo|financiamento|prestacao|fatura|parcela do/, ['Pagto. Dívida', 'Dívidas'], ''],
  [/investi|poupanca|tesouro|\bcdb\b|acoes|cripto|reserva/, ['Investimentos'], ''],
];
const PISTAS_ENTRADA = [
  [/salario|holerite|adiantamento|\bvale\b|13|ferias|\bplr\b|bonus/, ['Salário', 'Renda Extra'], ''],
  [/freela|servico|bico|consultoria/, ['Renda Extra'], 'Freelance'],
  [/venda|vendi/, ['Renda Extra'], 'Vendas'],
  [/rendimento|dividendo|cashback|juros/, ['Renda Extra'], 'Rendimentos'],
];

const primeira = (t) => semAcento(t).split(/[^a-z0-9&]+/).find((p) => p.length > 3 && !/^(para|pela|pelo|com|compra|pagamento)$/.test(p));

export function sugerirCategoria(descricao, { categorias = [], lancamentos = [], receita = false } = {}) {
  const texto = semAcento(descricao).trim();
  if (texto.length < 3) return null;
  const acha = (nome) => categorias.find((c) => semAcento(c.nome) === semAcento(nome));
  const subDe = (c, nome) => (c.subcategorias || []).find((s) => semAcento(s) === semAcento(nome)) || '';
  const ehReceita = (l) => l.tipo === 'Receita' || l.natureza === 'Receita';
  const antes = lancamentos.filter((l) => ehReceita(l) === receita && !l.isTransferencia && !l.isAjuste && acha(l.categoria) && semAcento(l.categoria) !== 'outros').reverse();
  const palavra = primeira(texto);
  const igual = antes.find((l) => semAcento(l.descricao) === texto) || (palavra && antes.find((l) => primeira(l.descricao) === palavra));
  if (igual) return { categoria: igual.categoria, subcategoria: igual.subcategoria || '' };
  const palavraInteira = (n) => n.length > 2 && new RegExp(`(^|[^a-z0-9])${n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}([^a-z0-9]|$)`).test(texto);
  for (const c of categorias) for (const s of c.subcategorias || []) if (palavraInteira(semAcento(s))) return { categoria: c.nome, subcategoria: s };
  for (const c of categorias) if (semAcento(c.nome) !== 'outros' && palavraInteira(semAcento(c.nome))) return { categoria: c.nome, subcategoria: '' };
  for (const [re, nomes, sub] of receita ? PISTAS_ENTRADA : PISTAS) {
    if (!re.test(texto)) continue;
    const c = nomes.map(acha).find(Boolean);
    if (c) return { categoria: c.nome, subcategoria: subDe(c, sub) };
  }
  return null;
}
