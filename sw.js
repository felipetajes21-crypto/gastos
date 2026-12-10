// Service worker: deixa o app abrir offline. Troque a versão ao publicar mudanças.
const CACHE = 'gastos-v47';
const ASSETS = ['./', 'index.html', 'styles.css', 'js/dados.js', 'js/leitor.js', 'js/entrada.js', 'js/telas.js', 'js/analise.js', 'js/investir.js', 'js/carteira.js', 'js/mercado.js', 'js/ajustes.js', 'js/extras.js', 'js/inicio.js', 'manifest.webmanifest', 'icons/icon.svg', 'fonts/manrope-latin.woff2', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/icon-180.png', 'exemplo.js'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(ASSETS)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
// Rede primeiro (pega atualizações), cache como reserva quando offline.
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(
    // no-cache: sempre confere com o servidor se há versão nova (sem isso o celular guarda a antiga por ~10 min)
    fetch(e.request, { cache: 'no-cache' }).then(res => {
      const copy = res.clone();
      caches.open(CACHE).then(c => c.put(e.request, copy));
      return res;
    }).catch(() => caches.match(e.request, { ignoreSearch: true }).then(r => r || caches.match('index.html')))
  );
});
