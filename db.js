/*
  db.js — tout ce qui touche au stockage.

  IndexedDB est une base de données intégrée au navigateur.
  Elle garde les données SUR TON TÉLÉPHONE (rien ne part sur Internet),
  et elle sait stocker des photos (des « Blob »).

  On a 4 « tiroirs » (object stores) :
    - items    : les vêtements du placard
    - outfits  : les tenues
    - wishlist : les envies
    - meta     : petites infos (ex. la tenue du jour proposée)
*/
const DB_NOM = 'penderie';
const DB_VERSION = 1;
const STORES = ['items', 'outfits', 'wishlist', 'meta'];

let _db = null;

function ouvrirDB() {
  if (_db) return Promise.resolve(_db);
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NOM, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      for (const nom of ['items', 'outfits', 'wishlist']) {
        if (!db.objectStoreNames.contains(nom)) db.createObjectStore(nom, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains('meta')) db.createObjectStore('meta', { keyPath: 'key' });
    };
    req.onsuccess = () => { _db = req.result; resolve(_db); };
    req.onerror = () => reject(req.error);
  });
}

// Petite fonction utilitaire : lance une opération et attend le résultat.
async function op(store, mode, action) {
  const db = await ouvrirDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(store, mode);
    const req = action(tx.objectStore(store));
    tx.oncomplete = () => resolve(req ? req.result : undefined);
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error);
  });
}

const DB = {
  tout:      (store) => op(store, 'readonly', (s) => s.getAll()),
  lire:      (store, id) => op(store, 'readonly', (s) => s.get(id)),
  enregistrer: (store, obj) => op(store, 'readwrite', (s) => s.put(obj)),
  supprimer: (store, id) => op(store, 'readwrite', (s) => s.delete(id)),
  vider:     (store) => op(store, 'readwrite', (s) => s.clear()),
};

// Identifiant unique pour chaque objet.
function nouvelId() {
  return (crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2));
}

/*
  Compression des photos :
  une photo d'iPhone pèse 3 à 5 Mo. On la redimensionne (1000 px max)
  et on la ré-enregistre en JPEG qualité 0,75 → environ 100 à 200 Ko.
*/
async function compresserPhoto(fichier, tailleMax = 1000, qualite = 0.75) {
  const img = await chargerImage(fichier);
  const ratio = Math.min(1, tailleMax / Math.max(img.width, img.height));
  const w = Math.round(img.width * ratio);
  const h = Math.round(img.height * ratio);
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  ctx.drawImage(img, 0, 0, w, h);
  if (img.close) img.close();
  return new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', qualite));
}

function chargerImage(fichier) {
  if ('createImageBitmap' in window) {
    return createImageBitmap(fichier, { imageOrientation: 'from-image' }).catch(() => chargerViaBalise(fichier));
  }
  return chargerViaBalise(fichier);
}

function chargerViaBalise(fichier) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(fichier);
    const img = new Image();
    img.onload = () => { URL.revokeObjectURL(url); resolve(img); };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('Image illisible')); };
    img.src = url;
  });
}

/* ---------- Sauvegarde : export / import ---------- */

function blobVersTexte(blob) {
  return new Promise((resolve) => {
    const r = new FileReader();
    r.onload = () => resolve(r.result);
    r.readAsDataURL(blob);
  });
}

async function texteVersBlob(dataUrl) {
  const rep = await fetch(dataUrl);
  return rep.blob();
}

// Transforme toute la base en un seul fichier JSON (photos incluses).
async function exporterTout() {
  const sortie = { app: 'penderie', version: 1, date: new Date().toISOString() };
  for (const store of STORES) {
    const lignes = await DB.tout(store);
    sortie[store] = await Promise.all(lignes.map(async (l) => {
      const copie = { ...l };
      if (copie.photo instanceof Blob) copie.photo = await blobVersTexte(copie.photo);
      return copie;
    }));
  }
  return new Blob([JSON.stringify(sortie)], { type: 'application/json' });
}

// Remplace toute la base par le contenu d'un fichier de sauvegarde.
async function importerTout(fichier) {
  const data = JSON.parse(await fichier.text());
  if (data.app !== 'penderie') throw new Error("Ce fichier n'est pas une sauvegarde Penderie.");
  for (const store of STORES) {
    await DB.vider(store);
    for (const l of data[store] || []) {
      if (typeof l.photo === 'string' && l.photo.startsWith('data:')) l.photo = await texteVersBlob(l.photo);
      await DB.enregistrer(store, l);
    }
  }
}
