// Mede o alinhamento dos ícones em todos os botões do Norte, em todas as telas.
// Uso: node tests/navegador/alinhamento.cjs [pasta-de-saida]
// Para cada ícone dentro de algo clicável (ou de um selo/círculo), compara:
//  - botão só com ícone: centro da caixa do SVG e centro do desenho (tinta) com o centro do botão;
//  - botão com ícone + texto: centro vertical do ícone com o centro vertical do texto.
// Falha se qualquer diferença passar de 0,5 px.
const { chromium } = require('playwright');
const http = require('http');
const fs = require('fs');
const path = require('path');

const raiz = path.resolve(__dirname, '../..');
const saida = path.resolve(process.argv[2] || 'prints');
fs.mkdirSync(saida, { recursive: true });
const TOL = 0.5;
const TIPOS = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.webmanifest': 'application/json' };

const servidor = http.createServer((req, res) => {
  let arq = path.join(raiz, decodeURIComponent(req.url.split('?')[0]));
  if (arq.startsWith(raiz) && fs.existsSync(arq) && fs.statSync(arq).isDirectory()) arq = path.join(arq, 'index.html');
  if (!arq.startsWith(raiz) || !fs.existsSync(arq)) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { 'Content-Type': TIPOS[path.extname(arq)] || 'application/octet-stream' });
  fs.createReadStream(arq).pipe(res);
}).listen(0);

