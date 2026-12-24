// A TradingView respondida pelo próprio teste: um quadro vazio que guarda o que foi pedido.
const SCRIPT = `(() => { const s = document.currentScript, f = document.createElement('iframe');
  f.dataset.pedido = s.textContent; f.dataset.tipo = s.src.match(/embed-widget-(.+)\\.js/)[1]; f.srcdoc = '<p>Gráfico</p>';
  f.style.cssText = 'width:100%;height:100%;border:0'; s.parentElement.firstElementChild.append(f); })();`;

/** `modo()` diz, a cada pedido, se ela responde: 'ok' ou 'erro'. */
const graficosFalsos = (ctx, modo = () => 'ok') => ctx.route('https://s3.tradingview.com/**', (r) => (modo() === 'erro' ? r.abort() : r.fulfill({ contentType: 'text/javascript', body: SCRIPT })));
module.exports = { graficosFalsos };
