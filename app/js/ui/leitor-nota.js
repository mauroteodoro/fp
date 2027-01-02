// Lê a foto ou o PDF de uma nota no próprio aparelho: acha o QR Code, limpa a imagem
// (sombra, papel amarelado) e transforma em linhas de texto. Nada sai do aparelho. As
// bibliotecas (assets/ocr: Tesseract e jsQR, Apache 2.0) só são baixadas no primeiro uso.
// O que as linhas querem dizer é com motor/nota.js.
import { abrirPdf, paginasComoImagem } from './leitor-pdf.js';
import { lerNota, conferirNota } from '../motor/nota.js';

const PASTA = new URL('../assets/ocr/', document.baseURI).href;
const LADO = 2200; // maior lado da foto na leitura: letra de cupom precisa de uns 25 px
const PACIENCIA = 20000; // depois disso não tenta outro jeito: fica com a melhor leitura até ali
const ERRO = (codigo) => Object.assign(new Error(codigo), { codigo });

let pronto = null; // o leitor, montado uma vez e reaproveitado
let descanso = 0;
let andar = () => {};

function leitor() {
  clearTimeout(descanso);
  pronto ||= import(`${PASTA}tesseract.min.js`).then(async ({ default: T }) => {
    const w = await T.createWorker('por', 1, {
      workerPath: `${PASTA}worker.min.js`, corePath: `${PASTA}tesseract-core-simd-lstm.wasm.js`, langPath: PASTA.replace(/\/$/, ''), workerBlobURL: false,
      logger: (m) => { if (m.status === 'recognizing text') andar(m.progress); }, errorHandler: (e) => console.warn('Vard: leitor de nota', e),
    });
    // uma coluna de linhas inteiras: o preço lá na direita fica junto do nome
    await w.setParameters({ tessedit_pageseg_mode: '4', preserve_interword_spaces: '1' });
    return w;
  }).catch((e) => { pronto = null; console.warn('Vard: leitor de nota', e); throw ERRO('rede'); });
  return pronto;
}
/** O leitor ocupa memória: sem uso por um minuto, é desmontado. */
const descansar = () => { clearTimeout(descanso); descanso = setTimeout(() => { const p = pronto; pronto = null; p?.then((w) => w.terminate()).catch(() => {}); }, 60000); };

const tela = (l, a) => Object.assign(document.createElement('canvas'), { width: Math.round(l), height: Math.round(a) });
const soltar = (c) => { c.width = c.height = 0; }; // o Safari só devolve a memória do canvas assim

async function abrirImagem(arquivo) {
  const url = URL.createObjectURL(arquivo);
  try {
    const img = await new Promise((ok, erro) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => erro(ERRO('formato')); i.src = url; });
    const e = Math.min(2, LADO / Math.max(img.naturalWidth, img.naturalHeight));
    const c = tela(img.naturalWidth * e, img.naturalHeight * e), x = c.getContext('2d', { willReadFrequently: true });
    x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height);
    x.imageSmoothingQuality = 'high';
    x.drawImage(img, 0, 0, c.width, c.height);
    return c;
  } finally { URL.revokeObjectURL(url); }
}

async function acharQr(c) {
  if (!self.jsQR) await import(`${PASTA}jsqr.js`);
  // no tamanho da leitura e menor: o QR de perto é achado melhor no menor
  for (const lado of [1000, 1600]) {
    const e = Math.min(1, lado / Math.max(c.width, c.height)), m = tela(c.width * e, c.height * e), x = m.getContext('2d', { willReadFrequently: true });
    x.drawImage(c, 0, 0, m.width, m.height);
    const { data, width, height } = x.getImageData(0, 0, m.width, m.height);
    const r = self.jsQR(data, width, height, { inversionAttempts: 'dontInvert' });
    soltar(m);
    if (r?.data) return r.data;
    if (e === 1) break;
  }
  return '';
}

