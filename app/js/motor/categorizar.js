// Que categoria combina com a descrição? Primeiro, o que a própria pessoa fez
// antes; depois, o nome de uma categoria ou subcategoria dela; por último,
// palavras conhecidas. Sem DOM; devolve { categoria, subcategoria } ou null.

import { subcategoriaParecida } from '../dados/categorias.js';
import { acharMarca } from './marcas.js';

export const semAcento = (t) => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

const ACESSORIO = /(?:capinha|capa|pelicula|carregador|cabo|suporte|case)\b.*\b(?:celular|iphone|galaxy|notebook|tablet|ipad)/; // "capinha do celular" não é a conta do celular
// [palavras, nomes de categoria que servem (na ordem), subcategoria]
const PISTAS = [
  // o que se paga para comprar a casa: antes de "obra" e "casa"
  [/taxa (?:de|da) obra|juros (?:de|da) obra|evolucao (?:de|da) obra|\bitbi\b|escritura|(?:entrada|sinal|parcela|prestacao|documentacao|registro|compra) d[aeo] (?:minha |meu |nossa |nosso )?(?:casa|apartamento|apto|imovel|terreno|lote)\b/, ['Moradia', 'Casa'], 'Compra do imóvel'],
  // coisas para a casa: antes das outras, para "forno para pizza" não virar delivery
  [/geladeira|refrigerador|frigobar|freezer|fogao|cooktop|\bforno\b|micro-?ondas|lava ?(?:e seca|loucas?|roupas?)|lavadora|secadora de roupa|maquina de (?:lavar|secar|cafe|costura|pao)|\bair ?fryer\b|fritadeira|liquidificador|batedeira|cafeteira|torradeira|sanduicheira|grill|chaleira|panela eletrica|panela de pressao eletrica|espremedor|processador de alimentos|\bmixer\b|aspirador|ventilador|climatizador|ar[- ]condicionado|aquecedor|umidificador|purificador|bebedouro|ferro de passar|\bcoifa\b|exaustor|depurador|eletrodomestico|nespresso/, ['Casa', 'Moradia'], 'Eletrodomésticos'],
  [/\bmove(?:l|is)\b|\bsofa\b|guarda[- ]?roupa|\bcama\b(?!, mesa)|colchao|comoda\b|criado[- ]mudo|escrivaninha|estante|\brack\b|painel de tv|\bmesa\b|cadeiras?\b|poltrona|armario|prateleira|beliche|berco|penteadeira|aparador|sapateira|\bpuff\b/, ['Casa', 'Moradia'], 'Móveis'],
  [/decoracao|cortina|tapete|luminaria|abajur|\bquadros?\b|espelho|\bvasos?\b|almofada|papel de parede|persiana/, ['Casa', 'Moradia'], 'Decoração'],
  [/panelas?\b|\bpratos\b|talheres|\bcopos?\b|frigideira|assadeira|\bpotes?\b|garrafa termica|utensilio|\blouca\b|tramontina/, ['Casa', 'Moradia'], 'Utensílios'],
  [/lencol|lencois|edredom|cobertor|travesseiro|toalhas?\b|jogo de cama|\bmanta\b|fronha/, ['Casa', 'Moradia'], 'Cama, mesa e banho'],
  [/produtos? de limpeza|limpeza da casa|faxina|diarista|detergente|sabao em po|desinfetante|amaciante|vassoura|\brodo\b/, ['Casa', 'Moradia'], 'Limpeza'],
  [/reforma|material de construcao|\btintas?\b|cimento|\bpisos?\b|azulejo|pedreiro|pintor|eletricista|encanador|marceneiro|chaveiro|torneira|chuveiro|conserto d[ao] (?:casa|telhado|pia|porta|portao)|leroy merlin|telhanorte/, ['Casa', 'Moradia'], 'Reforma e consertos'],
  [/ifood|i-food|99 ?food|uber ?eats|rappi|delivery|lanche|pizza|hamburg|burger|mc ?donald|sushi|acai|sorvete|marmita/, ['Alimentação'], 'Delivery'],
  [/restaurante|almoco|jantar|churrasc|lanchonete|\bbar\b|cerveja|boteco/, ['Alimentação'], 'Restaurantes'],
  [/padaria|\bpao\b|\bcafe\b|confeitaria/, ['Alimentação'], 'Padaria'],
  [/mercado(?! pago| livre)|supermercado|atacad|feira|acougue|hortifruti|sacolao|assai|atacadao|carrefour/, ['Alimentação'], 'Supermercado'],
  [/gasolina|etanol|combustivel|alcool|diesel|\bposto\b|abastec|shell|ipiranga/, ['Transporte', 'Carro'], 'Combustível'],
  [/uber(?! ?eats)|\b99(?:pop| pop|moto)?\b|taxi|corrida|indrive/, ['Transporte'], 'Aplicativo'],
  [/onibus|metro\b|passagem|\btrem\b|bilhete/, ['Transporte'], 'Transporte Público'],
  [/pneu|amortecedor|bateria do carro/, ['Transporte', 'Carro'], 'Peças e pneus'],
  [/lavagem|lava ?rapido|lava ?jato/, ['Transporte', 'Carro'], 'Lavagem'],
  [/oficina|mecanico|revisao|\boleo\b/, ['Transporte', 'Carro'], 'Manutenção'],
  [/estacionamento|pedagio|zona azul/, ['Transporte', 'Carro'], 'Estacionamento e pedágio'],
  [/suplemento|whey|creatina|vitamina/, ['Saúde'], 'Suplementos'],
  [/dentista|odontolog|aparelho dental|clareamento/, ['Saúde'], 'Dentista'],
  [/psicolog|terapia|psiquiatr/, ['Saúde'], 'Terapia'],
  [/oculos de grau|\botica\b|lentes? de contato/, ['Saúde'], 'Ótica'],
  [/farmacia|drogaria|remedio|droga ?raia|drogasil/, ['Saúde'], 'Farmácia'],
  [/medico|consulta|fisioterap|nutricion/, ['Saúde'], 'Consultas'],
  [/exame|laboratorio/, ['Saúde'], 'Exames'],
  [/convenio|plano de saude|unimed|amil|hapvida|odonto/, ['Saúde'], 'Convênio'],
  [/academia|smart ?fit|pilates|crossfit|natacao/, ['Saúde', 'Cuidados pessoais'], 'Academia'],
  [/seguro residencial|seguro da casa/, ['Moradia'], 'Seguro residencial'],
  [/aluguel (?:de|do) (?:carro|veiculo)|localiza|movida/, ['Viagem', 'Transporte'], 'Aluguel de carro'],
  [/aluguel/, ['Moradia', 'Casa'], 'Aluguel'], [/condominio/, ['Moradia', 'Casa'], 'Condomínio'],
  [/\bluz\b|energia|cpfl|enel|neoenergia/, ['Moradia', 'Casa'], 'Energia'], [/\bagua\b|saae|sabesp/, ['Moradia', 'Casa'], 'Água'],
  [/\bgas\b|botijao/, ['Moradia', 'Casa'], 'Gás'], [/internet|wi-?fi|fibra/, ['Moradia', 'Casa'], 'Internet'],
  [/\biphone\b|galaxy (?:a|s|m|z)\d*|\bredmi\b|\bmoto (?:g|edge)|smartphone|(?:celular|aparelho) novo|(?:celular|telefone) (?:samsung|motorola|xiaomi|apple|realme|lg)/, ['Compras'], 'Celulares'],
  [/celular|recarga|\bvivo\b|\btim\b|\bclaro\b|telefone/, ['Moradia', 'Casa', 'Assinaturas'], 'Celular'],
  [/spotify|deezer|apple music/, ['Assinaturas', 'Lazer'], 'Música'],
  [/icloud|google one|chatgpt|\bcanva\b|microsoft 365|office 365|dropbox/, ['Assinaturas', 'Lazer'], 'Apps e nuvem'],
  [/xbox game pass|playstation plus|nintendo switch online/, ['Assinaturas', 'Lazer'], 'Games'],
  [/netflix|prime video|amazon prime|disney|\bhbo\b|globoplay|crunchyroll|paramount|apple tv|telecine|youtube/, ['Assinaturas', 'Lazer'], 'Streaming'],
  [/assinatura/, ['Assinaturas', 'Lazer'], ''],
  [/cinema|cinemark|cinepolis|\bshow\b|teatro|ingresso/, ['Lazer'], 'Cinema e shows'],
  [/balada|passeio|parque|festa/, ['Lazer'], 'Saídas'],
  [/\bjogos?\b|steam|playstation|xbox|nintendo|videogame|roblox|\bgames?\b/, ['Lazer'], 'Jogos'],
  [/hobby/, ['Lazer'], 'Hobbies'],
  [/hotel|pousada|airbnb|passagem aerea|latam|\bgol\b|azul linhas|viagem/, ['Viagem', 'Lazer'], 'Viagens'],
  [/perfume/, ['Cuidados pessoais'], 'Perfumes'],
  [/manicure|pedicure|\bunhas?\b/, ['Cuidados pessoais'], 'Unhas'],
  [/cabelo|barbeiro|barbearia|\bbarba\b/, ['Cuidados pessoais'], 'Cabelo e barba'],
  [/oculos|relogio|bolsa\b|mochila|carteira de couro|\bcinto\b|colar|pulseira|brinco/, ['Compras'], 'Acessórios'],
  [/roupa|camisa|camiseta|calca|vestido|tenis|sapato|calcado|jaqueta|moletom|bermuda|shorts?\b|blusa|\bsaia\b|sandalia|chinelo|\bbota\b|renner|riachuelo|c&a|shein|hering|pernambucanas|marisa/, ['Compras'], 'Roupas e calçados'],
  [/\bfones?\b|airpods|notebook|computador|monitor|tablet|\bipad\b|macbook|kindle|eletronic|televisao|\btv\b|impressora|teclado|\bmouse\b|caixa de som|camera|echo dot|chromecast|roteador/, ['Compras'], 'Eletrônicos'],
  [/shopee|mercado livre|amazon|aliexpress|magalu|magazine luiza|tiktok shop|\btemu\b|casas bahia|americanas/, ['Compras'], 'Online'],
  [/salao|estetica|cosmetic|maquiagem|boticario|natura/, ['Cuidados pessoais', 'Saúde'], 'Beleza'],
  [/\bpet\b|racao|veterinari|banho e tosa|petz|cobasi/, ['Pets', 'Outros'], 'Pets'],
  [/fralda/, ['Família', 'Outros'], 'Fraldas'],
  [/creche|\bbaba\b/, ['Família', 'Outros'], 'Creche'],
  [/brinquedo/, ['Família', 'Outros'], 'Brinquedos'],
  [/mesada|filh[oa]/, ['Família', 'Outros'], 'Filhos'],
  [/presente|aniversario|doacao|dizimo|oferta/, ['Presentes e doações', 'Outros'], 'Presentes'],
  [/imposto de renda|\birpf\b/, ['Impostos e taxas', 'Outros'], 'Imposto de Renda'],
  [/multa/, ['Impostos e taxas', 'Outros'], 'Multas'],
  [/ipva|iptu|imposto|\bdas\b|licenciamento|multa|cartorio|detran/, ['Impostos e taxas', 'Outros'], 'Impostos'],
  [/tarifa|anuidade|juros|\biof\b|taxa bancaria/, ['Impostos e taxas', 'Outros'], 'Taxas Bancárias'],
  [/ingles|espanhol|idioma|duolingo/, ['Educação'], 'Idiomas'],
  [/material escolar|apostila|caderno|papelaria|kalunga|\bcaneta|sulfite/, ['Educação'], 'Material Escolar'],
  [/\blivros?\b/, ['Educação'], 'Livros'],
  [/\bcursos?\b|udemy|alura|hotmart/, ['Educação'], 'Cursos'],
  [/faculdade|mensalidade escolar|escola/, ['Educação'], ''],
  [/investi|poupanca|tesouro|\bcdb\b|acoes|cripto|reserva/, ['Investimentos'], ''],
];
// quitar o que se deve; compra parcelada ou no cartão não é dívida, é a compra
const PISTAS_DIVIDA = [
  [/fatura|cartao/, 'Cartão de Crédito'], [/emprestimo|consignado/, 'Empréstimo'], [/financiamento|consorcio/, 'Financiamento'],
  [/acordo|renegoci/, 'Renegociação'], [/cheque especial/, 'Cheque especial'], [/./, ''],
];
const PISTAS_ENTRADA = [
  [/salario|holerite|adiantamento|\bvale\b|13|ferias|\bplr\b|bonus/, ['Salário', 'Renda Extra'], ''],
  [/freela|servico|bico|consultoria/, ['Renda Extra'], 'Freelance'],
  [/venda|vendi/, ['Renda Extra'], 'Vendas'],
  [/aluguel/, ['Renda Extra'], 'Aluguel recebido'],
  [/cashback/, ['Renda Extra'], 'Cashback'],
  [/reembolso/, ['Renda Extra'], 'Reembolso'],
  [/rendimento|dividendo|juros/, ['Renda Extra'], 'Rendimentos'],
];

