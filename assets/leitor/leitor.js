// O leitor de texto em foto, num processo à parte para a tela não travar. Três modelos
// do PaddleOCR (ver LICENCAS.txt): `achar` diz onde há texto; `ler` lê cada linha; `reler`, as duvidosas.
// Entra: { id, pontos (RGBA), largura, altura }. Sai: { id, linhas: [{ t, conf, x0, x1, y, h, inc }] }
// já na posição de leitura, mesmo com o papel torto, deitado ou de cabeça para baixo.
import * as ort from './ort.wasm.bundle.min.mjs';

const PASTA = new URL('./', import.meta.url).href;
ort.env.wasm.numThreads = 1;
ort.env.wasm.wasmPaths = { wasm: `${PASTA}ort-wasm-simd-threaded.wasm` };
ort.env.logLevel = 'error';

const pegar = async (nome, como) => { const r = await fetch(PASTA + nome); if (!r.ok) throw new Error(`${nome}: ${r.status}`); return r[como](); };
const abrir = async (nome) => ort.InferenceSession.create(new Uint8Array(await pegar(nome, 'arrayBuffer')), { executionProviders: ['wasm'], enableMemPattern: false });
const pronto = (async () => { const letras = await pegar('letras.json', 'json'); return { achar: await abrir('achar.onnx'), ler: await abrir('ler.onnx'), letras }; })();
// o segundo leitor, maior e mais atento, só relê as linhas que o primeiro leu com dúvida; sem ele, vale a primeira leitura
const atento = pronto.then(() => abrir('reler.onnx')).catch(() => null);
pronto.then(() => postMessage({ pronto: true }), (e) => postMessage({ falhou: String(e) }));

// ---------- A foto e as regiões dela ----------

/** A foto e as metades dela: reduzir aos poucos não deixa a letra fina sumir. */
function niveis(pontos, l, a) {
  const ns = [{ d: pontos, l, a }];
  while (Math.min(ns.at(-1).l, ns.at(-1).a) > 200 && ns.length < 5) {
    const { d, l: L, a: A } = ns.at(-1), nl = L >> 1, na = A >> 1, n = new Uint8ClampedArray(nl * na * 4);
    for (let y = 0; y < na; y++) for (let x = 0; x < nl; x++) { const i = (y * 2 * L + x * 2) * 4, j = (y * nl + x) * 4; for (let c = 0; c < 3; c++) n[j + c] = (d[i + c] + d[i + 4 + c] + d[i + L * 4 + c] + d[i + L * 4 + 4 + c] + 2) >> 2; }
    ns.push({ d: n, l: nl, a: na });
  }
  return ns;
}

/**
 * Recorta um retângulo da foto, torto ou não, direto no formato do modelo. `r` tem o canto
 * (x, y), a direção da linha (cos, sen) e o tamanho (l, a) em pontos da foto.
 */
function recortar(ns, r, l, a, { media, desvio, largura = l }) {
  const ex = r.l / l, ey = r.a / a, n = ns[Math.max(0, Math.min(ns.length - 1, Math.floor(Math.log2(Math.max(ex, ey)) + 0.35)))], k = n.l / ns[0].l;
  const t = new Float32Array(3 * largura * a), plano = largura * a;
  const ux = r.cos * ex * k, uy = r.sen * ex * k, vx = -r.sen * ey * k, vy = r.cos * ey * k;
  for (let y = 0; y < a; y++) {
    for (let x = 0; x < l; x++) {
      const px = Math.max(0, Math.min(n.l - 1.001, r.x * k + (x + 0.5) * ux + (y + 0.5) * vx - 0.5)), py = Math.max(0, Math.min(n.a - 1.001, r.y * k + (x + 0.5) * uy + (y + 0.5) * vy - 0.5));
      const ix = px | 0, iy = py | 0, fx = px - ix, fy = py - iy, i = (iy * n.l + ix) * 4, j = i + n.l * 4, o = y * largura + x;
      for (let c = 0; c < 3; c++) {
        const v = (n.d[i + c] * (1 - fx) + n.d[i + 4 + c] * fx) * (1 - fy) + (n.d[j + c] * (1 - fx) + n.d[j + 4 + c] * fx) * fy;
        t[(2 - c) * plano + o] = (v / 255 - media[2 - c]) / desvio[2 - c]; // os modelos querem azul, verde, vermelho
      }
    }
  }
  return new ort.Tensor('float32', t, [1, 3, a, largura]);
}

