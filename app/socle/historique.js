/*
 * Socle 2.0 — Historique des modifications, annuler/rétablir, corbeille 30 jours.
 * Points 16 et 17.
 *
 * Sans rien changer au logiciel : chaque écriture d'une clé de données
 * (localStorage) est notée automatiquement (qui, quand, avant/après).
 * Ctrl+Z annule, Ctrl+Maj+Z rétablit (hors champs de saisie).
 */
(function (racine) {
  'use strict';
  var S = racine.Socle;
  var MAX = 100;           /* étapes d'annulation gardées */
  var MAX_JOURNAL = 500;   /* lignes du journal */
  var JOURS_CORBEILLE = 30;

  var H = {pile: [], refaire: [], _enCours: false};

  function profil() { return S.profils && S.profils.actif() ? S.profils.actif().nom : ''; }

  H.noter = function (cle, avant, apres, libelle) {
    if (H._enCours || avant === apres) return;
    var e = {id: S.u.id(), cle: cle, avant: avant, apres: apres, quand: S.u.maintenant(), qui: profil(), libelle: libelle || ''};
    H.pile.push(e);
    if (H.pile.length > MAX) H.pile.shift();
    H.refaire = [];
    var j = S.stock.lire('journal', []);
    j.unshift({cle: cle, quand: e.quand, qui: e.qui, libelle: e.libelle, taille: apres == null ? 0 : apres.length});
    if (j.length > MAX_JOURNAL) j.length = MAX_JOURNAL;
    S.stock.ecrire('journal', j);
    S.emettre('modification', e);
  };

  function appliquer(cle, valeur) {
    H._enCours = true;
    try { if (valeur == null) S.brut.del(cle); else S.brut.set(cle, valeur); } finally { H._enCours = false; }
    S.emettre('donnees-restaurees', {cle: cle});
    if (typeof S.conf.recharger === 'function') S.conf.recharger(cle);
  }

  H.annuler = function () {
    var e = H.pile.pop(); if (!e) return false;
    appliquer(e.cle, e.avant); H.refaire.push(e);
    if (S.notifications) S.notifications.toast('Annulé' + (e.libelle ? ' : ' + e.libelle : ''), 'info');
    return true;
  };
  H.retablir = function () {
    var e = H.refaire.pop(); if (!e) return false;
    appliquer(e.cle, e.apres); H.pile.push(e);
    if (S.notifications) S.notifications.toast('Rétabli', 'info');
    return true;
  };
  H.journal = function () { return S.stock.lire('journal', []); };

  /* Surveillance automatique de localStorage.setItem / removeItem */
  H._init = function () {
    var ls = null; try { ls = racine.localStorage; } catch (e) { /* rien */ }
    if (ls && !S._setItemOrig) {
      var proto = Object.getPrototypeOf(ls);
      var setO = proto.setItem, delO = proto.removeItem;
      S._setItemOrig = setO;
      proto.setItem = function (k, v) {
        if (this === ls && !H._enCours && S.estCleDonnees(k)) {
          var avant = ls.getItem(k); setO.call(this, k, v);
          H.noter(k, avant, String(v));
          return;
        }
        return setO.call(this, k, v);
      };
      proto.removeItem = function (k) {
        if (this === ls && !H._enCours && S.estCleDonnees(k)) {
          var avant = ls.getItem(k); delO.call(this, k); H.noter(k, avant, null, 'suppression'); return;
        }
        return delO.call(this, k);
      };
    }
    S.raccourci('Ctrl+Z', 'Annuler la dernière modification', function (ev) { if (!champ(ev)) H.annuler(); else document.execCommand && document.execCommand('undo'); });
    S.raccourci('Ctrl+Maj+Z', 'Rétablir', function (ev) { if (!champ(ev)) H.retablir(); });
  };
  function champ(ev) { var t = ev && ev.target; return t && /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName || '') || (t && t.isContentEditable); }

  /* ---------- Corbeille ---------- */
  var C = {};
  C.jeter = function (type, objet, libelle, restaurer) {
    var l = S.stock.lire('corbeille', []);
    var e = {id: S.u.id(), type: type, objet: objet, libelle: libelle || type, quand: S.u.maintenant(), qui: profil()};
    l.unshift(e);
    S.stock.ecrire('corbeille', l);
    if (restaurer) C._restaurateurs[type] = restaurer;
    if (S.notifications) S.notifications.toast('« ' + e.libelle + ' » mis à la corbeille (30 jours)', 'info', {action: 'Annuler', fn: function () { C.restaurer(e.id); }});
    return e.id;
  };
  C._restaurateurs = {};
  C.quandRestaurer = function (type, fn) { C._restaurateurs[type] = fn; };
  C.liste = function () { return S.stock.lire('corbeille', []); };
  C.restaurer = function (id) {
    var l = C.liste(), i = l.findIndex(function (x) { return x.id === id; });
    if (i < 0) return null;
    var e = l.splice(i, 1)[0];
    S.stock.ecrire('corbeille', l);
    var fn = C._restaurateurs[e.type];
    if (fn) fn(e.objet);
    S.emettre('corbeille-restauree', e);
    return e.objet;
  };
  C.vider = function () { S.stock.ecrire('corbeille', []); };
  C.purger = function (maintenant) {
    var lim = (maintenant || Date.now()) - JOURS_CORBEILLE * 864e5;
    var l = C.liste(), gardes = l.filter(function (x) { return Date.parse(x.quand) >= lim; });
    S.stock.ecrire('corbeille', gardes);
    return l.length - gardes.length;
  };
  C._init = function () { C.purger(); };

  S.historique = H;
  S.corbeille = C;
})(typeof window !== 'undefined' ? window : globalThis);
