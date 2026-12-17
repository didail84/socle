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
| `sources.js` | **3.4** catalogue de 30 sources de données (4 niveaux), clés partagées, cache, licences, paquets de données Relais, IA en dernier recours | 21 |
| `interface.js` | barre d’état et panneau « Réglages communs » | — |
| `electron/socle-main.js` + bloc de `socle-preload.js` | partie ordinateur : fichiers de sauvegarde, base commune, enregistrer sous, notifications système, liens | — |
| `tests/banc-socle.js` | banc d’essai : 83 cas, un seul faux bloque la version | 52 |
| `tests/commun/` | **série de tests commune** à copier dans chaque logiciel (voir Historique 3.1.0 et `tests/commun/LISEZMOI.md`) | 52 |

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
3. (3.4) Déclarer les sources dans `hote-<logiciel>.js` : `Socle.sources.utiliser(['hubeau', 'georisques', …])` ; `payant: true` dans `Socle.init` si le logiciel est vendu.
4. `main.js` : `require('./socle-main.js').installer({app, ipcMain, shell, dialog, Notification, PKG, fenetre: () => win})` ; copier le bloc de `socle-preload.js` à la fin de `preload.js` (avec `sandbox: true`, preload ne peut pas charger d’autre fichier) ; `"test"` commence par `node tests/banc-socle.js`.

## Ordre de passage

1. ✅ Berge & Bois 1.3.0 (pilote, branche `socle-2`).
2. Ciné Western, Toons & Bulles, TrailMaster Pro (déjà sur GitHub).
3. Suite Chantier : PhytoQuant, Bassin Métré Pro, Gabion Calepin Pro, Plan Chantier, Pointage, Devis global.
4. Puis les suites Trail, Famille et Savoirs, en fusionnant les doublons au passage : L’Arène des Siècles + logiciel histoire du sport ; L’Atelier des Muses + logiciel poèmes ; La Vigie des Risques + logiciel risques naturels ; Gabion Calepin Pro + calepinage gabions ; les trois Arches.

## Historique

- **3.4.1** (2026-12-17) — Open-Meteo : archives météo (archive-api.open-meteo.com) ajoutées aux sites autorisés (pluie des jours passés dans AquaSol).
- **3.4.0** (2026-12-17) — **Sources et licences** (liste validée par Didier le 17/12, « je valide tout ») : module `sources.js`.
  - **Catalogue partagé de 30 sources**, rangées par suite et par niveau : 1. API ouvertes sans clé (Hub’Eau, Géorisques, IGN altimétrie et géocodage, API Carto cadastre/urbanisme, API Géo, BRGM, Vigicrues, Open-Meteo, OpenStreetMap/Overpass, data.gouv.fr, TAXREF, GBIF, iNaturalist, Tela Botanica, Wikidata, Wikipédia, Wikimedia Commons, Open Food Facts, TheMealDB, TCGdex, Open Library, TheSportsDB) ; 2. API gratuites avec clé (Météo-France, NASA, Le Système Solaire, Rebrickable, Brickset, TMDB) ; 3. paquets de données embarqués (hors ligne) ; 4. l’IA en dernier recours.
  - **Clés réglées une seule fois** (Réglages communs › Sources et licences), partagées par tous les logiciels via `reglages-communs.json` (`sources-cles`), avec le lien « obtenir » pour chacune ; clés masquées dans journaux et rapports.
  - `Socle.sources.recuperer(id, chemin, params)` : cache (150 réponses, 1,5 Mo), fraîcheur par source, limite par jour, hors ligne → dernière réponse connue marquée périmée, site en panne idem, page Claude → message « importez une sauvegarde ».
  - **Étiquettes** ✅ vérifié · 📚 source · 🤖 IA · ⚠️ à confirmer/à rafraîchir avec date et licence (`Socle.sources.badge(r)`).
  - **Licences** : chaque source a sa licence (usage commercial, mention, partage à l’identique). `Socle.init({payant: true})` refuse les sources non commerciales (Open-Meteo gratuit, TMDB, TCGdex…) et filtre GBIF / iNaturalist sur les seules données libres. Mentions obligatoires prêtes : `Socle.sources.piedDePage()`.
  - **Paquets de données** (niveau 3) : `Socle.sources.paquet(nom, {version, date, source, donnees})` ; une version plus récente déposée par Relais dans `Documents/Didail/Donnees/<nom>.json` passe devant ; paquet trop vieux → ⚠️.
  - **Cascade** `Socle.sources.chercher([essais…], question)` : sources d’abord, IA seulement si rien ne répond, consigne « n’invente ni chiffre, ni norme, ni prix », réponse étiquetée 🤖.
  - socle-main : `socle:source` (seulement les 34 sites du catalogue, https, redirections contrôlées, 20 s, 5 Mo) et `socle:lireDonnees` ; preload : `source`, `lireDonnees`.
  - Banc : 139 cas (groupe O, 44 cas), dont la vérification que la liste des sites est identique dans la page et dans l’appli.
  - **Reste à faire** : côté **Relais**, déposer les paquets de données dans `Documents/Didail/Donnees` ; dans chaque logiciel, au passage au socle 3.4, déclarer ses sources (`Socle.sources.utiliser([...])`) et remplacer ses appels directs. Adresses marquées ⚠️ (BRGM, Vigicrues, Tela Botanica, Le Système Solaire) à confirmer au premier branchement réel.