/** Um retângulo dito dentro de outro volta para os pontos da foto. */
const dentroDe = (r, q) => ({ x: r.x + q.x * r.cos - q.y * r.sen, y: r.y + q.x * r.sen + q.y * r.cos, cos: r.cos * q.cos - r.sen * q.sen, sen: r.sen * q.cos + r.cos * q.sen, l: q.l, a: q.a });
const canto = (r, x, y) => [r.x + x * r.cos - y * r.sen, r.y + x * r.sen + y * r.cos];
const meiaVolta = (r) => { const [x, y] = canto(r, r.l, r.a); return { ...r, x, y, cos: -r.cos, sen: -r.sen }; };

// ---------- Achar o texto ----------

/** O menor retângulo que cobre os pontos (a casca deles, girando por cada lado). */
function menorRetangulo(ps) {
  ps.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const meia = (lista) => { const c = []; for (const p of lista) { while (c.length > 1 && (c.at(-1)[0] - c.at(-2)[0]) * (p[1] - c.at(-2)[1]) - (c.at(-1)[1] - c.at(-2)[1]) * (p[0] - c.at(-2)[0]) <= 0) c.pop(); c.push(p); } return c.slice(0, -1); };
  const casca = [...meia(ps), ...meia([...ps].reverse())];
  let melhor = null;
  for (let i = 0; i < casca.length; i++) {
    const a = casca[i], b = casca[(i + 1) % casca.length], n = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (!n) continue;
    let cos = (b[0] - a[0]) / n, sen = (b[1] - a[1]) / n, x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
    for (const [x, y] of casca) { const u = x * cos + y * sen, v = y * cos - x * sen; if (u < x0) x0 = u; if (u > x1) x1 = u; if (v < y0) y0 = v; if (v > y1) y1 = v; }
    const l = x1 - x0, alt = y1 - y0;
    if (melhor && l * alt >= melhor.l * melhor.a) continue;
    melhor = { x: x0 * cos - y0 * sen, y: x0 * sen + y0 * cos, cos, sen, l, a: alt };
  }
  return melhor;
}

/** Vira o retângulo para a linha correr da esquerda para a direita, no lado comprido. */
function emPe(r) {
  let q = r;
  const vira = (p) => { const [x, y] = canto(p, 0, p.a); return { x, y, cos: p.sen, sen: -p.cos, l: p.a, a: p.l }; };
  // quase quadrado (um número sozinho) segue a direção mais perto da horizontal
  if (q.a > q.l * 1.3 || (q.a > q.l / 1.3 && Math.abs(q.sen) > 0.707)) q = vira(q);
  return q.cos < -0.0001 || (Math.abs(q.cos) <= 0.0001 && q.sen < 0) ? meiaVolta(q) : q;
}

async function achar(m, ns, reg, l, a) {
  const L = Math.max(32, Math.round(l / 32) * 32), A = Math.max(32, Math.round(a / 32) * 32);
  const s = (await m.achar.run({ [m.achar.inputNames[0]]: recortar(ns, reg, L, A, { media: [0.406, 0.456, 0.485], desvio: [0.225, 0.224, 0.229] }) }))[m.achar.outputNames[0]];
  const p = s.data, visto = new Uint8Array(L * A), fila = new Int32Array(L * A), ex = reg.l / L, ey = reg.a / A, achados = [];
  for (let i = 0; i < p.length; i++) {
    if (visto[i] || p[i] < 0.25) continue;
    let fim = 1, soma = 0;
    fila[0] = i; visto[i] = 1;
    const linhas = new Map();
    for (let k = 0; k < fim; k++) {
      const j = fila[k], x = j % L, y = (j - x) / L, f = linhas.get(y);
      soma += p[j];
      if (!f) linhas.set(y, [x, x]); else if (x < f[0]) f[0] = x; else if (x > f[1]) f[1] = x;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const nx = x + dx, ny = y + dy, n = ny * L + nx; if (nx >= 0 && nx < L && ny >= 0 && ny < A && !visto[n] && p[n] >= 0.25) { visto[n] = 1; fila[fim++] = n; } }
    }
    if (fim < 12 || soma / fim < 0.45) continue;
    const r = menorRetangulo([...linhas].flatMap(([y, [x0, x1]]) => [[x0 * ex, y * ey], [(x1 + 1) * ex, y * ey], [x0 * ex, (y + 1) * ey], [(x1 + 1) * ex, (y + 1) * ey]]));
    if (!r || Math.min(r.l / ex, r.a / ey) < 3) continue;
    // o modelo marca o miolo da linha: cresce para pegar a letra inteira
    const d = (r.l * r.a * 1.45) / (2 * (r.l + r.a)), [x, y] = canto(r, -d, -d);
    achados.push(emPe({ ...r, x, y, l: r.l + 2 * d, a: r.a + 2 * d }));
  }
  return achados;
}

