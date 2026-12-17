/*
 * Socle 3.0 — Le Carrefour : tous les logiciels de Didier reliés entre eux.
 * ------------------------------------------------------------------
 *  - Réglages communs (thème, texte, densité, langue, clé IA, code, profils, en-tête société,
 *    niveau d'affichage) : un seul fichier Documents/Didail/reglages-communs.json, appliqué partout.
 *  - Registre des logiciels installés, lancement d'un autre logiciel (Ctrl+Alt+1…9), « côte à côte ».
 *  - Activité récente et fiche chantier commune ; presse-papiers chantier ; envois entre logiciels.
 *  - Rangement de la fenêtre (Ctrl+Alt+← → ↑ ↓), panneaux redimensionnables, dispositions, mode chantier.
 *  - Nouveautés, Prochainement (votes), Mon idée, astuce du jour ; santé de l'ensemble.
 * Sans l'appli installée (page Claude, banc d'essai), les fichiers communs vivent dans le stockage local.
 */
(function (racine) {
  'use strict';
  var S = racine.Socle;
  var e = function (s) { return S.u.esc(s); };
  var C = {_recepteurs: {}, _coller: {}, _actions: []};
  /* Actions propres au logiciel, en tête du Carrefour (ex. : « Envoyer vers Roseau Gestion ») */
  C.action = function (libelle, fn) { C._actions = C._actions.filter(function (a) { return a.libelle !== libelle; }); C._actions.push({libelle: libelle, fn: fn}); };

  /* ================= Fichiers communs ================= */
  function pont() { return S.conf.pont && S.conf.pont.lireCommun ? S.conf.pont : null; }
  C.lire = function (nom, defaut) {
    var p = pont();
    if (!p) return Promise.resolve(S.stock.lire('commun:' + nom, defaut));
    return p.lireCommun(nom).then(function (t) { try { return t ? JSON.parse(t) : defaut; } catch (x) { return defaut; } }).catch(function () { return defaut; });
  };
  C.ecrire = function (nom, val) {
    var p = pont();
    if (!p) { S.stock.ecrire('commun:' + nom, val); return Promise.resolve(true); }
    return p.ecrireCommun(nom, JSON.stringify(val, null, 1)).catch(function (x) { if (S.plantages) S.plantages.noter(x, 'fichier commun ' + nom); return false; });
  };
  /* lecture-modification-écriture, en file pour ne rien perdre */
  var files = {};
  C.modifier = function (nom, defaut, fn) {
    var avant = files[nom] || Promise.resolve();
    var p = avant.then(function () { return C.lire(nom, defaut); }).then(function (v) { var r = fn(v == null ? S.u.copie(defaut) : v); return C.ecrire(nom, r === undefined ? v : r).then(function () { return r === undefined ? v : r; }); });
    files[nom] = p.catch(function () {});
    return p;
  };

  /* ================= Réglages communs ================= */
  var PARTAGES = ['confort', 'langue', 'ia', 'verrou', 'profils', 'entete', 'niveau', 'favoris-logiciels', 'astuces', 'sources-cles'];
  C.partage = function () { return S.stock.lire('commun-actif', true) !== false; };
  var applique = false, derniere = null, envoi = null;
  C.appliquerReglages = function (r) {
    if (!r || !r.valeurs) return false;
    applique = true;
    try {
      PARTAGES.forEach(function (k) { if (k in r.valeurs) S.stock.ecrire(k, r.valeurs[k]); });
      if (S.accessibilite) S.accessibilite.appliquer();
      if (S.traduction && 'langue' in r.valeurs) S.traduction.langue = r.valeurs.langue;
      C.appliquerNiveau();
    } finally { applique = false; }
    derniere = r.quand;
    S.emettre('reglages-communs', r);
    return true;
  };
  C.envoyerReglages = function () {
    if (!C.partage()) return Promise.resolve(false);
    clearTimeout(envoi);
    return new Promise(function (ok) {
      envoi = setTimeout(function () {
        var v = {}; PARTAGES.forEach(function (k) { var x = S.stock.lire(k, undefined); if (x !== undefined) v[k] = x; });
        var r = {quand: S.u.maintenant(), par: S.conf.logiciel, valeurs: v};
        derniere = r.quand;
        C.ecrire('reglages-communs.json', r).then(ok);
      }, S.aDom ? 400 : 0);
    });
  };
  C.relireReglages = function () {
    if (!C.partage()) return Promise.resolve(false);
    return C.lire('reglages-communs.json', null).then(function (r) { if (r && r.quand && r.quand !== derniere) return C.appliquerReglages(r); return false; });
  };
  /* toute écriture locale d'un réglage partagé part dans le fichier commun */
  function surveillerStock() {
    var ecr = S.stock.ecrire;
    S.stock.ecrire = function (cle, val) {
      var r = ecr.call(S.stock, cle, val);
      if (!applique && PARTAGES.indexOf(cle) >= 0) C.envoyerReglages();
      return r;
    };
  }

  /* Niveau d'affichage des calculs : simple / détail / expert */
  C.niveau = function () { return S.stock.lire('niveau', 'detail'); };
  C.choisirNiveau = function (n) { S.stock.ecrire('niveau', n); C.appliquerNiveau(); S.emettre('niveau', n); };
  C.appliquerNiveau = function () {
    if (!S.aDom) return;
    var h = document.documentElement;
    ['simple', 'detail', 'expert'].forEach(function (x) { h.classList.toggle('sc-niveau-' + x, C.niveau() === x); });
  };

  /* En-tête société commun à tous les PDF et devis */
  C.entete = function () { return S.stock.lire('entete', {societe: 'Compagnie des Forestiers', adresse: '', cp: '', ville: '', tel: '', mail: '', siret: '', mentions: ''}); };

  /* ================= Registre des logiciels ================= */
  S._instance = S._instance || S.u.id();
  C.moi = function () {
    return {nom: S.conf.logiciel, version: S.conf.version, socle: S.version, suite: S.conf.suite, couleur: S.conf.couleur, depot: S.conf.depot,
      vu: S.u.maintenant(), sauvegarde: S.stock.lire('derniere-sauvegarde', null), plantages: S.plantages ? S.plantages.liste().length : 0,
      nouveautes: (S.conf.nouveautes || []).slice(0, 1)};
  };
  C.inscrire = function () {
    var p = pont(), info = p && p.infoAppli ? p.infoAppli() : Promise.resolve(null);
    return Promise.resolve(info).then(function (i) {
      return C.modifier('logiciels.json', {logiciels: {}}, function (r) {
        r.logiciels = r.logiciels || {};
        var ancien = r.logiciels[S.conf.logiciel] || {};
        r.logiciels[S.conf.logiciel] = Object.assign({}, ancien, C.moi(), i ? {chemin: i.chemin, appli: i.appli, systeme: i.systeme} : {});
        return r;
      });
    });
  };
  C.logiciels = function () {
    return C.lire('logiciels.json', {logiciels: {}}).then(function (r) {
      var l = Object.keys(r.logiciels || {}).map(function (k) { return r.logiciels[k]; });
      var ordre = {chantier: 1, trail: 2, famille: 3, savoirs: 4};
      return l.sort(function (a, b) { return (ordre[a.suite] || 9) - (ordre[b.suite] || 9) || a.nom.localeCompare(b.nom, 'fr'); });
    });
  };
  C.favoris = function () { return S.stock.lire('favoris-logiciels', []); };
  /* Ouvre un autre logiciel ; on peut lui demander d'ouvrir un chantier ou de se ranger quelque part */
  C.ouvrirLogiciel = function (nom, demande) {
    return C.logiciels().then(function (l) {
      var x = l.find(function (y) { return y.nom === nom; });
      if (!x) { S.notifications.toast('« ' + nom + ' » n’est pas encore inscrit : ouvrez-le une fois sur cet ordinateur.', 'warn'); return false; }
      var etape = demande ? C.modifier('a-ouvrir.json', {demandes: []}, function (r) { r.demandes = (r.demandes || []).filter(function (d) { return Date.now() - new Date(d.quand).getTime() < 120000; }); r.demandes.push(Object.assign({pour: nom, de: S.conf.logiciel, quand: S.u.maintenant()}, demande)); return r; }) : Promise.resolve();
      return etape.then(function () {
        var p = pont();
        if (!p || !p.lancer) { S.notifications.toast('Ouvrez « ' + nom + ' » depuis le bureau (lancement possible seulement dans l’appli installée).', 'info'); return false; }
        return p.lancer(x).then(function (r) { if (!r || !r.ok) S.notifications.toast((r && r.raison) || 'Impossible d’ouvrir ' + nom, 'bad'); else S.notifications.toast('Ouverture de ' + nom + '…', 'ok'); return r && r.ok; });
      });
    });
  };
  /* Demandes reçues d'un autre logiciel (ouvrir un chantier, se ranger à droite…) */
  C.surDemande = function (fn) { (C._demandes = C._demandes || []).push(fn); };
  C.lireDemandes = function () {
    return C.lire('a-ouvrir.json', {demandes: []}).then(function (r) {
      var miennes = (r.demandes || []).filter(function (d) { return d.pour === S.conf.logiciel; });
      if (!miennes.length) return 0;
      return C.modifier('a-ouvrir.json', {demandes: []}, function (x) { x.demandes = (x.demandes || []).filter(function (d) { return d.pour !== S.conf.logiciel; }); return x; }).then(function () {
        miennes.forEach(function (d) {
          if (d.ranger) S.fenetre.ranger(d.ranger);
          if (d.chantier) { S.emettre('ouvrir', {type: 'chantier', nom: d.chantier, id: d.chantierId}); C.ficheChantier(d.chantier); }
          (C._demandes || []).forEach(function (fn) { try { fn(d); } catch (x) { S.plantages.noter(x, 'demande reçue'); } });
        });
        return miennes.length;
      });
    });
  };
  C.coteACote = function (nom) {
    S.fenetre.ranger('gauche');
    return C.ouvrirLogiciel(nom, {ranger: 'droite'});
  };

  /* ================= Activité et fiche chantier ================= */
  C.noter = function (a) {
    a = Object.assign({quand: S.u.maintenant(), logiciel: S.conf.logiciel, type: 'action', titre: ''}, a || {});
    return C.modifier('activite.json', {activite: []}, function (r) {
      r.activite = [a].concat((r.activite || []).filter(function (x) { return !(x.logiciel === a.logiciel && x.titre === a.titre && x.chantier === a.chantier); })).slice(0, 300);
      return r;
    });
  };
  C.activite = function (filtre) {
    return C.lire('activite.json', {activite: []}).then(function (r) {
      var l = r.activite || [];
      if (filtre && filtre.chantier) { var n = S.u.norm(filtre.chantier); l = l.filter(function (x) { return x.chantier && S.u.norm(x.chantier) === n; }); }
      if (filtre && filtre.autres) l = l.filter(function (x) { return x.logiciel !== S.conf.logiciel; });
      return l;
    });
  };
  C.ficheChantier = function (nom) {
    if (!S.aDom) return;
    Promise.all([S.base.liste('chantier'), S.base.liste('client'), C.activite({chantier: nom})]).then(function (t) {
      var n = S.u.norm(nom), ch = t[0].find(function (c) { return S.u.norm(c.nom) === n; }) || {nom: nom};
      var cl = ch.client && t[1].find(function (c) { return S.u.norm(c.nom) === S.u.norm(ch.client); });
      var gps = typeof ch.lat === 'number' ? ch.lat.toFixed(5) + ', ' + ch.lon.toFixed(5) : '';
      S.ui.panneau('Fiche chantier — ' + (ch.nom || nom),
        '<table class="sc-table">' + [['Client', ch.client || (cl && cl.nom)], ['Adresse', ch.adresse], ['Commune', ch.ville || ch.commune], ['GPS', gps], ['Référence', ch.reference], ['Créé par', ch.source || ch.par], ['Contact', cl && (cl.tel || cl.mail)]]
          .filter(function (l) { return l[1]; }).map(function (l) { return '<tr><th>' + e(l[0]) + '</th><td>' + e(l[1]) + '</td></tr>'; }).join('') + '</table>' +
        (gps ? '<p><a href="https://www.geoportail.gouv.fr/carte?c=' + ch.lon + ',' + ch.lat + '&z=17" target="_blank" rel="noopener">🗺 Voir sur Géoportail</a></p>' : '') +
        '<h3>Ce chantier dans les logiciels</h3>' + (t[2].length ? '<table class="sc-table">' + t[2].slice(0, 30).map(function (a) {
          return '<tr><td>' + e(S.u.dateFr(a.quand)) + '</td><td><b>' + e(a.logiciel) + '</b></td><td>' + e(a.titre) + '</td><td><button class="sc-lien" data-l="' + e(a.logiciel) + '">Ouvrir</button></td></tr>';
        }).join('') + '</table>' : '<p class="sc-vide">Rien encore : chaque logiciel note ici ce qu’il fait sur ce chantier (devis, photos, analyses, heures…).</p>'),
        {apres: function (p) { p.querySelectorAll('[data-l]').forEach(function (b) { b.onclick = function () { C.ouvrirLogiciel(b.dataset.l, {chantier: ch.nom || nom}); }; }); }});
    });
  };

  /* ================= Presse-papiers chantier ================= */
  /* contenu : {type:'texte'|'quantites'|'lignes'|'image', titre, texte?, lignes?, image?} */
  C.copier = function (contenu) {
    var c = Object.assign({id: S.u.id(), quand: S.u.maintenant(), de: S.conf.logiciel, type: 'texte', titre: ''}, contenu);
    if (S.aDom && c.texte && racine.navigator && racine.navigator.clipboard) racine.navigator.clipboard.writeText(c.texte).catch(function () {});
    return C.modifier('presse-papiers.json', {elements: []}, function (r) { r.elements = [c].concat(r.elements || []).slice(0, 20); return r; })
      .then(function () { if (S.aDom) S.notifications.toast('Copié dans le presse-papiers chantier : ' + (c.titre || c.type), 'ok'); return c; });
  };
  C.presse = function (type) { return C.lire('presse-papiers.json', {elements: []}).then(function (r) { return (r.elements || []).filter(function (x) { return !type || x.type === type; }); }); };
  /* le logiciel dit ce qu'il sait coller : Socle.carrefour.surColler('lignes', function (el) {…}) */
  C.surColler = function (type, fn, libelle) { C._coller[type] = {fn: fn, libelle: libelle || 'Coller ici'}; };
  C.ouvrirPresse = function () {
    C.presse().then(function (l) {
      S.ui.panneau('Presse-papiers chantier', (l.length ? '<table class="sc-table">' + l.map(function (x, i) {
        var col = C._coller[x.type];
        return '<tr><td>' + e(S.u.dateFr(x.quand)) + '<br><small>' + e(x.de) + '</small></td><td><b>' + e(x.titre || x.type) + '</b><br><small>' + e((x.texte || (x.lignes ? x.lignes.length + ' ligne(s)' : '')).slice(0, 120)) + '</small></td><td>' +
          (col ? '<button class="sc-btn sc-prim" data-c="' + i + '">' + e(col.libelle) + '</button> ' : '') + (x.texte ? '<button class="sc-btn" data-t="' + i + '">Copier le texte</button>' : '') + '</td></tr>';
      }).join('') + '</table>' : '<p class="sc-vide">Vide. Dans n’importe quel logiciel : sélectionnez un texte puis Ctrl+K › « Copier la sélection dans le presse-papiers chantier », ou utilisez les boutons « Copier pour un autre logiciel ».</p>'),
      {apres: function (p) {
        p.querySelectorAll('[data-c]').forEach(function (b) { b.onclick = function () { var x = l[+b.dataset.c]; try { C._coller[x.type].fn(x); S.ui.fermerPanneau(); } catch (err) { S.notifications.toast(err.message, 'bad'); } }; });
        p.querySelectorAll('[data-t]').forEach(function (b) { b.onclick = function () { racine.navigator.clipboard.writeText(l[+b.dataset.t].texte); S.notifications.toast('Texte copié : Ctrl+V pour le coller', 'ok'); }; });
      }});
    });
  };

  /* ================= Envois entre logiciels ================= */
  var envoisLocaux = function (dest) { return S.stock.lire('boite:' + S.u.norm(dest), []); };
  /* lot au format didail-lot : {format:'didail-lot', source, titre, chantier?, lots:[{titre, lignes:[{designation, unite, qte, pu?, achat?, tva?, heures?}]}]} */
  C.envoyer = function (dest, contenu, opts) {
    opts = opts || {};
    var c = Object.assign({id: S.u.id(), quand: S.u.maintenant(), de: S.conf.logiciel, pour: dest}, contenu);
    var p = pont(), f = 'envoi-' + Date.now() + '-' + c.id + '.json';
    var depot = p && p.deposer ? p.deposer(dest, f, JSON.stringify(c)) : Promise.resolve(S.stock.ecrire('boite:' + S.u.norm(dest), envoisLocaux(dest).concat([{fichier: f, texte: JSON.stringify(c)}])));
    if (!p && S.aDom && racine.navigator && racine.navigator.clipboard && c.format === 'didail-lot') {
      /* page sans l'appli installée : le lot est aussi copié, à coller dans « Importer des métrés » */
      racine.navigator.clipboard.writeText(JSON.stringify(c)).catch(function () {});
      S.notifications.toast('Lot copié : dans ' + dest + ', ouvrez « Importer des métrés » et collez (Ctrl+V)', 'info');
      opts.ouvrir = false; opts.silence = true;
    }
    return depot.then(function () {
      C.noter({type: 'envoi', titre: 'Envoyé vers ' + dest + ' : ' + (c.titre || ''), chantier: c.chantier});
      if (opts.ouvrir !== false) return C.ouvrirLogiciel(dest, {releve: true}).then(function () { return c; });
      if (!opts.silence && S.aDom) S.notifications.toast('Envoyé vers ' + dest, 'ok'); return c;
    });
  };
  C.recevoir = function (fn) { C._recepteurs.principal = fn; };
  C.relever = function () {
    if (!C._recepteurs.principal) return Promise.resolve(0);
    var p = pont();
    var liste = p && p.relever ? p.relever(S.conf.logiciel) : Promise.resolve(envoisLocaux(S.conf.logiciel));
    return liste.then(function (t) {
      var n = 0;
      return t.reduce(function (ch, x) {
        return ch.then(function () {
          var c; try { c = JSON.parse(x.texte); } catch (err) { return null; }
          return Promise.resolve(C._recepteurs.principal(c)).then(function (ok) {
            if (ok === false) return null;
            n++;
            if (p && p.jeter) return p.jeter(S.conf.logiciel, x.fichier);
            S.stock.ecrire('boite:' + S.u.norm(S.conf.logiciel), envoisLocaux(S.conf.logiciel).filter(function (y) { return y.fichier !== x.fichier; }));
          }).catch(function (err) { S.plantages.noter(err, 'réception d’un envoi'); S.notifications.toast('Envoi reçu illisible : ' + err.message, 'bad'); });
        });
      }, Promise.resolve()).then(function () { return n; });
    });
  };

  /* ================= Nouveautés, Prochainement, idées, astuces ================= */
  var ASTUCES = [
    'Ctrl+Maj+K ouvre le Carrefour : tous vos logiciels, l’activité récente et la recherche dans tout.',
    'Ctrl+Alt+← et Ctrl+Alt+→ rangent la fenêtre sur la moitié gauche ou droite de l’écran ; ↑ et ↓ en haut ou en bas (sous Windows, Windows+flèches marche aussi).',
    'Ctrl+Maj+1 à 9 ouvrent vos logiciels favoris (étoiles dans le Carrefour).',
    'Ctrl+, ouvre les Réglages communs : ce que vous y changez s’applique à tous les logiciels.',
    'Le presse-papiers chantier (Ctrl+K › « presse-papiers ») garde vos 20 derniers copiés, d’un logiciel à l’autre.',
    'Niveau d’affichage Simple / Détail / Expert dans Réglages communs › Affichage : la réponse seule, ou tous les détails du calcul.',
    'Mode chantier (Ctrl+Alt+M) : gros boutons et grand texte, pratique avec des gants ou sur tablette.',
    '« Côte à côte » (Carrefour) range ce logiciel à gauche et en ouvre un autre à droite.',
    'Une idée d’amélioration ? Ctrl+K › « Mon idée » : elle est gardée pour la prochaine version.'
  ];
  C.astuceDuJour = function () {
    var l = ASTUCES.concat(S.conf.astuces || []);
    var j = Math.floor(Date.now() / 864e5);
    return l[j % l.length];
  };
  C.montrerNouveautes = function (force) {
    var vue = S.stock.lire('version-vue', null), n = S.conf.nouveautes || [];
    if (!force && (vue === S.conf.version || !n.length)) { S.stock.ecrire('version-vue', S.conf.version); return false; }
    var a = n.filter(function (x) { return force ? true : !vue || cmp(x.version, vue) > 0; });
    if (!a.length) a = n.slice(0, 1);
    S.stock.ecrire('version-vue', S.conf.version);
    if (!S.aDom) return a;
    S.ui.panneau('Quoi de neuf dans ' + S.conf.logiciel + ' ' + S.conf.version, a.map(function (v) {
      return '<h3>Version ' + e(v.version) + (v.date ? ' <small>(' + e(v.date) + ')</small>' : '') + '</h3><ul class="sc-nouv">' + (v.lignes || []).map(function (l, i) {
        var t = typeof l === 'string' ? {texte: l} : l;
        return '<li>' + e(t.texte) + (t.selecteur || t.aller ? ' <button class="sc-lien" data-v="' + e(v.version) + '" data-i="' + i + '">Me montrer</button>' : '') + '</li>';
      }).join('') + '</ul>';
    }).join('') + '<p><button class="sc-btn sc-prim sc-proch">Ce qui pourrait arriver ensuite…</button></p>', {apres: function (p) {
      p.querySelector('.sc-proch').onclick = C.ouvrirProchainement;
      p.querySelectorAll('[data-v]').forEach(function (b) {
        b.onclick = function () {
          var v = a.find(function (x) { return x.version === b.dataset.v; }), t = v.lignes[+b.dataset.i];
          S.ui.fermerPanneau();
          if (t.aller) t.aller();
          var c = t.selecteur && document.querySelector(t.selecteur);
          if (c) { c.scrollIntoView && c.scrollIntoView({block: 'center'}); c.classList.add('sc-cible'); setTimeout(function () { c.classList.remove('sc-cible'); }, 2500); }
        };
      });
    }});
    return a;
  };
  function cmp(a, b) { var x = String(a).replace(/^v/i, '').split('.').map(Number), y = String(b).replace(/^v/i, '').split('.').map(Number); for (var i = 0; i < 3; i++) { if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) - (y[i] || 0); } return 0; }
  C.comparerVersions = cmp;
  C.voter = function (id, valeur) {
    return C.modifier('idees.json', {votes: {}, idees: []}, function (r) { r.votes = r.votes || {}; var k = S.conf.logiciel + ' › ' + id; if (r.votes[k] === valeur) delete r.votes[k]; else r.votes[k] = valeur; return r; });
  };
  C.noterIdee = function (texte) {
    texte = String(texte || '').trim(); if (!texte) return Promise.resolve(null);
    return C.modifier('idees.json', {votes: {}, idees: []}, function (r) { r.idees = (r.idees || []).concat([{logiciel: S.conf.logiciel, version: S.conf.version, texte: texte, quand: S.u.maintenant()}]); return r; });
  };
  C.texteIdees = function () {
    return C.lire('idees.json', {votes: {}, idees: []}).then(function (r) {
      var v = Object.keys(r.votes || {}), l = ['Mes idées et mes votes pour la prochaine version (à coller dans Claude) :', ''];
      if (v.length) { l.push('Votes :'); v.forEach(function (k) { l.push((r.votes[k] > 0 ? '👍 ' : '👎 ') + k); }); l.push(''); }
      if ((r.idees || []).length) { l.push('Idées :'); r.idees.forEach(function (x) { l.push('• [' + x.logiciel + '] ' + x.texte); }); }
      return l.join('\n');
    });
  };
  C.ouvrirProchainement = function () {
    var l = S.conf.prochainement || [];
    C.lire('idees.json', {votes: {}, idees: []}).then(function (r) {
      var votes = r.votes || {};
      S.ui.panneau('Prochainement dans ' + S.conf.logiciel,
        '<p class="sc-note">Des pistes pour les prochaines versions. Dites ce qui vous serait utile : vos votes et vos idées sont gardés, puis collés dans Claude pour la version suivante.</p>' +
        (l.length ? '<table class="sc-table">' + l.map(function (x) {
          var k = S.conf.logiciel + ' › ' + x.id, v = votes[k] || 0;
          return '<tr><td><b>' + e(x.titre) + '</b><br><small>' + e(x.texte || '') + '</small></td><td style="white-space:nowrap"><button class="sc-btn' + (v > 0 ? ' sc-prim' : '') + '" data-id="' + e(x.id) + '" data-v="1">👍 Je veux</button> <button class="sc-btn' + (v < 0 ? ' sc-prim' : '') + '" data-id="' + e(x.id) + '" data-v="-1">👎 Pas utile</button></td></tr>';
        }).join('') + '</table>' : '<p class="sc-vide">Pas encore de piste annoncée pour ce logiciel.</p>') +
        '<h3>Mon idée</h3><p class="sc-form"><textarea class="sc-idee" rows="3" style="width:100%" placeholder="Ce qui manque, ce qui gêne, ce qui serait pratique…"></textarea></p>' +
        '<p><button class="sc-btn sc-prim sc-gi">Garder mon idée</button> <button class="sc-btn sc-ci">Copier toutes mes idées et votes pour Claude</button></p>' +
        '<p class="sc-note">' + (r.idees || []).length + ' idée(s) gardée(s), tous logiciels confondus.</p>',
        {apres: function (p) {
          p.querySelectorAll('[data-id]').forEach(function (b) { b.onclick = function () { C.voter(b.dataset.id, +b.dataset.v).then(C.ouvrirProchainement); }; });
          p.querySelector('.sc-gi').onclick = function () { C.noterIdee(p.querySelector('.sc-idee').value).then(function (x) { if (x) { S.notifications.toast('Idée gardée, merci !', 'ok'); C.ouvrirProchainement(); } }); };
          p.querySelector('.sc-ci').onclick = function () { C.texteIdees().then(function (t) { racine.navigator.clipboard.writeText(t); S.notifications.toast('Copié : collez-le dans Claude (Ctrl+V)', 'ok'); }); };
        }});
    });
  };

  /* ================= Santé de l'ensemble ================= */
  C.sante = function () {
    var p = pont();
    return Promise.all([C.logiciels(), p && p.espaceDisque ? p.espaceDisque() : Promise.resolve(null)]).then(function (t) {
      var l = t[0], socleMax = l.reduce(function (m, x) { return cmp(x.socle || '0', m) > 0 ? x.socle : m; }, S.version), alertes = [];
      l.forEach(function (x) {
        if (x.socle && cmp(x.socle, socleMax) < 0) alertes.push(x.nom + ' utilise un ancien socle (' + x.socle + ') : à mettre à jour.');
        if (x.plantages) alertes.push(x.nom + ' : ' + x.plantages + ' plantage(s) noté(s).');
        if (!x.sauvegarde || Date.now() - new Date(x.sauvegarde).getTime() > 7 * 864e5) alertes.push(x.nom + ' : pas de sauvegarde depuis plus de 7 jours.');
      });
      var d = t[1];
      if (d && d.libre < 2e9) alertes.push('Plus que ' + (d.libre / 1e9).toFixed(1) + ' Go libres sur le disque.');
      return {logiciels: l, socle: socleMax, disque: d, alertes: alertes};
    });
  };

  /* ================= Le Carrefour (Ctrl+Maj+K) ================= */
  var versionsPubliees = {};
  C.versionPubliee = function (depot) {
    if (!depot) return Promise.resolve(null);
    var c = S.stock.lire('versions-publiees', {}), x = c[depot];
    if (x && Date.now() - x.t < 6 * 36e5) return Promise.resolve(x.v);
    var p = pont();
    var req = p && p.derniereVersion ? p.derniereVersion(depot) : (racine.fetch ? racine.fetch('https://api.github.com/repos/' + depot + '/releases/latest').then(function (r) { return r.ok ? r.json() : null; }).then(function (j) { return j && {version: String(j.tag_name || '').replace(/^v/i, ''), url: j.html_url}; }) : Promise.resolve(null));
    return Promise.resolve(req).then(function (v) { var c2 = S.stock.lire('versions-publiees', {}); c2[depot] = {t: Date.now(), v: v}; S.stock.ecrire('versions-publiees', c2); return v; }).catch(function () { return null; });
  };
  C.ouvrir = function (onglet) {
    if (!S.aDom) return;
    onglet = onglet || 'logiciels';
    var O = [['logiciels', 'Mes logiciels'], ['activite', 'Reprendre'], ['chercher', 'Chercher partout'], ['nouveautes', 'Nouveautés'], ['sante', 'Santé']];
    var p = S.ui.panneau('Le Carrefour', '<nav class="sc-onglets">' + O.map(function (o) { return '<button data-o="' + o[0] + '" class="' + (o[0] === onglet ? 'sc-on' : '') + '">' + o[1] + '</button>'; }).join('') + '</nav><div class="sc-contenu">Chargement…</div>');
    p.classList.add('sc-large', 'sc-carrefour');
    p.querySelectorAll('.sc-onglets button').forEach(function (b) { b.onclick = function () { C.ouvrir(b.dataset.o); }; });
    var c = p.querySelector('.sc-contenu');
    Promise.resolve(VUES[onglet](c)).catch(function (err) { c.innerHTML = '<p class="sc-bad">' + e(err.message) + '</p>'; });
  };
  var VUES = {
    logiciels: function (c) {
      return C.logiciels().then(function (l) {
        var fav = C.favoris();
        c.innerHTML = (C._actions.length ? '<p class="sc-actions-log">' + C._actions.map(function (a, i) { return '<button class="sc-btn sc-prim" data-ac="' + i + '">' + e(a.libelle) + '</button>'; }).join(' ') + '</p>' : '') + '<div class="sc-tuiles">' + l.map(function (x, i) {
          var rang = fav.indexOf(x.nom), moi = x.nom === S.conf.logiciel;
          return '<div class="sc-tuile" style="--t:' + e(x.couleur || '#1F7A52') + '"><div class="sc-t-ic">' + e((x.nom || '?').replace(/^(La|Le|L’|L')\s*/i, '').charAt(0)) + '</div><b>' + e(x.nom) + '</b><small>' + e(x.version) + (moi ? ' · ouvert' : '') + '</small><small class="sc-maj" data-d="' + e(x.depot || '') + '" data-v="' + e(x.version) + '"></small>' +
            '<div class="sc-t-act">' + (moi ? '' : '<button class="sc-btn sc-prim" data-o="' + i + '">Ouvrir</button> <button class="sc-btn" data-c="' + i + '" title="Ce logiciel à gauche, l’autre à droite">Côte à côte</button>') +
            ' <button class="sc-btn" data-f="' + i + '" title="Favori : raccourci Ctrl+Maj+chiffre">' + (rang >= 0 ? '★ Ctrl+Maj+' + (rang + 1) : '☆') + '</button></div></div>';
        }).join('') + '</div>' + (l.length < 2 ? '<p class="sc-note">Chaque logiciel s’inscrit ici la première fois qu’il est ouvert sur cet ordinateur.</p>' : '') +
          '<p><button class="sc-btn sc-tc">💾 Copier toutes les sauvegardes (clé USB, NAS…)</button> <button class="sc-btn sc-pp">📋 Presse-papiers chantier</button> <button class="sc-btn sc-id">💡 Mon idée</button></p>';
        c.querySelectorAll('[data-ac]').forEach(function (b) { b.onclick = function () { S.ui.fermerPanneau(); C._actions[+b.dataset.ac].fn(); }; });
        c.querySelectorAll('[data-o]').forEach(function (b) { b.onclick = function () { C.ouvrirLogiciel(l[+b.dataset.o].nom); }; });
        c.querySelectorAll('[data-c]').forEach(function (b) { b.onclick = function () { C.coteACote(l[+b.dataset.c].nom); }; });
        c.querySelectorAll('[data-f]').forEach(function (b) {
          b.onclick = function () { var nom = l[+b.dataset.f].nom, f = C.favoris().filter(function (x) { return x !== nom; }); if (C.favoris().indexOf(nom) < 0) f.push(nom); S.stock.ecrire('favoris-logiciels', f.slice(0, 9)); C.ouvrir('logiciels'); };
        });
        var tc = c.querySelector('.sc-tc'), p = pont();
        tc.onclick = function () { if (!p || !p.toutCopier) return S.notifications.toast('Possible seulement dans l’appli installée', 'info'); p.toutCopier().then(function (d) { if (d) S.notifications.toast('Tout est copié dans ' + d, 'ok'); }); };
        c.querySelector('.sc-pp').onclick = C.ouvrirPresse;
        c.querySelector('.sc-id').onclick = C.ouvrirProchainement;
        c.querySelectorAll('.sc-maj').forEach(function (m) {
          C.versionPubliee(m.dataset.d).then(function (v) { if (v && v.version && cmp(v.version, m.dataset.v) > 0) { m.innerHTML = '⬆ ' + e(v.version) + ' disponible'; m.classList.add('sc-ok'); } });
        });
      });
    },
    activite: function (c) {
      return C.activite().then(function (l) {
        c.innerHTML = l.length ? '<table class="sc-table">' + l.slice(0, 40).map(function (a, i) {
          return '<tr><td>' + e(S.u.dateFr(a.quand)) + '</td><td><b>' + e(a.logiciel) + '</b></td><td>' + e(a.titre) + (a.chantier ? '<br><small>Chantier : ' + e(a.chantier) + '</small>' : '') + '</td><td>' +
            (a.chantier ? '<button class="sc-lien" data-ch="' + i + '">Fiche</button> ' : '') + (a.logiciel !== S.conf.logiciel ? '<button class="sc-btn" data-r="' + i + '">Reprendre</button>' : '') + '</td></tr>';
        }).join('') + '</table>' : '<p class="sc-vide">Pas encore d’activité notée.</p>';
        c.querySelectorAll('[data-r]').forEach(function (b) { b.onclick = function () { var a = l[+b.dataset.r]; C.ouvrirLogiciel(a.logiciel, a.chantier ? {chantier: a.chantier} : {reprendre: true}); }; });
        c.querySelectorAll('[data-ch]').forEach(function (b) { b.onclick = function () { C.ficheChantier(l[+b.dataset.ch].chantier); }; });
      });
    },
    chercher: function (c) {
      c.innerHTML = '<p class="sc-form"><input class="sc-q" placeholder="Chantier, client, devis, photo, analyse…" style="width:100%"></p><div class="sc-r"></div>';
      var q = c.querySelector('.sc-q'), r = c.querySelector('.sc-r');
      q.focus();
      q.oninput = function () {
        C.chercherPartout(q.value).then(function (t) {
          r.innerHTML = t.length ? '<table class="sc-table">' + t.slice(0, 50).map(function (x, i) { return '<tr><td><b>' + e(x.titre) + '</b><br><small>' + e(x.sous || '') + '</small></td><td><small>' + e(x.ou) + '</small></td><td><button class="sc-lien" data-i="' + i + '">Ouvrir</button></td></tr>'; }).join('') + '</table>' : (q.value ? '<p class="sc-vide">Rien trouvé.</p>' : '');
          r.querySelectorAll('[data-i]').forEach(function (b) { b.onclick = function () { t[+b.dataset.i].ouvrir(); }; });
        });
      };
    },
    nouveautes: function (c) {
      return C.logiciels().then(function (l) {
        var mes = S.conf.nouveautes || [];
        c.innerHTML = '<p><button class="sc-btn sc-prim sc-nv">Quoi de neuf dans ' + e(S.conf.logiciel) + '</button> <button class="sc-btn sc-pr">Prochainement et mes idées</button></p><p class="sc-note">💡 ' + e(C.astuceDuJour()) + '</p>' +
          '<h3>Dernières nouveautés de tous les logiciels</h3>' + l.filter(function (x) { return x.nouveautes && x.nouveautes.length; }).map(function (x) {
            var n = x.nouveautes[0];
            return '<details><summary><b>' + e(x.nom) + '</b> ' + e(n.version) + '</summary><ul>' + (n.lignes || []).slice(0, 8).map(function (t) { return '<li>' + e(typeof t === 'string' ? t : t.texte) + '</li>'; }).join('') + '</ul></details>';
          }).join('') + (mes.length ? '' : '');
        c.querySelector('.sc-nv').onclick = function () { C.montrerNouveautes(true); };
        c.querySelector('.sc-pr').onclick = C.ouvrirProchainement;
      });
    },
    sante: function (c) {
      return C.sante().then(function (s) {
        c.innerHTML = (s.alertes.length ? '<ul class="sc-alertes">' + s.alertes.map(function (a) { return '<li>⚠️ ' + e(a) + '</li>'; }).join('') + '</ul>' : '<p class="sc-ok">✅ Tout va bien : logiciels à jour entre eux, sauvegardes récentes, pas de plantage.</p>') +
          '<table class="sc-table"><tr><th>Logiciel</th><th>Version</th><th>Socle</th><th>Dernière sauvegarde</th><th>Plantages</th></tr>' + s.logiciels.map(function (x) {
            return '<tr><td>' + e(x.nom) + '</td><td>' + e(x.version) + '</td><td>' + e(x.socle || '—') + '</td><td>' + e(x.sauvegarde ? S.u.dateFr(x.sauvegarde) : '—') + '</td><td>' + (x.plantages || 0) + '</td></tr>';
          }).join('') + '</table>' + (s.disque ? '<p>Disque : ' + (s.disque.libre / 1e9).toFixed(1) + ' Go libres sur ' + (s.disque.total / 1e9).toFixed(0) + ' Go.</p>' : '');
      });
    }
  };
  C._vues = VUES;
  C.chercherPartout = function (texte) {
    var n = S.u.norm(texte);
    if (!n) return Promise.resolve([]);
    return Promise.all([S.base.lire ? S.base.lire() : S.base.charger(), C.activite(), C.logiciels()]).then(function (t) {
      var r = [], b = t[0] || {};
      ['chantier', 'client', 'fournisseur', 'personne', 'lieu', 'materiel'].forEach(function (type) {
        (b[type] || []).forEach(function (x) {
          if (S.u.norm([x.nom, x.ville, x.adresse, x.client, x.reference].join(' ')).indexOf(n) >= 0) r.push({titre: x.nom, sous: [x.client, x.ville || x.adresse].filter(Boolean).join(' · '), ou: 'Base commune · ' + type, ouvrir: type === 'chantier' ? function () { C.ficheChantier(x.nom); } : function () { S.emettre('ouvrir', {type: type, id: x.id, nom: x.nom}); }});
        });
      });
      t[1].forEach(function (a) { if (S.u.norm([a.titre, a.chantier].join(' ')).indexOf(n) >= 0) r.push({titre: a.titre, sous: a.chantier || '', ou: a.logiciel + ' · ' + S.u.dateFr(a.quand), ouvrir: function () { C.ouvrirLogiciel(a.logiciel, a.chantier ? {chantier: a.chantier} : {}); }}); });
      t[2].forEach(function (x) { if (S.u.norm(x.nom).indexOf(n) >= 0) r.push({titre: x.nom, sous: 'version ' + x.version, ou: 'Logiciel', ouvrir: function () { C.ouvrirLogiciel(x.nom); }}); });
      (S.recherche.chercher ? S.recherche.chercher(texte, 20) : []).forEach(function (x) { r.push({titre: x.titre, sous: x.sous, ou: S.conf.logiciel + ' · ' + (x.groupe || ''), ouvrir: function () { if (x.ouvrir) x.ouvrir(); else if (x.action) x.action(); }}); });
      return r;
    });
  };

  /* ================= Fenêtre : rangement, panneaux, dispositions, mode chantier ================= */
  var F = {};
  F.ranger = function (ou) {
    var p = pont();
    if (p && p.ranger) return p.ranger(ou);
    if (ou === 'plein' && S.aDom && document.documentElement.requestFullscreen) { if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen().catch(function () {}); }
    return Promise.resolve(false);
  };
  /* Panneau redimensionnable : poignée sur un côté, taille mémorisée par logiciel */
  F.redimensionnable = function (el, opts) {
    if (!S.aDom) return null;
    if (typeof el === 'string') el = document.querySelector(el);
    if (!el || el.querySelector(':scope > .sc-poignee')) return null;
    opts = Object.assign({cote: 'droite', min: 160, max: 700, cle: null}, opts || {});
    var horiz = opts.cote === 'droite' || opts.cote === 'gauche', cle = 'panneau:' + (opts.cle || el.id || el.className || 'p');
    if (getComputedStyle(el).position === 'static') el.style.position = 'relative';
    var h = document.createElement('div');
    h.className = 'sc-poignee sc-p-' + opts.cote; h.title = 'Glisser pour agrandir ou réduire (double-clic : taille d’origine)';
    el.appendChild(h);
    function poser(px) {
      px = Math.max(opts.min, Math.min(opts.max, Math.round(px)));
      var par = el.parentElement, cs = par && getComputedStyle(par);
      if (cs && cs.display.indexOf('grid') >= 0 && horiz) {
        var cols = cs.gridTemplateColumns.split(' '), i = Array.prototype.indexOf.call(par.children, el);
        if (i >= 0 && i < cols.length) { cols[i] = px + 'px'; par.style.gridTemplateColumns = cols.join(' '); }
      }
      if (horiz) { el.style.width = px + 'px'; el.style.flex = '0 0 ' + px + 'px'; el.style.minWidth = px + 'px'; el.style.maxWidth = px + 'px'; }
      else { el.style.height = px + 'px'; el.style.flex = '0 0 ' + px + 'px'; }
      return px;
    }
    var sv = S.stock.lire(cle, null); if (sv) poser(sv);
    h.addEventListener('mousedown', function (ev) {
      ev.preventDefault();
      var r = el.getBoundingClientRect(), x0 = ev.clientX, y0 = ev.clientY, t0 = horiz ? r.width : r.height;
      document.documentElement.classList.add('sc-glisse');
      function bouge(m) { var d = horiz ? m.clientX - x0 : m.clientY - y0; if (opts.cote === 'gauche' || opts.cote === 'haut') d = -d; S.stock.ecrire(cle, poser(t0 + d)); }
      function fin() { document.removeEventListener('mousemove', bouge); document.removeEventListener('mouseup', fin); document.documentElement.classList.remove('sc-glisse'); racine.dispatchEvent(new Event('resize')); }
      document.addEventListener('mousemove', bouge); document.addEventListener('mouseup', fin);
    });
    h.addEventListener('dblclick', function () { S.stock.effacer(cle); el.style.width = el.style.height = el.style.flex = el.style.minWidth = el.style.maxWidth = ''; if (el.parentElement) el.parentElement.style.gridTemplateColumns = ''; racine.dispatchEvent(new Event('resize')); });
    return h;
  };
  /* Panneaux déclarés par le logiciel (conf.panneaux), sinon la barre latérale trouvée seule */
  F.poserPanneaux = function () {
    if (!S.aDom) return 0;
    var l = S.conf.panneaux;
    if (!l) {
      l = [];
      var cands = document.querySelectorAll('aside, nav, [class*="side"], [id*="side"], [class*="menu"], [id*="menu"], [id="nav"]');
      for (var i = 0; i < cands.length; i++) {
        var x = cands[i], r = x.getBoundingClientRect();
        if (x.closest('.sc-panneau') || r.left > 40 || r.width < 120 || r.width > 420 || r.height < racine.innerHeight * 0.6) continue;
        l.push({selecteur: x, cote: 'droite', cle: 'laterale', min: 150, max: 420}); break;
      }
    }
    var n = 0;
    l.forEach(function (x) { if (F.redimensionnable(x.selecteur, x)) n++; });
    return n;
  };
  /* Dispositions : tailles des panneaux, texte, densité, fenêtre — mémorisées sous un nom */
  F.dispositions = function () { return S.stock.lire('dispositions', {}); };
  F.memoriser = function (nom) {
    var p = pont(), t = {};
    S.brut.cles().filter(function (k) { return k.indexOf('socle:panneau:') === 0; }).forEach(function (k) { t[k.slice(6)] = S.stock.lire(k.slice(6)); });
    return Promise.resolve(p && p.bornes ? p.bornes() : null).then(function (b) {
      var d = F.dispositions(); d[nom] = {panneaux: t, confort: S.accessibilite.reglages(), chantier: F.modeChantier(), bornes: b, quand: S.u.maintenant()};
      S.stock.ecrire('dispositions', d); return d[nom];
    });
  };
  F.rappeler = function (nom) {
    var d = F.dispositions()[nom]; if (!d) return false;
    Object.keys(d.panneaux || {}).forEach(function (k) { S.stock.ecrire(k, d.panneaux[k]); });
    if (d.confort) S.accessibilite.regler(d.confort);
    F.modeChantier(!!d.chantier);
    var p = pont(); if (p && p.placer && d.bornes) p.placer(d.bornes);
    document.querySelectorAll('.sc-poignee').forEach(function (h) { h.remove(); });
    F.poserPanneaux();
    return true;
  };
  F.modeChantier = function (actif) {
    if (actif === undefined) return !!S.stock.lire('mode-chantier', false);
    S.stock.ecrire('mode-chantier', !!actif);
    if (S.aDom) document.documentElement.classList.toggle('sc-mode-chantier', !!actif);
    return !!actif;
  };
  F.ouvrirDispositions = function () {
    var d = F.dispositions(), noms = Object.keys(d);
    S.ui.panneau('Fenêtre et dispositions',
      '<h3>Ranger la fenêtre</h3><div class="sc-rangement">' + [['hg', '◰'], ['haut', '⬒'], ['hd', '◳'], ['gauche', '◧'], ['grand', '⬛'], ['droite', '◨'], ['bg', '◱'], ['bas', '⬓'], ['bd', '◲']].map(function (x) { return '<button class="sc-btn" data-r="' + x[0] + '" title="' + x[0] + '">' + x[1] + '</button>'; }).join('') + '</div>' +
      '<p class="sc-note">Raccourcis : Ctrl+Alt+← → ↑ ↓ (moitiés), Ctrl+Alt+Entrée (grand), Ctrl+Alt+F (plein écran). Les bords des panneaux se tirent à la souris.</p>' +
      '<p><label><input type="checkbox" class="sc-mc"' + (F.modeChantier() ? ' checked' : '') + '> Mode chantier : gros boutons, grand texte (Ctrl+Alt+M)</label></p>' +
      '<h3>Mes dispositions</h3>' + (noms.length ? '<table class="sc-table">' + noms.map(function (n) { return '<tr><td>' + e(n) + '</td><td>' + e(S.u.dateFr(d[n].quand)) + '</td><td><button class="sc-btn sc-prim" data-a="' + e(n) + '">Rappeler</button> <button class="sc-lien" data-s="' + e(n) + '">Supprimer</button></td></tr>'; }).join('') + '</table>' : '<p class="sc-vide">Aucune disposition mémorisée.</p>') +
      '<p class="sc-form"><input class="sc-dn" placeholder="Nom (ex. : bureau, chantier, 2 écrans)"> <button class="sc-btn sc-dm">Mémoriser la disposition actuelle</button></p>' +
      '<p><button class="sc-btn sc-raz">Remettre les panneaux à leur taille d’origine</button></p>',
      {apres: function (p) {
        p.querySelectorAll('[data-r]').forEach(function (b) { b.onclick = function () { F.ranger(b.dataset.r); }; });
        p.querySelector('.sc-mc').onchange = function (ev) { F.modeChantier(ev.target.checked); };
        p.querySelectorAll('[data-a]').forEach(function (b) { b.onclick = function () { F.rappeler(b.dataset.a); S.notifications.toast('Disposition « ' + b.dataset.a + ' » rappelée', 'ok'); }; });
        p.querySelectorAll('[data-s]').forEach(function (b) { b.onclick = function () { var x = F.dispositions(); delete x[b.dataset.s]; S.stock.ecrire('dispositions', x); F.ouvrirDispositions(); }; });
        p.querySelector('.sc-dm').onclick = function () { var n = p.querySelector('.sc-dn').value.trim() || 'Ma disposition'; F.memoriser(n).then(function () { F.ouvrirDispositions(); S.notifications.toast('Disposition « ' + n + ' » mémorisée', 'ok'); }); };
        p.querySelector('.sc-raz').onclick = function () { S.brut.cles().filter(function (k) { return k.indexOf('socle:panneau:') === 0; }).forEach(S.brut.del); racine.location.reload(); };
      }});
  };

  /* Bouton « ? Pourquoi » : tout élément data-pourquoi="explication" */
  function poserPourquoi(rac) {
    (rac || document).querySelectorAll('[data-pourquoi]:not([data-pq])').forEach(function (x) {
      x.setAttribute('data-pq', '1');
      var b = document.createElement('button'); b.type = 'button'; b.className = 'sc-pourquoi'; b.textContent = '?'; b.title = 'Pourquoi ce résultat ?';
      b.onclick = function (ev) { ev.stopPropagation(); S.ui.panneau('Pourquoi ?', '<p>' + e(x.getAttribute('data-pourquoi')).replace(/\n/g, '<br>') + '</p>'); };
      x.appendChild(b);
    });
  }

  /* ================= Démarrage ================= */
  C._init = function () {
    surveillerStock();
    C.relireReglages().then(function (a) { if (!a && C.partage()) C.lire('reglages-communs.json', null).then(function (r) { if (!r) C.envoyerReglages(); }); });
    C.inscrire();
    S.sur('sauvegarde', function () { C.inscrire(); });
    S.sur('plantage', function () { C.inscrire(); });
    var dernNote = 0;
    S.sur('modification', function () { if (Date.now() - dernNote > 10 * 60e3) { dernNote = Date.now(); C.noter({type: 'modification', titre: 'Travail dans ' + S.conf.logiciel}); } });
    C.appliquerNiveau();
    if (!S.aDom) return;
    F.modeChantier(F.modeChantier());
    var fleches = {ArrowLeft: 'gauche', ArrowRight: 'droite', ArrowUp: 'haut', ArrowDown: 'bas', Enter: 'grand'};
    Object.keys(fleches).forEach(function (k) { S.raccourci('Ctrl+Alt+' + k, 'Fenêtre : ' + fleches[k], function () { F.ranger(fleches[k]); }); });
    S.raccourci('Ctrl+Alt+F', 'Plein écran', function () { F.ranger('plein'); });
    S.raccourci('Ctrl+Alt+M', 'Mode chantier (gros boutons)', function () { var m = F.modeChantier(!F.modeChantier()); S.notifications.toast(m ? 'Mode chantier' : 'Mode bureau', 'info'); });
    S.raccourci('Ctrl+Maj+K', 'Le Carrefour', function () { C.ouvrir(); });
    /* Ctrl+Maj+1…9 (touche physique, clavier AZERTY ou QWERTY ; Ctrl aussi sur Mac pour ne pas gêner Cmd+Maj+3/4/5) */
    document.addEventListener('keydown', function (ev) {
      var m = /^Digit([1-9])$/.exec(ev.code || '');
      if (!m || !ev.ctrlKey || !ev.shiftKey || ev.altKey) return;
      ev.preventDefault();
      var f = C.favoris()[+m[1] - 1]; if (f) C.ouvrirLogiciel(f); else C.ouvrir('logiciels');
    });
    S.recherche.commande('Le Carrefour : tous mes logiciels', function () { C.ouvrir(); }, 'Ctrl+Maj+K');
    S.recherche.commande('Reprendre là où j’en étais (autres logiciels)', function () { C.ouvrir('activite'); });
    S.recherche.commande('Chercher dans tous les logiciels', function () { C.ouvrir('chercher'); });
    S.recherche.commande('Presse-papiers chantier', C.ouvrirPresse);
    S.recherche.commande('Copier la sélection dans le presse-papiers chantier', function () { var t = String(racine.getSelection ? racine.getSelection() : ''); if (!t.trim()) return S.notifications.toast('Sélectionnez d’abord un texte', 'info'); C.copier({type: 'texte', titre: t.slice(0, 40), texte: t}); });
    S.recherche.commande('Quoi de neuf', function () { C.montrerNouveautes(true); });
    S.recherche.commande('Prochainement et mon idée', C.ouvrirProchainement);
    S.recherche.commande('Mon idée pour la prochaine version', C.ouvrirProchainement);
    S.recherche.commande('Fenêtre et dispositions (ranger, mode chantier)', F.ouvrirDispositions);
    S.recherche.commande('Santé de tous les logiciels', function () { C.ouvrir('sante'); });
    S.recherche.source('Logiciels', function () {
      return (C._cacheLog || []).filter(function (x) { return x.nom !== S.conf.logiciel; }).map(function (x) { return {titre: 'Ouvrir ' + x.nom, sous: 'version ' + x.version, ouvrir: function () { C.ouvrirLogiciel(x.nom); }}; });
    });
    C.logiciels().then(function (l) { C._cacheLog = l; });
    var etape = function () {
      C.relireReglages(); C.lireDemandes(); C.relever().then(function (n) { if (n) S.notifications.toast(n + ' envoi(s) reçu(s) d’un autre logiciel', 'ok'); });
      C.logiciels().then(function (l) { C._cacheLog = l; });
    };
    racine.addEventListener('focus', etape);
    setInterval(etape, 20000);
    setTimeout(function () {
      etape();
      F.poserPanneaux();
      new MutationObserver(function (m) { if (m.some(function (x) { return x.addedNodes.length; })) poserPourquoi(); }).observe(document.body, {childList: true, subtree: true});
      poserPourquoi();
      if (!C.montrerNouveautes() && S.stock.lire('astuces', true) !== false && S.stock.lire('astuce-jour', '') !== S.u.jour()) {
        S.stock.ecrire('astuce-jour', S.u.jour());
        S.notifications.toast('💡 ' + C.astuceDuJour(), 'info');
      }
    }, 2500);
  };

  S.carrefour = C;
  S.fenetre = F;
})(typeof window !== 'undefined' ? window : globalThis);
