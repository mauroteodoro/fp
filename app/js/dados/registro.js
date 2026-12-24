// O registro do que mudou: a cada gravação, o documento principal (userData/{uid})
// ganha a lista dos documentos tocados, junto com eles (ou vai tudo, ou nada).
// Quem abre o app compara com o que já viu (dados/copia.js) e lê só esses.
//   mudancas = { epoca, lista: { [idDaMudanca]: '["despesas/12","contas/c_1"]' } }
// `epoca` nova quer dizer "releia tudo": usada em mudança grande e quando a lista enche.

/** As coleções que o aparelho guarda. O resto (anexos, backups) é lido só quando preciso. */
export const COLECOES = ['despesas', 'contas', 'categorias'];

export const LISTA_CHEIA = 300;
const MUITOS = 100;     // tocados de uma vez: sai mais barato reler tudo
const POR_ENVIO = 200;  // documentos por envio, bem abaixo do limite do Firestore
const UM_DIA = 24 * 60 * 60 * 1000;

export const sortearId = () => `m${[...crypto.getRandomValues(new Uint8Array(8))].map((n) => n.toString(16).padStart(2, '0')).join('')}`;

const tocado = ({ tipo, caminho }) => (tipo !== 'campos' && caminho.length === 4 && caminho[0] === 'userData' && COLECOES.includes(caminho[2]) ? `${caminho[2]}/${caminho[3]}` : null);

/** Passo que manda todos os aparelhos relerem tudo. */
export const passoReler = (uid) => ({ tipo: 'campos', caminho: ['userData', uid], dados: { mudancas: { epoca: sortearId(), lista: {} } } });

/**
 * Divide os passos em envios que chegam inteiros, cada um com o próprio registro.
 * Primeiro o que grava, só depois o que apaga. `quantas`: mudanças já na lista.
 */
export function montarEnvios(uid, passos, quantas = 0) {
  const ordenados = [...passos.filter((p) => p.tipo !== 'apagar'), ...passos.filter((p) => p.tipo === 'apagar')];
  const reler = quantas >= LISTA_CHEIA || passos.filter(tocado).length > MUITOS;
  const envios = [];
  for (let i = 0; i < ordenados.length; i += POR_ENVIO) {
    const lote = ordenados.slice(i, i + POR_ENVIO);
    const tocados = lote.map(tocado).filter(Boolean);
    if (!tocados.length) envios.push({ passos: lote, id: null });
    else if (reler) envios.push({ passos: [...lote, passoReler(uid)], id: null });
    else {
      const id = sortearId();
      envios.push({ passos: [...lote, { tipo: 'campos', caminho: ['userData', uid], dados: { mudancas: { lista: { [id]: JSON.stringify(tocados) } } }, so: [`mudancas.lista.${id}`] }], id });
    }
  }
  return envios;
}

/**
 * O que falta ler para a cópia ficar igual ao Firebase: a lista de "colecao/id"
 * (vazia = nada mudou) ou null, quando é preciso reler tudo.
 */
export function oQueMudou(copia, registro, agora = Date.now()) {
  if (!copia || copia.epoca !== (registro.epoca || '')) return null;
  // releitura completa de tempos em tempos, por garantia. A primeira vem logo: outro
  // aparelho ainda pode gravar com a versão antiga do app, que não registra nada
  const idade = agora - copia.completaEm;
  if (!(idade >= 0 && idade < (copia.completas > 1 ? 30 : 2) * UM_DIA)) return null;
  const novos = new Set();
  try {
    for (const [id, tocados] of Object.entries(registro.lista || {})) if (!copia.vistos.has(id)) JSON.parse(tocados).forEach((t) => novos.add(t));
  } catch { return null; }
  if (novos.size > MUITOS || [...novos].some((t) => !COLECOES.includes(t.split('/')[0]))) return null;
  return [...novos];
}

/** Aplica na cópia o que esta gravação mudou e, com `id`, lembra que ela já foi vista. */
export function aplicarNaCopia(copia, passos, id) {
  for (const p of passos) {
    if (p.tipo === 'campos' && p.caminho.length === 2 && copia.raiz) {
      const { mudancas: _registro, ...campos } = p.dados;
      Object.assign(copia.raiz, campos);
    }
    if (!tocado(p)) continue;
    const [, , colecao, doc] = p.caminho;
    if (p.tipo === 'apagar') copia[colecao].delete(doc); else copia[colecao].set(doc, p.dados);
  }
  if (id) copia.vistos.add(id);
}
