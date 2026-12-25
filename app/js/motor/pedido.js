// Quem fala com o assistente fala como com uma pessoa: "ó, coloca para mim, fazendo o
// favor, um gasto; a descrição é taxa de obra; o valor é de mil reais, tá bom?". Aqui se
// separa o que é conversa do que é o lançamento: os nomes dos campos ("Valor:", "a forma
// de pagamento será no") só dizem onde vai o que vem depois, e a cortesia não vai a lugar
// nenhum. Sem DOM. Os cortes viram " | ", que o resto do motor lê como "outro assunto".

const I = '(?<![\\p{L}\\p{N}])', F = '(?![\\p{L}\\p{N}])';
const re = (s, m = 'giu') => new RegExp(s, m);
const palavra = (s) => re(`${I}(?:${s})${F}`);

const E = '(?:[ée]|foi|ser[áa]|vai ser|seria|fica|era)';
const MIM = '(?:(?:para|pra) (?:mim|n[óo]s|a gente)|a[ií]|l[áa]|aqui|agora|tamb[ée]m|por favor|por gentileza)';
const TIPO = '(?:gastos?|despesas?|lan[çc]amentos?|entradas?|receitas?|compras?|registros?|anota[çc][ãa]o|neg[óo]cio(?= aqui| a[ií]))';
const LANCAR = '(?:lan[çc](?:a|ar|e|asse)|anot(?:a|ar|e|asse)|registr(?:a|ar|e|asse)|adicion(?:a|ar|e|asse)|acrescent(?:a|ar|e|asse)|inclu(?:a|i|ir|[íi]sse)|cadastr(?:a|ar|e|asse)|colo(?:ca|car|que|casse)|bot(?:a|ar|e|asse)|p[õo]e|pôr|ponha|cri(?:a|ar|e|asse)|(?:jog|marc|mand|p[õo]e|met)[ae](?= (?:a[ií]|(?:para|pra) mim))|fa(?:z|zer|[çc]a)(?= (?:(?:um|uma|o|esse|este|a[ií]|(?:para|pra) mim) )+(?:nov[oa] )?(?:lan[çc]amento|gasto|despesa|registro|entrada)))';
const PEDE = '(?:(?:eu |voc[êe] |vc )?(?:pode(?:ria)?|consegue|conseguiria|tem como|d[áa] (?:para|pra)|quero|queria|gostaria|preciso|precisava|vou|vamos|bora)(?: (?:de|que|eu|voc[êe]|vc|me|por favor))*,? )?(?:me )?';

// o que se diz por educação ou para começar e fechar a conversa
const CORTESIA = [
  `${I}(?:(?:me )?fa(?:z|zer|[çc]a|zendo)(?: (?:o|a|um|esse|este))? favor(?: (?:para|pra) mim)?(?=\\s*(?:[,.;:!|]|$|${LANCAR}${F}|(?:um|uma) ${TIPO}))|se (?:puder|der|poss[íi]vel|n[ãa]o for inc[ôo]modo)|por (?:favor|gentileza)|muito obrigad[oa]|obrigad[oa]|valeu)${F}`,
  // no fim de uma frase, como quem confere se foi ouvido
  `(?<=[,.;!?|]\\s*)(?:t[áa](?: bom| certo| ok)?|ok|beleza|pode ser|certo|entendeu|viu|fechou|combinado|(?:[ée] )?s[óo] isso(?: mesmo)?|[ée] isso(?: a[ií])?|(?:eu )?terminei(?: aqui)?|pronto|acabou)(?:\\s*\\?|(?=\\s*(?:[,.;!|]|$)))`,
].map((s) => re(s));
const ABRE = re(`^[\\s,.;:!?|]*(?:(?:oi+|ol[áa]|ó|s?[óo](?=\\s*,)|opa|e a[ií]|bom dia|boa (?:tarde|noite)|tudo (?:bem|bom|certo|j[óo]ia)|olha(?: s[óo])?|escuta|ent[ãa]o|(?:(?:[ée]|faz|fa[çc]a) )?o seguinte|t[áa](?: bom)?(?=\\s*,)|ok|beleza|bom(?=\\s*,)|[ée] que|claude|assistente|vard[ey]?|meu (?:amigo|querido)|cara|mano|seguinte|por exemplo)${F}[\\s,.;:!?|]*)+`, 'iu');

