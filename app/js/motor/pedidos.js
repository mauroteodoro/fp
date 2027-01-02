// Um pedido dito de qualquer jeito, passado para a pergunta que o app sabe responder:
// "novembro foi quanto de mercado?" → "quanto gastei com mercado em novembro".
// A frase é desmontada em peças: períodos, assuntos (mercado, uber, Nubank), valor e
// ideias (gastar, sobrar, vencer, mais, quando...). Cada conta do app diz de que ideias
// precisa e quais aceita junto. Se sobrar uma palavra que ninguém conhece, não há
// pedido: a palavra pode mudar tudo ("sem contar o aluguel"), e quem responde é a IA.
// Assim entram milhares de frases sem escrever cada uma. Puro.
import { semAcento } from './assistente.js';
import { traduzir } from './traduzir.js';
import { RE_PERIODOS } from './periodos.js';
import { nomesDaSubcategoria, listaDeCategorias } from '../dados/categorias.js';
import { BANCOS } from '../dados/bancos.js';

const MESES = 'janeiro|fevereiro|marco|abril|maio|junho|julho|agosto|setembro|outubro|novembro|dezembro';
const BLOCO = 'bimestre|trimestre|quadrimestre|semestre';
const ORDEM = 'primeir[oa]|segund[oa]|terceir[oa]|quart[oa]|[1-6] ?[oa]?';

/** O que muda de cara e não muda o que é pedido, antes de separar as peças. */
const ARRUMA = [
  [/\b([1-6]) ?[ºª°]/g, '$1o'], [/\b(fds|fim de semana|final de semana)\b/g, 'fim de semana'],
  [/\bmais (economic[oa]|barat[oa]|leve)\b/g, 'que menos gastei'],
  [new RegExp(`\\b(${MESES}) (?:deste|desse|neste|nesse|este|esse) ano`, 'g'), '$1 de este ano'], [/\bpior mes de gastos?\b/g, 'mes que mais gastei'], [/\b(vs|contra|com) (?=(passad[oa]|anterior)\b)/g, '$1 o '],
  [new RegExp(`(?<!de )\\b(?:neste|nesse|deste|desse|esse) (mes|ano|fim|${BLOCO})\\b`, 'g'), 'este $1'], [/\b(?:nesta|nessa|desta|dessa|essa) semana\b/g, 'esta semana'],
  [/\bultim([oa]s) (dois|duas|tres|quatro|cinco|seis|doze) /g, (_, f, n) => `ultim${f} ${{ dois: 2, duas: 2, tres: 3, quatro: 4, cinco: 5, seis: 6, doze: 12 }[n]} `],
  [/\bate (hoje|agora|aqui|o momento)\b(?=.*\b(mes|ano|semana)\b)|(?<=\b(mes|ano|semana)\b.*)\bate (hoje|agora|aqui|o momento)\b/g, ' '],
  [/\b(?:tirando|descontando|pagando|depois de pagar|depois das|pagar) (?:as |minhas |todas as )?contas\b(?= .*\bsobra| *$)/g, ' '],
  [/\bmes passado (?:pra|para) (?:ca|esse|este)\b(?: mes)?/g, 'em relacao ao mes passado'],
  [/\b(?:estou|esta) com quanto\b/g, 'tenho quanto'], [/\bnumero de\b/g, 'quantas'], [/\bnos ultimos meses\b|\bultimos meses\b/g, 'mes a mes'],
  [/\bfaz quanto tempo que (?:eu )?nao (?:peco|uso|compro|gasto|vou|pego|ando)\b/g, 'ultima vez'], [/\bultim[oa] (?=(?:ifood|uber|abastecimento|mercado|cinema)\b)/g, 'ultima vez '],
  [/\bsem (?:me |eu )?(?:enrolar|apertar|ferrar|quebrar|ficar (?:no vermelho|liso|lisa|apertado|apertada))\b/g, ' '],
  [new RegExp(`\\b(?:o )?(${ORDEM}) (com|e|ou|contra|x|vs) (?:o )?(${ORDEM}) (${BLOCO})`, 'g'), '$1 $4 $2 $3 $4'],
  [/\b(pra|para) (?:eu )?nao (?:estourar|passar|ficar no vermelho|me enrolar|me apertar|faltar)\b/g, ' '], [/\btri\b/g, 'trimestre'], [/\b(?:tudo|contas) em dia\b|\bficou .*?conta (?:pra|para) tras\b/g, 'contas atrasadas'],
  [/\bquando (?:foi que )?(?:eu )?(?=gastei (?:mais|menos)\b)/g, 'em que mes '], [/\bsubindo ou (?:descendo|caindo)\b/g, 'evolucao'], [/ (?:da|cabe)(?=\s*$)/, ' posso'],
  [/\bme sai\b/g, 'fui'], [/\bquantos reais\b/g, 'quanto'],
  // o que ficou subentendido: "o primeiro semestre com o segundo", "este trimestre com o anterior"
  [new RegExp(`\\bentre (?:o )?(${ORDEM}) e (?:o )?(${ORDEM}) (${BLOCO})`, 'g'), 'entre $1 $3 e $2 $3'],
  [new RegExp(`\\b(${ORDEM}) (${BLOCO})(.*?)\\b(?:o|ao) (${ORDEM})(?! (?:${BLOCO}|quinzena))(?= |$)`, 'g'), '$1 $2$3o $4 $2'],
  [new RegExp(`\\b(mes|semana|ano|${BLOCO})\\b(.*?)\\b(o|a|ao|os|no|na) (passad[oa]|anterior|retrasad[oa]|ultim[oa](?= *$))\\b(?! ano)`, 'g'), (tudo, tipo, meio, o, qual) => (new RegExp(`\\b(mes|semana|ano|${BLOCO})\\b`).test(meio) ? tudo : `${tipo}${meio}${o} ${tipo} ${qual.replace(/^ultim/, 'passad')}`)],
  [/\bdiferenca (?:de |do |da )?(.*?) (?:pro|para o|para|pra)\b/g, 'diferenca $1 com o'],
  [new RegExp(`\\b((?:${MESES})(?: de 20\\d\\d)?|este mes|esse mes|este ano)(.*?) (?:em relacao ao|comparado (?:ao|com o)|com o|contra o) ano passado\\b`, 'g'), (tudo, p, meio) => (/ano/.test(p) ? tudo : `${p}${meio} comparado com o mesmo mes do ano passado`)],
];

