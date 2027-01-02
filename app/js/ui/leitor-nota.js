// Lê a foto ou o PDF de uma nota no próprio aparelho: acha o QR Code e transforma a imagem
// em linhas de texto (assets/leitor/leitor.js, num processo à parte). Nada sai do aparelho.
// O leitor (assets/leitor: modelos do PaddleOCR e jsQR, Apache 2.0) só é baixado no primeiro uso.
// O que as linhas querem dizer é com motor/nota.js.
import { abrirPdf, paginasComoImagem } from './leitor-pdf.js';
import { lerNota, conferirNota } from '../motor/nota.js';

const PASTA = new URL('../assets/', document.baseURI).href;
const LADO = 4000; // maior lado da foto: letra miúda de cupom comprido precisa dos detalhes
const ERRO = (codigo) => Object.assign(new Error(codigo), { codigo });

let pronto = null; // o leitor, montado uma vez e reaproveitado
let descanso = 0, vez = 0;
let andar = () => {};
const esperando = new Map();

function leitor() {
  clearTimeout(descanso);
  pronto ||= new Promise((ok, erro) => {
    const w = new Worker(`${PASTA}leitor/leitor.js`, { type: 'module' });
    const cair = (motivo) => {
      console.warn('Vard: leitor de nota', motivo);
      pronto = null; w.terminate(); erro(ERRO('rede'));
      for (const e of esperando.values()) e.erro(ERRO('nada'));
      esperando.clear();
    };
    w.onerror = (e) => cair(e.message || 'não abriu');
    w.onmessage = ({ data: d }) => {
      if (d.pronto) { ok(w); return; }
      if (d.falhou) { cair(d.falhou); return; }
      const e = esperando.get(d.id);
      if (d.andou) { if (e) andar(d.andou); return; }
      esperando.delete(d.id);
      if (d.erro) { console.warn('Vard: leitor de nota', d.erro); e?.erro(ERRO('nada')); } else e?.ok(d.linhas);
    };
  });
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
    const e = Math.min(1, LADO / Math.max(img.naturalWidth, img.naturalHeight), Math.sqrt(1.3e7 / (img.naturalWidth * img.naturalHeight)));
    const c = tela(img.naturalWidth * e, img.naturalHeight * e), x = c.getContext('2d', { willReadFrequently: true });
    x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height);
    x.imageSmoothingQuality = 'high';
    x.drawImage(img, 0, 0, c.width, c.height);
    return c;
  } finally { URL.revokeObjectURL(url); }
}

async function acharQr(c) {
  if (!self.jsQR) await import(`${PASTA}leitor/jsqr.js`);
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

/**
 * Junta na mesma linha o nome, que fica à esquerda, e o preço, lá na direita. O papel pode estar
 * torto e em perspectiva: a inclinação de cada altura vem das linhas compridas ali por perto,
 * porque a de um preço sozinho engana.
 */
export function juntarLinhas(soltas) {
  const inclina = (b) => {
    let s = 0, p = 0;
    for (const k of soltas) { const l = k.x1 - k.x0, peso = (l / k.h > 3 ? l * l : l * k.h) * Math.exp(-(((k.y - b.y) / (b.h * 6)) ** 2)); s += k.inc * peso; p += peso; }
    return p ? s / p : 0;
  };
  const ls = soltas.map((k) => ({ ...k, inc: inclina(k) })).sort((a, b) => a.x0 - b.x0);
  const meio = (Math.min(...ls.map((k) => k.x0)) + Math.max(...ls.map((k) => k.x1))) / 2, pares = [];
  // a altura em que uma linha chega ao começo da outra
  ls.forEach((a, i) => ls.forEach((b, j) => {
    if (i === j || a.x1 > b.x0 + Math.min(a.h, b.h) * 0.6) return;
    const inc = (a.inc + b.inc) / 2, dist = Math.abs(a.y + ((b.x0 + b.x1) / 2 - (a.x0 + a.x1) / 2) * inc - b.y) / Math.min(a.h, b.h);
    if (dist < 0.6) pares.push({ i, j, custo: dist + ((b.x0 - a.x1) / Math.max(a.h, b.h)) * 0.004 });
  }));
  // cada pedaço tem um vizinho de cada lado: o mais alinhado e mais perto escolhe primeiro
  const depois = new Map(), antes = new Map();
  for (const { i, j } of pares.sort((a, b) => a.custo - b.custo)) if (!depois.has(i) && !antes.has(j)) { depois.set(i, j); antes.set(j, i); }
  const feitas = [];
  ls.forEach((a, i) => {
    if (antes.has(i)) return;
    const partes = [];
    for (let k = i; k !== undefined; k = depois.get(k)) partes.push(ls[k]);
    const n = partes.reduce((s, x) => s + x.t.length, 0);
    feitas.push({ t: partes.map((x) => x.t).join(' '), conf: Math.round(partes.reduce((s, x) => s + x.conf * x.t.length, 0) / n), y: a.y + (meio - (a.x0 + a.x1) / 2) * a.inc });
  });
  return feitas.sort((a, b) => a.y - b.y);
}

/** Quanto da nota se aproveitou: serve para escolher entre duas leituras do mesmo papel. */
const fecha = (n) => n.itens.length > 0 && ['certo', 'centavos'].includes(conferirNota(n).tipo);
const nota10 = (n) => (fecha(n) ? 10 : 0) + (n.total ? 4 : 0) + Math.min(12, n.itens.length) * 1 + n.itens.filter((x) => !x.duvida).length + (n.data ? 1 : 0) + (n.loja ? 1 : 0);

async function lerTela(c) {
  const w = await leitor(), { data } = c.getContext('2d').getImageData(0, 0, c.width, c.height), id = ++vez;
  const soltas = await new Promise((ok, erro) => { esperando.set(id, { ok, erro }); w.postMessage({ id, pontos: data, largura: c.width, altura: c.height }, [data.buffer]); });
  return juntarLinhas(soltas);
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
    const e = Math.min(2, 1600 / Math.max(c.width, c.height)), m = tela(c.width * e, c.height * e); // foto pequena vai ampliada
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
          const telas = await paginasComoImagem(bytes, { ate: 3, lado: 2600 });
          partes += telas.length - 1;
          const vistas = [];
          for (const c of telas) { qr ||= await acharQr(c); vistas.push(...await lerTela(c)); soltar(c); feitas++; }
          linhas.push(...(temTexto && nota10(pelo) >= nota10(lerNota(vistas, { qr })) ? texto : vistas));
          continue;
        }
      } else {
        const c = await abrirImagem(arq);
        try { qr ||= await acharQr(c); } catch (e) { console.warn('Vard: QR Code', e); } // o QR ajuda, mas não é preciso
        linhas.push(...await lerTela(c));
        soltar(c);
      }
      feitas++;
      aoAndar(feitas / partes);
    }
    return { ...lerNota(linhas, { qr }), linhas };
  } finally { andar = () => {}; descansar(); }
}