// Roda dentro da página.
function medir(tela) {
  const ALVOS = 'button, a, label, [role=button], .linha-mov__ic, .atalho span, .selo, .vazio__icone, .check, .pilula, .etiqueta';
  const visivel = (el) => { const r = el.getBoundingClientRect(); const s = getComputedStyle(el); return r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && +s.opacity !== 0; };
  const nome = (el) => (el.getAttribute('aria-label') || el.getAttribute('title') || el.textContent.trim() || el.className.baseVal || el.className || el.tagName).toString().slice(0, 40);
  const textoProprio = (el) => [...el.querySelectorAll('*')].concat(el).some((n) => [...n.childNodes].some((c) => c.nodeType === 3 && c.textContent.trim()) && n.closest('svg') === null && visivel(n));
  const resultados = [];
  for (const svg of document.querySelectorAll('svg.ic')) {
    if (!visivel(svg)) continue;
    const alvo = svg.parentElement.closest(ALVOS);
    if (!alvo || !visivel(alvo)) continue;
    // Elemento em animação de entrada mede errado: ignora transform em andamento (medimos depois de esperar).
    const ra = alvo.getBoundingClientRect();
    const rs = svg.getBoundingClientRect();
    const bb = svg.getBBox();
    const vb = svg.viewBox.baseVal;
    const esc = rs.width / vb.width;
    const tintaX = rs.left + (bb.x - vb.x + bb.width / 2) * esc;
    const tintaY = rs.top + (bb.y - vb.y + bb.height / 2) * esc;
    const icones = alvo.querySelectorAll('svg.ic').length;
    const comTexto = textoProprio(alvo);
    if (!comTexto && icones === 1 && !alvo.querySelector('input, select')) {
      const cx = ra.left + ra.width / 2, cy = ra.top + ra.height / 2;
      resultados.push({ tela, tipo: 'só ícone', alvo: nome(alvo), tam: `${Math.round(ra.width)}×${Math.round(ra.height)}`,
        caixa: +Math.max(Math.abs(rs.left + rs.width / 2 - cx), Math.abs(rs.top + rs.height / 2 - cy)).toFixed(2),
        tinta: +Math.max(Math.abs(tintaX - cx), Math.abs(tintaY - cy)).toFixed(2) });
    } else if (comTexto) {
      // Texto de referência: o pedaço de texto mais próximo do ícone que está na mesma faixa
      // vertical (ícone ao lado do texto) ou na mesma coluna (ícone em cima do texto).
      const rng = document.createRange(); let lado = null, coluna = null;
      const w = document.createTreeWalker(alvo, NodeFilter.SHOW_TEXT);
      while (w.nextNode()) {
        const n = w.currentNode; if (!n.textContent.trim() || n.parentElement.closest('svg') || !visivel(n.parentElement)) continue;
        rng.selectNodeContents(n);
        for (const r of rng.getClientRects()) {
          const dx = r.left > rs.right ? r.left - rs.right : rs.left > r.right ? rs.left - r.right : 0;
          const dy = r.top > rs.bottom ? r.top - rs.bottom : rs.top > r.bottom ? rs.top - r.bottom : 0;
          if (dy === 0 && (!lado || dx < lado.d)) lado = { d: dx, r, el: n.parentElement };
          if (dx === 0 && (!coluna || dy < coluna.d)) coluna = { d: dy, r, el: n.parentElement };
        }
      }
      if (lado) {
        // Centro óptico do texto = meio da altura das maiúsculas (como os SF Symbols da Apple).
        const st = getComputedStyle(lado.el);
        const ctx = (medir.ctx ||= document.createElement('canvas').getContext('2d'));
        ctx.font = `${st.fontWeight} ${st.fontSize} ${st.fontFamily}`;
        const m = ctx.measureText('H');
        // O canvas arredonda as medidas da fonte para pixels inteiros; a altura das maiúsculas
        // é medida a 1000 px para ter precisão de milésimos.
        const linhas = (el, r) => {
          const s2 = getComputedStyle(el); const fam = `${s2.fontWeight} 1000px ${s2.fontFamily}`;
          ctx.font = fam; const cap = ctx.measureText('H').actualBoundingBoxAscent / 1000 * parseFloat(s2.fontSize);
          ctx.font = `${s2.fontWeight} ${s2.fontSize} ${s2.fontFamily}`; const b = r.top + ctx.measureText('H').fontBoundingBoxAscent;
          return { topo: b - cap, base: b };
        };
        // Bloco de várias linhas (título + subtítulo) ao lado do ícone: o ícone centra no bloco todo.
        let bloco = lado.el;
        while (bloco.parentElement && bloco.parentElement !== alvo && !bloco.parentElement.contains(svg)) bloco = bloco.parentElement;
        // Texto na mesma linha do ícone (pílula, "Fixa", etc.) não vira bloco.
        if (getComputedStyle(bloco).display.includes('inline') && bloco !== lado.el) bloco = lado.el;
        let topo = Infinity, base = -Infinity;
        const w2 = document.createTreeWalker(bloco.contains(svg) ? lado.el : bloco, NodeFilter.SHOW_TEXT);
        while (w2.nextNode()) {
          const n = w2.currentNode; if (!n.textContent.trim() || !visivel(n.parentElement)) continue;
          rng.selectNodeContents(n);
          for (const r of rng.getClientRects()) { const l = linhas(n.parentElement, r); topo = Math.min(topo, l.topo); base = Math.max(base, l.base); }
        }
        void m;
        const ty = (topo + base) / 2;
        resultados.push({ tela, tipo: 'ícone + texto', alvo: nome(alvo), tam: `${Math.round(ra.width)}×${Math.round(ra.height)}`,
          caixa: +Math.abs(rs.top + rs.height / 2 - ty).toFixed(2), tinta: +Math.abs(tintaY - ty).toFixed(2) });
      } else if (coluna) {
        const tx = coluna.r.left + coluna.r.width / 2;
        resultados.push({ tela, tipo: 'ícone sobre texto', alvo: nome(alvo), tam: `${Math.round(ra.width)}×${Math.round(ra.height)}`,
          caixa: +Math.abs(rs.left + rs.width / 2 - tx).toFixed(2), tinta: +Math.abs(tintaX - tx).toFixed(2) });
      }
    } else if (alvo.querySelector('input, select')) {
      // Campo com ícone (busca): só a altura importa.
      const cy = ra.top + ra.height / 2;
      resultados.push({ tela, tipo: 'ícone em campo', alvo: nome(alvo), tam: `${Math.round(ra.width)}×${Math.round(ra.height)}`,
        caixa: +Math.abs(rs.top + rs.height / 2 - cy).toFixed(2), tinta: +Math.abs(tintaY - cy).toFixed(2) });
    }
  }
  return resultados;
}

