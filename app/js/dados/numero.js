// O número no ícone do app. O servidor de avisos manda ao iPhone quantos movimentos
// faltam confirmar; com o Vard aberto, quem põe o número é `numeroNoIcone` (telas/vencendo.js).
import { ehAndroid } from '../ui/aparelho.js';
import { SERVIDOR } from './servidor.js';
import { chaveDaCaixa, enderecoDoAtalho } from './caixa.js';

const LIGADO = 'norte:numero'; // o endereço em que este aparelho está cadastrado
const PAUSADO = 'pausado';
const CHEGOU = 'norte:numero-chegou'; // o endereço por onde o atalho já falou com o servidor

export const temNumero = () => !!SERVIDOR;
const registro = async () => (await navigator.serviceWorker?.getRegistration()) || null;
/** No iPhone só existe com o Vard aberto pela tela de início. O Android não põe número no ícone: lá vale o aviso (sw.js). */
export const podeNumero = () => 'PushManager' in window && 'Notification' in window && (!!navigator.setAppBadge || ehAndroid());
export const numeroNegado = () => 'Notification' in window && Notification.permission === 'denied';
export const numeroLigado = (dados) => podeNumero() && Notification.permission === 'granted' && localStorage.getItem(LIGADO) === enderecoDoAtalho(dados);
/** A pessoa quer ver no ícone os movimentos que faltam confirmar? */
export const numeroPedido = () => !!localStorage.getItem(LIGADO);
/** O atalho já usa o endereço do servidor? */
export const atalhoAtualizado = (dados) => localStorage.getItem(CHEGOU) === enderecoDoAtalho(dados);
export const marcarAtualizado = (dados) => localStorage.setItem(CHEGOU, enderecoDoAtalho(dados));

async function mandar(endereco, corpo) {
  const r = await fetch(endereco, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(corpo), keepalive: true });
  if (!r.ok) throw Object.assign(new Error(`servidor ${r.status}`), { status: r.status });
  return r.json();
}

const deB64 = (s) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
const mesmaChave = (inscricao, chave) => {
  const atual = new Uint8Array(inscricao.options.applicationServerKey || []);
  return atual.length === chave.length && atual.every((n, i) => n === chave[i]);
};

async function cadastrar(dados) {
  const reg = await registro();
  if (!reg) throw new Error('sem service worker');
  const r = await fetch(`${SERVIDOR}/chave`);
  if (!r.ok) throw new Error(`servidor ${r.status}`);
  const chave = deB64((await r.json()).chave);
  let inscricao = await reg.pushManager.getSubscription();
  if (inscricao && !mesmaChave(inscricao, chave)) { await inscricao.unsubscribe(); inscricao = null; }
  inscricao ||= await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: chave });
  const endereco = enderecoDoAtalho(dados);
  const { ultimo } = await mandar(`${endereco}/aparelho`, inscricao.toJSON());
  localStorage.setItem(LIGADO, endereco);
  if (ultimo) localStorage.setItem(CHEGOU, endereco);
}

/** Pede a permissão (só vale dentro de um toque) e cadastra o aparelho. */
export async function ligarNumero(dados) {
  if (await Notification.requestPermission() !== 'granted') return false;
  await cadastrar(dados);
  return true;
}

/** Este aparelho deixa de receber. */
export async function desligarNumero() {
  const endereco = localStorage.getItem(LIGADO);
  if (!endereco) return;
  localStorage.removeItem(LIGADO);
  try {
    navigator.clearAppBadge?.();
    const inscricao = await (await registro())?.pushManager.getSubscription();
    if (inscricao && endereco !== PAUSADO) await mandar(`${endereco}/sair`, { endpoint: inscricao.endpoint });
  } catch (e) { console.warn('Norte: número no ícone', e?.status || e); }
}

/** Saiu da conta: para de receber, e volta sozinho quando alguém entrar. */
export async function pausarNumero() {
  navigator.clearAppBadge?.()?.catch?.(() => {}); // as contas a pagar também são de quem saiu
  if (!localStorage.getItem(LIGADO)) return;
  await desligarNumero();
  localStorage.setItem(LIGADO, PAUSADO);
}

let espera = 0;
let conferido = null; // o endereço já conferido nesta abertura
/** Com o app aberto: conta ao servidor quantos movimentos faltam e tira os avisos que já foram vistos. */
export function acertarNumero(dados, n) {
  if (!temNumero() || !podeNumero() || !localStorage.getItem(LIGADO) || !chaveDaCaixa(dados)) return;
  clearTimeout(espera); // lançar vários de uma vez manda só o número final
  espera = setTimeout(async () => {
    if (Notification.permission !== 'granted' || !localStorage.getItem(LIGADO)) return;
    try {
      (await (await registro())?.getNotifications?.())?.forEach((a) => a.close());
      const endereco = enderecoDoAtalho(dados);
      // o iPhone pode trocar a inscrição sozinho: confere uma vez por abertura
      if (conferido !== endereco || !numeroLigado(dados)) { await cadastrar(dados); conferido = endereco; }
      await mandar(`${endereco}/visto`, { n });
    } catch (e) { console.warn('Norte: número no ícone', e?.status || e); }
  }, 300);
}
