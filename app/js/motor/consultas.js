// O que o assistente sabe responder além de gastos e entradas de um período:
// quanto sobra de cada dinheiro (salário, vale, férias, 13º), como fica cada mês,
// contas a pagar, metas, parcelas, "posso comprar?", médias e onde fica cada coisa
// no app. As contas são as mesmas das telas. Sem DOM, sem gravar e sem internet.
import { possoGastar } from './caixa.js';
import { telaPedida } from './mapa.js';
import { saldosDoMes, SALDOS } from './recebimentos.js';
import { projecaoMensal } from './projecao.js';
import { porCategoria } from './analise.js';
import { lancamentosDoMes, contaComoDespesa, MESES_DE_ATRASO } from './mes.js';
import { lerDataBR, nomeMes } from './datas.js';
import { paraNumero, arredondar } from './dinheiro.js';
import { ehCofrinho } from './contas.js';
import { horasNoMes, recebeVariado } from './trabalho.js';
import { perfilEm } from './fases.js';
import { falar, CUIDADO } from './frases.js';
import { conceito } from './conceitos.js';
import { dinheiro, semAcento, lerValor, totais, comparar } from './assistente.js';
import { analisar } from './analises.js';

const MES = { janeiro: 0, jan: 0, fevereiro: 1, fev: 1, marco: 2, mar: 2, abril: 3, abr: 3, maio: 4, mai: 4, junho: 5, jun: 5, julho: 6, jul: 6, agosto: 7, ago: 7, setembro: 8, set: 8, outubro: 9, out: 9, novembro: 10, nov: 10, dezembro: 11, dez: 11 };
const RE_MES = /\b(janeiro|fevereiro|marco|abril|maio|junho|julho|agosto|setembro|outubro|novembro|dezembro|(?:jan|fev|mar|abr|mai|jun|jul|ago|set|out|nov|dez)(?=[ /?.!]|$))(?:(?: de |\/| )(\d{4}|\d{2})\b)?/;
const dois = (n) => String(n).padStart(2, '0');
const curta = (d) => `${dois(d.getDate())}/${dois(d.getMonth() + 1)}`;
const maiuscula = (s) => s.charAt(0).toUpperCase() + s.slice(1);
/** Junta as linhas que existem; ' ' deixa uma linha em branco antes do comentário. */
const juntar = (...p) => p.filter(Boolean).join('\n');
const plural = (n, um, varios) => `${n} ${n === 1 ? um : varios}`;
const zero = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate());

/**
 * O mês de que a pergunta fala, pensando no que vem pela frente: "janeiro", em
 * dezembro, é o próximo. Só volta ao passado com verbo no passado ou quando o
 * mês acabou de terminar. Devolve { ano, mes, citado }.
 */
export function mesDaPergunta(t, hoje) {
  const a = hoje.getFullYear(), m = hoje.getMonth();
  const de = (k) => ({ ano: Math.floor(k / 12), mes: ((k % 12) + 12) % 12, citado: true });
  const agora = a * 12 + m;
  let x;
  if ((x = t.match(RE_MES))) {
    const mes = MES[x[1]];
    if (x[2]) return { ano: x[2].length === 2 ? 2000 + Number(x[2]) : Number(x[2]), mes, citado: true };
    const frente = (mes - m + 12) % 12;
    const passado = /\b(sobrou|faltou|ficou|foi|foram|recebi|caiu|fechou|gastei|passado)\b/.test(t);
    const resumo = /\b(resumo|balanco|panorama)\b/.test(t) && frente > 2; // o resumo de agosto, em dezembro, é o que passou
    return de(agora + (frente > 8 || resumo || (passado && frente > 0) ? frente - 12 : frente));
  }
  if ((x = t.match(/\b(0?[1-9]|1[0-2])\/(20\d{2})\b/))) return { ano: Number(x[2]), mes: Number(x[1]) - 1, citado: true };
  if ((x = t.match(/daqui a (\d{1,2}|um|dois|tres) mes/))) return de(agora + (Number(x[1]) || { um: 1, dois: 2, tres: 3 }[x[1]]));
  if (/mes que vem|proximo mes/.test(t)) return de(agora + 1);
  if (/mes passado|mes anterior|ultimo mes/.test(t)) return de(agora - 1);
  if (/(fim|final) do ano/.test(t)) return { ano: a, mes: 11, citado: true };
  return { ano: a, mes: m, citado: /(este|esse|neste|nesse|do|no) mes\b|mes atual/.test(t) };
}

const depoisDeHoje = (o, hoje) => o.ano * 12 + o.mes > hoje.getFullYear() * 12 + hoje.getMonth();
const nomeCompleto = ({ ano, mes }, hoje) => `${nomeMes(mes)}${ano !== hoje.getFullYear() ? ` de ${ano}` : ''}`;

/** Quanto a pessoa ganha por hora trabalhada (líquido do mês), ou 0 sem salário ou no PJ. */
export function ganhoPorHora(dados, hoje) {
  const perfil = perfilEm(dados.perfil, hoje.getFullYear(), hoje.getMonth());
  if (perfil?.regime === 'PJ') return 0; // PJ não tem jornada
  const ganho = saldosDoMes(dados, hoje.getFullYear(), hoje.getMonth()).flatMap((s) => s.entradas).filter((e) => ['salario', 'vale'].includes(e.tipo)).reduce((s, e) => s + e.valor, 0);
  const horas = horasNoMes(perfil?.horas, hoje.getFullYear(), hoje.getMonth());
  return ganho > 0 && horas > 0 ? ganho / horas : 0;
}

/** "3 dias de trabalho": o que um valor custa em tempo. Vazio se for pouco ou sem salário. */
export function emTrabalho(dados, valor, hoje) {
  const h = ganhoPorHora(dados, hoje);
  if (!h || valor <= 0) return '';
  const horas = valor / h;
  if (horas < 1) return '';
  if (horas < 7.5) return plural(Math.round(horas), 'hora de trabalho', 'horas de trabalho');
  return plural(Math.round(horas / 7.33), 'dia de trabalho', 'dias de trabalho');
}

// ---------- Cada dinheiro do mês ----------

const TIPOS = [
  ['decimo', /\b13(o|º|°)?\b(?!\/)(?! (?:de|reais|dias?|x|vezes)\b)|decimo( terceiro)?\b/],
  ['ferias', /\bferias\b/],
  ['vale', /\badiantamento\b|\bvales?\b(?! ?-? ?(a pena|refeicao|alimentacao|transporte|combustivel|presente|gas|cultura|compra))/],
  ['bonus', /\b(bonus|plr|ppr|premiacao)\b/],
  ['salario', /\b(salario|holerite|contracheque|pagamento da empresa|faturamento)\b/],
];
const tipoCitado = (t) => TIPOS.find(([, re]) => re.test(t))?.[0] || null;
const O = { salario: 'O salário', vale: 'O vale', ferias: 'As férias', decimo: 'O 13º', bonus: 'O bônus' };
const DO = { salario: 'do salário', vale: 'do vale', ferias: 'das férias', decimo: 'do 13º', bonus: 'do bônus' };

