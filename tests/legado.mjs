// Carrega funções do app atual (scripts clássicos com escopo global) para
// comparar com o motor do Norte. Extrai só as funções pedidas, sem rodar o
// resto do arquivo (que mexe no DOM).
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const raiz = new URL('../', import.meta.url);

export function extrair(fonte, inicio) {
  const i = fonte.indexOf(inicio);
  if (i < 0) throw new Error(`Não achei "${inicio}" no código antigo`);
  let j = fonte.indexOf('{', i), nivel = 0;
  for (; j < fonte.length; j++) {
    if (fonte[j] === '{') nivel++;
    else if (fonte[j] === '}' && --nivel === 0) break;
  }
  let fim = j + 1;
  if (fonte[fim] === ';') fim++;
  return fonte.slice(i, fim);
}

export function carregarLegado(contexto = {}) {
  const utils = readFileSync(new URL('tests/legado/js/core/utils.js', raiz), 'utf8');
  const holerite = readFileSync(new URL('tests/legado/js/features/holerite.js', raiz), 'utf8');
  const extrato = readFileSync(new URL('tests/legado/js/features/extrato.js', raiz), 'utf8');
  const tipo = readFileSync(new URL('tests/legado/js/features/lancamento-tipo.js', raiz), 'utf8');
  const trechos = [
    extrair(utils, 'window.paraFloat = function'),
    'const valorFloat = (val) => { return window.paraFloat(val); };',
    'const ehReceitaItem = (d) => d.tipo === \'Receita\' || d.natureza === \'Receita\';',
    extrair(utils, 'function normalizarRecorrenteLegado'),
    extrair(utils, 'function estaPagoNoMes'),
    extrair(utils, 'function valorEfetivadoItem'),
    extrair(utils, 'function calcularSaldoConta'),
    extrair(holerite, 'function obterFeriados'),
    extrair(holerite, 'function calcularMotorCalendario'),
    extrair(holerite, 'function getQuintoDiaUtil'),
    extrair(holerite, 'function getDiaValeEfetivo'),
    extrair(holerite, 'function determinarOrigem'),
    extrair(holerite, 'function calcularINSS'),
    extrair(holerite, 'function calcularIRRF'),
    extrair(extrato, 'function formatarDataComparacao'),
    extrair(extrato, 'function itemPertenceAoMes'),
    extrair(extrato, 'function ajustarVencimentosRecorrentes'),
    extrair(extrato, 'function atualizarCardsSaldoPJ'),
    extrair(extrato, 'function atualizarCardsSaldo('),
    extrair(utils, 'function getTimestampAtual'),
    extrair(tipo, 'window.togglePago = function'),
    // expõe o que é declarado com const/function
    'globalThis.__ = { itemPertenceAoMes, ajustarVencimentosRecorrentes, atualizarCardsSaldo, paraFloat: window.paraFloat, normalizarRecorrenteLegado, estaPagoNoMes, valorEfetivadoItem, calcularSaldoConta, obterFeriados, calcularMotorCalendario, getQuintoDiaUtil, getDiaValeEfetivo, determinarOrigem, calcularINSS, calcularIRRF };',
  ];
  const ctx = {
    window: { chaveMes: (d) => `${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()}` },
    document: { getElementById: () => null },
    salvarDespesaFirestore: () => {}, atualizarTabela: () => {},
    formatMoeda: (v) => String(v), _largurasBarrasCache: {}, saldosOcultos: false, simulacaoAtualGlobal: null,
    configHoleriteGlobal: {}, saldoBaseMensalGlobal: {}, dataFiltro: new Date(),
    meuPerfil: { cidade: 'Iperó - SP', regime: 'CLT', temVale: 'Sim' }, contasGlobais: [], bancoDeDados: [], ...contexto,
  };
  vm.createContext(ctx);
  vm.runInContext(trechos.join('\n'), ctx);
  return ctx;
}
