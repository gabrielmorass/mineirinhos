// Service worker da página "Isto é oficial?".
// Rede primeiro: com internet, tudo vem fresco (inclusive o registro assinado); o cache só serve sem internet.
// Mesmo do cache, o registro só vale se a assinatura conferir e ele não estiver vencido: a página confere sempre.
// O texto compartilhado chega na URL (?text=...), mas NUNCA é guardado: o cache usa só o endereço sem a parte "?...".
const CACHE = 'isto-e-oficial-v1';
const ARQUIVOS = ['./', 'style.css', 'web.js', 'registry.signed.json', 'manifest.webmanifest', 'icons/icon-32.png', 'icons/icon-128.png', 'icons/icon-192.png'];

self.addEventListener('install', (evento) => {
  evento.waitUntil(
    caches
      .open(CACHE)
      .then((cache) => cache.addAll(ARQUIVOS))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (evento) => {
  evento.waitUntil(
    caches
      .keys()
      .then((nomes) => Promise.all(nomes.filter((n) => n !== CACHE).map((n) => caches.delete(n))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (evento) => {
  const pedido = evento.request;
  const url = new URL(pedido.url);
  if (pedido.method !== 'GET' || url.origin !== self.location.origin) return;
  const chave = url.origin + url.pathname; // sem "?...": a mensagem compartilhada não vai para o cache

  evento.respondWith(
    (async () => {
      try {
        const resposta = await fetch(pedido);
        if (resposta.ok) {
          const copia = resposta.clone();
          evento.waitUntil(caches.open(CACHE).then((cache) => cache.put(chave, copia)));
        }
        return resposta;
      } catch {
        const guardada = (await caches.match(chave)) ?? (pedido.mode === 'navigate' ? await caches.match(new URL('./', self.location.href).href) : undefined);
        return guardada ?? Response.error();
      }
    })(),
  );
});
