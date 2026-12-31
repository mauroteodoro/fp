// A fala antes e depois de virar texto. Antes: o som do microfone vira um WAV
// pequeno (16 kHz, mono), sem o silêncio das pontas. Depois: saem os vícios que
// sobraram ("hã", "né", palavra repetida), sem mexer no que foi dito. Sem DOM.

export const TAXA = 16000;
const TRECHO = 800;     // 50 ms
const FOLGA = 5;        // trechos de silêncio que ficam em cada ponta
const VOZ = 0.006;      // volume a partir do qual é gente falando, e não o ambiente

export const volume = (som, de = 0, ate = som.length) => {
  let s = 0;
  for (let i = de; i < ate; i++) s += som[i] * som[i];
  return Math.sqrt(s / Math.max(1, ate - de));
};

/** Junta os blocos do microfone e passa para 16 kHz (a média de cada pedaço tira o chiado). */
export function reamostrar(blocos, taxa) {
  const total = blocos.reduce((s, b) => s + b.length, 0);
  const tudo = new Float32Array(total);
  let p = 0;
  for (const b of blocos) { tudo.set(b, p); p += b.length; }
  if (taxa === TAXA) return tudo;
  const passo = taxa / TAXA, saida = new Float32Array(Math.floor(total / passo));
  for (let i = 0; i < saida.length; i++) {
    const de = Math.floor(i * passo), ate = Math.max(de + 1, Math.min(total, Math.floor((i + 1) * passo)));
    let s = 0;
    for (let j = de; j < ate; j++) s += tudo[j];
    saida[i] = s / (ate - de);
  }
  return saida;
}

/** Tira o silêncio do começo e do fim; as pausas do meio ficam. Sem voz nenhuma, devolve null. */
export function soAVoz(som) {
  let primeiro = -1, ultimo = -1;
  for (let i = 0; i * TRECHO < som.length; i++) {
    if (volume(som, i * TRECHO, Math.min(som.length, (i + 1) * TRECHO)) < VOZ) continue;
    if (primeiro < 0) primeiro = i;
    ultimo = i;
  }
  if (primeiro < 0) return null;
  return som.subarray(Math.max(0, primeiro - FOLGA) * TRECHO, Math.min(som.length, (ultimo + 1 + FOLGA) * TRECHO));
}

export function paraWav(som) {
  const bytes = new Uint8Array(44 + som.length * 2), v = new DataView(bytes.buffer);
  const letras = (o, t) => { for (let i = 0; i < t.length; i++) bytes[o + i] = t.charCodeAt(i); };
  letras(0, 'RIFF'); v.setUint32(4, 36 + som.length * 2, true); letras(8, 'WAVEfmt ');
  v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
  v.setUint32(24, TAXA, true); v.setUint32(28, TAXA * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true);
  letras(36, 'data'); v.setUint32(40, som.length * 2, true);
  for (let i = 0; i < som.length; i++) v.setInt16(44 + i * 2, Math.max(-1, Math.min(1, som[i])) * 32767, true);
  return bytes;
}

export function paraBase64(bytes) {
  let s = '';
  for (let i = 0; i < bytes.length; i += 8190) s += btoa(String.fromCharCode(...bytes.subarray(i, i + 8190))); // múltiplo de 3: os pedaços se emendam
  return s;
}

const F = '(?![\\p{L}\\p{N}])', I = '(?<![\\p{L}\\p{N}])';
const HESITA = new RegExp(`${I}(?:h[ãa]+|[ãa]h[nm]?|[ée]h+|eh+|uh+m*|hum+|hmm+|an+h+)${F}[,.…]*\\s*`, 'giu');
const NE = new RegExp(`(?:\\s*,?\\s*${I}né|\\s*,\\s*(?:sabe|entendeu|tá))${F}\\s*(?=[,.!?…]|$)`, 'giu'); // "como tá?" fica: sem a vírgula, é pergunta
const REPETE = new RegExp(`${I}([\\p{L}]+(?: [\\p{L}]+)?)(?:[,…]?\\s+\\1${F})+`, 'giu');
const VALEM = /^(?:muito|bem|mais|n[ãa]o|sim|logo|quase|tudo)$/i; // "muito muito", "não, não": é ênfase

/** Limpa o que a fala tem e a escrita não tem. Números nunca são tocados. */
export function arrumarFala(texto) {
  const t = String(texto || '').normalize('NFC').replace(/\s+/g, ' ').trim()
    .replace(HESITA, '').replace(NE, '').replace(REPETE, (tudo, p) => (VALEM.test(p) ? tudo : p))
    .replace(/\s+([,.!?…])/g, '$1').replace(/,(?=[.!?])/g, '').replace(/^[\s,.…]+/, '').replace(/ {2,}/g, ' ').trim();
  return t.replace(/^\p{Ll}/u, (c) => c.toUpperCase());
}

/** Espaços que não se veem (colados de outro app) viram espaço comum; a quebra de linha fica. */
export const espacosComuns = (texto) => String(texto ?? '').replace(/[\u00a0\u200b\u2060\ufeff\t]/g, ' ');

/** "gastei50reaisnomercado", escrito tudo junto: devolve os espaços. Só mexe em frase sem nenhum espaço que começa por um verbo de gasto ou entrada. */
export function desgrudar(texto) {
  const t = espacosComuns(texto).trim();
  if (/\s/.test(t) || !/\d/.test(t) || !/^(gastei|paguei|comprei|recebi|ganhei|deu|foi)/i.test(t)) return t;
  return t.replace(/(\p{L})(\d)/gu, '$1 $2').replace(/(\d)(\p{L})/gu, '$1 $2')
    .replace(/\b(reais|real|contos?|pila)(?=\p{L})/giu, '$1 ')
    .replace(/\b(reais|real|contos?|pila) (no|na|em|de|do|da|com|pra|para)(?=\p{L}{3})/giu, '$1 $2 ');
}
