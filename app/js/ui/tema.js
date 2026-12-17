// Tema do Norte: 'claro' (padrão), 'escuro' ou 'sistema' (segue o aparelho).
// O index.html aplica o tema salvo antes da primeira pintura; aqui ficam a troca
// (Ajustes e o botão de sol/lua do cabeçalho) e o acompanhamento do sistema.
const CHAVE = 'norte:tema';
const OPCOES = ['claro', 'escuro', 'sistema'];
const midia = matchMedia('(prefers-color-scheme: dark)');

export function preferenciaTema() {
  let p = null;
  try { p = localStorage.getItem(CHAVE); } catch { /* modo privado */ }
  return OPCOES.includes(p) ? p : 'claro';
}

const temaEfetivo = (p) => (p === 'sistema' ? (midia.matches ? 'escuro' : 'claro') : p);

/** Tema que está na tela agora: 'claro' ou 'escuro'. */
export const temaAtual = () => document.documentElement.dataset.tema || temaEfetivo(preferenciaTema());

export function aplicarTema(p = preferenciaTema()) {
  const t = temaEfetivo(p);
  document.documentElement.dataset.tema = t;
  const meta = document.querySelector('meta[name=theme-color]');
  if (meta) meta.content = t === 'claro' ? '#E5E7E2' : '#0B0C0B';
}

/**
 * Troca o tema. Com `origem` ({x, y} na tela), o tema novo se abre num círculo
 * que cresce a partir daquele ponto, como no vídeo de referência (View
 * Transitions). Sem suporte ou com movimento reduzido, as cores só se fundem.
 */
export function escolherTema(p, origem) {
  if (!OPCOES.includes(p)) return;
  try { localStorage.setItem(CHAVE, p); } catch { /* sem armazenamento: vale só nesta sessão */ }
  const raiz = document.documentElement;
  const muda = temaEfetivo(p) !== raiz.dataset.tema;
  const calmo = matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (muda && origem && document.startViewTransition && !calmo) {
    const { x, y } = origem;
    const r = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
    const transicao = document.startViewTransition(() => aplicarTema(p));
    transicao.ready.then(() => {
      raiz.animate(
        { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${r}px at ${x}px ${y}px)`] },
        { duration: 700, easing: 'cubic-bezier(.65, 0, .35, 1)', pseudoElement: '::view-transition-new(root)' },
      );
    }).catch(() => {});
    return;
  }
  // Sem círculo: transição curta das cores, sem animar o carregamento da página.
  raiz.classList.add('trocando-tema');
  aplicarTema(p);
  setTimeout(() => raiz.classList.remove('trocando-tema'), 400);
}

midia.addEventListener('change', () => { if (preferenciaTema() === 'sistema') aplicarTema('sistema'); });
