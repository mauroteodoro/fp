// O botão (ou gesto) de voltar do Android fecha a janela da frente, como nos outros
// apps, em vez de trocar a tela de trás ou sair do Varde. Usa o CloseWatcher do
// navegador, que não mexe no histórico; onde ele não existe, tudo segue como era.
// Um vigia só: existe enquanto houver janela aberta e renasce se ainda sobrar alguma.
import { ehAndroid, instalado } from './aparelho.js';

const JANELAS = '.opc-fundo, .calc-fundo, .visor, .entrada, .guia, .folha-fundo, .per-foco';

function voltarUma() {
  const abertas = [...document.querySelectorAll(JANELAS)].filter((x) => !x.matches('.saindo, .entrada--sai'));
  const z = (x) => Number(getComputedStyle(x).zIndex) || 0;
  const frente = abertas.sort((a, b) => z(a) - z(b)).at(-1);
  if (!frente) return;
  // dentro da janela, um passo por vez; sem passo anterior, ela fecha
  const passo = frente.querySelector('[data-folha-voltar], [data-ent-voltar]:not([hidden]), .guia__passar [data-guia]:first-child:not([disabled]), [data-depois]');
  if (passo) passo.click();
  else (document.activeElement || document.body).dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
}

export function ligarVoltarDoAndroid() {
  if (!ehAndroid()) return;
  // instalado, puxar a tela para baixo recarregaria o app inteiro
  if (instalado()) document.documentElement.style.overscrollBehaviorY = 'contain';
  if (!window.CloseWatcher) return;
  let vigia = null;
  const conferir = () => {
    const tem = [...document.querySelectorAll(JANELAS)].some((x) => !x.matches('.saindo, .entrada--sai'));
    if (tem && !vigia) {
      vigia = new CloseWatcher();
      vigia.onclose = () => { vigia = null; voltarUma(); conferir(); };
    } else if (!tem && vigia) { vigia.destroy(); vigia = null; }
  };
  new MutationObserver(conferir).observe(document.body, { childList: true });
}