const IDEIAS = [
  // expressões primeiro
  ['PROXIMOS', /\b(proximos meses|meses que vem|meses seguintes|futuro( financeiro)?|pela frente|daqui (pra|para) frente)\b/g],
  ['PROXIMOS_DIAS', /\bproximos dias\b/g],
  ['EVOLUCAO', /\b(mes a mes|mes por mes|cada mes|evolucao|evolu\w*|historico)\b/g],
  ['POR_MES', /\b(por mes|ao mes|mensa(l|is|lmente)|todo mes|todos os meses)\b/g],
  ['POR_DIA', /\b(por dia|ao dia|cada dia|diari[oa]s?|diariamente)\b/g],
  ['QUAL_MES', /\b(algum|tem|quais|que) mes(es)?\b(?! (vem|passad|que vem))|\b(em )?(qual|que) (foi |e |eh )?(vai ser )?(o |meu |o meu )?(pior )?mes\b( (que|em que))?|\bmes (em que|que|de|com)(?= .*\b(mais|menos|maior|menor|campeao)\b)|\bmes (?=(mais|menos|campeao) )/g],
  ['QUAL_DIA', /\b(em )?(qual|que) (foi |e |eh )?(o |meu |o meu )?dia\b( (que|em que))?(?= .*\b(mais|menos|maior|menor|campeao)\b)|\bdia (em que|que|de|com)(?= .*\b(mais|menos|maior|menor|campeao)\b)/g],
  ['QUANDO', /\bquando\b|\b(em )?(qual|que) (e |eh )?(o |a )?(dia|data)\b/g],
  ['VEZES', /\b(quantas|quantos|qtas|qtos)(?! (?:por ?cento|%))( foram)?( as| os)? ?(vezes|pedidos|corridas|compras|idas|lancamentos|viagens)?\b(?! (gastos? fix|contas|reais|dinheiro|por ?cento|%))/g],
  ['ULTIMA', /\b(pela |a )?ultima vez\b|\bpor ultimo\b|\bultim[oa] (gasto|compra|pedido|corrida)\b/g],
  ['PORCENTO', /%|\b(por ?cento|porcentagem|percentual|proporcao|que (parte|fatia))\b/g],
  ['PORQUE', /\bpor ?que\b/g],
  ['ATRASADO', /\b(venceu|venceram|atrasad[oa]s?|vencid[oa]s?|atraso)\b/g],
  ['APERTO', /\b((no|do) vermelho|(no|do) azul|(no|do) sufoco|com folga|sem (dinheiro|nada)|dar (ruim|certo|bom|merda)|de boa|na merda|apertad[oa]s?|aperto|ferrad[oa]|ferrar|fudid[oa]|fodid[oa]|lis[oa]|quebrad[oa]|quebra|lascad[oa]|lascar|complica|enrolo|aperta|falir|ferro|zerad[oa]|enrolad[oa]|encrencad[oa]|tranquil[oa]s?|folgad[oa]|sufoco|dificil|dificeis)\b/g],
  ['FALTA_PAGAR', /\b((ainda )?falt\w* (eu )?(pra |para )?pagar|contas? (ainda )?falt\w+|nao paguei|(ainda )?(tenho|preciso|falta|devo|vou ter)( ainda)?( que| de| pra| para)? pagar|contas? (de conta )?(a|pra|para) pagar|em aberto)\b/g],
  ['PODE', /\b(da|daria|vai dar) (pra|para)\b|\b(tenho condic(ao|oes) de|me dar ao luxo de|tenho como|encarar|se (?=gastar|comprar)|rola|conseguiria|assumir)\b|\b(posso|poderia|consigo|consegue|aguento|cabe|cabem)\b|\bse eu\b(?=.*\b(gastar|comprar)\b)|\bate quanto\b/g],
  ['PROXIMO_RECEBER', /\bproxim[oa] (recebimento|pagamento|entrada)\b/g],
  ['DIVIDA', /\b(parcel(a|as|ado|ados|ada|adas|amentos?)|dividas?|devendo|devo|prestac\w+)\b/g],
  ['FIXO', /\bfix[oa]s?\b/g],
  ['MEDIA', /\b(media|medio|costumo|normalmente|geralmente)\b/g],
  ['COMPARAR', /\b(compar\w*|vs|versus|contra|diferenca|em relacao (ao|a)|relacao|perto de|lado a lado|(melhor|pior)(?= .*\b(que|do que|ou)\b))\b/g],
  ['AUMENTOU', /\b(aument\w+|subindo|subi(u|ram)|cresce(u|ram)|a mais)\b/g],
  ['DIMINUIU', /\b(diminui\w*|cairam|reduzi\w*|a menos)\b/g],
  ['MAIS', /\b(mais|pior|maior(es)?|caro|cara(?= (?:do )?que)|recorde|campeao|pesou|pesa)\b/g],
  ['MELHOR', /\b(melhor|menos ruim)\b/g],
  ['MENOS', /\b(menos|menor(es)?|economic[oa]|barat[oa])\b/g],
  ['RESUMO', /\b(resum\w+|balanco|panorama|raio ?x|situacao|financas|vida financeira|geral)\b/g],
  ['SALDO', /\bsaldos?\b/g],
  ['META', /\b(metas?|objetivos?)\b/g],
  ['GUARDADO', /\b(guardad[oa]s?|guardei|cofrinhos?|poupei|economizei|juntei|juntad[oa]s?|economias?)\b/g],
  ['GUARDAR', /\b(guardar|juntar|poupar|economizar)\b/g],
  ['SALARIO', /\b(salario|holerite)\b/g], ['VALE', /\b(vale|adiantamento)\b/g], ['FERIAS', /\bferias\b/g], ['DECIMO', /\b(decimo( terceiro)?|13o?)\b/g],
  ['PAGAMENTO', /\bpagamento\b/g],
  ['SOBRAR', /\b(sobr(a|ar|ou|am|aram|ando|ara|aria)|livre|disponivel)\b/g],
  ['FALTAR', /\bfalt(a|ar|ou|am|aram|ando|ara|aria)\b/g],
  ['VENCER', /\b(venc(e|em|er|imentos?|endo))\b/g],
  ['CONTAS', /\bcontas\b|\bconta(?= (vence|atrasad|vencid|pra |para |a pagar))|(?<=\b(que|alguma|qual|tem) )conta\b/g],
  ['LIMITE', /\b(limite|maximo)\b/g],
  ['PAGAR', /\b(pagar|quitar)\b/g],
  ['GASTAR', /\b(gastar|comprar|parcelar|pagar)\b/g],
  ['GASTEI', /\b(passei|consumi|queimei|gast(ei|o|os|ando|ou|amos|aram|ado|ados)|despesas?|paguei|pago|saiu|sairam|saidas?|comprei|compras?|custou|custaram|custa|custam|custos?)\b/g],
  ['RECEBER', /\b(receb(i|er|o|ido|idos|imentos?|eu|emos)|ganh(ei|o|ar|ou|amos|os)|entr(ou|a|ar|ada|adas|aram|am)|cai|cair|caiu|receitas?|renda|faturamento)\b/g],
  ['FECHAR', /\b(fecho|termino|acabo|perto|bater|consigo|fecha|fechar|fechou|termina|terminar|terminou|acaba|acabar|chegar|chego|conseguir)\b/g],
  ['ONDE', /\b(onde|no que|em que|com que|com o que|o que|quais|qual|cade)\b/g],
  ['COMO', /\bcomo\b/g],
  ['FUTURO', /\b(vai|vou|vao|ficar?|ficam|fico|ficaria|sera|ser|estar|estarei|passar|sair|previsao|projecao|esperar)\b/g],
  ['FOI', /\b(tive|sumiu|sumindo|andam|anda|ficou|ficaram|levou|levaram|foi|foram|fui|deu|dao|deram|dei|deixei|usei|usar|pedi|pedir|pedindo|peguei|andei|andar|andando|coloquei|fiz|sai|indo|estou|esta|estao|tao|estava)\b/g],
  ['TER', /\b(tenho|ter|tem|ha|possuo)\b/g],
  ['QUANTO', /\b(quanto|quantos|quanta|total|valor|soma|somando|reais|tanto)\b/g],
  ['OU', /\bou\b/g],
  ['CONTA', /\b(conta|bancos?|contas|carteira)\b/g],
];
/** Ajudam a frase e não mudam a conta. */
const NEUTRAS = new Set(`a o as os um uma uns umas e eh eu me mim meu meus minha minhas voce de do da dos das em no na nos nas pra para pro por pelo pela com que se ate la ai ne hein entao agora ja so bem muito mesmo realmente ainda atual tudo todo todos toda todas
 tipo mano cara velho irmao meu deus porra caralho merda nossa eita por favor oi ola bom ta ok  sao via deve devem fazendo compra representa representou categoria categorias problema problemas parte significa logo consegue consegues dizer falar lembra lembre vem vindo tendo bota coloca novo quero beleza sabe me diz diga dizer fala fale falar mostra mostre mostrar manda passa faz faca da ve ver veja saber sabe quero queria gostaria preciso pode poderia consegue
 algo alguma algum alguns algumas coisa coisas  fez fazer negocio reserva compra nada dinheiro real aqui cada um ao aos lista listar calcula calcule conte entre bolso app mim isso periodo epoca inteiro nele nela neste nesse deste desse este esse esta essa nesta nessa desta dessa mais_ou_menos realidade verdade dentro`.split(/\s+/));

