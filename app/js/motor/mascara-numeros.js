// Tira números, valores, datas e contatos de um texto. Usada no aparelho (mascarar.js) e de
// novo no servidor (servidor/ensino.js), por garantia. Sem DOM e sem outros módulos.
const CONTATO = /\bhttps?:\/\/\S+|\bwww\.\S+|\S*@\S+/gi;
const POR_EXTENSO = 'dois|duas|tr[êe]s|quatro|cinco|seis|sete|oito|nove|dez|onze|doze|treze|quatorze|catorze|quinze|dezesseis|dezessete|dezoito|dezenove|vinte|trinta|quarenta|cinq[uü]enta|sessenta|setenta|oitenta|noventa|cem|cento|(?:duz|trez|quatroc|quinh|seisc|setec|oitoc|novec)ent[oa]s|mil|milh(?:ão|ao|ões|oes)';
const MOEDA = '(?:reais|real|contos?|pilas?|centavos|mangos|paus)';
// a letra com acento não conta como fim de palavra para o \b
const SO = '(?<![\\p{L}\\p{N}])', FIM = '(?![\\p{L}\\p{N}])';
const DIGITOS = /(R\$\s*)?-?\p{N}[\p{N}.,:/-]*(?:\s*mil(?![\p{L}]))?(\s*(?:reais|real|contos?|pilas?|centavos|mangos|paus)(?![\p{L}]))?/giu;
const PALAVRAS = new RegExp(`${SO}(?:${POR_EXTENSO})(?:\\s+(?:e\\s+)?(?:${POR_EXTENSO}|uma?))*${FIM}(\\s+(?:e\\s+)?${MOEDA}${FIM})?`, 'giu');

export function semNumeros(texto) {
  return String(texto || '').replace(CONTATO, '[contato]')
    .replace(/(?<![\p{L}\p{N}])13\s*[ºo°](?![\p{L}])/giu, 'décimo terceiro')
    .replace(DIGITOS, (_, real, moeda) => (real || moeda ? '[valor]' : '[número]'))
    .replace(PALAVRAS, (_, moeda) => (moeda ? '[valor]' : '[número]'))
    .replace(/R\$/g, '').replace(/(\[valor\]|\[número\])(?:\s*(?:e|,|-)?\s*(?:\[valor\]|\[número\]))+/g, '$1')
    .replace(/\s+/g, ' ').trim();
}
