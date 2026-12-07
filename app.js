/*
  app.js — le « cerveau » de l'appli.

  Organisation du fichier :
    1. Listes fixes (catégories, couleurs, saisons…)
    2. État : les données chargées en mémoire
    3. Petits outils (dates, photos, échappement du texte)
    4. Affichage de chaque onglet
    5. Tenue du jour
    6. Formulaires (panneau qui monte du bas)
    7. Sauvegarde (export / import)
    8. Démarrage
*/

/* ============ 1. Listes fixes ============ */
const CATEGORIES = [
  { id: 'haut', label: 'Haut' },
  { id: 'bas', label: 'Bas' },
  { id: 'chaussures', label: 'Chaussures' },
  { id: 'accessoire', label: 'Accessoire' },
];
const COULEURS = [
  { id: 'noir', label: 'Noir', hex: '#1c1c1e' },
  { id: 'blanc', label: 'Blanc', hex: '#f4f2ec' },
  { id: 'gris', label: 'Gris', hex: '#9a9aa0' },
  { id: 'beige', label: 'Beige', hex: '#d8c3a2' },
  { id: 'marron', label: 'Marron', hex: '#7a5233' },
  { id: 'marine', label: 'Bleu marine', hex: '#23335f' },
  { id: 'bleu', label: 'Bleu', hex: '#4877d9' },
  { id: 'vert', label: 'Vert', hex: '#4f8a5b' },
  { id: 'kaki', label: 'Kaki', hex: '#6e6c3e' },
  { id: 'rouge', label: 'Rouge', hex: '#c8372d' },
  { id: 'rose', label: 'Rose', hex: '#eba3bd' },
  { id: 'violet', label: 'Violet', hex: '#7e52b3' },
  { id: 'jaune', label: 'Jaune', hex: '#e8c547' },
  { id: 'orange', label: 'Orange', hex: '#e07a2e' },
  { id: 'multi', label: 'Multicolore', hex: 'conic-gradient(#e8c547, #c8372d, #7e52b3, #4877d9, #4f8a5b, #e8c547)' },
];
const SAISONS = [
  { id: 'toutes', label: 'Toutes saisons' },
  { id: 'printemps', label: 'Printemps' },
  { id: 'ete', label: 'Été' },
  { id: 'automne', label: 'Automne' },
  { id: 'hiver', label: 'Hiver' },
];
const PRIORITES = [
  { id: 'haute', label: 'Haute' },
  { id: 'moyenne', label: 'Moyenne' },
  { id: 'basse', label: 'Basse' },
];
// Une tenue portée il y a moins de X jours n'est pas proposée en « tenue du jour ».
const JOURS_SANS_REPETITION = 5;

const trouver = (liste, id) => liste.find((x) => x.id === id);

/* ============ 2. État ============ */
const etat = {
  items: [],
  outfits: [],
  wishlist: [],
  jour: null, // { key:'jour', outfitId, date, message }
  filtreCat: 'tous',
  filtreCouleur: 'toutes',
  filtreTenue: 'toutes',
};

/* ============ 3. Petits outils ============ */
const $ = (sel) => document.querySelector(sel);

