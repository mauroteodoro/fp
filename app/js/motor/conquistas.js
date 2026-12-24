// Conquistas: pontos, nível, sequência de dias anotando e medalhas, calculados dos
// próprios dados. Também a planilha do Backup. Sem DOM e sem gravar.
import { lerDataBR } from './datas.js';
import { resumoDoMes } from './analise.js';
import { saldosDeHoje, avaliarMetas } from './projecao.js';

const UM_DIA = 24 * 60 * 60 * 1000;
/** Número do dia, sem hora nem horário de verão: dias vizinhos diferem em 1. */
const numeroDoDia = (d) => Math.round(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / UM_DIA);
const doNumero = (n) => { const d = new Date(n * UM_DIA); return new Date(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()); };
const diaDe = (l) => lerDataBR(l.dataLancamento || l.vencimento);

/**
 * Dias seguidos com lançamento. `agora`: até hoje (ou até ontem, se hoje ainda
 * não teve); `melhor`: a maior sequência que já houve; `chegou(n)`: o dia em que
 * a pessoa completou n dias seguidos pela primeira vez, ou null.
 */
export function sequencias(lancamentos, hoje = new Date()) {
  const fim = numeroDoDia(hoje);
  const dias = [...new Set(lancamentos.filter((l) => !l.isAjuste).map(diaDe).filter(Boolean).map(numeroDoDia))].filter((d) => d <= fim).sort((a, b) => a - b);
  const primeira = new Map(); // tamanho → dia em que foi alcançado
  let n = 0;
  dias.forEach((d, i) => { n = i && d - dias[i - 1] === 1 ? n + 1 : 1; if (!primeira.has(n)) primeira.set(n, d); });
  const ultimo = dias.at(-1);
  return { agora: ultimo >= fim - 1 ? n : 0, melhor: primeira.size, chegou: (q) => (primeira.has(q) ? doNumero(primeira.get(q)) : null) };
}

/** Quanto cada coisa vale. A tela Conquistas mostra esta mesma tabela. */
export const VALE = { lancamento: 10, dia: 20, checkpoint: 30, meta: 50 };

const NOMES = ['Primeiros passos', 'No caminho', 'Ritmo', 'Constância', 'Controle', 'Clareza', 'Equilíbrio', 'Domínio', 'Visão', 'Maestria'];
export const nomeDoNivel = (n) => NOMES[Math.min(n, NOMES.length) - 1];
/** Pontos em que o nível começa: 0, 100, 400, 900… sem fim. */
export const inicioDoNivel = (n) => (n - 1) ** 2 * 100;

/** Meses já fechados em que entrou mais do que saiu, do mais antigo ao mais novo. */
function mesesNoAzul(dados, hoje) {
  const atual = hoje.getFullYear() * 12 + hoje.getMonth();
  const datas = dados.lancamentos.map(diaDe).filter(Boolean).map((d) => d.getFullYear() * 12 + d.getMonth());
  const lista = [];
  for (let m = Math.max(Math.min(...datas, atual), atual - 60); m < atual; m++) {
    const r = resumoDoMes(dados, Math.floor(m / 12), m % 12, hoje);
    if (r.entradas > 0 && r.entradas >= r.gasto) lista.push(new Date(Math.floor(m / 12), m % 12 + 1, 0));
  }
  return lista;
}