- **3.3.0** (2026-12-12) — **Partager** (liste validée par Didier le 12/12) : module `partage.js` — 📤 Envoyer (Ctrl+Maj+E) par WhatsApp (wa.me, message prêt, PDF enregistré et montré) ou mail (brouillon .eml « X-Unsent » avec pièce jointe sous Windows / Outlook, sinon mailto + fichier montré), PDF de la vue (printToPDF, en-tête société, n° de page, mention © en pied), contenu fourni par le logiciel (`S.conf.partage`) ; carnet de contacts commun (Documents/Didail/contacts.json) ; 🖨 Imprimer (Ctrl+P si libre, `S.conf.imprimer` possible) avec en-tête et mention ; Numériser : outil du système (WFS / Assistant WIA sous Windows, Transfert d’images sur Mac, simple-scan sous Linux) + repérage des nouveaux documents (Documents numérisés, Images, Bureau, Téléchargements, Didail/Numérisations), caméra, photo ou PDF ; recadrage automatique sur la feuille (seuil d’Otsu), rendu document / noir et blanc, rotation, plusieurs pages en un PDF (générateur PDF intégré) ; 📎 Documents et photos (Ctrl+Maj+J) par dossier (Documents/Didail/Pièces jointes/<logiciel>/<dossier>, corbeille), `S.conf.contexte` pour le dossier proposé. Boutons 📤 🖨 📎 à côté de la mention. Sauvegardes : `S.conf.extras` + `S.sauvegarde.extraIndexedDB(base, magasin)` (données IndexedDB incluses dans sauvegardes, export et restauration). socle-main : pagePDF, imprimer, enregistrerEnvoi, montrerFichier, ouvrirFichier, mailAvecPJ, lancerScanner, nouveauxFichiers, lireFichier (seulement les fichiers repérés), piecesDossiers/Lister/Ajouter/Supprimer ; contacts.json ajouté aux fichiers communs ; liens whatsapp: autorisés. Série commune : Mac seulement chaque semaine et à la demande (non bloquant). Banc : 95 cas (groupe N). Version Qt équivalente : `partage_qt.py` (PhytoQuant, PhotoMaster, TrailMaster) ; version légère `partage-didail.js` (Ciné Western, Toons & Bulles).
- **3.2.0** (2026-12-11) — **Mention de propriété** (demandée et validée par Didier le 11/12) : `S.mention` (interface.js) place « © DIDIER BELTRAN — Toute reproduction et modification du logiciel est interdite. » dans la barre du bas (S.conf.mentionDans, sinon .sc-barre, sinon la barre d'état du logiciel, sinon une ligne fine en bas de la fenêtre) ; version courte si la barre est étroite, ligne au-dessus de la barre si elle est pleine ; replacée automatiquement si l'affichage est redessiné ; aussi dans « À propos ». Logiciels Python : constante `MENTION` dans socle.py + étiquette permanente de la barre d'état. Licence de tous les dépôts : tous droits réservés (`LICENSE`, `"license": "UNLICENSED"`). Banc : 84 cas (M1).
- **3.1.0** (2026-12-09) — **Série de tests commune** (liste validée par Didier le 09/12, « Valide tout ») : dossier `tests/commun/`, copié dans chaque logiciel (`tests/`) :
  `serie-commune.js` (navigateur sans écran : visite automatique de toutes les rubriques, saisies pièges dans chaque champ avec mesure du temps de réponse, sauvegardes aller-retour + anciennes sauvegardes `tests/sauvegardes/*.json`, exports CSV/PDF/JSON, hors ligne, 10 000 éléments, liens entre logiciels, banc interne du logiciel lancé dans la page),
  `serie_commune.py` (même chose pour les logiciels Python/PySide6, erreurs JavaScript des cartes intégrées comprises), `securite.js` (clés, mots de passe, Electron, failles connues npm/pip, .gitignore),
  `banc-noeud.js` (banc interne sans fenêtre), `test-du-test.js` (erreurs introduites exprès dans les calculs : le banc doit les voir ; seuil à cliquet, objectif 70 %), `serie.js` (tout dans l'ordre),
  workflows `serie-commune.yml` (Windows, Mac, Linux + test du test), `codeql.yml`, `dependabot.yml` ; page **SANTE.md** mise à jour chaque jour par `sante/sante.js`.
  Réglages par logiciel dans `tests/serie.json`. Premiers résultats : 10 défauts réels corrigés (voir les notes de version des logiciels).
- **3.0.0** (2026-12-05) — « Le Carrefour » (liste validée par Didier le 05/12) : module `carrefour.js` — réglages communs (Documents/Didail/reglages-communs.json : confort, langue, IA, code, profils, en-tête société, niveau, favoris), registre des logiciels (logiciels.json) et lancement d'un autre logiciel, demandes entre logiciels (a-ouvrir.json : ouvrir un chantier, se ranger), Carrefour Ctrl+Maj+K (tuiles, mise à jour disponible, Reprendre, Chercher partout, Nouveautés, Santé), activité et fiche chantier commune (activite.json), presse-papiers chantier (presse-papiers.json), envois entre logiciels (Documents/Didail/Boite/<logiciel>/), Quoi de neuf (conf.nouveautes), Prochainement + votes + Mon idée (idees.json), astuce du jour ; fenêtre : rangement Ctrl+Alt+flèches (IPC socle:ranger), panneaux redimensionnables, dispositions, mode chantier (Ctrl+Alt+M), Ctrl+Maj+1…9 favoris (touche physique, sans conflit AltGr), bouton « ? Pourquoi » (data-pourquoi), niveaux Simple / Détail / Expert (classes sc-niveau-*, éléments .niv-detail / .niv-expert). socle-main : lireCommun/ecrireCommun, deposer/relever/jeter, infoAppli, lancer, ranger, bornes, placer, derniereVersion, espaceDisque, toutCopier. Banc : 83 cas (groupe L). Test croisé Electron Gabion → Roseau (envoi reçu, réglages communs, registre, rangement) réussi.
  Limites : les logiciels en page web (Plan Chantier, Gabarit, Pointage) n'ont pas accès au dossier Documents/Didail : réglages, registre et envois restent locaux (envoi = copie à coller dans Roseau). Détacher un panneau dans une 2ᵉ fenêtre écarté (deux fenêtres écriraient les mêmes données).
- **2.0.1** (2026-12-04) : le socle ne touche plus au thème ni à la taille du texte du logiciel tant qu’on ne les a pas changés dans les Réglages communs ; styles des éléments « details » et « kbd » limités aux fenêtres du socle.

- **2.0.0** (2026-12-03) : les 13 modules ci-dessus, banc d’essai de 68 cas, page de démonstration `demo/index.html`, pilote Berge & Bois.
- **1.0.0** (2026-12-02) : module Contrôle qualité.
