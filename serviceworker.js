self.addEventListener('install', e => {
  e.waitUntil(
    caches.open('gothic-blaster-cache-v1').then(cache => {
      return cache.addAll([
        'index.html',
        'style.css',
        'game.js',
        'manifest.json',
        'shoot.mp3',
        'explode.mp3',
        'powerup.mp3'
      ]);
    })
  );
});

self.addEventListener('fetch', e => {
  e.respondWith(
    caches.match(e.request).then(res => res || fetch(e.request))
  );
});
