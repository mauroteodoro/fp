// Conversa simples: cumprimento, "como você está?", agradecimento, despedida. A frase é
// consumida pedaço a pedaço, do começo ao fim; se sobra qualquer palavra, não é só conversa
// ("oi, quanto gastei?") e quem responde é o resto do assistente. Puro: recebe sem acento.

const TROCAS = [
  [/[^a-z0-9\s]/g, ' '], [/\b(vc|vcs|ce|tu|voces|o senhor|a senhora|oce)\b/g, 'voce'], [/\b(ta|tah|esta|estas|tais|tas|ce ta)\b/g, 'esta'], [/\b(to|tou|tow)\b/g, 'estou'],
  [/\b(td|tdo)\b/g, 'tudo'], [/\b(mto|mt|mtu|muitoo+)\b/g, 'muito'], [/\b(blz|belezinha|belezura)\b/g, 'beleza'], [/\b(vlw|vlww+|valew)\b/g, 'valeu'], [/\b(obg|obgd|obgda|obrigada|brigad[oa]|brigadao|obrigadao|obrigadinh[oa]|agradecid[oa])\b/g, 'obrigado'],
  [/\b(cmo|komo)\b/g, 'como'], [/\b(tmb|tb|tbm)\b/g, 'tambem'], [/\b(q|oq|oque)\b/g, (p) => (p === 'q' ? 'que' : 'o que')], [/\b(n|num)\b/g, 'nao'], [/\b(hj)\b/g, 'hoje'], [/\b(cmg)\b/g, 'comigo'], [/\b(eh)\b/g, 'e'], [/([a-z])\1{2,}/g, '$1'], [/\s+/g, ' '],
];
const arrumar = (t) => TROCAS.reduce((s, [de, para]) => s.replace(de, para), ` ${t.toLowerCase()} `).trim();

