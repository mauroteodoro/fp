// O aceite dos Termos de Uso, guardado na conta: { versao, em }. É a prova de que
// a pessoa concordou, e com qual texto. Vai direto, sem o backup de gravacao.js: não
// mexe em nenhum dado dela e, numa conta nova, ainda não há o que copiar.
// Fica também no aparelho, para sempre: aceita uma versão, ela nunca mais é
// perguntada ali, mesmo que a conta volte de uma cópia antiga ou a rede falhe.
import { escrever } from '../firebase.js';
import { insistir } from './fila.js';
import { VERSAO, maior, mudancasAAceitar } from '../textos/legais.js';

const chave = (uid) => `norte:aceite:${uid}`;
const aEnviar = (uid) => { try { return JSON.parse(localStorage.getItem(chave(uid))); } catch { return null; } };
const lembrar = (uid, termos) => { try { localStorage.setItem(chave(uid), JSON.stringify(termos)); } catch { /* sem armazenamento */ } };

// "Depois": a mesma versão só volta a ser perguntada daí a uma semana.
const ESPERA = 7 * 86400000;
const chaveDepois = (uid) => `norte:aceite-depois:${uid}`;
export const deixarParaDepois = (uid, agora = Date.now()) => { try { localStorage.setItem(chaveDepois(uid), JSON.stringify({ versao: VERSAO, em: agora })); } catch { /* sem armazenamento */ } };
export function ficouParaDepois(uid, agora = Date.now()) {
  try { const d = JSON.parse(localStorage.getItem(chaveDepois(uid))); return d?.versao === VERSAO && agora - d.em < ESPERA; } catch { return false; }
}

/** A versão com que a pessoa concordou por último, ou '' se nunca. */
export const versaoAceita = (dados) => maior(dados.brutos.raiz.termos?.versao, aEnviar(dados.uid)?.versao);
/** O último aceite, { versao, em }, ou null: é o que o Perfil mostra. */
export const aceiteDe = (dados) => aEnviar(dados.uid) || dados.brutos.raiz.termos || null;
/** Concordou, e nada importante mudou desde então? */
export const aceitou = (dados) => !!versaoAceita(dados) && !mudancasAAceitar(versaoAceita(dados)).length;

function enviar(dados, termos) {
  dados.brutos.raiz.termos = termos;
  return insistir(() => escrever.campos(['userData', dados.uid], { termos }))
    .then(() => lembrar(dados.uid, { ...termos, enviado: true }))
    .catch((e) => console.warn('Vard: aceite', e?.code || e)); // segue no aparelho e vai na próxima abertura
}
export function guardarAceite(dados) {
  const termos = { versao: VERSAO, em: new Date().toISOString() };
  lembrar(dados.uid, termos);
  return enviar(dados, termos);
}
/** O aceite que não chegou ao Firebase da última vez vai agora. */
export function reenviarAceite(dados) {
  const termos = aEnviar(dados.uid);
  if (!termos || (termos.enviado && dados.brutos.raiz.termos?.versao)) return;
  if (maior(termos.versao, dados.brutos.raiz.termos?.versao) !== dados.brutos.raiz.termos?.versao) enviar(dados, { versao: termos.versao, em: termos.em }); else lembrar(dados.uid, { ...termos, enviado: true });
}
