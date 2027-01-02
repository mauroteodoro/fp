// A pergunta que o app não entendeu, sem o que diz de quem é: nomes, marcas, bancos, valores,
// datas e contatos viram [nome], [marca], [banco], [valor]… Na dúvida, esconde. Sem DOM.
// A pessoa ainda vê o resultado antes de mandar (telas/ensinar.js).
import { semNumeros } from './mascara-numeros.js';
import { marcasEm } from './marcas.js';
import { palavraDoApp } from './pedidos.js';
import { bancosCitaveis } from '../dados/bancos.js';
import { CATEGORIAS_PADRAO } from '../dados/categorias.js';

export const MAIOR = 200; // letras; texto comprido costuma contar a vida da pessoa, e não vai
const semAcento = (t) => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const lista = (t) => new Set(t.trim().split(/\s+/));

/** Palavras comuns que ficam, mesmo escritas com maiúscula ou dentro de um lançamento. */
const COMUNS = lista(`quem qual quais quanto quantos quantas quando onde como porque seria sera acho acha tenta tente explica explique explicar ajuda ajude ajudar compara comparar organiza organizar
 planeja planejar simula simular projeta imagina suponha vou vamos vai indica sugere sugira recomenda avisa lembrete corta cortar reduzir trocar muda mudar mude edita editar apaga apagar exclui cria criar abre abrir ir
 meta cartao cartoes fatura faturas limite conta contas corrente poupanca cofrinho dinheiro imposto impostos juros taxa taxas emprestimo financiamento consorcio investimento investimentos investir render rendimento
 casa carro moto aluguel condominio luz agua gas internet telefone celular escola faculdade curso farmacia medico dentista academia viagem passeio presente roupa sapato padaria lanche almoco janta jantar restaurante
 mae pai filho filha filhos marido esposa namorado namorada amigo amiga tio tia primo prima avo sogra sogro chefe cachorro gato familia
 manha tarde noite semana mes ano dia dias meses anos hoje ontem amanha sempre nunca antes depois durante desde sobre contra sem outro outra outros outras menor maior primeiro ultimo proximo
 extrato categoria subcategoria lancamento lancamentos historico grafico relatorio calendario evento eventos salario bonus hora horas extra extras trabalho emprego empresa simulador rescisao aviso previo
 streaming jogo jogos livro livros show festa natal pascoa carnaval feriado cerveja cafe doce pizza gasolina combustivel seguro manutencao conserto oficina estacionamento pedagio onibus metro`);

/** Nomes de gente mais comuns: valem até em letra minúscula, como o ditado escreve. */
const NOMES = lista(`adriana adriano alan alana alessandra alessandro alex alexandra alexandre alice aline alisson amanda ana anderson andre andrea andreia andressa angela angelica anna antonia antonio aparecida ariane arthur artur augusto
 barbara beatriz benedita benedito benicio benjamin bernardo bia bianca breno brenda bruna bruno caio camila camilo carla carlos carol carolina caroline cassia cassio catarina cauã caua cecilia celia celso cesar cicero cintia clara claudia claudio cleber cleide clovis cristian cristiane cristiano cristina
 daiane daniel daniela daniele danielle danilo davi david debora denis denise diana diego diogo douglas eder edson eduarda eduardo elaine eliana eliane elias elisa elisangela elizabete eloa emanuel emanuelly emerson emilly enzo eric erica erick erika ester eva evandro everton
 fabiana fabiano fabio fabricio felipe fernanda fernando filipe flavia flavio francisca francisco franciele gabi gabriel gabriela gabrielle geovana geraldo gilberto gilmar gilson giovana giovanna giovanni gisele gislaine glaucia guilherme gustavo
 heitor helena helio heloisa henrique henry hugo iago igor ines ingrid isaac isabel isabela isabella isabelle isadora isis ivan ivone jacqueline jair janaina jaqueline jean jeferson jefferson jessica joana joao joaquim jonas jonatas jonathan jorge jose josefa josiane josue juca julia juliana juliano julio junior jussara
 kaique karen karina karla katia kauan keila kelly kevin laila lais lara larissa laura lavinia leandro leia leila leo leonardo leticia lia lidia lilian liliane livia lorena lorenzo luan luana lucas lucia luciana luciano luciene luis luisa luiz luiza luna
 maicon maira manoel manuela marcela marcelo marcia marcio marcos margarida maria mariana mariane marilene marina mario marisa maristela marlene marli marta mateus matheus mauricio mauro max maya mayara melissa miguel milena milton miriam moises monica monique murilo
 nadia natalia natan nathalia neide nelson neusa nicolas nicole nilson noah odair olivia orlando osvaldo otavio pablo paloma pamela patricia paula paulo pedro pietra pietro priscila rafael rafaela raimunda raimundo ramon raquel raul rebeca regiane regina reginaldo reinaldo renan renata renato ricardo rita roberta roberto robson rodrigo rogerio romulo ronaldo rosana rosangela roseli rosemeire rubens ruan ruth ryan
 sabrina samanta samara samuel sandra sandro sara sarah sebastiao sergio sheila sidnei silvana silvia silvio simone sofia solange sonia sophia stefany stella suelen sueli suzana taina tais tamires tania tatiana tatiane teresa teresinha terezinha thais thales theo thiago tiago tomas ulisses valentina valeria valmir vanderlei vanessa vera veronica vicente victor victoria vinicius vitor viviane vilma wagner walter wanderson washington wellington wesley william willian yago yara yasmin yuri zeca zelia
 silva santos oliveira souza sousa rodrigues ferreira alves pereira gomes ribeiro carvalho almeida lopes soares fernandes vieira barbosa rocha dias nascimento andrade moreira nunes marques machado mendes freitas cardoso ramos goncalves santana teixeira araujo`);
