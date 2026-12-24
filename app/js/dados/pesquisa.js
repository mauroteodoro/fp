// A pesquisa de público: as respostas vão para o servidor do app (servidor/pesquisa.js),
// longe dos dados da pessoa. Na conta fica só se ela aceitou, qual versão e quando.
import { usuarioAtual } from '../firebase.js';
import { gravarRaiz } from './gravacao.js';
import { VERSAO_PESQUISA } from '../motor/pesquisa.js';

async function chamar(metodo, corpo, caminho = '') {
  const token = await usuarioAtual().getIdToken();
  const r = await fetch(`/pesquisa${caminho}`, {
    method: metodo, cache: 'no-store', signal: AbortSignal.timeout(20000),
    headers: { Authorization: `Bearer ${token}`, ...(corpo ? { 'Content-Type': 'application/json' } : {}) },
    body: corpo ? JSON.stringify(corpo) : undefined,
  });
  if (!r.ok) throw new Error(`pesquisa ${r.status}`);
  return r.json();
}

const marcar = (dados, aceite) => gravarRaiz(dados, { pesquisa: { aceite, versao: VERSAO_PESQUISA, em: new Date().toISOString() } });

export const participa = (dados) => dados.brutos.raiz.pesquisa?.aceite === true;
/** Nunca respondeu ao convite: nem sim, nem não. */
export const semResposta = (dados) => !dados.brutos.raiz.pesquisa;

/** { respostas (ou null), dono }: `dono` pode ver os totais. */
export const lerPesquisa = () => chamar('GET');
export const lerTotais = () => chamar('GET', null, '/totais');
export async function enviarPesquisa(dados, respostas) {
  await chamar('PUT', { aceito: true, respostas });
  await marcar(dados, true);
}
export async function retirarPesquisa(dados) {
  await apagarRespostas();
  await marcar(dados, false);
}
export const recusarPesquisa = (dados) => marcar(dados, false);
/** Só as respostas no servidor (também usado ao apagar a conta). */
export const apagarRespostas = () => chamar('DELETE');
