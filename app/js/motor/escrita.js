// Como o texto de um lançamento fica escrito: a primeira palavra, as marcas e os
// nomes de gente com maiúscula; palavra comum no meio da frase, minúscula. Também
// tira da fala os recomeços ("quinhentos, quer dizer, seiscentos"). Sem DOM.
import { bancosCitaveis } from '../dados/bancos.js';
import { CATEGORIAS_PADRAO } from '../dados/categorias.js';
import { escreverMarcas, marcasEm } from './marcas.js';
import { arrumarFala } from './fala.js';

const chave = (t) => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const lista = (t) => t.trim().split(/\s+/);

const NOMES = new Set(lista(`
adriana adriano agatha alan alessandra alessandro alex alexandre alice aline alisson amanda ana anderson andre andrea andreia andressa angela antonia antonio ariane arthur artur beatriz benicio benjamin bernardo bia bianca breno bruna bruno caio camila carla carlos carol carolina caroline catarina cauã caue cecilia celia celso cesar cintia claudia claudio clarice cleber cristiane cristiano cristina daiane daniel daniela daniele danilo davi david debora denis denise diana diego diogo douglas eduarda eduardo elaine eliana eliane elias elisa elisangela eloa emanuel emanuelly emerson enzo erica erick erika estela ester evandro evelyn fabiana fabiano fabio fabricio felipe fernanda fernando francisca francisco gabriel gabriela geovana geraldo gilberto giovana giovanna giovanni gisele giulia guilherme gustavo heitor helena helio heloisa henrique hugo igor ingrid isaac isabel isabela isabele isabella isabelly isadora israel ivan jaqueline janaina jefferson jessica joana joao joaquim jonas jonathan jorge jose josefa joyce julia juliana juliane juliano julio junior karen karina kelly kevin laís lais lara larissa laura leandro leila leonardo leticia levi livia lorena lorenzo luan luana lucas lucia luciana luciano lucimar luis luisa luiz luiza manuela marcela marcelo marcia marcio marco marcos maria mariana marilia mario marlene mateus matheus mauricio mauro melissa miguel milena mirela miriam mirian monica murilo natalia nathalia nicolas nicole otavio pablo patricia paula paulo pedro pietra pietro priscila rafael rafaela raimundo raquel raul rebeca regina renan renata renato ricardo rita roberta roberto rodrigo rogerio ronaldo rosangela samara samuel sandra sara sarah sebastiao sergio severino sheila sidnei silvana silvia silvio simone sofia sophia sonia stefany suelen suzana tais tamires tania tatiana tatiane telma teresa thais thiago tiago tomas valdir valentina valeria vanessa vera vicente victor vinicius vitor viviane wagner walter wellington wesley william yasmin yuri zilda`).map(chave));
// também são palavras: só depois de "para", "com o", "dona"…
const NOMES_E_PALAVRAS = new Set(lista('rosa clara vitoria graca flora marina bela aurora celeste violeta gloria pilar linda branca iris margarida jasmim augusto luz noel'));
const SOBRENOMES = new Set(lista('silva santos souza sousa oliveira pereira lima ferreira costa rodrigues almeida nascimento alves carvalho araujo ribeiro barbosa barros gomes martins rocha dias moreira nunes marques machado mendes freitas cardoso ramos goncalves teixeira correia correa cavalcante cavalcanti monteiro moura batista campos castro andrade teodoro vieira pinto melo fernandes lopes soares azevedo'));
const ANTES_DE_GENTE = /^(?:para|pra|pro|com|ao|dona|dom|tia|tio|vovo|seu)$/;
const TRATAMENTO = /^(?:o|a|os|as|minha|meu|dona|tia|tio)$/;

