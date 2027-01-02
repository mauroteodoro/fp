// As contas que olham para trás: comparar períodos (abril com abril do ano passado,
// trimestre com trimestre, três meses entre si), o mês em que mais se gastou, a
// evolução, quanto por cento da renda foi para algo, quantas vezes, a última vez,
// duas categorias lado a lado e contas simples. Sem DOM e sem gravar.
import { dinheiro, semAcento, totais, movimentos, lerPeriodo, lerFiltro, lerValor } from './assistente.js';
import { porCategoria } from './analise.js';
import { lerPeriodos, periodoAntes, mesesInteiros } from './periodos.js';
import { nomeMes } from './datas.js';
import { arredondar } from './dinheiro.js';
import { falar } from './frases.js';

const juntar = (...p) => p.filter((x) => x || x === 0).join('\n');
const maiuscula = (s) => s.charAt(0).toUpperCase() + s.slice(1);
const plural = (n, um, varios) => `${n} ${n === 1 ? um : varios}`;
const dia = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
const curta = (d) => `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}`;
const cheia = (d, hoje) => `${curta(d)}${d.getFullYear() !== hoje.getFullYear() ? `/${d.getFullYear()}` : ''}`;
const comFiltro = (f) => (f ? (f.onde ? ` pelo ${f.nome}` : ` com ${f.nome}`) : '');

// ---------- Que medida a pessoa quer ----------

const RE_GANHO = /\b(ganh\w*|receb\w*|entr(?:ou|a|aram|adas?|ei)|receitas?|renda|faturamento|faturei)\b/;
const RE_GASTO = /\b(gast\w*|despesas?|pag(?:uei|o|ou)|saiu|sairam|saidas?|compr(?:ei|as?)|custos?|torrei|consum\w*)\b/;
const RE_SOBRA = /\b(sobr\w*|econom\w*|guardei|poupei|saldo|rest\w*)\b/;
/** 'gasto', 'ganho', 'sobra' ou 'tudo' (nada foi dito). */
function medidaDe(t, filtro) {
  const ganho = RE_GANHO.test(t), gasto = RE_GASTO.test(t) || !!filtro;
  if (ganho && gasto) return 'tudo';
  return ganho ? 'ganho' : RE_SOBRA.test(t) ? 'sobra' : gasto ? 'gasto' : 'tudo';
}
const NOME = { gasto: ['você gastou', 'foram'], ganho: ['entraram', 'foram'], sobra: ['sobraram', 'foram'] };

/** Os valores do período. O que ainda não chegou entra como previsto. */
function medir(dados, p, hoje, filtro) {
  const t = totais(dados, p, hoje, filtro);
  const futuro = p.de > dia(hoje);
  const gasto = futuro ? t.vaiSair : t.gasto, ganho = futuro ? t.vaiEntrar : t.entrou;
  return { gasto, ganho, sobra: arredondar(ganho - gasto), itens: futuro ? t.aSair : t.jaSaiu, vazio: !t.saidas.length && !t.entradas.length, futuro, t };
}
/** Período em curso contra um já fechado: compara até o mesmo ponto dos dois. */
function mesmoPonto(p, base, hoje) {
  const h = dia(hoje);
  if (!(p.de <= h && p.ate > h) || base.ate >= h) return null;
  const meses = (h.getFullYear() - p.de.getFullYear()) * 12 + h.getMonth() - p.de.getMonth();
  const alvo = new Date(base.de.getFullYear(), base.de.getMonth() + meses, 1);
  const fim = p.tipo === 'mes' ? new Date(alvo.getFullYear(), alvo.getMonth(), Math.min(h.getDate(), new Date(alvo.getFullYear(), alvo.getMonth() + 1, 0).getDate()))
    : new Date(base.de.getFullYear(), base.de.getMonth(), base.de.getDate() + Math.round((h - p.de) / 864e5));
  return fim < base.ate ? { ...base, ate: fim } : null;
}

function mudancas(a, b) {
  const por = (x) => new Map(porCategoria(x.itens).map((g) => [g.nome, g.valor]));
  const agora = por(a), foi = por(b);
  return [...new Set([...agora.keys(), ...foi.keys()])].map((k) => [k, arredondar((agora.get(k) || 0) - (foi.get(k) || 0))]).filter(([, v]) => Math.abs(v) >= 1).sort((x, y) => Math.abs(y[1]) - Math.abs(x[1]));
}
const sinal = (v) => `${v > 0 ? '+' : '−'}${dinheiro(Math.abs(v))}`;
const quanto = (agora, antes) => {
  const d = arredondar(agora - antes);
  if (Math.abs(d) < 0.01) return 'o mesmo valor';
  const pct = antes > 0.005 ? Math.round((Math.abs(d) / antes) * 100) : 0;
  return `${dinheiro(Math.abs(d))} a ${d > 0 ? 'mais' : 'menos'}${pct ? ` (${pct}%)` : ''}`;
};

