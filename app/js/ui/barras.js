// Cabeçalho do norte ao rolar: ganha o vidro fumê quando há conteúdo passando
// por trás (classe `rolou` no body). A barra de telas é fixa, sempre à mostra.
// Estilos em estilo/barras.css.

const atualizar = () => document.body.classList.toggle('rolou', scrollY > 2);

/** Trocou de tela já rolada: o vidro tem de estar pronto no mesmo quadro, senão o texto aparece por baixo do nome. */
export function acertarTopo() {
  const raiz = document.documentElement;
  raiz.classList.add('topo-na-hora');
  atualizar();
  requestAnimationFrame(() => requestAnimationFrame(() => raiz.classList.remove('topo-na-hora')));
}

export function ligarBarras() {
  let pedido = false;
  addEventListener('scroll', () => {
    if (pedido) return;
    pedido = true;
    requestAnimationFrame(() => { pedido = false; atualizar(); });
  }, { passive: true });
  atualizar();
}
