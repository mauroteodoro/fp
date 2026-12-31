// Gráficos da TradingView (gratuitos, com a marca dela sempre à vista, como ela exige).
// Cada aparelho carrega direto de lá: não passa pelo nosso servidor nem gasta os limites
// do Vard. Só entram na página quando a pessoa abre a Bolsa.
import { html, montar } from './dom.js';
import { segmento } from './campos.js';
import { temaAtual } from './tema.js';

const ENDERECO = 'https://s3.tradingview.com/external-embedding/embed-widget-';
const ESPERA = 15000; // sem resposta até aqui, a tela segue sem o gráfico
// cada período é um gráfico próprio, pronto antes do toque: trocar é só mostrar outro
const PERIODOS = [['7D', '1 sem'], ['1M', '1 mês'], ['3M', '3 meses'], ['12M', '1 ano'], ['60M', '5 anos']];
let quantos = 0;

// hideMarketStatus: o selo de feriado da TradingView fica torto e só fecha nele mesmo; quem diz é a tela (telas/bolsa.js)
/** Evolução de um papel em linha, com os períodos. `soLinha` tira o nome e o preço de cima. */
export const evolucao = (simbolo, { soLinha = false } = {}) => ['symbol-overview', (escuro, periodo) => ({
  symbols: [[`${simbolo}|${periodo}`]], chartType: 'area', chartOnly: soLinha, hideDateRanges: true, hideSymbolLogo: true, hideMarketStatus: true, scalePosition: 'right',
}), PERIODOS];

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

const OK = 'norte:graficos';
let aceitos = false;

/** Desenha em `alvo`, no tamanho que a folha de estilo der a ele. `aoFalhar` recebe o alvo quando não carrega. */
export function desenharGrafico(alvo, [tipo, opcoes, periodos = [['', '']]], aoFalhar) {
  let atual = periodos.length > 1 ? '1M' : '', telas, vez = 0;
  const nome = `periodo-${quantos += 1}`;

  const falhou = () => {
    vez += 1;
    alvo.innerHTML = '<p class="grafico__falha suave">O gráfico não carregou agora.</p>';
    aoFalhar?.(alvo);
  };

  /** Carrega um período uma vez só. Promessa: true quando o gráfico chega. */
  const carregar = (periodo) => {
    const t = telas.get(periodo);
    t.pronta ||= new Promise((ok) => {
      const espera = setTimeout(ok, ESPERA, false);
      const fim = (veio) => { clearTimeout(espera); t.el.classList.toggle('grafico__tela--espera', !veio); ok(veio); };
      // `load` não sobe pela página, mas dá para ouvir na descida
      t.el.addEventListener('load', (e) => { if (e.target.tagName === 'IFRAME') fim(true); }, true);
      const escuro = temaAtual() === 'escuro';
      t.el.innerHTML = '<div class="tradingview-widget-container"><div class="tradingview-widget-container__widget"></div></div>';
      const s = document.createElement('script');
      s.src = `${ENDERECO}${tipo}.js`;
      s.async = true;
      s.textContent = JSON.stringify({ width: '100%', height: '100%', locale: 'br', colorTheme: escuro ? 'dark' : 'light', isTransparent: true, ...opcoes(escuro, periodo) });
      s.onerror = () => fim(false);
      t.el.firstChild.append(s);
    }).then((veio) => { if (!veio) t.pronta = null; return veio; });
    return t.pronta;
  };
  const mostrar = () => telas.forEach((t, p) => t.el.classList.toggle('grafico__tela--vista', p === atual));

  // a TradingView é de fora e pode guardar cookies na janela dela: só com o ok da pessoa
  const pedirOk = () => {
    alvo.classList.add('grafico');
    alvo.innerHTML = '<div class="grafico__ok"><p class="suave pequeno">O gráfico vem da TradingView, de fora do Brasil. Ela vê o seu IP e pode guardar cookies dela.</p><button type="button" class="botao botao--vidro">Mostrar gráficos</button></div>';
    alvo.querySelector('button').addEventListener('click', (e) => { e.stopPropagation(); try { localStorage.setItem(OK, '1'); } catch { /* vale até fechar */ } aceitos = true; document.dispatchEvent(new Event('vard:graficos')); });
  };
  const liberado = () => { try { return aceitos || localStorage.getItem(OK) === '1'; } catch { return aceitos; } };
  async function desenhar() {
    if (!liberado()) {
      pedirOk();
      document.addEventListener('vard:graficos', () => { if (alvo.isConnected) desenhar(); }, { once: true });
      return;
    }
    const minha = vez += 1;
    if (!navigator.onLine) { falhou(); return; }
    alvo.classList.add('grafico');
    montar(alvo, html`<div class="grafico__telas">${periodos.map(([p]) => html`<div class="grafico__tela grafico__tela--espera" data-periodo="${p}"></div>`)}</div>
      ${periodos.length > 1 ? html`<div class="grafico__periodos" role="group" aria-label="Período">${segmento(nome, periodos, atual)}</div>` : ''}`);
    telas = new Map([...alvo.querySelectorAll('.grafico__tela')].map((el) => [el.dataset.periodo, { el, pronta: null }]));
    mostrar();
    const veio = await carregar(atual);
    if (minha !== vez) return;
    if (!veio) { falhou(); return; }
    // os outros períodos chegam por trás, dois por vez, para não disputar com o que está à vista
    const faltam = periodos.map(([p]) => p).filter((p) => p !== atual);
    const fila = async () => { while (faltam.length && minha === vez && alvo.isConnected) await carregar(faltam.shift()); };
    fila(); fila();
  }

  alvo.addEventListener('change', async (e) => {
    if (e.target.name !== nome) return;
    e.stopPropagation();
    const p = e.target.value, minha = vez;
    atual = p;
    // já pronto, troca na hora; se ainda não chegou, o de antes fica à vista até lá
    if (!telas.get(p).el.classList.contains('grafico__tela--espera')) { mostrar(); return; }
    await carregar(p);
    if (atual === p && minha === vez) mostrar();
  });
  // as cores vão prontas para a TradingView: trocou o tema, desenha de novo
  const tema = new MutationObserver(() => { if (alvo.isConnected) desenhar(); else tema.disconnect(); });
  tema.observe(document.documentElement, { attributes: true, attributeFilter: ['data-tema'] });
  desenhar();
}
