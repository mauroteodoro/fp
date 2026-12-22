// Cabeçalho do norte ao rolar: ganha o vidro fumê quando há conteúdo passando
// por trás (classe `rolou` no body). A barra de telas é fixa, sempre à mostra.
// Estilos em estilo/barras.css.

export function ligarBarras() {
  let pedido = false;
  const atualizar = () => document.body.classList.toggle('rolou', scrollY > 2);
  addEventListener('scroll', () => {
    if (pedido) return;
    pedido = true;
    requestAnimationFrame(() => { pedido = false; atualizar(); });
  }, { passive: true });
  atualizar();
}