const SEM_RECEBIMENTO = (onde) => `Não há nenhum recebimento lançado${onde}. Quando fechar um negócio, me diga o valor e o dia em que cai, e eu anoto.`;

function contaDoSaldo(s, onde, dados, hoje, tom, passado) {
  const falta = s.saldo < -0.005;
  const gastos = s.itens.filter((x) => !x.receita);
  const entra = arredondar(s.valor + s.extras);
  const recebido = s.entradas.length > 0 && s.entradas.every((e) => e.recebido);
  const feito = passado || (recebido && s.aPagar < 0.005);
  const custo = falta && tom === 'sincerao' ? emTrabalho(dados, -s.saldo, hoje) : '';
  return juntar(
    `${falta ? (feito ? 'Faltaram' : 'Vão faltar') : feito ? 'Sobraram' : 'Devem sobrar'} ${dinheiro(Math.abs(s.saldo))} ${s.nome === 'Faturamento' ? 'do faturamento' : DO[s.tipo]} de ${onde}.`,
    `• ${recebido ? 'Entrou' : 'Entra'}: ${dinheiro(entra)}${s.data ? ` (dia ${curta(s.data)})` : ''}`,
    `• Despesas: ${dinheiro(s.gasto)}${gastos.length ? ` em ${plural(gastos.length, 'conta', 'contas')}${s.pago > 0.005 && s.aPagar > 0.005 ? `, ${dinheiro(s.aPagar)} ainda a pagar` : ''}` : ', nada lançado até agora'}`,
    s.guardado > 0.005 ? `• Guardado: ${dinheiro(s.guardado)}` : '',
    gastos.length ? `Maiores: ${[...gastos].sort((a, b) => b.valor - a.valor).slice(0, 3).map((x) => `${x.descricao} ${dinheiro(x.valor)}`).join(', ')}.` : '',
    feito ? '' : `É uma projeção com o que está no extrato.${custo ? ` O que falta equivale a ${custo}.` : ''}`,
    ' ', falta ? falar(tom, 'falta') : passado ? '' : falar(tom, 'sobra'),
  );
}

function respostaDinheiro(t, tipo, dados, hoje, tom) {
  let onde = mesDaPergunta(t, hoje);
  const achar = (o) => saldosDoMes(dados, o.ano, o.mes).find((s) => s.tipo === tipo);
  const existe = (s) => s && s.entradas.length > 0;
  let s = achar(onde);
  const proximo = !onde.citado && /\b(vou|vai|cai|quando|proxim[oa]|sera|sobra|receber|recebo|dia)\b/.test(t);
  if (!onde.citado && (!existe(s) || (proximo && /\b(quando|cai|proxim[oa]|vou receber)\b/.test(t) && s.entradas.every((e) => e.recebido || e.data < zero(hoje))))) {
    for (let k = 1; k <= 14; k++) {
      const o = new Date(hoje.getFullYear(), hoje.getMonth() + k, 1);
      const outro = achar({ ano: o.getFullYear(), mes: o.getMonth() });
      if (existe(outro)) { s = outro; onde = { ano: o.getFullYear(), mes: o.getMonth(), citado: false }; break; }
    }
  }
  const nome = nomeCompleto(onde, hoje);
  if (!existe(s)) {
    const perfil = perfilEm(dados.perfil, onde.ano, onde.mes);
    if (tipo === 'salario' && recebeVariado(perfil)) return SEM_RECEBIMENTO(onde.citado ? ` em ${nome}` : '');
    if (!saldosDoMes(dados, onde.ano, onde.mes).length && !(paraNumero(perfil?.salario) > 0)) return 'Ainda não sei quanto você ganha. Preencha isso no seu Perfil (toque no seu nome, no alto) e eu calculo o que cai em cada mês.';
    return `Não há ${{ salario: perfil?.regime === 'PJ' ? 'faturamento previsto' : 'salário previsto', vale: 'vale previsto', ferias: 'férias previstas', decimo: '13º previsto', bonus: 'bônus previsto' }[tipo]} ${onde.citado ? `em ${nome}` : 'nos próximos meses'}.${tipo === 'ferias' || tipo === 'bonus' ? ` Se for ter, acrescente na tela Simulador, no mês certo: entra sozinho no extrato e na projeção.` : ''}`;
  }
  const v = dinheiro(s.valor);
  const quando = s.data ? `dia ${curta(s.data)}` : 'sem data';
  const recebido = s.entradas.every((e) => e.recebido);
  if (/\b(sobr|falt|saldo|projec|vou ter|vai ter|fica|ficou|restar?|resta|livre|da pra pagar|despesa|contas)/.test(t)) return contaDoSaldo(s, nome, dados, hoje, tom, onde.ano * 12 + onde.mes < hoje.getFullYear() * 12 + hoje.getMonth());
  if (/\b(quando|que dia|qual dia|data|dia do)\b/.test(t)) return `${s.nome === 'Faturamento' ? 'O faturamento' : O[s.tipo]} de ${nome} ${recebido ? (s.tipo === 'ferias' ? 'caíram' : 'caiu') : s.tipo === 'ferias' ? 'caem' : 'cai'} ${quando}: ${v}.`;
  return juntar(
    `${s.nome === 'Faturamento' ? 'O faturamento' : O[s.tipo]} de ${nome}: ${v}, ${recebido ? 'recebido' : s.data && s.data < zero(hoje) ? 'era para cair' : 'previsto para'} ${quando}.`,
    `As despesas que saem ${s.tipo === 'ferias' ? 'delas' : 'dele'} somam ${dinheiro(s.gasto)}, então ${s.saldo < -0.005 ? `faltam ${dinheiro(-s.saldo)}` : `sobram ${dinheiro(s.saldo)}`}${recebido && s.aPagar < 0.005 ? '' : ', na projeção de hoje'}.`,
  );
}

// ---------- Como fica cada mês ----------

