// Gráficos da TradingView (gratuitos, com a marca dela sempre à vista, como ela exige).
// Cada aparelho carrega direto de lá: não passa pelo nosso servidor nem gasta os limites
// do Vard. Só entram na página quando a pessoa abre a Bolsa.
import { temaAtual } from './tema.js';

const ENDERECO = 'https://s3.tradingview.com/external-embedding/embed-widget-';
const ESPERA = 15000; // sem resposta até aqui, a tela segue sem o gráfico
const PERIODOS = ['1w|30', '1m|60', '3m|1D', '12m|1D', '60m|1W']; // semana, mês, 3 meses, ano, 5 anos

/** Evolução de um papel em linha, com os períodos. `soLinha` tira o nome e o preço de cima. */
export const evolucao = (simbolo, { soLinha = false } = {}) => ['symbol-overview', () => ({
  symbols: [[`${simbolo}|1M`]], chartType: 'area', dateRanges: PERIODOS, chartOnly: soLinha, hideSymbolLogo: true, scalePosition: 'right',
})];

/** Lista de papéis com preço; tocar em um troca a linha de cima. `abas` = [[título, [[símbolo, nome]]]]. */
export const painel = (abas) => ['market-overview', (escuro) => {
  const cor = (a) => (escuro ? `rgba(244,241,234,${a})` : `rgba(27,26,24,${a})`);
  return {
    showChart: true, dateRange: '1M', showSymbolLogo: true, showFloatingTooltip: true,
    tabs: abas.map(([title, papeis]) => ({ title, symbols: papeis.map(([s, d]) => ({ s, d })) })),
    plotLineColorGrowing: cor(1), plotLineColorFalling: cor(1),
    belowLineFillColorGrowing: cor(0.12), belowLineFillColorFalling: cor(0.12),
    belowLineFillColorGrowingBottom: cor(0), belowLineFillColorFallingBottom: cor(0), symbolActiveColor: cor(0.07),
  };
}];

/** Desenha em `alvo`, no tamanho que a folha de estilo der a ele. `aoFalhar` recebe o alvo quando não carrega. */
export function desenharGrafico(alvo, [tipo, opcoes], aoFalhar) {
  let espera;
  const falhou = () => {
    clearTimeout(espera);
    alvo.classList.remove('grafico--espera');
    alvo.innerHTML = '<p class="grafico__falha suave">O gráfico não carregou agora.</p>';
    aoFalhar?.(alvo);
  };
  const desenhar = () => {
    clearTimeout(espera);
    alvo.classList.add('grafico', 'grafico--espera');
    if (!navigator.onLine) { falhou(); return; }
    const escuro = temaAtual() === 'escuro';
    alvo.innerHTML = '<div class="tradingview-widget-container"><div class="tradingview-widget-container__widget"></div></div>';
    const s = document.createElement('script');
    s.src = `${ENDERECO}${tipo}.js`;
    s.async = true;
    s.textContent = JSON.stringify({ width: '100%', height: '100%', locale: 'br', colorTheme: escuro ? 'dark' : 'light', isTransparent: true, ...opcoes(escuro) });
    s.onerror = falhou;
    alvo.firstChild.append(s);
    espera = setTimeout(() => { if (alvo.classList.contains('grafico--espera')) falhou(); }, ESPERA);
  };
  // `load` não sobe pela página, mas dá para ouvir na descida
  alvo.addEventListener('load', (e) => {
    if (e.target.tagName !== 'IFRAME') return;
    clearTimeout(espera);
    alvo.classList.remove('grafico--espera');
  }, true);
  // as cores vão prontas para a TradingView: trocou o tema, desenha de novo
  const tema = new MutationObserver(() => { if (alvo.isConnected) desenhar(); else tema.disconnect(); });
  tema.observe(document.documentElement, { attributes: true, attributeFilter: ['data-tema'] });
  desenhar();
}
