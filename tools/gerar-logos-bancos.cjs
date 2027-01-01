// Logos dos bancos que vieram da lista do Banco Central (25/12/2026): a arte oficial que cada
// instituição publica no Open Finance (ou no site dela), pelo pacote npm logos-bancos-br, que
// guarda a origem de cada arquivo pelo ISPB. Nada é redesenhado: só sai o fundo, e a marca que
// é branca sobre uma cor fica dentro do círculo dessa cor, como a do Itaú.
// Uso: node tools/gerar-logos-bancos.cjs <pasta com logos-bancos-br e simple-icons extraídos> [ids]
// Depois, rodar tools/igualar-logos.cjs (precisa do playwright).
const { chromium } = require('playwright');
const fs = require('fs');
// Com --cartao sai a versão do cartão neutro (assets/cartoes/neutro/): maior, rente à marca, sem
// círculo atrás (o cartão já é da cor dele) e, nas marcas de uma cor só, toda branca.
const CARTAO = process.argv.includes('--cartao');
const [PACOTES, ...SO] = process.argv.slice(2).filter((a) => a !== '--cartao');
const BRANCAS = 'agora atacadao banese banestes bnb brb bv carrefour credsystem crefisa digimais genial magalupay mercantil midway omni pagueveloz realize sisprime sofisa unicred efi safra'.split(' ');
const L = `${PACOTES}/logos-bancos-br/package/logos`;
// `corte`: só o símbolo, sem o nome ao lado [x0, y0, x1, y1] (de 0 a 1 da marca já sem fundo);
// `circulo`: a cor do fundo da própria arte, e quanto do círculo a marca ocupa.
// SEM_BRANCO: sai todo o branco, também o de dentro das letras (a arte veio num quadro branco);
// `recorte`: a arte ocupa o círculo inteiro.
const SEM_BRANCO = { semBranco: true };
const BANCOS = {
  sicoob: ['02038232'], sicredi: ['01181521'], unicred: ['00315557', SEM_BRANCO], cresol: ['10398952'],
  ailos: ['05463212', { corte: [0, 0, .335, 1] }], sisprime: ['02398976'],
  banrisul: ['92702067'], brb: ['00000208'], banestes: ['28127603'], banese: ['13009717'], banpara: ['04913711', { corte: [0, 0, 1, .58] }],
  basa: ['04902979', { circulo: 0.62, fundo: '#fff' }], bnb: ['07237373'],
  bv: ['01858774', SEM_BRANCO], safra: ['58160789', SEM_BRANCO], daycoval: ['62232889', { circulo: 0.62 }], sofisa: ['60889128', SEM_BRANCO],
  mercantil: ['17184037'], digio: ['27098060'], crefisa: ['61033106', SEM_BRANCO], bs2: ['71027866', { circulo: 0.74 }],
  parana: ['14388334'], bari: ['00556603', { circulo: 0.76 }], senff: ['11970623'], tribanco: ['17351180'],
  genial: ['45246410'], digimais: ['92874270', { corte: [.28, 0, 1, 1] }], semear: ['00795423', { corte: [0, 0, .25, 1] }], omni: ['60850229'],
  '99pay': ['24313102', { circulo: 0.78 }], ifood: ['19468242', { circulo: 0.8 }], recargapay: ['11275560'],
  ngcash: ['40710595', { circulo: 0.7 }], mb: ['11351086'], magalupay: ['13884775', { ...SEM_BRANCO, corte: [0, 0, 1, .62] }], casasbahia: ['30723871'],
  stone: ['16501555'], infinitepay: ['18189547'], sumup: ['37241230'], cora: ['37880206', { circulo: 0.62 }],
  efi: ['09089356'], asaas: ['19540550', { circulo: 0.62 }], pagueveloz: ['03816413', { corte: [0, 0, 1, .68] }],
  atacadao: ['08357240'], midway: ['09464032'], realize: ['27351731'], pefisa: ['43180355', { circulo: 0.7 }],
  credsystem: ['39664698'], warren: ['62287735', { recorte: true, ...(CARTAO && { letra: true, corte: [.2, .2, .8, .8] }) }], agora: ['74014747', SEM_BRANCO],
  // só o símbolo, nas cores que as próprias marcas usam
  wise: ['si:wise', { cor: '#163300', fundo: '#9fe870', circulo: 0.56 }],
  carrefour: ['si:carrefour', { cor: '#1e5bc6' }], shopee: ['38372267'],
};

