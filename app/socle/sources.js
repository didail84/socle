/*
 * Socle 3.4 — Sources : un catalogue de sources de données partagé par tous les logiciels.
 * ------------------------------------------------------------------
 * Liste validée par Didier le 17/12/2026 (« je valide tout »).
 *
 *  Quatre niveaux, essayés dans l'ordre :
 *    1. API ouvertes et gratuites sans clé (branchées directement) ;
 *    2. API gratuites avec clé (clé réglée une seule fois, partagée par tous les logiciels) ;
 *    3. fichiers open data embarqués (hors ligne), mis à jour par Relais (Documents/Didail/Donnees) ;
 *    4. l'IA, en dernier recours seulement, toujours étiquetée « 🤖 IA — à vérifier ».
 *
 *  Chaque donnée porte son étiquette : ✅ vérifié · 📚 source · 🤖 IA · ⚠️ à confirmer / à rafraîchir,
 *  avec la date et la licence. Les attributions obligatoires sont produites automatiquement.
 *  Un logiciel marqué payant (Socle.init({payant:true})) refuse les sources interdites en usage commercial.
 *
 *  Dans un logiciel :
 *    Socle.sources.utiliser(['hubeau', 'georisques', 'ign-altimetrie']);
 *    const r = await Socle.sources.recuperer('hubeau', '/v1/niveaux_nappes/stations', {code_departement: '84', size: 20});
 *    r.donnees … r.etiquette … Socle.sources.badge(r)
 */
