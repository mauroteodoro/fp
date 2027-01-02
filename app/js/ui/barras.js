// Cabeçalho do norte ao rolar: ganha o vidro fumê quando há conteúdo passando
// por trás (classe `rolou` no body). A barra de telas é fixa, sempre à mostra.
// O botão de voltar do celular, que fica embaixo, sai da frente da lista quando a pessoa
// desce e reaparece quando ela sobe ou chega a uma ponta (classe `descendo` no body).
// Estilos em estilo/barras.css.

const vidro = () => document.body.classList.toggle('rolou', scrollY > 2);

/** Trocou de tela já rolada: o vidro tem de estar pronto no mesmo quadro, senão o texto aparece por baixo do nome. */
export function acertarTopo() {
  const raiz = document.documentElement;
  raiz.classList.add('topo-na-hora');
  vidro();
  requestAnimationFrame(() => requestAnimationFrame(() => raiz.classList.remove('topo-na-hora')));
}

export function ligarBarras() {
  let pedido = false, antes = scrollY, mexeu = 0;
  const descer = (sim) => document.body.classList.toggle('descendo', sim);
  const atualizar = () => {
    vidro();
    const andou = scrollY - antes;
    if (Math.abs(andou) < 6 && scrollY > 2) return;
    antes = scrollY;
    // só a rolagem da pessoa conta: a troca de tela também rola a página
    const ponta = scrollY <= 2 || scrollY + innerHeight >= document.documentElement.scrollHeight - 4;
    if (ponta || andou < 0) descer(false); else if (Date.now() - mexeu < 1500) descer(true);
  };
  for (const ev of ['touchmove', 'wheel']) addEventListener(ev, () => { mexeu = Date.now(); }, { passive: true });
  addEventListener('hashchange', () => { mexeu = 0; descer(false); });
  addEventListener('scroll', () => {
    if (pedido) return;
    pedido = true;
    requestAnimationFrame(() => { pedido = false; atualizar(); });
  }, { passive: true });
  atualizar();
}
