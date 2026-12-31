// Quando o app não limpa um lançamento falado sozinho, a IA ajuda. Aqui se decide
// quando vale pedir (a cota grátis é de todos) e o que aceitar da resposta: ela só
// arruma o que a pessoa disse; valor, data, parcelas e cartão são sempre do app. Sem DOM.
import { falaDeDivida } from './categorizar.js';
import { capitalizar } from './escrita.js';
import { numerosFalados } from './assistente.js';

const chave = (t) => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const palavras = (t) => chave(t).match(/[a-z0-9]+/g) || [];
const ENROLADA = /\b(?:que|eu|aquel[ea]s?|daquel[ea]s?|tipo|assim|entao|comprei|foi|estava|tava|era|ele|ela|meio|sabe|acho|ne|la)\b|\.{3}|…/;
const PEDIDO = /\b(?:coloc\w+|lanc(?:a|ar|e)|anot(?:a|ar|e)|registr(?:a|ar|e)|por favor|favor|descricao|valor|observacao|forma de|voce|pra mim|para mim)\b/;
const NAO_E_ITEM = /\b(?:cartao|credito|debito|pix|parcelas?|parcelad[oa]|vezes|reais|r\$|compra foi|data da|janeiro|fevereiro|marco|abril|maio|junho|julho|agosto|setembro|outubro|novembro|dezembro)\b/;

// mais de um assunto (frases separadas): a IA não junta nem resume
const VARIAS = /\n|[.!?] (?=\p{Lu})/u;

/** A descrição ainda tem jeito de conversa: o pedido, o nome de um campo ou frase demais. */
export function pareceFala(descricao) {
  const d = chave(descricao);
  return ENROLADA.test(d) || PEDIDO.test(d) || palavras(d).length > 7 || d.split(' - ').length > 2;
}

/** A descrição ou a observação ainda parece fala, ou ninguém sabe a categoria? */
export function precisaLapidar(f) {
  const o = chave(f.observacao);
  return pareceFala(f.descricao) || (palavras(o).length > 7 && !VARIAS.test(f.observacao)) || (f.categoria === 'Outros' && !f.subcategoria);
}

/** Quantas letras mudam de uma palavra para a outra (para em 3). */
function distancia(a, b) {
  if (Math.abs(a.length - b.length) > 2) return 3;
  let linha = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const nova = [i];
    for (let j = 1; j <= b.length; j++) nova[j] = Math.min(nova[j - 1] + 1, linha[j] + 1, linha[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    linha = nova;
  }
  return linha[b.length];
}
/** Nenhum número novo e quase nenhuma palavra que não tenha sido dita (ou soe como a dita). */
function foiDito(texto, fala, novas = 0) {
  const ditas = palavras(`${fala} ${numerosFalados(fala)}`), junto = ditas.join('');
  const estranhas = palavras(texto).filter((p) => !ditas.includes(p) && (/\d/.test(p) || (p.length > 3 && !junto.includes(p) && !ditas.some((d) => distancia(p, d) <= (p.length > 5 ? 2 : 1)))));
  return !estranhas.some((p) => /\d/.test(p)) && estranhas.length <= novas;
}

/** O que muda no rascunho `f` com a resposta da IA: só os campos que ela melhora de verdade. */
export function juntarLapidado(f, r, fala, categorias) {
  const saida = {};
  const d = capitalizar(r?.descricao || '');
  if (d && d !== f.descricao && d.length <= 80 && !NAO_E_ITEM.test(chave(d)) && foiDito(d, fala) && pareceFala(f.descricao)) saida.descricao = d;
  const o = capitalizar(r?.observacao || '');
  const antes = palavras(f.observacao);
  if (o && antes.length && !VARIAS.test(f.observacao) && o !== f.observacao && foiDito(o, fala, Math.max(1, Math.floor(antes.length * 0.15))) && palavras(o).length >= antes.length * 0.6
    && palavras(f.observacao).filter((p) => /\d/.test(p)).every((p) => palavras(o).includes(p))) saida.observacao = o;
  if (f.categoria === 'Outros' && !f.subcategoria) {
    const c = categorias.find((x) => chave(x.nome) === chave(r?.categoria));
    if (c && c.nome !== 'Outros' && (falaDeDivida(fala) || !/divida/.test(chave(c.nome))) && (f.natureza === 'Receita') === /^(?:salario|renda)/.test(chave(c.nome))) {
      Object.assign(saida, { categoria: c.nome, subcategoria: (c.subcategorias || []).find((s) => chave(s) === chave(r.subcategoria)) || '' });
    }
  }
  return saida;
}
