/*
 * Socle 3.0 — noyau commun (didail84/socle)
 * ------------------------------------------------------------------
 * Chargé en premier. Les autres modules (sauvegarde.js, historique.js…)
 * s'y accrochent. Fonctionne dans l'appli installée, la page Claude
 * et sous Node (banc d'essai).
 *
 * Dans un logiciel :
 *   Socle.init({logiciel:'Berge & Bois', version:'1.3.0', suite:'chantier',
 *               cles:['sb_projets','sb_reglages'], depot:'didail84/berge-et-bois'});
 */
(function (racine) {
  'use strict';

  var SUITES = {
    chantier: {nom: 'Chantier', couleur: '#1F7A52'},
    trail: {nom: 'Trail', couleur: '#C2571A'},
    famille: {nom: 'Famille', couleur: '#2C5DA8'},
    savoirs: {nom: 'Savoirs', couleur: '#6A45A8'}
  };

  var S = racine.Socle || {};
  S.version = '3.4.1';
  S.SUITES = SUITES;
  S.conf = S.conf || {logiciel: 'Logiciel', version: '0.0.0', suite: 'chantier', cles: [], prefixe: '', depot: '', pont: null};
  S.aDom = typeof document !== 'undefined' && typeof window !== 'undefined';

  /* ---------- Stockage (localStorage, ou mémoire sous Node) ---------- */
  var memoire = {};
  var ls = null;
  try { ls = racine.localStorage || null; if (ls) { ls.setItem('__socle', '1'); ls.removeItem('__socle'); } } catch (e) { ls = null; }
  var brut = {
    get: function (k) { return ls ? ls.getItem(k) : (k in memoire ? memoire[k] : null); },
    set: function (k, v) { if (ls) S._setItemOrig ? S._setItemOrig.call(ls, k, v) : ls.setItem(k, v); else memoire[k] = String(v); },
    del: function (k) { if (ls) ls.removeItem(k); else delete memoire[k]; },
    cles: function () {
      if (!ls) return Object.keys(memoire);
      var t = []; for (var i = 0; i < ls.length; i++) t.push(ls.key(i)); return t;
    }
  };
  S.brut = brut;
  S.stock = {
    lire: function (cle, defaut) {
      try { var v = brut.get('socle:' + cle); return v == null ? defaut : JSON.parse(v); } catch (e) { return defaut; }
    },
    ecrire: function (cle, val) {
      try { brut.set('socle:' + cle, JSON.stringify(val)); return true; } catch (e) { S.emettre('stockage-plein', {cle: cle}); return false; }
    },
    effacer: function (cle) { brut.del('socle:' + cle); }
  };
  /* Remplace le stockage mémoire (tests) */
  S._reinitMemoire = function () { memoire = {}; };

  /* ---------- Événements ---------- */
  var abonnes = {};
  S.sur = function (nom, fn) { (abonnes[nom] = abonnes[nom] || []).push(fn); return function () { abonnes[nom] = (abonnes[nom] || []).filter(function (f) { return f !== fn; }); }; };
  S.emettre = function (nom, donnees) {
    (abonnes[nom] || []).slice().forEach(function (fn) { try { fn(donnees); } catch (e) { if (S.plantages) S.plantages.noter(e, 'événement ' + nom); } });
  };

  /* ---------- Utilitaires ---------- */
  S.u = {
    id: function () { return Date.now().toString(36) + Math.random().toString(36).slice(2, 8); },
    maintenant: function () { return new Date().toISOString(); },
    jour: function (d) { return (d ? new Date(d) : new Date()).toISOString().slice(0, 10); },
    esc: function (s) {
      return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return {'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]; });
    },
    /* minuscules, sans accents ni ponctuation : « Étang d'Apt » → « etang d apt » */
    norm: function (s) {
      return String(s == null ? '' : s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
    },
    copie: function (o) { return o == null ? o : JSON.parse(JSON.stringify(o)); },
    taille: function (str) { return str ? str.length * 2 : 0; },
    dateFr: function (iso) {
      try { return new Date(iso).toLocaleString('fr-FR', {dateStyle: 'short', timeStyle: 'short'}); } catch (e) { return iso; }
    }
  };

  /* Clés de données du logiciel (celles qu'on sauvegarde / historise) */
  S.estCleDonnees = function (k) {
    if (!k || k.indexOf('socle:') === 0 || k.indexOf('qualite-') === 0) return false;
    if (S.conf.cles && S.conf.cles.indexOf(k) >= 0) return true;
    return !!(S.conf.prefixe && k.indexOf(S.conf.prefixe) === 0);
  };
  S.clesDonnees = function () { return brut.cles().filter(S.estCleDonnees).sort(); };

  /* ---------- Raccourcis clavier ---------- */
  S.raccourcis = [];
  S.raccourci = function (combo, libelle, action) {
    S.raccourcis = S.raccourcis.filter(function (r) { return r.combo !== combo; });
    S.raccourcis.push({combo: combo, libelle: libelle, action: action});
  };
  S.comboDe = function (ev) {
    var t = [];
    if (ev.ctrlKey || ev.metaKey) t.push('Ctrl');
    if (ev.shiftKey) t.push('Maj');
    if (ev.altKey) t.push('Alt');
    var k = ev.key && ev.key.length === 1 ? ev.key.toUpperCase() : ev.key;
    t.push(k);
    return t.join('+');
  };

  /* ---------- Interface : petits composants partagés ---------- */
  S.ui = S.ui || {};
  S.ui.el = function (html) { var d = document.createElement('div'); d.innerHTML = html.trim(); return d.firstChild; };
  /* Panneau latéral droit (même place que le panneau de détail) */
  S.ui.panneau = function (titre, contenuHtml, opts) {
    opts = opts || {};
    S.ui.fermerPanneau();
    var p = S.ui.el('<aside class="sc-panneau" role="dialog" aria-label="' + S.u.esc(titre) + '">' +
      '<header><h2>' + S.u.esc(titre) + '</h2><button class="sc-x" title="Fermer (Échap)">✕</button></header>' +
      '<div class="sc-corps"></div></aside>');
    p.querySelector('.sc-corps').innerHTML = contenuHtml;
    p.querySelector('.sc-x').onclick = S.ui.fermerPanneau;
    document.body.appendChild(p);
    if (opts.apres) opts.apres(p);
    return p;
  };
  S.ui.fermerPanneau = function () { var a = document.querySelector('.sc-panneau'); if (a) a.remove(); };
  S.ui.confirmer = function (message, ok) {
    var f = S.ui.el('<div class="sc-voile"><div class="sc-boite"><p></p><div class="sc-actions">' +
      '<button class="sc-btn">Annuler</button><button class="sc-btn sc-prim">Confirmer</button></div></div></div>');
    f.querySelector('p').textContent = message;
    var b = f.querySelectorAll('button');
    b[0].onclick = function () { f.remove(); };
    b[1].onclick = function () { f.remove(); ok(); };
    document.body.appendChild(f);
    b[1].focus();
  };

  /* ---------- Démarrage ---------- */
  S.init = function (conf) {
    Object.keys(conf || {}).forEach(function (k) { S.conf[k] = conf[k]; });
    var suite = SUITES[S.conf.suite] || SUITES.chantier;
    S.conf.couleur = S.conf.couleur || suite.couleur;
    if (!S.conf.pont && S.aDom) {
      /* pont Electron exposé par preload.js (voir electron/preload-socle.js) */
      S.conf.pont = racine.socleDisque || null;
    }
    S._debut = S._debut || Date.now();
    var modules = ['plantages', 'traduction', 'accessibilite', 'profils', 'securite', 'historique', 'corbeille',
      'sauvegarde', 'horsligne', 'notifications', 'recherche', 'favoris', 'usage', 'badges', 'aide', 'ia', 'base', 'demo', 'perf', 'voix', 'carrefour', 'partage', 'sources', 'mention'];
    modules.forEach(function (m) {
      if (S[m] && typeof S[m]._init === 'function') {
        try { S[m]._init(); } catch (e) { if (S.plantages) S.plantages.noter(e, 'démarrage ' + m); }
      }
    });
    if (S.aDom) {
      document.documentElement.style.setProperty('--sc-accent', S.conf.couleur);
      document.addEventListener('keydown', function (ev) {
        var c = S.comboDe(ev);
        for (var i = 0; i < S.raccourcis.length; i++) {
          if (S.raccourcis[i].combo === c) { ev.preventDefault(); S.raccourcis[i].action(ev); return; }
        }
        if (ev.key === 'Escape') S.ui.fermerPanneau();
      });
    }
    S.pret = true;
    S.emettre('pret', S.conf);
    if (S.perf) S.perf.marquer('socle prêt');
    return S;
  };

  racine.Socle = S;
  if (typeof module !== 'undefined' && module.exports) module.exports = S;
})(typeof window !== 'undefined' ? window : globalThis);
