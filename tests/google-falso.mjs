// O Google visto por servidor/firebase.js, em memória: o passe, a lista de cadastros e o
// Firestore. Confere a assinatura do pedido, como o de verdade.
import { generateKeyPairSync, createVerify } from 'node:crypto';

const { privateKey, publicKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
export const CHAVE = JSON.stringify({ client_email: 'servidor@teste', private_key: privateKey.export({ type: 'pkcs8', format: 'pem' }) }, null, 2);

/** `usuarios`: como o Firebase os devolve; `docs`: { 'userData/ana': 1, 'userData/ana/contas/c1': 1 }. `porPagina`: quantos vêm por vez. */
export function google({ usuarios = [], docs = {}, porPagina = 1000 } = {}) {
  const estado = { usuarios, docs, passes: 0, idas: 0, quebrado: '' };
  const ok = (x) => Response.json(x);
  const nao = (status) => Response.json({ error: { status } }, { status });
  estado.fetch = async (url, { body, headers = {} } = {}) => {
    const u = new URL(url);
    if (u.host === 'oauth2.googleapis.com') {
      const [a, b, c] = new URLSearchParams(body.toString()).get('assertion').split('.');
      if (!createVerify('RSA-SHA256').update(`${a}.${b}`).verify(publicKey, Buffer.from(c, 'base64url'))) return nao(400);
      estado.passes += 1;
      return ok({ access_token: 'passe', expires_in: 3600 });
    }
    estado.idas += 1;
    if (headers.Authorization !== 'Bearer passe') return nao(401);
    if (estado.quebrado && String(url).includes(estado.quebrado)) return nao(500);
    const corpo = body ? JSON.parse(body) : {};
    const [, acao] = u.pathname.match(/:(\w+)$/) || [];
    if (u.host.startsWith('identitytoolkit')) {
      const i = estado.usuarios.findIndex((x) => x.localId === [corpo.localId].flat()[0]);
      if (acao === 'batchGet') {
        const de = Number(u.searchParams.get('nextPageToken') || 0), ate = de + porPagina;
        return ok({ users: estado.usuarios.slice(de, ate), ...(ate < estado.usuarios.length ? { nextPageToken: String(ate) } : {}) });
      }
      if (acao === 'lookup') return ok(i < 0 ? {} : { users: [estado.usuarios[i]] });
      if (acao === 'update') { const { disableUser: disabled, customAttributes } = corpo; Object.assign(estado.usuarios[i], { disabled, customAttributes }); return ok({}); }
      if (acao === 'delete') { estado.usuarios.splice(i, 1); return ok({}); }
    }
    const caminho = decodeURIComponent(u.pathname.split('/documents')[1] || '').replace(/^\//, '').replace(/:\w+$/, '');
    if (acao === 'commit') { if (corpo.writes.length > 500) return nao(400); for (const w of corpo.writes) delete estado.docs[w.delete.split('/documents/')[1]]; return ok({}); }
    const dentro = Object.keys(estado.docs).filter((d) => d.startsWith(`${caminho}/`));
    if (acao === 'listCollectionIds') return ok({ collectionIds: [...new Set(dentro.map((d) => d.slice(caminho.length + 1).split('/')[0]))] });
    return ok({ documents: dentro.slice(0, Number(u.searchParams.get('pageSize'))).map((d) => ({ name: `projects/p/databases/(default)/documents/${d}` })) });
  };
  return estado;
}