/** Palavras da mesma linha que o modelo separou viram um pedaço só: o leitor acerta mais com a frase inteira. */
function colar(caixas) {
  let cs = caixas.filter((c) => Math.abs(c.sen) < 0.35).sort((a, b) => a.x - b.x); // o resto é risco do papel, QR Code ou escrita de lado
  for (let mudou = true; mudou;) {
    mudou = false;
    fora: for (const a of cs) {
      for (const b of cs) {
        if (a === b || b.x < a.x) continue;
        const menor = Math.min(a.a, b.a), maior = Math.max(a.a, b.a), [fx, fy] = canto(a, a.l, a.a / 2), [ix, iy] = canto(b, 0, b.a / 2), [bx, by] = canto(b, b.l, b.a / 2), [ax, ay] = canto(a, 0, a.a / 2);
        if (menor < maior * 0.6 || ix - fx > menor * 0.9 || ix - fx < -menor * 0.7) continue;
        // a altura do encontro, seguindo o lado mais comprido dos dois
        const g = a.l > b.l ? a : b, inc = g.sen / g.cos;
        if (Math.abs(fy + (ix - fx) * inc - iy) > menor * 0.35) continue;
        const l = Math.hypot(bx - ax, by - ay), cos = (bx - ax) / l, sen = (by - ay) / l, alt = maior * 1.05;
        cs = cs.filter((c) => c !== a && c !== b);
        cs.push({ x: ax + (sen * alt) / 2, y: ay - (cos * alt) / 2, cos, sen, l, a: alt });
        mudou = true;
        break fora;
      }
    }
  }
  return cs;
}

// ---------- Ler cada linha ----------

async function ler(m, ns, r, modelo = m.ler) {
  const l = Math.max(16, Math.min(2400, Math.round((48 * r.l) / r.a))), largura = Math.max(192, Math.ceil(l / 64) * 64);
  const s = (await modelo.run({ [modelo.inputNames[0]]: recortar(ns, r, l, 48, { media: [0.5, 0.5, 0.5], desvio: [0.5, 0.5, 0.5], largura }) }))[modelo.outputNames[0]];
  const [, passos, n] = s.dims, p = s.data;
  const achadas = [];
  let soma = 0, quantas = 0, antes = 0;
  for (let i = 0; i < passos; i++) {
    let c = 0, v = -1;
    for (let j = 0; j < n; j++) if (p[i * n + j] > v) { v = p[i * n + j]; c = j; }
    if (c && c !== antes) { achadas.push([m.letras[c], i]); soma += v; quantas++; }
    antes = c;
  }
  // colunas vizinhas da tabela saem grudadas (1,00UN5,18): um vão bem maior que o das letras é espaço
  const vaos = achadas.slice(1).map(([, i], k) => i - achadas[k][1]).sort((a, b) => a - b), largo = Math.max(7, (vaos[vaos.length >> 1] || 0) * 2.3);
  const t = achadas.reduce((s, [x, i], k) => s + (k && i - achadas[k - 1][1] >= largo && x !== ' ' && achadas[k - 1][0] !== ' ' ? ' ' : '') + x, '');
  return { t: t.trim(), certeza: quantas ? soma / quantas : 0 };
}

const mediana = (ps) => { const o = ps.sort((a, b) => a[0] - b[0]), meio = o.reduce((s, x) => s + x[1], 0) / 2; let s = 0; for (const [v, peso] of o) { s += peso; if (s >= meio) return v; } return 0; };

