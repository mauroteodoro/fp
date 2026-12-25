// O app antigo registrava este service worker e guardava os arquivos dele. Ele
// não existe mais: este só limpa o que ficou guardado e se desliga, para quem
// ainda o tinha no aparelho cair direto no Varde.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil((async () => {
  await Promise.all((await caches.keys()).map((k) => caches.delete(k)));
  await self.registration.unregister();
  for (const janela of await self.clients.matchAll({ type: 'window' })) janela.navigate(janela.url);
})()));
