// Jeito de app nativo na tela inicial do celular: sem zoom de pinça nem de duplo
// toque. O viewport já pede maximum-scale=1 e o CSS tem touch-action: manipulation,
// mas o Safari do iPhone ignora o primeiro para a pinça; por isso os gestos dele
// (gesturestart/gesturechange) e o toque com dois dedos são cancelados aqui.
// Campos usam letra de 16px ou mais, então o iPhone também não aproxima ao digitar.
export function travarZoom() {
  const cancelar = (e) => e.preventDefault();
  for (const tipo of ['gesturestart', 'gesturechange', 'gestureend']) document.addEventListener(tipo, cancelar, { passive: false });
  document.addEventListener('touchmove', (e) => { if (e.touches.length > 1 || (e.scale !== undefined && e.scale !== 1)) e.preventDefault(); }, { passive: false });
}
