# Penderie : guide pas à pas

Penderie est ta garde-robe dans la poche : ton placard, tes tenues, ta wishlist et une tenue du jour proposée au hasard.
C'est une **PWA** (Progressive Web App) : un site web qui s'installe sur l'écran d'accueil de l'iPhone et s'utilise comme une vraie appli, même sans Internet.

---

## 1. Ce que contient le dossier

| Fichier | À quoi il sert |
|---|---|
| `index.html` | La **structure** de l'appli : la barre du haut, les 3 onglets, la barre du bas. |
| `styles.css` | Le **design** : couleurs, polices, tailles, animations. Les couleurs sont toutes en haut du fichier (`--bg`, `--chalk`…) : change-les là pour changer l'ambiance. |
| `app.js` | Le **cerveau** : afficher les vêtements, gérer les formulaires, choisir la tenue du jour. |
| `db.js` | Le **stockage** : enregistre tout dans IndexedDB (une base de données intégrée au navigateur), compresse les photos, fait l'export et l'import. |
| `manifest.webmanifest` | La **carte d'identité** de l'appli : nom, icône, couleurs. C'est ce qui la rend installable. |
| `sw.js` | Le **service worker** : un petit script en arrière-plan qui garde une copie de l'appli pour qu'elle marche hors-ligne. |
| `icons/` | Les icônes de l'écran d'accueil. |
| `.claude/` | Un réglage pour tester l'appli ici. Pas besoin de le mettre en ligne. |

### Comment ça marche, en bref

- **Tes données restent sur ton téléphone.** Rien n'est envoyé sur Internet. Les photos sont réduites à environ 1000 px de large et passent de 3 à 5 Mo à environ 150 Ko chacune : tu peux en stocker des centaines.
- **La tenue du jour** pioche au hasard parmi tes tenues, mais écarte celles que tu as portées ces 5 derniers jours. Si elles ont toutes été portées récemment, elle te propose la moins récente. Pour changer ce délai, modifie `JOURS_SANS_REPETITION` en haut de `app.js`.
- **« Je la porte aujourd'hui »** enregistre la date dans la tenue et la passe en « Déjà portée ».
- **« Je l'ai acheté »** (dans la wishlist) ouvre le formulaire du placard déjà rempli avec le nom et la photo. Tu choisis la couleur et la saison, tu enregistres, et l'article quitte la wishlist.

---

## 2. Tester sur ton ordinateur

Un simple double-clic sur `index.html` ne suffit pas : le service worker a besoin d'un vrai petit serveur.

1. Ouvre PowerShell dans le dossier `garde robe` : dans l'Explorateur de fichiers, clique dans la barre d'adresse, tape `powershell` puis appuie sur Entrée.
2. Lance le serveur (Python est déjà installé sur ton PC) :
   ```powershell
   python -m http.server 8765
   ```
3. Ouvre **http://localhost:8765** dans Chrome ou Edge.
4. Pour voir l'appli au format iPhone : appuie sur `F12`, puis sur l'icône téléphone/tablette en haut à gauche du panneau.
5. Pour arrêter le serveur, reviens dans PowerShell et appuie sur `Ctrl + C`.

---

## 3. Mettre l'appli en ligne gratuitement avec GitHub Pages

GitHub héberge du code, et **GitHub Pages** le publie comme un site web gratuit, en **https** (obligatoire pour que l'appareil photo et l'installation marchent sur iPhone).

### a) Créer un compte
1. Va sur **github.com**, puis clique sur **Sign up**.
2. Choisis un nom d'utilisateur. Il fera partie de l'adresse de ton appli (`https://ton-nom.github.io/penderie/`).

### b) Créer un dépôt (le dossier en ligne)
1. Une fois connecté, clique sur le **+** en haut à droite, puis sur **New repository**.
2. **Repository name** : `penderie`.
3. Coche **Public** (GitHub Pages gratuit demande un dépôt public ; ton code sera visible, mais **pas tes vêtements**, qui restent sur ton téléphone).
4. Clique sur **Create repository**.