(async () => {
  const porta = servidor.address().port;
  const falso = fs.readFileSync(path.join(__dirname, 'firebase-falso.mjs'), 'utf8');
  const navegador = await chromium.launch();
  const erros = [];
  const todas = [];
  async function pagina(opcoes, tema) {
    const ctx = await navegador.newContext({ ...opcoes, reducedMotion: 'reduce' });
    await ctx.addInitScript((t) => localStorage.setItem('norte:tema', t), tema);
    await ctx.route('https://www.gstatic.com/firebasejs/**', (r) => r.fulfill({ contentType: 'text/javascript', body: falso }));
    const p = await ctx.newPage();
    await p.clock.setFixedTime(new Date(2026, 11, 12, 10));
    p.on('pageerror', (e) => erros.push(e.message));
    return p;
  }
  const url = `http://localhost:${porta}/app/`;
  const pausa = (p, ms = 500) => p.waitForTimeout(ms);

  async function percorrer(p, disp, celular) {
    const m = async (tela) => { await pausa(p, 450); todas.push(...(await p.evaluate(medir, `${disp} · ${tela}`))); };
    const fechar = async () => { await p.keyboard.press('Escape'); await pausa(p, 350); };
    const ir = async (rota) => { await p.click(`${celular ? '.barra' : '.lateral'} [data-rota=${rota}]`); await pausa(p, 700); };
    await p.goto(url); await pausa(p, 900);
    await m('login');
    await p.fill('input[name=email]', 'mauro@exemplo.com'); await p.fill('input[name=senha]', 'certa');
    await p.click('button[type=submit]'); await pausa(p, 1400);
    await m('início');
    await ir('movimentos'); await m('movimentos');
    await p.click('[data-abrir="3"]'); await m('detalhe'); await fechar();
    await p.click('[data-abrir="6"]'); await m('detalhe fixa'); await fechar();
    await p.click(celular ? '.barra__mais' : '.topo [data-novo]'); await m('novo lançamento');
    await p.click('.folha [data-aba=transferencia]'); await m('transferência'); await fechar();
    await ir('carteira'); await m('carteira');
    await p.click('[data-conta-abrir="conta_2"]'); await m('conta'); await fechar();
    await p.click('[data-nova-conta]'); await m('nova conta'); await fechar();
    await p.click('[data-reordenar=iniciar]'); await m('ordenar contas'); await p.click('[data-reordenar=cancelar]').catch(() => {}); await pausa(p, 300);
    await ir('planejar'); await m('planejar holerite');
    await p.click('[data-aba-planejar=orcamentos]'); await m('planejar orçamentos');
    await p.click('[data-aba-planejar=fixas]'); await m('planejar fixas');
    await p.click('[data-fixa="6"]'); await m('fixa'); await fechar();
    await p.click(celular ? 'a.botao-ic[href="#/ajustes"]' : '.lateral [href="#/ajustes"]'); await pausa(p, 900); await m('ajustes');
    await p.click('[data-editar-perfil]'); await m('perfil'); await fechar();
    await p.click('[data-categoria="c1"]'); await m('categoria'); await fechar();
    await ir('inicio');
    if (!celular) { await p.click('[data-recolher]'); await m('menu recolhido'); await p.click('[data-recolher]'); }
  }

  for (const tema of ['claro', 'escuro']) {
    const cel = await pagina({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true }, tema);
    await percorrer(cel, `celular ${tema}`, true);
    const pc = await pagina({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 }, tema);
    await percorrer(pc, `computador ${tema}`, false);
    await cel.context().close(); await pc.context().close();
  }

  const ruins = todas.filter((r) => r.caixa > TOL || r.tinta > TOL);
  const pior = todas.reduce((a, r) => Math.max(a, r.caixa, r.tinta), 0);
  const relatorio = { medidos: todas.length, foraDaTolerancia: ruins.length, piorDesvioPx: pior, ruins, erros };
  fs.writeFileSync(path.join(saida, 'alinhamento.json'), JSON.stringify({ ...relatorio, todas }, null, 2));
  console.log(JSON.stringify(relatorio, null, 2));
  await navegador.close(); servidor.close();
  process.exit(ruins.length || erros.length ? 1 : 0);
})();