// "coloca para mim o lançamento de um gasto", "quero que você registre uma despesa"
const COMANDO = re(`${I}${PEDE}${LANCAR}${F}(?:[ ,]+${MIM}${F})*(?:,? (?:(?:mais )?(?:um|uma|o|a|esse|essa|este|esta) )?(?:nov[oa] )?${TIPO}(?: nov[oa])?${F}(?:[ ,]+${MIM}${F})*(?: (?:de|com|para) (?:um|uma) (?:nov[oa] )?${TIPO}${F})?(?:[ ,]+${MIM}${F})*)?`);
// "vai ser um gasto de", "o lançamento é de uma compra de", "é uma despesa com"
const E_UM = [
  `${I}(?:(?:isso|esse|este|ele|a[ií]) )?${E},? (?:s[óo] )?(?:um|uma) (?:nov[oa] )?${TIPO}${F}`,
  `${I}(?:o|a|esse|essa|este|esta) (?:nov[oa] )?${TIPO} ${E}(?! (?:feit|realizad|efetuad|comprad|adquirid)[oa])(?: (?:de|com|em))?(?: (?:um|uma) ${TIPO})?${F}`,
].map((s) => re(s));
const SOLTAS = [
  `${I}(?:que )?(?:deu(?: um total de)?|foram|custou|custa|ficou(?: (?:em|por))?|saiu (?:a|por)|totalizando|totalizou)(?=,? (?:r\\$ ?)?\\d)`,
  `${I}(?:que )?(?:eu )?(?:parcelei|dividi|paguei|passei|comprei|fiz)(?=,? (?:(?:em )?\\d+ ?(?:x|vezes|parcelas)|n[oa] |pelo |pela |com o cart|\\||$))`,
  `${I}que (?:eu|n[óo]s|a gente) (?:fiz|fizemos|fez|comprei|comprou|paguei|pagou)(?=\\s*(?:[,.;|]|$))`,
  `${I}que (?:eu |a gente )?(?:tive|teve|tivemos)(?: com)?${F}`,
  `${I}(?:que )?(?:saiu|foi (?:pag|descontad|debitad|tirad)[oa])(?=\\s*(?:[dn][oa] |pel[oa] |com |em |[,.;|]|$))`,
  `${I}(?:e )?tamb[ée]m,? (?=(?:no |todo )?dia ${'\\d'})`,
  `${I}${E}(?=\\s*(?:[,.;:|]|$))`,
  `${I}(?:nome|descri[çc][ãa]o|t[íi]tulo)(?=\\s*(?:[,.;:|]|$))`,
  `${I}(?:referente|relativ[oa]) (?:a|ao|[àa]|aos|[àa]s)${F}`,
  `${I}(?:per[íi]odo|forma(?: de pagamento)?|pagamento|banco|conta|data|valor|categoria|parcelas?)\\s*:`,
].map((s) => re(s));

// ---------- Os nomes dos campos ----------

const LIGA = `(?:\\s*[:=]\\s*|\\s*,\\s*|\\s+(?:${E}|como|de|sendo)${F}[\\s:,]*|\\s+)+`;
const DO_GASTO = `(?: (?:d[aoe]|desse|dessa|deste|desta|para o|para a) (?:descri[çc][ãa]o|conta|gasto|despesa|lan[çc]amento|entrada|receita|compra|item)${F})`;
const CAMPO_NOME = [
  `(?:(?:o|a|na|no|como|com|com a|com o|de) )*(?:descri[çc][ãa]o|nome da descri[çc][ãa]o)${DO_GASTO}*${F}${LIGA}`,
  `(?:(?:o|no|com|com o|de) )*(?:nome|t[íi]tulo)(?:${DO_GASTO}+${F}${LIGA}|\\s*[:=]\\s*| (?:[ée]|vai ser|ser[áa])${F}[\\s:,]*)`,
  `com (?:o )?(?:nome|t[íi]tulo) (?:de )?`,
  `(?:que )?se chama |(?<=(?:${TIPO}|conta) )chamad[oa] (?:de )?`,
];
const NOME = re(`${I}(?:${CAMPO_NOME.join('|')})`, 'iu');
// "Gasto: farmácia", "Lançamento novo: gasolina": só com os dois-pontos
const NOME_COM_PONTOS = re(`${I}${TIPO}(?: nov[oa])?\\s*:\\s*`, 'iu');
// onde acaba o que foi dito de um campo: a pausa, ou o nome do campo seguinte
const OUTRO_CAMPO = `(?:(?:e|a|o|na|no|com|com a|com o|em) )*(?:valor|pre[çc]o|custo|(?:sub)?categoria|forma(?: de pagamento)?|data|vencimento|per[íi]odo|observa[çc](?:[ãa]o|[õo]es)|pagamento ${E}|pagamento:|conta ${E}|conta:|banco:|parcelas?:)${F}`;
const ACABA = re(`\\s*(?:[;|!?]|\\.(?=\\s|$)|,?\\s+(?=${OUTRO_CAMPO}))`, 'iu');
const ABREVIA = /(?<![\p{L}])(?:sr|sra|dr|dra|av|n|r|ap|apto)$/iu;