### c) Envoyer les fichiers
1. Sur la page du dépôt, clique sur le lien **uploading an existing file**.
2. Depuis l'Explorateur Windows, glisse-dépose : `index.html`, `styles.css`, `app.js`, `db.js`, `sw.js`, `manifest.webmanifest`, `README.md` **et le dossier `icons`** en entier.
3. En bas, clique sur **Commit changes** (« commit » veut dire « enregistrer une version »).
4. Vérifie que le dossier `icons` apparaît bien dans la liste avec ses 3 images.

### d) Activer GitHub Pages
1. Dans le dépôt, va dans **Settings** (l'onglet avec l'engrenage), puis **Pages** dans le menu de gauche.
2. Sous **Build and deployment**, choisis **Source : Deploy from a branch**.
3. Choisis **Branch : `main`** et le dossier **`/ (root)`**, puis clique sur **Save**.
4. Attends 1 à 2 minutes et rafraîchis la page : l'adresse de ton appli s'affiche en haut, par exemple `https://ton-nom.github.io/penderie/`.

### e) Mettre à jour l'appli plus tard
Retourne dans le dépôt, clique sur **Add file**, puis **Upload files**, glisse le ou les fichiers modifiés (ils remplacent les anciens) et clique sur **Commit changes**. Après 1 à 2 minutes, ferme l'appli sur l'iPhone et rouvre-la avec Internet : elle se met à jour toute seule.

---

## 4. Installer l'appli sur ton iPhone

1. Ouvre **Safari** sur l'iPhone. Ça doit être Safari, pas Chrome, pour une installation la plus fiable.
2. Va à l'adresse de ton appli (`https://ton-nom.github.io/penderie/`).
3. Appuie sur le bouton **Partager** (le carré avec une flèche vers le haut, en bas de l'écran).
4. Fais défiler et appuie sur **Sur l'écran d'accueil**.
5. Laisse le nom « Penderie » et appuie sur **Ajouter**.
6. L'icône au cintre doré apparaît sur ton écran d'accueil. Ouvre l'appli **depuis cette icône** : elle s'affiche en plein écran, sans la barre de Safari.

La première fois que tu prends une photo, l'iPhone te demande l'autorisation d'utiliser l'appareil photo : réponds **Autoriser**.

---

## 5. Ce qu'il faut savoir sur tes données

- **Safari et l'appli installée ne partagent pas leurs données.** Ce que tu ajoutes dans Safari n'apparaît pas dans l'appli de l'écran d'accueil, et inversement. Utilise toujours l'icône de l'écran d'accueil.
- **Fais une sauvegarde de temps en temps.** Appuie sur le bouton rond en haut à droite, puis :
  1. **Exporter une sauvegarde** prépare le fichier.
  2. **Enregistrer le fichier** ouvre le menu Partager : choisis **Enregistrer dans Fichiers**, puis iCloud Drive par exemple.
- **Pour récupérer tes données** (nouveau téléphone, appli supprimée) : bouton de sauvegarde, puis **Importer une sauvegarde**, puis choisis ton fichier `.json`. Attention : l'import **remplace** tout le contenu actuel.
- Si tu supprimes l'icône de l'écran d'accueil, l'iPhone efface aussi les données. Exporte d'abord.
- En navigation privée, l'appli ne peut rien enregistrer.

---

## 6. Personnaliser

- **Les couleurs** : en haut de `styles.css`, dans le bloc `:root`.
- **Les couleurs de vêtements proposées** : la liste `COULEURS` en haut de `app.js`.
- **Les catégories ou saisons** : les listes `CATEGORIES` et `SAISONS` en haut de `app.js`.
- **Le délai avant de reproposer une tenue** : `JOURS_SANS_REPETITION` dans `app.js`.