const BEM = '(?:tudo )?(?:muito |super |bem )?(?:bem|bom|boa|otim[oa]|beleza|certo|certinho|joia|legal|tranquil[oa]|sussa|suave|de boa|na paz|maravilha|excelente|perfeito)';
const HOJE = '(?: (?:hoje|agora|ai|por ai|nesse momento|nessa (?:manha|tarde|noite)))?';
// do mais forte para o mais fraco: numa frase com vários pedaços, vale o primeiro da lista
const TIPOS = {
  mal: [`(?:eu )?(?:nao (?:estou|ando|vou) (?:nada |muito |la muito )?(?:bem|legal|bom|boa)|(?:estou|ando) (?:meio |um pouco |muito |bem |tao |super )?(?:mal|triste|cansad[oa]|desanimad[oa]|chatead[oa]|preocupad[oa]|estressad[oa]|ansios[oa]|nervos[oa]|pra baixo|para baixo|na pior))${HOJE}`, '(?:tive um |que |meu )?dia (?:foi |esta sendo |muito |bem )*(?:ruim|dificil|pessimo|pesado|complicado)', 'mais ou menos', 'nada bem'],
  comovai: [
    `como (?:e que |que )?(?:voce )?(?:esta se sentindo|esta indo|esta|vai|andam|anda|tem passado|passou|se sente|vao|estao)(?: (?:voce|as coisas|a vida|sendo))?(?: (?:o |a )?(?:seu|sua) (?:dia|noite|vida|semana))?${HOJE}`,
    `voce (?:esta|anda|vai|passa|passou|dormiu) (?:mesmo )?${BEM}${HOJE}`, `esta ${BEM} com voce${HOJE}`, `esta tudo ${BEM}(?: com voce)?${HOJE}`, `tudo ${BEM} (?:com voce|contigo|por ai)${HOJE}`,
    '(?:como|que tal) (?:foi|esta(?: sendo)?|vai) (?:o )?(?:seu|teu) (?:dia|fim de semana|natal)', 'tudo (?:em ordem|em cima|nos conformes)(?: (?:por ai|com voce))?', '(?:voce )?(?:dormiu|passou|acordou|descansou) bem(?: (?:a|o|de) (?:noite|dia|natal))?', 'how are you', '(?:quais|qual) (?:sao )?(?:as |a |e a )?(?:boa|boas|novidade|novidades)', 'o que (?:voce )?(?:me )?(?:manda|conta)(?: de (?:novo|bom))?', 'e com voce', 'e voce', 'e contigo', 'e por ai', 'e as coisas',
  ],
  elogio: ['(?:voce |(?=(?:e|foi) ))(?:e|esta|foi|esta sendo|esta ficando) (?:muito |bem |super |demais de |o |a )*(?:bom|boa|otim[oa]|incrivel|demais|legal|inteligente|esperto|esperta|foda|top|show|massa|util|maravilhos[oa]|perfeit[oa]|fera|melhor|genial)(?: demais| mesmo)?', '(?:eu )?(?:gosto (?:muito )?de|gostei (?:muito )?de|gostei|adoro|adorei|amo|amei)(?: (?:voce|isso|sua resposta|a resposta|da resposta|falar com voce|conversar com voce))?', '(?:eu )?te (?:amo|adoro)', '(?:voce )?(?:mandou|foi|me ajudou|ajudou|ajuda) (?:muito )?(?:bem|muito)', 'parabens(?: pra voce| para voce)?', '(?:que )?(?:muito )?(?:show|top|legal|massa|maravilha|otimo|sensacional|perfeito|excelente|incrivel)(?: demais| de bola)?', '(?:boa|otima|excelente|que boa|que otima) resposta', 'arrasou', 'muito (?:bom|boa|bem)'],
  critica: ['(?:voce )?(?:e|esta|esta sendo|foi) (?:muito |bem |um |uma |meio )*(?:burr[oa]|ruim|chat[oa]|idiota|inutil|lent[oa]|pessim[oa]|horrivel|fraco|fraca|grosso|grossa|mal educad[oa]|lixo|limitad[oa]|rude)(?: demais| mesmo)?', '(?:voce )?nao (?:serve pra nada|serve para nada|presta|ajuda(?: em nada)?|ajudou(?: em nada)?|sabe (?:de )?nada|entende(?:u)? (?:nada|direito)|entendeu)', '(?:eu )?nao gosto de voce', '(?:eu )?(?:te odeio|odeio voce)', '(?:que )?resposta (?:ruim|pessima|horrivel|errada)', '(?:voce )?(?:errou|esta errado|respondeu errado|esta mentindo)', '(?:seu |sua )(?:burr[oa]|idiota|inutil|chat[oa])', '(?:que )?(?:burr[oa]|idiota|inutil)'],
  piada: ['(?:me )?(?:conta|conte|contar|fala|diz|faz|sabe)(?: uma| alguma)? piada', '(?:me )?(?:faz|faca) (?:eu )?rir', 'canta(?:r)?(?: uma musica)?(?: (?:pra|para) mim)?', 'conta uma historia', '(?:quer|voce quer|vamos|bora) (?:casar|namorar|sair|jantar)(?: comigo)?'],
  sentir: ['(?:voce )?(?:tem|sente) (?:sentimentos?|emoco?es|fome|sono|medo|saudades?|namorad[oa]|familia|amigos|coracao|dor|raiva|alma)', '(?:voce )?(?:dorme|come|chora|sonha|descansa|cansa|se cansa|esta cansado|esta feliz|esta triste|e feliz|gosta de mim|me ama|existe|e real|e uma pessoa|e gente|e de verdade|e (?:casad[oa]|solteir[oa]|homem|mulher|menino|menina))', '(?:qual|quantos) (?:e )?(?:a )?(?:sua idade|anos voce tem)', '(?:de )?onde voce (?:mora|esta|e|vive|nasceu)', 'quem (?:te|foi que te) (?:criou|fez|inventou|programou)'],
  fazendo: ['(?:voce )?esta fazendo (?:o que|algo|alguma coisa)(?: de bom)?', '(?:o )?que (?:e que )?(?:voce )?(?:esta |anda )?fazendo(?: (?:de bom|ai|agora|hoje))?', '(?:esta )?ocupad[oa]', 'esta trabalhando'],
  presente: ['(?:voce )?(?:ainda )?esta (?:ai|aqui|me ouvindo|me escutando|online|acordado|vivo|funcionando|disponivel|livre)', 'tem alguem ai', 'alguem ai', 'cade voce', '(?:voce )?(?:me )?(?:ouve|ouviu|escuta|escutou)', 'alo', '(?:um )?teste', 'testando'],
  conversar: ['(?:eu )?(?:quero|queria|posso|vamos|bora|preciso|gostaria de) (?:conversar|falar|bater (?:um )?papo|trocar (?:uma )?ideia)(?: (?:com voce|contigo|comigo|um pouco|um pouquinho))*', '(?:conversa|fala|converse|fale) (?:comigo|alguma coisa|algo)', '(?:voce )?(?:pode|quer|consegue) (?:conversar|falar)(?: comigo)?', '(?:eu )?(?:posso (?:te )?(?:perguntar|fazer) (?:uma (?:coisa|pergunta)|algo)|tenho uma (?:duvida|pergunta))', '(?:voce )?(?:pode |poderia |consegue )?me ajuda(?:r)?', '(?:eu )?preciso (?:de|da sua) ajuda'],
  tchau: ['(?:ate (?:mais(?: tarde| ver)?|logo|amanha|breve|depois|a proxima|ja)|tchau(?:zinho)?|xau|adeus|falou|flw|fui|bye|abraco|abracos|um abraco|beijo|beijos|bjs|bj|se cuida|bom descanso|vou (?:dormir|indo|nessa|sair|embora)|era (?:so )?isso|so isso|e so isso|por hoje e so|boa noite ate amanha)'],
  desculpa: ['(?:me )?(?:desculpa|desculpe|perdao|foi mal|mal ai|perdoa)(?: (?:ai|me))?'],
  obrigado: ['(?:muito |muitissimo )?obrigado(?: (?:mesmo|demais|viu|por tudo|pela ajuda|por ajudar|por me ajudar|pela resposta|pela atencao|a voce|voce))*', 'valeu(?: (?:mesmo|demais|viu|pela ajuda|pela resposta))*', '(?:eu )?(?:te )?agradeco(?: (?:muito|a ajuda|pela ajuda))*', 'gratidao', 'thanks', 'thank you', 'valeuzao', '(?:era isso (?:mesmo|que eu queria)|me ajudou)', 'deus (?:te )?abencoe'],
  estoubem: [`(?:eu )?(?:tambem )?(?:estou|vou|ando|esta tudo) (?:tambem )?${BEM}(?: tambem)?(?: (?:e voce))?${HOJE}`, `(?:por aqui|aqui|comigo) (?:esta |estou )?(?:tudo )?${BEM}(?: tambem)?`, `${BEM} tambem`, `tudo ${BEM} por aqui`, '(?:tudo )?indo', '(?:eu )?(?:estou )?(?:levando|na luta|na correria|sobrevivendo|vivendo|feliz|animad[oa])(?: hoje)?', 'gracas a deus', '(?:meu )?dia (?:foi |esta sendo )?(?:bom|otimo|tranquilo|legal|corrido)'],
  festa: ['(?:um )?(?:feliz|bom|otimo) (?:natal|ano novo|pascoa|2\\d{3})(?: (?:pra|para) voce)?', 'boas festas', 'feliz aniversario'],
  tudobem: ['tudo (?:bem|bom|certo|joia|beleza|tranquilo|legal|otimo|certinho|na paz|de boa|suave)', `esta ${BEM}`, 'beleza', 'suave', 'tranquilo'],
  risada: ['(?:k|rs|kk|rsrs|(?:ha|he|hi|ah|eh)(?:ha|he|hi|h|a|ah)+|haha|hehe|rsrsrs|(?:rs){2,}|lol|kakaka\\w*|ksks\\w*)'],
  sim: ['(?:sim|claro(?: que sim)?|com certeza|pode ser|quero(?: sim| ver)?|pode(?: sim| mostrar)?|bora|vamos(?: la)?|manda(?: ver)?|gostaria|aceito)'],
  ok: ['(?:ok|okay|okey|certo|entendi(?: tudo)?|entendido|saquei|captei|combinado|fechado|perfeito|ta bom|esta bom|esta bem|esta certo|esta|isso(?: mesmo| ai)?|bom saber|faz sentido|verdade|e verdade|ah sim|ah|hum|hm|uau|nossa|caramba|uhum|aham|sei|nada(?: nao)?|nada por enquanto|nao|deixa(?: (?:pra la|para la|quieto))?|esquece)'],
  oi: ['(?:oi(?:e|i|ee)?|oizinho|ola|opa|eai|eae|iai|iae|e ai|e ae|fala(?: (?:ai|comigo|tu))?|salve|hey|hello|hi|oi oi|bom dia|boa tarde|boa noite|bom te ver|prazer(?: em (?:te )?conhecer(?: voce)?)?|que bom te ver|voltei|cheguei)'],
};
const ORDEM = Object.keys(TIPOS);
const LISTA = ORDEM.flatMap((tipo) => TIPOS[tipo].map((r) => [tipo, new RegExp(`^(?:${r})(?= |$)`)]));
/** Quem é chamado e as palavras que só ligam: não dizem nada sozinhas. */
const LIGA = /^(?:cara|mano|mana|irmao|irma|meu (?:amigo|bem|caro|parceiro|querido|irmao)|minha (?:amiga|querida)|amig[oa]|amigao|parceir[oa]|querid[oa]|bro|brother|velho|vei|veio|gente|pessoal|assistente|robo|varde?|chefe|campeao|jovem|e|mas|entao|ai|por favor|viu|hein|ne|tambem|mesmo|de novo|novamente|agora|hoje|pra voce|para voce|por perguntar|que|bem|ei|so|voce|ja|pois|pow|po|poxa|eita|por enquanto|outra vez|mais uma vez|repetindo|a todos|me (?:diz|diga|fala|conta)(?: (?:ai|uma coisa))?|diz ai|diga|perguntei|eu perguntei|te perguntei)(?= |$)/;