(async () => {
  const b = await chromium.launch(); const p = await b.newPage();
  for (const [id, [origem, op = {}]] of Object.entries(BANCOS)) {
    if (SO.length && !SO.includes(id)) continue;
    let arq, dados;
    if (origem.startsWith('si:')) dados = Buffer.from(fs.readFileSync(`${PACOTES}/simple-icons/package/icons/${origem.slice(3)}.svg`, 'utf8').replace('<svg ', `<svg fill="${op.cor}" width="1024" height="1024" `));
    else { arq = `${L}/svg/${origem}.svg`; if (!fs.existsSync(arq)) arq = `${L}/png/${origem}.png`; dados = fs.readFileSync(arq); }
    const tipo = arq?.endsWith('.png') ? 'png' : 'svg+xml';
    const [url, cor] = await p.evaluate(async ([src, op]) => {
      const img = new Image(); img.src = src; await img.decode();
      const k = 1024 / Math.max(img.naturalWidth, img.naturalHeight), W = Math.round(img.naturalWidth * k), H = Math.round(img.naturalHeight * k);
      const c = document.createElement('canvas'); c.width = W; c.height = H;
      const g = c.getContext('2d', { willReadFrequently: true }); g.imageSmoothingQuality = 'high'; g.drawImage(img, 0, 0, W, H);
      const d = g.getImageData(0, 0, W, H), a = d.data;
      const em = (x, y) => (y * W + x) * 4;
      // o fundo é a cor que encosta no meio das quatro bordas
      const bordas = [[W >> 1, 4], [W >> 1, H - 5], [4, H >> 1], [W - 5, H >> 1]].map(([x, y]) => [...a.slice(em(x, y), em(x, y) + 4)]);
      const [r, v, z] = bordas[0];
      const cheio = bordas.every((q) => q[3] > 250 && Math.hypot(q[0] - r, q[1] - v, q[2] - z) < 40);
      const claro = r > 230 && v > 230 && z > 230;
      const fundo = op.fundo || (op.circulo ? `rgb(${r},${v},${z})` : null);
      if (op.semBranco) {
        // o quadro pode ser branco ou quase: a cor do canto de dentro diz qual é
        const [f0, f1, f2] = a.slice(em(W * .06 | 0, H * .5 | 0), em(W * .06 | 0, H * .5 | 0) + 3);
        for (let j = 0; j < a.length; j += 4) {
          const f = Math.min(1, Math.hypot(a[j] - f0, a[j + 1] - f1, a[j + 2] - f2) / 150);
          if (f < .1) { a[j + 3] = 0; continue; }
          for (const [n, base] of [[0, f0], [1, f1], [2, f2]]) a[j + n] = Math.max(0, Math.min(255, base + (a[j + n] - base) / f));
          a[j + 3] = Math.round(f * a[j + 3]);
        }
        g.putImageData(d, 0, 0);
      } else if (cheio && (claro || op.circulo)) {
        // sai só o fundo ligado à borda; dentro da marca o branco fica
        const visto = new Uint8Array(W * H), fila = [];
        const por = (x, y) => { if (x < 0 || y < 0 || x >= W || y >= H) return; const i = y * W + x; if (visto[i]) return; const j = i * 4;
          const longe = Math.hypot(a[j] - r, a[j + 1] - v, a[j + 2] - z); if (a[j + 3] > 20 && longe > 90) return; visto[i] = 1; fila.push(i); };
        for (let x = 0; x < W; x++) { por(x, 0); por(x, H - 1); } for (let y = 0; y < H; y++) { por(0, y); por(W - 1, y); }
        while (fila.length) { const i = fila.pop(), x = i % W, y = (i / W) | 0; por(x + 1, y); por(x - 1, y); por(x, y + 1); por(x, y - 1); }
        for (let i = 0; i < W * H; i++) if (visto[i]) { const j = i * 4; const f = Math.min(1, Math.hypot(a[j] - r, a[j + 1] - v, a[j + 2] - z) / 90);
          if (f < .06) a[j + 3] = 0; else { // a beirada volta à cor da marca, sem a mistura com o fundo
            for (const [n, base] of [[0, r], [1, v], [2, z]]) a[j + n] = Math.max(0, Math.min(255, base + (a[j + n] - base) / f)); a[j + 3] = Math.round(f * a[j + 3]); } }
        g.putImageData(d, 0, 0);
      }
      const caixa = () => { const q = g.getImageData(0, 0, W, H).data; let x0 = W, y0 = H, x1 = 0, y1 = 0;
        for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (q[em(x, y) + 3] > 20) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
        return [x0, y0, x1 - x0 + 1, y1 - y0 + 1]; };
      let [x, y, w, h] = caixa();
      if (op.corte) { const [p0, q0, p1, q1] = op.corte; const m = document.createElement('canvas'); m.width = W; m.height = H;
        m.getContext('2d').drawImage(c, x + w * p0, y + h * q0, w * (p1 - p0), h * (q1 - q0), x + w * p0, y + h * q0, w * (p1 - p0), h * (q1 - q0));
        g.clearRect(0, 0, W, H); g.drawImage(m, 0, 0); [x, y, w, h] = caixa(); }
      if (op.cartao) {
        const k2 = Math.min(640 / w, 400 / h), s = document.createElement('canvas'); s.width = Math.round(w * k2); s.height = Math.round(h * k2);
        const t = s.getContext('2d'); t.imageSmoothingQuality = 'high'; t.drawImage(c, x, y, w, h, 0, 0, s.width, s.height);
        if (op.letra) { const q = t.getImageData(0, 0, s.width, s.height); for (let j = 0; j < q.data.length; j += 4) { q.data[j + 3] = Math.max(0, Math.min(255, (q.data[j + 2] - 175) * 4)); q.data[j] = q.data[j + 1] = q.data[j + 2] = 255; } t.putImageData(q, 0, 0); }
        if (op.branca) { t.globalCompositeOperation = 'source-in'; t.fillStyle = '#fff'; t.fillRect(0, 0, s.width, s.height); }
        const meio = t.getImageData(s.width >> 1, 6, 1, 1).data;
        return [s.toDataURL('image/png'), `fundo ${fundo || `rgb(${r},${v},${z})`} alto ${[...meio]} ${s.width}x${s.height}`];
      }
      const s = document.createElement('canvas'); s.width = s.height = 256; const t = s.getContext('2d'); t.imageSmoothingQuality = 'high';
      let lado = 250;
      if (op.recorte) { t.beginPath(); t.arc(128, 128, 128, 0, 7); t.clip(); lado = 262; }
      if (fundo) { t.fillStyle = fundo; t.beginPath(); t.arc(128, 128, 128, 0, 7); t.fill(); lado = 256 * op.circulo; }
      const e = lado / Math.max(w, h); t.drawImage(c, x, y, w, h, 128 - w * e / 2, 128 - h * e / 2, w * e, h * e);
      return [s.toDataURL('image/png')];
    }, [`data:image/${tipo};base64,${dados.toString('base64')}`, { ...op, cartao: CARTAO, branca: CARTAO && BRANCAS.includes(id) }]);
    if (CARTAO) { fs.mkdirSync('assets/cartoes/neutro', { recursive: true }); console.log(id, cor); }
    fs.writeFileSync(`assets/${CARTAO ? 'cartoes/neutro' : 'bancos/logos'}/${id}.png`, Buffer.from(url.split(',')[1], 'base64'));
  }
  await b.close();
})();
