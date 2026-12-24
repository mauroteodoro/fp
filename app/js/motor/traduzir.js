// O jeito de falar das pessoas dito com as palavras que o app já entende: gírias,
// abreviações e sinônimos ("qto torrei de grana hj" → "quanto gastei de dinheiro
// hoje"). Só troca o que tem um sentido só quando se fala de dinheiro, e mantém o
// tempo do verbo: "torrei" vira "gastei", "torrar" vira "gastar". Puro.
import { semAcento } from './assistente.js';

const FINAIS = 'ar|o|a|as|am|ei|ou|amos|aram|ando|aria|ava|asse|ado';
/** Verbos regulares: o começo muda, o final fica. */
const VERBOS = [
  ['gast', 'torr|esbanj|desembols|deton|dilapid|desperdic'],
  ['guard', 'poup|economiz|reserv|entesour'],
  ['sobr', 'rest'],
];
const PALAVRAS = [
  // abreviações
  [/\b(qto|qnto|qnt|qt|quantu|qtos)\b/g, 'quanto'], [/\b(vc|ce|tu)\b/g, 'voce'], [/\bhj\b/g, 'hoje'], [/\b(amnh|amanh)\b/g, 'amanha'], [/\bontm\b/g, 'ontem'],
  [/\b(pq|pqe|porq)\b/g, 'por que'], [/\bq\b/g, 'que'], [/\b(tb|tbm|tmb)\b/g, 'tambem'], [/\b(mto|mt|mtu)\b/g, 'muito'], [/\b(td|tdo)\b/g, 'tudo'], [/\bn\b(?! ?\d)/g, 'nao'],
  [/\b(ta|tah)\b/g, 'esta'], [/\b(to|tou|tow)\b/g, 'estou'], [/\btava\b/g, 'estava'], [/\btamo\b/g, 'estamos'], [/\b(oq|oque)\b/g, 'o que'], [/\bqdo\b/g, 'quando'], [/\b(qual|quais) (e|eh) o valor (de|do|da)\b/g, 'quanto e $3'],
  [/\b(msm|mermo)\b/g, 'mesmo'], [/\bsal\b(?= de| do|$)/g, 'salario'], [/\bcc\b/g, 'cartao de credito'], [/\bmes seguinte\b/g, 'mes que vem'], [/\bmes q vem\b/g, 'mes que vem'], [/\b(nesse|neste|esse|este) mes (agora|aqui|atual)\b/g, 'este mes'],
  // dinheiro
  [/\b(grana|bufunfa|dindin|din|tutu|cash|money|capim|faz-me-rir|cascalho|verba)\b/g, 'dinheiro'], [/(\d) ?(contos?|pilas?|paus?|mangos?|pratas?|temers?|dilmas?)\b/g, '$1 reais'], [/\bboletos\b/g, 'contas'], [/\bboleto\b/g, 'conta'], [/\bfds\b/g, 'fim de semana'], [/\bcontracheque\b/g, 'holerite'], [/\bdecimo\b(?! terceiro)/g, 'decimo terceiro'], [/\b(trampo|servico) (paga|pagou)\b/g, 'salario paga'],
  // sair e entrar
  [/\b(quitar|acertar as contas|desenrolar)\b/g, 'pagar'], [/\bquitei\b/g, 'paguei'], [/\bquitou\b/g, 'pagou'], [/\bquitad([oa]s?)\b/g, 'pag$1'],
  [/\b(foi|foram|esta indo|vai) embora\b/g, 'saiu'], [/\b(saiu|sai|foi) do (meu )?bolso\b/g, 'saiu'], [/\bmeti (?=\d|em|no|na)/g, 'gastei '], [/\b(larguei|deixei|coloquei|enfiei|pus|botei) (\d[\d.,]*(?: reais)?|dinheiro|quanto|muito)? ?(?=em|no|na|com)/g, 'gastei $2 '],
  [/\bpingou\b/g, 'caiu'], [/\bping(a|ar)\b/g, 'cai'], [/\b(faturei|embolsei|tirei) (?=quanto|\d|em|este|esse|no mes)/g, 'recebi '], [/\bquanto (eu )?(faturei|embolsei|tirei|levantei|arrecadei)\b/g, 'quanto recebi'], [/\bquanto (eu )?(faturo|embolso|tiro)\b/g, 'quanto recebo'],
  // devo, vence, falta
  [/\b(estou|to) (enforcad[oa]|atolad[oa]|enrolad[oa]|pendurad[oa]) (em|de|com) (divida|parcela|prestacao|conta)s?\b/g, 'quanto devo em parcelas'],
  [/\b(prestacao|prestacoes|carne|carnes|crediario)\b/g, 'parcelas'], [/\b(vai|vao) vencer\b/g, 'vence'], [/\bvencendo\b/g, 'vence'], [/\b(em atraso|passou do prazo|passaram do prazo|esqueci de pagar|deixei de pagar)\b/g, 'atrasadas'], [/\bcontas? (em aberto|pendentes?|aberta|abertas)\b/g, 'contas a pagar'], [/\bpendencias?\b/g, 'contas a pagar'],
];
const FRASES = [
  [/^(?:pra|para) onde (?:que )?(?:foi|vai|esta indo|foi parar|vao|saiu)\b.*?\bdinheiro\b/, 'onde gastei mais'],
  [/^(?:cade|onde esta|onde foi parar|que fim levou) (?:o )?(?:meu )?dinheiro$/, 'onde gastei mais'],
  [/^(?:com|em|no) que (?:e que |que )?(?:eu )?(?:mais gastei|gastei mais|estou gastando mais|gasto mais|mais gasto)/, 'onde gastei mais'],
  [/^o que (?:mais )?(?:esta |ta )?(?:pesa(?:ndo)?|pesou|come(?:u|ndo)?|levou)(?: mais)?(?: (?:o )?(?:no )?(?:meu )?(?:dinheiro|bolso|orcamento))?/, 'maiores gastos'],
  [/^(?:me )?(?:da|manda|faz|passa|mostra|traz) (?:um |o )?(?:resum(?:o|ao)|geral|panorama|raio x|balanco)/, 'resumo'],
  [/^(?:quanto|qual) (?:dinheiro )?(?:eu )?(?:tenho|ha|tem)(?: ai)?(?: de dinheiro)?(?: guardad[oa])? (?:na conta|no banco|disponivel|em caixa|na carteira)$/, 'saldo'],
  [/^(?:quanto|ate quanto) (?:eu )?(?:tenho|sobrou|esta livre|esta sobrando|ha) (?:livre|pra gastar|para gastar|de folga)(?: .*)?$/, 'quanto posso gastar'],
];

