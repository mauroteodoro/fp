// Deixa os logos das listas com o mesmo tamanho para o olho. Encostar todos na borda
// faz o cheio (Itaú, Inter) parecer maior que o achatado (Mercado Pago), então o que se
// iguala é a área do contorno (casco convexo) de cada marca, sem passar do quadro.
// Uso: node tools/igualar-logos.cjs (precisa do playwright), depois de gerar-logos.cjs.
const { chromium } = require('playwright');
const fs = require('fs');
const PASTA = 'assets/bancos/logos/';
const ALVO = 0.76; // raiz da área do contorno, em relação ao quadro

(async () => {
  const b = await chromium.launch(); const p = await b.newPage();
  for (const nome of fs.readdirSync(PASTA).filter((f) => f.endsWith('.png'))) {
    const [url, lado] = await p.evaluate(async ([src, ALVO]) => {
      const img = new Image(); img.src = src; await img.decode();
      const c = document.createElement('canvas'); c.width = img.width; c.height = img.height;
      const g = c.getContext('2d'); g.drawImage(img, 0, 0);
      const { data } = g.getImageData(0, 0, c.width, c.height);
      const pts = [];
      for (let x = 0; x < c.width; x++) for (let y = 0; y < c.height; y++) if (data[(y * c.width + x) * 4 + 3] > 24) pts.push([x, y], [x + 1, y + 1], [x, y + 1], [x + 1, y]);
      pts.sort((m, n) => m[0] - n[0] || m[1] - n[1]);
      const cruz = (o, m, n) => (m[0] - o[0]) * (n[1] - o[1]) - (m[1] - o[1]) * (n[0] - o[0]);
      const meio = (lista) => lista.reduce((h, q) => { while (h.length > 1 && cruz(h.at(-2), h.at(-1), q) <= 0) h.pop(); h.push(q); return h; }, []).slice(0, -1);
      const casco = [...meio(pts), ...meio(pts.reverse())];
      const area = Math.abs(casco.reduce((s, q, i) => { const r = casco[(i + 1) % casco.length]; return s + q[0] * r[1] - r[0] * q[1]; }, 0)) / 2;
      const xs = casco.map((q) => q[0]), ys = casco.map((q) => q[1]);
      const x0 = Math.min(...xs), y0 = Math.min(...ys), l = Math.max(...xs) - x0, a = Math.max(...ys) - y0;
      const k = Math.min(ALVO * 256 / Math.sqrt(area), 252 / Math.max(l, a));
      const s = document.createElement('canvas'); s.width = s.height = 256;
      const gs = s.getContext('2d'); gs.imageSmoothingQuality = 'high';
      gs.drawImage(c, x0, y0, l, a, (256 - l * k) / 2, (256 - a * k) / 2, l * k, a * k);
      return [s.toDataURL('image/png'), `${Math.round(l * k)} x ${Math.round(a * k)}  contorno ${(Math.sqrt(area) * k / 256).toFixed(2)}`];
    }, [`data:image/png;base64,${fs.readFileSync(PASTA + nome).toString('base64')}`, ALVO]);
    fs.writeFileSync(PASTA + nome, Buffer.from(url.split(',')[1], 'base64'));
    console.log(nome.padEnd(14), lado);
  }
  await b.close();
})();
