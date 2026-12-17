// Movimento do Norte: quando e para onde as coisas se mexem.
// Princípios (os 12 da animação + leis de UX), aplicados com parcimônia:
//  - Direção com sentido: avançar de aba/mês entra pela direita, voltar entra pela esquerda.
//  - Encenação e sobreposição: os blocos da tela entram em cascata curta (35 ms entre eles).
//  - Só anima o que mudou: salvar um dado não faz a tela "piscar" de novo.
//  - Resposta imediata ao toque (lei de Doherty): o feedback é CSS, sem esperar a gravação.
//  - Quem pede menos movimento no sistema não vê deslocamentos (prefers-reduced-motion).
import { estado } from './estado.js';

const ORDEM = ['inicio', 'movimentos', 'carteira', 'planejar', 'ajustes'];
// Blocos que entram em cascata: filhos da tela, das colunas e os dias da lista.
const BLOCOS = '.tela > :not(.inicio-grade, .planejar-grade, [data-lista]), .inicio-col > *, .planejar-col > *, .planejar-grade > :not(.planejar-col), [data-lista] > *';
let anterior = null;

export const poucoMovimento = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

/**
 * Chamado depois de montar uma tela. Anima a entrada só quando a rota ou o mês
 * mudaram; num redesenho causado por uma gravação, não faz nada.
 */
export function entrarTela(tela, rota) {
  const mes = estado.ano * 12 + estado.mes;
  const antes = anterior;
  anterior = { rota, mes };
  if (antes && antes.rota === rota && antes.mes === mes) return;
  let dir = 0;
  if (antes && antes.rota !== rota) dir = Math.sign(ORDEM.indexOf(rota) - ORDEM.indexOf(antes.rota));
  else if (antes) dir = Math.sign(mes - antes.mes);
  tela.style.setProperty('--dir', dir);
  let i = 0;
  for (const el of tela.querySelectorAll(BLOCOS)) {
    if (i > 9) break;
    el.style.setProperty('--i', i++);
    el.classList.add('surge');
  }
  tela.classList.remove('entrando'); void tela.offsetWidth; tela.classList.add('entrando');
  setTimeout(() => tela.classList.remove('entrando'), 900);
}

// Marcar como pago: a lista é redesenhada na hora; o círculo que acabou de ser
// marcado ganha um "pop" e o traço do visto é desenhado.
document.addEventListener('click', (e) => {
  const b = e.target.closest('button[data-pagar], button[data-pagar-fixa]');
  if (!b) return;
  const seletor = b.dataset.pagar ? `[data-pagar="${CSS.escape(b.dataset.pagar)}"]` : `[data-pagar-fixa="${CSS.escape(b.dataset.pagarFixa)}"]`;
  requestAnimationFrame(() => requestAnimationFrame(() => {
    document.querySelectorAll(`${seletor}.check--ok`).forEach((el) => el.classList.add('check--agora'));
  }));
}, true);
