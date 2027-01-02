// Deixa o Vard sempre na última versão publicada, sem esperar o navegador
// desistir do que guardou, e abre com o que está no aparelho se a rede falhar.
//
// Cada publicação tem o próprio cache, reconhecida pela marca do index.html, que
// muda a cada publicação: X-Versao (tools/publicar.mjs) ou, sem ela, ETag ou data.
// Ao abrir, o primeiro quadro sai do aparelho e a marca é conferida na rede: se mudou, todos os arquivos são buscados de
// novo; se não, saem do aparelho na hora. Com o app aberto, a página pede para
// conferir (js/ui/atualizacao.js).
// Com o app aberto, baixa por trás tudo o que falta da versão atual (arquivos.json,
// feito pelo tools/publicar.mjs): assim qualquer tela abre sem internet.
// Nada dos dados da pessoa passa por aqui: só os arquivos do app e bibliotecas.
const PREFIXO = 'vard-';
const META = 'vard-meta';
const FIXOS = 'vard-fixos'; // bibliotecas com a versão no endereço: nunca mudam
const LOGOS = 'vard-logos';
const INICIO = self.registration.scope;
const RAIZ = new URL('../', INICIO).pathname;
const ESPERA = 1800; // rede lenta: abre com o que está guardado
/** O começo do index.html até o primeiro quadro da abertura. tools/publicar.mjs preenche. */
const QUADRO = '';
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

/** Enquanto a página nova é escolhida, os arquivos esperam para saírem todos da mesma versão. */
let escolhendo = Promise.resolve();

/** Onde termina o primeiro quadro da abertura no index.html, ou 0. */
function fimDoQuadro(texto) {
  const i = texto.indexOf('class="abertura-inicial"');
  const f = i < 0 ? -1 : texto.indexOf('</div>', i);
  return f < 0 ? 0 : f + '</div>'.length;
}

/** O index.html da rede, se chegar a tempo e responder bem; já troca de versão se for outra. */
async function daRede(meta) {
  const rede = buscarInicio();
  rede.catch(() => {});
  try {
    const r = await Promise.race([rede, new Promise((ok) => setTimeout(ok, ESPERA, null))]);
    if (!r?.ok) return null;
    if (meta.marca !== marcaDe(r)) await trocarPara(r.clone());
    return await r.text();
  } catch { return null; }
}

/**
 * O primeiro quadro (fundo e V) sai do aparelho na hora: enquanto a página não pinta,
 * o iPhone mostra uma janela vazia de outra cor, que se vê como uma piscada. O resto
 * vem em seguida, já da versão que acabou de ser conferida na rede.
 */
async function abrirPagina() {
  if (QUADRO) return abrirNaHora();
  const meta = await lerMeta();
  const guardada = meta && await (await caches.open(meta.cache)).match(INICIO);
  if (!guardada) {
    const r = await buscarInicio();
    if (r.ok) await trocarPara(r.clone());
    return r;
  }
  const texto = await guardada.text();
  const corte = fimDoQuadro(texto);
  const nova = daRede(meta);
  escolhendo = nova.then(() => {});
  const letras = new TextEncoder();
  const corpo = new ReadableStream({
    async start(saida) {
      if (corte) saida.enqueue(letras.encode(texto.slice(0, corte)));
      const t = await nova, c = t ? fimDoQuadro(t) : 0;
      saida.enqueue(letras.encode(c && corte ? t.slice(c) : texto.slice(corte)));
      saida.close();
    },
  });
  return new Response(corpo, { headers: { 'Content-Type': 'text/html; charset=utf-8' } });
}

/** O mesmo, sem ler nada do aparelho antes: o quadro já está neste arquivo. */
function abrirNaHora() {
  const letras = new TextEncoder();
  const resto = (async () => {
    const meta = await lerMeta();
    const guardada = meta && await (await caches.open(meta.cache)).match(INICIO);
    const daqui = guardada ? await guardada.text() : '';
    return (await daRede(meta || { marca: null })) || daqui;
  })().catch(() => '');
  escolhendo = resto.then(() => {});
  const corpo = new ReadableStream({
    async start(saida) {
      saida.enqueue(letras.encode(QUADRO));
      const t = await resto, c = fimDoQuadro(t);
      saida.enqueue(letras.encode(c ? t.slice(c) : '<script>document.querySelector(".abertura-inicial").textContent = ""</script><p style="position:fixed;inset:45% 24px auto;z-index:60;text-align:center;font:17px system-ui;color:#8a857b">Sem internet. Conecte e abra de novo.</p>'));
      saida.close();
    },
  });
  return new Response(corpo, { headers: { 'Content-Type': 'text/html; charset=utf-8' } });
}