/** Cinza com o fundo igualado: cada ponto é comparado com o papel em volta, e a sombra some. */
export function limpar({ data, width: l, height: a }) {
  const n = l * a, cinza = new Uint8Array(n);
  for (let i = 0; i < n; i++) cinza[i] = (data[i * 4] * 77 + data[i * 4 + 1] * 150 + data[i * 4 + 2] * 29) >> 8;
  const soma = new Float64Array((l + 1) * (a + 1));
  for (let y = 0; y < a; y++) { let linha = 0; for (let x = 0; x < l; x++) { linha += cinza[y * l + x]; soma[(y + 1) * (l + 1) + x + 1] = soma[y * (l + 1) + x + 1] + linha; } }
  const r = Math.max(12, Math.round(Math.max(l, a) / 60));
  for (let y = 0; y < a; y++) {
    const y0 = Math.max(0, y - r), y1 = Math.min(a, y + r + 1);
    for (let x = 0; x < l; x++) {
      const x0 = Math.max(0, x - r), x1 = Math.min(l, x + r + 1);
      const media = (soma[y1 * (l + 1) + x1] - soma[y0 * (l + 1) + x1] - soma[y1 * (l + 1) + x0] + soma[y0 * (l + 1) + x0]) / ((y1 - y0) * (x1 - x0));
      // 0,62 da média do entorno já é tinta; acima de 0,95 é papel
      const v = Math.max(0, Math.min(255, ((cinza[y * l + x] / (media || 1)) - 0.62) * 773));
      const i = (y * l + x) * 4;
      data[i] = data[i + 1] = data[i + 2] = v; data[i + 3] = 255;
    }
  }
}

/** O preço que o leitor pôs em outra coluna volta para a linha do nome: mesma altura, seguindo a inclinação do papel. */
export function juntarLinhas(soltas) {
  const ls = soltas.map((k) => ({ ...k, h: k.y1 - k.y0, m: (k.y0 + k.y1) / 2 })).sort((a, b) => a.x0 - b.x0);
  const feitas = [];
  for (const b of ls) {
    let melhor = null, menor = Infinity;
    for (const a of feitas) {
      if (a.fim > b.x0 + Math.min(a.h, b.h) * 0.5) continue;
      const dist = Math.abs(a.my + (b.x0 - a.fim) * a.inc - (b.m - ((b.x1 - b.x0) / 2) * b.inc));
      if (dist < Math.min(a.h, b.h) * 0.55 && dist < menor) { melhor = a; menor = dist; }
    }
    if (melhor) {
      const [n, m] = [melhor.t.length, b.t.length];
      Object.assign(melhor, { t: `${melhor.t} ${b.t}`, conf: (melhor.conf * n + b.conf * m) / (n + m), fim: b.x1, my: b.m + ((b.x1 - b.x0) / 2) * b.inc, h: Math.min(melhor.h, b.h) });
    } else feitas.push({ t: b.t, conf: b.conf, x0: b.x0, y: b.m, fim: b.x1, my: b.m + ((b.x1 - b.x0) / 2) * b.inc, inc: b.inc, h: b.h });
  }
  return feitas.sort((a, b) => a.y - b.y).map(({ t, conf, y }) => ({ t, conf: Math.round(conf), y }));
}

const linhasDe = (blocos) => juntarLinhas((blocos || []).flatMap((b) => b.paragraphs.flatMap((p) => p.lines)).map((k) => {
  const { x0, y0, x1, y1 } = k.bbox, bl = k.baseline;
  const inc = bl && bl.x1 - bl.x0 > 40 ? Math.max(-0.2, Math.min(0.2, (bl.y1 - bl.y0) / (bl.x1 - bl.x0))) : 0;
  return { t: k.text.trim(), conf: k.confidence, x0, y0, x1, y1, inc };
}).filter((k) => k.t && k.x1 > k.x0));
const girada = (c, sinal) => { const g = tela(c.height, c.width), x = g.getContext('2d', { willReadFrequently: true }); x.translate(g.width / 2, g.height / 2); x.rotate((sinal * Math.PI) / 2); x.drawImage(c, -c.width / 2, -c.height / 2); return g; };

/** Quanto da nota se aproveitou: serve para escolher entre duas leituras da mesma foto. */
const fecha = (n) => n.itens.length > 0 && ['certo', 'centavos'].includes(conferirNota(n).tipo);
const perfeita = (n) => fecha(n) && !!n.data && !n.itens.some((x) => x.duvida);
const nota10 = (n) => (fecha(n) ? 10 : 0) + (n.total ? 4 : 0) + Math.min(12, n.itens.length) * 1 + n.itens.filter((x) => !x.duvida).length + (n.data ? 1 : 0) + (n.loja ? 1 : 0);