/** p1 contra p2, na medida pedida. `sentido` limita as mudanças ao que subiu (1) ou caiu (-1). */
export function respostaComparacao(dados, p1, p2, { hoje, tom, filtro = null, medida = 'tudo', sentido = 0 }) {
  const corte = mesmoPonto(p1, p2, hoje), corte1 = corte ? null : mesmoPonto(p2, p1, hoje);
  const a = medir(dados, corte1 || p1, hoje, filtro), b = medir(dados, corte || p2, hoje, filtro);
  const semNada = [[a, p1], [b, p2]].filter(([x]) => (filtro ? !x.itens.length : x.vazio)).map(([, p]) => p.nome);
  if (semNada.length) {
    const outro = semNada.length === 2 ? null : filtro ? (a.itens.length ? [a, p1] : [b, p2]) : (a.vazio ? [b, p2] : [a, p1]);
    return juntar(`Não há ${filtro ? `gastos${comFiltro(filtro)}` : 'nada registrado'} ${semNada.join(' nem ')} para comparar.`, outro && `${maiuscula(outro[1].nome)} ${outro[0].futuro ? 'estão previstos' : 'foram'} ${dinheiro(outro[0].gasto)} de gastos${comFiltro(filtro)}.`);
  }
  const ate = corte || corte1 ? 'Os dois até o mesmo dia, porque um deles ainda não acabou.' : '';
  const prev = (x) => (x.futuro ? ' (previsto)' : '');
  const linhas = medida === 'tudo'
    ? [`${maiuscula(p1.nome)}, comparado com ${p2.nome.replace(/^(em|no|na|nos|nas) /, '')}:`,
      `• Gastos: ${dinheiro(a.gasto)}${prev(a)} contra ${dinheiro(b.gasto)}${prev(b)}, ${quanto(a.gasto, b.gasto)}`,
      ...(filtro ? [] : [`• Entradas: ${dinheiro(a.ganho)}${prev(a)} contra ${dinheiro(b.ganho)}${prev(b)}, ${quanto(a.ganho, b.ganho)}`, `• ${a.sobra >= 0 ? 'Sobra' : 'Falta'}: ${dinheiro(Math.abs(a.sobra))} contra ${b.sobra >= 0 ? 'sobra' : 'falta'} de ${dinheiro(Math.abs(b.sobra))}`])]
    : [`${maiuscula(p1.nome)} ${NOME[medida][0]} ${dinheiro(a[medida])}${comFiltro(filtro)}${prev(a)}. ${maiuscula(p2.nome)} ${NOME[medida][1]} ${dinheiro(b[medida])}${prev(b)}: ${quanto(a[medida], b[medida])}.`];
  const dif = medida === 'ganho' || filtro ? [] : mudancas(a, b).filter(([, v]) => !sentido || Math.sign(v) === sentido).slice(0, 4);
  const v = b.gasto > 0.005 ? (a.gasto - b.gasto) / b.gasto : 0;
  const comenta = medida === 'gasto' && !a.futuro && !b.futuro && p1.de > p2.de;
  return juntar(...linhas, ate, dif.length ? `\n${sentido > 0 ? 'O que mais aumentou' : sentido < 0 ? 'O que mais caiu' : 'O que mudou nos gastos'}:` : sentido ? `\nNenhuma categoria ${sentido > 0 ? 'aumentou' : 'caiu'}.` : '', ...dif.map(([k, x]) => `• ${k}: ${sinal(x)}`),
    comenta && v <= -0.1 ? `\n${falar(tom, 'elogio', Math.round(-v * 100))}` : comenta && v >= 0.15 ? `\n${falar(tom, 'alerta', Math.round(v * 100))}` : '');
}

/** Três ou mais períodos lado a lado. */
function respostaLado(dados, ps, { hoje, filtro, medida }) {
  const m = medida === 'tudo' ? 'gasto' : medida;
  const linhas = ps.map((p) => ({ p, v: medir(dados, p, hoje, filtro) }));
  const ordem = [...linhas].sort((x, y) => y.v[m] - x.v[m]);
  return juntar(`${{ gasto: 'Gastos', ganho: 'Entradas', sobra: 'Sobra' }[m]}${comFiltro(filtro)}:`, ...linhas.map(({ p, v }) => `• ${maiuscula(p.nome.replace(/^(em|no|na) /, ''))}: ${dinheiro(v[m])}${v.futuro ? ' (previsto)' : ''}`), `O maior foi ${ordem[0].p.nome.replace(/^(em|no|na) /, '')}; o menor, ${ordem.at(-1).p.nome.replace(/^(em|no|na) /, '')}.`);
}

// ---------- Somar, deixar de fora e acima de um valor ----------

