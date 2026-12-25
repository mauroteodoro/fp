// Enquanto a pessoa fala, a tela não apaga sozinha: apagada, o iPhone corta o microfone
// no meio da frase. Vale no iPhone a partir do iOS 18.4, também com o app na tela de início.

/** Segura a tela acesa. Devolve a função que a solta. */
export function segurarTela() {
  let trava = null, soltou = false;
  (async () => {
    try {
      trava = await navigator.wakeLock?.request('screen');
      if (soltou) trava?.release().catch(() => {});
    } catch (e) { console.warn('Norte: tela acesa', e?.name); } // bateria fraca, aparelho antigo: grava do mesmo jeito
  })();
  return () => { if (soltou) return; soltou = true; trava?.release().catch(() => {}); };
}
