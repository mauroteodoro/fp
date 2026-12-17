// Tema do Norte: 'claro' (padrão), 'escuro' ou 'sistema' (segue o aparelho).
// O index.html aplica o tema salvo antes da primeira pintura; aqui ficam a troca
// em Ajustes e o acompanhamento do sistema quando a preferência é 'sistema'.
const CHAVE = 'norte:tema';
const OPCOES = ['claro', 'escuro', 'sistema'];
const midia = matchMedia('(prefers-color-scheme: dark)');

export function preferenciaTema() {
  let p = null;
  try { p = localStorage.getItem(CHAVE); } catch { /* modo privado */ }
  return OPCOES.includes(p) ? p : 'claro';
}

const temaEfetivo = (p) => (p === 'sistema' ? (midia.matches ? 'escuro' : 'claro') : p);

export function aplicarTema(p = preferenciaTema()) {
  const t = temaEfetivo(p);
  document.documentElement.dataset.tema = t;
  const meta = document.querySelector('meta[name=theme-color]');
  if (meta) meta.content = t === 'claro' ? '#F3F5FA' : '#05070D';
}

export function escolherTema(p) {
  if (!OPCOES.includes(p)) return;
  try { localStorage.setItem(CHAVE, p); } catch { /* sem armazenamento: vale só nesta sessão */ }
  // Transição curta das cores na troca, sem animar o carregamento da página.
  const raiz = document.documentElement;
  raiz.classList.add('trocando-tema');
  aplicarTema(p);
  setTimeout(() => raiz.classList.remove('trocando-tema'), 400);
}

midia.addEventListener('change', () => { if (preferenciaTema() === 'sistema') aplicarTema('sistema'); });
