// Busca nos lançamentos: enquanto se digita, pelo nome, pela observação e pela
// categoria, sem ligar para acento ou maiúscula. Sem DOM e sem alterar os dados.
import { pertenceAoMes, lancamentosDoMes } from './mes.js';
import { ehReceita, estaPagoNoMes } from './saldos.js';
import { lerDataBR } from './datas.js';
import { paraNumero, arredondar } from './dinheiro.js';

export const semAcento = (t) => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase('pt-BR');

/** Meses contados como AAAA*12+mês, para andar entre eles. */
const indice = (d) => d.getFullYear() * 12 + d.getMonth();

/** Mês em que a fixa deve ser mostrada: este; se não vale hoje, o primeiro ou o último dela. */
function mesDaFixa(l, hoje) {
  const inicio = lerDataBR(l.vencimentoOriginal);
  if (!inicio) return null;
  const de = Math.max(indice(hoje), indice(inicio));
  for (let i = de; i < de + 24; i += 1) if (pertenceAoMes(l, Math.floor(i / 12), i % 12)) return i;
  for (let i = de; i >= indice(inicio); i -= 1) if (pertenceAoMes(l, Math.floor(i / 12), i % 12)) return i;
  return null;
}

/** Trecho da observação em volta do que foi achado. */
function trecho(obs, termo) {
  const i = semAcento(obs).indexOf(termo);
  const de = Math.max(0, i - 24);
  return `${de > 0 ? '…' : ''}${obs.slice(de, de + 80).trim()}${de + 80 < obs.length ? '…' : ''}`;
}

/**
 * Resultados, do mais recente para o mais antigo. Cada um diz em que mês abrir
 * (`ano`, `mes` 0–11), onde a palavra foi achada e se é fixa ou parcelada.
 * Parcelas da mesma compra viram um resultado só (a deste mês ou a próxima).
 */
export function buscarLancamentos(lancamentos, texto, hoje = new Date()) {
  const termos = semAcento(texto).split(/\s+/).filter(Boolean);
  if (!termos.length || termos.join('').length < 2) return [];
  const achados = [], totais = new Map();
  for (const l of lancamentos) if (l.divisaoId) totais.set(l.divisaoId, arredondar((totais.get(l.divisaoId) || 0) + paraNumero(l.valor)));
  for (const l of lancamentos) {
    if (l.ocultoExtrato || l.isAjuste) continue;
    const nome = semAcento(`${l.descricao || ''}${l.loja ? ` ${l.loja}` : ''}`), obs = semAcento(l.observacao);
    const tudo = `${nome} ${obs} ${semAcento(l.categoria)} ${semAcento(l.subcategoria)} ${semAcento((l.itens || []).map((x) => x.nome).join(' '))}`;
    if (!termos.every((t) => tudo.includes(t))) continue;
    let ano, mes, data;
    if (l.isRecorrente) {
      const i = mesDaFixa(l, hoje);
      if (i == null) continue;
      ano = Math.floor(i / 12); mes = i % 12;
      data = lancamentosDoMes([l], ano, mes)[0]?._vencimento || null;
    } else {
      data = lerDataBR(l.vencimento || l.dataLancamento);
      if (!data) continue;
      ano = data.getFullYear(); mes = data.getMonth();
    }
    const naObs = termos.find((t) => !nome.includes(t) && obs.includes(t));
    // achou dentro da nota: diz qual item foi
    const doItem = termos.find((t) => !nome.includes(t) && !obs.includes(t));
    const item = doItem && (l.itens || []).find((x) => semAcento(x.nome).includes(doItem));
    achados.push({
      id: l.id, descricao: l.descricao || 'Sem descrição', valor: paraNumero(l.valor), receita: ehReceita(l),
      ano, mes, data, pago: estaPagoNoMes(l, ano, mes), categoria: l.categoria || '',
      fixa: !!l.isRecorrente, encerradoEm: l.encerradoEm || null,
      parcela: l.totalParcelas > 1 ? l.parcelaAtual : null, parcelas: l.totalParcelas > 1 ? l.totalParcelas : null,
      item: item?.nome || '', ...(l.divisaoId ? { divisao: l.divisaoId } : {}),
      observacao: naObs ? trecho(String(l.observacao), naObs) : '',
    });
  }
  // uma linha por compra parcelada: a parcela deste mês em diante mais próxima
  const agora = indice(hoje);
  const peso = (r) => { const d = r.ano * 12 + r.mes - agora; return d >= 0 ? d : 1000 - d; };
  const series = new Map();
  const soltos = [];
  for (const r of achados) {
    // paga de mais de um jeito: uma linha só, com o valor da compra toda
    if (r.divisao) { if (!series.has(r.divisao) || peso(r) < peso(series.get(r.divisao))) series.set(r.divisao, { ...r, parcela: null, parcelas: null, valor: totais.get(r.divisao) }); continue; }
    if (!r.parcelas) { soltos.push(r); continue; }
    const chave = `${semAcento(r.descricao)}|${r.parcelas}|${r.receita}`;
    if (!series.has(chave) || peso(r) < peso(series.get(chave))) series.set(chave, r);
  }
  return [...soltos, ...series.values()].sort((a, b) => (b.data || 0) - (a.data || 0));
}