const SEM = 'sem contar|sem considerar|sem incluir|sem|tirando|exceto|fora(?! de)|descontando|excluindo|menos';
const ENFEITE = '(?:me diz |me diga |me fala |quero saber |mano |cara |oi |entao )*';
const GASTEI = '(?:quanto (?:eu )?(?:gastei|paguei|saiu|foi|deu)|(?:total|soma|gastos?|despesas?)(?: de gastos?)?)';
const RE_RECORTE_SEM = new RegExp(`^${ENFEITE}${GASTEI} (?:tudo )?(?:${SEM}) (?:com )?(.+)$`);
const RE_RECORTE_SOMA = new RegExp(`^${ENFEITE}${GASTEI} (?:com|em|no|na|de) (.+?)$`);
const RE_ACIMA = new RegExp(`^${ENFEITE}(quanto (?:eu )?gastei|quantas vezes (?:eu )?gastei|(?:quais |que |meus |os |todos os )*(?:gastos?|compras?|despesas?))(?: (?:foram|sao|foi|deram|custaram))? (acima de|abaixo de|maior(?:es)? (?:do )?que|menor(?:es)? (?:do )?que|mais de|menos de) (?:r\\$ ?)?(\\d[\\d.,]*)( mil)?(?: reais| conto)?$`);
/** "mercado e o ifood juntos" → os filtros de cada um, ou null se algum não for um gasto conhecido da pessoa. */
function lerVarios(trecho, dados) {
  const nomes = trecho.replace(/\b(juntos|juntas|somad[oa]s|tudo junto)\b/g, ' ').trim().split(/ (?:e|mais) |, ?/).map((x) => x.replace(/^(?:(?:com|em|no|na|de|do|da|o|a|os|as|meu|minha) )+/, '').trim());
  if (!nomes.length || nomes.length > 4 || nomes.some((n) => !n || n.split(' ').length > 3)) return null;
  const fs = nomes.map((n) => {
    const f = lerFiltro(`com ${n}`, dados);
    if (!f || f.onde) return null;
    // o nome inteiro tem de ser o assunto: "presentes da minha mãe" não é "presentes"
    const dito = semAcento(f.dito || f.nome).replace(/[“”]/g, '');
    const serve = n === dito || semAcento(f.nome) === n || n.split(' ').length === 1;
    return serve && dados.lancamentos.some((l) => l.natureza !== 'Receita' && f.passa(l)) ? { ...f, nome: n, ao: f.nome } : null;
  });
  return fs.every(Boolean) && new Set(fs.map((f) => f.ao)).size === fs.length ? fs : null;
}
const unir = (l) => (l.length > 1 ? `${l.slice(0, -1).join(', ')} e ${l.at(-1)}` : l[0]);

/** Devolve ['recorte', texto] ou null: na dúvida, é da IA. */
function recortar(t, dados, hoje) {
  const { periodos, resto } = lerPeriodos(t, hoje);
  if (periodos.length > 1) return null;
  const p = periodos[0]?.p || esteMes(hoje);
  const limpo = resto.replace(new RegExp(` (?:em|no|na|de|do|da) (?=(?:${SEM}|foi|foram|acima|abaixo|maior|mais)\\b)`), ' ').replace(/\b(?:foi|foram)$/, '').replace(/ (?:em|no|na|de|do|da)$/, '').replace(/^(?:em|no|na|de) /, '').replace(/\s+/g, ' ').trim();
  const x = limpo.match(RE_ACIMA);
  if (x) {
    const v = Number(x[3].replace(/\.(?=\d{3})/g, '').replace(',', '.')) * (x[4] ? 1000 : 1);
    // "gastei mais de 500 em março?" pergunta do total, não de cada gasto
    if (!(v > 0) || (/^quanto/.test(x[1]) && /^(mais|menos)/.test(x[2]))) return null;
    const acima = /^(acima|maior|mais)/.test(x[2]);
    const itens = medir(dados, p, hoje, null).itens.filter((l) => (acima ? l._valor > v : l._valor < v)).sort((a, b) => b._valor - a._valor);
    const qual = `${acima ? 'acima' : 'abaixo'} de ${dinheiro(v)}`;
    if (!itens.length) return ['recorte', `Nenhum gasto ${qual} ${p.nome}.`];
    return ['recorte', juntar(`${maiuscula(p.nome)} ${itens.length === 1 ? 'foi' : 'foram'} ${plural(itens.length, 'gasto', 'gastos')} ${qual}, ${dinheiro(arredondar(itens.reduce((s, l) => s + l._valor, 0)))} no total.`, ...itens.slice(0, 6).map((l) => `• ${l.descricao}: ${dinheiro(l._valor)}, em ${cheia(l._quando, hoje)}`), itens.length > 6 ? `E mais ${itens.length - 6}.` : '')];
  }
  const sem = limpo.match(RE_RECORTE_SEM), soma = !sem && / e | mais |, /.test(limpo) && limpo.match(RE_RECORTE_SOMA);
  const fs = (sem || soma) && lerVarios((sem || soma)[1], dados);
  if (!fs || (soma && fs.length < 2)) return null;
  const nomes = unir(fs.map((f) => f.nome));
  const tudo = medir(dados, p, hoje, null);
  // um gasto que cabe em dois assuntos conta uma vez só
  const junto = arredondar(tudo.itens.filter((l) => fs.some((f) => f.passa(l))).reduce((s, l) => s + l._valor, 0));
  const verbo = tudo.futuro ? 'estão previstos' : 'você gastou';
  if (sem) return ['recorte', juntar(`${maiuscula(p.nome)} ${verbo} ${dinheiro(arredondar(tudo.gasto - junto))} sem contar ${nomes}.`, `Com tudo, ${tudo.futuro ? 'são' : 'foram'} ${dinheiro(tudo.gasto)}; só ${nomes}, ${dinheiro(junto)}.`)];
  return ['recorte', juntar(`${maiuscula(p.nome)} ${verbo} ${dinheiro(junto)} com ${nomes}.`, ...fs.map((f) => `• ${maiuscula(f.nome)}${/^“/.test(f.ao) || semAcento(f.ao).includes(f.nome) ? '' : ` (${f.ao})`}: ${dinheiro(medir(dados, p, hoje, f).gasto)}`))];
}