['dias'].forEach((w) => NOMES.delete(w));

const APRESENTA = /(?<![\p{L}])(?:dona|seu|sr|sra|senhor|senhora|dr|dra|doutor|doutora|tio|tia|vov[óô]|prim[oa]|amig[oa]|vizinh[oa]|chamad[oa])\.?\s+$/iu;
// "paguei pro fulano", "devo para a fulana", "pix do fulano"
const ENTREGA = /(?<![\p{L}])(?:pag\p{L}+|dev\p{L}+|emprest\p{L}+|transfer\p{L}+|mand\p{L}+|receb\p{L}+|pix|cobr\p{L}+)(?:\s+(?:um|o|pix|dinheiro|\[valor\]|\[número\]))*\s+(?:pr[oa]|para|ao?|à|d[eoa]|com)(?:\s+(?:o|a|meu|minha))?\s+$/iu;

const DE_TODOS = new Set(CATEGORIAS_PADRAO.flatMap((c) => [c.nome, ...(c.subcategorias || [])]).flatMap((n) => semAcento(n).split(/[^a-z]+/)).filter(Boolean));
const comum = (w) => palavraDoApp(w) || COMUNS.has(w) || DE_TODOS.has(w);

/** Toda palavra escrita pela pessoa em qualquer registro dela. */
function palavrasDela(dados) {
  const achadas = new Set();
  const andar = (x, fundo = 0) => {
    if (typeof x === 'string') { if (!/^(data:|https?:)/.test(x)) for (const w of semAcento(x).split(/[^a-z]+/)) if (w.length > 2) achadas.add(w); } else if (x && typeof x === 'object' && fundo < 8) for (const v of x instanceof Map ? x.values() : Object.values(x)) andar(v, fundo + 1);
  };
  const b = dados.brutos || {};
  // só os valores: o nome do campo ("descricao") não é da pessoa
  [b.raiz, b.contas, b.categorias, b.despesas, dados.conta, dados.perfil, dados.contas, dados.cartoes, dados.metas].forEach((x) => andar(x));
  for (const l of dados.lancamentos || []) andar([l.descricao, l.descricaoOriginal, l.observacao, l.subcategoria, l.categoria]);
  return achadas;
}

/** O texto limpo, ou '' quando não sobra nada que ensine o app. */
export function mascarar(pergunta, dados) {
  let t = String(pergunta || '').normalize('NFC').replace(/[[\]]/g, ' ').replace(/\s+/g, ' ').trim();
  for (const m of marcasEm(t).reverse()) t = `${t.slice(0, m.de)}[marca]${t.slice(m.ate)}`;
  for (const [, b] of bancosCitaveis(dados.contas || [])) {
    const alvo = semAcento(b.nome);
    if (alvo.length < 2) continue;
    // sem acento, cada letra continua no mesmo lugar: NFC de um lado, letra a letra do outro
    for (let de; (de = acharInteira(t, alvo)) >= 0;) t = `${t.slice(0, de)}[banco]${t.slice(de + alvo.length)}`;
  }
  t = semNumeros(t);
  const dela = palavrasDela(dados);
  let saida = '', fim = 0;
  for (const m of t.matchAll(/\[[^\]]+\]|\p{L}[\p{L}\p{M}'’-]*/gu)) {
    saida += t.slice(fim, m.index);
    fim = m.index + m[0].length;
    saida += m[0][0] === '[' || !esconder(m[0], t.slice(0, m.index), dela) ? m[0] : '[nome]';
  }
  t = (saida + t.slice(fim)).replace(/\[nome\](?:\s+(?:(?:d[aeo]s?|e)\s+)?\[nome\])+/g, '[nome]').replace(/\s+/g, ' ').trim();
  const sobrou = t.replace(/\[[^\]]+\]/g, ' ').match(/\p{L}{2,}/gu) || [];
  return sobrou.length >= 2 && t.length <= MAIOR ? t : '';
}

const letras = (t) => [...t].map((c) => semAcento(c)[0] ?? c).join('');
function acharInteira(t, alvo) {
  const x = letras(t);
  for (let de = x.indexOf(alvo); de >= 0; de = x.indexOf(alvo, de + 1)) if (!/[\p{L}\p{N}[]/u.test(x[de - 1] || ' ') && !/[\p{L}\p{N}\]]/u.test(x[de + alvo.length] || ' ')) return de;
  return -1;
}

function esconder(palavra, antes, dela) {
  const partes = semAcento(palavra).split(/[^a-z]+/).filter(Boolean);
  const comeco = !antes.trim() || /[.!?…:]\s*$/.test(antes);
  const maiuscula = /^\p{Lu}/u.test(palavra);
  return partes.some((w) => {
    if (w === 'marco' && !/ç/i.test(palavra) && maiuscula) return true; // o Marco, não o mês
    if (NOMES.has(w) && !palavraDoApp(w)) return true;
    if (comum(w)) return false;
    if (maiuscula && (w.length > 1 || !comeco)) return true;
    return dela.has(w) || APRESENTA.test(antes) || ENTREGA.test(antes);
  });
}
