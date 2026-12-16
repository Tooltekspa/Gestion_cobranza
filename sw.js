/* ════════════════════════════════════════════════════════════════
   Service Worker — Cobranza Tooltek
   · La página (index.html) se pide SIEMPRE primero a GitHub (red primero).
     La copia guardada solo se usa sin internet → ya no hace falta Ctrl+Shift+R.
   · Íconos y manifest: se usa la copia guardada y se actualiza en segundo plano.
   · Las llamadas a Apps Script y otros dominios NO pasan por aquí (van directo).
   · Al cambiar VERSION, se borran todas las copias antiguas.
════════════════════════════════════════════════════════════════ */
const VERSION = 'cobranza-2026-12-16';
const PAGINA = new URL('index.html', self.registration.scope).href;

self.addEventListener('install', (e) => {
  self.skipWaiting();                              // la versión nueva se activa de inmediato
  e.waitUntil(
    caches.open(VERSION)
      .then((c) => c.addAll([PAGINA, new URL('manifest.json', self.registration.scope).href]))
      .catch(() => {})
  );
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((ks) => Promise.all(ks.filter((k) => k !== VERSION).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())            // toma control de las pestañas abiertas
  );
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;   // Apps Script, fuentes, etc.: directo a la red

  const esPagina = req.mode === 'navigate' || (req.headers.get('accept') || '').includes('text/html');
  if (esPagina) {
    e.respondWith(
      fetch(req, { cache: 'no-store' })
        .then((r) => {
          if (r.ok) { const copia = r.clone(); caches.open(VERSION).then((c) => c.put(PAGINA, copia)); }
          return r;
        })
        .catch(() => caches.match(PAGINA).then((r) => r || new Response(
          '<h3 style="font-family:sans-serif;padding:20px">Sin conexión y sin copia guardada. Conéctate a internet y vuelve a abrir la app.</h3>',
          { headers: { 'Content-Type': 'text/html; charset=utf-8' } })))
    );
    return;
  }

  e.respondWith(
    caches.match(req).then((guardada) => {
      const red = fetch(req).then((r) => {
        if (r.ok) { const copia = r.clone(); caches.open(VERSION).then((c) => c.put(req, copia)); }
        return r;
      }).catch(() => guardada);
      return guardada || red;
    })
  );
});

/* Sincronización en segundo plano: avisa a la app que envíe los pendientes */
self.addEventListener('sync', (e) => {
  e.waitUntil(self.clients.matchAll({ includeUncontrolled: true })
    .then((cs) => cs.forEach((c) => c.postMessage({ type: 'DO_SYNC' }))));
});
