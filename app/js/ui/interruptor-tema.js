// Interruptor de tema do cabeçalho: uma pílula com um "astro" que desliza.
// No claro o astro é um sol (miolo + raios); no escuro os raios se recolhem,
// uma sombra corta o miolo em lua crescente e três estrelas acendem na pílula.
// O astro desliza primeiro e, quando chega, o tema novo se abre num círculo
// a partir dele (o mesmo efeito de js/ui/tema.js).
import { seguro } from './dom.js';
import { escolherTema, temaAtual } from './tema.js';

const RAIOS = Array.from({ length: 8 }, (_, i) => `<line x1="12" y1="2.6" x2="12" y2="4.4" transform="rotate(${i * 45} 12 12)"/>`).join('');

export function interruptorTema() {
  const escuro = temaAtual() === 'escuro';
  return seguro(`<button type="button" class="interruptor" role="switch" aria-checked="${escuro}" aria-label="Tema escuro" title="Alternar tema claro e escuro">
    <span class="interruptor__estrelas" aria-hidden="true"><i></i><i></i><i></i></span>
    <span class="interruptor__astro" aria-hidden="true">
      <svg viewBox="0 0 24 24" width="22" height="22">
        <defs><mask id="interruptor-lua"><rect width="24" height="24" fill="#fff"/><circle class="interruptor__sombra" cx="24" cy="2" r="6.2" fill="#000"/></mask></defs>
        <g class="interruptor__raios" stroke="currentColor" stroke-width="1.8" stroke-linecap="round">${RAIOS}</g>
        <circle class="interruptor__miolo" cx="12" cy="12" r="4.6" fill="currentColor" mask="url(#interruptor-lua)"/>
      </svg>
    </span>
  </button>`);
}

/** Liga o interruptor: desliza o astro e, ao chegar, abre o tema novo em círculo. */
export function ligarInterruptorTema(raiz) {
  const botao = raiz.querySelector('.interruptor');
  if (!botao) return;
  const sincronizar = () => botao.setAttribute('aria-checked', String(temaAtual() === 'escuro'));
  let ocupado = false;
  botao.addEventListener('click', () => {
    if (ocupado) return;
    ocupado = true;
    const novo = temaAtual() === 'claro' ? 'escuro' : 'claro';
    botao.setAttribute('aria-checked', String(novo === 'escuro'));
    const calmo = matchMedia('(prefers-reduced-motion: reduce)').matches;
    setTimeout(() => {
      const r = botao.querySelector('.interruptor__astro').getBoundingClientRect();
      escolherTema(novo, { x: r.left + r.width / 2, y: r.top + r.height / 2 });
      setTimeout(() => { ocupado = false; }, 720);
    }, calmo ? 0 : 320);
  });
  // Se o tema mudar por fora (preferência "sistema"), o interruptor acompanha.
  new MutationObserver(sincronizar).observe(document.documentElement, { attributes: true, attributeFilter: ['data-tema'] });
}