const COMUNS = new Set([...CATEGORIAS_PADRAO.flatMap((c) => [c.nome, ...(c.subcategorias || [])]).join(' ').split(/[^\p{L}]+/u).map(chave).filter((p) => p.length > 1),
  ...lista(`a o as os e de da do das dos em no na nos nas num numa por para pra pro com sem ao aos pelo pela pelos pelas um uma uns umas que se ate sobre entre
  meu minha meus minhas seu sua seus suas nosso nossa ele ela eles elas este esta esse essa aquele aquela isso novo nova novos novas velho velha usado usada grande pequeno pequena outro outra
  carro moto bicicleta casa apartamento apto quarto sala cozinha banheiro quintal garagem escritorio trabalho empresa escola faculdade creche igreja hospital clinica praia viagem festa aniversario casamento formatura churrasco almoco jantar cafe lanche janta comida bebida cerveja vinho agua leite pao carne frango peixe arroz feijao frutas verduras legumes feira mercado supermercado padaria acougue restaurante lanchonete farmacia remedio remedios vitamina consulta exame dentista medico medica academia curso livro livros caderno mochila material uniforme mensalidade matricula
  combustivel gasolina etanol diesel oleo pneu pneus oficina mecanico revisao lavagem estacionamento pedagio passagem passagens onibus metro trem corrida taxi frete entrega
  geladeira fogao forno microondas cooktop coifa freezer frigobar lavadora secadora maquina lavar roupa louca lava loucas aspirador ventilador climatizador ar condicionado aquecedor purificador filtro liquidificador batedeira cafeteira torradeira sanduicheira chaleira ferro passar panela panelas fritadeira eletrica eletrico processador mixer espremedor
  sofa cama colchao guarda armario mesa cadeira cadeiras estante rack painel escrivaninha comoda criado mudo tapete cortina luminaria abajur lampada espelho quadro porta portas bocas litros polegadas lugares gavetas travesseiro lencol edredom toalha toalhas cobertor
  notebook computador monitor teclado mouse impressora celular telefone tablet televisao fone fones ouvido caixa som camera carregador cabo capa capinha pelicula relogio bateria memoria controle videogame jogo jogos console cadeira gamer
  tenis sapato sapatos sandalia chinelo bota camisa camisas camiseta camisetas calca calcas short bermuda vestido saia blusa casaco jaqueta moletom meia meias cueca calcinha sutia pijama terno gravata bone oculos bolsa carteira cinto mala
  corte cabelo barba unha unhas sobrancelha manicure pedicure salao perfume creme shampoo condicionador sabonete maquiagem desodorante
  cachorro gato racao veterinario vacina coleira banho tosa petshop
  aluguel condominio luz energia gas internet conta contas fatura boleto taxa multa imposto seguro parcela emprestimo financiamento pagamento compra venda servico conserto reforma obra tinta cimento piso limpeza produto produtos faxina diarista pedreiro eletricista encanador
  presente presentes brinquedo brinquedos boneca bola fralda fraldas filho filha filhos mae pai irmao irma avo sogra sogro primo prima amigo amiga amigos amigas familia namorada namorado esposa marido vizinho colega chefe professor professora
  cinema show teatro ingresso ingressos futebol piscina clube parque hotel pousada passeio balada bar pizza hamburguer sushi acai sorvete doce doces bolo salgado salgados chocolate marmita refrigerante suco kit par jogo pacote unidade duas dois tres quatro cinco seis
  janeiro fevereiro março abril maio junho julho agosto setembro outubro novembro dezembro segunda terça quarta quinta sexta sábado domingo feira
  hoje ontem semana mes ano dia noite manha tarde salario adiantamento freela extra bonus vale refeicao alimentacao transporte
  azul verde vermelho vermelha preto preta branco amarelo amarela cinza bege infantil masculino masculina feminino feminina inox`)].map(chave));
const LINHA = { slim: 'Slim', pro: 'Pro', max: 'Max', plus: 'Plus', ultra: 'Ultra', lite: 'Lite', mini: 'Mini', air: 'Air', note: 'Note', se: 'SE', fe: 'FE', oled: 'OLED', qled: 'QLED', gti: 'GTI' };
const SIGLAS = { tv: 'TV', pc: 'PC', usb: 'USB', ssd: 'SSD', hd: 'HD', gb: 'GB', tb: 'TB', led: 'LED', ipva: 'IPVA', iptu: 'IPTU', inss: 'INSS', fgts: 'FGTS', irpf: 'IRPF', cnh: 'CNH', rg: 'RG', cpf: 'CPF', cnpj: 'CNPJ', mei: 'MEI', plr: 'PLR', cdb: 'CDB', cdi: 'CDI', iof: 'IOF' };
const ALTO = (p) => p.charAt(0).toUpperCase() + p.slice(1);