// ---------- Mês a mês ----------

const mesDe = (d, hoje) => mesesInteiros(d.getFullYear(), d.getMonth(), 1, `${nomeMes(d.getMonth())}${d.getFullYear() !== hoje.getFullYear() ? ` de ${d.getFullYear()}` : ''}`);
/** Os meses de um período (ou os `n` últimos), já vividos e com algo anotado. */
function mesesDe(dados, periodo, hoje, filtro, n = 12) {
  const lista = [];
  const ini = periodo ? periodo.de : new Date(hoje.getFullYear(), hoje.getMonth() - n + 1, 1);
  const fim = periodo && periodo.ate < hoje ? periodo.ate : hoje;
  for (let d = new Date(ini.getFullYear(), ini.getMonth(), 1); d <= fim && lista.length < 36; d = new Date(d.getFullYear(), d.getMonth() + 1, 1)) lista.push({ p: mesDe(d, hoje), v: medir(dados, mesDe(d, hoje), hoje, filtro) });
  while (lista.length && lista[0].v.vazio) lista.shift(); // antes de a pessoa começar a anotar
  return lista;
}

function respostaMesRecorde(dados, periodo, { hoje, filtro, medida, menos }) {
  const m = medida === 'tudo' ? 'gasto' : medida;
  const emCurso = (x) => x.p.ate >= dia(hoje);
  // o mês que não acabou não pode ser "o que menos gastou"
  const l = mesesDe(dados, periodo, hoje, filtro).filter((x) => !(menos && emCurso(x)));
  if (!l.length) return 'Ainda não há um mês completo para comparar.';
  const ordem = [...l].sort((a, b) => (menos ? a.v[m] - b.v[m] : b.v[m] - a.v[m]));
  const verbo = { gasto: 'gastou', ganho: 'ganhou', sobra: 'sobrou' }[m];
  const [x] = ordem;
  return juntar(`${maiuscula(x.p.nome)} foi o mês em que ${m === 'sobra' ? '' : 'você '}${menos ? 'menos' : 'mais'} ${verbo}${comFiltro(filtro)}: ${dinheiro(x.v[m])}${emCurso(x) ? ', e ainda não acabou' : ''}.`, ordem.length > 1 ? '\nDepois:' : '', ...ordem.slice(1, 4).map((y) => `• ${maiuscula(y.p.nome)}: ${dinheiro(y.v[m])}`), periodo ? '' : `Olhei os últimos ${plural(l.length, 'mês', 'meses')}.`);
}

function respostaEvolucao(dados, periodo, { hoje, filtro, medida, n }) {
  const m = medida === 'tudo' ? 'gasto' : medida;
  const l = mesesDe(dados, periodo, hoje, filtro, n);
  if (!l.length) return `Não há nada registrado${periodo ? ` ${periodo.nome}` : ''}.`;
  const fechados = l.filter((x) => x.p.ate < dia(hoje));
  const [de, ate] = [fechados[0], fechados.at(-1)];
  return juntar(`${{ gasto: 'Gastos', ganho: 'Entradas', sobra: 'Sobra' }[m]}${comFiltro(filtro)}, mês a mês:`, ...l.map(({ p, v }) => `• ${maiuscula(p.nome)}: ${dinheiro(v[m])}${p.ate >= dia(hoje) ? ' (até hoje)' : ''}`), de && ate !== de ? `De ${de.p.nome} a ${ate.p.nome}: ${quanto(ate.v[m], de.v[m])}.` : '');
}

// ---------- Outras contas ----------

function respostaParte(dados, p, { hoje, filtro }) {
  const tudo = medir(dados, p, hoje, null);
  const f = filtro ? medir(dados, p, hoje, filtro) : tudo;
  if (tudo.ganho < 0.005 && tudo.gasto < 0.005) return `Não há nada registrado ${p.nome}.`;
  const pct = (v, de) => `${Math.round((v / de) * 100)}%`;
  return juntar(`${maiuscula(p.nome)} você gastou ${dinheiro(f.gasto)}${comFiltro(filtro)}.`, tudo.ganho > 0.005 ? `• ${pct(f.gasto, tudo.ganho)} do que entrou (${dinheiro(tudo.ganho)})` : '', filtro && tudo.gasto > 0.005 ? `• ${pct(f.gasto, tudo.gasto)} dos seus gastos (${dinheiro(tudo.gasto)})` : '');
}

function respostaVezes(dados, p, { hoje, filtro }) {
  const { itens, gasto } = medir(dados, p, hoje, filtro);
  if (!itens.length) return `Nenhum gasto${comFiltro(filtro)} ${p.nome}.`;
  return juntar(`${maiuscula(p.nome)} foram ${plural(itens.length, 'gasto', 'gastos')}${comFiltro(filtro)}, ${dinheiro(gasto)} no total.`, itens.length > 1 ? `Em média, ${dinheiro(arredondar(gasto / itens.length))} por vez.` : '');
}

