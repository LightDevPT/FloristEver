// FloristEver Service Worker
const CACHE_NAME = 'floristever-v101';
const ASSETS_TO_CACHE = [
  "./",
  "./FloristEver_Termos_e_Condicoes.md",
  "./cinematic-assets/floristever-intro.html",
  "./cinematic-assets/floristever-intro.js",
  "./cinematic-assets/floristever.html",
  "./cinematic-assets/subsolo-intro.html",
  "./cinematic-assets/subsolo-intro.js",
  "./cinematic-assets/subsolo.html",
  "./imagens/Animação do FloristEver no Jardim.gif",
  "./imagens/FloristEver_com_fundo_1x1.svg",
  "./imagens/FloristEver_moeda_jardim.svg",
  "./imagens/Logótipo FloristEver no Jardim Floral.png",
  "./imagens/Logótipo sem fundo FloristEver.png",
  "./imagens/banner FloristEver no Jardim Floral .png",
  "./imagens/favicon.svg",
  "./imagens/icons/app-icon.ico",
  "./imagens/icons/favicon-v2.png",
  "./imagens/icons/favicon-v3.png",
  "./imagens/icons/icon-1024.png",
  "./imagens/icons/icon-128.png",
  "./imagens/icons/icon-144.png",
  "./imagens/icons/icon-152.png",
  "./imagens/icons/icon-16.png",
  "./imagens/icons/icon-167.png",
  "./imagens/icons/icon-180.png",
  "./imagens/icons/icon-192.png",
  "./imagens/icons/icon-256.png",
  "./imagens/icons/icon-32.png",
  "./imagens/icons/icon-384.png",
  "./imagens/icons/icon-48.png",
  "./imagens/icons/icon-512.png",
  "./imagens/icons/icon-64.png",
  "./imagens/icons/icon-72.png",
  "./imagens/icons/icon-96.png",
  "./imagens/logo.svg",
  "./index.html",
  "./js/assets.js",
  "./js/audio.js",
  "./js/build-info.js",
  "./js/config/bouquets.js",
  "./js/config/beta-program.js",
  "./js/config/customers.js",
  "./js/config/flowers.js",
  "./js/config/game-version.js",
  "./js/config/terms.js",
  "./js/config/upgrades.js",
  "./js/campaign-config.js",
  "./js/campaign-engine.js",
  "./js/day-night.js",
  "./js/entities/bouquet-worker.js",
  "./js/entities/customer.js",
  "./js/entities/field.js",
  "./js/entities/player.js",
  "./js/entities/worker.js",
  "./js/garden-paths.js",
  "./js/icons.js",
  "./js/light-login-client.js",
  "./js/main.js",
  "./js/copyright-year.js",
  "./js/player-data-store.js",
  "./js/save-migrations.mjs",
  "./js/state.js",
  "./js/save-backup.js",
  "./js/statue-beta.js",
  "./js/subsolo/scene-manager.js",
  "./js/subsolo/secret-customer-manager.js",
  "./js/subsolo/subsolo-config.js",
  "./js/subsolo/subsolo-renderer.js",
  "./js/subsolo/subsolo-state.js",
  "./js/subsolo/subsolo-tutorial.js",
  "./js/subsolo/subsolo-ui.js",
  "./js/theme-manager.js",
  "./js/themes/hearts-garden.js",
  "./js/themes/luminous-garden.js",
  "./js/themes/natal-nevado-theme.js",
  "./js/themes/theme-festival-das-cores.js",
  "./js/themes/theme-outono-dourado.js",
  "./js/themes/padrao-remaster-theme.js",
  "./js/ui/account.js",
  "./js/ui/bouquet.js",
  "./js/ui/cinematic-manager.js",
  "./js/ui/developer-tools.js",
  "./js/ui/game-tutorial.js",
  "./js/ui/hud-customizer.js",
  "./js/ui/hud.js",
  "./js/ui/optional-store.js",
  "./js/ui/player-profile.js",
  "./js/ui/shop.js",
  "./js/ui/tutorial.js",
  "./js/utils.js",
  "./manifest.json",
  "./musicas/TrilhaSonara-defundo.mp3",
  "./style.css"
];
const PRECACHED_ASSET_PATHS = new Set(
  ASSETS_TO_CACHE.map((asset) => new URL(asset, self.location.href).pathname)
);

