// Lista os documentos de uma coleção pela REST: ela responde sempre do servidor (sem
// conexão, o Firebase devolve uma lista vazia) e traz só os campos pedidos.
import { usuarioAtual, enderecoDocumentos } from '../firebase.js';

const valor = (v) => {
  if ('mapValue' in v) return campos(v.mapValue.fields);
  if ('integerValue' in v) return Number(v.integerValue);
  return v.stringValue ?? v.doubleValue ?? v.booleanValue ?? null;
};
const campos = (f = {}) => Object.fromEntries(Object.entries(f).map(([k, v]) => [k, valor(v)]));

const falha = (msg, code) => Object.assign(new Error(msg), { code });

/** [{ id, campos }]. Sem conexão, o erro tem o código 'unavailable', como no Firebase. */
export async function listarDocumentos(caminho, pedidos) {
  const docs = [];
  let pagina = '';
  do {
    const busca = new URLSearchParams([['pageSize', 300], ...pedidos.map((c) => ['mask.fieldPaths', c]), ...(pagina ? [['pageToken', pagina]] : [])]);
    let r;
    try {
      const token = await usuarioAtual().getIdToken();
      r = await fetch(`${enderecoDocumentos}/${caminho.join('/')}?${busca}`, { headers: { Authorization: `Bearer ${token}` }, cache: 'no-store' });
    } catch (e) {
      // fetch sem rede dá TypeError; renovar o acesso sem rede, o código do Firebase
      if (e instanceof TypeError || e?.code === 'auth/network-request-failed') throw falha('sem conexão', 'unavailable');
      throw e;
    }
    if (!r.ok) throw falha(`${caminho[2] || caminho[0]} ${r.status}`, r.status >= 500 ? 'unavailable' : `http-${r.status}`);
    const { documents = [], nextPageToken = '' } = await r.json();
    docs.push(...documents.map((d) => ({ id: decodeURIComponent(d.name.split('/').pop()), campos: campos(d.fields) })));
    pagina = nextPageToken;
  } while (pagina);
  return docs;
}
