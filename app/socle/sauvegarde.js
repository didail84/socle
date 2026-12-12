/*
 * Socle 2.0 — Sauvegarde automatique et restauration en un clic. Point 1 (+ 12, 57).
 *
 *  - une copie par jour (14 jours gardés), une toutes les 30 min s'il y a eu
 *    des modifications (10 gardées), une avant chaque mise à jour (5 gardées),
 *    les copies manuelles (20 gardées) ;
 *  - dans l'appli installée : fichiers dans Documents/Didail/Sauvegardes/<logiciel>,
 *    plus une copie dans un 2e dossier au choix (NAS, Google Drive…) ;
 *  - dans la page Claude : copies dans le navigateur (les 5 dernières) ;
 *  - export / import d'un fichier JSON (format ouvert), chiffré si on donne un mot de passe ;
 *  - avant de restaurer, l'état actuel est lui-même sauvegardé (on peut revenir en arrière).
 */
(function (racine) {
  'use strict';
  var S = racine.Socle;
  var GARDER = {jour: 14, auto: 10, 'avant-maj': 5, manuelle: 20, 'avant-restauration': 5, import: 5};
  var FORMAT = 'didail-sauvegarde';

  var B = {_modifie: false};

  /* ---------- Où écrire ---------- */
  function pont() { return S.conf.pont; }
  var navigateur = {
    lister: async function () { return S.stock.lire('instantanes', []).map(function (x) { return x.meta; }); },
    ecrire: async function (meta, texte) {
      var l = S.stock.lire('instantanes', []);
      l.unshift({meta: meta, texte: texte});
      while (l.length > 5) l.pop();
      while (l.length && !S.stock.ecrire('instantanes', l)) l.pop(); /* stockage plein : on garde moins */
    },
    lire: async function (id) { var x = S.stock.lire('instantanes', []).find(function (y) { return y.meta.id === id; }); return x ? x.texte : null; },
    supprimer: async function (id) { S.stock.ecrire('instantanes', S.stock.lire('instantanes', []).filter(function (y) { return y.meta.id !== id; })); }
  };
  var disque = {
    lister: async function () { return (await pont().listerSauvegardes(S.conf.logiciel)) || []; },
    ecrire: async function (meta, texte) {
      await pont().ecrireSauvegarde(S.conf.logiciel, meta.fichier, texte, JSON.stringify(meta));
      var dossier2 = S.stock.lire('sauvegarde-dossier2', '');
      if (dossier2 && pont().copierVers) {
        try { await pont().copierVers(dossier2, S.conf.logiciel, meta.fichier, texte); }
        catch (e) { if (S.notifications) S.notifications.ajouter('Copie de sauvegarde impossible vers ' + dossier2, 'warn'); }
      }
    },
    lire: async function (id) { return pont().lireSauvegarde(S.conf.logiciel, id); },
    supprimer: async function (id) { return pont().supprimerSauvegarde(S.conf.logiciel, id); }
  };
  function cible() { return pont() && pont().ecrireSauvegarde ? disque : navigateur; }
  B._cible = cible;

  /* ---------- Instantané ---------- */
  B.instantane = function (raison) {
    var donnees = {};
    S.clesDonnees().forEach(function (k) { donnees[k] = S.brut.get(k); });
    var d = new Date();
    var id = d.toISOString().replace(/[:.]/g, '-').slice(0, 19) + '-' + (raison || 'manuelle');
    return {
      format: FORMAT, socle: S.version,
      meta: {id: id, fichier: id + '.json', logiciel: S.conf.logiciel, version: S.conf.version, raison: raison || 'manuelle',
        date: d.toISOString(), cles: Object.keys(donnees).length, profil: S.profils && S.profils.actif() ? S.profils.actif().nom : ''},
      donnees: donnees
    };
  };

  /* (3.3) Données hors du stockage habituel (IndexedDB…) : S.conf.extras = {nom: {lire: async () => valeur, ecrire: async (valeur) => …}} */
  B._lireExtras = async function () {
    var x = S.conf.extras, r = {}, n = 0;
    if (!x) return null;
    for (var k in x) { try { var v = await x[k].lire(); if (v !== undefined) { r[k] = v; n++; } } catch (e) { if (S.plantages) S.plantages.noter(e, 'sauvegarde ' + k); } }
    return n ? r : null;
  };
  /* Raccourci : inclure tout un magasin IndexedDB (clé → valeur) dans les sauvegardes */
  B.extraIndexedDB = function (nomBase, magasin) {
    function ouvrir() { return new Promise(function (ok, ko) { var r = indexedDB.open(nomBase); r.onupgradeneeded = function () { if (!r.result.objectStoreNames.contains(magasin)) r.result.createObjectStore(magasin); }; r.onsuccess = function () { ok(r.result); }; r.onerror = function () { ko(r.error); }; }); }
    return {
      lire: function () {
        if (typeof indexedDB === 'undefined') return Promise.resolve(undefined);
        return ouvrir().then(function (db) { return new Promise(function (ok, ko) {
          if (!db.objectStoreNames.contains(magasin)) { db.close(); return ok(undefined); }
          var t = db.transaction(magasin, 'readonly'), st = t.objectStore(magasin), out = {}, cur = st.openCursor();
          cur.onsuccess = function () { var c = cur.result; if (c) { out[String(c.key)] = c.value; c.continue(); } };
          t.oncomplete = function () { db.close(); ok(Object.keys(out).length ? out : undefined); }; t.onerror = function () { db.close(); ko(t.error); };
        }); });
      },
      ecrire: function (valeurs) {
        if (typeof indexedDB === 'undefined' || !valeurs) return Promise.resolve();
        return ouvrir().then(function (db) { return new Promise(function (ok, ko) {
          var t = db.transaction(magasin, 'readwrite'), st = t.objectStore(magasin);
          st.clear(); Object.keys(valeurs).forEach(function (k) { st.put(valeurs[k], k); });
          t.oncomplete = function () { db.close(); ok(); }; t.onerror = function () { db.close(); ko(t.error); };
        }); });
      }
    };
  };
  B._ecrireExtras = async function (extras) {
    var x = S.conf.extras;
    if (!x || !extras) return;
    for (var k in extras) if (x[k] && x[k].ecrire) await x[k].ecrire(extras[k]);
  };
  B.sauvegarder = async function (raison) {
    var inst = B.instantane(raison);
    var ex = await B._lireExtras();
    if (ex) { inst.extras = ex; inst.meta.extras = Object.keys(ex); }
    var texte = JSON.stringify(inst);
    inst.meta.taille = texte.length;
    await cible().ecrire(inst.meta, texte);
    B._modifie = false;
    S.stock.ecrire('derniere-sauvegarde', inst.meta);
    await B.rotation();
    S.emettre('sauvegarde', inst.meta);
    return inst.meta;
  };

  B.liste = async function () {
    var l = await cible().lister();
    return l.sort(function (a, b) { return a.date < b.date ? 1 : -1; });
  };

  B.rotation = async function () {
    var l = await B.liste(), comptes = {};
    for (var i = 0; i < l.length; i++) {
      var r = l[i].raison; comptes[r] = (comptes[r] || 0) + 1;
      if (comptes[r] > (GARDER[r] || 10)) await cible().supprimer(l[i].id);
    }
  };

  /* Remet les données d'un instantané (texte JSON) */
  B._appliquer = function (inst) {
    if (!inst || inst.format !== FORMAT || !inst.donnees) throw new Error('Ce fichier n’est pas une sauvegarde reconnue');
    if (inst.meta && inst.meta.logiciel && inst.meta.logiciel !== S.conf.logiciel)
      throw new Error('Cette sauvegarde vient de « ' + inst.meta.logiciel + ' », pas de « ' + S.conf.logiciel + ' »');
    var H = S.historique; if (H) H._enCours = true;
    try {
      S.clesDonnees().forEach(function (k) { if (!(k in inst.donnees)) S.brut.del(k); });
      Object.keys(inst.donnees).forEach(function (k) { if (inst.donnees[k] != null) S.brut.set(k, inst.donnees[k]); });
    } finally { if (H) H._enCours = false; }
    if (inst.meta && inst.meta.version && inst.meta.version !== S.conf.version)
      S.emettre('migration', {de: inst.meta.version, vers: S.conf.version, source: 'restauration'});
    S.emettre('donnees-restaurees', {sauvegarde: inst.meta});
  };

  B.restaurer = async function (id) {
    var texte = await cible().lire(id);
    if (!texte) throw new Error('Sauvegarde introuvable');
    await B.sauvegarder('avant-restauration');
    var inst = JSON.parse(texte);
    B._appliquer(inst);
    await B._ecrireExtras(inst.extras);
    if (typeof S.conf.recharger === 'function') S.conf.recharger(); else if (S.aDom) racine.location.reload();
    return true;
  };

  /* ---------- Fichier à emporter (format ouvert) ---------- */
  B.exporterTexte = async function (motDePasse) {
    var inst = B.instantane('export');
    var ex = await B._lireExtras();
    if (ex) { inst.extras = ex; inst.meta.extras = Object.keys(ex); }
    if (motDePasse) {
      var p = await S.securite.chiffrer(JSON.stringify(inst), motDePasse);
      p.format = FORMAT; p.meta = inst.meta;
      return JSON.stringify(p);
    }
    return JSON.stringify(inst, null, 1);
  };
  B.importerTexte = async function (texte, motDePasse) {
    var o = JSON.parse(texte);
    if (o.chiffre) {
      if (!motDePasse) { var e = new Error('Fichier chiffré : mot de passe nécessaire'); e.motDePasse = true; throw e; }
      o = JSON.parse(await S.securite.dechiffrer(o, motDePasse));
    }
    await B.sauvegarder('avant-restauration');
    B._appliquer(o);
    await B._ecrireExtras(o.extras);
    return o.meta;
  };
  B.exporterFichier = async function (motDePasse) {
    var t = await B.exporterTexte(motDePasse);
    var nom = S.conf.logiciel.replace(/[^\w-]+/g, '_') + '-sauvegarde-' + S.u.jour() + (motDePasse ? '-chiffree' : '') + '.json';
    if (S.exports) S.exports.telecharger(nom, t, 'application/json');
    return nom;
  };

  /* ---------- Automatique ---------- */
  B.automatique = async function () {
    var d = S.stock.lire('derniere-sauvegarde', null);
    var derniereVersion = S.stock.lire('version-lancee', null);
    if (derniereVersion && derniereVersion !== S.conf.version && S.clesDonnees().length) {
      await B.sauvegarder('avant-maj');
      S.emettre('migration', {de: derniereVersion, vers: S.conf.version, source: 'mise à jour'});
    }
    S.stock.ecrire('version-lancee', S.conf.version);
    var l = await B.liste();
    var aujourdHui = S.u.jour();
    if (S.clesDonnees().length && !l.some(function (x) { return x.raison === 'jour' && x.date.slice(0, 10) === aujourdHui; }))
      await B.sauvegarder('jour');
    return d;
  };

  B._init = function () {
    S.sur('modification', function () { B._modifie = true; });
    if (!S.aDom) return;
    setTimeout(function () { B.automatique().catch(function (e) { S.plantages && S.plantages.noter(e, 'sauvegarde auto'); }); }, 3000);
    setInterval(function () { if (B._modifie) B.sauvegarder('auto').catch(function () {}); }, 30 * 60000);
    racine.addEventListener('beforeunload', function () { if (B._modifie && cible() === navigateur) { try { B.sauvegarder('auto'); } catch (e) { /* rien */ } } });
    S.raccourci('Ctrl+Maj+S', 'Sauvegarder maintenant', function () {
      B.sauvegarder('manuelle').then(function () { S.notifications && S.notifications.toast('Sauvegarde faite', 'ok'); });
    });
  };

  S.sauvegarde = B;
})(typeof window !== 'undefined' ? window : globalThis);
