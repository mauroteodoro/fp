// A caixa das notificações do banco: o app Atalhos do iPhone (ou o MacroDroid, no Android) deixa o texto em
//   caixa/{uid}/{chave}/{item} = { texto }
// e o Varde lê, mostra para confirmar e apaga. A chave é sorteada, fica no
// documento da pessoa e só serve para deixar textos, nunca para ler dados. As
// regras que o Firestore precisa ter estão em firestore-caixa.rules.
import { usuarioAtual, enderecoDocumentos, escrever } from '../firebase.js';
import { gravarRaiz } from './gravacao.js';
import { SERVIDOR, PORTA_TEXTO } from './servidor.js';

const LETRAS = 'abcdefghijkmnpqrstuvwxyz23456789';
const sortear = () => [...crypto.getRandomValues(new Uint8Array(32))].map((n) => LETRAS[n % LETRAS.length]).join('');

export const chaveDaCaixa = (dados) => dados.brutos.raiz.caixaNotificacoes || '';
const enderecoDaCaixa = (dados) => `${enderecoDocumentos}/caixa/${dados.uid}/${chaveDaCaixa(dados)}`;
/** Para onde o Atalhos manda: o servidor de avisos, que guarda na mesma caixa. O
 *  endereço direto do Firestore, de quem criou o atalho antes, continua valendo. */
export const enderecoDoAtalho = (dados) => (SERVIDOR ? `${SERVIDOR}/${dados.uid}/${chaveDaCaixa(dados)}` : enderecoDaCaixa(dados));

/** O endereço do MacroDroid, no Android: ele cola a notificação sem cuidar das aspas, então manda texto puro. */
export const enderecoDoMacro = (dados) => `${PORTA_TEXTO}/${dados.uid}/${chaveDaCaixa(dados)}`;

/** Quando o atalho mandou algo pela última vez, segundo o servidor (ou null). */
export async function ultimoEnvio(dados) {
  if (!SERVIDOR || !chaveDaCaixa(dados)) return null;
  const r = await fetch(`${enderecoDoAtalho(dados)}/estado`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' });
  if (!r.ok) throw Object.assign(new Error(`servidor ${r.status}`), { status: r.status });
  return (await r.json()).ultimo || null;
}

/** Liga (ou troca o endereço: o antigo para de funcionar na hora). */
export const ligarCaixa = (dados) => gravarRaiz(dados, { caixaNotificacoes: sortear() });
export const desligarCaixa = (dados) => gravarRaiz(dados, { caixaNotificacoes: '' });

/** As notificações que chegaram: [{ id, texto, quando }]. */
export async function lerCaixa(dados) {
  if (!chaveDaCaixa(dados)) return [];
  // pela REST, porque só ela conta a hora em que cada uma chegou
  const token = await usuarioAtual().getIdToken();
  const r = await fetch(`${enderecoDaCaixa(dados)}?pageSize=300`, { headers: { Authorization: `Bearer ${token}` }, cache: 'no-store' });
  if (!r.ok) throw Object.assign(new Error(`caixa ${r.status}`), { status: r.status });
  const { documents = [] } = await r.json();
  return documents.map((d) => ({ id: d.name.split('/').pop(), texto: d.fields?.texto?.stringValue || '', quando: new Date(d.createTime) }));
}

export const tirarDaCaixa = (dados, id) => escrever.apagar(['caixa', dados.uid, chaveDaCaixa(dados), id]);

/** Deixa um texto do mesmo jeito que o Atalhos: sem a conta da pessoa. */
export async function deixarNaCaixa(dados, texto) {
  const r = await fetch(enderecoDoAtalho(dados), { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ fields: { texto: { stringValue: texto } } }) });
  if (!r.ok) throw Object.assign(new Error(`caixa ${r.status}`), { status: r.status });
  return (await r.json()).name.split('/').pop();
}