/**
 * Os rótulos na forma que o motor já lê: "Valor: 150" → "R$ 150"; "a conta é do Itaú" →
 * "conta do Itaú"; "forma de pagamento vai ser Pix" → "Pix". Do pedido inteiro, antes de tudo.
 */
export function lerRotulos(texto) {
  const DOIS = `(?:\\s*[:=]\\s*|\\s*,?\\s+${E}(?: (?:de|no|na|em|n?o|a))*[\\s:]+)`;
  return String(texto || '')
    .replace(re(`${I}(?:(?:e|[ée]|o|no|com) )*valor(?: total)?(?: (?:do gasto|da despesa|da compra|do lan[çc]amento))?(?:\\s*[:=,]\\s*|\\s+(?:${E}|de)${F}|\\s)+(?:de )?(?:r\\$ ?)?(?=\\d)`), '| R$ ')
    .replace(re(`${I}(?:(?:e|a|na|o) )*(?:forma(?: de pagamento)?|pagamento)${DOIS}(?=(?:cart[ãa]o|pix|d[ée]bito|cr[ée]dito|dinheiro|boleto))`), '| ')
    .replace(re(`\\| (?=dinheiro${F})`), '| em ')
    .replace(re(`${I}(?:(?:e|a|na|o|no) )*(conta|banco)${DOIS}(?:(d[oa]|a d[oa]) )?(?=\\p{Lu})`, 'gu'), '| $1 ')
    .replace(re(`${I}(?:(?:e|a|na) )*((?:sub)?categoria)${DOIS}`), '| $1 ')
    .replace(re(`${I}(?:(?:e|a|na) )*data(?: d[oa] (?:gasto|despesa|lan[çc]amento))?${DOIS}`), '| ')
    .replace(re(`${I}(?:(?:e|o|no) )*per[íi]odo${DOIS}`), '| ')
    .replace(re(`${I}parcelas${DOIS}(\\d+)(?!\\d)`), '| em $1 parcelas ');
}

/** Sem a cortesia e sem o "coloca para mim um gasto": o que sobra é do lançamento. */
export function semConversaFiada(texto) {
  let t = String(texto || '');
  for (const r of CORTESIA) t = t.replace(r, ' | ');
  t = t.replace(ABRE, '');
  t = t.replace(COMANDO, ' | ');
  for (const r of [...E_UM, ...SOLTAS]) t = t.replace(r, ' | ');
  return t.replace(/\s+/g, ' ').replace(ABRE, '');
}

/** O nome que a pessoa deu com todas as letras ("a descrição é…", "Descrição:", "com o nome de…"), ou ''. */
export function nomeDito(texto) {
  for (const [r, sempre] of [[NOME, true], [NOME_COM_PONTOS, false]]) {
    const x = String(texto || '').match(r);
    if (!x) continue;
    let resto = texto.slice(x.index + x[0].length), feito = '';
    for (let c; (c = resto.match(ACABA)); ) {
      feito += resto.slice(0, c.index);
      if (c[0].trim() === '.' && ABREVIA.test(feito)) { feito += c[0]; resto = resto.slice(c.index + c[0].length); continue; }
      resto = ''; break;
    }
    feito = semConversaFiada(feito + resto).replace(/^[\s|,.:]+|[\s|,.:]+$/g, '');
    if (feito && (sempre || !/^(?:de )?(?:r\$ ?)?\d/i.test(feito))) return feito;
  }
  return '';
}

const PERGUNTA = re(`^[\\s,.]*(?:(?:e|ent[ãa]o|oi|ol[áa])[ ,]+)?(?:quanto|quantos|quantas|quais|qual|onde|quando|como|por ?que|posso|devo|ser[áa] que)${F}`, 'iu');
const TEM_CAMPO = re(`${I}(?:descri[çc][ãa]o|(?:nome|t[íi]tulo)(?:${DO_GASTO}|\\s*:)|${TIPO}(?: nov[oa])?\\s*:|(?:forma de pagamento|valor|conta|categoria)\\s*:)`, 'iu');
/** Pediu para lançar, mesmo que o pedido venha como pergunta ("você pode colocar para mim…?") ou só com os campos? */
export function pedeLancamento(texto) {
  const t = String(texto || '').replace(ABRE, '');
  if (PERGUNTA.test(t) || re(`${I}(?:quanto|quantos|quantas|quais|qual)${F}`, 'iu').test(t)) return false;
  const c = t.match(re(COMANDO.source, 'iu'));
  return TEM_CAMPO.test(t) || !!c || E_UM.some((r) => re(r.source, 'iu').test(t));
}
