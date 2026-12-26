self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== location.origin || url.pathname.startsWith('/api')) return;
  event.respondWith(
    fetch(request)
      .then((response) => {
        const copy = response.clone();
        if (response.ok) caches.open('krikbuzz').then((cache) => cache.put(request, copy));
        return response;
      })
      .catch(() => caches.match(request.mode === 'navigate' ? '/' : request)),
  );
});