function respostaMes(o, dados, hoje, tom) {
  const k = o.ano * 12 + o.mes - (hoje.getFullYear() * 12 + hoje.getMonth());
  if (k < 0) return null;
  if (k > 35) return 'Consigo projetar até três anos à frente. Pergunte por um mês mais próximo.';
  const p = projecaoMensal(dados, hoje, { meses: k + 1 });
  const m = p.meses[k];
  const nome = nomeCompleto(o, hoje);
  const saldos = saldosDoMes(dados, o.ano, o.mes);
  const resto = m.atual ? 'ainda ' : '';
  // o que a projeção desconta e o Extrato não mostra
  const tira = [m.metasMes > 0.005 ? `${dinheiro(m.metasMes)} para metas` : '', m.reservaMes > 0.005 ? `${dinheiro(m.reservaMes)} de reserva pessoal` : '', m.eventosMes > 0.005 ? `${dinheiro(m.eventosMes)} para eventos marcados` : ''].filter(Boolean).join(' e ');
  return juntar(
    m.atual ? `Este mês deve terminar com ${dinheiro(m.fim)}.` : `Em ${nome} ${m.resultado >= 0 ? 'sobram' : 'faltam'} ${dinheiro(Math.abs(m.resultado))}, olhando só o que entra e sai no mês.`,
    `• ${maiuscula(`${resto}entra`)}: ${dinheiro(m.entradas)}`, `• ${maiuscula(`${resto}sai`)}: ${dinheiro(m.saidas)}`,
    m.atual ? `• Livre hoje: ${dinheiro(m.inicio)}` : `• Vem de ${nomeMes((m.mes + 11) % 12)}: ${dinheiro(m.inicio)}. Com isso, o mês termina em ${dinheiro(m.fim)}.`,
    tira ? `Essa conta já tira ${tira}. O Extrato mostra só o que está lançado no mês, sem isso.` : '',
    saldos.length ? `\nPor dinheiro:` : '',
    ...saldos.map((s) => `• ${s.nome}: ${dinheiro(arredondar(s.valor + s.extras))} − ${dinheiro(arredondar(s.gasto + s.guardado))} = ${dinheiro(s.saldo)}`),
    ' ', m.fim < -0.005 || (!m.atual && m.resultado < -0.005) ? falar(tom, 'falta') : falar(tom, 'sobra'),
  );
}

function respostaProximos(dados, hoje, tom) {
  const p = projecaoMensal(dados, hoje, { meses: 12 });
  const meses = p.meses.filter((m) => m.considerado);
  const ruins = meses.filter((m) => m.fim < -0.005);
  const piorSozinho = [...meses.slice(1)].sort((a, b) => a.resultado - b.resultado)[0];
  let saida = '';
  if (ruins.length) {
    const volta = meses.find((m) => m.ano * 12 + m.mes > ruins.at(-1).ano * 12 + ruins.at(-1).mes);
    saida = `No vermelho: ${ruins.map((m) => nomeMes(m.mes)).join(', ')}. ${volta ? `Você volta ao azul em ${nomeMes(volta.mes)}.` : 'Com o que está lançado, não sai do vermelho nesse período.'}`;
  } else saida = `Nenhum mês termina no vermelho. O mais apertado é ${nomeMes(p.mesMaisApertado.mes)}, com ${dinheiro(p.mesMaisApertado.fim)}.`;
  return juntar(saida, piorSozinho?.resultado < -0.005 ? `${maiuscula(nomeMes(piorSozinho.mes))} é o mês que mais gasta além do que recebe: ${dinheiro(piorSozinho.resultado)}.` : '',
    ' ', 'Quanto fica no fim de cada mês:', ...meses.slice(0, 6).map((m) => `• ${maiuscula(nomeMes(m.mes))}: ${dinheiro(m.fim)}`), ' ', ruins.length ? falar(tom, 'negativo') : falar(tom, 'folga'));
}

// ---------- Contas a pagar ----------

/** Despesas em aberto até `ate`, com as atrasadas primeiro. */
function emAberto(dados, hoje, ate) {
  const h = zero(hoje);
  const t = totais(dados, { de: new Date(h.getFullYear(), h.getMonth() - MESES_DE_ATRASO, 1), ate, tipo: 'mes' }, hoje);
  return t.saidas.filter((l) => !l._pago && l._data && l._data <= ate).sort((a, b) => a._data - b._data);
}

function respostaPagar(t, dados, hoje, tom) {
  const h = zero(hoje);
  const mais = (n) => new Date(h.getFullYear(), h.getMonth(), h.getDate() + n);
  const o = mesDaPergunta(t, hoje);
  const [ate, quando] = /\bhoje\b/.test(t) ? [h, 'até hoje'] : /\bamanha\b/.test(t) ? [mais(1), 'até amanhã']
    : /semana|proximos dias|proximas contas|7 dias/.test(t) ? [mais(7), 'nos próximos 7 dias'] : [new Date(o.ano, o.mes + 1, 0), o.citado && (o.mes !== h.getMonth() || o.ano !== h.getFullYear()) ? `em ${nomeCompleto(o, hoje)}` : 'até o fim do mês'];
  const todas = emAberto(dados, hoje, ate);
  const atrasadas = todas.filter((l) => l._data < h);
  // perguntou de um mês à frente: só o dele, com o atrasado lembrado no fim
  const soDele = o.citado && depoisDeHoje(o, hoje);
  const lista = soDele ? todas.filter((l) => l._data >= new Date(o.ano, o.mes, 1)) : todas;
  const soma = (l) => dinheiro(arredondar(l.reduce((s, x) => s + x._valor, 0)));
  const linha = (l) => `• ${l.descricao}: ${dinheiro(l._valor)} (${l._data < h ? 'venceu' : 'vence'} ${curta(l._data)})`;
  if (/atrasad|vencid/.test(t)) return atrasadas.length ? juntar(`${plural(atrasadas.length, 'conta atrasada', 'contas atrasadas')}, ${soma(atrasadas)}:`, ...atrasadas.slice(0, 8).map(linha), '', falar(tom, 'atraso')) : 'Nenhuma conta atrasada.';
  if (!lista.length) return `Nada a pagar ${quando}.`;
  return juntar(`Falta pagar ${soma(lista)} ${quando}, em ${plural(lista.length, 'conta', 'contas')}:`, ...lista.slice(0, 8).map(linha), lista.length > 8 ? `• e mais ${lista.length - 8}` : '',
    atrasadas.length && soDele ? `\nAntes disso, há ${soma(atrasadas)} em atraso.` : '', atrasadas.length ? `\n${falar(tom, 'atraso')}` : '');
}

// ---------- Posso comprar? ----------

