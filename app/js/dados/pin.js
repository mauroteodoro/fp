// O bloqueio do Vard: o PIN e a biometria do aparelho (Face ID ou digital), cada um
// sozinho ou os dois. O PIN também confirma ações importantes (apagar a conta), mesmo
// quando não é pedido para abrir. Fica só neste aparelho (a conta lembra apenas o que
// estava ligado, dados/preferencias.js): do PIN guarda um resumo com
// sal, nunca os números. É uma porta para quem pegar o celular desbloqueado; não
// embaralha os dados (isso é outra coisa).
import { escolheu } from '../ui/escolha.js';
import { instalado } from '../ui/aparelho.js';

const CHAVE = 'norte:pin';
const ABERTO = 'norte:pin-aberto'; // sessionStorage: última vez em que o app estava aberto e desbloqueado
const VOLTAS = 210000;
export const TAMANHO = 4;
/** No navegador, abrir a página de novo até este tempo depois não pede o PIN. */
export const FOLGA = 60 * 1000;

const ler = () => { try { return JSON.parse(localStorage.getItem(CHAVE)); } catch { return null; } };
const guardar = (v) => localStorage.setItem(CHAVE, JSON.stringify(v));

const texto = (bytes) => btoa(String.fromCharCode(...new Uint8Array(bytes)));
const bytes = (t) => Uint8Array.from(atob(t), (c) => c.charCodeAt(0));
async function resumo(pin, sal) {
  const chave = await crypto.subtle.importKey('raw', new TextEncoder().encode(pin), 'PBKDF2', false, ['deriveBits']);
  return texto(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: sal, iterations: VOLTAS }, chave, 256));
}

export const temPin = () => !!ler()?.resumo;
/** O app pede algo para abrir? */
export const temBloqueio = () => pinAbre() || usaBiometria();
/** O PIN é pedido para abrir? (`soConfirma`: só serve para ações importantes.) */
export const pinAbre = () => temPin() && !ler().soConfirma;
export const pedirPinParaAbrir = (sim) => { const { recriar: _r, ...p } = ler() || {}; guardar({ ...p, soConfirma: !sim }); escolheu('bloqueio'); };

/** Um PIN novo só confirma ações, até ser ligado para abrir; na troca, continua como estava. */
export async function criarPin(pin) {
  const sal = crypto.getRandomValues(new Uint8Array(16));
  guardar({ ...ler(), soConfirma: !pinAbre(), sal: texto(sal), resumo: await resumo(pin, sal), erros: 0, ate: 0 });
  marcarAberto();
}

// ---------- O que a conta lembra ----------

/** O que está ligado para trancar a tela, sem nada do PIN em si; null se nada. */
export function oQueTranca() {
  const p = ler() || {}, comPin = pinAbre() || !!p.recriar;
  return p.biometria || comPin ? { ...(p.biometria && { biometria: p.biometria }), ...(comPin && { pin: true }) } : null;
}
/** Volta a ligar o que a conta lembrava. O PIN não foi junto: a pessoa cria outro. */
export function retomar({ biometria, pin: comPin }) {
  guardar({ ...ler(), ...(biometria && { biometria }), ...(comPin && { recriar: true }) });
  marcarAberto(); // acabou de entrar com a conta: não pede agora
}
export const faltaRecriarPin = () => !!ler()?.recriar;

/** Tira o PIN e a biometria: o aparelho abre direto. */
export function apagarBloqueio() {
  try { localStorage.removeItem(CHAVE); sessionStorage.removeItem(ABERTO); } catch { /* sem armazenamento */ }
}

/** Milissegundos que faltam para poder tentar de novo. */
export const espera = () => Math.max(0, Math.min((ler()?.ate || 0) - Date.now(), 15 * 60 * 1000));

/** Confere o PIN. Do quinto erro em diante, cada erro faz esperar: 30 s, 1 min, 2 min… até 15 min. */
export async function conferirPin(pin) {
  const p = ler();
  if (!p?.resumo || espera()) return false;
  const certo = await resumo(pin, bytes(p.sal)) === p.resumo;
  const erros = certo ? 0 : (p.erros || 0) + 1;
  guardar({ ...ler(), erros, ate: erros >= 5 ? Date.now() + Math.min(30000 * 2 ** (erros - 5), 15 * 60 * 1000) : 0 });
  return certo;
}

export function marcarAberto() { try { sessionStorage.setItem(ABERTO, String(Date.now())); } catch { /* sem armazenamento */ } }
/**
 * O app já estava aberto e desbloqueado, e a página só foi montada de novo (ele se
 * atualizou, ou o aparelho o descarregou enquanto a pessoa estava em outro)? No app
 * instalado a marca some quando ele é fechado, então vale sem prazo. No navegador ela pode
 * voltar junto com as abas de ontem: ali vale só por um minuto, ou se a aba foi descarregada.
 */
export function seguiaAberto() {
  try {
    const t = Number(sessionStorage.getItem(ABERTO));
    return t > 0 && (instalado() || !!document.wasDiscarded || (Date.now() - t >= 0 && Date.now() - t < FOLGA));
  } catch { return false; }
}

// ---------- Biometria ----------

export const nomeDaBiometria = () => (/iPhone|iPad/.test(navigator.userAgent) ? 'Face ID' : 'biometria');
/** Com o artigo, para o meio da frase. */
export const artigoDaBiometria = () => (nomeDaBiometria() === 'Face ID' ? 'o Face ID' : 'a biometria');
export const usaBiometria = () => !!ler()?.biometria;

export async function temBiometria() {
  try { return !!await window.PublicKeyCredential?.isUserVerifyingPlatformAuthenticatorAvailable(); } catch { return false; }
}

const sorteio = () => crypto.getRandomValues(new Uint8Array(32));

/** O aparelho pede o rosto (ou a digital) e cria a chave deste app. Precisa vir de um toque. */
export async function ligarBiometria() {
  const c = await navigator.credentials.create({ publicKey: {
    challenge: sorteio(), rp: { name: 'Vard' }, user: { id: sorteio(), name: 'Vard', displayName: 'Vard' },
    pubKeyCredParams: [{ type: 'public-key', alg: -7 }, { type: 'public-key', alg: -257 }],
    authenticatorSelection: { authenticatorAttachment: 'platform', userVerification: 'required', residentKey: 'discouraged' }, timeout: 60000,
  } });
  guardar({ ...ler(), biometria: texto(c.rawId) });
  escolheu('bloqueio');
  marcarAberto();
}
export function desligarBiometria() { const { biometria, ...resto } = ler() || {}; guardar(resto); escolheu('bloqueio'); }

/** Pede o rosto (ou a digital). Verdadeiro só se o aparelho confirmou a pessoa. */
export async function conferirBiometria() {
  const id = ler()?.biometria;
  if (!id) return false;
  const c = await navigator.credentials.get({ publicKey: { challenge: sorteio(), allowCredentials: [{ type: 'public-key', id: bytes(id), transports: ['internal'] }], userVerification: 'required', timeout: 60000 } });
  // bit 2 dos sinais: a pessoa foi verificada, não só "alguém tocou"
  return c?.response ? !!(new Uint8Array(c.response.authenticatorData)[32] & 4) : false;
}