const nomesDosBancos = bancosCitaveis().map(([, b]) => b).filter((b) => !/^(?:Caixa|Original|Next|Inter|Neon|Pan|XP|Rico)$/.test(b.nome)).map((b) => [new RegExp(`(?<![\\p{L}\\p{N}])${b.nome.normalize('NFD').replace(/[\u0300-\u036f]/g, '').split('').map((c) => ({ a: '[aáâã]', u: '[uú]', i: '[ií]', o: '[oó]' }[c.toLowerCase()] || c)).join('')}(?![\\p{L}\\p{N}])`, 'giu'), b.nome]);

const LUGAR = '(?:casa|apartamento|apto|ap|lote|bloco|quadra|unidade|torre|sala|loja|box|chal[ée])';
const SEPARA_LUGAR = new RegExp(`(?<=[\\p{L}\\p{N}])(?:\\s*,\\s*|\\s+)(?:d[ao] )?(?=${LUGAR} (?:n[ºo°.]* ?|n[úu]mero )?\\d)`, 'giu');
const TRACO_DITO = /\s*,?\s*(?<![\p{L}])(?:espa[çc]o,? )?(?:h[íi]fen|tra[çc]o|tracinho)(?:,? espa[çc]o)?(?![\p{L}])\s*,?\s*/giu;
/** Separa o que é do lugar: "taxa de obra, casa 289t" ou "taxa de obra hífen casa 289T" → "taxa de obra - casa 289T". */
export const separarLugar = (texto) => String(texto || '').replace(TRACO_DITO, ' - ')
  .replace(SEPARA_LUGAR, (x, i, t) => (/(?:^|[^\p{L}])(?:da|do|de|na|no|em|a|o|para|pra|com|e|minha|meu)$/iu.test(t.slice(0, i)) ? x : ' - '))
  .replace(new RegExp(`(?<![\\p{L}])(${LUGAR} (?:n[ºo°.]* ?|n[úu]mero )?\\d+) ?([a-z])(?![\\p{L}\\p{N}])`, 'giu'), (_, a, b) => a + b.toUpperCase());

/** Uma descrição que já veio pronta (da IA ou de quem corrige): "Gasto - Detalhe", cada lado com a inicial maiúscula. */
export function arrumarDescricao(texto) {
  let t = separarLugar(texto).replace(/\s+[–—]\s+/g, ' - ').replace(/[\s.;]+$/, '').trim();
  if ((t.match(/,/g) || []).length === 1 && !/,\d|\se\s/.test(t)) t = t.replace(/\s*,\s*/, ' - ');
  return capitalizar(t.split(' - ').map((x) => x.trim()).filter(Boolean).map((x) => x.charAt(0).toUpperCase() + x.slice(1)).join(' - '));
}

