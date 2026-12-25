// O aviso que chega ao iPhone: o que ele diz, a cifra (RFC 8291) e a assinatura
// (VAPID, RFC 8292). Só usa WebCrypto, para rodar igual no servidor e nos testes.
export const APP = 'https://app.vard-app.workers.dev/app/';
/** De onde o Varde pode falar com este servidor, e o que o aviso abre em cada caso. */
export const ENDERECOS = { 'https://app.vard-app.workers.dev': APP, 'https://mauroteodoro.github.io': 'https://mauroteodoro.github.io/fp/app/' };

/** A mesma peneira do app: propaganda e compra recusada não contam. */
import { ehMovimento, peneirar, separarApp } from '../app/js/motor/peneira.js';
export { ehMovimento };

const MAX_TEXTO = 600; // o que a regra do Firestore aceita (firestore-caixa.rules)
/** O corpo que vai para a caixa. Uma aspa ou quebra de linha no aviso do banco quebra o JSON montado
 *  à mão, e um texto longo é recusado: aqui os dois são acertados. O que não é dinheiro (código de
 *  segurança, novidades) vai em branco: conta como envio, mas o texto não é guardado. */
export function corpoDaCaixa(corpo) {
  let texto;
  try { texto = JSON.parse(corpo).fields.texto.stringValue; } catch {
    texto = corpo.match(/^\s*\{\s*"fields"\s*:\s*\{\s*"texto"\s*:\s*\{\s*"stringValue"\s*:\s*"([\s\S]*)"\s*\}\s*\}\s*\}\s*$/)?.[1];
  }
  if (typeof texto !== 'string') return corpo;
  texto = texto.replace(/\s+/g, ' ').slice(0, MAX_TEXTO);
  if (!ehTeste(texto) && peneirar(separarApp(texto).texto).tipo === 'nada') texto = ' |  | ';
  return JSON.stringify({ fields: { texto: { stringValue: texto } } });
}

/** O que o próprio Varde manda quando a pessoa toca em Testar ou Conferir. */
export const ehTeste = (texto) => texto.startsWith('Vard | Teste | ');

/** Aviso declarativo: o próprio iPhone mostra e põe o número, sem precisar abrir o app. */
export const avisoDe = (n, app = APP) => ({
  web_push: 8030,
  notification: {
    title: n === 1 ? '1 movimento para confirmar' : `${n} movimentos para confirmar`,
    body: 'Toque para abrir a Carteira.', lang: 'pt-BR', navigate: `${app}#/inicio`, silent: true, app_badge: String(n),
  },
  app_badge: String(n),
});

const te = new TextEncoder();
const b64 = (bytes) => btoa(String.fromCharCode(...new Uint8Array(bytes))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const deB64 = (s) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
const juntar = (...partes) => {
  const tudo = new Uint8Array(partes.reduce((s, p) => s + p.length, 0));
  partes.reduce((i, p) => { tudo.set(p, i); return i + p.length; }, 0);
  return tudo;
};

const EC = { name: 'ECDSA', namedCurve: 'P-256' }, DH = { name: 'ECDH', namedCurve: 'P-256' };
export async function novaChave() {
  const par = await crypto.subtle.generateKey(EC, true, ['sign', 'verify']);
  return { publica: b64(await crypto.subtle.exportKey('raw', par.publicKey)), privada: await crypto.subtle.exportKey('jwk', par.privateKey) };
}

export async function assinar(endpoint, { publica, privada }) {
  const parte = (o) => b64(te.encode(JSON.stringify(o)));
  const corpo = `${parte({ typ: 'JWT', alg: 'ES256' })}.${parte({ aud: new URL(endpoint).origin, exp: Math.floor(Date.now() / 1000) + 12 * 3600, sub: APP })}`;
  const chave = await crypto.subtle.importKey('jwk', privada, EC, false, ['sign']);
  return `vapid t=${corpo}.${b64(await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, chave, te.encode(corpo)))}, k=${publica}`;
}

const derivar = async (segredo, sal, info, bits) => new Uint8Array(await crypto.subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt: sal, info },
  await crypto.subtle.importKey('raw', segredo, 'HKDF', false, ['deriveBits']), bits));

/** Só o aparelho que se cadastrou consegue abrir. `fixo` é para conferir com o exemplo da norma. */
export async function cifrar(texto, { p256dh, auth }, fixo = {}) {
  const dele = deB64(p256dh);
  const par = fixo.par || await crypto.subtle.generateKey(DH, true, ['deriveBits']);
  const sal = fixo.sal || crypto.getRandomValues(new Uint8Array(16));
  const minha = new Uint8Array(await crypto.subtle.exportKey('raw', par.publicKey));
  const comum = new Uint8Array(await crypto.subtle.deriveBits({ name: 'ECDH', public: await crypto.subtle.importKey('raw', dele, DH, false, []) }, par.privateKey, 256));
  const base = await derivar(comum, deB64(auth), juntar(te.encode('WebPush: info\0'), dele, minha), 256);
  const chave = await crypto.subtle.importKey('raw', await derivar(base, sal, te.encode('Content-Encoding: aes128gcm\0'), 128), 'AES-GCM', false, ['encrypt']);
  const iv = await derivar(base, sal, te.encode('Content-Encoding: nonce\0'), 96);
  const cifrado = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, chave, juntar(te.encode(texto), Uint8Array.of(2))));
  return juntar(sal, Uint8Array.of(0, 0, 16, 0, minha.length), minha, cifrado);
}