/** O cumprimento, o "cara" do começo e o "por favor" do fim não fazem parte do pedido. */
const COMECO = /^(?:(?:oi+|ola|opa|eai|e ai|fala ai|mano|cara|velho|irmao|nossa|entao|bom dia|boa tarde|boa noite|por favor|pfv|me (?:diz|diga|fala|fale|conta|mostra|mostre)(?: ai)?(?=,)|(?:eu )?(?:quero|queria|gostaria de) saber(?: se)?|(?:voce )?(?:consegue|pode|poderia|sabe) me (?:dizer|falar|contar|mostrar|informar)(?: se)?)\b[\s,]*)+/;
const FIM = /(?:[\s,]+(?:ai|por favor|pfv|hein|ne|pra mim|para mim|me (?:fala|diz|conta)|agora|cara|mano|obrigad[oa]))+$/;
const semRodeio = (t) => { const x = t.replace(COMECO, '').replace(FIM, '').trim(); return x.length > 3 ? x : t; };

/** A frase com as palavras do app, ou '' se não há nada a trocar. */
export function traduzir(frase) {
  const antes = semAcento(frase).replace(/[?!]+/g, ' ').replace(/\s+/g, ' ').trim();
  let t = semRodeio(antes);
  for (const [re, para] of PALAVRAS) t = t.replace(re, para);
  for (const [para, de] of VERBOS) t = t.replace(new RegExp(`\\b(?:${de})(${FINAIS})\\b`, 'g'), `${para}$1`);
  t = t.replace(/\s+/g, ' ').trim();
  for (const [re, para] of FRASES) t = t.replace(re, para);
  t = t.replace(/\s+/g, ' ').trim();
  return t === antes ? '' : t;
}
