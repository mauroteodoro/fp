// O ano do Simulador, mês a mês, cada um com o regime que valia nele: o que cai
// pelo holerite (CLT), o contrato do mês (PJ fixo) ou o que foi lançado (PJ variado).
import { calcularFolha, entradaDoMes } from './holerite.js';
import { recebimentosLancados } from './recebimentos.js';
import { recebeVariado, mediaDoPJ, trabalhavaEm } from './trabalho.js';
import { dadosEm } from './fases.js';

const NOMES = { ferias: 'férias', decimo: '13º', bonus: 'bônus' };

function doVariado(d, ano, mes, hoje) {
  const lista = recebimentosLancados(d, ano, mes);
  const total = lista.reduce((s, r) => s + r.valor, 0), media = mediaDoPJ(d.perfil);
  const pelaMedia = ano * 12 + mes > hoje.getFullYear() * 12 + hoje.getMonth() && total < media;
  return { valor: pelaMedia ? media : total, texto: pelaMedia ? 'Pela sua média' : lista.length ? `${lista.length} ${lista.length === 1 ? 'recebimento' : 'recebimentos'}` : 'Nada lançado' };
}

function doHolerite(d, ano, mes) {
  if (!trabalhavaEm(d.perfil, ano, mes)) return { valor: 0, texto: 'Antes do primeiro salário' };
  const calc = calcularFolha(entradaDoMes(d, ano, mes), d, ano, mes);
  const extras = calc.recebimentos.map((r) => NOMES[r.tipo]).filter(Boolean).join(', ');
  return { valor: calc.recebimentos.reduce((s, r) => s + r.valor, 0), texto: extras ? `Com ${extras}` : calc.salvo ? 'Ajustado por você' : 'Padrão do Perfil' };
}

/** [{ mes, valor, texto, regime }]; no ano com os dois regimes, o texto diz qual é. */
export function mesesDoAno(dados, ano, hoje = new Date()) {
  const meses = Array.from({ length: 12 }, (_, mes) => {
    const d = dadosEm(dados, ano, mes);
    return { mes, regime: d.perfil.regime === 'PJ' ? 'PJ' : 'CLT', ...(recebeVariado(d.perfil) ? doVariado(d, ano, mes, hoje) : doHolerite(d, ano, mes)) };
  });
  const misto = new Set(meses.map((m) => m.regime)).size > 1;
  return misto ? meses.map((m) => ({ ...m, texto: `${m.regime} · ${m.texto}` })) : meses;
}