async function arquivo(pedido) {
  await escolhendo;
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

/** Logo de ação e quadros dos potes: guardados na primeira vez que aparecem e mantidos entre as versões (arte nova, nome novo). */
const ehLogo = (caminho) => /^(logo|assets\/acoes|assets\/potes)\//.test(caminho.slice(RAIZ.length));

async function fixo(pedido, onde = FIXOS) {
  const cache = await caches.open(onde);
  const guardado = await cache.match(pedido);
  if (guardado) return guardado;
  const r = await fetch(pedido);
  if (r.status === 200) await cache.put(pedido, r.clone());
  return r;
}

self.addEventListener('fetch', (e) => {
  const { request: p } = e;
  // com o crachá da pessoa é resposta do servidor (/cota, /pesquisa), não arquivo: nunca se guarda
  if (p.method !== 'GET' || p.headers.has('range') || p.headers.has('authorization')) return;
  const url = new URL(p.url);
  if (url.origin === location.origin) {
    if (p.mode === 'navigate') {
      if (url.pathname === new URL(INICIO).pathname) e.respondWith(abrirPagina());
    } else if (url.pathname.startsWith(RAIZ) && ehLogo(url.pathname)) e.respondWith(fixo(p, LOGOS));
    else if (url.pathname.startsWith(RAIZ) && !url.pathname.endsWith('/sw.js')) e.respondWith(arquivo(p));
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
  // com X-Versao, a marca já muda com qualquer arquivo: não há o que varrer
  if (!r.headers.has('x-versao') && Date.now() - meta.varrida > ENTRE_VARREDURAS) {
    const nova = await algumMudou(meta);
    // sem marca, a próxima abertura troca tudo
    await guardarMeta({ ...meta, varrida: Date.now(), marca: nova ? '-' : meta.marca });
    return { nova, publicada: meta.publicada };
  }
  return { nova: false, publicada: meta.publicada };
}

const LISTA = new URL('arquivos.json', INICIO).href;
/**
 * Guarda todos os arquivos da versão atual. O que não mudou é copiado da versão anterior
 * (mesma soma), sem baixar de novo. Devolve se está completa; sem a lista (site sem o
 * passo de publicação), vale o que já foi usado.
 */
async function guardarTudo(meta) {
  const cache = await caches.open(meta.cache);
  if (await cache.match(LISTA)) return true;
  const r = await fetch(LISTA, { cache: 'no-cache' });
  if (r.status === 404) return true;
  if (!r.ok) return false;
  const lista = await r.clone().json();
  if (lista.versao !== meta.marca) return false; // saiu outra versão agora: fica para a próxima abertura
  const antigas = [];
  for (const k of await caches.keys()) {
    if (!k.startsWith(`${PREFIXO}v-`) || k === meta.cache) continue;
    const c = await caches.open(k), l = await c.match(LISTA);
    if (l) antigas.push([c, (await l.json()).arquivos]);
  }
  const faltam = Object.entries(lista.arquivos);
  const guardar = async () => {
    while (faltam.length) {
      const [nome, soma] = faltam.shift(), url = new URL(nome, INICIO).href;
      if (await cache.match(url)) continue;
      const igual = antigas.find(([, a]) => a[nome] === soma);
      const novo = (igual && await igual[0].match(url)) || await fetch(url, { cache: 'no-cache' });
      if (novo.status !== 200) throw new Error(`${nome} ${novo.status}`);
      await cache.put(url, novo);
    }
  };
  await Promise.all([guardar(), guardar(), guardar(), guardar(), ...lista.bibliotecas.map((b) => fixo(b))]);
  await cache.put(LISTA, r); // por último: só existe quando está tudo aqui
  return true;
}

/** Com o app já aberto e a versão atual inteira no aparelho, as anteriores podem sair. */
async function limpar() {
  const meta = await lerMeta();
  if (!meta || !await guardarTudo(meta).catch(() => false)) return;
  for (const k of await caches.keys()) {
    if (k.startsWith(`${PREFIXO}v-`) && k !== meta?.cache) await caches.delete(k);
  }
}

let limpando = null;
self.addEventListener('message', (e) => {
  const responder = (v) => e.ports[0]?.postMessage(v);
  if (e.data === 'conferir') e.waitUntil(conferir().then(responder, () => responder({ falhou: true })));
  if (e.data === 'pronto') e.waitUntil(limpando ||= limpar().finally(() => { limpando = null; }));
});

// O aviso de movimento novo no Android e no computador. O iPhone mostra o dele sozinho
// (aviso declarativo, servidor/aviso.js) e não passa por aqui.
self.addEventListener('push', (e) => {
  let n;
  try { n = e.data.json().notification; } catch { /* sem texto: o navegador exige mostrar algo */ }
  const falta = Number(n?.app_badge);
  e.waitUntil(Promise.all([
    self.registration.showNotification(n?.title || 'Movimento para confirmar', {
      body: n?.body, lang: n?.lang || 'pt-BR', silent: !!n?.silent, tag: 'vard-movimentos', // um aviso só, com a contagem certa
      icon: new URL('marca/icones/icone-192.png', INICIO).href, badge: new URL('marca/icones/aviso.png', INICIO).href, data: { abrir: n?.navigate || INICIO },
    }),
    falta && self.navigator.setAppBadge?.(falta).catch(() => {}),
  ]));
});
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  e.waitUntil((async () => {
    const abertos = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    const vard = abertos.find((c) => c.url.startsWith(INICIO));
    if (vard) return vard.focus(); // ao voltar, o app já busca o que chegou
    return self.clients.openWindow(e.notification.data.abrir);
  })());
});
