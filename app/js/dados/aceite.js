// O aceite dos Termos de Uso, guardado na conta: { versao, em }. É a prova de que
// a pessoa concordou, e com qual texto. Vai direto, sem o backup de gravacao.js: não
// mexe em nenhum dado dela e, numa conta nova, ainda não há o que copiar.
import { escrever } from '../firebase.js';
import { insistir } from './fila.js';
import { VERSAO } from '../textos/legais.js';

export const aceitou = (dados) => (dados.brutos.raiz.termos?.versao || '') >= VERSAO;

export function guardarAceite(dados) {
  const termos = { versao: VERSAO, em: new Date().toISOString() };
  dados.brutos.raiz.termos = termos;
  return insistir(() => escrever.campos(['userData', dados.uid], { termos }))
    .catch((e) => { delete dados.brutos.raiz.termos; console.warn('Varde: aceite', e?.code || e); }); // pergunta de novo na próxima vez
}
