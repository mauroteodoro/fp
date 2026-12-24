// "Como é calculado": a conta de cada linha do holerite, passo a passo, a partir
// do que calcularFolha já calculou (`calc.det`). Sem DOM. Cada passo é
// { rotulo, valor?, texto?, sinal?, total? }; o rótulo pode ser uma lista de
// pedaços: texto ou { v: número }, que a tela mostra como dinheiro.

import { nomeMes } from './datas.js';
import { DEDUCAO_DEPENDENTE } from './impostos.js';
import { ULTIMO_MINIMO } from './trabalho.js';

const pct = (n) => `${(n * 100).toLocaleString('pt-BR', { maximumFractionDigits: 2 })}%`;
const num = (n) => n.toLocaleString('pt-BR', { maximumFractionDigits: 2 });
const $ = (v) => ({ v });
const passo = (rotulo, valor, extra) => ({ rotulo, valor, ...extra });
const menos = (rotulo, valor) => passo(rotulo, valor, { sinal: -1 });
const total = (rotulo, valor) => passo(rotulo, valor, { total: true });

const TABELA_VELHA = 'A tabela deste ano ainda não foi publicada. Enquanto isso, vale a de 2026.';

function passosINSS(d) {
  return d.faixas.map((f, i) => passo(i ? [`${pct(f.aliquota)} de `, $(f.de), ' a ', $(f.de + f.parte)] : [`${pct(f.aliquota)} até `, $(f.parte)], f.valor));
}

function explicarINSS(d, partes, oQue) {
  const passos = [...partes, passo(partes.length > 1 ? 'Total que paga INSS' : oQue, d.base, partes.length > 1 ? { subtotal: true } : {}), ...passosINSS(d)];
  if (partes.length === 1) passos.shift();
  if (d.ferias?.inss > 0) passos.push(menos('Já descontado nas férias', d.ferias.inss));
  passos.push(total('INSS', d.valor));
  return {
    resumo: 'O INSS é cobrado por faixas: cada pedaço do valor paga só a sua alíquota.',
    passos,
    nota: d.noTeto ? 'O valor passou do teto do INSS: o que está acima dele não paga.' : null,
  };
}

function explicarIRRF(d, titulo = 'IRRF') {
  const passos = [passo('Rendimento', d.rendimento)];
  if (d.simplificado) passos.push(menos('Desconto simplificado', d.deducao));
  else {
    if (d.inss) passos.push(menos('INSS', d.inss));
    if (d.dependentes) passos.push(menos(`Dependentes (${Math.round(d.dependentes / DEDUCAO_DEPENDENTE)})`, d.dependentes));
    if (d.pensao) passos.push(menos('Pensão', d.pensao));
  }
  passos.push(passo('Base do imposto', d.base, { subtotal: true }));
  if (d.aliquota) {
    passos.push(passo(`${pct(d.aliquota)} da base`, d.base * d.aliquota), menos('Parcela a deduzir', d.deduzir));
    if (d.reducao > 0.005) passos.push(menos('Redução da lei de 2025', d.reducao));
  } else passos.push(passo('Alíquota', undefined, { texto: 'Isento' }));
  passos.push(total(titulo, d.valor));
  return {
    resumo: d.simplificado
      ? 'O desconto simplificado foi usado porque é maior que a soma de INSS, dependentes e pensão.'
      : 'INSS, dependentes e pensão foram descontados porque juntos passam do desconto simplificado.',
    passos,
    nota: d.reducao > 0.005 ? ['Quem recebe até ', $(5000), ' por mês não paga, e até ', $(7350), ' paga menos.'] : null,
  };
}

const doVale = (d, valor) => (d.fixo ? [
  passo('Valor combinado', d.fixo), total(d.dias < 30 ? `Por ${d.dias} de 30 dias` : 'Vale', valor),
] : [
  passo('Salário bruto', d.bruto),
  ...(d.dias < 30 ? [passo(`Dias trabalhados (${d.dias} de 30)`, (d.bruto / 30) * d.dias)] : []),
  total(`Vale de ${num(d.pct)}%`, valor),
]);

/**
 * Explica a linha `id` (de calc.linhas ou de calc.recebimentos, com o prefixo
 * "cai-"). Devolve { resumo?, passos, nota? } ou null quando não há conta a mostrar.
 */