const APELIDOS = [
  ['mercado', /\b(super)?mercados?\b(?! pago)|\bsupermercado\b|\bcompras do mes\b/],
  ['ifood', /\b(ifood|i-food|delivery|deliveries|rappi)\b|\bpedi\w* comida\b|\bcomida pedida\b/],
  ['uber', /\bubers?\b|\b99\b(?! ?(reais|%|por))|\b(carro|corridas?) (de|por) aplicativo\b/],
  ['comida', /\b(comida|comidas|comendo|comer)\b/], ['assinaturas', /\bassinaturas?\b/],
  ['remedio', /\bremedios?\b/],
  ['gasolina', /\b(gasolina|combustivel|etanol|diesel|abastec\w+|postos?(?! de)|encher o tanque|tanque)\b/],
];

/** A palavra (sem acento) é da língua do app, e não um nome da pessoa: usada por mascarar.js. */
export const palavraDoApp = (w) => NEUTRAS.has(w) || new RegExp(`^(${MESES}|${BLOCO}|${ORDEM})$`).test(w)
  || [...IDEIAS, ...APELIDOS].some(([, re]) => new RegExp(re.source).exec(w)?.[0] === w);

const temGasto = (w, dados) => dados.lancamentos.some((l) => l.natureza !== 'Receita' && semAcento(l.descricao).split(/\s+/).includes(w));
/** Os assuntos da frase (até o app saber filtrar por eles) e o texto sem eles. */
function assuntosDe(t, dados) {
  const achados = [];
  const tirar = (re, diz) => { const x = t.match(re); if (!x) return; achados.push({ diz, onde: x.index }); t = t.replace(new RegExp(re.source, 'g'), (y) => '~'.repeat(y.length)); };
  for (const [nome, re] of APELIDOS) tirar(re, `com ${nome}`);
  tirar(/\bpix\b/, 'no pix'); tirar(/\b(cartao de )?credito\b/, 'no credito'); tirar(/\b(cartao de )?debito\b/, 'no debito');
  const cats = listaDeCategorias(dados);
  for (const n of cats.flatMap((c) => [...(c.subcategorias || []).flatMap(nomesDaSubcategoria), c.nome]).map(semAcento)) {
    if (n.length > 3 && !/^(outros|salario|ferias|vale|bonus|investimentos?|reserva|metas?|transferencia|divida|dividas|parcelas)$/.test(n)) tirar(new RegExp(`\\b${n.replace(/[^a-z0-9 ]/g, '.')}\\b`), `com ${n}`);
  }
  for (const [id, b] of Object.entries(BANCOS)) if (!b.icone && dados.contas.some((c) => c.banco === id)) tirar(new RegExp(`\\b${semAcento(b.nome)}\\b`), `no ${semAcento(b.nome)}`);
  // uma palavra que está nos lançamentos da pessoa: "quanto foi de cinema"
  const x = t.match(/\b(?:com|de|do|da|no|na|em) ([a-z][a-z0-9]{3,})\b/g) || [];
  for (const trecho of x) {
    const w = trecho.split(' ')[1];
    if (NEUTRAS.has(w) || IDEIAS.some(([, re]) => new RegExp(re.source).test(` ${w} `)) || /^p\d$/.test(w)) continue;
    if (temGasto(w, dados)) tirar(new RegExp(`\\b${w}\\b`), `com ${w}`);
  }
  return { assuntos: achados.sort((a, b) => a.onde - b.onde).map((a) => a.diz), t: t.replace(/~+/g, ' ') };
}

