// Barras do Norte ao rolar: o cabeçalho ganha o vidro fumê quando há conteúdo
// passando por trás (classe `rolou` no body) e a barra de telas encolhe ao rolar
// para baixo (some, deixando só uma alça fina) e volta ao rolar para cima, perto do topo e no fim da página, ou ao
// ser tocada (classe `barra-recolhida`). Estilos em estilo/barras.css.

const PARA_RECOLHER = 28; // px rolados para baixo, seguidos, até encolher
const PARA_VOLTAR = 16;   // px rolados para cima até voltar
const BORDA = 24;         // perto do topo ou do fim, a barra fica aberta

let ultimoY = 0;
let acumulado = 0;

export function recolherBarra(sim) {
  document.body.classList.toggle('barra-recolhida', sim);
  if (!sim) acumulado = 0;
}

function atualizar() {
  const b = document.body;
  const y = Math.max(0, scrollY);
  const d = y - ultimoY;
  ultimoY = y;
  b.classList.toggle('rolou', y > 2);
  if (!b.classList.contains('com-barra') || b.classList.contains('com-folha')) return;
  const fim = document.documentElement.scrollHeight - innerHeight;
  if (y < BORDA || y > fim - BORDA) { recolherBarra(false); return; }
  if (!d) return;
  if (Math.sign(d) !== Math.sign(acumulado)) acumulado = 0;
  acumulado += d;
  if (acumulado > PARA_RECOLHER) recolherBarra(true);
  else if (acumulado < -PARA_VOLTAR) recolherBarra(false);
}

export function ligarBarras() {
  let pedido = false;
  ultimoY = Math.max(0, scrollY);
  addEventListener('scroll', () => {
    if (pedido) return;
    pedido = true;
    requestAnimationFrame(() => { pedido = false; atualizar(); });
  }, { passive: true });
  // Tocar na alça que sobra quando a barra some a traz de volta.
  // Pelo clique (e não no toque inicial): assim a alça só sai do caminho depois
  // do clique, que não cai no que está atrás dela.
  document.addEventListener('click', (e) => {
    if (!e.target.closest?.('.barra-telas__alca')) return;
    e.preventDefault();
    recolherBarra(false);
  });
  atualizar();
}