export function explicarLinha(id, calc) {
  const { det, decimo, ferias } = calc;
  const linha = (k) => calc.linhas.find((l) => l.id === k);
  const v = (k) => linha(k)?.valor || 0;
  const mesTrab = nomeMes(det.apurado.mes);
  const velha = (r) => (r && det.provisoria ? { ...r, nota: r.nota ? [...[].concat(r.nota), ' ', TABELA_VELHA] : TABELA_VELHA } : r);
  const partesDoSalario = () => [
    passo('Salário', v('salario')),
    ...['tempo', 'periculosidade', 'insalubridade', 'noturno', 'comissao'].filter(v).map((k) => passo(linha(k).rotulo, v(k))),
    ...(det.extras?.valor ? [passo('Horas extras', det.extras.valor)] : []),
    ...(v('dsr') ? [passo('DSR', v('dsr'))] : []),
    ...['faltas', 'atrasos'].filter(v).map((k) => menos(linha(k).rotulo, v(k))),
  ];

  switch (id) {
    case 'salario':
      if (!calc.clt) return null;
      return {
        resumo: `O pagamento deste mês é pelo trabalho de ${mesTrab}.`,
        passos: det.horista ? [
          passo('Valor da hora', det.bruto / det.horas), passo(`Por dia (${num(det.horas / 30)} h, com o descanso)`, det.bruto / 30), total(`${det.diasSalario} dias em ${mesTrab}`, v('salario')),
        ] : [passo('Salário bruto', det.bruto), ...(det.incompleto ? [passo('Por dia (÷ 30)', det.bruto / 30), total(`${det.dias} dias trabalhados`, v('salario'))] : [])],
        nota: !det.incompleto ? null : det.entrou ? `Você entrou na empresa em ${mesTrab}: contam os dias a partir da entrada.` : 'Os outros dias foram de férias e já vieram pagos com elas.',
      };
    case 'ext50': case 'ext100': case 'ext3': {
      const f = det.extras.faixas.find((x) => x.campo === id);
      return { passos: [
        passo(['Valor da hora (', $(det.hora * det.horas), ` ÷ ${num(det.horas)} h)`], det.hora),
        passo(`Com ${num(f.pct)}% a mais`, det.hora * (1 + f.pct / 100)),
        ...(det.extras.horaComissao ? [passo(`Mais ${num(f.pct)}% da comissão por hora (÷ ${num(det.extras.horasTrabalhadas)} h)`, det.extras.horaComissao * (f.pct / 100))] : []),
        total(`${num(f.horas)} horas`, calc.calculado[id]),
      ] };
    }
    case 'periculosidade': return { resumo: 'Para quem trabalha com risco: 30% do salário.', passos: [passo('Salário bruto', det.bruto), total(det.incompleto ? `30%, por ${det.diasSalario} dias` : '30%', calc.calculado.periculosidade)] };
    case 'tempo': return { resumo: 'Anuênio ou triênio, como a convenção da sua categoria combinar.', passos: [passo('Salário bruto', det.bruto), total(`${num(det.adicionais.pctTempo)}%${det.incompleto ? `, por ${det.diasSalario} dias` : ''}`, calc.calculado.tempo)] };
    case 'comissao': return null;
    case 'faltas': return {
      resumo: 'Falta sem justificativa tira o dia e também o descanso daquela semana.',
      passos: [passo('Um dia (÷ 30)', det.faltas.porDia), passo('Dias de falta', undefined, { texto: num(det.faltas.dias) }), passo('Descansos perdidos', undefined, { texto: num(det.faltas.semanas) }), total(`${num(det.faltas.dias + det.faltas.semanas)} dias`, calc.calculado.faltas)],
      nota: 'Com atestado ou outro motivo previsto em lei, a falta não é descontada.',
    };
    case 'atrasos': return { passos: [passo(`Valor da hora (÷ ${num(det.horas)} h)`, det.hora), total(`${num(det.faltas.horas)} horas`, calc.calculado.atrasos)] };
    case 'insalubridade': return {
      resumo: det.adicionais.insPeloSalario ? 'Pela sua convenção, é calculada sobre o salário.' : 'É calculada sobre o salário mínimo, conforme o grau.',
      passos: [passo(det.adicionais.insPeloSalario ? 'Salário bruto' : 'Salário mínimo', det.adicionais.baseIns), total(`${det.adicionais.pctIns}%${det.dias < 30 ? `, por ${det.dias} de 30 dias` : ''}`, calc.calculado.insalubridade)],
      nota: det.apurado.ano > ULTIMO_MINIMO && !det.adicionais.insPeloSalario ? `O mínimo deste ano ainda não foi publicado: vale o de ${ULTIMO_MINIMO}.` : null,
    };
    case 'noturno': return {
      resumo: det.adicionais.reduzida ? 'Das 22h às 5h, cada 52 minutos e 30 segundos contam como uma hora.' : 'Trabalho das 22h às 5h, com a hora de 60 minutos da sua convenção.',
      passos: [passo(`Valor da hora (÷ ${num(det.horas)} h)`, det.hora), passo(`Acréscimo de ${num(det.adicionais.pctNoite)}%`, det.hora * det.adicionais.pctNoite / 100), passo(`Horas noturnas em ${num(det.adicionais.diasNoite)} dias`, undefined, { texto: num(det.adicionais.horasNoite) }), total('Adicional noturno', calc.calculado.noturno)],
      nota: 'Trabalhou mais ou menos noites? Troque o valor deste mês.',
    };
    case 'dsr': {
      const varia = det.extras.valor + det.extras.noturno + det.extras.comissao;
      const partes = [...(det.extras.valor ? [passo('Horas extras do mês', det.extras.valor)] : []), ...(det.extras.noturno ? [passo('Adicional noturno', det.extras.noturno)] : []), ...(det.extras.comissao ? [passo('Comissão', det.extras.comissao)] : [])];
      const resumo = 'Descanso semanal: o que você ganha a mais também aumenta os domingos e feriados.';
      if (det.extras.sexto) return { resumo, passos: [...partes, total('Um sexto', calc.calculado.dsr)], nota: 'É a regra do Ministério do Trabalho desde dezembro de 2026. Se o seu holerite traz outro valor, mude em Perfil, Regras da empresa.' };
      return {
        resumo,
        passos: [...partes, passo(`Por dia útil (÷ ${det.apurado.uteis})`, varia / (det.apurado.uteis || 1)), total(`${det.apurado.dsr} domingos e feriados em ${mesTrab}`, calc.calculado.dsr)],
      };
    }
    case 'inss': {
      const bonus = det.inss.base - (det.inss.ferias?.base || 0) - partesDoSalario().reduce((s, p) => s + p.valor * (p.sinal || 1), 0);
      const partes = [...partesDoSalario(), ...(bonus > 0.005 ? [passo(linha('bonus')?.rotulo || 'Bônus', bonus)] : []),
        ...(det.inss.ferias?.base ? [passo(`Férias de ${mesTrab}`, det.inss.ferias.base)] : [])];
      return velha(explicarINSS(det.inss, partes, 'Salário bruto'));
    }
    case 'irrf': return velha(explicarIRRF(det.irrf));
    case 'irrfPLR': return velha({
      resumo: 'A PLR tem uma tabela própria, por ano, e não paga INSS.',
      passos: [passo('PLR', det.plr.rendimento), ...(det.plr.aliquota ? [passo(pct(det.plr.aliquota), det.plr.rendimento * det.plr.aliquota), menos('Parcela a deduzir', det.plr.deduzir)] : [passo('Alíquota', undefined, { texto: 'Isenta' })]), total('IRRF da PLR', det.plr.valor)],
    });
    case 'vale':
      return { resumo: `É o vale que já caiu em ${mesTrab}. Ele adianta parte do salário, por isso sai aqui.`, passos: doVale(det.vale, calc.calculado.vale) };
    case 'cai-vale':
      return det.valeCredito && { resumo: 'Adianta parte do salário deste mês. O mesmo valor sai do próximo pagamento.', passos: doVale(det.valeCredito, calc.calculado.valeCredito) };
    case 'fretado': return { passos: [passo('Salário do mês', det.fretado.base), total(`${num(det.fretado.pct)}%`, calc.calculado.fretado)] };
    case 'ferias': return { passos: [passo(det.adicionais.total ? 'Salário com adicionais' : 'Salário bruto', ferias.bruto), passo('Por dia (÷ 30)', ferias.bruto / 30), total(`${ferias.dias} dias`, ferias.valor)] };
    case 'feriasMedia': return { resumo: 'O que você ganhou a mais no último ano, em média, também entra nas férias.', passos: [...(ferias.media.horas ? [passo('Horas extras', ferias.media.horas)] : []), ...(ferias.media.comissao ? [passo('Comissão', ferias.media.comissao)] : []), ...(ferias.media.dsr ? [passo('Descanso (DSR)', ferias.media.dsr)] : []), passo('Média por mês', (ferias.valorMedia / ferias.dias) * 30), total(`${ferias.dias} de 30 dias`, ferias.valorMedia)] };
    case 'feriasTerco': return { resumo: 'Direito garantido pela Constituição: um terço a mais sobre as férias.', passos: [passo('Férias', ferias.valor), ...(ferias.valorMedia ? [passo('Médias', ferias.valorMedia)] : []), total('Dividido por 3', ferias.terco)] };
    case 'abono': return { resumo: 'Dias de férias que você vendeu para a empresa. Não pagam INSS nem IRRF.', passos: [passo('Por dia', ferias.abono / ferias.vendidos), total(`${ferias.vendidos} dias`, ferias.abono)] };
    case 'abonoTerco': return { passos: [passo('Dias vendidos', ferias.abono), total('Dividido por 3', ferias.tercoAbono)] };
    case 'inssFerias': {
      if (ferias.partes.length === 1) return velha(explicarINSS(ferias.partes[0].det, [], 'Férias com 1/3'));
      return velha({
        resumo: 'As férias pegam dois meses. Cada parte paga o INSS do seu mês.',
        passos: ferias.partes.flatMap((p) => [passo(`${maiuscula(nomeMes(p.mes))}: ${p.dias} dias`, p.base, { subtotal: true }), ...passosINSS(p.det)]).concat(total('INSS das férias', calc.calculado.inssFerias)),
      });
    }
    case 'irrfFerias': return velha(explicarIRRF(ferias.detIRRF, 'IRRF das férias'));
    case 'decimo1': case 'decimo2': {
      const partes = [passo(decimo.avos === 12 ? (det.adicionais.total ? 'Salário com adicionais' : 'Salário') : `Salário (${decimo.avos} de 12 meses)`, decimo.salario), ...(decimo.mediaNoTotal ? [passo(decimo.media.comissao ? 'Médias' : 'Média de horas extras', decimo.mediaNoTotal)] : [])];
      if (id === 'decimo2') return { passos: [...partes, menos('1ª parcela', decimo.parcela1), total('2ª parcela, sem os descontos', decimo.parcela2)] };
      return { resumo: 'A 1ª parcela é metade do 13º e vem sem descontos.', passos: [...partes, total(decimo.origemParcela1 === 'informada' ? 'Valor que você informou' : 'Metade', decimo.parcela1)] };
    }
    case 'inss13': return velha(explicarINSS(decimo.detINSS, [], '13º inteiro'));
    case 'irrf13': return velha(explicarIRRF(decimo.detIRRF, 'IRRF do 13º'));
    case 'cai-salario': case 'cai-ferias': case 'cai-decimo': {
      const grupos = id === 'cai-ferias' ? ['ferias'] : id === 'cai-decimo' ? ['decimo'] : null;
      const suas = calc.linhas.filter((l) => !l.id.startsWith('dif-') && (grupos ? grupos.includes(l.grupo) : !['ferias', 'decimo'].includes(l.grupo)));
      const passos = suas.map((l) => passo(l.rotulo, l.valor, { sinal: l.tipo === 'desconto' ? -1 : 1 }));
      // Bônus com data própria cai separado: sai daqui com o imposto que ele trouxe.
      const b = calc.recebimentos.find((r) => r.tipo === 'bonus');
      if (!grupos && b) passos.push(menos(`${b.nome}, que cai à parte`, b.calculado));
      const r = calc.recebimentos.find((x) => `cai-${x.tipo}` === id);
      return { passos: [...passos, total('Cai na conta', r.calculado)] };
    }
    case 'cai-bonus': return det.bonus && {
      resumo: 'O bônus menos o imposto a mais que ele traz para o mês.',
      passos: [passo('Bônus bruto', det.bonus.bruto), menos('INSS e IRRF a mais', det.bonus.custo), total('Cai na conta', calc.recebimentos.find((r) => r.tipo === 'bonus').calculado)],
    };
    default: return null;
  }
}

const maiuscula = (s) => s.charAt(0).toUpperCase() + s.slice(1);
