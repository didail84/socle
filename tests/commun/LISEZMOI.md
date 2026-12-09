# Série de tests commune — mode d'emploi

Tous les logiciels de Didier passent la même série de tests, en plus de leur propre banc d'essai.
GitHub la lance **à chaque envoi, chaque lundi matin et à la demande**, sur **Windows, Mac et Linux**.

## Lire le résultat

- Sur GitHub, onglet **Actions** du logiciel → « Série commune » : coche verte = tout est juste.
- Pour tous les logiciels d'un coup : la page **SANTE.md** du dépôt `didail84/socle` (mise à jour chaque matin).
- Le détail (quel cas, quelle valeur) est dans le rapport `controle-serie-…` joint à chaque lancement.

## Ce qui est vérifié

| N° | Vérification | Fichier |
|---|---|---|
| 1 | Banc commun du socle et banc propre au logiciel | `banc-socle.js`, bancs du logiciel, `banc-noeud.js` |
| 2 | Visite automatique : chaque rubrique s'ouvre sans erreur | `serie-commune.js` / `serie_commune.py` |
| 3 | Sauvegardes : export → réimport sans perte, anciennes sauvegardes relues | idem (`tests/sauvegardes/*.json`) |
| 4 | Saisies pièges dans chaque champ (vide, négatif, texte, virgule, énorme, accents) : pas de plantage, pas de « NaN », pas plus de 3 s d'attente | idem |
| 5 | Exports CSV pour Excel français, PDF, JSON | idem |
| 6 | Hors ligne : tout marche sans Internet (cartes intégrées comprises) | idem |
| 7 | Grosse charge : démarrage, recherche sur 10 000 éléments, 1 Mo de données | idem |
| 8 | Sécurité : aucune clé ni mot de passe dans le code, réglages Electron, failles connues des composants | `securite.js` + CodeQL + Dependabot |
| 9 | Liens entre logiciels : nom, version, dépôt, Carrefour | `serie-commune.js` |
| 10 | Test du test : des erreurs sont introduites exprès dans les calculs, le banc doit les voir | `test-du-test.js` |
| 11 | Windows, Mac et Linux | `.github/workflows/serie-commune.yml` |
| 12 | Page Santé de tous les logiciels | `sante/sante.js` (dépôt socle) |

## Sur l'ordinateur

```
npm run test:serie        # toute la série (sans le test du test)
npm run test:complet      # avec le test du test (plus long)
npm run test:commun       # seulement la visite, les pièges, les sauvegardes…
npm run test:securite
npm run test:du-test
```
(Logiciels Python : `node tests/serie.js` — Node doit être installé.)

## Réglages d'un logiciel : `tests/serie.json`

- `page` : page à ouvrir (par défaut `app/index.html`) ; `avant` : adaptateur de la page Claude à charger avant.
- `fenetre` (Python) : `"paquet.module:Classe"` de la fenêtre principale ; `boutons` : visiter les fenêtres ouvertes par les boutons.
- `bancs` : bancs propres au logiciel, lancés dans l'ordre.
- `bancNoeud` : fichiers à charger pour lancer le banc interne sans fenêtre ; `bancNoeudFenetre` : cas réservés à la fenêtre.
- `mutation` : fichiers de calcul, `fonctions` ou `zone` visées, `commande` du banc, `mutants`, `seuil` (cliquet : ne baisse jamais), `objectif`.
- `exclure` : textes de boutons à ne pas cliquer.

## Figer une sauvegarde de référence

`node tests/serie-commune.js --figer-sauvegarde` enregistre la sauvegarde de la version actuelle dans `tests/sauvegardes/` :
toutes les versions suivantes devront l'ouvrir sans perte.

## Quand un cas est faux

1. Ouvrir le rapport sur GitHub (ou relancer `npm run test:serie`) : le cas faux dit quelle rubrique, quel champ, quelle valeur.
2. Coller le rapport dans Claude. Une fois corrigé, le cas reste dans la série et l'erreur ne peut plus revenir.

> Un logiciel au vert = tous les cas connus sont justes. Ce n'est pas une garantie à 100 % : les calculs
> d'ouvrages (soutènement, barrage, structures) restent à faire valider par un ingénieur.