/**
 * O tipo da conversa ('comovai', 'tchau'...) ou '' se a frase diz mais do que isso.
 * `antes` é o tipo da fala anterior: "tudo bem" depois de "e você?" é resposta, não pergunta.
 */
export function lerConversa(texto, antes = '') {
  let resto = arrumar(texto);
  if (!resto || resto.length > 120) return '';
  const achados = new Set();
  while (resto) {
    // o pedaço mais comprido ganha: "tudo bem com você" antes de "tudo bem"
    let melhor = null;
    for (const [tipo, re] of LISTA) { const m = resto.match(re); if (m && m[0].length > (melhor?.n || 0)) melhor = { tipo, n: m[0].length }; }
    const liga = resto.match(LIGA);
    if (!melhor && !liga) return '';
    if (melhor && melhor.n >= (liga?.[0].length || 0)) achados.add(melhor.tipo);
    resto = resto.slice(Math.max(melhor?.n || 0, liga?.[0].length || 0)).trim();
  }
  const tipo = ORDEM.find((k) => achados.has(k)) || '';
  if (tipo === 'tudobem') return achados.has('ok') || (!/\?/.test(texto) && /^(?:[a-z]+ )?esta (bom|certo|bem|otimo|legal|perfeito)$/.test(arrumar(texto))) ? 'ok' : /\?/.test(texto) || !PERGUNTOU.test(antes) ? 'comovai' : 'estoubem';
  return tipo;
}
const PERGUNTOU = /^(comovai|oi|estoubem|festa)$/;

/** Pergunta sobre o próprio assistente ("como você está..."): nunca é o resumo do mês. */
export const falaDele = (t) => /\bcomo (e que |que )?(voce|vc|ce|tu) (esta|ta|vai|anda|se sente|passou|tem passado)\b/.test(t);

/** "beleza, e quanto gastei?": devolve só a pergunta. '' quando não há conversa antes dela. */
export function semConversa(texto) {
  const sem = texto.normalize('NFC');
  for (const { index } of [...sem.slice(0, 60).matchAll(/[,.!?]\s/g)].reverse()) {
    const resto = sem.slice(index + 1).replace(/^\s*(?:(?:e|agora|mas|então|entao)\s+)?/i, '');
    if (/^(?:\S+ ){0,2}(q[nu]?to|quant[oa]s?|qual|quais|como|onde|quando|posso|saldo|resumo|o que)\b/i.test(resto) && lerConversa(sem.slice(0, index).normalize('NFD').replace(/[\u0300-\u036f]/g, ''))) return resto;
  }
  return '';
}