const naFrente = (p) => (/^(ultim|este|esse|esta|essa|mesm|hoje|ontem|anteontem|mes|semana|ano|proxim)/.test(p) ? p : `em ${p}`);
const EM_MES = new RegExp(`^(${MESES})|mes`);

/** As peças da frase, ou null quando uma palavra não tem lugar em nenhuma delas. */
export function desmontar(frase, dados) {
  let t = ` ${(traduzir(frase) || semAcento(frase)).replace(/[?!;:"“”']+/g, ' ').replace(/[.,](?=\s|$)/g, ' ').replace(/\s+/g, ' ').trim()} `;
  if (t.length > 170) return null;
  for (const [re, para] of ARRUMA) t = t.replace(re, para);
  const texto = t;
  const periodos = [];
  RE_PERIODOS.lastIndex = 0;
  t = t.replace(RE_PERIODOS, (dito) => { periodos.push(dito.replace(/^(neste|nesse|esse)\b/, 'este').replace(/^(nesta|nessa|essa)\b/, 'esta').replace(/^mes atual$/, 'este mes')); return ` P${periodos.length} `; });
  t = t.replace(/(P\d) +x +(?=P\d|o? ?P\d)/g, '$1 contra ');
  let valor = '';
  t = t.replace(/(?:r\$ ?)?\b(\d[\d.,]*)( ?mil\b)?(?: reais\b| conto)?(?: (?:parcelad[oa] )?(?:em|de) (\d{1,2}) ?(?:x\b|vezes|parcelas))?/g, (tudo, n, mil, vezes) => {
    if (valor || /^13$/.test(n) || /^\d+ ?o\b/.test(tudo)) return tudo;
    valor = `${n}${mil ? ' mil' : ''}${vezes ? ` em ${vezes} vezes` : ''}`;
    return ' ';
  });
  // "um tênis", "uma tv": só faz sentido com preço (quem confere é a regra)
  let coisa = '';
  if (valor) t = t.replace(/\b(?:um|uma|num|numa) ([a-z]{2,})\b/, (tudo, w) => (NEUTRAS.has(w) || /^(gasto|compra|conta)$/.test(w) ? tudo : (coisa = w, ' ')));
  const r = assuntosDe(t, dados);
  const ideias = new Set();
  t = r.t;
  // o nome da meta: "quanto falta pra viagem"
  for (const m of dados.metas || []) for (const w of semAcento(m.nome).split(/\s+/)) if (w.length > 3 && !NEUTRAS.has(w) && new RegExp(`\\b${w}\\b`).test(t)) { t = t.replace(new RegExp(`\\b${w}\\b`, 'g'), ' '); ideias.add('META'); }
  for (const [nome, re] of IDEIAS) t = t.replace(re, () => { ideias.add(nome); return ' '; });
  // "no mês", "meu mês": o de agora
  if (!periodos.length && /\bmes\b/.test(t)) periodos.push('este mes');
  if (!periodos.length && /\bsemana\b/.test(t)) periodos.push('esta semana');
  if (!periodos.length && /\bano\b/.test(t)) periodos.push('este ano');
  t = t.replace(/\b(mes|semana|ano|meses|dia|fim|final)\b/g, ' ').replace(/\bP\d\b/g, ' ');
  // sobrou o nome de um gasto da pessoa: "cinema em abril"
  t = t.replace(/\b[a-z]{4,}\b/g, (w) => { if (NEUTRAS.has(w) || !temGasto(w, dados)) return w; r.assuntos.push(`com ${w}`); return ' '; });
  const sobra = t.replace(/[^a-z0-9 -]/g, ' ').split(/\s+/).filter((w) => w && w !== '-' && !NEUTRAS.has(w));
  return { texto, periodos, assuntos: r.assuntos, valor, coisa, ideias, sobra };
}

