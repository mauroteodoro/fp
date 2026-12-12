// Ajustes: perfil e categorias. Portado de js/features/perfil.js
// (botão Salvar do perfil + migrarProjecoesPorVale) e da gestão de
// categorias de js/features/orcamentos.js. Tudo sem DOM e sem mexer nos
// objetos recebidos: devolve cópias.

import { paraNumero } from './dinheiro.js';
import { diasTrabalhadosDoMes } from './holerite.js';

const copia = (x) => structuredClone(x || {});

/**
 * Sim→Não devolve o vale ao líquido de cada projeção; Não→Sim recalcula o
 * vale (40% do bruto do mês anterior, pelos dias trabalhados) e o desconta.
 * Altera `cfgs` e `bases` no lugar. Devolve quantas projeções mudaram.
 */
function migrarVale(cfgs, bases, agoraTemVale) {
  let meses = 0;
  for (const chave of Object.keys(cfgs)) {
    const cfg = cfgs[chave];
    if (!cfg) continue;
    const liq = parseFloat(cfg.salarioLiquido) || 0;
    const valeAtual = parseFloat(cfg.valeAdiantamento) || 0;
    if (agoraTemVale) {
      const [mm, aa] = chave.split('/');
      const mesM = parseInt(mm, 10) - 1, anoM = parseInt(aa, 10);
      const ant = new Date(anoM, mesM - 1, 1);
      const chaveAnt = `${String(ant.getMonth() + 1).padStart(2, '0')}/${ant.getFullYear()}`;
      const brutoBase = parseFloat(cfgs[chaveAnt]?.bruto) || parseFloat(cfg.bruto) || 0;
      const novoVale = (brutoBase / 30) * diasTrabalhadosDoMes(cfgs, ant.getFullYear(), ant.getMonth()) * 0.4;
      cfg.valeAdiantamento = novoVale;
      cfg.valeDescontado = novoVale;
      cfg.salarioLiquido = liq - novoVale;
    } else {
      cfg.salarioLiquido = liq + valeAtual;
      cfg.valeAdiantamento = 0;
      cfg.valeDescontado = 0;
    }
    meses++;
  }
  for (const chave of Object.keys(bases)) {
    const bm = bases[chave];
    if (!bm) continue;
    const liq = parseFloat(bm.salario) || 0;
    const valeAtual = parseFloat(bm.vale) || 0;
    if (agoraTemVale) {
      const novoVale = cfgs[chave] ? (parseFloat(cfgs[chave].valeAdiantamento) || 0) : valeAtual;
      bm.vale = novoVale;
      bm.salario = liq - novoVale;
    } else {
      bm.salario = liq + valeAtual;
      bm.vale = 0;
    }
  }
  return meses;
}

/**
 * Salvar perfil, como o app atual: troca o perfil inteiro; se o vale mudou
 * (CLT→CLT) recalcula as projeções; se o salário mudou, as projeções a partir
 * do mês seguinte ao exibido (`ano`, `mes`) recebem o novo bruto.
 * Devolve { perfil, configHolerite, saldoBaseMensal, mesesVale, mesesSalario }.
 */
export function salvarPerfil(f, { perfil = {}, configHolerite = {}, saldoBaseMensal = {} }, ano, mes) {
  const salarioAntigo = paraNumero(perfil.salario);
  const salarioNovo = paraNumero(f.salario);
  const temValeAntes = perfil.temVale || 'Sim';
  const regimeAntes = perfil.regime || 'CLT';
  const novo = {
    nome: f.nome ?? '',
    regime: f.regime || 'CLT',
    temVale: f.temVale || 'Sim',
    cidade: f.cidade || 'Iperó - SP',
    salario: salarioNovo.toString(),
    horas: String(f.horas ?? ''),
    dependentes: String(f.dependentes ?? ''),
    email: '', foto: '',
  };
  const cfgs = copia(configHolerite);
  const bases = copia(saldoBaseMensal);
  let mesesVale = 0, mesesSalario = 0;
  if (regimeAntes === 'CLT' && novo.regime === 'CLT' && temValeAntes !== novo.temVale) {
    mesesVale = migrarVale(cfgs, bases, novo.temVale === 'Sim');
  }
  if (Math.abs(salarioNovo - salarioAntigo) > 0.005) {
    const alvo = new Date(ano, mes + 1, 1);
    const alvoNum = alvo.getFullYear() * 100 + alvo.getMonth() + 1;
    for (const chave of Object.keys(cfgs)) {
      const p = chave.split('/');
      if (p.length !== 2) continue;
      if (parseInt(p[1], 10) * 100 + parseInt(p[0], 10) >= alvoNum) { cfgs[chave].bruto = salarioNovo; mesesSalario++; }
    }
  }
  return { perfil: novo, configHolerite: cfgs, saldoBaseMensal: bases, mesesVale, mesesSalario };
}

/** Nova categoria (sem `id`) ou edição. Devolve { erro } ou { doc }. */
export function salvarCategoria({ id, nome, icon, subcategorias = [] }, categorias, { agora = Date.now() } = {}) {
  const n = (nome || '').trim();
  if (!n) return { erro: 'O nome da categoria é obrigatório.' };
  const subs = [...new Set(subcategorias.map((s) => String(s).trim()).filter(Boolean))];
  if (id) {
    const orig = categorias.find((c) => c.id === id);
    if (!orig) return { erro: 'Esta categoria não existe mais.' };
    return { doc: { ...structuredClone(orig), nome: n, icon: icon || orig.icon || 'tag', subcategorias: subs } };
  }
  if (categorias.some((c) => c.nome.toLowerCase() === n.toLowerCase())) return { erro: 'Já existe uma categoria com esse nome.' };
  return { doc: { id: `c_${agora}`, nome: n, icon: icon || 'tag', subcategorias: subs } };
}