(function (racine) {
  'use strict';
  var S = racine.Socle;
  var e = function (s) { return S.u.esc(s); };
  var SO = {};

  SO.NIVEAUX = {1: 'API ouverte sans clé', 2: 'API gratuite avec clé', 3: 'Fichier open data (hors ligne)', 4: 'IA (dernier recours)'};
  SO.TYPES = {verifie: '✅ vérifié', source: '📚 source', ia: '🤖 IA — à vérifier', confirmer: '⚠️ à confirmer'};

  /* commercial : true = permis · false = interdit · null = dépend de chaque donnée (à filtrer)
     partage : la base modifiée qu'on redistribue doit garder la même licence */
  SO.LICENCES = {
    'LO-2.0': {nom: 'Licence Ouverte 2.0 (Etalab)', attribution: true, commercial: true, partage: false, lien: 'https://www.etalab.gouv.fr/licence-ouverte-open-licence/'},
    'ODbL': {nom: 'ODbL 1.0', attribution: true, commercial: true, partage: true, lien: 'https://opendatacommons.org/licenses/odbl/'},
    'CC0': {nom: 'CC0 (domaine public)', attribution: false, commercial: true, partage: false, lien: 'https://creativecommons.org/publicdomain/zero/1.0/deed.fr'},
    'CC-BY-4.0': {nom: 'CC BY 4.0', attribution: true, commercial: true, partage: false, lien: 'https://creativecommons.org/licenses/by/4.0/deed.fr'},
    'CC-BY-SA-4.0': {nom: 'CC BY-SA 4.0', attribution: true, commercial: true, partage: true, lien: 'https://creativecommons.org/licenses/by-sa/4.0/deed.fr'},
    'CC-BY-NC': {nom: 'CC BY-NC (pas d’usage commercial)', attribution: true, commercial: false, partage: false, lien: 'https://creativecommons.org/licenses/by-nc/4.0/deed.fr'},
    'domaine-public': {nom: 'Domaine public', attribution: false, commercial: true, partage: false, lien: ''},
    'variable': {nom: 'Variable selon chaque donnée', attribution: true, commercial: null, partage: false, lien: ''},
    'conditions': {nom: 'Conditions d’utilisation du service', attribution: true, commercial: false, partage: false, lien: ''},
    'ia': {nom: 'Réponse d’IA (pas une source)', attribution: false, commercial: true, partage: false, lien: ''}
  };

  /* ================= Le catalogue =================
     cle : null (aucune) ou {place:'entete'|'param'|'bearer', nom, obtenir, defaut?, facultative?}
     frais : nombre de jours pendant lesquels une réponse reste fraîche (cache)
     statut : 'ok' (vérifiée le jour indiqué) ou 'confirmer' (adresse ou conditions à revérifier au branchement) */
  var VERIF = '2026-12-17';
  SO.CATALOGUE = [
    /* ---- Chantier : eau, sol, terrain, risques, météo, itinéraires ---- */
    {id: 'hubeau', nom: 'Hub’Eau', producteur: 'OFB / BRGM / Sandre', niveau: 1, suites: ['chantier', 'savoirs'], themes: ['eau', 'qualité', 'nappes', 'rivières', 'hydrométrie', 'eau potable', 'piézométrie'],
      base: 'https://hubeau.eaufrance.fr/api', doc: 'https://hubeau.eaufrance.fr/page/apis', licence: 'LO-2.0', cle: null, frais: 1, limiteJour: 2000,
      attribution: 'Données Hub’Eau (OFB, BRGM, Sandre) — Licence Ouverte 2.0', pour: 'Qualité des eaux, nappes, débits : AquaSol, PhytoQuant, La Force du Ruisseau'},
    {id: 'georisques', nom: 'Géorisques', producteur: 'Ministère de la Transition écologique / BRGM', niveau: 1, suites: ['chantier', 'savoirs'], themes: ['risques', 'inondation', 'argiles', 'séismes', 'cavités', 'radon', 'catnat'],
      base: 'https://www.georisques.gouv.fr/api/v1', doc: 'https://www.georisques.gouv.fr/doc-api', licence: 'LO-2.0', cle: null, frais: 30, limiteJour: 1000,
      attribution: 'Données Géorisques (MTE, BRGM) — Licence Ouverte 2.0', pour: 'Risques à la parcelle ou à la commune : Vigie des Risques, étude de site, Plan Chantier'},
    {id: 'ign-altimetrie', nom: 'IGN — Altimétrie (RGE ALTI)', producteur: 'IGN Géoplateforme', niveau: 1, suites: ['chantier', 'trail'], themes: ['altitude', 'relief', 'profil', 'terrain'],
      base: 'https://data.geopf.fr/altimetrie/1.0/calcul/alti/rest', doc: 'https://geoservices.ign.fr/documentation/services/services-geoplateforme/altimetrie', licence: 'LO-2.0', cle: null, frais: 365, limiteJour: 3000,
      attribution: 'Altimétrie © IGN — Licence Ouverte 2.0', pour: 'Altitudes et profils : Relief3D, Bassin Métré Pro, TrailMaster'},
    {id: 'ign-geocodage', nom: 'IGN — Géocodage (adresses BAN)', producteur: 'IGN Géoplateforme', niveau: 1, suites: ['chantier', 'trail', 'famille', 'savoirs'], themes: ['adresse', 'coordonnées', 'géocodage'],
      base: 'https://data.geopf.fr/geocodage', doc: 'https://geoservices.ign.fr/documentation/services/services-geoplateforme/geocodage', licence: 'LO-2.0', cle: null, frais: 90, limiteJour: 3000,
      attribution: 'Adresses : Base Adresse Nationale, IGN — Licence Ouverte 2.0', pour: 'Retrouver l’adresse ou les coordonnées d’un chantier'},
    {id: 'apicarto', nom: 'API Carto (cadastre, urbanisme)', producteur: 'IGN', niveau: 1, suites: ['chantier'], themes: ['cadastre', 'parcelle', 'urbanisme', 'PLU'],
      base: 'https://apicarto.ign.fr/api', doc: 'https://apicarto.ign.fr/api/doc/', licence: 'LO-2.0', cle: null, frais: 90, limiteJour: 1000,
      attribution: 'Cadastre (DGFiP) et Géoportail de l’urbanisme via API Carto IGN — Licence Ouverte 2.0', pour: 'Parcelles et zonage PLU : étude de site, Roseau Gestion'},
    {id: 'geo-api', nom: 'API Géo (communes)', producteur: 'Etalab', niveau: 1, suites: ['chantier', 'famille', 'savoirs', 'trail'], themes: ['communes', 'départements', 'code INSEE', 'population'],
      base: 'https://geo.api.gouv.fr', doc: 'https://geo.api.gouv.fr/decoupage-administratif', licence: 'LO-2.0', cle: null, frais: 180, limiteJour: 3000,
      attribution: 'Découpage administratif : API Géo (Etalab, INSEE, IGN) — Licence Ouverte 2.0', pour: 'Commune, code INSEE, département'},
    {id: 'brgm-geologie', nom: 'BRGM — Géologie (InfoTerre)', producteur: 'BRGM', niveau: 1, suites: ['chantier', 'savoirs'], themes: ['géologie', 'sol', 'forages', 'carte géologique'],
      base: 'https://geoservices.brgm.fr', doc: 'https://infoterre.brgm.fr/page/geoservices-ogc', licence: 'LO-2.0', cle: null, frais: 365, limiteJour: 1000, statut: 'confirmer',
      attribution: 'Géologie © BRGM — Licence Ouverte 2.0', pour: 'Nature du sol avant travaux (cartes WMS, forages)'},
    {id: 'vigicrues', nom: 'Vigicrues', producteur: 'SCHAPI', niveau: 1, suites: ['chantier', 'savoirs'], themes: ['crues', 'vigilance', 'inondation'],
      base: 'https://www.vigicrues.gouv.fr/services', doc: 'https://www.vigicrues.gouv.fr/', licence: 'LO-2.0', cle: null, frais: 0.02, limiteJour: 500, statut: 'confirmer',
      attribution: 'Vigilance crues : Vigicrues (SCHAPI) — Licence Ouverte 2.0', pour: 'Alerte crue avant intervention en berge'},
    {id: 'open-meteo', nom: 'Open-Meteo', producteur: 'Open-Meteo', niveau: 1, suites: ['chantier', 'trail', 'famille', 'savoirs'], themes: ['météo', 'pluie', 'prévisions', 'vent', 'température'],
      base: 'https://api.open-meteo.com/v1', hotesEnPlus: ['archive-api.open-meteo.com'], doc: 'https://open-meteo.com/en/docs', licence: 'CC-BY-4.0', commercial: false, cle: null, frais: 0.04, limiteJour: 5000,
      attribution: 'Météo : Open-Meteo.com — CC BY 4.0 (API gratuite réservée à l’usage non commercial)', pour: 'Pluie et météo du chantier ou de la sortie trail'},
    {id: 'meteo-france', nom: 'Météo-France (portail API)', producteur: 'Météo-France', niveau: 2, suites: ['chantier', 'trail'], themes: ['météo', 'vigilance', 'observations', 'prévisions'],
      base: 'https://public-api.meteofrance.fr/public', doc: 'https://portail-api.meteofrance.fr/', licence: 'LO-2.0',
      cle: {place: 'entete', nom: 'apikey', obtenir: 'https://portail-api.meteofrance.fr/'}, frais: 0.04, limiteJour: 1000,
      attribution: 'Données Météo-France — Licence Ouverte 2.0', pour: 'Vigilance et observations officielles (usage commercial permis)'},
    {id: 'osm-overpass', nom: 'OpenStreetMap (Overpass)', producteur: 'Contributeurs OpenStreetMap', niveau: 1, suites: ['chantier', 'trail', 'famille', 'savoirs'], themes: ['routes', 'hauteur', 'tonnage', 'sentiers', 'lieux', 'zoos', 'musées'],
      base: 'https://overpass-api.de/api', doc: 'https://wiki.openstreetmap.org/wiki/FR:Overpass_API', licence: 'ODbL', cle: null, frais: 30, limiteJour: 500,
      attribution: '© les contributeurs d’OpenStreetMap — ODbL', pour: 'Restrictions poids lourds (Gabarit), sentiers, lieux à visiter'},
    {id: 'data-gouv', nom: 'data.gouv.fr', producteur: 'Etalab', niveau: 1, suites: ['chantier', 'famille', 'savoirs', 'trail'], themes: ['open data', 'jeux de données', 'recherche'],
      base: 'https://www.data.gouv.fr/api/1', doc: 'https://doc.data.gouv.fr/api/reference/', licence: 'variable', cle: null, frais: 7, limiteJour: 1000,
      attribution: 'Jeux de données data.gouv.fr — licence propre à chaque jeu', pour: 'Réservoir général : chercher un jeu de données, puis le passer en fichier (niveau 3)'},

    /* ---- Savoirs : espèces, encyclopédie, espace ---- */
    {id: 'taxref', nom: 'TAXREF (INPN)', producteur: 'MNHN / OFB — INPN', niveau: 1, suites: ['savoirs', 'chantier'], themes: ['espèces', 'faune', 'flore', 'statut', 'protection', 'invasives'],
      base: 'https://taxref.mnhn.fr/api', doc: 'https://taxref.mnhn.fr/taxref-web/api/doc', licence: 'LO-2.0', cle: null, frais: 90, limiteJour: 2000,
      attribution: 'Référentiel TAXREF, MNHN-OFB (INPN) — Licence Ouverte 2.0', pour: 'Herbier de France, Arche de France, espèces invasives sur chantier'},
    {id: 'gbif', nom: 'GBIF', producteur: 'Global Biodiversity Information Facility', niveau: 1, suites: ['savoirs'], themes: ['espèces', 'monde', 'répartition', 'observations'],
      base: 'https://api.gbif.org/v1', doc: 'https://techdocs.gbif.org/en/openapi/', licence: 'variable', cle: null, frais: 30, limiteJour: 2000,
      attribution: 'GBIF.org — licence propre à chaque jeu (CC0, CC BY ou CC BY-NC)', filtreCommercial: {license: ['CC0_1_0', 'CC_BY_4_0']},
      pour: 'Herbier du Monde, Arche du Monde (filtrer les licences si le logiciel devient payant)'},
    {id: 'inaturalist', nom: 'iNaturalist', producteur: 'iNaturalist', niveau: 1, suites: ['savoirs'], themes: ['observations', 'photos', 'espèces'],
      base: 'https://api.inaturalist.org/v1', doc: 'https://api.inaturalist.org/v1/docs/', licence: 'variable', cle: null, frais: 30, limiteJour: 1000,
      attribution: 'iNaturalist — licence propre à chaque observation et photo (souvent CC BY-NC)', filtreCommercial: {photo_license: 'cc0,cc-by,cc-by-sa'},
      pour: 'Photos et observations d’espèces'},
    {id: 'tela-botanica', nom: 'Tela Botanica (eFlore)', producteur: 'Tela Botanica', niveau: 1, suites: ['savoirs'], themes: ['flore', 'plantes', 'botanique', 'noms vernaculaires'],
      base: 'https://api.tela-botanica.org', doc: 'https://www.tela-botanica.org/wikini/eflore/wakka.php?wiki=EfloreApi01', licence: 'CC-BY-SA-4.0', cle: null, frais: 90, limiteJour: 1000, statut: 'confirmer',
      attribution: 'Tela Botanica — CC BY-SA', pour: 'Fiches botaniques en français : Herbier de France'},
    {id: 'wikidata', nom: 'Wikidata', producteur: 'Wikimédia', niveau: 1, suites: ['savoirs', 'famille', 'trail'], themes: ['faits', 'dates', 'personnes', 'lieux', 'œuvres', 'sport', 'histoire'],
      base: 'https://www.wikidata.org/w/api.php', hotesEnPlus: ['query.wikidata.org'], doc: 'https://www.wikidata.org/wiki/Wikidata:Data_access/fr', licence: 'CC0', cle: null, frais: 30, limiteJour: 2000,
      attribution: 'Wikidata — CC0', pour: 'Dates, athlètes, événements : Globe du Temps, Arène des Siècles, Cosmos'},
    {id: 'wikipedia-fr', nom: 'Wikipédia (français)', producteur: 'Wikimédia', niveau: 1, suites: ['savoirs', 'famille'], themes: ['résumé', 'encyclopédie', 'histoire'],
      base: 'https://fr.wikipedia.org/api/rest_v1', doc: 'https://fr.wikipedia.org/api/rest_v1/', licence: 'CC-BY-SA-4.0', cle: null, frais: 30, limiteJour: 2000,
      attribution: 'Texte : Wikipédia (fr) — CC BY-SA 4.0', pour: 'Résumés de fiches (citer l’article ; ne pas mélanger avec un texte « tous droits réservés »)'},
    {id: 'wikimedia-commons', nom: 'Wikimedia Commons', producteur: 'Wikimédia', niveau: 1, suites: ['savoirs', 'famille'], themes: ['images', 'photos', 'illustrations'],
      base: 'https://commons.wikimedia.org/w/api.php', hotesEnPlus: ['upload.wikimedia.org'], doc: 'https://commons.wikimedia.org/wiki/Commons:API/fr', licence: 'variable', cle: null, frais: 90, limiteJour: 2000,
      attribution: 'Images : Wikimedia Commons — auteur et licence affichés sous chaque image', pour: 'Images libres des fiches'},
    {id: 'nasa', nom: 'NASA Open APIs', producteur: 'NASA', niveau: 2, suites: ['savoirs'], themes: ['espace', 'image du jour', 'astéroïdes', 'Mars'],
      base: 'https://api.nasa.gov', hotesEnPlus: ['apod.nasa.gov', 'images-api.nasa.gov'], doc: 'https://api.nasa.gov/', licence: 'domaine-public',
      cle: {place: 'param', nom: 'api_key', obtenir: 'https://api.nasa.gov/', defaut: 'DEMO_KEY', facultative: true}, frais: 1, limiteJour: 900,
      attribution: 'Données et images NASA (vérifier les rares images marquées © d’un tiers)', pour: 'Le Cosmos de Poche'},
    {id: 'systeme-solaire', nom: 'Le Système Solaire (API)', producteur: 'le-systeme-solaire.net', niveau: 2, suites: ['savoirs'], themes: ['planètes', 'lunes', 'astéroïdes', 'positions'],
      base: 'https://api.le-systeme-solaire.net/rest', doc: 'https://api.le-systeme-solaire.net/', licence: 'conditions', statut: 'confirmer',
      cle: {place: 'bearer', nom: 'Authorization', obtenir: 'https://api.le-systeme-solaire.net/generatekey.html'}, frais: 30, limiteJour: 500,
      attribution: 'Données : api.le-systeme-solaire.net', pour: 'Le Cosmos de Poche (clé gratuite demandée par courriel)'},

    /* ---- Famille et loisirs ---- */
    {id: 'open-food-facts', nom: 'Open Food Facts', producteur: 'Open Food Facts', niveau: 1, suites: ['famille', 'trail'], themes: ['aliments', 'nutrition', 'code-barres', 'ingrédients'],
      base: 'https://world.openfoodfacts.org/api/v2', doc: 'https://openfoodfacts.github.io/openfoodfacts-server/api/', licence: 'ODbL', cle: null, frais: 30, limiteJour: 1000,
      attribution: 'Données Open Food Facts — ODbL', pour: 'La Popote Facile, barres et boissons d’effort'},
    {id: 'themealdb', nom: 'TheMealDB', producteur: 'TheMealDB', niveau: 1, suites: ['famille'], themes: ['recettes', 'cuisine'],
      base: 'https://www.themealdb.com/api/json/v1/1', doc: 'https://www.themealdb.com/api.php', licence: 'conditions', cle: null, frais: 90, limiteJour: 500,
      attribution: 'Recettes : TheMealDB (clé de test, usage personnel)', pour: 'Idées de recettes (en anglais)'},
    {id: 'rebrickable', nom: 'Rebrickable', producteur: 'Rebrickable', niveau: 2, suites: ['famille'], themes: ['Lego', 'sets', 'pièces'],
      base: 'https://rebrickable.com/api/v3', doc: 'https://rebrickable.com/api/v3/docs/', licence: 'conditions',
      cle: {place: 'entete', nom: 'Authorization', prefixe: 'key ', obtenir: 'https://rebrickable.com/api/'}, frais: 30, limiteJour: 1000,
      attribution: 'Données Lego : Rebrickable', pour: 'Collections des garçons (Lego)'},
    {id: 'brickset', nom: 'Brickset', producteur: 'Brickset', niveau: 2, suites: ['famille'], themes: ['Lego', 'sets', 'valeur'],
      base: 'https://brickset.com/api/v3.asmx', doc: 'https://brickset.com/article/52664/api-version-3-documentation', licence: 'conditions',
      cle: {place: 'param', nom: 'apiKey', obtenir: 'https://brickset.com/tools/webservices/requestkey'}, frais: 30, limiteJour: 500,
      attribution: 'Données Lego : Brickset', pour: 'Collections des garçons (Lego)'},
    {id: 'tcgdex', nom: 'TCGdex', producteur: 'TCGdex', niveau: 1, suites: ['famille'], themes: ['Pokémon', 'cartes', 'séries'],
      base: 'https://api.tcgdex.net/v2', hotesEnPlus: ['assets.tcgdex.net'], doc: 'https://tcgdex.dev/', licence: 'conditions', cle: null, frais: 30, limiteJour: 2000,
      attribution: 'Cartes : TCGdex — images © The Pokémon Company (usage personnel)', pour: 'Collection Pokémon (en français)'},
    {id: 'tmdb', nom: 'TMDB', producteur: 'The Movie Database', niveau: 2, suites: ['famille'], themes: ['films', 'séries', 'dessins animés', 'affiches'],
      base: 'https://api.themoviedb.org/3', hotesEnPlus: ['image.tmdb.org'], doc: 'https://developer.themoviedb.org/docs', licence: 'conditions',
      cle: {place: 'param', nom: 'api_key', obtenir: 'https://www.themoviedb.org/settings/api'}, frais: 30, limiteJour: 2000,
      attribution: 'Ce logiciel utilise l’API TMDB mais n’est ni approuvé ni certifié par TMDB.', pour: 'Ciné Western, Toons & Bulles'},
    {id: 'open-library', nom: 'Open Library', producteur: 'Internet Archive', niveau: 1, suites: ['famille', 'savoirs'], themes: ['livres', 'auteurs', 'couvertures', 'ISBN'],
      base: 'https://openlibrary.org', hotesEnPlus: ['covers.openlibrary.org'], doc: 'https://openlibrary.org/developers/api', licence: 'CC0', cle: null, frais: 90, limiteJour: 1000,
      attribution: 'Livres : Open Library (couvertures : droits de chaque éditeur)', pour: 'Toons & Bulles (livres jeunesse), Monsieur Madame'},
    {id: 'thesportsdb', nom: 'TheSportsDB', producteur: 'TheSportsDB', niveau: 1, suites: ['savoirs', 'trail'], themes: ['sport', 'équipes', 'athlètes', 'résultats'],
      base: 'https://www.thesportsdb.com/api/v1/json', doc: 'https://www.thesportsdb.com/free_sports_api', licence: 'conditions', cle: null, frais: 7, limiteJour: 500,
      attribution: 'Données sport : TheSportsDB (clé gratuite « 3 », usage personnel)', pour: 'L’Arène des Siècles'},

    /* ---- Niveau 4 : l'IA ---- */
    {id: 'ia', nom: 'Assistant IA (Gemini / Claude)', producteur: 'IA', niveau: 4, suites: ['chantier', 'trail', 'famille', 'savoirs'], themes: ['compléter', 'résumer'],
      base: '', doc: '', licence: 'ia', cle: null, frais: 30, limiteJour: 0,
      attribution: 'Texte proposé par une IA — à vérifier', pour: 'Seulement quand aucune source ne répond ; jamais pour une norme, un prix ou une valeur de calcul'}
  ];
  /* adresse de test (bouton « Tester » des Réglages) */
  var TESTS = {"hubeau": "/v1/niveaux_nappes/stations?size=1", "georisques": "/gaspar/risques?code_insee=84003", "ign-altimetrie": "/elevation.json?lon=5.398&lat=43.876&resource=ign_rge_alti_wld&zonly=true", "ign-geocodage": "/search?q=Apt&limit=1", "apicarto": "/gpu/municipality?insee=84003", "geo-api": "/communes?code=84003", "brgm-geologie": "/geologie?SERVICE=WMS&REQUEST=GetCapabilities", "vigicrues": "", "open-meteo": "/forecast?latitude=43.88&longitude=5.4&current=temperature_2m", "meteo-france": "", "osm-overpass": "/status", "data-gouv": "/datasets/?q=eau&page_size=1", "taxref": "/taxa/search?frenchVernacularNames=loup&page=1&size=1", "gbif": "/species/match?name=Canis%20lupus", "inaturalist": "/taxa?q=loup&per_page=1", "tela-botanica": "", "wikidata": "?action=wbgetentities&ids=Q90&format=json&props=labels&languages=fr", "wikipedia-fr": "/page/summary/Apt", "wikimedia-commons": "?action=query&meta=siteinfo&format=json", "nasa": "/planetary/apod", "systeme-solaire": "/bodies/terre", "open-food-facts": "/product/3017620422003.json", "themealdb": "/random.php", "rebrickable": "/lego/colors/?page_size=1", "brickset": "/checkKey", "tcgdex": "/fr/sets", "tmdb": "/configuration", "open-library": "/search.json?q=monsieur+madame&limit=1", "thesportsdb": "/3/all_leagues.php"};
  SO.CATALOGUE.forEach(function (s) { s.verifieLe = VERIF; s.statut = s.statut || 'ok'; s.test = TESTS[s.id] || ''; });
  var PAR_ID = {}; SO.CATALOGUE.forEach(function (s) { PAR_ID[s.id] = s; });

  SO.fiche = function (id) { var s = PAR_ID[id]; if (!s) throw new Error('Source inconnue : ' + id); return s; };
  SO.hote = function (url) { var m = /^https:\/\/([^/:?#]+)/i.exec(String(url || '')); return m ? m[1].toLowerCase() : null; };
  /* tous les sites que le socle a le droit de joindre (repris à l'identique dans electron/socle-main.js) */
  SO.hotes = function () {
    var t = [];
    SO.CATALOGUE.forEach(function (s) { var h = SO.hote(s.base); if (h) t.push(h); (s.hotesEnPlus || []).forEach(function (x) { t.push(x); }); });
    return t.filter(function (h, i) { return t.indexOf(h) === i; }).sort();
  };
  SO.licence = function (id) {
    var s = SO.fiche(id), l = Object.assign({code: s.licence}, SO.LICENCES[s.licence]);
    if (typeof s.commercial === 'boolean' && s.commercial !== l.commercial) { l.commercial = s.commercial; if (!s.commercial) l.nom += ' — service gratuit non commercial'; } // ex. : Open-Meteo
    return l;
  };

  /* Catalogue filtré : {suite, theme, niveau, texte} — trié par niveau puis nom */
  SO.catalogue = function (f) {
    f = f || {};
    var t = f.texte ? S.u.norm(f.texte) : '';
    return SO.CATALOGUE.filter(function (s) {
      if (f.suite && s.suites.indexOf(f.suite) < 0) return false;
      if (f.niveau && s.niveau !== f.niveau) return false;
      if (f.theme && !s.themes.some(function (x) { return S.u.norm(x) === S.u.norm(f.theme); })) return false;
      if (t && S.u.norm([s.nom, s.producteur, s.pour, s.themes.join(' ')].join(' ')).indexOf(t) < 0) return false;
      return true;
    }).sort(function (a, b) { return a.niveau - b.niveau || a.nom.localeCompare(b.nom, 'fr'); });
  };

  /* ================= Sources utilisées par le logiciel ================= */
  SO.utiliser = function (ids) {
    var probs = [];
    (ids || []).forEach(function (id) {
      SO.fiche(id);
      if (S.conf.payant && SO.licence(id).commercial === false) probs.push(SO.fiche(id).nom);
    });
    if (probs.length) throw new Error('Logiciel payant : source(s) interdite(s) en usage commercial refusée(s) — ' + probs.join(', '));
    S.conf.sources = (ids || []).slice();
    return SO.verifierLicences();
  };
  SO.utilisees = function () { return (S.conf.sources || []).map(SO.fiche); };

  /* {ok, problemes:[{id, nom, raison}], avertissements:[…], partage:[…]} */
  SO.verifierLicences = function (ids) {
    var r = {ok: true, problemes: [], avertissements: [], partage: []};
    (ids || S.conf.sources || []).forEach(function (id) {
      var s = SO.fiche(id), l = SO.licence(id);
      if (l.commercial === false) {
        if (S.conf.payant) { r.ok = false; r.problemes.push({id: id, nom: s.nom, raison: 'interdit en usage commercial (' + l.nom + ')'}); }
        else r.avertissements.push({id: id, nom: s.nom, raison: 'à remplacer si le logiciel devient payant (' + l.nom + ')'});
      } else if (l.commercial === null) {
        r.avertissements.push({id: id, nom: s.nom, raison: s.filtreCommercial ? 'licence variable : en payant, le socle ne garde que les données libres' : 'licence variable : vérifier chaque donnée'});
      }
      if (l.partage) r.partage.push({id: id, nom: s.nom, raison: 'citer la source ; une base modifiée redistribuée garde la licence ' + l.nom});
      if (s.statut === 'confirmer') r.avertissements.push({id: id, nom: s.nom, raison: 'adresse ou conditions à confirmer au branchement'});
    });
    return r;
  };

  /* Attributions obligatoires (pied de page, « À propos », PDF) */
  SO.attribution = function (id) { return SO.fiche(id).attribution; };
  SO.attributions = function (ids) {
    return (ids || S.conf.sources || []).filter(function (id) { return id !== 'ia' && SO.licence(id).attribution; }).map(SO.attribution);
  };
  SO.piedDePage = function () { var a = SO.attributions(); return a.length ? 'Sources : ' + a.join(' · ') : ''; };

  /* ================= Clés (une seule fois pour tous les logiciels) ================= */
  SO.cles = function () { return S.stock.lire('sources-cles', {}); };
  SO.cle = function (id) { var s = SO.fiche(id); var c = SO.cles()[id]; return c || (s.cle && s.cle.defaut) || ''; };
  SO.reglerCle = function (id, val) { SO.fiche(id); var c = SO.cles(); if (val) c[id] = String(val).trim(); else delete c[id]; S.stock.ecrire('sources-cles', c); };
  SO.manqueCle = function (id) { var s = SO.fiche(id); return !!(s.cle && !s.cle.facultative && !SO.cle(id)); };

  /* ================= Adresse d'une demande ================= */
  SO.url = function (id, chemin, params, opts) {
    var s = SO.fiche(id);
    if (!s.base) throw new Error(s.nom + ' : pas d’adresse (niveau ' + s.niveau + ')');
    chemin = String(chemin || '');
    var url;
    if (/^https:\/\//i.test(chemin)) url = chemin; // adresse complète (images, hôte en plus)
    else {
      if (/(^|\/)\.\.(\/|$)/.test(chemin)) throw new Error('Chemin refusé');
      url = s.base.replace(/\/$/, '') + (chemin && chemin.charAt(0) !== '/' && chemin.charAt(0) !== '?' ? '/' : '') + chemin;
    }
    var h = SO.hote(url), permis = [SO.hote(s.base)].concat(s.hotesEnPlus || []);
    if (permis.indexOf(h) < 0) throw new Error('Site non autorisé pour ' + s.nom + ' : ' + h);
    var p = Object.assign({}, params || {});
    if (S.conf.payant && s.filtreCommercial && !(opts && opts.sansFiltre)) Object.keys(s.filtreCommercial).forEach(function (k) { p[k] = s.filtreCommercial[k]; });
    if (s.cle && s.cle.place === 'param' && SO.cle(id)) p[s.cle.nom] = SO.cle(id);
    var q = [];
    Object.keys(p).sort().forEach(function (k) {
      var v = p[k];
      if (v == null || v === '') return;
      (Array.isArray(v) ? v : [v]).forEach(function (x) { q.push(encodeURIComponent(k) + '=' + encodeURIComponent(x)); });
    });
    return q.length ? url + (url.indexOf('?') < 0 ? '?' : '&') + q.join('&') : url;
  };
  SO.entetes = function (id) {
    var s = SO.fiche(id), h = {Accept: 'application/json'};
    if (s.cle && SO.cle(id)) {
      if (s.cle.place === 'entete') h[s.cle.nom] = (s.cle.prefixe || '') + SO.cle(id);
      if (s.cle.place === 'bearer') h.Authorization = 'Bearer ' + SO.cle(id);
    }
    return h;
  };
  /* adresse sans la clé, pour les journaux et les rapports */
  SO.masquer = function (url) { return String(url).replace(/([?&](?:api_key|apiKey|key|token)=)[^&]+/gi, '$1•••'); };

  /* ================= Cache, quotas, état ================= */
  var MAX_ENTREES = 150, MAX_OCTETS = 1500000, MAX_ENTREE = 250000;
  function hash(s) { var h = 5381; for (var i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0; return (h >>> 0).toString(36); }
  SO.cache = {
    index: function () { return S.stock.lire('sources-cache', []); },
    lire: function (cle) { return S.stock.lire('src:' + cle, null); },
    ecrire: function (cle, id, val) {
      var txt = JSON.stringify(val), taille = txt.length * 2;
      if (taille > MAX_ENTREE) return false;
      var idx = SO.cache.index().filter(function (x) { return x.k !== cle; });
      idx.push({k: cle, id: id, date: val.date, taille: taille});
      idx.sort(function (a, b) { return a.date < b.date ? -1 : 1; });
      var total = idx.reduce(function (n, x) { return n + x.taille; }, 0);
      while (idx.length > MAX_ENTREES || total > MAX_OCTETS) { var v = idx.shift(); total -= v.taille; S.stock.effacer('src:' + v.k); }
      S.stock.ecrire('src:' + cle, val);
      S.stock.ecrire('sources-cache', idx);
      return true;
    },
    vider: function (id) {
      var idx = SO.cache.index(), garde = [];
      idx.forEach(function (x) { if (!id || x.id === id) S.stock.effacer('src:' + x.k); else garde.push(x); });
      S.stock.ecrire('sources-cache', garde);
      return idx.length - garde.length;
    },
    taille: function () { return SO.cache.index().reduce(function (n, x) { return n + x.taille; }, 0); }
  };
  function etat() { return S.stock.lire('sources-etat', {}); }
  function noter(id, ok, msg) {
    var t = etat(), x = t[id] || {appels: 0, erreurs: 0};
    x.appels++; if (!ok) { x.erreurs++; x.derniereErreur = msg; x.erreurLe = S.u.maintenant(); } else x.dernierOk = S.u.maintenant();
    t[id] = x; S.stock.ecrire('sources-etat', t);
  }
  SO.etat = function (id) { return id ? etat()[id] || {appels: 0, erreurs: 0} : etat(); };
  function quota(id) {
    var c = S.stock.lire('sources-quota', {jour: '', n: {}});
    if (c.jour !== S.u.jour()) c = {jour: S.u.jour(), n: {}};
    return c;
  }
  SO.restant = function (id) { var s = SO.fiche(id); return s.limiteJour ? Math.max(0, s.limiteJour - (quota().n[id] || 0)) : Infinity; };
  function compter(id) { var c = quota(); c.n[id] = (c.n[id] || 0) + 1; S.stock.ecrire('sources-quota', c); }

  /* ================= Étiquettes ================= */
  /* fraîcheur : 'frais' | 'vieux' (au-delà de frais) | 'perime' (au-delà de 2 × frais, ou de la date limite) */
  SO.fraicheur = function (id, date, maintenant) {
    var s = SO.fiche(id), age = ((maintenant || Date.now()) - new Date(date).getTime()) / 864e5;
    if (!(age >= 0) && !(age < 0)) return 'perime';
    if (age <= s.frais) return 'frais';
    return age <= Math.max(2 * s.frais, s.frais + 1) ? 'vieux' : 'perime';
  };
  SO.etiquette = function (id, date, type) {
    var s = SO.fiche(id), l = SO.licence(id);
    var t = type || (s.niveau === 4 ? 'ia' : s.statut === 'confirmer' ? 'confirmer' : 'source');
    var f = date ? SO.fraicheur(id, date) : 'frais';
    if (t !== 'ia' && t !== 'verifie' && f === 'perime') t = 'confirmer';
    return {type: t, libelle: SO.TYPES[t], source: s.nom, id: id, date: date || null, licence: l.nom, fraicheur: f,
      texte: SO.TYPES[t] + ' · ' + s.nom + (date ? ' · ' + S.u.dateFr(date) : '') + ' · ' + l.nom + (f === 'perime' && t === 'confirmer' ? ' · à rafraîchir' : '')};
  };
  SO.badge = function (r) {
    var et = r && r.etiquette ? r.etiquette : r;
    if (!et) return '';
    return '<span class="sc-src sc-src-' + e(et.type) + '" title="' + e(et.texte + (et.id ? ' — ' + SO.attribution(et.id) : '')) + '">' + e(et.libelle) + ' · ' + e(et.source) + (et.date ? ' · ' + e(S.u.jour(et.date)) : '') + '</span>';
  };

  /* ================= Récupérer (niveaux 1 et 2) ================= */
  async function joindre(id, url) {
    var p = S.conf.pont;
    if (p && p.source) {
      var r = await p.source(url, {entetes: SO.entetes(id)});
      if (!r || r.statut < 200 || r.statut >= 300) { var x = new Error(SO.fiche(id).nom + ' a répondu ' + (r ? r.statut : '—')); x.statut = r && r.statut; throw x; }
      return r.texte;
    }
    if (typeof racine.fetch !== 'function') throw new Error('Pas d’accès à Internet ici');
    var rep = await racine.fetch(url, {headers: SO.entetes(id)});
    if (!rep.ok) { var y = new Error(SO.fiche(id).nom + ' a répondu ' + rep.status); y.statut = rep.status; throw y; }
    return rep.text();
  }
  SO._joindre = joindre; // remplaçable par le banc d'essai

  /* → {donnees, etiquette, date, depuisCache, perime?, url} */
  SO.recuperer = async function (id, chemin, params, opts) {
    opts = opts || {};
    var s = SO.fiche(id);
    if (s.niveau > 2) throw new Error(s.nom + ' n’est pas une API (niveau ' + s.niveau + ')');
    if (S.conf.sources && S.conf.sources.length && S.conf.sources.indexOf(id) < 0) throw new Error('Source non déclarée par ce logiciel : ' + s.nom + ' (ajouter « ' + id + ' » à Socle.sources.utiliser)');
    if (S.conf.payant && SO.licence(id).commercial === false) throw new Error(s.nom + ' : interdit dans un logiciel payant');
    if (SO.manqueCle(id)) { var ec = new Error('Clé ' + s.nom + ' manquante : à coller dans Réglages communs › Sources (une seule fois pour tous les logiciels). Obtenir une clé gratuite : ' + s.cle.obtenir); ec.cle = true; throw ec; }
    var url = SO.url(id, chemin, params, opts);
    var cle = hash(id + '|' + SO.masquer(url));
    var c = SO.cache.lire(cle);
    var frais = opts.fraicheurJours != null ? opts.fraicheurJours : s.frais;
    var reponse = function (v, depuisCache, perime) {
      return {donnees: v.donnees, date: v.date, depuisCache: depuisCache, perime: !!perime, url: SO.masquer(url), etiquette: SO.etiquette(id, v.date)};
    };
    if (c && !opts.forcer && (Date.now() - new Date(c.date).getTime()) / 864e5 < frais) return reponse(c, true);
    var enLigne = !S.horsligne || S.horsligne.enLigne();
    var raison = null;
    if (!enLigne) raison = 'hors ligne';
    else if (SO.restant(id) <= 0) raison = 'limite du jour atteinte pour ' + s.nom + ' (' + s.limiteJour + ' demandes)';
    if (!raison) {
      try {
        compter(id);
        var txt = await SO._joindre(id, url);
        var donnees = opts.texte ? txt : JSON.parse(txt);
        var v = {donnees: donnees, date: S.u.maintenant()};
        SO.cache.ecrire(cle, id, v);
        noter(id, true);
        return reponse(v, false);
      } catch (err) {
        noter(id, false, err.message);
        if (err.statut === 401 || err.statut === 403) err.message += ' (clé à vérifier dans Réglages communs › Sources)';
        if (!c) throw err;
        raison = err.message;
      }
    }
    if (c) { var r = reponse(c, true, true); r.raison = raison; return r; }
    throw new Error(s.nom + ' indisponible : ' + raison + (S.conf.pont ? '' : ' — dans la page Claude, les sites externes ne sont pas joignables : importez une sauvegarde de l’appli'));
  };

  /* ================= Fichiers open data (niveau 3) =================
     Le logiciel embarque ses paquets : Socle.sources.paquet('communes-84', {version:'2026.12', date, source:'geo-api', licence:'LO-2.0', donnees})
     Relais dépose les versions plus récentes dans Documents/Didail/Donnees/<nom>.json : elles passent devant. */
  var PAQUETS = {};
  SO.paquet = function (nom, p) {
    if (!/^[a-z0-9][a-z0-9-]{0,60}$/.test(nom)) throw new Error('Nom de paquet refusé : ' + nom);
    if (!p || !p.version || !p.date || !p.source) throw new Error('Paquet ' + nom + ' : version, date et source obligatoires');
    SO.fiche(p.source);
    PAQUETS[nom] = Object.assign({nom: nom, frais: 365}, p);
    return PAQUETS[nom];
  };
  SO.paquets = function () { return Object.keys(PAQUETS).map(function (n) { var p = PAQUETS[n]; return {nom: n, version: p.version, date: p.date, source: p.source, frais: p.frais}; }); };
  SO.comparerVersions = function (a, b) {
    var x = String(a).replace(/^v/i, '').split(/[.-]/), y = String(b).replace(/^v/i, '').split(/[.-]/);
    for (var i = 0; i < Math.max(x.length, y.length); i++) { var d = (parseInt(x[i], 10) || 0) - (parseInt(y[i], 10) || 0); if (d) return d > 0 ? 1 : -1; }
    return 0;
  };
  SO.donnees = async function (nom) {
    var emb = PAQUETS[nom], ext = null;
    var p = S.conf.pont;
    if (p && p.lireDonnees) { try { var t = await p.lireDonnees(nom); ext = t ? JSON.parse(t) : null; } catch (x) { ext = null; } }
    var choisi = emb;
    if (ext && ext.version && ext.donnees !== undefined && (!emb || SO.comparerVersions(ext.version, emb.version) > 0)) choisi = Object.assign({frais: emb ? emb.frais : 365}, ext, {depuisRelais: true});
    if (!choisi) throw new Error('Paquet de données introuvable : ' + nom);
    var age = (Date.now() - new Date(choisi.date).getTime()) / 864e5;
    var et = SO.etiquette(choisi.source, choisi.date, age > choisi.frais ? 'confirmer' : (choisi.verifie ? 'verifie' : 'source'));
    if (age > choisi.frais) et.texte += ' · paquet de plus de ' + choisi.frais + ' jours : à mettre à jour par Relais';
    return {donnees: choisi.donnees, version: choisi.version, date: choisi.date, depuisRelais: !!choisi.depuisRelais, etiquette: et};
  };

  /* ================= Cascade : sources d'abord, IA en dernier ================= */
  /* essais : [function () → résultat ou null] dans l'ordre (niveau 1, 2, 3) ; ia : question (ou null pour s'en passer) */
  SO.chercher = async function (essais, question, opts) {
    opts = opts || {};
    var erreurs = [];
    for (var i = 0; i < (essais || []).length; i++) {
      try { var r = await essais[i](); if (r != null && r.donnees != null) return r; } catch (err) { erreurs.push(err.message); }
    }
    if (!question || opts.sansIA) { var x = new Error('Aucune source n’a répondu' + (erreurs.length ? ' : ' + erreurs.join(' ; ') : '')); x.erreurs = erreurs; throw x; }
    return SO.parIA(question, opts, erreurs);
  };
  SO.parIA = async function (question, opts, erreurs) {
    if (!S.ia) throw new Error('Assistant IA absent');
    var q = 'Aucune source de données n’a répondu. Réponds seulement si tu es sûr, sinon dis « je ne sais pas ». N’invente ni chiffre, ni norme, ni prix. ' + question;
    var r = await S.ia.demander(q, opts || {});
    return {donnees: r.texte, ia: true, moteur: r.source, date: S.u.maintenant(), erreurs: erreurs || [], etiquette: SO.etiquette('ia', S.u.maintenant(), 'ia')};
  };

  /* ================= Rapport (contrôle qualité, « Signaler une erreur ») ================= */
  SO.rapport = function () {
    var v = SO.verifierLicences(), et = etat();
    var l = ['Sources de ' + S.conf.logiciel + ' ' + S.conf.version + (S.conf.payant ? ' (payant)' : '') + ' — socle ' + S.version];
    SO.utilisees().forEach(function (s) {
      var x = et[s.id] || {appels: 0, erreurs: 0};
      l.push('- ' + s.nom + ' [niveau ' + s.niveau + ', ' + SO.licence(s.id).nom + ']' + (SO.manqueCle(s.id) ? ' CLÉ MANQUANTE' : '') +
        ' — ' + x.appels + ' appel(s), ' + x.erreurs + ' erreur(s)' + (x.derniereErreur ? ' — dernière : ' + x.derniereErreur : ''));
    });
    SO.paquets().forEach(function (p) { l.push('- paquet ' + p.nom + ' v' + p.version + ' du ' + p.date + ' (' + p.source + ')'); });
    v.problemes.forEach(function (p) { l.push('❌ ' + p.nom + ' : ' + p.raison); });
    v.avertissements.forEach(function (p) { l.push('⚠️ ' + p.nom + ' : ' + p.raison); });
    return l.join('\n');
  };

  /* ================= Démarrage et interface ================= */
  SO._init = function () {
    if (S.conf.sources && S.conf.sources.length) {
      var v = SO.verifierLicences();
      if (!v.ok && S.plantages) S.plantages.noter(new Error('Licences : ' + v.problemes.map(function (p) { return p.nom; }).join(', ')), 'sources');
    }
    if (S.recherche && S.recherche.commande) S.recherche.commande('Sources et licences', function () { S.ui.reglages('sources'); });
  };

  SO.vue = function (c) {
    var suite = S.stock.lire('sources-filtre', '') || '';
    var util = S.conf.sources || [];
    var v = SO.verifierLicences();
    var ligne = function (s, avecCle) {
      var l = SO.licence(s.id), x = SO.etat(s.id), cle = s.cle;
      return '<tr><td><b>' + e(s.nom) + '</b>' + (s.statut === 'confirmer' ? ' <span title="Adresse ou conditions à confirmer">⚠️</span>' : '') + '<br><span class="sc-note">' + e(s.pour) + '</span></td>' +
        '<td>' + s.niveau + ' — ' + e(SO.NIVEAUX[s.niveau]) + '</td>' +
        '<td><span class="sc-lic sc-lic-' + (l.commercial === false ? 'nc' : l.commercial === null ? 'var' : 'ok') + '">' + e(l.nom) + '</span></td>' +
        '<td>' + (avecCle && cle ? '<input type="password" data-cle="' + e(s.id) + '" value="' + e(SO.cles()[s.id] || '') + '" placeholder="' + e(cle.facultative ? 'facultative' : 'clé à coller') + '" style="width:11em"> <a href="' + e(cle.obtenir) + '" target="_blank" rel="noopener">obtenir</a>' : cle ? (SO.manqueCle(s.id) ? '🔑 manquante' : '🔑 réglée') : '—') + '</td>' +
        '<td class="sc-note">' + (x.appels ? x.appels + ' appel(s)' + (x.erreurs ? ', <span class="sc-bad">' + x.erreurs + ' erreur(s)</span>' : '') : '—') + '</td>' +
        (avecCle && s.niveau <= 2 ? '<td><button class="sc-btn" data-test="' + e(s.id) + '">Tester</button></td>' : '<td></td>') + '</tr>';
    };
    var tete = '<tr><th>Source</th><th>Niveau</th><th>Licence</th><th>Clé</th><th>État</th><th></th></tr>';
    var cat = SO.catalogue({suite: suite || undefined});
    c.innerHTML =
      '<p class="sc-note">Ordre des sources : 1. API ouvertes sans clé · 2. API gratuites avec clé · 3. fichiers open data (hors ligne, mis à jour par Relais) · 4. IA en dernier recours. Une clé collée ici sert à tous les logiciels.</p>' +
      (util.length ? '<h3>Sources de ce logiciel</h3><table class="sc-table">' + tete + util.map(function (id) { return ligne(SO.fiche(id), true); }).join('') + '</table>' : '<p class="sc-vide">Ce logiciel n’a pas encore déclaré ses sources.</p>') +
      (v.problemes.length ? '<p class="sc-bad">' + v.problemes.map(function (p) { return '❌ ' + e(p.nom) + ' : ' + e(p.raison); }).join('<br>') + '</p>' : '') +
      (v.avertissements.length ? '<p class="sc-note">' + v.avertissements.map(function (p) { return '⚠️ ' + e(p.nom) + ' : ' + e(p.raison); }).join('<br>') + '</p>' : '') +
      (SO.attributions().length ? '<h3>Mentions obligatoires</h3><p class="sc-note">' + SO.attributions().map(e).join('<br>') + '</p>' : '') +
      (SO.paquets().length ? '<h3>Fichiers de données embarqués</h3><ul>' + SO.paquets().map(function (p) { return '<li>' + e(p.nom) + ' — version ' + e(p.version) + ' du ' + e(p.date) + ' (' + e(SO.fiche(p.source).nom) + ')</li>'; }).join('') + '</ul>' : '') +
      '<p><button class="sc-btn sc-prim sc-sv-cles">Enregistrer les clés</button> <button class="sc-btn sc-vc">Vider le cache (' + Math.round(SO.cache.taille() / 1024) + ' Ko)</button> <button class="sc-btn sc-rap">Copier le rapport</button></p><p class="sc-res"></p>' +
      '<h3>Catalogue complet (' + SO.CATALOGUE.length + ' sources)</h3><p class="sc-form"><label>Suite <select class="sc-fs"><option value="">toutes</option>' +
      Object.keys(S.SUITES).map(function (k) { return '<option value="' + k + '"' + (k === suite ? ' selected' : '') + '>' + e(S.SUITES[k].nom) + '</option>'; }).join('') + '</select></label></p>' +
      '<table class="sc-table">' + tete + cat.map(function (s) { return ligne(s, true); }).join('') + '</table>' +
      '<p class="sc-note">Licence en rouge : interdite dans un logiciel payant. En orange : à vérifier donnée par donnée.</p>';
    var q = function (sel) { return c.querySelector(sel); };
    q('.sc-sv-cles').onclick = function () {
      c.querySelectorAll('[data-cle]').forEach(function (i) { SO.reglerCle(i.dataset.cle, i.value); });
      S.notifications.toast('Clés enregistrées pour tous les logiciels', 'ok');
    };
    q('.sc-vc').onclick = function () { var n = SO.cache.vider(); S.notifications.toast(n + ' réponse(s) retirée(s) du cache', 'ok'); S.ui.reglages('sources'); };
    q('.sc-rap').onclick = function () { var t = SO.rapport(); if (racine.navigator && navigator.clipboard) navigator.clipboard.writeText(t); q('.sc-res').textContent = 'Rapport copié : à coller dans Claude.'; };
    q('.sc-fs').onchange = function (ev) { S.stock.ecrire('sources-filtre', ev.target.value); S.ui.reglages('sources'); };
    c.querySelectorAll('[data-test]').forEach(function (b) {
      b.onclick = function () {
        var id = b.dataset.test, inp = c.querySelector('[data-cle="' + id + '"]');
        if (inp) SO.reglerCle(id, inp.value);
        q('.sc-res').textContent = '…';
        var ancien = S.conf.sources; S.conf.sources = null;
        SO.recuperer(id, SO.fiche(id).test || '', null, {forcer: true, texte: true})
          .then(function () { q('.sc-res').textContent = '✅ ' + SO.fiche(id).nom + ' répond.'; })
          .catch(function (err) { q('.sc-res').textContent = '❌ ' + err.message; })
          .then(function () { S.conf.sources = ancien; });
      };
    });
  };

  S.sources = SO;
})(typeof window !== 'undefined' ? window : globalThis);