const A = (s) => s.split(' ');
const NADA = A('QUANTO FOI ONDE TER'); // acompanham quase tudo
/** [ideias que precisa (uma de cada grupo a|b), ideias que aceita, a pergunta do app]. */
const CONTAS = [
  [['PODE', 'GASTAR|FECHAR|QUANTO|LIMITE|SOBRAR', 'POR_DIA'], A('PAGAR FECHAR SOBRAR LIMITE'), (x) => soAgora(x) && 'quanto posso gastar por dia'],
  [['LIMITE', 'POR_DIA'], A('GASTEI GASTAR PODE'), (x) => soAgora(x) && 'quanto posso gastar por dia'],
  [['LIMITE', 'GASTEI|GASTAR'], A('PODE'), (x) => soAgora(x) && 'quanto posso gastar'],
  [['PODE|TER', 'GASTAR', 'QUANTO'], A('SOBRAR LIMITE MAIS PODE'), (x) => soAgora(x) && 'quanto posso gastar'],
  [['SOBRAR', 'GASTAR'], A('CONTA'), (x) => soAgora(x) && 'quanto posso gastar'],
  [['PODE', 'SALARIO', 'PAGAR'], A('CONTAS CONTA GASTAR'), (x) => umPeriodo(x) && `quanto sobra do salario ${x.p}`],
  [['SOBRAR', 'SALARIO|PAGAMENTO'], A('CONTAS CONTA FUTURO PAGAR'), (x) => umPeriodo(x) && `quanto sobra do salario ${x.p}`],
  [['SOBRAR|FALTAR', 'VALE'], A('CONTAS CONTA FUTURO PAGAR'), (x) => umPeriodo(x) && `quanto sobra do vale ${x.p}`],
  [['SOBRAR|FALTAR', 'FERIAS'], A('CONTAS CONTA FUTURO PAGAR'), (x) => umPeriodo(x) && `quanto sobra das ferias ${x.p}`],
  [['SOBRAR|FALTAR', 'DECIMO'], A('CONTAS CONTA FUTURO PAGAR'), (x) => umPeriodo(x) && `quanto sobra do decimo terceiro ${x.p}`],
  [['QUANDO', 'SALARIO|PAGAMENTO'], A('RECEBER FUTURO GASTEI'), (x) => umPeriodo(x) && !passado(x) && `quando cai o salario ${x.p}`],
  [['QUANDO', 'VALE'], A('RECEBER FUTURO GASTEI'), (x) => umPeriodo(x) && `quando cai o vale ${x.p}`],
  [['QUANDO', 'FERIAS'], A('RECEBER FUTURO GASTEI'), (x) => umPeriodo(x) && `quando caem as ferias ${x.p}`],
  [['QUANDO', 'DECIMO'], A('RECEBER FUTURO GASTEI'), (x) => umPeriodo(x) && `quando cai o decimo terceiro ${x.p}`],
  [['QUANDO', 'RECEBER'], A('FUTURO CONTA FALTAR'), (x) => semNada(x) && 'quando vou receber'],
  [['PROXIMO_RECEBER'], A('QUANDO FUTURO RECEBER'), (x) => semNada(x) && 'quando vou receber'],
  [['FALTAR', 'RECEBER'], A('FUTURO'), (x) => semNada(x) && 'quando vou receber'],
  [['ATRASADO'], A('FALTA_PAGAR CONTAS CONTA GASTEI PAGAR DIVIDA'), (x) => semNada(x) && 'contas atrasadas'],
  [['FALTAR', 'CONTA|CONTAS'], [], (x) => umPeriodo(x) && !antes(x) && `o que vence ${x.p || 'este mes'}`],
  [['FALTA_PAGAR'], A('PAGAR CONTAS CONTA FALTAR DIVIDA VENCER GASTEI'), (x) => umPeriodo(x) && !antes(x) && !x.ideias.has('DIVIDA') && `o que vence ${x.p || 'este mes'}`],
  [['PAGAR', 'CONTAS|CONTA|TER|ONDE'], A('RECEBER VENCER FUTURO CONTAS CONTA'), (x) => x.periodos.length === 1 && !passado(x) && !x.assuntos.length && `o que vence ${x.p}`],
  [['VENCER', 'PROXIMOS_DIAS'], [], (x) => semNada(x) && 'o que vence esta semana'],
  [['VENCER'], A('CONTAS CONTA PAGAR FUTURO QUANDO'), (x) => umPeriodo(x) && !passado(x) && `o que vence ${x.p || 'este mes'}`],
  [['CONTAS', 'GASTEI'], A('CONTA'), (x) => /^(hoje|amanha|esta semana)$/.test(x.periodos[0]) && x.periodos.length === 1 && !x.verboPassado && !x.assuntos.length && `o que vence ${x.p}`],
  [['CONTAS'], A('CONTA'), (x) => x.periodos.length === 1 && !passado(x) && !x.assuntos.length && !x.ideias.has('FOI') && `o que vence ${x.p}`],
  [['DIVIDA'], A('FALTA_PAGAR FALTAR GASTEI PAGAR CONTAS CONTA'), (x) => soAgora(x) && 'quanto devo em parcelas'],
  [['FIXO'], A('GASTEI CONTAS CONTA POR_MES PAGAR'), (x) => soAgora(x) && 'despesas fixas'],
  [['GUARDAR', 'PODE|SOBRAR'], A('POR_MES SOBRAR PODE'), (x) => soAgora(x) && 'quanto consigo juntar por mes'],
  [['GUARDADO'], A('SALDO CONTA'), (x) => semNada(x) && 'quanto tenho guardado'],
  [['META'], A('FALTAR COMO PODE FECHAR FUTURO GUARDAR'), (x) => semNada(x) && 'como esta minha meta'],
  [['PORCENTO'], A('SALARIO RECEBER GASTEI'), (x) => (x.assuntos.length === 1 || (umAssunto(x) && x.ideias.size > 1 && x.ideias.has('GASTEI'))) && umPeriodo(x, 1) && `quanto por cento da renda foi ${x.a} ${x.p || 'este mes'}`],
  [['VEZES'], A('GASTEI'), (x) => x.assuntos.length === 1 && umPeriodo(x, 1) && `quantas vezes gastei ${x.a} ${x.p || 'este mes'}`],
  [['ULTIMA'], A('QUANDO GASTEI'), (x) => x.assuntos.length === 1 && !x.periodos.length && `quando foi a ultima vez que gastei ${x.a}`],
  [['QUANDO', 'GASTEI|FOI', 'ULTIMA'], [], (x) => x.assuntos.length === 1 && !x.periodos.length && `quando foi a ultima vez que gastei ${x.a}`],
  [['QUAL_DIA', 'MAIS', 'GASTEI'], [], (x) => umAssunto(x) && umPeriodo(x, 1) && `qual dia gastei mais ${x.a} ${x.p || 'este mes'}`],
  [['QUAL_MES', 'MAIS'], A('GASTEI'), (x) => umAssunto(x) && soAno(x) && (x.ideias.has('GASTEI') || x.assuntos.length) && `qual mes gastei mais ${x.a} ${x.p}`],
  [['QUAL_MES', 'GASTEI', 'GUARDADO'], A('MAIS'), (x) => semNada(x) && 'qual mes gastei menos'],
  [['QUAL_MES', 'MENOS'], A('GASTEI'), (x) => umAssunto(x) && soAno(x) && `qual mes gastei menos ${x.a} ${x.p}`],
  [['QUAL_MES', 'RECEBER', 'MAIS'], [], (x) => !x.assuntos.length && soAno(x) && `qual mes ganhei mais ${x.p}`],
  [['QUAL_MES', 'FUTURO'], A('MAIS FECHAR'), (x) => semNada(x) && 'como ficam os proximos meses'],
  [['QUAL_MES', 'APERTO'], A('PROXIMOS MAIS FUTURO FECHAR'), (x) => semNada(x) && 'como ficam os proximos meses'],
  [['PROXIMOS'], A('COMO FUTURO APERTO SOBRAR FALTAR FECHAR'), (x) => semNada(x) && 'como ficam os proximos meses'],
  [['QUANDO', 'APERTO'], A('FUTURO FECHAR'), (x) => semNada(x) && 'como ficam os proximos meses'],
  [['EVOLUCAO', 'GASTEI'], A('COMO'), (x) => umAssunto(x) && soAno(x) && `gastos mes a mes ${x.a} ${x.p}`],
  [['EVOLUCAO'], [], (x) => x.assuntos.length === 1 && soAno(x) && `gastos mes a mes ${x.a} ${x.p}`],
  [['EVOLUCAO', 'RECEBER'], A('COMO'), (x) => !x.assuntos.length && soAno(x) && `quanto ganhei mes a mes ${x.p}`],
  [['MEDIA', 'POR_DIA'], A('GASTEI'), (x) => umAssunto(x) && umPeriodo(x, 1) && `quanto gastei por dia em media ${x.a} ${x.p || 'este mes'}`],
  [['GASTEI', 'POR_DIA'], A('MEDIA'), (x) => umAssunto(x) && x.periodos.length === 1 && `quanto gastei por dia em media ${x.a} ${x.p}`],
  [['MEDIA'], A('GASTEI POR_MES GASTAR'), (x) => umAssunto(x) && !x.periodos.length && (x.assuntos.length || x.ideias.size > 1) && `media de gastos ${x.a} por mes`],
  [['GASTEI|GASTAR', 'POR_MES'], A('MEDIA'), (x) => umAssunto(x) && !x.periodos.length && `media de gastos ${x.a} por mes`],
  // comparar
  [['COMPARAR|MAIS|MENOS|OU'], A('MAIS MENOS OU COMPARAR GASTEI AUMENTOU DIMINUIU'), (x) => x.assuntos.length === 2 && umPeriodo(x, 1) && `gastei mais ${x.assuntos[0]} ou ${x.assuntos[1]} ${x.p || 'este mes'}`],
  [['COMPARAR|MAIS|MENOS|OU|AUMENTOU|DIMINUIU'], A('MAIS MENOS OU COMPARAR GASTEI AUMENTOU DIMINUIU COMO'), (x) => comparacao(x)],
  [['PORQUE', 'GASTEI|AUMENTOU'], A('QUANTO MAIS AUMENTOU'), (x) => soAgora(x) && 'o que aumentou em relacao ao mes passado'],
  [['AUMENTOU', 'ONDE'], A('GASTEI'), (x) => soAgora(x) && 'o que aumentou em relacao ao mes passado'],
  [['GASTEI', 'RECEBER', 'MAIS|MENOS'], [], (x) => umPeriodo(x, 1) && !x.assuntos.length && `resumo ${x.p || 'este mes'}`],
  [['MAIS', 'GASTEI|ONDE|FOI'], A('CONTA'), (x) => umPeriodo(x, 1) && !x.assuntos.length && `onde gastei mais ${x.p || 'este mes'}`],
  [['ONDE', 'FOI|FUTURO|GASTEI'], [], (x) => x.dinheiroOnde && umPeriodo(x, 1) && !x.assuntos.length && `onde gastei mais ${x.p || 'este mes'}`],
  // o que entrou, o que saiu, quanto tem
  [['RECEBER', 'QUANTO|FOI|ONDE'], A('CONTA'), (x) => !x.assuntos.length && umPeriodo(x, 1) && !frente(x) && passouOuFoi(x) && `quanto recebi ${x.p || 'este mes'}`],
  [['RECEBER'], [], (x) => !x.assuntos.length && x.periodos.length === 1 && passado(x) && `quanto recebi ${x.p}`],
  [['RESUMO'], A('COMO FUTURO GASTEI'), (x) => umPeriodo(x, 1) && !x.assuntos.length && !frente(x) && `resumo ${x.p || 'do mes'}`],
  [['COMO', 'FOI'], [], (x) => !x.verboPassado && !x.assuntos.length && x.periodos.length === 1 && new RegExp(`^(${MESES})$`).test(x.periodos[0]) && `como fica ${x.periodos[0]}`],
  [['COMO', 'FOI'], [], (x) => !x.assuntos.length && umPeriodo(x, 1) && !frente(x) && `resumo ${x.p || 'do mes'}`],
  [['SALDO'], A('CONTA'), (x) => soAgora(x, 1) && `saldo ${x.a.replace('no ', 'do ')}`],
  [['CONTA', 'QUANTO'], [], (x) => soAgora(x, 1) && (!x.a || /^no /.test(x.a)) && `saldo ${x.a.replace('no ', 'do ')}`],
  [['TER', 'QUANTO'], [], (x) => soAgora(x, 1) && (!x.a || (/^no /.test(x.a) && !/pix|credito|debito/.test(x.a))) && `saldo ${x.a.replace('no ', 'do ')}`],
  // como fica
  [['APERTO|SOBRAR|FALTAR|FECHAR|FUTURO'], A('APERTO SOBRAR FALTAR FECHAR FUTURO COMO PODE PAGAR GASTAR CONTAS CONTA QUANTO RESUMO'), (x) => !x.assuntos.length && x.periodos.length === 1 && EM_MES.test(x.periodos[0]) && !/passad|anterior|retrasad/.test(x.periodos[0]) && !x.ideias.has('GASTAR') && `como fica ${x.periodos[0]}`],
  // por último, o gasto simples
  [['GASTEI'], A('CONTA'), (x) => umAssunto(x) && umPeriodo(x, 1) && (x.periodos.length || x.assuntos.length || x.ideias.has('QUANTO')) && `quanto gastei ${x.a} ${x.p || 'este mes'}`],
  [['QUANTO|FOI'], [], (x) => x.assuntos.length === 1 && umPeriodo(x, 1) && !x.ideias.has('TER') && `quanto gastei ${x.a} ${x.p || 'este mes'}`],
];
const AGORA = /^(este mes|hoje|esta semana)$/;
const semNada = (x) => !x.periodos.length && !x.assuntos.length;
const umAssunto = (x) => x.assuntos.length <= 1;
const umPeriodo = (x, comAssunto = 0) => x.periodos.length <= 1 && (comAssunto || !x.assuntos.length);
const soAgora = (x, comAssunto = 0) => umPeriodo(x, comAssunto) && umAssunto(x) && (!x.periodos.length || AGORA.test(x.periodos[0]));
const soAno = (x) => !x.periodos.length || (x.periodos.length === 1 && /ano|^20/.test(x.periodos[0]) && !new RegExp(MESES).test(x.periodos[0]));
const passado = (x) => /passad|anterior|retrasad|ontem|ultim/.test(x.periodos[0] || '') || x.verboPassado;
const antes = (x) => /passad|anterior|retrasad|ontem|ultim/.test(x.periodos[0] || '');
const frente = (x) => /que vem|proxim|seguinte/.test(x.periodos[0] || '');
const passouOuFoi = (x) => x.verboPassado || x.periodos.length > 0;