function respostaUltima(dados, { hoje, filtro, ganho }) {
  for (let k = 0; k < 24; k += 3) {
    const de = new Date(hoje.getFullYear(), hoje.getMonth() - k - 2, 1), ate = k ? new Date(hoje.getFullYear(), hoje.getMonth() - k + 1, 0) : dia(hoje);
    const m = movimentos(dados, { de, ate }, hoje);
    const l = (ganho ? m.entradas : m.saidas).filter((x) => x._quando <= dia(hoje) && (!filtro || filtro.passa(x))).sort((a, b) => b._quando - a._quando)[0];
    if (!l) continue;
    const dias = Math.round((dia(hoje) - dia(l._quando)) / 864e5);
    return `${ganho ? 'A última entrada foi' : `O último gasto${comFiltro(filtro)} foi`} ${l.descricao}, ${dinheiro(l._valor)}, em ${cheia(l._quando, hoje)} (${dias === 0 ? 'hoje' : dias === 1 ? 'ontem' : `há ${dias} dias`}).`;
  }
  return `Não achei nenhum gasto${comFiltro(filtro)} nos últimos dois anos.`;
}

function respostaDoisFiltros(dados, p, f1, f2, hoje) {
  const a = medir(dados, p, hoje, f1), b = medir(dados, p, hoje, f2);
  if (a.gasto < 0.005 && b.gasto < 0.005) return `Nenhum gasto${comFiltro(f1)} nem${comFiltro(f2)} ${p.nome}.`;
  const [x, y, fx, fy] = a.gasto >= b.gasto ? [a, b, f1, f2] : [b, a, f2, f1];
  return juntar(`${maiuscula(p.nome)} você gastou mais${comFiltro(fx)}: ${dinheiro(x.gasto)}, contra ${dinheiro(y.gasto)}${comFiltro(fy)}.`, `A diferença é de ${dinheiro(arredondar(x.gasto - y.gasto))}.`);
}

const SEMANA = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];
function respostaDiaRecorde(dados, p, { hoje, filtro, daSemana }) {
  const { itens } = medir(dados, p, hoje, filtro);
  if (!itens.length) return `Nenhum gasto${comFiltro(filtro)} ${p.nome}.`;
  const por = new Map();
  for (const l of itens) { const k = daSemana ? l._quando.getDay() : dia(l._quando).getTime(); por.set(k, arredondar((por.get(k) || 0) + l._valor)); }
  const ordem = [...por].sort((a, b) => b[1] - a[1]);
  const nome = (k) => (daSemana ? SEMANA[k] : cheia(new Date(k), hoje));
  return juntar(`${maiuscula(p.nome)}, ${daSemana ? `o dia da semana em que você mais gastou foi ${nome(ordem[0][0])}` : `o dia em que você mais gastou foi ${nome(ordem[0][0])}`}: ${dinheiro(ordem[0][1])}.`, ...(daSemana ? [] : itens.filter((l) => dia(l._quando).getTime() === ordem[0][0]).sort((a, b) => b._valor - a._valor).slice(0, 4).map((l) => `• ${l.descricao}: ${dinheiro(l._valor)}`)), ordem.length > 1 ? `Depois: ${ordem.slice(1, 3).map(([k, v]) => `${nome(k)} (${dinheiro(v)})`).join(' e ')}.` : '');
}

function respostaMediaCurta(dados, p, { hoje, filtro, semana }) {
  const fim = p.ate < dia(hoje) ? p.ate : dia(hoje);
  const dias = Math.round((fim - p.de) / 864e5) + 1;
  if (dias < 1) return '';
  const { gasto } = medir(dados, p, hoje, filtro);
  const por = arredondar((gasto / dias) * (semana ? 7 : 1));
  return `${maiuscula(p.nome)} você gastou em média ${dinheiro(por)} por ${semana ? 'semana' : 'dia'}${comFiltro(filtro)} (${dinheiro(gasto)} em ${plural(dias, 'dia', 'dias')}).`;
}

/** "se eu guardar 300 por mês, quanto tenho em 2 anos?" */
function respostaJuntando(t) {
  const x = t.match(/\b(?:guard\w*|junt\w*|poup\w*|economiz\w*|separ\w*|invest\w*)\b.*?(\d[\d.,]*)( mil)?(?: reais)? (?:por|ao|todo|cada|a cada) (dia|semana|mes)\b/);
  const q = t.match(/\b(\d{1,3}|um|uma|dois|duas|tres|quatro|cinco|seis|dez) (meses|mes|anos?|semanas?)\b(?!.*\b\d{1,3} (?:meses|mes|anos?)\b)/);
  if (!x || !q) return '';
  const v = Number(x[1].replace(/\.(?=\d{3})/g, '').replace(',', '.')) * (x[2] ? 1000 : 1);
  const n = Number(q[1]) || { um: 1, uma: 1, dois: 2, duas: 2, tres: 3, quatro: 4, cinco: 5, seis: 6, dez: 10 }[q[1]];
  const meses = /ano/.test(q[2]) ? n * 12 : /semana/.test(q[2]) ? (n * 7) / 30.4375 : n;
  const total = arredondar(v * (x[3] === 'mes' ? meses : x[3] === 'semana' ? Math.round((meses * 30.4375) / 7) : Math.round(meses * 30.4375)));
  if (!(v > 0) || !(total > 0)) return '';
  return juntar(`Guardando ${dinheiro(v)} por ${x[3] === 'mes' ? 'mês' : x[3]}, em ${n} ${q[2].replace(/^mes$/, 'mês')} você junta ${dinheiro(total)}.`, 'Sem contar o rendimento: em Mais, Mercado financeiro, dá para simular com juros.');
}

