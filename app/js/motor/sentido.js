// O sentido de uma pergunta, para reconhecer a mesma ideia dita com outras palavras:
// "vai me restar algo em março?" e "em março sobra alguma coisa?" dão a mesma chave.
// Cada palavra vira uma ideia (gastar, ganhar, sobrar, aperto...) ou fica como está.
// Só o que não muda o sentido é ignorado: qualquer palavra diferente que sobre faz a
// chave ser outra, e aí quem responde é a IA. Puro, sem guardar nada.

/** Expressões de mais de uma palavra, já sem acento. */
const EXPRESSOES = [
  [/\b(?:no vermelho|no sufoco|no buraco|na merda|na pior|na pindaiba|na lona|de tanga|sem (?:dinheiro|grana|nada|um (?:real|puto|tostao)))\b/g, ' =aperto '],
  [/\b(?:no azul|com folga|na boa|de boa)\b/g, ' =folga '],
  [/\b(?:da|daria|vai dar) (?:pra|para)\b/g, ' =pode '],
  [/\b(?:o que (?:e|eh|significa|quer dizer)|(?:me )?explica(?:r)?(?: o que (?:e|eh))?|significado de|qual o significado de)\b/g, ' =definir '],
  [/\b(?:por ?que|pq|qual o motivo)\b/g, ' =porque '],
  [/\bde novo\b|\boutra vez\b/g, ' novamente '],
];
/** Uma palavra, uma ideia. As que indicam o rumo do dinheiro nunca se misturam. */
const IDEIAS = [
  ['gastar', /^(gast(?!r)\w*|torr(ar|o|a|ei|ou|ando|aria)|queim(ar|o|a|ei|ou|ando)|desembols\w*|esbanj\w*)$/],
  ['ganhar', /^(ganh\w*|receb\w*|entr(ar|a|ou|am|aram|ando|ara)|cair|cai|caiu|caem|cairam|embols\w*)$/],
  ['sobrar', /^(sobr(?!e$|en|et)\w*|rest(ar|a|ou|am|ando|ara|aria|aram))$/],
  ['faltar', /^falt\w*$/],
  ['pagar', /^(pag(ar|o|a|uei|ou|amos|ando|aria|aram)|quit(ar|o|a|ei|ou))$/],
  ['comprar', /^(compr(ar|o|a|as|ei|ou|ando|asse)|adquir\w*)$/],
  ['guardar', /^(guard(ar|o|a|ei|ou|ando)|junt(ar|o|a|ei|ou|ando)|poup(ar|o|ei|ou|ando)|economiz(ar|o|a|ei|ou|ando))$/],
  ['aperto', /^(apert(ad[oa]|o|ar|a|ou)|ferr(ad[oa]|ar|o|ou)|(fud|fod)(id[oa]|er|i|eu)|fodo|lasc(ad[oa]|ar|ou)|lis[oa]|quebrad[oa]|enrolad[oa]|zerad[oa]|encrencad[oa]|sufoco|sufocad[oa])$/],
  ['folga', /^(folgad[oa]|tranquil[oa])$/],
  ['pode', /^(posso|pode|podia|poderia|consigo|conseguir|consegue|conseguiria|rola|cabe)$/],
];
const MEDEM_O_TEMPO = new Set(['gastar', 'ganhar', 'sobrar', 'faltar', 'pagar', 'comprar', 'guardar']);
const PASSADO = /(ei|ou|iu|aram|eram|iram|cebi|avam?|uei)$/;
/** Não mudam a conta: ajudam a frase, dão ênfase ou só pedem a resposta. */
const NEUTRAS = new Set(`o a os as um uma uns umas eu me mim meu minha meus minhas voce vc de do da dos das em no na nos nas pra pro para por com e que se ate la
 ai ne hein viu entao agora ja so bem muito mto demais mesmo realmente tipo mano cara velho irmao meu deus porra caralho merda nossa eita poxa por favor
 sera acho acha queria quero gostaria saber dizer diz diga fala fale mostra mostre ver vou vai vao vamos ir indo to tou ta estou esta estao estar estarei ficar fico fica ficam ficarei ficaria ficando
 ser sera quanto quantos quanta algo alguma algum coisa coisas nada dinheiro grana reais real valor total final fim ainda acabar terminar chegar tenho ter tem terei`.split(/\s+/));
const ANTES = new Set(['fiquei', 'ficou', 'foi', 'fui', 'estava', 'tava', 'tive', 'teve', 'tinha', 'acabou', 'acabei', 'terminou', 'terminei']);
/** Aqui a ordem conta: "gastei mais do que ganhei" não é "ganhei mais do que gastei". */
const COMPARA = /^(mais|menos|maior|menor|melhor|pior)$/;

/** Singular simples, para "conta" e "contas" serem a mesma palavra. */
const raiz = (w) => (w.length > 4 && /[aeo]s$/.test(w) ? w.slice(0, -1) : w);

/** { ideias, soltas }: as ideias da frase (com o tempo) e as palavras que ficaram como estão. */
export function ler(frase) {
  let t = ` ${frase} `;
  for (const [re, para] of EXPRESSOES) t = t.replace(re, para);
  const ideias = []; const soltas = [];
  let antes = '';
  for (const w of t.split(/\s+/).filter(Boolean)) {
    if (w[0] === '=') ideias.push(w.slice(1));
    else if (ANTES.has(w)) ideias.push('antes');
    else {
      const ideia = IDEIAS.find(([, re]) => re.test(w))?.[0];
      if (ideia) ideias.push(ideia + (MEDEM_O_TEMPO.has(ideia) && PASSADO.test(w) ? '<' : ''));
      else if (!NEUTRAS.has(w)) soltas.push({ palavra: raiz(w), depoisDe: antes });
    }
    antes = w;
  }
  return { ideias, soltas };
}

/** A chave do sentido, ou '' se a frase não diz ideia nenhuma. `trocar` leva um sinônimo aprendido à palavra que o app já conhece. */
export function chaveDoSentido({ ideias, soltas }, trocar = (w) => w) {
  const palavras = soltas.map((s) => trocar(s.palavra));
  const novas = palavras.filter((w) => w[0] === '=').map((w) => w.slice(1));
  const todas = [...ideias, ...novas];
  if (!todas.length) return '';
  // "ficou sobrando" e "sobrou": um só passado
  const unicas = [...new Set(todas)].filter((i, _, l) => i !== 'antes' || !l.some((x) => x.endsWith('<')));
  const resto = palavras.filter((w) => w[0] !== '=');
  const ordena = !(resto.some((w) => COMPARA.test(w)) || (todas.some((i) => i.startsWith('gastar')) && todas.some((i) => i.startsWith('ganhar'))));
  return ordena ? `${unicas.sort().join('+')}|${[...new Set(resto)].sort().join(' ')}` : `ordem:${todas.join('>')}|${resto.join(' ')}`;
}
export const ehPalavraDeIdeia = (w) => IDEIAS.some(([, re]) => re.test(w));