// Échappe le texte saisi pour l'afficher sans risque dans le HTML.
function esc(t) {
  return String(t ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

// Date du jour au format AAAA-MM-JJ (heure locale du téléphone).
function aujourdHui() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
function joursDepuis(dateStr) {
  const [a, m, j] = dateStr.split('-').map(Number);
  const d = new Date(a, m - 1, j);
  const now = new Date();
  const auj = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  return Math.round((auj - d) / 86400000);
}
function dernierPort(outfit) {
  const dates = outfit.wornDates || [];
  return dates.length ? dates.slice().sort().at(-1) : null;
}
function texteDernierPort(outfit) {
  const d = dernierPort(outfit);
  if (!d) return 'Jamais portée';
  const n = joursDepuis(d);
  if (n === 0) return "Portée aujourd'hui";
  if (n === 1) return 'Portée hier';
  return `Portée il y a ${n} jours`;
}
function formatPrix(p) {
  if (p === '' || p == null || isNaN(p)) return '';
  return new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR' }).format(p);
}
function etoiles(n) {
  return n ? '★'.repeat(n) + '☆'.repeat(5 - n) : '';
}
function fondCouleur(id) {
  const c = trouver(COULEURS, id);
  return c ? c.hex : 'transparent';
}

// Les photos sont des « Blob » : on crée une adresse temporaire pour les afficher.
const cachePhotos = new Map();
function urlPhoto(obj) {
  if (!obj || !(obj.photo instanceof Blob)) return null;
  const c = cachePhotos.get(obj.id);
  if (c && c.blob === obj.photo) return c.url;
  if (c) URL.revokeObjectURL(c.url);
  const url = URL.createObjectURL(obj.photo);
  cachePhotos.set(obj.id, { blob: obj.photo, url });
  return url;
}
function htmlVignette(obj, alt = '') {
  const url = urlPhoto(obj);
  if (url) return `<img src="${url}" alt="${esc(alt)}" loading="lazy">`;
  const initiale = (obj && obj.name ? obj.name.trim()[0] : '?') || '?';
  return `<div class="vignette-vide" aria-hidden="true">${esc(initiale.toUpperCase())}</div>`;
}

let minuteurToast;
function toast(message) {
  const t = $('#toast');
  t.textContent = message;
  t.hidden = false;
  clearTimeout(minuteurToast);
  minuteurToast = setTimeout(() => { t.hidden = true; }, 2600);
}

/* ============ 4. Affichage des onglets ============ */
function changerOnglet(nom) {
  document.querySelectorAll('.vue').forEach((v) => { v.hidden = v.dataset.vue !== nom; });
  document.querySelectorAll('.tab').forEach((t) => {
    if (t.dataset.tab === nom) t.setAttribute('aria-current', 'page');
    else t.removeAttribute('aria-current');
  });
  window.scrollTo(0, 0);
  try { localStorage.setItem('penderie-onglet', nom); } catch {}
}

function toutAfficher() {
  afficherJour();
  afficherPlacard();
  afficherTenues();
  afficherWishlist();
}

function afficherPlacard() {
  // Filtres catégorie
  const cats = [{ id: 'tous', label: 'Tout' }, ...CATEGORIES];
  $('#filtres-categorie').innerHTML = cats.map((c) =>
    `<button class="puce" data-action="filtre-cat" data-id="${c.id}" aria-pressed="${etat.filtreCat === c.id}">${c.label}</button>`
  ).join('');

  // Filtres couleur : seulement les couleurs présentes dans le placard
  const presentes = COULEURS.filter((c) => etat.items.some((i) => i.color === c.id));
  $('#filtres-couleur').innerHTML = presentes.length < 2 ? '' :
    `<button class="pastille pastille-toutes" data-action="filtre-couleur" data-id="toutes" aria-pressed="${etat.filtreCouleur === 'toutes'}">Toutes</button>` +
    presentes.map((c) =>
      `<button class="pastille" style="--c:${c.hex}" data-action="filtre-couleur" data-id="${c.id}" aria-pressed="${etat.filtreCouleur === c.id}" aria-label="${c.label}" title="${c.label}"></button>`
    ).join('');
  $('#filtres-couleur').hidden = presentes.length < 2;

  const liste = etat.items
    .filter((i) => etat.filtreCat === 'tous' || i.category === etat.filtreCat)
    .filter((i) => etat.filtreCouleur === 'toutes' || i.color === etat.filtreCouleur)
    .sort((a, b) => b.createdAt - a.createdAt);

  const n = etat.items.length;
  $('#compteur-placard').textContent = n ? `${n} pièce${n > 1 ? 's' : ''}` : '';

  const grille = $('#grille-placard');
  if (!n) {
    grille.innerHTML = `<div class="vide"><strong>Ton placard est vide</strong>Ajoute ton premier vêtement avec une photo.</div>`;
  } else if (!liste.length) {
    grille.innerHTML = `<div class="vide"><strong>Aucune pièce ici</strong>Change de filtre pour voir le reste du placard.</div>`;
  } else {
    grille.innerHTML = liste.map((i) => `
      <button class="vetement" data-action="modifier-vetement" data-id="${i.id}">
        <div class="vignette">${htmlVignette(i, i.name)}</div>
        <div class="vetement-nom"><span class="point" style="--c:${fondCouleur(i.color)}"></span>${esc(i.name)}</div>
      </button>`).join('');
  }
}

function htmlMiniEventail(outfit) {
  const pieces = outfit.itemIds.map((id) => trouver(etat.items, id)).filter(Boolean).slice(0, 3);
  const rot = [-8, 2, 10];
  return `<div class="mini-eventail" aria-hidden="true">${pieces.map((p, k) =>
    `<div class="piece" style="left:${k * 19}px;--rot:${rot[k]}deg">${htmlVignette(p)}</div>`).join('')}</div>`;
}

function afficherTenues() {
  const filtres = [
    { id: 'toutes', label: 'Toutes' },
    { id: 'porte', label: 'Déjà portées' },
    { id: 'essayer', label: 'À essayer' },
  ];
  $('#filtres-tenues').innerHTML = filtres.map((f) =>
    `<button class="puce" data-action="filtre-tenue" data-id="${f.id}" aria-pressed="${etat.filtreTenue === f.id}">${f.label}</button>`
  ).join('');

  const n = etat.outfits.length;
  $('#compteur-tenues').textContent = n ? `${n} tenue${n > 1 ? 's' : ''}` : '';

  const liste = etat.outfits
    .filter((o) => etat.filtreTenue === 'toutes' || o.status === etat.filtreTenue)
    .sort((a, b) => b.createdAt - a.createdAt);

  const zone = $('#liste-tenues');
  if (!n) {
    zone.innerHTML = etat.items.length
      ? `<div class="vide"><strong>Aucune tenue pour l'instant</strong>Assemble des pièces de ton placard pour créer ta première tenue.</div>`
      : `<div class="vide"><strong>Aucune tenue pour l'instant</strong>Commence par ajouter des vêtements dans le Placard, puis reviens ici les assembler.</div>`;
    return;
  }
  if (!liste.length) {
    zone.innerHTML = `<div class="vide"><strong>Rien dans ce filtre</strong>Choisis « Toutes » pour voir toutes tes tenues.</div>`;
    return;
  }
  zone.innerHTML = liste.map((o) => `
    <button class="carte" data-action="modifier-tenue" data-id="${o.id}">
      ${htmlMiniEventail(o)}
      <div class="carte-texte">
        <p class="carte-titre">${esc(o.name)}</p>
        <div class="carte-ligne">
          <span class="statut ${o.status === 'porte' ? 'statut-porte' : 'statut-essayer'}">${o.status === 'porte' ? 'Déjà portée' : 'À essayer'}</span>
          ${o.rating ? `<span class="etoiles" aria-label="Note ${o.rating} sur 5">${etoiles(o.rating)}</span>` : ''}
        </div>
        <p class="carte-meta">${o.itemIds.length} pièce${o.itemIds.length > 1 ? 's' : ''}, ${texteDernierPort(o).toLowerCase()}</p>
      </div>
    </button>`).join('');
}

function afficherWishlist() {
  const ordre = { haute: 0, moyenne: 1, basse: 2 };
  const liste = etat.wishlist.slice().sort((a, b) => (ordre[a.priority] - ordre[b.priority]) || (b.createdAt - a.createdAt));
  const n = liste.length;
  $('#compteur-wishlist').textContent = n ? `${n} envie${n > 1 ? 's' : ''}` : '';

  const zone = $('#liste-envies');
  if (!n) {
    zone.innerHTML = `<div class="vide"><strong>Ta wishlist est vide</strong>Note ici les vêtements qui te font envie, avec leur prix et le lien du magasin.</div>`;
    return;
  }
  const total = liste.reduce((s, w) => s + (Number(w.price) || 0), 0);
  zone.innerHTML = (total ? `<p class="total">Total de la wishlist : ${formatPrix(total)}</p>` : '') +
    liste.map((w) => {
      const prio = trouver(PRIORITES, w.priority);
      return `
      <article class="carte envie">
        <button class="envie-haut" data-action="modifier-envie" data-id="${w.id}">
          <div class="vignette">${htmlVignette(w, w.name)}</div>
          <div class="carte-texte">
            <p class="carte-titre">${esc(w.name)}</p>
            <span class="prio prio-${w.priority}">Priorité ${prio ? prio.label.toLowerCase() : ''}</span>
            ${w.price !== '' && w.price != null ? `<p class="envie-prix">${formatPrix(w.price)}</p>` : ''}
          </div>
        </button>
        <div class="envie-actions">
          ${w.url ? `<a class="btn btn-petit" href="${esc(w.url)}" target="_blank" rel="noopener">Voir en boutique</a>` : ''}
          <button class="btn btn-petit btn-primaire" data-action="acheter" data-id="${w.id}">Je l'ai acheté</button>
        </div>
      </article>`;
    }).join('');
}

/* ============ 5. Tenue du jour ============ */
function tenuesUtilisables() {
  return etat.outfits.filter((o) => o.itemIds.some((id) => trouver(etat.items, id)));
}

function afficherJour() {
  const zone = $('#tenue-du-jour');
  const date = new Date().toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' });
  const tenues = tenuesUtilisables();
  const choix = etat.jour && etat.jour.date === aujourdHui() ? trouver(etat.outfits, etat.jour.outfitId) : null;

  let contenu;
  if (!tenues.length) {
    contenu = `<p class="jour-vide">Crée au moins une tenue dans l'onglet Tenues : je t'en proposerai une chaque matin.</p>
      <div class="jour-actions"><button class="btn" data-action="aller" data-id="tenues">Créer une tenue</button></div>`;
  } else if (!choix) {
    contenu = `<p class="jour-vide">Pas d'idée ce matin ? Je pioche une tenue au hasard, en évitant celles portées ces ${JOURS_SANS_REPETITION} derniers jours.</p>
      <div class="jour-actions"><button class="btn btn-primaire" data-action="proposer">Proposer une tenue</button></div>`;
  } else {
    const pieces = choix.itemIds.map((id) => trouver(etat.items, id)).filter(Boolean).slice(0, 4);
    const rot = [[-9, 10], [-2, 0], [6, 6], [12, 16]];
    const porteeAuj = dernierPort(choix) === aujourdHui();
    contenu = `
      <div class="eventail">${pieces.map((p, k) =>
        `<div class="piece" style="--rot:${rot[k][0]}deg;--dy:${rot[k][1]}px">${htmlVignette(p, p.name)}</div>`).join('')}</div>
      <p class="jour-nom">${esc(choix.name)}</p>
      <p class="jour-info">${etat.jour.message ? esc(etat.jour.message) : texteDernierPort(choix)}</p>
      <div class="jour-actions">
        <button class="btn" data-action="proposer" ${tenues.length < 2 ? 'disabled' : ''}>Une autre</button>
        <button class="btn btn-primaire" data-action="porter" ${porteeAuj ? 'disabled' : ''}>${porteeAuj ? 'Portée aujourd’hui' : 'Je la porte aujourd’hui'}</button>
      </div>`;
  }
  zone.innerHTML = `<p class="jour-label">Tenue du jour</p><h2 class="jour-date">${date}</h2>${contenu}`;
}

async function proposerTenue() {
  const tenues = tenuesUtilisables();
  if (!tenues.length) return;
  const actuelle = etat.jour && etat.jour.date === aujourdHui() ? etat.jour.outfitId : null;

  // On écarte les tenues portées récemment, et celle déjà affichée.
  const pasRecente = (o) => { const d = dernierPort(o); return !d || joursDepuis(d) >= JOURS_SANS_REPETITION; };
  let candidates = tenues.filter((o) => pasRecente(o) && o.id !== actuelle);
  let message = '';

  if (!candidates.length) {
    // Toutes ont été portées récemment : on prend la moins récente.
    const autres = tenues.filter((o) => o.id !== actuelle);
    const pool = autres.length ? autres : tenues;
    pool.sort((a, b) => (dernierPort(a) || '').localeCompare(dernierPort(b) || ''));
    candidates = [pool[0]];
    message = 'Toutes tes tenues ont été portées récemment : voici la moins récente.';
  }

  const choisie = candidates[Math.floor(Math.random() * candidates.length)];
  etat.jour = { key: 'jour', outfitId: choisie.id, date: aujourdHui(), message };
  await DB.enregistrer('meta', etat.jour);
  afficherJour();
}

async function porterAujourdHui() {
  const o = etat.jour && trouver(etat.outfits, etat.jour.outfitId);
  if (!o) return;
  const auj = aujourdHui();
  o.wornDates = Array.from(new Set([...(o.wornDates || []), auj]));
  o.status = 'porte';
  await DB.enregistrer('outfits', o);
  etat.jour.message = '';
  await DB.enregistrer('meta', etat.jour);
  afficherJour();
  afficherTenues();
  toast('Tenue enregistrée pour aujourd’hui');
}

/* ============ 6. Formulaires (panneau du bas) ============ */
let dernierFocus = null;

function ouvrirSheet(titre, corpsHTML, piedHTML) {
  dernierFocus = document.activeElement;
  $('#sheet-titre').textContent = titre;
  $('#sheet-corps').innerHTML = corpsHTML;
  $('#sheet-pied').innerHTML = piedHTML || '';
  $('#sheet-corps').scrollTop = 0;
  $('#sheet-fond').hidden = false;
  $('#sheet').hidden = false;
  document.body.classList.add('sheet-ouverte');
  $('#sheet .sheet-tete .icon-btn').focus({ preventScroll: true });
}
function fermerSheet() {
  $('#sheet-fond').hidden = true;
  $('#sheet').hidden = true;
  $('#sheet-corps').innerHTML = '';
  $('#sheet-pied').innerHTML = '';
  document.body.classList.remove('sheet-ouverte');
  if (dernierFocus && dernierFocus.focus) dernierFocus.focus({ preventScroll: true });
}

// Morceaux de formulaire réutilisés
function htmlChampPhoto(urlExistante) {
  return `
    <div class="champ">
      <span class="legende">Photo</span>
      <div class="photo-zone">
        <div class="photo-apercu" id="photo-apercu">${urlExistante ? `<img src="${urlExistante}" alt="Aperçu">` : 'Aucune photo'}</div>
        <div class="photo-boutons">
          <button type="button" class="btn" data-action="photo-camera">Prendre une photo</button>
          <button type="button" class="btn" data-action="photo-galerie">Choisir dans la galerie</button>
        </div>
      </div>
      <input type="file" id="input-camera" accept="image/*" capture="environment" hidden>
      <input type="file" id="input-galerie" accept="image/*" hidden>
    </div>`;
}
function htmlSegments(nom, options, valeur) {
  return `<div class="segments" role="radiogroup" data-groupe="${nom}">${options.map((o) =>
    `<button type="button" class="puce" role="radio" data-action="segment" data-groupe="${nom}" data-id="${o.id}" aria-pressed="${o.id === valeur}" aria-checked="${o.id === valeur}">${o.label}</button>`
  ).join('')}</div>`;
}
function htmlCouleurs(valeur) {
  return `<div class="segments" role="radiogroup" data-groupe="color" style="gap:10px">${COULEURS.map((c) =>
    `<button type="button" class="pastille" role="radio" style="--c:${c.hex}" data-action="segment" data-groupe="color" data-id="${c.id}" aria-checked="${c.id === valeur}" aria-label="${c.label}" title="${c.label}"></button>`
  ).join('')}</div>`;
}
function valeurSegment(nom) {
  const b = document.querySelector(`#sheet [data-groupe="${nom}"] [aria-checked="true"]`);
  return b ? b.dataset.id : null;
}

// Photo en cours d'édition (déjà compressée)
let photoEnCours = null;

async function recevoirPhoto(fichier) {
  if (!fichier) return;
  const apercu = $('#photo-apercu');
  apercu.textContent = 'Compression…';
  try {
    photoEnCours = await compresserPhoto(fichier);
    apercu.innerHTML = `<img src="${URL.createObjectURL(photoEnCours)}" alt="Aperçu">`;
  } catch {
    apercu.textContent = 'Photo illisible';
    toast('Cette photo n’a pas pu être lue. Essaie avec une autre.');
  }
}

/* --- Vêtement --- */
// options.depuisEnvie : quand on déplace un article de la wishlist vers le placard
function formVetement(item, options = {}) {
  const base = item || options.prerempli || {};
  photoEnCours = base.photo || null;
  const urlExistante = base.photo ? URL.createObjectURL(base.photo) : null;
  const titre = item ? 'Modifier le vêtement' : options.depuisEnvie ? 'Ranger dans le placard' : 'Nouveau vêtement';

  ouvrirSheet(titre, `
    <form id="form" data-type="vetement" data-id="${item ? item.id : ''}" data-envie="${options.depuisEnvie || ''}">
      ${options.depuisEnvie ? '<p class="aide">Vérifie les infos puis enregistre : l’article quittera ta wishlist.</p>' : ''}
      ${htmlChampPhoto(urlExistante)}
      <div class="champ">
        <label for="f-nom">Nom</label>
        <input class="input" id="f-nom" name="name" required maxlength="60" placeholder="Ex. : chemise en lin" value="${esc(base.name || '')}">
      </div>
      <div class="champ"><span class="legende">Catégorie</span>${htmlSegments('category', CATEGORIES, base.category || 'haut')}</div>
      <div class="champ"><span class="legende">Couleur</span>${htmlCouleurs(base.color || 'noir')}</div>
      <div class="champ"><span class="legende">Saison</span>${htmlSegments('season', SAISONS, base.season || 'toutes')}</div>
    </form>`,
    `${item ? '<button class="btn btn-danger" data-action="supprimer-vetement">Supprimer</button>' : ''}
     <button class="btn btn-primaire" data-action="enregistrer">Enregistrer</button>`);
}

async function enregistrerVetement(form) {
  const name = form.querySelector('#f-nom').value.trim();
  if (!name) { form.querySelector('#f-nom').focus(); toast('Donne un nom au vêtement.'); return; }
  const id = form.dataset.id;
  const existant = id ? trouver(etat.items, id) : null;
  const item = {
    id: id || nouvelId(),
    name,
    category: valeurSegment('category'),
    color: valeurSegment('color'),
    season: valeurSegment('season'),
    photo: photoEnCours,
    createdAt: existant ? existant.createdAt : Date.now(),
  };
  await DB.enregistrer('items', item);
  if (existant) Object.assign(existant, item); else etat.items.push(item);

  // Déplacé depuis la wishlist ? On retire l'envie.
  const envieId = form.dataset.envie;
  if (envieId) {
    await DB.supprimer('wishlist', envieId);
    etat.wishlist = etat.wishlist.filter((w) => w.id !== envieId);
    afficherWishlist();
    toast('Rangé dans ton placard');
  } else {
    toast(existant ? 'Vêtement modifié' : 'Vêtement ajouté');
  }
  fermerSheet();
  afficherPlacard();
  afficherTenues();
  afficherJour();
}

async function supprimerVetement(id) {
  const item = trouver(etat.items, id);
  const utilise = etat.outfits.filter((o) => o.itemIds.includes(id));
  const msg = utilise.length
    ? `Supprimer « ${item.name} » ? Il sera aussi retiré de ${utilise.length} tenue${utilise.length > 1 ? 's' : ''}.`
    : `Supprimer « ${item.name} » ?`;
  if (!confirm(msg)) return;
  for (const o of utilise) {
    o.itemIds = o.itemIds.filter((x) => x !== id);
    await DB.enregistrer('outfits', o);
  }
  await DB.supprimer('items', id);
  etat.items = etat.items.filter((i) => i.id !== id);
  fermerSheet();
  toutAfficher();
  toast('Vêtement supprimé');
}

/* --- Tenue --- */
function formTenue(outfit) {
  if (!etat.items.length) {
    toast('Ajoute d’abord des vêtements dans ton placard.');
    changerOnglet('placard');
    return;
  }
  const o = outfit || { name: '', itemIds: [], status: 'essayer', rating: 0, comment: '' };
  const groupes = CATEGORIES.map((c) => {
    const pieces = etat.items.filter((i) => i.category === c.id);
    if (!pieces.length) return '';
    return `<p class="groupe-titre">${c.label}</p>
      <div class="selecteur-pieces">${pieces.map((i) =>
        `<button type="button" class="choix-piece" data-action="choisir-piece" data-id="${i.id}" aria-pressed="${o.itemIds.includes(i.id)}">
           <div class="vignette">${htmlVignette(i)}</div><span>${esc(i.name)}</span>
         </button>`).join('')}</div>`;
  }).join('');

  ouvrirSheet(outfit ? 'Modifier la tenue' : 'Nouvelle tenue', `
    <form id="form" data-type="tenue" data-id="${outfit ? outfit.id : ''}">
      <div class="champ">
        <label for="f-nom">Nom</label>
        <input class="input" id="f-nom" required maxlength="60" placeholder="Ex. : bureau du lundi" value="${esc(o.name)}">
      </div>
      <div class="champ"><span class="legende">Statut</span>${htmlSegments('status', [{ id: 'porte', label: 'Déjà portée' }, { id: 'essayer', label: 'À essayer' }], o.status)}</div>
      <div class="champ">
        <span class="legende">Note</span>
        <div class="note" id="note" data-valeur="${o.rating || 0}">${[1, 2, 3, 4, 5].map((n) =>
          `<button type="button" data-action="noter" data-id="${n}" class="${n <= (o.rating || 0) ? 'on' : ''}" aria-label="${n} sur 5">★</button>`).join('')}</div>
      </div>
      <div class="champ">
        <label for="f-commentaire">Commentaire (facultatif)</label>
        <textarea class="input" id="f-commentaire" maxlength="300" placeholder="Ex. : parfait avec une veste">${esc(o.comment || '')}</textarea>
      </div>
      <div class="champ"><span class="legende">Pièces de la tenue</span>${groupes}</div>
    </form>`,
    `${outfit ? '<button class="btn btn-danger" data-action="supprimer-tenue">Supprimer</button>' : ''}
     <button class="btn btn-primaire" data-action="enregistrer">Enregistrer</button>`);
}

async function enregistrerTenue(form) {
  const name = form.querySelector('#f-nom').value.trim();
  const itemIds = [...form.querySelectorAll('.choix-piece[aria-pressed="true"]')].map((b) => b.dataset.id);
  if (!name) { form.querySelector('#f-nom').focus(); toast('Donne un nom à la tenue.'); return; }
  if (!itemIds.length) { toast('Choisis au moins une pièce.'); return; }
  const id = form.dataset.id;
  const existant = id ? trouver(etat.outfits, id) : null;
  const outfit = {
    id: id || nouvelId(),
    name,
    itemIds,
    status: valeurSegment('status'),
    rating: Number($('#note').dataset.valeur) || 0,
    comment: form.querySelector('#f-commentaire').value.trim(),
    wornDates: existant ? existant.wornDates || [] : [],
    createdAt: existant ? existant.createdAt : Date.now(),
  };
  await DB.enregistrer('outfits', outfit);
  if (existant) Object.assign(existant, outfit); else etat.outfits.push(outfit);
  fermerSheet();
  afficherTenues();
  afficherJour();
  toast(existant ? 'Tenue modifiée' : 'Tenue créée');
}

async function supprimerTenue(id) {
  const o = trouver(etat.outfits, id);
  if (!confirm(`Supprimer la tenue « ${o.name} » ? Les vêtements restent dans ton placard.`)) return;
  await DB.supprimer('outfits', id);
  etat.outfits = etat.outfits.filter((x) => x.id !== id);
  fermerSheet();
  afficherTenues();
  afficherJour();
  toast('Tenue supprimée');
}

/* --- Envie (wishlist) --- */
function formEnvie(envie) {
  const w = envie || { name: '', price: '', url: '', priority: 'moyenne', category: 'haut' };
  photoEnCours = w.photo || null;
  ouvrirSheet(envie ? 'Modifier l’envie' : 'Nouvelle envie', `
    <form id="form" data-type="envie" data-id="${envie ? envie.id : ''}">
      ${htmlChampPhoto(w.photo ? URL.createObjectURL(w.photo) : null)}
      <div class="champ">
        <label for="f-nom">Nom</label>
        <input class="input" id="f-nom" required maxlength="60" placeholder="Ex. : trench beige" value="${esc(w.name)}">
      </div>
      <div class="champ">
        <label for="f-prix">Prix (€)</label>
        <input class="input" id="f-prix" type="number" inputmode="decimal" min="0" step="0.01" placeholder="Ex. : 59,90" value="${w.price ?? ''}">
      </div>
      <div class="champ">
        <label for="f-lien">Lien du magasin</label>
        <input class="input" id="f-lien" type="url" inputmode="url" autocapitalize="off" placeholder="https://…" value="${esc(w.url || '')}">
      </div>
      <div class="champ"><span class="legende">Priorité</span>${htmlSegments('priority', PRIORITES, w.priority)}</div>
      <div class="champ"><span class="legende">Catégorie</span>${htmlSegments('category', CATEGORIES, w.category || 'haut')}</div>
    </form>`,
    `${envie ? '<button class="btn btn-danger" data-action="supprimer-envie">Supprimer</button>' : ''}
     <button class="btn btn-primaire" data-action="enregistrer">Enregistrer</button>`);
}

async function enregistrerEnvie(form) {
  const name = form.querySelector('#f-nom').value.trim();
  if (!name) { form.querySelector('#f-nom').focus(); toast('Donne un nom à ton envie.'); return; }
  let url = form.querySelector('#f-lien').value.trim();
  if (url && !/^https?:\/\//i.test(url)) url = 'https://' + url;
  const prixTxt = form.querySelector('#f-prix').value;
  const id = form.dataset.id;
  const existant = id ? trouver(etat.wishlist, id) : null;
  const envie = {
    id: id || nouvelId(),
    name,
    price: prixTxt === '' ? '' : Number(prixTxt),
    url,
    priority: valeurSegment('priority'),
    category: valeurSegment('category'),
    photo: photoEnCours,
    createdAt: existant ? existant.createdAt : Date.now(),
  };
  await DB.enregistrer('wishlist', envie);
  if (existant) Object.assign(existant, envie); else etat.wishlist.push(envie);
  fermerSheet();
  afficherWishlist();
  toast(existant ? 'Envie modifiée' : 'Envie ajoutée');
}

async function supprimerEnvie(id) {
  const w = trouver(etat.wishlist, id);
  if (!confirm(`Supprimer « ${w.name} » de ta wishlist ?`)) return;
  await DB.supprimer('wishlist', id);
  etat.wishlist = etat.wishlist.filter((x) => x.id !== id);
  fermerSheet();
  afficherWishlist();
  toast('Envie supprimée');
}

function acheter(id) {
  const w = trouver(etat.wishlist, id);
  formVetement(null, { depuisEnvie: id, prerempli: { name: w.name, photo: w.photo, category: w.category } });
}

/* ============ 7. Sauvegarde ============ */
let fichierSauvegarde = null;

function formSauvegarde() {
  fichierSauvegarde = null;
  ouvrirSheet('Sauvegarde', `
    <p class="aide">Tes vêtements et photos sont enregistrés uniquement sur ce téléphone. Exporte une sauvegarde de temps en temps et garde-la dans Fichiers ou iCloud Drive : tu pourras tout récupérer sur un autre appareil.</p>
    <p class="aide">${etat.items.length} vêtement(s), ${etat.outfits.length} tenue(s), ${etat.wishlist.length} envie(s).</p>
    <div class="pile">
      <button class="btn btn-primaire" data-action="exporter" id="btn-exporter">Exporter une sauvegarde</button>
      <button class="btn" data-action="importer">Importer une sauvegarde</button>
      <input type="file" id="input-import" accept="application/json,.json" hidden>
    </div>`, '');
}

async function exporter(bouton) {
  // Étape 1 : préparer le fichier (peut prendre un instant avec beaucoup de photos).
  if (!fichierSauvegarde) {
    bouton.disabled = true;
    bouton.textContent = 'Préparation…';
    const blob = await exporterTout();
    fichierSauvegarde = new File([blob], `penderie-sauvegarde-${aujourdHui()}.json`, { type: 'application/json' });
    bouton.disabled = false;
    bouton.textContent = `Enregistrer le fichier (${(blob.size / 1024 / 1024).toFixed(1)} Mo)`;
    return; // L'iPhone exige un 2e appui pour ouvrir le menu de partage.
  }
  // Étape 2 : l'enregistrer (menu Partager sur iPhone, téléchargement sinon).
  try {
    if (navigator.canShare && navigator.canShare({ files: [fichierSauvegarde] })) {
      await navigator.share({ files: [fichierSauvegarde], title: 'Sauvegarde Penderie' });
      return;
    }
  } catch (e) {
    if (e.name === 'AbortError') return;
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(fichierSauvegarde);
  a.download = fichierSauvegarde.name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 10000);
}

async function importer(fichier) {
  if (!fichier) return;
  if (!confirm('Importer cette sauvegarde ? Elle remplace tout le contenu actuel de l’appli.')) return;
  try {
    await importerTout(fichier);
    await chargerDonnees();
    fermerSheet();
    toutAfficher();
    toast('Sauvegarde importée');
  } catch (e) {
    toast(e.message && e.message.includes('Penderie') ? e.message : 'Ce fichier est illisible. Choisis un fichier .json exporté depuis Penderie.');
  }
}

/* ============ Gestion des clics ============ */
document.addEventListener('click', async (e) => {
  const tab = e.target.closest('[data-tab]');
  if (tab) { changerOnglet(tab.dataset.tab); return; }

  const el = e.target.closest('[data-action]');
  if (!el) return;
  const { action, id } = el.dataset;
  const form = $('#form');

  switch (action) {
    case 'aller': changerOnglet(id); if (id === 'tenues') formTenue(); break;
    case 'filtre-cat': etat.filtreCat = id; afficherPlacard(); break;
    case 'filtre-couleur': etat.filtreCouleur = id; afficherPlacard(); break;
    case 'filtre-tenue': etat.filtreTenue = id; afficherTenues(); break;

    case 'proposer': await proposerTenue(); break;
    case 'porter': await porterAujourdHui(); break;

    case 'ajouter-vetement': formVetement(null); break;
    case 'modifier-vetement': formVetement(trouver(etat.items, id)); break;
    case 'ajouter-tenue': formTenue(null); break;
    case 'modifier-tenue': formTenue(trouver(etat.outfits, id)); break;
    case 'ajouter-envie': formEnvie(null); break;
    case 'modifier-envie': formEnvie(trouver(etat.wishlist, id)); break;
    case 'acheter': acheter(id); break;

    case 'photo-camera': $('#input-camera').click(); break;
    case 'photo-galerie': $('#input-galerie').click(); break;

    case 'segment': {
      el.parentElement.querySelectorAll('[data-action="segment"]').forEach((b) => {
        b.setAttribute('aria-checked', b === el);
        if (b.classList.contains('puce')) b.setAttribute('aria-pressed', b === el);
      });
      break;
    }
    case 'choisir-piece': el.setAttribute('aria-pressed', el.getAttribute('aria-pressed') !== 'true'); break;
    case 'noter': {
      const note = $('#note');
      const n = Number(id) === Number(note.dataset.valeur) ? 0 : Number(id); // 2e appui = retirer la note
      note.dataset.valeur = n;
      note.querySelectorAll('button').forEach((b) => b.classList.toggle('on', Number(b.dataset.id) <= n));
      break;
    }

    case 'enregistrer':
      if (!form || el.disabled) break;
      el.disabled = true; // évite un double enregistrement si on appuie deux fois vite
      try {
        if (form.dataset.type === 'vetement') await enregistrerVetement(form);
        if (form.dataset.type === 'tenue') await enregistrerTenue(form);
        if (form.dataset.type === 'envie') await enregistrerEnvie(form);
      } finally {
        el.disabled = false;
      }
      break;
    case 'supprimer-vetement': await supprimerVetement(form.dataset.id); break;
    case 'supprimer-tenue': await supprimerTenue(form.dataset.id); break;
    case 'supprimer-envie': await supprimerEnvie(form.dataset.id); break;

    case 'sauvegarde': formSauvegarde(); break;
    case 'exporter': await exporter(el); break;
    case 'importer': $('#input-import').click(); break;

    case 'fermer-sheet': fermerSheet(); break;
  }
});

document.addEventListener('change', (e) => {
  if (e.target.id === 'input-camera' || e.target.id === 'input-galerie') recevoirPhoto(e.target.files[0]);
  if (e.target.id === 'input-import') importer(e.target.files[0]);
  e.target.value && (e.target.type === 'file') && setTimeout(() => { e.target.value = ''; }, 0);
});

document.addEventListener('submit', (e) => e.preventDefault());
$('#sheet-fond').addEventListener('click', fermerSheet);
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !$('#sheet').hidden) fermerSheet(); });

/* ============ 8. Démarrage ============ */
async function chargerDonnees() {
  etat.items = await DB.tout('items');
  etat.outfits = await DB.tout('outfits');
  etat.wishlist = await DB.tout('wishlist');
  etat.jour = (await DB.lire('meta', 'jour')) || null;
}

async function demarrer() {
  await chargerDonnees();
  let onglet = 'placard';
  try { onglet = localStorage.getItem('penderie-onglet') || 'placard'; } catch {}
  changerOnglet(onglet);
  toutAfficher();

  // Demande au navigateur de ne pas effacer nos données s'il manque de place.
  if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});

  // Enregistre le service worker (mode hors-ligne + installation).
  if ('serviceWorker' in navigator && location.protocol !== 'file:') {
    navigator.serviceWorker.register('sw.js').catch(() => {});
  }
}

// Si on rouvre l'appli le lendemain, la date et la tenue du jour se mettent à jour.
document.addEventListener('visibilitychange', () => { if (!document.hidden) afficherJour(); });

demarrer().catch((e) => {
  console.error(e);
  toast('Impossible d’ouvrir la base de données. En navigation privée, l’appli ne peut pas enregistrer.');
});
