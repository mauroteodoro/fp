// Em que aparelho o Varde está aberto e se já mora na tela inicial. O Chrome do
// Android oferece a instalação por um evento, que chega cedo e só pode ser usado
// uma vez: ele fica guardado aqui até a pessoa tocar em Instalar.
const ua = navigator.userAgent;
export const ehIOS = () => /iPad|iPhone|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
export const ehAndroid = () => /Android/.test(ua);
export const ehCelular = () => ehIOS() || ehAndroid();
export const instalado = () => navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;
/** Só ensina a instalar quem está no navegador do celular. */
export const faltaInstalar = () => ehCelular() && !instalado();

/** Qual navegador, para apontar o botão certo: 'dentro' é o de outro app (Instagram…), que não instala nada. */
export function navegador() {
  if (/Instagram|FBAN|FBAV|FB_IAB|TikTok|musical_ly|Snapchat|LinkedInApp|; wv\)/.test(ua)) return 'dentro';
  if (ehIOS()) {
    if (/CriOS|EdgiOS/.test(ua)) return 'chrome-ios';
    if (/FxiOS/.test(ua)) return 'firefox-ios';
    // o Safari esconde a versão do iOS, mas diz a dele, que é a mesma
    const v = Number(ua.match(/Version\/(\d+)/)?.[1]) || 0;
    return v >= 27 ? 'safari-27' : v >= 26 ? 'safari-26' : 'safari';
  }
  return /SamsungBrowser/.test(ua) ? 'samsung' : /Firefox/.test(ua) ? 'firefox' : 'chrome';
}

let pedido = null;
const avisados = new Set();
const avisar = () => avisados.forEach((fn) => fn());
if (ehAndroid()) {
  addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); pedido = e; avisar(); });
  addEventListener('appinstalled', () => { pedido = null; });
}
/** O aparelho deixa instalar com um toque? */
export const instalaComToque = () => !!pedido;
/** Chama `fn` quando isso mudar; devolve a função que para de avisar. */
export const aoPoderInstalar = (fn) => { avisados.add(fn); return () => avisados.delete(fn); };
/** Abre a pergunta do Android (só vale dentro de um toque). Verdadeiro se a pessoa aceitou. */
export async function instalar() {
  const p = pedido;
  if (!p) return false;
  pedido = null; // o navegador não deixa usar o mesmo pedido de novo; se ela recusar, manda outro mais tarde
  await p.prompt();
  const aceitou = (await p.userChoice).outcome === 'accepted';
  avisar();
  return aceitou;
}