const primeira = (t) => semAcento(t).split(/[^a-z0-9&]+/).find((p) => p.length > 3 && !/^(para|pela|pelo|com|compra|pagamento|taxa|parcela|prestacao|mensalidade|conta)$/.test(p));

const RE_DIVIDA = /\b(?:emprestimo|consignado|financiamento|consorcio|divida|renegociacao|acordo (?:do|da|com)|cheque especial|parcela d[oa] (?:acordo|emprestimo|financiamento|divida))\b|\bfatura(?! d[ae] (?:luz|agua|energia|gas|internet|celular|telefone|vivo|claro|tim|oi)\b)|\b(?:paguei|pagar|pagamento d[eo]|quitar|quitei)(?: (?:o|a|meu|minha))? cartao\b/;
/** Fala em pagar o que deve (fatura, empréstimo, acordo), e não em comprar algo com o cartão? */
export const falaDeDivida = (texto) => RE_DIVIDA.test(semAcento(texto));
const DE_DIVIDA = /divida/, DE_ENTRADA = /^(?:salario|renda|receitas?|ganhos?)/;

export function sugerirCategoria(descricao, { categorias = [], lancamentos = [], receita = false } = {}) {
  const texto = semAcento(descricao).trim();
  if (texto.length < 3) return null;
  const divida = !receita && falaDeDivida(texto);
  // compra nunca vai para dívida, e gasto não vai para uma categoria de entrada
  const serve = (nome) => { const n = semAcento(nome); return (divida || !DE_DIVIDA.test(n)) && (receita || !DE_ENTRADA.test(n)); };
  const acha = (nome) => categorias.find((c) => semAcento(c.nome) === semAcento(nome));
  const subDe = subcategoriaParecida;
  const porPista = () => {
    if (divida) {
      const c = categorias.find((x) => DE_DIVIDA.test(semAcento(x.nome)));
      if (c) return { categoria: c.nome, subcategoria: subDe(c, PISTAS_DIVIDA.find(([re]) => re.test(texto))[1]) };
    }
    for (const [re, nomes, sub] of receita ? PISTAS_ENTRADA : PISTAS) {
      if (!re.test(texto)) continue;
      const c = nomes.map(acha).find(Boolean);
      if (c) return { categoria: c.nome, subcategoria: subDe(c, sub) };
    }
    return null;
  };
  const ehReceita = (l) => l.tipo === 'Receita' || l.natureza === 'Receita';
  const antes = lancamentos.filter((l) => ehReceita(l) === receita && !l.isTransferencia && !l.isAjuste && acha(l.categoria) && semAcento(l.categoria) !== 'outros' && serve(l.categoria)).reverse();
  const palavra = primeira(texto);
  const empresa = (t) => acharMarca(t, { tipo: 'empresa' })?.id; // "Mercado Livre" não é o "Mercado do mês"
  const igual = antes.find((l) => semAcento(l.descricao) === texto) || (palavra && antes.find((l) => primeira(l.descricao) === palavra && empresa(l.descricao) === empresa(descricao)));
  if (igual) {
    // foi para Moradia quando ainda não havia Casa, com Eletrodomésticos e Móveis
    const p = /^(?:moveis e reforma)?$/.test(semAcento(igual.subcategoria)) ? porPista() : null;
    if (p?.categoria === 'Casa' && semAcento(igual.categoria) === 'moradia') return p;
    return { categoria: igual.categoria, subcategoria: igual.subcategoria || (p?.categoria === igual.categoria ? p.subcategoria : '') };
  }
  const palavraInteira = (n) => n.length > 2 && new RegExp(`(^|[^a-z0-9])${n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}([^a-z0-9]|$)`).test(texto);
  const minhas = categorias.filter((c) => serve(c.nome) && (!receita || categorias.every((x) => !DE_ENTRADA.test(semAcento(x.nome))) || DE_ENTRADA.test(semAcento(c.nome))));
  // o nome mais longo ganha: "aluguel de carro" antes de "aluguel"
  const porNome = minhas.flatMap((c) => (c.subcategorias || []).map((s) => ({ categoria: c.nome, subcategoria: s })))
    .filter((x) => palavraInteira(semAcento(x.subcategoria))).sort((a, b) => b.subcategoria.length - a.subcategoria.length)[0];
  if (!receita && ACESSORIO.test(texto) && acha('Compras')) return { categoria: acha('Compras').nome, subcategoria: subDe(acha('Compras'), 'Acessórios') };
  if (porNome) return porNome;
  // "luz da casa": casa é o lugar; só decide se nada mais disser o que é
  const pelaCategoria = minhas.find((c) => !['outros', 'casa'].includes(semAcento(c.nome)) && palavraInteira(semAcento(c.nome)));
  if (pelaCategoria) return { categoria: pelaCategoria.nome, subcategoria: '' };
  const casa = minhas.find((c) => semAcento(c.nome) === 'casa');
  return porPista() || (casa && palavraInteira('casa') ? { categoria: casa.nome, subcategoria: '' } : null);
}
