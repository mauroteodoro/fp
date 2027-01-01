// Tema do Norte: 'claro' (padrão), 'escuro' ou 'sistema' (segue o aparelho).
// O index.html aplica o tema salvo antes da primeira pintura; aqui ficam a troca
// (Ajustes e o botão de sol/lua do cabeçalho) e o acompanhamento do sistema.
import { escolheu } from './escolha.js';

const CHAVE = 'norte:tema';
/** Marca de que o tema guardado foi posto pelo ícone novo (index.html), não pela pessoa. */
export const TEMA_AUTO = 'norte:tema-auto';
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
  const meta = (nome, valor) => { const m = document.querySelector(`meta[name=${nome}]`); if (m) m.content = valor; };
  meta('theme-color', t === 'claro' ? '#FFFFFF' : '#000000');
  meta('color-scheme', t === 'claro' ? 'light' : 'dark');
}

let emCurso = null;

/**
 * Troca o tema. Com `origem` ({x, y} na tela), o tema novo se abre num círculo
 * que cresce a partir daquele ponto (View Transitions). Para ficar leve e
 * responder na hora: o círculo começa rápido e termina em 420 ms, só a camada
 * nova é animada (a antiga fica parada), e um toque durante a troca termina a
 * anterior na hora e começa a nova, sem fila nem trava.
 * Sem suporte ou com movimento reduzido, o tema troca na hora.
 */
export function escolherTema(p, origem) {
  if (!OPCOES.includes(p)) return;
  try { localStorage.setItem(CHAVE, p); localStorage.removeItem(TEMA_AUTO); } catch { /* sem armazenamento: vale só nesta sessão */ }
  escolheu('tema');
  // quem mostra a escolha (Ajustes) acompanha, venha a troca de onde vier
  dispatchEvent(new CustomEvent('vard:tema', { detail: p }));
  const raiz = document.documentElement;
  if (temaEfetivo(p) === raiz.dataset.tema) return;
  const calmo = matchMedia('(prefers-reduced-motion: reduce)').matches;
  emCurso?.skipTransition();
  emCurso = null;
  if (!origem || !document.startViewTransition || calmo) { raiz.classList.remove('trocando-tema'); aplicarTema(p); return; }
  const { x, y } = origem;
  const r = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
  // A foto que o navegador tira da tela sai sem o desfoque do vidro (Safari):
  // durante a troca as barras ficam opacas (.trocando-tema, em estilo/barras.css).
  raiz.classList.add('trocando-tema');
  const transicao = document.startViewTransition(() => aplicarTema(p));
  emCurso = transicao;
  transicao.ready.then(() => {
    raiz.animate(
      { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${r}px at ${x}px ${y}px)`] },
      { duration: 420, easing: 'cubic-bezier(.2, .7, .3, 1)', pseudoElement: '::view-transition-new(root)' },
    );
  }).catch(() => {});
  transicao.finished.finally(() => {
    if (emCurso !== transicao) return; // outra troca já começou
    emCurso = null;
    raiz.classList.remove('trocando-tema');
  });
}

// Ao sair do app, o iPhone passa por um instante ao claro só para tirar a foto da tela:
// escondido, não muda nada; ao voltar, confere.
const seguirSistema = () => { if (!document.hidden && preferenciaTema() === 'sistema' && temaAtual() !== temaEfetivo('sistema')) aplicarTema('sistema'); };
midia.addEventListener('change', seguirSistema);
document.addEventListener('visibilitychange', seguirSistema);