function comparacao(x) {
  if (!umAssunto(x)) return '';
  const { ideias } = x;
  let [a, b] = x.periodos;
  if (ideias.has('ONDE') && !b && (ideias.has('AUMENTOU') || (ideias.has('MAIS') && !ideias.has('OU') && !b))) return !x.assuntos.length && x.periodos.length && /^mes passado$/.test(x.periodos.at(-1)) ? 'o que aumentou em relacao ao mes passado' : '';
  if (x.periodos.length > 2 || !a) return '';
  if (!b) {
    // um só: só compara com o de agora se a frase disser que ele é a base ("que mês passado")
    if (!/^(mes|semana|ano) (passad|anterior)|^(bi|tri|quadri|se)mestre (passad|anterior)|^mesm/.test(a) || !x.temBase) return '';
    [a, b] = [/^mesm/.test(a) || /^mes/.test(a) ? 'este mes' : /^semana/.test(a) ? 'esta semana' : /^ano/.test(a) ? 'este ano' : `este ${a.split(' ')[0]}`, a];
  }
  const gasto = ideias.has('GASTEI') || x.assuntos.length || ideias.has('OU') || !ideias.has('COMPARAR');
  return gasto ? `gastei mais ${x.a} em ${a} ou em ${b}` : `compare ${a} com ${b}`;
}