/** "quanto é 15% de 300", "300 dividido por 4", "120 + 45". */
function contaSimples(t) {
  const N = '(\\d[\\d.,]*)';
  const num = (s) => Number(s.replace(/[.,]$/, '').replace(/\.(?=\d{3}(?:\D|$))/g, '').replace(',', '.'));
  const s = t.replace(/r\$ ?/g, '').replace(/ reais\b/g, '').replace(/^(?:me diz |me diga |fala |calcula |calcule |quanto (?:e|eh|da|fica|sao) |qual (?:e |eh )?(?:o )?(?:valor de )?)+/, '').replace(/[?=\s]+$/, '').trim();
  let x = s.match(new RegExp(`^${N} ?(?:%|por ?cento) (?:de|do|da) ${N}$`));
  if (x) return `${x[1]}% de ${dinheiro(num(x[2]))} são ${dinheiro(arredondar((num(x[1]) * num(x[2])) / 100))}.`;
  if ((x = s.match(new RegExp(`^(?:rachar |dividir |divide )?${N} (?:dividido por|dividido entre|divide por|para dividir por|por|entre|em) ${N}(?: pessoas| amigos)?$`))) && /divid|divide|rachar|entre|pessoas|amigos/.test(s) && num(x[2])) return `${dinheiro(num(x[1]))} dividido por ${x[2]} dá ${dinheiro(arredondar(num(x[1]) / num(x[2])))}.`;
  if ((x = s.match(new RegExp(`^${N} ?(\\+|-|\\*|x|vezes|mais|menos) ?${N}$`)))) {
    const [a, b] = [num(x[1]), num(x[3])], op = x[2];
    const r = /\+|mais/.test(op) ? a + b : /-|menos/.test(op) ? a - b : a * b;
    return `Dá ${dinheiro(arredondar(r))}.`;
  }
  return '';
}

// ---------- Escolher ----------

const COMPARA = /\bcompar\w*|\bvs\b|\bversus\b|\bcontra\b|\bdiferenca\b|em relacao a|\bfrente a\b|\blado a lado\b|\b(mais|menos|maior(es)?|menor(es)?|melhor|pior|aument\w*|subi\w*|cresc\w*|diminu\w*|cai\w*|reduzi\w*)\b.*\b(que|ou)\b|\b(aument|subi|cresc|diminu|reduzi)\w*\b.*\b(desde|de|para|pro)\b/;
const MUDOU = /\b(o que|que|qual|quais|onde|em que|categorias?)\b.*\b(aument\w*|subi\w*|cresc\w*|disparou|diminu\w*|caiu|cairam|reduzi\w*|mudou|mudaram)\b/;
const PORQUE = /\bpor ?que\b.*\b(gast(ei|ando|o)|gastos?|despesas?)\b.*\b(tanto|mais|muito|aument\w*|subi\w*|alt[oa]s?)\b|\bpor ?que\b.*\b(aument\w*|subi\w*)\b.*\b(gastos?|despesas?)\b/;
/** Palavras que podem sobrar numa comparação sem mudar o que foi pedido. */
const SOBRA_OK = new RegExp(`^(${`compar\\w* vs versus contra diferenca relacao frente lado mais menos maior maiores menor menores melhor pior aument\\w* subi\\w* cresc\\w* disparou diminu\\w* cai\\w* reduzi\\w* mud\\w* desde muito tanto muita foi foram fui era sera esta estou estava ser o os a as ao aos um uma eu me mim meu meus minha minhas de do da dos das em no na nos nas com e que ou para pra por entre ate se sao
 gast\\w* despesas? pag\\w* compr\\w* saiu sairam saidas? ganh\\w* receb\\w* entr\\w* receitas? renda faturamento sobr\\w* econom\\w* guardei poupei saldo consum\\w* custos? dinheiro total valor valores numeros financas vida financeira
 quanto quantos qual quais como quando onde categorias? coisas? quero queria gostaria preciso pode poderia consegue fazer faz faca faco fiz mostra mostre mostrar ver saber dizer diz diga fala fale voce vc favor ai la ja so tudo geral resumo comparativo comparacao analise mes meses ano anos periodo periodos semana dia dias trimestre bimestre semestre anterior passado passada atual mesmo mesma epoca agora hoje deste desse este esse isso cada outro porque porqu\\w* bem houve teve tive tenho ha vez vezes media ne entao oi ola nao sim r t`.split(/\s+/).join('|')})$`);
const conhecido = (resto, filtros) => {
  const nomes = semAcento(filtros.map((f) => f?.nome || '').join(' '));
  return resto.replace(/[^a-z0-9 ]/g, ' ').split(/\s+/).filter((w) => w && !SOBRA_OK.test(w) && !nomes.includes(w) && !filtros.some((f) => f?.dito?.includes(w))).length === 0;
};
const esteMes = (hoje) => mesesInteiros(hoje.getFullYear(), hoje.getMonth(), 1, 'neste mês');