function respostaComprar(t, dados, hoje, tom) {
  const v = lerValor(t);
  if (!v) return null;
  const x = t.match(/\b(?:em )?(\d{1,2}) ?(?:x\b|vezes|parcelas)(?: de)?/);
  const n = x ? Math.max(1, Number(x[1])) : 1;
  const cada = /\b(vezes|x|parcelas) de\b/.test(t) && x;
  const parcela = cada ? v.valor : v.valor / n, total = cada ? v.valor * n : v.valor;
  const p = projecaoMensal(dados, hoje, { meses: Math.max(12, n + 1) });
  const meses = p.meses.filter((m) => m.considerado);
  const inicio = n > 1 ? 1 : 0; // parcelado começa a pesar na próxima fatura
  let pior = null;
  meses.forEach((m, i) => {
    const gasto = parcela * Math.max(0, Math.min(n, i - inicio + 1));
    const fim = arredondar(m.fim - gasto);
    if (!pior || fim < pior.fim) pior = { m, fim };
  });
  // à vista, vale o mesmo "pode gastar" da Carteira: os meses podem fechar e faltar no meio
  const g = possoGastar(dados, hoje);
  const semFolga = n === 1 && total > g.valor + 0.005;
  const cabe = pior.fim >= -0.005 && !semFolga;
  const trabalho = emTrabalho(dados, total, hoje);
  const como = n > 1 ? `${n} vezes de ${dinheiro(parcela)}` : dinheiro(total);
  return juntar(
    semFolga ? `Não cabe agora: ${como} passa do que dá para gastar hoje, ${dinheiro(g.valor)}.`
      : cabe ? `Cabe: ${como}, e nenhum mês fica no vermelho. O mais apertado (${nomeMes(pior.m.mes)}) terminaria com ${dinheiro(pior.fim)}.`
      : `Não cabe: com ${como}, ${nomeMes(pior.m.mes)} terminaria em ${dinheiro(pior.fim)}.`,
    n > 1 ? `No total são ${dinheiro(total)}.` : '',
    trabalho ? `Custa ${trabalho} seu${/dias|horas/.test(trabalho) ? 's' : ''}.` : '',
    ' ', falar(tom, cabe ? 'comprar' : 'naoComprar'),
  );
}

// ---------- Metas, parcelas, fixas, médias ----------

const citaMeta = (m, t) => semAcento(m.nome).split(/\s+/).some((w) => w.length > 3 && t.includes(w));
function respostaMetas(t, dados, hoje, tom) {
  const { metas } = projecaoMensal(dados, hoje, { meses: 12 });
  if (!metas.length) return 'Você ainda não tem metas. Crie uma em Mais, Metas: diga quanto precisa e até quando, e eu digo se dá para chegar.';
  const uma = metas.filter((m) => citaMeta(m, t));
  return juntar(...(uma.length ? uma : metas).map((m) => juntar(
    `${m.nome}: ${dinheiro(m.guardado)} de ${dinheiro(m.valor)} (${Math.round(m.pct)}%).`,
    m.falta < 0.005 ? 'Meta completa!' : `Faltam ${dinheiro(m.falta)} até ${nomeMes(m.mesAlvo)} de ${m.ano}${m.alvoIdx > 0 ? `, ou ${dinheiro(m.porMes)} por mês` : ''}. ${m.chega ? 'As sobras até lá cobrem.' : `No ritmo de hoje não dá: ainda faltariam ${dinheiro(m.deficit)}.`}`,
  )), ' ', metas.some((m) => !m.chega && m.falta > 0.005) ? falar(tom, 'falta') : '');
}

/** Quanto cabe guardar por mês e, com valor e prazo na pergunta, se dá para chegar. */
function respostaJuntar(t, dados, hoje, tom) {
  const v = lerValor(t);
  const o = mesDaPergunta(t, hoje);
  const prazo = o.citado ? o.ano * 12 + o.mes - (hoje.getFullYear() * 12 + hoje.getMonth()) : 0;
  const meses = projecaoMensal(dados, hoje, { meses: 12 }).meses.slice(1, 1 + (prazo > 0 ? Math.min(prazo, 11) : 6)).filter((m) => m.temEntrada);
  if (!meses.length) return 'Preciso saber quanto você ganha para responder. Preencha isso no seu perfil.';
  const media = arredondar(meses.reduce((s, m) => s + m.resultado + m.metasMes, 0) / meses.length);
  const base = media > 0.005 ? `Com o que está lançado, sobram em média ${dinheiro(media)} por mês nos próximos ${plural(meses.length, 'mês', 'meses')}.` : `Com o que está lançado, não sobra nada: faltam em média ${dinheiro(-media)} por mês.`;
  if (!v) return juntar(base, media > 0.005 ? 'É o teto: gastos que você ainda não anotou saem daí.' : '', ' ', falar(tom, media > 0.005 ? 'folga' : 'negativo'));
  if (prazo > 0) {
    const porMes = arredondar(v.valor / prazo);
    return juntar(`Para juntar ${dinheiro(v.valor)} até ${nomeCompleto(o, hoje)}, são ${dinheiro(porMes)} por mês, durante ${plural(prazo, 'mês', 'meses')}.`, base, ' ', porMes <= media ? falar(tom, 'sobra') : falar(tom, 'falta'), 'Para acompanhar, crie uma meta em Mais, Metas.');
  }
  return juntar(media > 0.005 ? `Para juntar ${dinheiro(v.valor)}, guardando toda a sobra, você leva ${plural(Math.ceil(v.valor / media), 'mês', 'meses')}.` : '', base, ' ', falar(tom, media > 0.005 ? 'folga' : 'negativo'));
}

function respostaProximaEntrada(dados, hoje) {
  const h = zero(hoje);
  const lista = [0, 1, 2].flatMap((k) => { const d = new Date(h.getFullYear(), h.getMonth() + k, 1); return saldosDoMes(dados, d.getFullYear(), d.getMonth()).flatMap((s) => s.entradas); }).filter((e) => !e.recebido && e.data >= h).sort((a, b) => a.data - b.data).slice(0, 3);
  if (!lista.length && recebeVariado(perfilEm(dados.perfil, h.getFullYear(), h.getMonth()))) return SEM_RECEBIMENTO(' para os próximos meses');
  if (!lista.length) return 'Não há nenhum recebimento previsto. Preencha quanto você ganha no seu perfil para eu calcular.';
  const dias = Math.round((lista[0].data - h) / 864e5);
  return juntar(`${dias ? `${dias === 1 ? 'Falta' : 'Faltam'} ${plural(dias, 'dia', 'dias')}` : 'É hoje'}: ${lista[0].nome}, ${dinheiro(lista[0].valor)}, dia ${curta(lista[0].data)}.`, lista.length > 1 ? 'Depois:' : '', ...lista.slice(1).map((e) => `• ${e.nome}: ${dinheiro(e.valor)} (${curta(e.data)})`));
}

