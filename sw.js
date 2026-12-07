/*
  Service worker = un petit script qui tourne en arrière-plan.
  Il garde une copie des fichiers de l'appli pour qu'elle s'ouvre
  même sans connexion Internet.

  Stratégie : « réseau d'abord ». Avec Internet, l'appli prend toujours
  la dernière version publiée ; sans Internet, elle utilise la copie gardée.
  Si tu ajoutes un NOUVEAU fichier, ajoute-le dans la liste FICHIERS
  et change le numéro de VERSION.
*/
const VERSION = 'penderie-v1';

const FICHIERS = [
  './',
  './index.html',
  './styles.css',
  './db.js',
  './app.js',
  './manifest.webmanifest',
  './icons/apple-touch-icon.png',
  './icons/icon-192.png',
  './icons/icon-512.png',
];

// 1) Installation : on met les fichiers de l'appli en cache.
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(VERSION).then((cache) => cache.addAll(FICHIERS)).then(() => self.skipWaiting())
  );
});

// 2) Activation : on supprime les anciennes versions du cache.
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((noms) => Promise.all(noms.filter((n) => n !== VERSION).map((n) => caches.delete(n))))
      .then(() => self.clients.claim())
  );
});

// 3) Chaque requête : on répond avec le cache, sinon avec le réseau.
self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  // Polices Google : on les garde en cache après le premier chargement.
  if (url.hostname.includes('fonts.googleapis.com') || url.hostname.includes('fonts.gstatic.com')) {
    event.respondWith(
      caches.open(VERSION).then(async (cache) => {
        const enCache = await cache.match(req);
        if (enCache) return enCache;
        try {
          const rep = await fetch(req);
          cache.put(req, rep.clone());
          return rep;
        } catch {
          return Response.error();
        }
      })
    );
    return;
  }

  if (url.origin !== location.origin) return;

  // Fichiers de l'appli : on essaie d'abord Internet (pour avoir la dernière version),
  // et si on est hors-ligne, on prend la copie en cache.
  event.respondWith(
    fetch(req)
      .then((rep) => {
        if (rep.ok) {
          const copie = rep.clone();
          caches.open(VERSION).then((cache) => cache.put(req, copie));
        }
        return rep;
      })
      .catch(() => caches.match(req, { ignoreSearch: true }))
  );
});