/** O pedaço da foto onde está o texto, já girado para as linhas ficarem de pé. */
function enquadrar(caixas, largura, altura) {
  const ang = mediana(caixas.map((c) => [Math.atan2(c.sen, c.cos), c.l])), cos = Math.cos(ang), sen = Math.sin(ang);
  const us = [], vs = [];
  for (const c of caixas) for (const [x, y] of [canto(c, 0, 0), canto(c, c.l, 0), canto(c, 0, c.a), canto(c, c.l, c.a)]) { us.push(x * cos + y * sen); vs.push(y * cos - x * sen); }
  const folga = mediana(caixas.map((c) => [c.a, 1])) * 1.5, x0 = Math.min(...us) - folga, y0 = Math.min(...vs) - folga;
  return { x: x0 * cos - y0 * sen, y: x0 * sen + y0 * cos, cos, sen, l: Math.min(Math.hypot(largura, altura), Math.max(...us) + folga - x0), a: Math.min(Math.hypot(largura, altura), Math.max(...vs) + folga - y0) };
}

const LETRA = 32; // altura da linha em que o modelo acha melhor: maior, ele separa as palavras; menor, ele gruda as linhas

/** Linhas do rodapé que não entram no lançamento: não vale gastar tempo com elas. */
const SEM_RELER = /consulte|protocolo|fazenda|tribut|autoriza[cç]|\d{4} \d{4} \d{4}|^[-=_. ]+$/i;

async function lerFoto({ id, pontos, largura, altura }) {
  const m = await pronto, ns = niveis(pontos, largura, altura), inteira = { x: 0, y: 0, cos: 1, sen: 0, l: largura, a: altura };
  const andar = (p) => postMessage({ id, andou: p });
  // 1. uma olhada rápida na foto inteira: onde está o papel e para que lado correm as linhas
  const e = Math.min(1, 1120 / Math.max(largura, altura));
  const vistas = await achar(m, ns, inteira, largura * e, altura * e);
  if (!vistas.length) return [];
  andar(0.08);
  // 2. de perto, só o papel
  let reg = enquadrar(vistas, largura, altura);
  const perto = Math.min(2.2, LETRA / mediana(vistas.map((c) => [c.a, c.l])), Math.sqrt(2.2e6 / (reg.l * reg.a)), 2880 / Math.max(reg.l, reg.a));
  let caixas = colar(await achar(m, ns, reg, reg.l * perto, reg.a * perto));
  andar(0.2);
  // 3. de cabeça para baixo? as linhas mais compridas dizem
  const amostra = [...caixas].sort((a, b) => b.l / b.a - a.l / a.a).slice(0, 5), media = async (lado) => { let s = 0; for (const c of amostra) s += (await ler(m, ns, lado(dentroDe(reg, c)))).certeza; return s / (amostra.length || 1); };
  const normal = await media((r) => r);
  if (normal < 0.85 && await media(meiaVolta) > normal + 0.05) {
    const { l, a } = reg;
    reg = meiaVolta(reg);
    caixas = caixas.map((c) => { const q = meiaVolta(c); return { ...q, x: l - q.x, y: a - q.y, cos: -q.cos, sen: -q.sen }; });
  }
  // 4. linha por linha
  const linhas = [];
  const maior = await atento;
  for (const [i, c] of caixas.entries()) {
    let { t, certeza } = await ler(m, ns, dentroDe(reg, c));
    if (maior && certeza < 0.97 && t.length > 1 && !SEM_RELER.test(t)) {
      const outra = await ler(m, ns, dentroDe(reg, c), maior);
      if (outra.certeza > Math.max(0.6, certeza - 0.1)) ({ t, certeza } = outra);
    }
    if (t && certeza > 0.5) { const [x, y] = canto(c, c.l / 2, c.a / 2); linhas.push({ t, conf: Math.round(Math.max(0, Math.min(1, (certeza - 0.5) * 2)) * 100), x0: x - c.l / 2, x1: x + c.l / 2, y, h: c.a, inc: c.sen / c.cos }); }
    andar(0.25 + (0.75 * (i + 1)) / caixas.length);
  }
  return linhas;
}

onmessage = async ({ data }) => {
  try { postMessage({ id: data.id, linhas: await lerFoto(data) }); } catch (e) { postMessage({ id: data.id, erro: String(e?.stack || e) }); }
};