export function progresso(dados, checkpoints = [], hoje = new Date()) {
  const anotados = dados.lancamentos.filter((l) => !l.isAjuste);
  const total = anotados.length;
  const dias = sequencias(dados.lancamentos, hoje);
  const metas = dados.metas || [];
  const feitos = checkpoints.filter((c) => c.nome !== 'Automático');
  const { saldos } = saldosDeHoje(dados.contas || [], dados.lancamentos);
  const cumpridas = avaliarMetas(metas, dados.contas || [], saldos, hoje).metas.filter((m) => m.valor > 0 && m.falta <= 0).length;
  const azul = mesesNoAzul(dados, hoje);

  const linha = (id, nome, quantos, vale, cada) => ({ id, nome, quantos, vale, cada, pontos: quantos * vale });
  const origem = [
    linha('lancamento', 'Lançamentos anotados', total, VALE.lancamento, 'cada lançamento'),
    linha('dia', 'Melhor sequência de dias', dias.melhor, VALE.dia, 'cada dia seguido anotando'),
    linha('checkpoint', 'Checkpoints guardados', checkpoints.length, VALE.checkpoint, 'cada checkpoint do Backup'),
    linha('meta', 'Metas criadas', metas.length, VALE.meta, 'cada meta'),
  ];
  const xp = origem.reduce((s, o) => s + o.pontos, 0);
  const nivel = Math.floor(Math.sqrt(xp / 100)) + 1;
  const de = inicioDoNivel(nivel), ate = inicioDoNivel(nivel + 1);

  // o dia em que o lançamento de número n foi anotado
  const datas = anotados.map(diaDe).filter((d) => d && d <= hoje).sort((a, b) => a - b);
  const quandoAnotou = (n) => datas[n - 1] || null;
  const c = (id, metal, nome, texto, simbolo, tem, meta, unidade, onde, quando) => {
    const feita = tem >= meta;
    return { id, metal, nome, texto, simbolo, tem: Math.min(tem, meta), meta, unidade, onde, feita, quando: (feita && quando) || null };
  };
  return {
    nivel, nome: nomeDoNivel(nivel), xp, falta: ate - xp, parte: (xp - de) / (ate - de), seguidos: dias.agora, melhor: dias.melhor, total, origem,
    conquistas: [
      c('passo', 'bronze', 'Primeiro passo', 'Anotar um lançamento', 'mais', total, 1, 'lançamento', 'lancar', quandoAnotou(1)),
      c('cem', 'prata', 'Cem na conta', 'Anotar 100 lançamentos', 'movimentos', total, 100, 'lançamentos', 'lancar', quandoAnotou(100)),
      c('quinhentos', 'ouro', 'Quinhentos', 'Anotar 500 lançamentos', 'movimentos', total, 500, 'lançamentos', 'lancar', quandoAnotou(500)),
      c('mil', 'onix', 'Mil registros', 'Anotar 1.000 lançamentos', 'movimentos', total, 1000, 'lançamentos', 'lancar', quandoAnotou(1000)),
      c('semana', 'bronze', 'Semana firme', 'Anotar 7 dias seguidos', 'calendario', dias.melhor, 7, 'dias', 'lancar', dias.chegou(7)),
      c('quinzena', 'prata', 'Quinzena firme', 'Anotar 15 dias seguidos', 'calendario', dias.melhor, 15, 'dias', 'lancar', dias.chegou(15)),
      c('mes', 'ouro', 'Mês invicto', 'Anotar 30 dias seguidos', 'chama', dias.melhor, 30, 'dias', 'lancar', dias.chegou(30)),
      c('centena', 'onix', 'Cem dias', 'Anotar 100 dias seguidos', 'chama', dias.melhor, 100, 'dias', 'lancar', dias.chegou(100)),
      c('sonhador', 'bronze', 'Com objetivo', 'Criar uma meta', 'alvo', metas.length, 1, 'meta', 'metas'),
      c('guardiao', 'prata', 'Guardião', 'Salvar um checkpoint seu', 'escudo', feitos.length, 1, 'checkpoint', 'backup', lerDataBR(String(feitos.at(-1)?.data || '').slice(0, 10))),
      c('azul', 'ouro', 'No azul', 'Fechar 3 meses com sobra', 'investir', azul.length, 3, 'meses', 'extrato', azul[2]),
      c('cumprida', 'onix', 'Meta cumprida', 'Juntar todo o valor de uma meta', 'trofeu', cumpridas, 1, 'meta', 'metas'),
    ],
  };
}

/** Os desafios em aberto mais perto de sair, um de cada caminho. */
export function proximosDesafios(p, quantos = 3) {
  const caminho = (c) => (c.onde === 'lancar' ? c.unidade.slice(0, 3) : c.id);
  const vistos = new Set();
  // na mesma trilha (100, 500, 1.000 lançamentos) só entra o próximo
  const abertos = p.conquistas.filter((c) => !c.feita && !vistos.has(caminho(c)) && vistos.add(caminho(c)));
  return abertos.sort((a, b) => b.tem / b.meta - a.tem / a.meta).slice(0, quantos);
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
