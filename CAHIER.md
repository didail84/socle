# Socle 2.0 — fiche projet

Dépôt modèle commun à tous les logiciels de Didier (`didail84/socle`).
Version **2.0.0** — 3 décembre 2026. Validé par Didier : « Vas-y, fais tout » (les 62 points).

## Ce que contient le socle

| Fichier | Rôle | Points |
|---|---|---|
| `app/socle/noyau.js` | démarrage, stockage, événements, raccourcis, panneaux | — |
| `historique.js` | historique des modifications, Ctrl+Z / Ctrl+Maj+Z, corbeille 30 jours | 16, 17 |
| `securite.js` | code de verrouillage, verrouillage auto, chiffrement AES-256 | 11 |
| `sauvegarde.js` | sauvegardes auto (jour, 30 min, avant mise à jour), 2ᵉ copie NAS/Drive, restauration, export chiffré | 1, 12, 57 |
| `notifications.js` | notifications discrètes, centre unique, alertes du jour | 13, 50 |
| `recherche.js` | recherche universelle Ctrl+K, commandes, raccourcis Ctrl+/, favoris | 3, 46, 49 |
| `base.js` | base commune (clients, chantiers, personnes…), doublons, fusion, liens `didail://` | 4, 19, 20 |
| `ia.js` | assistant commun (Gemini / Claude / règles hors ligne), contexte, plafond, cache, photo, avant/après, suggestions | 5, 30, 31, 32, 33, 35 |
| `exports.js` | PDF à en-tête, Excel, CSV Excel français, JSON, impression, mail | 6, 57, 62 (en partie) |
| `famille.js` | profils et droits, mode simple, temps d’écran, badges, carnet de progression | 7, 36, 38, 40 |
| `confort.js` | thèmes, saisons, taille du texte, densité « gros boutons », contraste, lecture à voix haute, visite guidée, aide, traduction | 9, 14, 23, 45, 58 |
| `suivi.js` | hors connexion + file d’attente, statistiques locales, plantages, performances, mode démo, commandes vocales | 2, 10, 15, 27, 53, 54, 59 |
| `interface.js` | barre d’état et panneau « Réglages communs » | — |
| `electron/socle-main.js` + bloc de `socle-preload.js` | partie ordinateur : fichiers de sauvegarde, base commune, enregistrer sous, notifications système, liens | — |
| `tests/banc-socle.js` | banc d’essai : 68 cas, un seul faux bloque la version | 52 |

Déjà en place avant le socle 2.0 : contrôle qualité et sources/fraîcheur (point 21), builds GitHub Actions, version Linux (`npm run dist:linux`, point 56).

## Les 62 points : où ils en sont

**Faits dans le socle et testés** : 1, 2, 3, 4, 5, 6, 7, 9, 10, 11, 12, 13, 14, 15, 16, 17, 19, 20, 21, 23, 27, 30, 31, 32, 33, 35, 36, 38, 40, 45, 46, 49, 50, 52, 53, 54, 56, 57, 58, 59.

**Adaptés au matériel de Didier**
- 8, 24, 25, 26, 51 (iPhone, widgets) : l’iPhone n’a plus de mises à jour et n’ouvre pas les pages Claude. Reporté au jour d’un téléphone récent. Le scan de codes-barres marche déjà par la webcam dans Berge & Bois.
- 11 : pas de Touch ID sur le MacBook Pro 2011 → code à 4–8 chiffres.
- 12 : la mise à jour elle-même reste faite par Relais ; le socle sauvegarde les données avant chaque nouvelle version (retour en arrière possible).
- 27 : la reconnaissance vocale du navigateur ne marche pas dans Electron → dictée du système (Mac : Fn deux fois ; Windows : Windows + H), puis le socle comprend la commande.
- 34 : une IA locale est trop lourde pour le Mac de 2011 → règles hors ligne propres à chaque logiciel.
- 58 : textes communs traduits (anglais, espagnol) ; le reste de chaque logiciel reste en français.

**À faire logiciel par logiciel** (ce n’est pas du socle, c’est du métier) :
- Suite Chantier : 18 import intelligent, 22 carte commune, 28 rapport de chantier du soir, 29 alerte météo, 60 rentabilité par chantier, 61 bibliothèque de prix commune, 62 dossiers DOE complets.
- Suite Trail : 42 Strava/Garmin, 43 lien cuisine, 44 usure des chaussures.
- Suites Famille et Savoirs : 37 quiz croisés, 39 mode classe, 41 mode deux joueurs.
- Partout : 47 glisser-déposer entre logiciels, 48 multi-fenêtres, 55 documentation générée, 14 vidéos de tutoriel à tourner.

## Brancher le socle dans un logiciel (3 étapes)

1. Copier `dist/socle.js` et `dist/socle.css` dans `app/socle/`, `electron/socle-main.js` à la racine, `tests/banc-socle.js` dans `tests/`.
2. À la fin de `index.html` : le `<link>` vers `socle.css`, le `<script>` vers `socle.js`, puis un fichier `hote-<logiciel>.js` qui appelle
   `Socle.init({logiciel, version, suite, prefixe ou cles, depot, recharger})` puis `Socle.ui.installer()`, et déclare ses sources de recherche, ses alertes, ses règles IA et sa visite guidée (modèle : `berge-et-bois/app/socle/hote-berge-et-bois.js`).
3. `main.js` : `require('./socle-main.js').installer({app, ipcMain, shell, dialog, Notification, PKG, fenetre: () => win})` ; copier le bloc de `socle-preload.js` à la fin de `preload.js` (avec `sandbox: true`, preload ne peut pas charger d’autre fichier) ; `"test"` commence par `node tests/banc-socle.js`.

## Ordre de passage

1. ✅ Berge & Bois 1.3.0 (pilote, branche `socle-2`).
2. Ciné Western, Toons & Bulles, TrailMaster Pro (déjà sur GitHub).
3. Suite Chantier : PhytoQuant, Bassin Métré Pro, Gabion Calepin Pro, Plan Chantier, Pointage, Devis global.
4. Puis les suites Trail, Famille et Savoirs, en fusionnant les doublons au passage : L’Arène des Siècles + logiciel histoire du sport ; L’Atelier des Muses + logiciel poèmes ; La Vigie des Risques + logiciel risques naturels ; Gabion Calepin Pro + calepinage gabions ; les trois Arches.

## Historique

- **2.0.1** (2026-12-04) : le socle ne touche plus au thème ni à la taille du texte du logiciel tant qu’on ne les a pas changés dans les Réglages communs ; styles des éléments « details » et « kbd » limités aux fenêtres du socle.

- **2.0.0** (2026-12-03) : les 13 modules ci-dessus, banc d’essai de 68 cas, page de démonstration `demo/index.html`, pilote Berge & Bois.
- **1.0.0** (2026-12-02) : module Contrôle qualité.
