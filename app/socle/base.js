/*
 * Socle 2.0 — Base commune à tous les logiciels, liens entre logiciels,
 * détection des doublons. Points 4, 19 et 20.
 *
 * La base commune (clients, chantiers, personnes, lieux, fournisseurs) est un seul
 * fichier partagé : Documents/Didail/base-commune.json (appli installée).
 * Un client saisi dans PhytoQuant apparaît donc dans Berge & Bois, Pointage, Devis…
 * Dans la page Claude, elle vit dans le navigateur (et voyage avec la sauvegarde).
 *
 * Liens : didail://<logiciel>/<type>/<id>  (ex. didail://phytoquant/chantier/apt-raille)
 */
(function (racine) {
  'use strict';
  var S = racine.Socle;
  var TYPES = ['client', 'chantier', 'personne', 'lieu', 'fournisseur', 'materiel'];
  var D = {TYPES: TYPES, _cache: null};

  /* ---------- Distance d'édition (fautes de frappe) ---------- */
  D.distance = function (a, b) {
    a = a || ''; b = b || '';
    if (a === b) return 0;
    var m = a.length, n = b.length, prec = [], cour, i, j;
    for (j = 0; j <= n; j++) prec[j] = j;
    for (i = 1; i <= m; i++) {
      cour = [i];
      for (j = 1; j <= n; j++) cour[j] = Math.min(prec[j] + 1, cour[j - 1] + 1, prec[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      prec = cour;
    }
    return prec[n];
  };
  /* Ressemblance de 0 à 1 */
  D.ressemblance = function (a, b) {
    var x = S.u.norm(a), y = S.u.norm(b);
    if (!x || !y) return 0;
    if (x === y) return 1;
    /* mêmes mots dans un autre ordre : « Dupont Jean » = « Jean Dupont » */
    if (x.split(' ').sort().join(' ') === y.split(' ').sort().join(' ')) return 0.98;
    return 1 - D.distance(x, y) / Math.max(x.length, y.length);
  };
  function telNorm(t) { var d = String(t || '').replace(/\D/g, ''); return d.replace(/^33/, '0').slice(-10); }

  /* Doublons probables dans une liste d'objets : renvoie des paires {a, b, note, raison} */
  D.doublons = function (liste, champs, seuil) {
    champs = champs || ['nom'];
    seuil = seuil || 0.85;
    var t = [];
    for (var i = 0; i < liste.length; i++) {
      for (var j = i + 1; j < liste.length; j++) {
        var a = liste[i], b = liste[j], raison = '', note = 0;
        if (a.email && b.email && S.u.norm(a.email) === S.u.norm(b.email)) { note = 1; raison = 'même e-mail'; }
        else if (a.tel && b.tel && telNorm(a.tel).length === 10 && telNorm(a.tel) === telNorm(b.tel)) { note = 1; raison = 'même téléphone'; }
        else {
          note = champs.reduce(function (acc, c) { return acc + D.ressemblance(a[c], b[c]); }, 0) / champs.length;
          raison = 'noms très proches';
        }
        if (note >= seuil) t.push({a: a, b: b, note: Math.round(note * 100) / 100, raison: raison});
      }
    }
    return t.sort(function (p, q) { return q.note - p.note; });
  };

  /* ---------- Base commune ---------- */
  function vide() { var o = {version: 1, maj: S.u.maintenant()}; TYPES.forEach(function (t) { o[t] = []; }); return o; }
  D.charger = async function () {
    var p = S.conf.pont, b = null;
    if (p && p.lireBase) { try { var txt = await p.lireBase(); b = txt ? JSON.parse(txt) : null; } catch (e) { b = null; } }
    else b = S.stock.lire('base-commune', null);
    D._cache = b || vide();
    TYPES.forEach(function (t) { if (!D._cache[t]) D._cache[t] = []; });
    return D._cache;
  };
  async function enregistrer() {
    D._cache.maj = S.u.maintenant();
    var p = S.conf.pont;
    if (p && p.ecrireBase) await p.ecrireBase(JSON.stringify(D._cache, null, 1));
    else S.stock.ecrire('base-commune', D._cache);
    S.emettre('base', D._cache);
  }
  D.liste = async function (type) { if (!D._cache) await D.charger(); return D._cache[type] || []; };
  /* Ajoute ou met à jour ; signale les doublons probables au lieu de créer un double */
  D.enregistrer = async function (type, objet, forcer) {
    if (TYPES.indexOf(type) < 0) throw new Error('Type inconnu : ' + type);
    if (!D._cache) await D.charger();
    var l = D._cache[type];
    if (objet.id) {
      var i = l.findIndex(function (x) { return x.id === objet.id; });
      if (i >= 0) { l[i] = Object.assign({}, l[i], objet, {modifie: S.u.maintenant(), par: S.conf.logiciel}); await enregistrer(); return {objet: l[i]}; }
    }
    if (!forcer) {
      var dbl = D.doublons(l.concat([Object.assign({id: '__nouveau'}, objet)]), ['nom']).filter(function (p) { return p.a.id === '__nouveau' || p.b.id === '__nouveau'; });
      if (dbl.length) return {doublon: dbl.map(function (p) { return p.a.id === '__nouveau' ? p.b : p.a; }), raison: dbl[0].raison};
    }
    var o = Object.assign({id: objet.id || S.u.id()}, objet, {cree: S.u.maintenant(), par: S.conf.logiciel});
    l.push(o); await enregistrer();
    return {objet: o};
  };
  D.supprimer = async function (type, id) {
    if (!D._cache) await D.charger();
    var l = D._cache[type], i = l.findIndex(function (x) { return x.id === id; });
    if (i < 0) return false;
    var o = l.splice(i, 1)[0];
    await enregistrer();
    if (S.corbeille) S.corbeille.jeter('base:' + type, o, o.nom || type, function (obj) { D.enregistrer(type, obj, true); });
    return true;
  };
  /* Fusionne b dans a (doublon confirmé) */
  D.fusionner = async function (type, idGarde, idRetire) {
    if (!D._cache) await D.charger();
    var l = D._cache[type];
    var a = l.find(function (x) { return x.id === idGarde; }), b = l.find(function (x) { return x.id === idRetire; });
    if (!a || !b) return null;
    Object.keys(b).forEach(function (k) { if (a[k] == null || a[k] === '') a[k] = b[k]; });
    a.alias = (a.alias || []).concat([b.nom]).filter(Boolean);
    D._cache[type] = l.filter(function (x) { return x.id !== idRetire; });
    await enregistrer();
    S.emettre('fusion', {type: type, garde: idGarde, retire: idRetire});
    return a;
  };

  /* ---------- Liens entre logiciels ---------- */
  D.lien = function (logiciel, type, id) { return 'didail://' + encodeURIComponent(logiciel) + '/' + encodeURIComponent(type) + '/' + encodeURIComponent(id); };
  D.lireLien = function (url) {
    var m = /^didail:\/\/([^/]+)\/([^/]+)\/(.+)$/.exec(String(url || ''));
    return m ? {logiciel: decodeURIComponent(m[1]), type: decodeURIComponent(m[2]), id: decodeURIComponent(m[3])} : null;
  };
  D.ouvrir = function (logiciel, type, id) {
    var url = D.lien(logiciel, type, id), p = S.conf.pont;
    if (p && p.ouvrirLien) return p.ouvrirLien(url);
    if (S.notifications) S.notifications.toast('Ouvrez ' + logiciel + ' pour voir cet élément (liens directs dans l’appli installée)', 'info');
    return false;
  };
  D._init = function () {
    var p = S.conf.pont;
    if (p && p.surLien) p.surLien(function (url) { var l = D.lireLien(url); if (l) S.emettre('ouvrir', l); });
    if (S.recherche) S.recherche.source('Base commune', function () {
      if (!D._cache) return [];
      var t = [];
      TYPES.forEach(function (ty) { D._cache[ty].forEach(function (o) { t.push({titre: o.nom || o.id, sous: ty + (o.ville ? ' · ' + o.ville : ''), mots: (o.alias || []).join(' '), type: ty, id: o.id, ouvrir: function () { S.emettre('ouvrir', {type: ty, id: o.id}); }}); }); });
      return t;
    });
    D.charger().catch(function () {});
  };

  S.base = D;
})(typeof window !== 'undefined' ? window : globalThis);
