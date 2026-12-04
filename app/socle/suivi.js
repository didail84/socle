/*
 * Socle 2.0 — Hors connexion d'abord (file d'attente), statistiques d'usage locales,
 * rapports de plantage, performances (démarrage, listes longues), mode démo
 * (données fictives / anonymisées), dictée et commandes vocales.
 * Points 2, 10, 15, 27, 53, 54, 59.
 */
(function (racine) {
  'use strict';
  var S = racine.Socle;

  /* ---------- Hors ligne ---------- */
  var O = {_rejoueurs: {}};
  O.enLigne = function () { return !(racine.navigator && racine.navigator.onLine === false); };
  /* Une action qui a besoin d'Internet : faite tout de suite si possible, sinon gardée et rejouée au retour du réseau */
  O.quandRejouer = function (type, fn) { O._rejoueurs[type] = fn; };
  O.faire = async function (type, donnees) {
    if (O.enLigne() && O._rejoueurs[type]) {
      try { return await O._rejoueurs[type](donnees); } catch (e) { if (O.enLigne()) throw e; }
    }
    var f = S.stock.lire('file-attente', []);
    f.push({id: S.u.id(), type: type, donnees: donnees, quand: S.u.maintenant()});
    S.stock.ecrire('file-attente', f);
    S.emettre('file-attente', f.length);
    return {enAttente: true};
  };
  O.enAttente = function () { return S.stock.lire('file-attente', []); };
  O.rejouer = async function () {
    var f = O.enAttente(), restants = [], faits = 0;
    for (var i = 0; i < f.length; i++) {
      var fn = O._rejoueurs[f[i].type];
      try { if (!fn) throw new Error('pas de rejoueur'); await fn(f[i].donnees); faits++; } catch (e) { restants.push(f[i]); }
    }
    S.stock.ecrire('file-attente', restants);
    if (faits && S.notifications) S.notifications.toast(faits + ' action(s) synchronisée(s) au retour du réseau', 'ok');
    S.emettre('file-attente', restants.length);
    return {faits: faits, restants: restants.length};
  };
  O._init = function () {
    if (!S.aDom) return;
    function maj() {
      document.documentElement.classList.toggle('sc-hors-ligne', !O.enLigne());
      var b = document.querySelector('.sc-etat-reseau'); if (b) b.textContent = O.enLigne() ? '● En ligne' : '○ Hors ligne';
      S.emettre('reseau', O.enLigne());
    }
    racine.addEventListener('online', function () { maj(); O.rejouer(); });
    racine.addEventListener('offline', maj);
    maj();
  };

  /* ---------- Statistiques d'usage (restent sur l'ordinateur) ---------- */
  var U = {};
  U.noter = function (quoi) {
    var s = S.stock.lire('usage', {}), k = String(quoi).slice(0, 80);
    s[k] = s[k] || {n: 0, dernier: ''}; s[k].n++; s[k].dernier = S.u.jour();
    S.stock.ecrire('usage', s);
  };
  U.compte = function (quoi) { var s = S.stock.lire('usage', {}); return s[quoi] ? s[quoi].n : 0; };
  U.classement = function (n) {
    var s = S.stock.lire('usage', {});
    return Object.keys(s).map(function (k) { return {quoi: k, n: s[k].n, dernier: s[k].dernier}; }).sort(function (a, b) { return b.n - a.n; }).slice(0, n || 20);
  };
  /* Écrans jamais ou peu utilisés : à simplifier ou à retirer */
  U.peuUtilises = function (ecrans) { return ecrans.filter(function (e) { return U.compte('ecran:' + e) < 3; }); };
  U.effacer = function () { S.stock.ecrire('usage', {}); };
  U._init = function () {
    U.noter('lancement');
    if (!S.aDom) return;
    /* compte les clics sur les éléments qui ont un data-ecran ou un id */
    document.addEventListener('click', function (e) {
      var t = e.target.closest && e.target.closest('[data-ecran],button[id],a[id]');
      if (t) U.noter(t.dataset.ecran ? 'ecran:' + t.dataset.ecran : 'clic:' + t.id);
    }, true);
  };

  /* ---------- Plantages ---------- */
  var C = {};
  C.liste = function () { return S.stock.lire('plantages', []); };
  C.noter = function (err, ou) {
    var l = C.liste();
    var e = {quand: S.u.maintenant(), ou: ou || '', message: String(err && err.message || err), pile: String(err && err.stack || '').split('\n').slice(0, 6).join('\n'),
      logiciel: S.conf.logiciel, version: S.conf.version, socle: S.version};
    if (l[0] && l[0].message === e.message && l[0].ou === e.ou) { l[0].fois = (l[0].fois || 1) + 1; l[0].quand = e.quand; }
    else l.unshift(e);
    if (l.length > 50) l.length = 50;
    S.stock.ecrire('plantages', l);
    S.emettre('plantage', e);
    return e;
  };
  /* Lien GitHub pré-rempli (signalement) */
  C.lienGitHub = function (e) {
    e = e || C.liste()[0]; if (!e || !S.conf.depot) return '';
    var titre = '[Plantage] ' + e.message.slice(0, 80);
    var corps = 'Logiciel : ' + e.logiciel + ' ' + e.version + ' (socle ' + e.socle + ')\nQuand : ' + e.quand + '\nOù : ' + e.ou + '\n\n```\n' + e.message + '\n' + e.pile + '\n```\n\nCe que je faisais : ';
    return 'https://github.com/' + S.conf.depot + '/issues/new?title=' + encodeURIComponent(titre) + '&body=' + encodeURIComponent(corps) + '&labels=plantage';
  };
  C._init = function () {
    if (!S.aDom) return;
    racine.addEventListener('error', function (ev) { C.noter(ev.error || ev.message, ev.filename ? ev.filename.split('/').pop() + ':' + ev.lineno : 'page'); });
    racine.addEventListener('unhandledrejection', function (ev) { C.noter(ev.reason, 'promesse'); });
  };

  /* ---------- Performances ---------- */
  var F = {_marques: []};
  F.marquer = function (nom) { F._marques.push({nom: nom, ms: Math.round(Date.now() - (S._debut || Date.now()))}); };
  F.demarrage = function () { return F._marques; };
  /* Fait un gros travail par morceaux sans figer l'écran */
  F.parMorceaux = function (elements, fn, taille) {
    taille = taille || 200;
    return new Promise(function (ok) {
      var i = 0;
      (function suite() {
        var fin = Math.min(elements.length, i + taille);
        for (; i < fin; i++) fn(elements[i], i);
        if (i < elements.length) setTimeout(suite, 0); else ok(elements.length);
      })();
    });
  };
  /* Liste de milliers de lignes : seules les lignes visibles sont dessinées */
  F.listeVirtuelle = function (conteneur, elements, dessiner, hauteurLigne) {
    hauteurLigne = hauteurLigne || 36;
    conteneur.style.overflowY = 'auto'; conteneur.style.position = 'relative';
    var plein = document.createElement('div'); plein.style.height = (elements.length * hauteurLigne) + 'px';
    var vue = document.createElement('div'); vue.style.position = 'absolute'; vue.style.left = 0; vue.style.right = 0;
    conteneur.innerHTML = ''; conteneur.appendChild(plein); conteneur.appendChild(vue);
    function rendre() {
      var debut = Math.max(0, Math.floor(conteneur.scrollTop / hauteurLigne) - 5);
      var fin = Math.min(elements.length, debut + Math.ceil(conteneur.clientHeight / hauteurLigne) + 10);
      vue.style.top = (debut * hauteurLigne) + 'px';
      vue.innerHTML = '';
      for (var i = debut; i < fin; i++) { var l = dessiner(elements[i], i); l.style.height = hauteurLigne + 'px'; vue.appendChild(l); }
    }
    conteneur.onscroll = rendre; rendre();
    return {rafraichir: function (nouv) { elements = nouv || elements; plein.style.height = (elements.length * hauteurLigne) + 'px'; rendre(); }};
  };
  F._init = function () {
    if (S.aDom && racine.addEventListener) racine.addEventListener('load', function () { F.marquer('page chargée'); });
  };

  /* ---------- Mode démo / anonymisation ---------- */
  var D = {};
  var NOMS = ['Martin', 'Bernard', 'Petit', 'Durand', 'Leroy', 'Moreau', 'Simon', 'Laurent', 'Michel', 'Garcia'];
  var VILLES = ['Villeneuve', 'Saint-Martin', 'Montclar', 'Beaulieu', 'Roquefort', 'Fontaine'];
  function hashN(s) { var h = 0; s = String(s); for (var i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0; return Math.abs(h); }
  /* Remplace noms, mails, téléphones, adresses et (option) prix par des valeurs fictives stables */
  D.anonymiser = function (donnees, opts) {
    opts = opts || {};
    var champsNom = opts.noms || ['nom', 'client', 'contact', 'prenom', 'responsable', 'chef', 'maitre_ouvrage'];
    var champsVille = opts.villes || ['ville', 'commune', 'adresse', 'lieu'];
    var champsPrix = opts.prix || [];
    function marche(o, cle) {
      if (Array.isArray(o)) return o.map(function (x) { return marche(x, cle); });
      if (o && typeof o === 'object') { var r = {}; Object.keys(o).forEach(function (k) { r[k] = marche(o[k], k); }); return r; }
      if (typeof o === 'string') {
        var k = String(cle || '').toLowerCase();
        if (/mail/.test(k) || /^[^@\s]+@[^@\s]+\.[a-z]{2,}$/i.test(o)) return 'contact' + (hashN(o) % 100) + '@exemple.fr';
        if (/tel|phone|portable/.test(k) || /^(\+33|0)[\d .-]{8,}$/.test(o)) return '06 00 00 ' + String(hashN(o) % 100).padStart(2, '0') + ' 00';
        if (champsNom.indexOf(k) >= 0) return NOMS[hashN(o) % NOMS.length] + (o.indexOf(' ') > 0 ? ' ' + 'ABCDEFGHJK'[hashN(o + 'x') % 10] + '.' : '');
        if (champsVille.indexOf(k) >= 0) return VILLES[hashN(o) % VILLES.length];
        if (/siret|iban|bic/.test(k)) return '•••';
      }
      if (typeof o === 'number' && champsPrix.indexOf(String(cle)) >= 0) return Math.round(o * (0.8 + (hashN(cle + o) % 40) / 100) * 100) / 100;
      return o;
    }
    return marche(donnees);
  };
  /* Mode démo : les vraies données sont mises de côté, remplacées par une copie anonymisée ou des données d'exemple */
  D.actif = function () { return !!S.stock.lire('demo', null); };
  D.activer = function (exemple, opts) {
    if (D.actif()) return;
    var vraies = {};
    S.clesDonnees().forEach(function (k) { vraies[k] = S.brut.get(k); });
    S.stock.ecrire('demo', {vraies: vraies, depuis: S.u.maintenant()});
    var H = S.historique; if (H) H._enCours = true;
    try {
      Object.keys(vraies).forEach(function (k) {
        var v; try { v = JSON.parse(vraies[k]); } catch (e) { return; }
        var nv = exemple && exemple[k] !== undefined ? exemple[k] : D.anonymiser(v, opts);
        S.brut.set(k, JSON.stringify(nv));
      });
    } finally { if (H) H._enCours = false; }
    if (S.aDom) document.documentElement.classList.add('sc-demo');
    S.emettre('demo', true);
  };
  D.desactiver = function () {
    var d = S.stock.lire('demo', null); if (!d) return;
    var H = S.historique; if (H) H._enCours = true;
    try {
      S.clesDonnees().forEach(function (k) { if (!(k in d.vraies)) S.brut.del(k); });
      Object.keys(d.vraies).forEach(function (k) { S.brut.set(k, d.vraies[k]); });
    } finally { if (H) H._enCours = false; }
    S.stock.effacer('demo');
    if (S.aDom) document.documentElement.classList.remove('sc-demo');
    S.emettre('demo', false);
  };
  D._init = function () { if (S.aDom && D.actif()) document.documentElement.classList.add('sc-demo'); };

  /* ---------- Voix : dictée et commandes ---------- */
  var V = {_commandes: []};
  var NOMBRES = {un: 1, une: 1, deux: 2, trois: 3, quatre: 4, cinq: 5, six: 6, sept: 7, huit: 8, neuf: 9, dix: 10, onze: 11, douze: 12, quinze: 15, vingt: 20, trente: 30, cinquante: 50, cent: 100};
  /* Socle.voix.commande(/ajoute (\S+) (.+?) au chantier (.+)/, (m) => …, 'ajoute 12 gabions au chantier d’Apt') */
  V.commande = function (motif, fn, exemple) { V._commandes.push({motif: motif, fn: fn, exemple: exemple}); };
  V.nombre = function (mot) { var m = String(mot).toLowerCase().replace(',', '.'); return isFinite(+m) ? +m : NOMBRES[m]; };
  V.comprendre = function (phrase) {
    var p = String(phrase).trim().replace(/\s+/g, ' ');
    for (var i = 0; i < V._commandes.length; i++) {
      var m = V._commandes[i].motif.exec(p);
      if (m) return {commande: V._commandes[i], morceaux: m};
    }
    return null;
  };
  V.executer = function (phrase) {
    var c = V.comprendre(phrase);
    if (!c) { S.notifications && S.notifications.toast('Commande non comprise : « ' + phrase + ' »', 'warn'); return false; }
    c.commande.fn(c.morceaux); return true;
  };
  V.disponible = function () { return !!(racine.SpeechRecognition || racine.webkitSpeechRecognition) && !(S.conf.pont && S.conf.pont.electron); };
  V.ecouter = function (surTexte) {
    var R = racine.SpeechRecognition || racine.webkitSpeechRecognition;
    if (!V.disponible()) { S.notifications && S.notifications.toast('Dictée indisponible ici : utilisez la dictée du système (Mac : touche Fn deux fois · Windows : touche Windows + H)', 'info'); return null; }
    var r = new R(); r.lang = 'fr-FR'; r.interimResults = false;
    r.onresult = function (e) { var t = e.results[0][0].transcript; (surTexte || V.executer)(t); };
    r.start(); return r;
  };

  S.horsligne = O;
  S.usage = U;
  S.plantages = C;
  S.perf = F;
  S.demo = D;
  S.voix = V;
})(typeof window !== 'undefined' ? window : globalThis);