/** Compara o que a frase pede, ou null se não der para ter certeza do quê com o quê. */
function lerComparacao(t, dados, hoje, tom) {
  const mudou = MUDOU.test(t) || PORQUE.test(t);
  if (!mudou && !COMPARA.test(t)) return null;
  const { periodos, resto } = lerPeriodos(t, hoje);
  // "mercado ou delivery", "comparar uber com gasolina": duas coisas no mesmo período
  if (periodos.length <= 1) {
    const lados = resto.match(/^(.*?)\b(?:com|em|no|na|de|entre|compar\w*(?: (?:gastos?|quanto gastei))?(?: (?:com|de|entre|o|a|os|as))?) (?:o |a |os |as )?(.+?) (?:ou|vs|versus|contra|e|com|do que|que)(?: (?:com|em|no|na|de|o|a|os|as))* ([a-z][a-z ]+?)$/);
    if (lados) {
      const f = [lados[2], lados[3]].map((x) => lerFiltro(`com ${x.trim()}`, dados));
      if (f[0] && f[1] && f[0].nome !== f[1].nome && !/^“/.test(f[0].nome) && !/^“/.test(f[1].nome) && conhecido(resto.replace(lados[2], ' ').replace(lados[3], ' '), f)) return ['duas', respostaDoisFiltros(dados, periodos[0]?.p || esteMes(hoje), f[0], f[1], hoje)];
    }
  }
  const semLiga = resto.replace(/\b(com|no|na|em|de|do|da) (?=(?:o |a |os |as )?(?:com|e|que|ou|$))/g, ' ').replace(/\bcom (os|as|o|a)? ?(gastos?|despesas?|meus|minhas|que|do|da|dos|de)\b/g, ' $2 ').replace(/\s+/g, ' ').trim();
  const filtro = lerFiltro(semLiga, dados);
  const solta = filtro && /^“/.test(filtro.nome);
  const base = solta && SOBRA_OK.test(filtro.nome.replace(/[“”]/g, '')) ? null : filtro;
  if (!conhecido(resto, [base])) return null;
  const medida = medidaDe(resto, base);
  const sentido = mudou ? (/aument|subi|cresc|disparou|por ?que/.test(t) ? 1 : /diminu|caiu|cairam|reduzi/.test(t) ? -1 : 0) : 0;
  if (RE_GASTO.test(resto) && RE_GANHO.test(resto) && !periodos.length) return null; // "gastei mais do que ganhei" é o resumo
  const op = { hoje, tom, filtro: base, medida: mudou ? 'gasto' : medida, sentido };
  if (periodos.length > 2) return ['comparar', respostaLado(dados, periodos.map((x) => x.p), op)];
  let [a, b] = periodos.map((x) => x.p);
  if (!a) { a = esteMes(hoje); b = periodoAntes(a, hoje); b.nome = 'no mês passado'; }
  else if (!b) {
    const ehBase = /\b(com|que|ao|a|contra|versus|vs|desde)( (o|a|em|no|na|os|as|do|da|de|mes|ano))*$/.test(periodos[0].antes) && a.de < esteMes(hoje).de;
    if (ehBase) {
      b = a;
      const umAno = b.tipo === 'mes' && b.de.getMonth() === 0 && b.ate.getMonth() === 11;
      a = umAno ? mesesInteiros(hoje.getFullYear(), 0, 12, 'neste ano') : b.bloco ? lerPeriodo(`este ${b.bloco.tipo}`, hoje) : b.tipo === 'dias' ? lerPeriodo((b.ate - b.de) / 864e5 < 1 ? 'hoje' : 'esta semana', hoje) : esteMes(hoje);
    } else b = periodoAntes(a, hoje);
  }
  if (a.de.getTime() === b.de.getTime() && a.ate.getTime() === b.ate.getTime()) return null;
  return ['comparar', respostaComparacao(dados, a, b, op)];
}