function respostaParcelas(t, dados, hoje) {
  const agora = hoje.getFullYear() * 12 + hoje.getMonth();
  const compras = new Map();
  for (const l of dados.lancamentos) {
    if (!(l.totalParcelas > 1) || l.pago || l.tipo === 'Receita' || l.natureza === 'Receita') continue;
    const d = lerDataBR(l.vencimento);
    if (!d) continue;
    const c = l.transacaoId ? `${l.transacaoId}` : `${l.descricao}|${l.totalParcelas}`;
    const g = compras.get(c) || { nome: l.descricao, valor: 0, n: 0, fim: d, mes: 0 };
    g.valor += paraNumero(l.valor); g.n += 1; if (d > g.fim) g.fim = d;
    if (d.getFullYear() * 12 + d.getMonth() === agora) g.mes += paraNumero(l.valor);
    compras.set(c, g);
  }
  const todas = [...compras.values()].sort((a, b) => b.valor - a.valor);
  const uma = todas.filter((x) => semAcento(x.nome).split(/\s+/).some((w) => w.length > 3 && t.includes(w)));
  if (uma.length) return juntar(...uma.map((x) => `${x.nome}: ${x.n === 1 ? 'falta 1 parcela' : `faltam ${x.n} parcelas`}, ${dinheiro(arredondar(x.valor))} no total. Termina em ${nomeMes(x.fim.getMonth())} de ${x.fim.getFullYear()}.`));
  const lista = todas;
  if (!lista.length) return 'Nenhuma parcela em aberto.';
  const total = lista.reduce((s, x) => s + x.valor, 0), doMes = lista.reduce((s, x) => s + x.mes, 0);
  return juntar(`Você ainda deve ${dinheiro(arredondar(total))} em parcelas${doMes > 0 ? `, ${dinheiro(arredondar(doMes))} neste mês` : ''}:`,
    ...lista.slice(0, 8).map((x) => `• ${x.nome}: ${plural(x.n, 'parcela', 'parcelas')}, ${dinheiro(arredondar(x.valor))}, até ${dois(x.fim.getMonth() + 1)}/${x.fim.getFullYear()}`));
}

function respostaFixas(dados, hoje) {
  const lista = lancamentosDoMes(dados.lancamentos, hoje.getFullYear(), hoje.getMonth()).filter((l) => l.isRecorrente && contaComoDespesa(l)).sort((a, b) => paraNumero(b.valor) - paraNumero(a.valor));
  if (!lista.length) return 'Nenhuma despesa fixa cadastrada. Ao lançar, escolha Fixa mensal.';
  const total = arredondar(lista.reduce((s, l) => s + paraNumero(l.valor), 0));
  return juntar(`Suas despesas fixas somam ${dinheiro(total)} por mês, ${dinheiro(total * 12)} por ano:`, ...lista.slice(0, 10).map((l) => `• ${l.descricao}: ${dinheiro(paraNumero(l.valor))}`));
}

function mesesAntes(hoje, n) { const d = new Date(hoje.getFullYear(), hoje.getMonth() - n, 1); return { de: d, ate: new Date(d.getFullYear(), d.getMonth() + 1, 0), nome: nomeMes(d.getMonth()), tipo: 'mes' }; }

function respostaMedia(dados, hoje, filtro) {
  const meses = [1, 2, 3, 4, 5, 6].map((n) => ({ ...mesesAntes(hoje, n) })).map((p) => ({ nome: p.nome, gasto: totais(dados, p, hoje, filtro).gasto }));
  while (meses.length && !meses.at(-1).gasto) meses.pop(); // antes de a pessoa começar a anotar
  if (!meses.length) return 'Ainda não há um mês completo para calcular a média.';
  const media = arredondar(meses.reduce((s, m) => s + m.gasto, 0) / meses.length);
  return juntar(`Você gasta em média ${dinheiro(media)} por mês${filtro ? ` com ${filtro.nome}` : ''}, nos últimos ${plural(meses.length, 'mês', 'meses')}:`, ...meses.map((m) => `• ${maiuscula(m.nome)}: ${dinheiro(m.gasto)}`));
}

function respostaComparar(dados, hoje, tom) {
  const p = { de: new Date(hoje.getFullYear(), hoje.getMonth(), 1), ate: new Date(hoje.getFullYear(), hoje.getMonth() + 1, 0), nome: 'neste mês', tipo: 'mes' };
  const c = comparar(dados, p, hoje);
  if (!c) return 'Não há gastos no mês passado para comparar.';
  const antes = mesesAntes(hoje, 1);
  antes.ate = new Date(Math.min(antes.ate, new Date(antes.de.getFullYear(), antes.de.getMonth(), hoje.getDate())));
  const por = (x) => new Map(porCategoria(x.jaSaiu).map((g) => [g.nome, g.valor]));
  const agora = por(totais(dados, p, hoje)), foi = por(totais(dados, antes, hoje));
  const dif = [...new Set([...agora.keys(), ...foi.keys()])].map((k) => [k, arredondar((agora.get(k) || 0) - (foi.get(k) || 0))]).filter(([, v]) => Math.abs(v) >= 1).sort((a, b) => Math.abs(b[1]) - Math.abs(a[1])).slice(0, 4);
  const d = arredondar(c.agora - c.antes), pct = Math.round(Math.abs(c.v) * 100);
  return juntar(`Até hoje você gastou ${dinheiro(c.agora)}. No mês passado, até o mesmo dia, foram ${dinheiro(c.antes)}: ${dinheiro(Math.abs(d))} a ${d >= 0 ? 'mais' : 'menos'}.`,
    dif.length ? '\nO que mudou:' : '', ...dif.map(([k, v]) => `• ${k}: ${v > 0 ? '+' : '−'}${dinheiro(Math.abs(v))}`), ' ', c.v <= -0.1 ? falar(tom, 'elogio', pct) : c.v >= 0.15 ? falar(tom, 'alerta', pct) : '');
}

function respostaPorDia(dados, hoje, tom) {
  const g = possoGastar(dados, hoje);
  const ate = `${String(g.ate.getDate()).padStart(2, '0')}/${String(g.ate.getMonth() + 1).padStart(2, '0')}`;
  if (g.valor < 0.005) return juntar('Hoje, nada: o que você tem já está comprometido com o que está lançado.', falar(tom, 'negativo'));
  return juntar(`Você pode gastar ${dinheiro(g.porDia)} por dia até ${ate} (${plural(g.dias, 'dia', 'dias')}). No total são ${dinheiro(g.valor)}, o mesmo número da Carteira${g.entraDinheiro ? `. Em ${ate} deve entrar dinheiro (previsão)` : ''}.`, falar(tom, 'folga'));
}

