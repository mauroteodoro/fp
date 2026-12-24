// Logos dos bancos para as listas: PNG sem fundo, só a marca, a partir das artes oficiais
// (simple-icons, ícone oficial do Open Finance e os SVGs de assets/cartoes). Nada é redesenhado.
// Depois, rodar tools/igualar-logos.cjs, que deixa todos com o mesmo tamanho visual.
// Uso: node tools/gerar-logos.cjs <pasta com node_modules de simple-icons> (precisa do playwright)
const { chromium } = require('playwright');
const fs = require('fs');
const [NPM] = process.argv.slice(2);
const ler = (p) => fs.readFileSync(p, 'utf8');
const si = (nome, cor) => ler(`${NPM}/simple-icons/package/icons/${nome}.svg`).replace('<svg ', `<svg fill="${cor}" `);
const semBranco = (s) => s.replace(/<(rect|path)[^>]*fill="#fff"[^>]*\/>/gi, '');
const dentro = (svg) => svg.slice(svg.indexOf('>', svg.indexOf('<svg')) + 1, svg.lastIndexOf('</svg>'));
const simbolo = ler('tools/bradesco-logo.svg').match(/<path[^>]*\/>/g).filter((p) => {
  const [x, y] = p.match(/\sd="M\s*([\d.]+)[ ,]+([\d.]+)/).slice(1).map(Number); return x < 30 && y < 33;
}).join('');
const LOGOS = {
  bradesco: `<svg viewBox="0 0 30 29" fill="#cc092f">${simbolo.replace(/fill="[^"]*"/g, '')}</svg>`,
  caixa: ler('assets/cartoes/caixa-x.svg').replace('fill="#fff"', 'fill="#005ca9"'),
  nubank: si('nubank', '#820ad1'),
  picpay: si('picpay', '#21c25e'),
  revolut: si('revolut', '#111111'),
  original: semBranco(ler('assets/bancos/icones/original.svg')),
  pagbank: semBranco(ler('assets/bancos/icones/pagbank.svg')),
  btg: ler('assets/bancos/icones/btg.svg').replace(/<rect[^>]*\/>/, '').replace('viewBox="0 0 512 512"', 'viewBox="90 90 332 332"').replace('fill="white"', 'fill="#195AB4"'),
  pan: ler('assets/bancos/icones/pan.svg'), neon: ler('assets/bancos/icones/neon.svg'),
  agibank: ler('assets/bancos/icones/agibank.svg'), bmg: ler('assets/bancos/icones/bmg.svg'),
  // BB: o símbolo sem o fundo amarelo; C6: o "C6"; XP: as letras do quadrado oficial
  bb: ler('assets/bancos/icones/bb.svg').replace(/<rect[^>]*\/>/, ''),
  c6: ler('assets/bancos/icones/c6.svg'),
  xp: ler('assets/bancos/icones/xp.svg'),
};
// estes já existem sem fundo: só são recortados rente e centrados
const PRONTOS = { next: 'assets/bancos/icones/next.png', rico: 'assets/bancos/icones/rico.png', mp: 'assets/bancos/transparente/mp.png', santander: 'assets/bancos/transparente/santander.png', inter: 'assets/bancos/icones/inter.png' };

(async () => {
  const b = await chromium.launch(); const p = await b.newPage();
  fs.mkdirSync('assets/bancos/logos', { recursive: true });
  const fontes = { ...Object.fromEntries(Object.entries(LOGOS).map(([k, s]) => [k, `data:image/svg+xml;base64,${Buffer.from(s.includes('xmlns=') ? s : s.replace('<svg', '<svg xmlns="http://www.w3.org/2000/svg"')).toString('base64')}`])),
    ...Object.fromEntries(Object.entries(PRONTOS).map(([k, f]) => [k, `data:image/png;base64,${fs.readFileSync(f).toString('base64')}`])) };
  for (const [id, src] of Object.entries(fontes)) {
    const url = await p.evaluate(async ([id, src]) => {
      const img = new Image();
      // SVG sem tamanho próprio é desenhado grande
      if (src.startsWith('data:image/svg')) {
        const t = atob(src.split(',')[1]); const vb = t.match(/viewBox="([^"]+)"/)[1].split(/[ ,]+/).map(Number);
        const k = 1024 / Math.max(vb[2], vb[3]);
        src = 'data:image/svg+xml;base64,' + btoa(t.replace(/<svg([^>]*)>/, (m, a) => `<svg${a.replace(/\s(width|height)="[^"]*"/g, '')} width="${vb[2] * k}" height="${vb[3] * k}">`));
      }
      img.src = src; await img.decode();
      const c = document.createElement('canvas'); c.width = img.width; c.height = img.height;
      const g = c.getContext('2d'); g.drawImage(img, 0, 0);
      const d = g.getImageData(0, 0, c.width, c.height);
      // o ícone do Inter é a marca laranja sobre creme: sai o creme, fica a marca
      if (id === 'inter') {
        const f = [d.data[(c.width * 20 + c.width / 2 | 0) * 4], d.data[(c.width * 20 + c.width / 2 | 0) * 4 + 1], d.data[(c.width * 20 + c.width / 2 | 0) * 4 + 2]];
        for (let i = 0; i < d.data.length; i += 4) {
          const a = Math.max(0, Math.min(1, (f[2] - d.data[i + 2]) / (f[2] - 8)));
          d.data[i] = 234; d.data[i + 1] = 113; d.data[i + 2] = 0; d.data[i + 3] = a < .12 ? 0 : Math.round(a * d.data[i + 3]);
        }
        g.putImageData(d, 0, 0);
      }
      // next e Rico vêm do ícone oficial do app: sai o fundo, fica a marca
      if (id === 'next' || id === 'rico') {
        for (let i = 0; i < d.data.length; i += 4) {
          const a = id === 'next' ? (225 - d.data[i + 1]) / 150 : (d.data[i] - 25) / 220;
          if (id === 'rico') { d.data[i] = 255; d.data[i + 1] = 82; d.data[i + 2] = 0; } else { d.data[i] = 39; d.data[i + 1] = 36; d.data[i + 2] = 48; }
          d.data[i + 3] = a < .08 ? 0 : Math.round(Math.min(1, a) * 255);
        }
        g.putImageData(d, 0, 0);
      }
      // XP: o que é branco dentro do quadrado são as letras
      if (id === 'xp') {
        for (let i = 0; i < d.data.length; i += 4) {
          const a = Math.max(0, d.data[i] - 19) / 236 * d.data[i + 3];
          d.data[i] = d.data[i + 1] = d.data[i + 2] = 19; d.data[i + 3] = Math.round(a);
        }
        g.putImageData(d, 0, 0);
      }
      let x0 = c.width, y0 = c.height, x1 = 0, y1 = 0;
      for (let y = 0; y < c.height; y++) for (let x = 0; x < c.width; x++) if (d.data[(y * c.width + x) * 4 + 3] > 12) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
      const s = document.createElement('canvas'); s.width = s.height = 256;
      const k = 250 / Math.max(x1 - x0 + 1, y1 - y0 + 1); const w = (x1 - x0 + 1) * k, h = (y1 - y0 + 1) * k;
      const gs = s.getContext('2d'); gs.imageSmoothingQuality = 'high';
      gs.drawImage(c, x0, y0, x1 - x0 + 1, y1 - y0 + 1, (256 - w) / 2, (256 - h) / 2, w, h);
      return s.toDataURL('image/png');
    }, [id, src]);
    fs.writeFileSync(`assets/bancos/logos/${id}.png`, Buffer.from(url.split(',')[1], 'base64'));
  }
  // Itaú: o círculo laranja com "itaú" em branco (pedido dele), a partir da arte oficial
  const itau = await p.evaluate(async (src) => {
    const img = new Image(); img.src = src; await img.decode();
    const c = document.createElement('canvas'); c.width = c.height = 256;
    const g = c.getContext('2d'); g.imageSmoothingQuality = 'high';
    g.drawImage(img, 0, 0); const [r, gr, bl] = g.getImageData(12, 12, 1, 1).data; g.clearRect(0, 0, 256, 256);
    g.beginPath(); g.arc(128, 128, 128, 0, 2 * Math.PI); g.clip();
    g.fillStyle = `rgb(${r},${gr},${bl})`; g.fillRect(0, 0, 256, 256);
    g.drawImage(img, 18, 18, 220, 220);
    return c.toDataURL('image/png');
  }, `data:image/png;base64,${fs.readFileSync('assets/bancos/itau.png').toString('base64')}`);
  fs.writeFileSync('assets/bancos/logos/itau.png', Buffer.from(itau.split(',')[1], 'base64'));
  await b.close();
})();