/** O leitor às vezes põe a borda do papel ou a sombra no começo da linha: "| LEITE", "4 PAO". */
const semRisco = (ls) => ls.map((l) => ({ ...l, t: l.t.replace(/^[|!'`´.,:;~_°*«»\\/()[\]{}=—–-]+\s*/, '') })).filter((l) => l.t);

/** De 0 a 100, quanto o leitor confia no que leu. Foto de lado dá letras soltas e confiança baixa. */
const confianca = (ls) => { const n = ls.reduce((t, l) => t + l.t.length, 0); return n ? ls.reduce((t, l) => t + l.conf * l.t.length, 0) / n : 0; };

async function lerTela(c, qr) {
  const w = await leitor(), comeco = performance.now(), tarde = () => performance.now() - comeco > PACIENCIA;
  /** Lê a imagem dos dois jeitos: colunas soltas ('4') e bloco único ('6'). Vale o que fecha a conta; o segundo só roda se precisar. */
  const reconhecer = async (fonte) => {
    let melhor = null;
    for (const modo of ['4', '6']) {
      await w.setParameters({ tessedit_pageseg_mode: modo });
      const linhas = semRisco(linhasDe((await w.recognize(fonte, { rotateAuto: true }, { blocks: true, text: false })).data.blocks));
      const n = lerNota(linhas, { qr }), nota = nota10(n);
      if (!melhor || nota > melhor.nota) melhor = { linhas, n, nota };
      if (perfeita(n) || tarde() || confianca(linhas) < 50) break;
    }
    return melhor;
  };
  const limpa = tela(c.width, c.height), x = limpa.getContext('2d', { willReadFrequently: true });
  x.drawImage(c, 0, 0);
  const d = x.getImageData(0, 0, c.width, c.height);
  limpar(d); x.putImageData(d, 0, 0);
  const jeitos = [() => limpa, () => girada(limpa, 1), () => girada(limpa, -1), () => c];
  let melhor = null;
  // saiu pouco: tenta virar a foto e, por fim, como ela veio
  for (const jeito of jeitos) {
    const fonte = jeito(), r = await reconhecer(fonte);
    if (fonte !== c && fonte !== limpa) soltar(fonte);
    if (!melhor || r.nota > melhor.nota) melhor = r;
    if (melhor.n.leu && (melhor.n.itens.length || melhor.n.total)) break;
    if (tarde()) break;
  }
  soltar(limpa);
  return melhor.linhas;
}

/** As palavras de uma página do PDF viram linhas: mesma altura, mesma linha. */
export function linhasDoPdf(palavras) {
  const linhas = [];
  for (const p of [...palavras].filter((k) => k.t.trim()).sort((a, b) => a.y - b.y || a.x - b.x)) {
    const l = linhas.find((k) => Math.abs(k.y - p.y) <= Math.max(2, (p.h || 8) * 0.45));
    if (l) l.p.push(p); else linhas.push({ y: p.y, p: [p] });
  }
  return juntarCelulas(linhas).map((p) => ({ t: emTexto(p), conf: 100 }));
}

/** As palavras de uma linha, com espaço só onde há espaço no papel. */
function emTexto(p) {
  let t = '', fim = null;
  for (const k of p) { t += (fim !== null && (k.x - fim > (k.h || 8) * 0.12 || k.x < fim - (k.h || 8)) ? ' ' : '') + k.t; fim = k.x + k.w; }
  return t.trim();
}

/**
 * Na página da Fazenda o nome do item quebra dentro da célula, acima e abaixo da linha da conta
 * ("PICADINHO DE", "4 463 3,0000 UN X 78,00 234,00", "FILET MIGNON"). Linhas coladas com uma conta
 * só no meio são uma célula: o nome volta inteiro para o lugar dele.
 */
function juntarCelulas(linhas) {
  const conta = (l) => /\d,\d{2,4}(?!\d).*\d,\d{2}$/.test(emTexto(l.p)), valor = (l) => /\d,\d{2}(?!\d)/.test(emTexto(l.p));
  linhas.sort((a, b) => a.y - b.y).forEach((l) => l.p.sort((a, b) => a.x - b.x));
  const titulos = /^#|^\(?VL\b|^R\$|\bQTD\b/i; // o cabeçalho da tabela não faz parte de nenhum item
  const grupos = [];
  for (const l of linhas) {
    const ant = grupos.at(-1)?.at(-1);
    if (ant && !titulos.test(emTexto(ant.p)) && !titulos.test(emTexto(l.p)) && l.y - ant.y <= (l.p[0].h || 8) * 1.3) grupos.at(-1).push(l); else grupos.push([l]);
  }
  return grupos.flatMap((g) => {
    const contas = g.filter(conta), resto = g.filter((l) => !conta(l));
    if (contas.length !== 1 || !resto.length || resto.some(valor)) return g.map((l) => l.p);
    const de = Math.min(...resto.map((l) => l.p[0].x)), ate = Math.max(...resto.map((l) => l.p.at(-1).x + l.p.at(-1).w));
    const c = contas[0].p, esq = c.filter((k) => k.x < de - 2), dir = c.filter((k) => k.x > ate), meio = c.filter((k) => !esq.includes(k) && !dir.includes(k));
    if (!esq.length || !dir.length) return g.map((l) => l.p);
    return [[...esq, ...g.flatMap((l) => (l === contas[0] ? meio : l.p)), ...dir]];
  });
}

/** As fotos prontas para a IA, menores e em JPEG (no máximo duas). Só é chamado depois que a pessoa deixa. */
export async function fotosParaIA(arquivos) {
  const telas = [];
  for (const arq of arquivos.slice(0, 2)) telas.push(...(ehPdf(arq) ? await paginasComoImagem(new Uint8Array(await arq.arrayBuffer()), { ate: 2, lado: 1600 }) : [await abrirImagem(arq)]));
  return telas.slice(0, 2).map((c) => {
    const e = Math.min(1, 1600 / Math.max(c.width, c.height)), m = tela(c.width * e, c.height * e);
    m.getContext('2d').drawImage(c, 0, 0, m.width, m.height);
    const url = m.toDataURL('image/jpeg', 0.8);
    soltar(m); soltar(c);
    return url;
  });
}

const ehPdf = (f) => f.type === 'application/pdf' || /\.pdf$/i.test(f.name || '');

/**
 * Lê um ou mais arquivos da mesma nota (cupom comprido cabe em duas fotos). `aoAndar(0 a 1)`.
 * Devolve o que motor/nota.js entendeu. Erros com `codigo`: 'rede', 'formato', 'senha'.
 */
export async function lerArquivosDaNota(arquivos, { aoAndar = () => {} } = {}) {
  const linhas = [];
  let qr = '', feitas = 0, partes = arquivos.length;
  andar = (p) => aoAndar(Math.min(1, (feitas + p) / partes));
  try {
    for (const arq of arquivos) {
      if (ehPdf(arq)) {
        const bytes = new Uint8Array(await arq.arrayBuffer());
        let paginas;
        try { paginas = await abrirPdf(bytes); } catch (e) { throw ERRO(/senha/.test(e.message) ? 'senha' : e.message === 'rede' ? 'rede' : 'formato'); }
        const texto = paginas.slice(0, 5).flatMap(linhasDoPdf);
        const temTexto = texto.reduce((s, l) => s + l.t.length, 0) > 60, pelo = lerNota(texto);
        if (temTexto && fecha(pelo)) linhas.push(...texto);
        else {
          // PDF que é só uma foto do papel, ou com o texto embaralhado: lê como foto
          const telas = await paginasComoImagem(bytes, { ate: 3, lado: LADO });
          partes += telas.length - 1;
          const vistas = [];
          for (const c of telas) { qr ||= await acharQr(c); vistas.push(...await lerTela(c, qr)); soltar(c); feitas++; }
          linhas.push(...(temTexto && nota10(pelo) >= nota10(lerNota(vistas, { qr })) ? texto : vistas));
          continue;
        }
      } else {
        const c = await abrirImagem(arq);
        try { qr ||= await acharQr(c); } catch (e) { console.warn('Vard: QR Code', e); } // o QR ajuda, mas não é preciso
        linhas.push(...await lerTela(c, qr));
        soltar(c);
      }
      feitas++;
      aoAndar(feitas / partes);
    }
    return { ...lerNota(linhas, { qr }), linhas };
  } finally { andar = () => {}; descansar(); }
}
