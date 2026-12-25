// Logos das empresas (assets/marcas) e das ações dos Estados Unidos (assets/acoes), a partir de
// coleções abertas de logos oficiais, sem redesenhar nada: o desenho só é recortado rente,
// centrado e posto no mesmo tamanho visual. Uso (precisa do playwright):
//   node tools/gerar-marcas.cjs <pasta com simple-icons-16, simple-icons-13, simple-icons-9, iconify-logos, us-stock-logos e b3> [marcas|acoes]
// Fontes: npm simple-icons 16.41.0, 13.0.0 e 9.0.0 (CC0), @iconify-json/logos (CC0), us-stock-logos
// (ferramenta MIT) e os logos que a brapi.dev devolve com cada papel da B3 (b3/<código>.svg).
// Os que não estiverem nessas coleções entram em tools/marcas/<id>.(svg|png), com a origem em
// tools/marcas/ORIGENS.md. As marcas são dos donos delas.
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');
const [PASTA, SO] = process.argv.slice(2);

// id em app/js/motor/marcas.js → de onde vem: "acao:UBER", "si:netflix" (a mais nova que tiver),
// "si:x#cor" (outra cor oficial) ou "ic:google-gemini" (colorido)
const MARCAS = JSON.parse(fs.readFileSync(path.join(__dirname, 'marcas.json'), 'utf8'));
const LADO = 96, LADO_ACAO = 72;

