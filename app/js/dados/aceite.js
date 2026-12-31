// O aceite dos Termos de Uso, guardado na conta: { versao, em }. É a prova de que
// a pessoa concordou, e com qual texto. Vai direto, sem o backup de gravacao.js: não
// mexe em nenhum dado dela e, numa conta nova, ainda não há o que copiar.
// Até o Firebase confirmar, fica também no aparelho: fechar o app logo depois de
// concordar não faz perguntar de novo.
import { escrever } from '../firebase.js';
import { insistir } from './fila.js';
import { VERSAO, maior, mudancasAAceitar } from '../textos/legais.js';

const chave = (uid) => `norte:aceite:${uid}`;
const aEnviar = (uid) => { try { return JSON.parse(localStorage.getItem(chave(uid))); } catch { return null; } };
const lembrar = (uid, termos) => { try { if (termos) localStorage.setItem(chave(uid), JSON.stringify(termos)); else localStorage.removeItem(chave(uid)); } catch { /* sem armazenamento */ } };

/** A versão com que a pessoa concordou por último, ou '' se nunca. */
export const versaoAceita = (dados) => maior(dados.brutos.raiz.termos?.versao, aEnviar(dados.uid)?.versao);
/** O último aceite, { versao, em }, ou null: é o que o Perfil mostra. */
export const aceiteDe = (dados) => aEnviar(dados.uid) || dados.brutos.raiz.termos || null;
/** Concordou, e nada importante mudou desde então? */
export const aceitou = (dados) => !!versaoAceita(dados) && !mudancasAAceitar(versaoAceita(dados)).length;

function enviar(dados, termos) {
  dados.brutos.raiz.termos = termos;
  return insistir(() => escrever.campos(['userData', dados.uid], { termos }))
    .then(() => lembrar(dados.uid, null))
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
  if (!termos) return;
  if (maior(termos.versao, dados.brutos.raiz.termos?.versao) !== dados.brutos.raiz.termos?.versao) enviar(dados, termos); else lembrar(dados.uid, null);
}