function respostaGuardado(dados, hoje) {
  const { hoje: h } = projecaoMensal(dados, hoje, { meses: 1 });
  const cofres = dados.contas.filter(ehCofrinho);
  return juntar(`Você tem ${dinheiro(h.guardado)} em cofrinhos e ${dinheiro(h.paraMetas)} separados para metas.`, ...cofres.map((c) => `• ${c.nome}: ${dinheiro(h.saldos.get(c.id) || 0)}`));
}

function respostaRenda(t, dados, hoje) {
  const o = mesDaPergunta(t, hoje);
  const perfil = perfilEm(dados.perfil, o.ano, o.mes);
  const entradas = saldosDoMes(dados, o.ano, o.mes).flatMap((s) => s.entradas);
  if (!entradas.length && recebeVariado(perfil)) return SEM_RECEBIMENTO(` em ${nomeCompleto(o, hoje)}`);
  if (!entradas.length) return 'Ainda não sei quanto você ganha. Preencha isso no seu perfil, e eu calculo o líquido de cada mês.';
  return juntar(`Em ${nomeCompleto(o, hoje)} você recebe ${dinheiro(arredondar(entradas.reduce((s, e) => s + e.valor, 0)))}${perfil?.regime === 'PJ' ? '' : ' líquidos'}:`, ...entradas.map((e) => `• ${e.nome}: ${dinheiro(e.valor)} (dia ${curta(e.data)})`));
}

/** Para onde o dinheiro está indo: entradas, saídas e as maiores categorias do mês. */
function respostaMotivo(dados, hoje, tom) {
  const p = { de: new Date(hoje.getFullYear(), hoje.getMonth(), 1), ate: new Date(hoje.getFullYear(), hoje.getMonth() + 1, 0), tipo: 'mes' };
  const x = totais(dados, p, hoje);
  const entra = arredondar(x.entrou + x.vaiEntrar), sai = arredondar(x.gasto + x.vaiSair);
  if (!sai) return 'Ainda não há gastos anotados neste mês. Anote tudo por algumas semanas e eu mostro para onde o dinheiro vai.';
  const maiores = porCategoria(x.saidas).slice(0, 3);
  return juntar(`Neste mês entram ${dinheiro(entra)} e saem ${dinheiro(sai)}${entra > 0 ? `, ${Math.round((sai / entra) * 100)}% do que você ganha` : ''}. O que mais pesa:`,
    ...maiores.map((g) => `• ${g.nome}: ${dinheiro(g.valor)}${tom === 'sincerao' && emTrabalho(dados, g.valor, hoje) ? `, ${emTrabalho(dados, g.valor, hoje)}` : ''}`), ' ', falar(tom, sai > entra ? 'negativo' : 'sobra'));
}

// ---------- Onde fica no app ----------

const APP = [
  [/casa compartilhada|(dividir|divido|dividimos|rachar) .*(casa|aluguel|marido|esposa|mulher|namorad|familia|quem mora)|despesas? (comuns?|da casa)|mora(m|r)? (junto|comigo)|moradores/, 'Em Mais, Casa, quem mora junto vê e anota as despesas comuns, com etiqueta por pessoa e por pet. Você cria a casa e manda um convite. Suas contas pessoais ninguém vê, e nada de lá mexe no seu “pode gastar”.'],
  [/ratei|\brach(ar|o|amos)\b|(dividir|divido|dividimos|divisao) .*(amig|grupo|gente|galera|turma|viagem|churrasco|conta|gasto)|quem deve .*(grupo|quem)/, 'Em Mais, Rateio, você cria um grupo, anota quem pagou cada coisa e divide por igual ou com valores diferentes. No fim, ele diz quem passa quanto para quem. Nada entra no seu Extrato, a não ser que você mande a sua parte.'],
  [/(limite|teto|orcamento).*(categoria|alimentac|mercado|transporte|lazer|por mes)|categoria.*(limite|teto)|limitar (um |o )?gasto/, 'Em Mais, Análise, toque em Definir limite, escolha a categoria e o valor do mês. Ali mesmo aparece quanto já foi usado. Também dá para pôr o limite ao editar a categoria.'],
  [/comunidade|convidar|quantas pessoas usam/, 'A Comunidade mostra quantas pessoas usam o Vard e tem o botão Convidar alguém. Fica em Mais, Comunidade.'],
  [/import\w*|\bofx\b|\bcsv\b|(extrato|fatura) (do|da|de|no|em) (banco|cartao|itau|nubank|inter|bradesco|santander|caixa|pdf|excel)|(sub(ir|o)|mand(ar|o)|traz(er)?|carreg(ar|o)|puxar) .*(extrato|fatura|arquivo)/, 'Em Mais, Importar, você escolhe o extrato ou a fatura que baixou do banco (OFX, CSV, Excel ou PDF). Eu separo tudo nas categorias, você confere e lança.'],
  [/(apag|exclu|delet|remov)\w* .*(cartao)/, 'Em Mais, Cartões, toque no cartão: a opção Apagar aparece embaixo.'],
  [/cadastr\w* .*cartao|(adicion|coloc|cri|inclu)\w* .*cartao|cartao novo|novo cartao/, 'Em Mais, Cartões, toque em adicionar, escolha o banco e o modelo e diga o fechamento e o vencimento da fatura.'],
  [/(apag|exclu|delet|remov)\w*/, 'Abra o Extrato, toque no lançamento e escolha Apagar. Se ele se repete ou é parcelado, você escolhe entre só aquele ou todos. Também dá para pedir aqui: “apaga o Uber de ontem”.'],
  [/(edit|corrig|alter|mud|troc)\w* .*(salario|vale|ferias|holerite)/, 'No Extrato, em Entradas, toque no salário ou no vale para mudar valor, data ou conta só daquele mês. Para mudar o cálculo, use a tela Simulador.'],
  [/(edit|corrig|alter|mud|troc)\w* .*(lancamento|gasto|despesa|valor|data|conta de)/, 'Abra o Extrato, toque no lançamento e escolha Editar. Também dá para pedir aqui: “muda o valor do aluguel para 1.500”.'],
  [/(coloc|adicion|inclu|cadastr|inform|po(e|nho)|registr|lanc)\w* .*(ferias|bonus|plr|salario|13|decimo|vale\b)/, 'Na tela Simulador, escolha o mês e use os botões de acrescentar (hora extra, bônus, férias, desconto). O valor entra sozinho no extrato do mês em que é pago.'],
  [/hora extra|horas extras|hora-extra/, 'Na tela Simulador, escolha o mês e toque em Hora extra. O valor entra sozinho no extrato do mês em que é pago.'],
  [/(marc|efetiv|confirm)\w* .*(pag|receb|salario|vale|conta)/, 'No Extrato, toque no lançamento e marque como pago ou recebido. O salário e o vale que o simulador calcula têm o botão Efetivar.'],
  [/comprovante|recibo|anex/, 'Toque no lançamento, no Extrato, e use Adicionar comprovante.'],
  [/(cri|adicion|cadastr|abr|inclu)\w* .*(conta|banco|cofrinho)/, 'Em Mais, Contas, você adiciona contas e cofrinhos e acerta o saldo de cada um.'],
  [/(acert|ajust|corrig|mud)\w* .*saldo|saldo (esta )?errado/, 'Toque no banco, na Carteira, e depois no saldo da conta. Digite o valor que aparece no banco: a diferença vira um ajuste.'],
  [/transfer/, 'Toque em “+” e escolha Transferência para mover dinheiro entre as suas contas. Isso não conta como gasto.'],
  [/(cri|adicion|cadastr)\w* .*meta/, 'Em Mais, Metas: diga o nome, o valor e o mês. Dá para separar dinheiro de cada conta para ela.'],
  [/reserva pessoal/, 'A reserva pessoal fica em Mais, Metas. É um valor por mês que você separa para gastar com você; ele não aparece em “pode gastar”.'],
  [/tema|modo (escuro|claro|noturno)/, 'O sol e a lua no alto da tela trocam o tema. Em Mais, Ajustes, você pode deixar igual ao do celular.'],
  [/\btom\b|sincerao|acolhedor|jeito (que voce|de falar)/, 'Em Mais, Ajustes, você escolhe entre Acolhedor e Sincerão.'],
  [/\bpontos?\b|\bnivel|medalha|conquista|desafio/, 'Em Mais, Conquistas: seu nível, de onde veio cada ponto, os próximos desafios e as medalhas. Cada lançamento vale 10 pontos, cada dia da sua melhor sequência 20, cada checkpoint 30 e cada meta 50.'],
  [/\bpin\b|face ?id|biometria|bloque|senha (do|no|para abrir o) app/, 'Em Mais, Ajustes, Segurança, você liga o PIN e, se o aparelho tiver, o Face ID.'],
  [/backup|copia de seguranca|export/, 'Em Mais, toque em Ajustes e depois em Backup.'],
  [/notificac|atalho/, 'Só no iPhone: em Mais, toque em Ajustes e depois em Notificações do banco. O passo a passo mostra como ligar.'],
  [/categoria/, 'Em Mais, toque em Ajustes e depois em Categorias.'],
  [/(foto|nome|perfil|senha)/, 'Toque na sua foto ou no seu nome, no alto, para abrir o Perfil.'],
  [/(escond|ocult|esconder) .*(valor|saldo)|olho/, 'Toque no olho, no alto da tela. Os valores somem até você tocar de novo.'],
  [/busc|procur|pesquis|encontr/, 'Toque na lupa, no alto da tela, e digite nome, valor ou categoria.'],
  [/calendario/, 'O calendário fica em Mais, Calendário, ou no ícone do alto do Extrato.'],
  [/parcel/, 'Toque em “+”, escolha Parcelada e diga em quantas vezes. Falando também funciona: “tênis 300 reais em 10 vezes”.'],
  [/fix[oa]|todo mes|repet|recorrente/, 'Ao lançar, escolha Fixa mensal. Para parar, abra o lançamento e toque em Encerrar.'],
  [/investi/, 'Em Mais, Mercado financeiro, você simula rendimentos com as taxas do dia.'],
  [/lanc|anot|registr|adicion|coloc/, 'Toque em “+”, no meio do menu, e preencha ou toque em Lançar falando. Ou escreva aqui, por exemplo “gastei 25 no mercado”, e confirme.'],
];
const PERGUNTA_APP = /\b(como (eu )?(faco|que (eu )?(faco|\w+)|posso|se)|como (?:eu )?\w+(ar|er|ir|o)\b|onde (eu )?(fica|vejo|mudo|coloco|acho|encontro|esta|cadastro|edito|apago)|tem como|da (pra|para) (?!comprar|gastar|pagar)|consigo (?!comprar|pagar|gastar)|nao (consigo|acho|encontro))\b/;