/** A pergunta do app que este pedido quer dizer, ou ''. */
export function lerPedido(frase, dados) {
  const x = desmontar(frase, dados);
  if (!x || x.sobra.length) return '';
  const t = x.texto;
  x.a = x.assuntos[0] || '';
  x.p = x.periodos.length ? naFrente(x.periodos[0]) : '';
  x.verboPassado = /\b(ficou|ficaram|consumi|gastei|paguei|recebi|ganhei|entrou|entraram|caiu|foi|foram|fui|deu|saiu|guardei|usei|sobrou)\b/.test(t);
  x.dinheiroOnde = /\bonde\b.*\bdinheiro\b|\bcade\b/.test(t);
  x.temBase = /\b(que|ao|a|com|contra|versus|vs)( (?:o|a|no|na|em|gastei|foi))* (mes|semana|ano|bimestre|trimestre|quadrimestre|semestre|mesm[oa])\b/.test(t) || /passad[oa] pra ca/.test(t);
  if (x.valor) {
    if (!x.ideias.has('PODE') && !x.ideias.has('APERTO')) return '';
    const aceita = new Set(A('PODE GASTAR GASTEI PAGAR APERTO FUTURO DIVIDA QUANTO CONTA FOI MAIS'));
    return soAgora(x) && [...x.ideias].every((i) => aceita.has(i)) ? `posso comprar ${x.valor}` : '';
  }
  if (x.periodos.length === 2 && !x.assuntos.length && /^(COMO|FOI|,)*$/.test([...x.ideias].join())) return `compare ${x.periodos[0]} com ${x.periodos[1]}`;
  if (!x.ideias.size) return x.assuntos.length === 1 && x.periodos.length === 1 && !frente(x) ? `quanto gastei ${x.a} ${x.p}` : '';
  for (const [precisa, aceita, pergunta] of CONTAS) {
    const grupos = precisa.map((g) => g.split('|'));
    if (!grupos.every((g) => g.some((i) => x.ideias.has(i)))) continue;
    const pode = new Set([...grupos.flat(), ...aceita, ...NADA]);
    if (![...x.ideias].every((i) => pode.has(i))) continue;
    const q = pergunta(x);
    if (q) return q.replace(/\s+/g, ' ').trim();
  }
  return '';
}