/** Tenta responder `t` (sem acento). Devolve [assunto, texto] ou null. */
export function analisar(t, dados, { hoje, tom }) {
  t = t.replace(/[?!“”"]/g, ' ').replace(/,(?!\d)/g, ' ').replace(/\s+/g, ' ').trim();
  const conta = contaSimples(t);
  if (conta) return ['conta', conta];
  const recorte = recortar(t, dados, hoje);
  if (recorte) return recorte;
  const juntando = respostaJuntando(t);
  if (juntando) return ['juntando', juntando];
  if (/\b(posso|consigo|vou|vai|devo|se eu|cabe)\b/.test(t) && !/\bcompar(ar|a|e|acao|ado|ando)\b/.test(t)) return null; // o que vem pela frente é com as projeções

  const periodo = lerPeriodo(`gastei ${t}`, hoje);
  const { resto } = lerPeriodos(t, hoje);
  const filtroDe = (extra = /$^/) => { const f = lerFiltro(resto.replace(extra, ' '), dados); return f && /^“/.test(f.nome) && SOBRA_OK.test(f.nome.replace(/[“”]/g, '')) ? null : f; };
  const serve = (f, extra = '') => conhecido(extra ? resto.replace(extra, ' ') : resto, [f]);
  const menos = /\b(menos|menor|mais (barato|economico|leve))\b/.test(t);

  if (/\b(qual|que|quais|em que|em qual|o)\b.*\bmes(es)?\b.*\b(mais|menos|maior|menor|melhor|pior)\b|\bmes (mais|menos|recorde)\b|\b(mais|menos|maior|menor|melhor|pior)\b.*\b(qual|que|em que) mes\b|\b(melhor|pior) mes\b/.test(t) && !/apertad|critic|dificil|compar|mes passado|\bque (no|o|em) /.test(t)) {
    const f = filtroDe();
    const medida = /\b(melhor|pior) mes\b/.test(t) ? 'sobra' : medidaDe(resto, f);
    const m = /\bpior mes\b/.test(t) || (menos && !/\bmelhor mes\b/.test(t));
    if (serve(f, /\b(caro|barato|economico|leve|recorde)\b/)) return ['recorde', respostaMesRecorde(dados, periodo?.tipo === 'mes' && periodo.ate - periodo.de > 40 * 864e5 ? periodo : null, { hoje, filtro: f, medida, menos: m })];
  }
  if (/\b(evolucao|evoluiu|evoluiram|historico|mes a mes|mes por mes|cada mes|tendencia)\b/.test(t) && (RE_GASTO.test(t) || RE_GANHO.test(t) || RE_SOBRA.test(t) || /ultim|ano|evolu|historico/.test(t)) && !/\b(proxim|futur|que vem)/.test(t)) {
    const n = Number(t.match(/ultimos (\d{1,2}) meses/)?.[1]) || 6;
    const extra = /\b(evolucao|evoluiu|evoluiram|historico|tendencia|por|ultimos|\d+)\b/g;
    const f = filtroDe(extra);
    if (serve(f, extra)) return ['evolucao', respostaEvolucao(dados, periodo?.tipo === 'mes' && periodo.ate - periodo.de > 40 * 864e5 ? periodo : null, { hoje, filtro: f, medida: medidaDe(resto, f), n })];
  }
  const p = periodo || { ...esteMes(hoje) };
  if (/%|\bpor ?cento\b|\bporcentagem\b|\bpercentual\b|\bproporcao\b|\bque (parte|fatia)\b|\bquanto (da|do) (minha |meu )?(renda|salario|que (eu )?(ganho|recebo|ganhei|recebi))\b/.test(t) && !/\d ?%/.test(t)) {
    const extra = /%|\b(por ?cento|porcentagem|percentual|proporcao|parte|fatia|salario|representa\w*|vai|vao|comprometid\w*|compromet\w*|e|eh)\b/g;
    const f = filtroDe(extra);
    if (serve(f, extra)) return ['parte', respostaParte(dados, p, { hoje, filtro: f })];
  }
  if (/\b(ultima vez|ultim[oa] (gasto|compra|pedido|corrida|lancamento|despesa|entrada|recebimento))\b/.test(t) && !/ultimas/.test(t)) {
    const extra = /\b(ultim[oa]|vez|pedi\w*|corrida|lancamento|entrada|recebimento|fui|usei|abasteci|andei|peguei)\b/g;
    const f = filtroDe(extra);
    if (serve(f, extra)) return ['ultima', respostaUltima(dados, { hoje, filtro: f, ganho: RE_GANHO.test(t) && !f })];
  }
  if (/\bquant[ao]s (vezes|compras|gastos|lancamentos|pedidos|corridas|despesas|idas)\b/.test(t)) {
    const extra = /\b(quantas|quantos|vezes|pedidos|pedi|corridas|lancamentos|idas|fui|usei|peguei|andei|abasteci)\b/g;
    const f = filtroDe(extra);
    if (serve(f, extra)) return ['vezes', respostaVezes(dados, p, { hoje, filtro: f })];
  }
  if (/\b(que|qual|em que|em qual) dia( da semana)?\b.*\b(mais|menos)\b.*\bgast|\b(que|qual) dia( da semana)?\b.*\bgast\w* (mais|menos)\b|\bdia (mais caro|que (eu )?(mais )?gastei( mais)?)\b/.test(t) && !menos) {
    const f = filtroDe();
    if (serve(f, /\bcaro\b/)) return ['dia', respostaDiaRecorde(dados, periodo || (/da semana/.test(t) ? mesesInteiros(hoje.getFullYear(), hoje.getMonth() - 2, 3, 'nos últimos 3 meses') : p), { hoje, filtro: f, daSemana: /da semana/.test(t) })];
  }
  if (/\b(media|costumo|gasto|gastei|gastando)\b.*\b(por|ao|a) (dia|semana)\b|\bmedia (diaria|semanal)\b/.test(t)) {
    const extra = /\b(costumo|diaria|semanal|semana|dia)\b/g;
    const f = filtroDe(extra);
    if (serve(f, extra)) return ['media-curta', respostaMediaCurta(dados, periodo || p, { hoje, filtro: f, semana: /seman/.test(t.replace(/esta semana|semana passada/, '')) })];
  }
  return lerComparacao(t, dados, hoje, tom);
}