// ---------- Escolher a resposta ----------

/** Sofrimento ou aperto de verdade: vem antes de qualquer conta e de qualquer tom. */
export function cuidado(t) {
  if (/me matar|suicid|acabar com (a )?minha vida|nao quero (mais )?viver|tirar (a )?minha vida|me machucar|sumir de vez|nao aguento mais viver/.test(t)) return CUIDADO.risco;
  if (/(nao tenho|sem|faltando|falta) (dinheiro |nada )?(para |pra |o que )?(comer|comida)|passando fome|sendo despejad|desesperad|fui (demitid|mandad[oa] embora)|perdi (o|meu) emprego|nao aguento mais/.test(t)) return CUIDADO.aperto;
  return '';
}

/**
 * Tenta responder `t` (já sem acento). Devolve { assunto, texto, certo } ou null.
 * `certo`: o app tem a conta exata, então não vale gastar uma pergunta da IA.
 */
export function consultar(t, dados, { hoje, tom, filtro = null } = {}) {
  const ok = (assunto, texto, certo = true) => (texto ? { assunto, texto: texto.trim(), certo } : null);
  const triste = cuidado(t);
  if (triste) return ok('cuidado', triste);
  if (/quem (e|eh) (voce|vc|tu)|(seu|teu) nome|como (voce |vc )?se chama|voce e (o varde?|uma ia|um robo|humano)/.test(t)) return ok('quem', 'Sou o assistente do app, sem nome próprio. Vard é o nome do aplicativo. Eu leio os seus números e respondo sobre eles.');
  if (/o que (e|eh|significa) (o )?varde?\b|por que varde?\b/.test(t)) return ok('vard', 'Vard é o app. O nome vem de “varða”, o marco de pedras que os nórdicos empilhavam para indicar o caminho: ele mostra onde o seu dinheiro está e para onde seguir.');
  if (/(meus dados|privacidade|e seguro|voce (guarda|manda|envia))/.test(t) && !/gast/.test(t)) return ok('privacidade', 'O que o app sabe, ele calcula no seu aparelho. Quando não sabe, a pergunta e um resumo das suas contas vão para a IA da Cloudflare, sem o seu nome nem e-mail; ela não guarda nem treina com isso. Dá para desligar em Ajustes. Ensinar o app é outra escolha, e começa desligada: só vão as perguntas que você vir e mandar, sem nomes nem valores.');

  const explica = conceito(t);
  if (explica) return ok('conceito', explica);

  const analise = analisar(t, dados, { hoje, tom });
  if (analise) return ok(...analise);

  const tela = telaPedida(t);
  if ((PERGUNTA_APP.test(t) || tela || /casa compartilhada|\bratei|(dividir|divido|rachar|racho) .*(casa|conta|aluguel|amig|grupo|gente|viagem|churrasco)|comunidade|limite (de|por|da|na|numa?) ?categoria/.test(t)) && !/\bcomo (esta|estou|to|ta|vai|vou|fica|ficam|anda|foi|fui|sera)\b|\bquanto\b/.test(t)) {
    const r = APP.find(([re]) => re.test(t));
    if (r) return ok('app', r[1]);
    if (tela) return ok('app', `Fica em ${tela.caminho}: lá você vê ${tela.diz}.`);
  }
  const comprar = /(posso|consigo|devo|da (pra|para)|vale a pena|compensa|cabe|se eu) .*(compr|pagar|parcel|gastar|troc|fazer|assinar|viaj|um\b|uma\b)|\bcabe\b/.test(t);
  if (comprar && lerValor(t)) return ok('comprar', respostaComprar(t, dados, hoje, tom));
  if (/(posso|consigo|devo|da (pra|para)|vale a pena|compensa|quero) (comprar|trocar|viajar|assinar|financiar)/.test(t)) return ok('comprar', 'Me diga o preço e em quantas vezes, e eu calculo se cabe. Por exemplo: “posso comprar um celular de 1.200 em 10 vezes?”.', false);
  if (/(por ?que|pra onde|cade).*(sem|falta|some|sumiu|acaba|sobra|dinheiro)/.test(t)) return ok('motivo', respostaMotivo(dados, hoje, tom), false);
  if (/(quanto|qual) .*\b(ganho|recebo|minha renda)\b|salario liquido/.test(t) && !tipoCitado(t.replace(/salario liquido/, ''))) return ok('renda', respostaRenda(t, dados, hoje));
  if (/por dia|cada dia|diari/.test(t) && /gastar|posso|usar/.test(t)) return ok('pordia', respostaPorDia(dados, hoje, tom));

  const gasto = /\b(gast(ei|ando|ou|o|os|aram)|paguei|comprei|torrei)\b/.test(t);
  if (/atrasad|vencid[oa]s?\b|\bvence(m|r)?\b|(conta|boleto|despesa)s? (a|para|pra) pagar|(tenho|falta|preciso|vou) (que |de )?(a |para |pra )?pagar|falta pagar|proxim[oa]s (contas|vencimentos|boletos)|(o que|quanto) (ainda )?(falta|tenho) .*pagar/.test(t) && !/fatura/.test(t)) return ok('pagar', respostaPagar(t, dados, hoje, tom));

  if (/quanto .*(guardar|juntar|economizar)|(quero|preciso|como|consigo|posso|dar? (pra|para)) .*\b(juntar|guardar)\b/.test(t) && !(dados.metas || []).some((m) => citaMeta(m, t))) return ok('juntar', respostaJuntar(t, dados, hoje, tom));
  if (/\brend(e|er|em|imento|imentos)\b|\b(cdi|cdb|selic|tesouro|poupanca|investi\w*)\b/.test(t) && !gasto) return ok('investir', 'Em Mais, Mercado financeiro, você simula quanto o dinheiro rende com as taxas do dia.', false);
  const tipo = tipoCitado(t);
  if (!tipo && /(falta\w*|quando|que dia|proximo) .*(receber?|recebo|pagamento|cair|entra)\b/.test(t)) return ok('proxima', respostaProximaEntrada(dados, hoje));
  if (tipo && !gasto) return ok(`dinheiro-${tipo}`, respostaDinheiro(t, tipo, dados, hoje, tom));
  if (/\bmetas?\b|objetivo/.test(t) || (/falta|juntar|guardar|chego|consigo/.test(t) && (dados.metas || []).some((m) => semAcento(m.nome).split(/\s+/).some((w) => w.length > 3 && t.includes(w))))) return ok('metas', respostaMetas(t, dados, hoje, tom));
  if (/guardad|cofrinho|poupad|economizad/.test(t) && !filtro) return ok('guardado', respostaGuardado(dados, hoje));
  if (/parcela|divida|devendo|\bdevo\b(?! (comprar|fazer))|financiamento/.test(t)) return ok('parcelas', respostaParcelas(t, dados, hoje));
  if (/(conta|gasto|despesa|custo)s? fix[oa]s?|todo mes|recorrente/.test(t)) return ok('fixas', respostaFixas(dados, hoje));
  if (/\bmedia\b|gast\w* .*por mes\b|costumo gastar/.test(t)) return ok('media', respostaMedia(dados, hoje, filtro));
  if (/compar|(mais|menos|melhor|pior) (do )?que (o |no |em )?(mes )?(passado|anterior|antes)/.test(t) && !filtro) return ok('comparar', respostaComparar(dados, hoje, tom));
  if (/proximos meses|resto do ano|ano que vem|\bmes(es)?\b.*\b(apertad|critic|dificil|pior)|pior mes|vermelho|sair do aperto|mes a mes|futuro/.test(t)) return ok('proximos', respostaProximos(dados, hoje, tom));
  if (!gasto && (/\b(sobr|termin|fech|projec|previs|vou (ter|ficar)|vai (ser|sobrar|faltar|ter|ficar)|como (fica|vai|sera|esta)|como (eu )?vou|(conseguir|da|dar) (pra |para )?(pagar|fechar)|dar conta)/.test(t) || (/\b(saldo|resumo|faltar?|falta)\b/.test(t) && depoisDeHoje(mesDaPergunta(t, hoje), hoje)))) {
    const o = mesDaPergunta(t, hoje);
    if (o.citado || /\b(sobr|termin|fech|projec|previs|fim do mes)/.test(t)) return ok('mes', respostaMes(o, dados, hoje, tom));
  }
  return null;
}

/** O que cada dinheiro deixa em cada mês, em linhas curtas (vai no resumo para a IA). */
export function projecaoPorDinheiro(dados, hoje, meses = 6) {
  return Array.from({ length: meses }, (_, k) => {
    const d = new Date(hoje.getFullYear(), hoje.getMonth() + k, 1);
    const s = saldosDoMes(dados, d.getFullYear(), d.getMonth());
    return s.length ? `${nomeMes(d.getMonth())} de ${d.getFullYear()}: ${s.map((x) => `${x.nome || SALDOS[x.tipo]} recebe ${dinheiro(arredondar(x.valor + x.extras))}${x.data ? ` (${curta(x.data)})` : ''}, despesas ${dinheiro(arredondar(x.gasto + x.guardado))}, ${x.saldo < -0.005 ? 'faltam' : 'sobram'} ${dinheiro(Math.abs(x.saldo))}`).join('; ')}` : '';
  }).filter(Boolean);
}