/** Palavras que mudam a conta pedida para uma que o app não faz: a resposta pronta sairia errada. */
const MUDA_TUDO = /\b(menos (?:o|a|os|as) (?!que)|sem contar|sem (?:o|a|os|as|incluir|considerar) |tirando|exceto|fora (?:o|a|os|as) |descontando|excluindo|alem d[eoa]|acima de|abaixo de|maior(?:es)? (?:do )?que \d|menor(?:es)? (?:do )?que \d|(?:mais|menos) (?:de|que) \d|se (?:eu )?(?:parar|parasse|cortar|cortasse|reduzir|diminuir|quitar|vender|trocar|mudar|perder)|se (?:o |a |meu |minha )|(?:esposa|marido|mulher|namorad[oa]|filh[oa]s?|mae|pai|irma|brasileiros?|vizinh[oa]|joao|maria)\b|de segunda a|juntos\b|somad[oa]s?)/;
/** A frase traz algo que o app deixaria de fora ao responder? Então é da IA. */
export function passaDoApp(frase, dados, assunto = '') {
  const t = semAcento(frase).replace(/[?!.]+$/g, '').trim();
  if (MUDA_TUDO.test(t)) return true;
  const x = desmontar(frase, dados);
  if (!x) return false;
  // "mercado no Nubank", "mercado e gasolina": o app filtra uma coisa de cada vez
  if (x.sobra.length || x.assuntos.length > 1) return true;
  if (x.periodos.length > 1 && !/^(comparar|duas|lado)$/.test(assunto) && !/\b(entre|ate)\b/.test(t)) return true;
  if (!assunto && ['QUANDO', 'PORQUE', 'ULTIMA', 'VEZES', 'PORCENTO', 'COMPARAR', 'OU', 'QUAL_MES', 'QUAL_DIA', 'EVOLUCAO'].some((i) => x.ideias.has(i))) return true;
  // um valor que a resposta não usou, ou um gasto que ainda não aconteceu
  if (x.valor && !/^(comprar|juntar)$/.test(assunto)) return true;
  if (assunto === 'comprar' && x.periodos.some((p) => !AGORA.test(p))) return true;
  return x.assuntos.length > 0 && x.ideias.has('GASTAR');
}