const svgComTamanho = (svg) => {
  // os da B3 só têm largura e altura: sem viewBox, aumentar deixaria o desenho num canto
  const caixa = svg.match(/viewBox="([^"]+)"/)?.[1] || `0 0 ${svg.match(/width="([\d.]+)/)[1]} ${svg.match(/height="([\d.]+)/)[1]}`;
  const [, , w, h] = caixa.split(/[ ,]+/).map(Number), k = 768 / Math.max(w, h);
  return svg.replace(/<svg([^>]*)>/, (m, a) => `<svg${a.replace(/\s(width|height|viewBox)="[^"]*"/g, '')} viewBox="${caixa}" width="${w * k}" height="${h * k}">`)
    .replace(/<svg(?![^>]*xmlns=)/, '<svg xmlns="http://www.w3.org/2000/svg"');
};
const dado = (tipo, b) => `data:image/${tipo};base64,${Buffer.from(b).toString('base64')}`;

function simples(nome, cor) {
  for (const v of ['16', '13', '9']) {
    const raiz = path.join(PASTA, `simple-icons-${v}`), arq = path.join(raiz, 'icons', `${nome}.svg`);
    if (!fs.existsSync(arq)) continue;
    const svg = fs.readFileSync(arq, 'utf8');
    const lista = JSON.parse(fs.readFileSync(['data', '_data'].map((d) => path.join(raiz, d, 'simple-icons.json')).find(fs.existsSync), 'utf8'));
    const titulo = svg.match(/<title>(.*?)<\/title>/)[1].replace(/&amp;/g, '&').replace(/&#39;/g, "'");
    const hex = cor || (lista.icons || lista).find((x) => x.title === titulo)?.hex;
    if (!hex) throw new Error(`sem cor: ${nome}`);
    return dado('svg+xml', svgComTamanho(svg.replace('<svg ', `<svg fill="#${hex}" `)));
  }
  throw new Error(`não achei ${nome}`);
}
let colecao;
function colorido(nome) {
  colecao ||= JSON.parse(fs.readFileSync(path.join(PASTA, 'iconify-logos/icons.json'), 'utf8'));
  const x = colecao.icons[nome];
  if (!x) throw new Error(`não achei ${nome}`);
  return dado('svg+xml', svgComTamanho(`<svg viewBox="0 0 ${x.width || colecao.width || 256} ${x.height || colecao.height || 256}">${x.body}</svg>`));
}
// o quadrado da B3 já vem com o fundo da marca e enche o círculo
const daB3 = (c) => dado('svg+xml', svgComTamanho(fs.readFileSync(path.join(PASTA, 'b3', `${c}.svg`), 'utf8')));
const daAcao = (c) => dado('png', fs.readFileSync(path.join(PASTA, 'us-stock-logos/dist/png', `${c}.png`)));
function daqui(id) {
  for (const t of ['svg', 'png', 'webp', 'jpg']) {
    const arq = path.join(__dirname, 'marcas', `${id}.${t}`);
    if (fs.existsSync(arq)) return t === 'svg' ? dado('svg+xml', svgComTamanho(fs.readFileSync(arq, 'utf8'))) : dado(t === 'jpg' ? 'jpeg' : t, fs.readFileSync(arq));
  }
  throw new Error(`falta tools/marcas/${id}`);
}
function fonte(id, de) {
  const [tipo, nome] = de.split(':');
  if (tipo === 'si') { const [n, cor] = nome.split('#'); return simples(n, cor); }
  return tipo === 'ic' ? colorido(nome) : tipo === 'acao' ? daAcao(nome) : tipo === 'b3' ? daB3(nome) : daqui(id);
}

// "aqui:" e "cheia:" vêm de tools/marcas; a cheia já traz o próprio fundo, como as da B3
const ehCheia = (de) => /^(?:b3|cheia):/.test(de);

/** No navegador: tira a margem, iguala a área pintada e devolve webp. */
async function preparar([src, lado, cheia]) {
  const img = new Image(); img.src = src; await img.decode();
  if (cheia) {
    const q = document.createElement('canvas'); q.width = q.height = lado;
    const gq = q.getContext('2d'); gq.imageSmoothingQuality = 'high'; gq.drawImage(img, 0, 0, lado, lado);
    return { url: q.toDataURL('image/webp', .86), claro: false };
  }
  const c = document.createElement('canvas'); c.width = img.width; c.height = img.height;
  const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(img, 0, 0);
  const { data: d, width: L, height: A } = g.getImageData(0, 0, c.width, c.height);
  let x0 = L, y0 = A, x1 = -1, y1 = -1, tinta = 0, luz = 0;
  for (let y = 0; y < A; y++) for (let x = 0; x < L; x++) {
    const i = (y * L + x) * 4, a = d[i + 3] / 255;
    if (a < .05) continue;
    x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
    tinta += a; luz += a * (d[i] * .299 + d[i + 1] * .587 + d[i + 2] * .114);
  }
  if (x1 < 0) return null;
  const w = x1 - x0 + 1, h = y1 - y0 + 1, cheio = tinta / (w * h);
  // um quadrado cheio parece maior que um desenho vazado do mesmo tamanho: encolhe até 14%
  const alvo = lado * (Math.max(w, h) / Math.min(w, h) < 1.25 && cheio > .8 ? .86 : 1);
  const k = Math.min(alvo / w, alvo / h);
  const s = document.createElement('canvas'); s.width = s.height = lado;
  const gs = s.getContext('2d'); gs.imageSmoothingQuality = 'high';
  gs.drawImage(c, x0, y0, w, h, (lado - w * k) / 2, (lado - h * k) / 2, w * k, h * k);
  return { url: s.toDataURL('image/webp', .86), claro: luz / tinta > 225 };
}

(async () => {
  const b = await chromium.launch(), p = await b.newPage();
  const raiz = path.resolve(__dirname, '..');
  const gravar = async (arq, src, lado = LADO, cheia = false) => {
    const r = await p.evaluate(preparar, [src, lado, cheia]);
    if (!r) return null;
    fs.writeFileSync(arq, Buffer.from(r.url.split(',')[1], 'base64'));
    return r;
  };
  /** app/js/dados/logos-lista.js: o app só pede a imagem que existe. */
  const guardarLista = (nome, ids) => {
    const arq = path.join(raiz, 'app/js/dados/logos-lista.js'), antes = fs.existsSync(arq) ? fs.readFileSync(arq, 'utf8') : '';
    const outras = antes.split('\n').filter((l) => l.startsWith('export') && !l.startsWith(`export const ${nome} `));
    fs.writeFileSync(arq, ['// Gerado por tools/gerar-marcas.cjs: os logos que existem em assets/marcas e assets/acoes.', ...outras, `export const ${nome} = '${ids.sort().join(' ')}';`, ''].join('\n'));
  };
  if (SO !== 'acoes') {
    const pasta = path.join(raiz, 'assets/marcas'); fs.rmSync(pasta, { recursive: true, force: true }); fs.mkdirSync(pasta, { recursive: true });
    for (const [id, de] of Object.entries(MARCAS)) {
      let src;
      try { src = fonte(id, de); } catch (e) { console.warn(`${id}: ${e.message}`); process.exitCode = 1; continue; }
      const r = await gravar(path.join(pasta, `${id}.webp`), src, LADO, ehCheia(de));
      if (!r || r.claro) console.warn(`${id}: ${r ? 'clara demais para o fundo' : 'vazia'}`);
    }
    guardarLista('CHEIAS', Object.keys(MARCAS).filter((id) => ehCheia(MARCAS[id])));
    guardarLista('MARCAS', fs.readdirSync(pasta).map((f) => f.replace('.webp', '')));
  }
  if (SO !== 'marcas') {
    const pasta = path.join(raiz, 'assets/acoes'); fs.rmSync(pasta, { recursive: true, force: true }); fs.mkdirSync(pasta, { recursive: true });
    const origem = path.join(PASTA, 'us-stock-logos/dist/png');
    const codigos = [...new Set([...fs.readFileSync(path.join(raiz, 'app/listas/bolsa-eua.txt'), 'utf8').split('\n').map((l) => l.split('|')[1]),
      ...fs.readFileSync(path.join(raiz, 'app/js/motor/bolsa-eua.js'), 'utf8').match(/[A-Z.]{1,5}(?=: ['"])/g)])].filter(Boolean);
    const outro = { GOOGL: 'GOOG', 'BRK.B': 'BRK-B', FOXA: 'FOX' };
    const tem = [];
    for (const c of codigos) {
      const arq = [c, outro[c], c.replace('.', '-')].filter(Boolean).map((x) => path.join(origem, `${x}.png`)).find(fs.existsSync);
      if (!arq) continue;
      const r = await gravar(path.join(pasta, `${c}.webp`), dado('png', fs.readFileSync(arq)), LADO_ACAO);
      if (r?.claro) fs.unlinkSync(path.join(pasta, `${c}.webp`)); // branca sobre branco não se vê: fica o código
      else if (r) tem.push(c);
    }
    guardarLista('EUA', tem);
    console.log(`${tem.length} de ${codigos.length} ações com logo`);
  }
  await b.close();
})();
