// Avisa que a pessoa mudou uma preferência, para ela ir também para a conta
// (main.js escuta e chama dados/preferencias.js).
export const escolheu = (qual) => dispatchEvent(new CustomEvent('vard:preferencia', { detail: qual }));