/** Põe as maiúsculas no lugar. Palavra que o app não conhece fica como veio. */
export function capitalizar(texto) {
  let t = escreverMarcas(String(texto || '').normalize('NFC').replace(/\s+/g, ' ').trim());
  for (const [re, nome] of nomesDosBancos) t = t.replace(re, nome);
  const fixas = [...marcasEm(t).map((m) => [m.de, m.ate, m.marca.tipo]), ...nomesDosBancos.flatMap(([re]) => [...t.matchAll(re)].map((x) => [x.index, x.index + x[0].length, 'banco']))];
  let comeco = true, antes = '', gente = false, modelo = -1;
  return t.replace(/[\p{L}\p{N}]+(?:['’][\p{L}]+)?/gu, (p, i) => {
    const inicio = comeco || /(?:^|[.!?…]\s|\s-\s)["“(]*$/.test(t.slice(0, i));
    comeco = false;
    const k = chave(p), fixa = fixas.find(([de, ate]) => i >= de && i < ate);
    const voltar = (x, ehGente = false) => { antes = k; gente = ehGente; return x; };
    if (fixa) { if (fixa[2] === 'linha' || fixa[2] === 'fabricante') modelo = 4; return voltar(p); }
    modelo -= 1;
    if (LINHA[k] && modelo >= 0 && !(k === 'se' && modelo < 1)) return voltar(LINHA[k]);
    if (modelo >= 0 && /^[a-z]\d{1,3}$/.test(k)) return voltar(p.toUpperCase()); // Galaxy A54
    if (SIGLAS[k]) return voltar(SIGLAS[k]);
    const chamado = ANTES_DE_GENTE.test(antes) || TRATAMENTO.test(antes);
    if ((NOMES.has(k) && !/ç/i.test(p)) || (NOMES_E_PALAVRAS.has(k) && ANTES_DE_GENTE.test(antes)) || (gente && SOBRENOMES.has(k))) return voltar(ALTO(p.length > 1 && p === p.toUpperCase() ? p.toLowerCase() : p), true);
    if (inicio) return voltar(ALTO(p));
    if (/\d/.test(p) || (p.length > 1 && p === p.toUpperCase())) return voltar(COMUNS.has(k) ? p.toLowerCase() : p);
    if (COMUNS.has(k) || /(?:cao|coes|mente|dade|dades)$/.test(k)) return voltar(p.toLowerCase(), gente && /^(?:da|de|do|dos|das)$/.test(k));
    return voltar(p, gente && chamado);
  });
}

const F = '(?![\\p{L}\\p{N}])', I = '(?<![\\p{L}\\p{N}])';
const ERREI = '\\s*(?:[,.…]+\\s*)?(?:(?:quer dizer|ou melhor|corrigindo|melhor dizendo)|(?<=[,.…]\\s*)(?:ali[áa]s|digo|n[ãa]o,? (?:espera|pera|perd[ãa]o|desculpa)|perd[ãa]o|desculpa|opa))[\\s,.…]+(?:(?:[ée]|foi|s[ãa]o|foram) )?';
const DINHEIRO = '(?:R\\$ ?)?\\d[\\d.]*(?:,\\d{1,2})?(?: ?mil)?(?: (?:reais|real))?';
const DATA = '(?:dia )?\\d{1,2}(?: de \\p{L}+(?: de \\d{4})?|/\\d{1,2}(?:/\\d{2,4})?)';
const TROCAS = [`((?:em )?\\d+ ?(?:x|vezes|parcelas))ERREI((?:em )?\\d+ ?(?:x|vezes|parcelas))`, `(dia \\d{1,2}|${DATA})ERREI(dia \\d{1,2}|${DATA})`, `(${DINHEIRO})ERREI(${DINHEIRO})`, '(\\p{L}+)ERREI(\\p{L}+)']
  .map((r) => new RegExp(`${I}${r.replace('ERREI', ERREI)}${F}`, 'giu'));
// "50, não, 60": entre dois valores, o "não" sozinho também é correção
TROCAS.push(new RegExp(`${I}(${DINHEIRO})\\s*[,.…]*\\s*n[ãa]o\\s*[,.…]\\s*(?:(?:[ée]|foi|foram) )?(${DINHEIRO})${F}`, 'giu'));
const PEDACO = new RegExp(`${I}(\\p{L}{2,})(?:-|…|\\.{3})\\s*(?=\\1\\p{L})`, 'giu');       // "gela… geladeira"
const MULETAS = new RegExp(`(?:^|(?<=[,.]\\s))(?:ent[ãa]o|tipo assim|tipo|assim|bom(?! dia)|olha|deixa eu ver|vamos l[áa]|como [ée] que [ée]|sei l[áa]|[ée](?=\\.{3}|…|,))(?![\\p{L}\\p{N}])[\\s,.…]+`, 'giu');

/** Vale o que foi dito por último: "500, quer dizer, 600 reais" → "600 reais". */
export const semRecomeco = (texto) => TROCAS.reduce((t, re) => t.replace(re, '$2'), texto);

/** A fala sem gaguejo, muleta nem palavra repetida. */
export const limparFala = (texto) => arrumarFala(String(texto || '').replace(PEDACO, '').replace(MULETAS, ''));
