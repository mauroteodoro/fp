// A parte de jogo do Backup: sequência de dias anotando, nível e conquistas,
// calculados dos próprios dados. Sem DOM e sem gravar.
import { lerDataBR } from './datas.js';

const chave = (d) => `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;

/** Dias seguidos com lançamento, até hoje (ou até ontem, se hoje ainda não teve). */
export function sequencia(lancamentos, hoje = new Date()) {
  const dias = new Set(lancamentos.filter((l) => !l.isAjuste).map((l) => lerDataBR(l.dataLancamento || l.vencimento)).filter(Boolean).map(chave));
  const d = new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate());
  if (!dias.has(chave(d))) d.setDate(d.getDate() - 1);
  let n = 0;
  while (dias.has(chave(d))) { n++; d.setDate(d.getDate() - 1); }
  return n;
}

export function progresso(dados, checkpoints = [], hoje = new Date()) {
  const total = dados.lancamentos.filter((l) => !l.isAjuste).length;
  const seguidos = sequencia(dados.lancamentos, hoje);
  const feitos = checkpoints.filter((c) => c.nome !== 'Automático').length;
  const xp = total * 10 + seguidos * 20 + checkpoints.length * 30 + (dados.metas?.length || 0) * 50;
  const nivel = Math.floor(Math.sqrt(xp / 100)) + 1;
  const de = (nivel - 1) ** 2 * 100, ate = nivel ** 2 * 100;
  const c = (id, nome, texto, icone, tem, meta) => ({ id, nome, texto, icone, tem: Math.min(tem, meta), meta, feita: tem >= meta });
  return {
    nivel, xp, falta: ate - xp, parte: (xp - de) / (ate - de), seguidos, total,
    conquistas: [
      c('passo', 'Primeiro passo', 'Anotar um lançamento', 'mais', total, 1),
      c('semana', 'Semana firme', '7 dias seguidos anotando', 'calendario', seguidos, 7),
      c('mes', 'Mês invicto', '30 dias seguidos anotando', 'alerta', seguidos, 30),
      c('cem', 'Cem na conta', '100 lançamentos', 'movimentos', total, 100),
      c('guardiao', 'Guardião', 'Criar um checkpoint seu', 'documento', feitos, 1),
      c('sonhador', 'Com objetivo', 'Criar uma meta', 'alvo', dados.metas?.length || 0, 1),
    ],
  };
}

/** Planilha (CSV com ; e vírgula decimal, como o Excel em português abre). */
export function planilha(dados) {
  const conta = new Map(dados.contas.map((c) => [c.id, c.nome]));
  const aspas = (v) => {
    const t = String(v ?? '');
    // célula que começa como fórmula é escrita como texto
    return `"${(/^[=+\-@\t\r]/.test(t) ? `'${t}` : t).replace(/"/g, '""')}"`;
  };
  const linhas = dados.lancamentos.map((l) => [l.dataLancamento, l.vencimento || l.vencimentoOriginal, l.descricao, l.natureza || l.tipo, l.categoria, l.subcategoria,
    conta.get(l.contaId) || 'Carteira', String(l.valor ?? '').replace('.', ','), l.isRecorrente ? 'Fixa' : l.totalParcelas > 1 ? `${l.parcelaAtual}/${l.totalParcelas}` : '', l.pago ? 'Sim' : 'Não']);
  return `\ufeff${[['Data', 'Vencimento', 'Descrição', 'Tipo', 'Categoria', 'Subcategoria', 'Conta', 'Valor', 'Repetição', 'Pago'], ...linhas].map((l) => l.map(aspas).join(';')).join('\r\n')}`;
}