function isGateBlockedResponse(response) {
  return Boolean(
    response && (
      response.headers.get('X-FloristEver-Gate') === 'blocked'
      || response.status === 401
      || response.status === 403
      || response.status === 503
    )
  );
}

function isNoStoreResponse(response) {
  const cc = (response && response.headers.get('Cache-Control')) || '';
  return cc.toLowerCase().includes('no-store');
}

function clearFloristEverCaches() {
  return caches.keys().then((keys) => Promise.all(
    keys.filter((key) => key.startsWith('floristever-'))
      .map((key) => caches.delete(key))
  ));
}

self.addEventListener('install', (event) => {
  self.skipWaiting();
  event.waitUntil((async () => {
    try {
      const probe = await fetch('./index.html', { cache: 'no-store' });
      if (isGateBlockedResponse(probe) || isNoStoreResponse(probe)) {
        if (isGateBlockedResponse(probe)) {
          await clearFloristEverCaches();
        }
        return;
      }
      const cache = await caches.open(CACHE_NAME);
      await cache.addAll(ASSETS_TO_CACHE);
    } catch (err) {
      console.warn('Pré-carregamento offline ignorado:', err);
    }
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) => {
      return Promise.all(
        keys.filter((key) => key.startsWith('floristever-') && key !== CACHE_NAME)
          .map((key) => caches.delete(key))
      );
    }).then(() => self.clients.claim())
  );
});

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});

self.addEventListener('fetch', (event) => {
  // Ignora chamadas não GET ou esquemas não suportados (ex: chrome-extension://)
  const requestUrl = new URL(event.request.url);
  if (
    event.request.method !== 'GET'
    || !['http:', 'https:'].includes(requestUrl.protocol)
    || requestUrl.origin !== self.location.origin
    || requestUrl.pathname.startsWith('/api/')
    || requestUrl.pathname.startsWith('/.netlify/functions/')
    || requestUrl.pathname === '/__dev-login'
    || requestUrl.pathname === '/sair'
  ) {
    return;
  }
  const isNavigation = event.request.mode === 'navigate';
  if (!isNavigation && !PRECACHED_ASSET_PATHS.has(requestUrl.pathname)) return;

  // Network-first para garantir que o bloqueio do servidor se sobrepõe sempre à cache
  const networkRequest = isNavigation
    ? fetch(event.request, { cache: 'no-store' })
    : fetch(event.request);

  event.respondWith(
    networkRequest
      .then((networkResponse) => {
        if (isGateBlockedResponse(networkResponse)) {
          event.waitUntil(
            clearFloristEverCaches()
              .catch((err) => console.warn('Não foi possível limpar o cache bloqueado:', err))
          );
          return networkResponse;
        }
        if (
          networkResponse
          && networkResponse.status === 200
          && networkResponse.type === 'basic'
          && !isNoStoreResponse(networkResponse)
        ) {
          const responseToCache = networkResponse.clone();
          event.waitUntil(
            caches.open(CACHE_NAME)
              .then((cache) => cache.put(event.request, responseToCache))
              .catch((err) => console.warn('Não foi possível atualizar o cache da app:', err))
          );
        }
        return networkResponse;
      })
      .catch(async (networkError) => {
        const cache = await caches.open(CACHE_NAME);
        const cached = await cache.match(event.request, { ignoreSearch: true });
        if (cached) return cached;
        if (isNavigation) {
          const appShell = await cache.match('./index.html');
          if (appShell) return appShell;
        }
        throw networkError;
      })
  );
});
