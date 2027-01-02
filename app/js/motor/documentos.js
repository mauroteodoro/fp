// O cofre de documentos (arquivo 04, item 14): todos os anexos dos lançamentos
// num lugar só, com tipo, data e o lançamento de onde vieram.
import { anexosDoDoc } from './anexos.js';
import { semAcento } from './busca.js';
import { dataBR, lerDataBR } from './datas.js';
import { formatarMoeda, paraNumero } from './dinheiro.js';

export const TIPOS_DE_DOC = { nota: 'Notas', garantia: 'Garantias', contrato: 'Contratos', boleto: 'Boletos', comprovante: 'Comprovantes' };

/** Pelo nome do arquivo, do lançamento e da categoria. */
export function tipoDoDocumento(anexo, l) {
  const t = semAcento(`${anexo.nome} ${l.descricao} ${l.observacao || ''} ${l.categoria || ''} ${l.subcategoria || ''}`);
  if (/garantia/.test(t)) return 'garantia';
  if (/contrato/.test(t)) return 'contrato';
  if (/boleto|fatura/.test(t)) return 'boleto';
  if (/nota fiscal|nf-?e|nfc-?e|danfe|cupom|\bnota\b/.test(t)) return 'nota';
  return 'comprovante';
}

const quando = (l) => lerDataBR(l.dataLancamento || l.vencimento || l.vencimentoOriginal);

/** O que aparece embaixo do documento aberto: de onde ele é, o tipo, a data e o valor. */
export function legendaDoDocumento(anexo, l = {}) {
  const tipo = TIPOS_DE_DOC[tipoDoDocumento(anexo, l)].replace(/s$/, ''), data = quando(l), valor = paraNumero(l.valor || 0);
  return { nome: l.descricao || tipo, detalhe: [l.descricao && tipo, data && dataBR(data), valor > 0 && formatarMoeda(valor)].filter(Boolean).join(' · ') };
}

/** Do mais novo para o mais antigo; o mesmo arquivo em várias parcelas aparece uma vez. */
export function documentos(lancamentos = []) {
  const vistos = new Map();
  for (const l of lancamentos) {
    for (const a of anexosDoDoc(l)) {
      if (!a.url || vistos.has(a.url)) continue;
      const data = quando(l);
      vistos.set(a.url, { anexo: a, tipo: tipoDoDocumento(a, l), data, de: l.descricao || 'Sem descrição', valor: paraNumero(l.valor), categoria: l.categoria || '', legenda: legendaDoDocumento(a, l) });
    }
  }
  return [...vistos.values()].sort((a, b) => (b.data || 0) - (a.data || 0));
}

export function filtrarDocumentos(lista, { texto = '', tipo = '' } = {}) {
  const termos = semAcento(texto).split(/\s+/).filter(Boolean);
  return lista.filter((d) => (!tipo || d.tipo === tipo) && termos.every((t) => semAcento(`${d.anexo.nome} ${d.de} ${d.categoria}`).includes(t)));
}
