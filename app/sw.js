// Deixa o Vard sempre na última versão publicada, sem esperar o navegador
// desistir do que guardou, e abre com o que está no aparelho se a rede falhar.
//
// Cada publicação tem o próprio cache, reconhecida pela marca do index.html, que
// muda a cada publicação: X-Versao (tools/publicar.mjs) ou, sem ela, ETag ou data.
// Ao abrir, a marca é conferida na rede: se mudou, todos os arquivos são buscados de
// novo; se não, saem do aparelho na hora. Com o app aberto, a página pede para
// conferir (js/ui/atualizacao.js).
// Nada dos dados da pessoa passa por aqui: só os arquivos do app e bibliotecas.
const PREFIXO = 'vard-';
const META = 'vard-meta';
const FIXOS = 'vard-fixos'; // bibliotecas com a versão no endereço: nunca mudam
const INICIO = self.registration.scope;
const RAIZ = new URL('../', INICIO).pathname;
const ESPERA = 1800; // rede lenta: abre com o que está guardado
const ENTRE_VARREDURAS = 10 * 60 * 1000;

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));

const marcaDe = (r) => r.headers.get('x-versao') || r.headers.get('etag')?.replace(/^W\//, '') || r.headers.get('last-modified') || '';
/** Quando foi publicado: a Cloudflare não manda a data, então ela vai em X-Publicado. */
const dataDe = (r) => r.headers.get('x-publicado') || r.headers.get('last-modified');
const nomeDo = (marca) => `${PREFIXO}v-${marca.replace(/[^\w.-]/g, '')}`;

async function lerMeta() {
  const r = await (await caches.open(META)).match(`${INICIO}__versao`);
  return r ? r.json() : null;
}
const guardarMeta = async (meta) => (await caches.open(META)).put(`${INICIO}__versao`, new Response(JSON.stringify(meta)));
const buscarInicio = () => fetch(INICIO, { cache: 'no-cache' });

/** Passa a servir a versão desta resposta (o index.html novo). */
async function trocarPara(resposta) {
  const marca = marcaDe(resposta);
  const meta = { marca, cache: `${nomeDo(marca)}-${Date.now()}`, publicada: dataDe(resposta), varrida: Date.now() };
  await (await caches.open(meta.cache)).put(INICIO, resposta);
  await guardarMeta(meta);
}

async function abrirPagina() {
  const meta = await lerMeta();
  const rede = buscarInicio();
  rede.catch(() => {});
  let r = null;
  try {
    r = await (meta ? Promise.race([rede, new Promise((ok) => setTimeout(ok, ESPERA, null))]) : rede);
  } catch { /* sem rede */ }
  if (r?.ok) {
    if (!meta || meta.marca !== marcaDe(r)) await trocarPara(r.clone());
    return r;
  }
  const guardada = meta && await (await caches.open(meta.cache)).match(INICIO);
  return guardada || r || rede;
}

async function arquivo(pedido) {
  const meta = await lerMeta();
  const cache = meta && await caches.open(meta.cache);
  const guardado = await cache?.match(pedido);
  if (guardado) return guardado;
  try {
    const r = await fetch(pedido, { cache: 'no-cache' });
    if (r.status === 200 && cache) await cache.put(pedido, r.clone());
    return r;
  } catch (erro) {
    const deAntes = await caches.match(pedido); // sem rede: serve a versão anterior
    if (deAntes) return deAntes;
    throw erro;
  }
}

async function fixo(pedido) {
  const cache = await caches.open(FIXOS);
  const guardado = await cache.match(pedido);
  if (guardado) return guardado;
  const r = await fetch(pedido);
  if (r.status === 200) await cache.put(pedido, r.clone());
  return r;
}

self.addEventListener('fetch', (e) => {
  const { request: p } = e;
  if (p.method !== 'GET' || p.headers.has('range')) return;
  const url = new URL(p.url);
  if (url.origin === location.origin) {
    if (p.mode === 'navigate') {
      if (url.pathname === new URL(INICIO).pathname) e.respondWith(abrirPagina());
    } else if (url.pathname.startsWith(RAIZ) && !url.pathname.endsWith('/sw.js')) e.respondWith(arquivo(p));
  } else if (/^https:\/\/(www\.gstatic\.com\/firebasejs|fonts\.gstatic\.com)\//.test(p.url)) e.respondWith(fixo(p));
});

function iguais(a, b) {
  const [x, y] = [new Uint8Array(a), new Uint8Array(b)];
  return x.length === y.length && x.every((n, i) => n === y[i]);
}

/** Confere arquivo por arquivo: garante a troca mesmo se a marca não mudar. */
async function algumMudou(meta) {
  const cache = await caches.open(meta.cache);
  const pedidos = await cache.keys();
  while (pedidos.length) {
    const mudou = await Promise.all(pedidos.splice(0, 8).map(async (p) => {
      const [novo, atual] = [await fetch(p.url, { cache: 'no-cache' }), await cache.match(p)];
      return novo.status === 200 && !iguais(await novo.arrayBuffer(), await atual.arrayBuffer());
    }));
    if (mudou.includes(true)) return true;
  }
  return false;
}

/** Há versão nova? { nova, publicada }. Sem rede, responde que não. */
async function conferir() {
  const meta = await lerMeta();
  const r = await buscarInicio();
  if (!r.ok) return { nova: false, publicada: meta?.publicada };
  if (!meta) { await trocarPara(r); return { nova: false, publicada: dataDe(r) }; }
  if (meta.marca !== marcaDe(r)) return { nova: true, publicada: meta.publicada };
  if (Date.now() - meta.varrida > ENTRE_VARREDURAS) {
    const nova = await algumMudou(meta);
    // sem marca, a próxima abertura troca tudo
    await guardarMeta({ ...meta, varrida: Date.now(), marca: nova ? '-' : meta.marca });
    return { nova, publicada: meta.publicada };
  }
  return { nova: false, publicada: meta.publicada };
}

/** Com o app já aberto na versão atual, as anteriores podem sair do aparelho. */
async function limpar() {
  const meta = await lerMeta();
  for (const k of await caches.keys()) {
    if (k.startsWith(`${PREFIXO}v-`) && k !== meta?.cache) await caches.delete(k);
  }
}

self.addEventListener('message', (e) => {
  const responder = (v) => e.ports[0]?.postMessage(v);
  if (e.data === 'conferir') e.waitUntil(conferir().then(responder, () => responder({ falhou: true })));
  if (e.data === 'pronto') e.waitUntil(limpar());
});
