// O Firebase visto pelo servidor, com a chave de administrador do projeto. Só
// servidor/pessoas.js usa isto. A chave é o arquivo .json de uma conta de serviço e fica
// só no painel da Cloudflare, no segredo FIREBASE_ADMIN; nunca aqui nem no app.
//
// Endereços conferidos em identitytoolkit.googleapis.com e firestore.googleapis.com
// ($discovery/rest?version=v1) em 25/12/2026.
const LOGINS = 'https://identitytoolkit.googleapis.com/v1/projects';
const BANCO = 'https://firestore.googleapis.com/v1';
const POR_PAGINA = 1000; // o máximo do Firebase
const POR_LISTA = 300;

const falha = (codigo) => Object.assign(new Error(codigo), { codigo });
const base64url = (bytes) => btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const parte = (obj) => base64url(new TextEncoder().encode(JSON.stringify(obj)));

let passe = null; // { de, valor, ate }: vale uma hora

/** Troca a chave por um passe de uma hora (OAuth 2.0 para contas de serviço). */
async function pegarPasse(segredo) {
  if (passe?.de === segredo && Date.now() < passe.ate) return passe.valor;
  let assinado;
  try {
    const { client_email: iss, private_key: pem } = JSON.parse(segredo);
    const der = Uint8Array.from(atob(pem.replace(/-----[^-]+-----|\s/g, '')), (c) => c.charCodeAt(0));
    const chave = await crypto.subtle.importKey('pkcs8', der, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['sign']);
    const iat = Math.floor(Date.now() / 1000);
    const texto = `${parte({ alg: 'RS256', typ: 'JWT' })}.${parte({ iss, scope: 'https://www.googleapis.com/auth/cloud-platform', aud: 'https://oauth2.googleapis.com/token', iat, exp: iat + 3600 })}`;
    assinado = `${texto}.${base64url(new Uint8Array(await crypto.subtle.sign('RSASSA-PKCS1-v1_5', chave, new TextEncoder().encode(texto))))}`;
  } catch { throw falha('chave'); }
  const r = await fetch('https://oauth2.googleapis.com/token', { method: 'POST', body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion: assinado }) });
  if (!r.ok) throw falha(r.status < 500 ? 'chave' : 'google');
  const { access_token: valor, expires_in: dura } = await r.json();
  passe = { de: segredo, valor, ate: Date.now() + (dura - 120) * 1000 };
  return valor;
}

/** As operações de administrador. `limite`: quantas idas ao Google cabem num pedido (a Cloudflare grátis dá 50). */
export function administrador(env, projeto, { limite = 40 } = {}) {
  if (!env.FIREBASE_ADMIN) throw falha('chave');
  let idas = 0;
  const chamar = async (url, corpo) => {
    const valor = await pegarPasse(env.FIREBASE_ADMIN);
    idas += 1;
    const r = await fetch(url, { method: corpo ? 'POST' : 'GET', headers: { Authorization: `Bearer ${valor}`, ...(corpo ? { 'Content-Type': 'application/json' } : {}) }, body: corpo && JSON.stringify(corpo) });
    if (!r.ok) throw falha(r.status === 401 || r.status === 403 ? 'chave' : 'google');
    return r.json();
  };
  const contas = `${LOGINS}/${projeto}/accounts`;
  const documentos = `projects/${projeto}/databases/(default)/documents`;

  return {
    /** Todos os cadastros, como o Firebase os guarda. */
    async listar() {
      const todos = [];
      let pagina = '';
      do {
        const r = await chamar(`${contas}:batchGet?${new URLSearchParams({ maxResults: POR_PAGINA, ...(pagina ? { nextPageToken: pagina } : {}) })}`);
        todos.push(...(r.users || []));
        pagina = r.nextPageToken || '';
      } while (pagina);
      return todos;
    },
    achar: async (uid) => (await chamar(`${contas}:lookup`, { localId: [uid] })).users?.[0] || null,
    mudar: (uid, campos) => chamar(`${contas}:update`, { localId: uid, ...campos }),
    apagarAcesso: (uid) => chamar(`${contas}:delete`, { localId: uid }),
    /** Apaga o documento e tudo o que há dentro dele. Devolve false se não coube num pedido só: é chamar de novo. */
    async apagarTudo(caminho) {
      const raiz = `${documentos}/${caminho}`;
      const apagar = (nomes) => chamar(`${BANCO}/${documentos}:commit`, { writes: nomes.map((nome) => ({ delete: nome })) });
      const { collectionIds = [] } = await chamar(`${BANCO}/${raiz}:listCollectionIds`, { pageSize: 100 });
      for (const colecao of collectionIds) {
        for (;;) {
          if (idas + 4 > limite) return false;
          const { documents = [] } = await chamar(`${BANCO}/${raiz}/${encodeURIComponent(colecao)}?${new URLSearchParams({ pageSize: POR_LISTA, 'mask.fieldPaths': 'id' })}`);
          if (!documents.length) break;
          await apagar(documents.map((d) => d.name));
        }
      }
      await apagar([raiz]);
      return true;
    },
  };
}
