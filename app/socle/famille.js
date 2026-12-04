/*
 * Socle 2.0 — Profils et droits, mode enfant, contrôle parental (temps d'écran),
 * badges et récompenses, carnet de progression. Points 7, 36, 38, 40.
 */
(function (racine) {
  'use strict';
  var S = racine.Socle;

  /* ---------- Profils ---------- */
  var DROITS = {
    admin: {modifier: true, supprimer: true, reglages: true, sensible: true},
    adulte: {modifier: true, supprimer: true, reglages: false, sensible: true},
    enfant: {modifier: true, supprimer: false, reglages: false, sensible: false},
    invite: {modifier: false, supprimer: false, reglages: false, sensible: false}
  };
  var P = {DROITS: DROITS};
  P.liste = function () {
    var l = S.stock.lire('profils', null);
    if (!l) { l = [{id: 'didier', nom: 'Didier', role: 'admin', couleur: '#1F7A52', avatar: '🧔'}]; S.stock.ecrire('profils', l); }
    return l;
  };
  P.ajouter = function (p) {
    if (!p.nom) throw new Error('Nom obligatoire');
    var l = P.liste();
    var n = Object.assign({id: S.u.norm(p.nom).replace(/ /g, '-') || S.u.id(), role: 'adulte', avatar: '🙂'}, p);
    if (l.some(function (x) { return x.id === n.id; })) n.id += '-' + S.u.id().slice(-3);
    l.push(n); S.stock.ecrire('profils', l); return n;
  };
  P.modifier = function (id, champs) {
    var l = P.liste().map(function (x) { return x.id === id ? Object.assign(x, champs) : x; });
    S.stock.ecrire('profils', l);
  };
  P.retirer = function (id) {
    var l = P.liste();
    if (l.filter(function (x) { return x.role === 'admin'; }).length === 1 && (l.find(function (x) { return x.id === id; }) || {}).role === 'admin') throw new Error('Il faut garder au moins un profil administrateur');
    S.stock.ecrire('profils', l.filter(function (x) { return x.id !== id; }));
  };
  P.actif = function () { var id = S.stock.lire('profil-actif', null), l = P.liste(); return l.find(function (x) { return x.id === id; }) || l[0]; };
  P.choisir = function (id) {
    S.stock.ecrire('profil-actif', id);
    var p = P.actif();
    if (S.aDom) {
      document.documentElement.dataset.profil = p.role;
      document.documentElement.classList.toggle('sc-mode-simple', p.role === 'enfant' && (p.age || 99) <= 6);
    }
    S.emettre('profil', p);
    return p;
  };
  P.peut = function (droit) { var p = P.actif(); return !!(DROITS[p.role] || DROITS.invite)[droit]; };
  /* Contenu adapté à l'âge : élément.ageMin comparé à l'âge du profil */
  P.adapte = function (element) { var p = P.actif(); return p.role !== 'enfant' || !element.ageMin || (p.age || 0) >= element.ageMin; };
  P._init = function () { P.choisir(P.actif().id); };

  /* ---------- Temps d'écran (enfants) ---------- */
  var T = {};
  T.limite = function (idProfil) { var p = P.liste().find(function (x) { return x.id === idProfil; }); return p && p.minutesParJour || 0; };
  T.utilise = function (idProfil) { var u = S.stock.lire('ecran', {}); var k = idProfil + ':' + S.u.jour(); return u[k] || 0; };
  T.ajouter = function (idProfil, minutes) {
    var u = S.stock.lire('ecran', {}), k = idProfil + ':' + S.u.jour();
    u[k] = (u[k] || 0) + minutes;
    Object.keys(u).forEach(function (x) { if (x.split(':')[1] < S.u.jour(new Date(Date.now() - 30 * 864e5))) delete u[x]; });
    S.stock.ecrire('ecran', u);
    return u[k];
  };
  T.depasse = function (idProfil) { var l = T.limite(idProfil); return l > 0 && T.utilise(idProfil) >= l; };
  T._init = function () {
    if (!S.aDom) return;
    setInterval(function () {
      var p = P.actif(); if (p.role !== 'enfant' || document.hidden) return;
      T.ajouter(p.id, 1);
      if (T.depasse(p.id) && !document.querySelector('.sc-pause')) {
        var f = S.ui.el('<div class="sc-verrou sc-pause"><div class="sc-boite"><div class="sc-cadenas">⏰</div><h2>C’est l’heure de faire une pause !</h2><p>Le temps d’écran du jour est terminé. Demande à un parent.</p><button class="sc-btn">Changer de profil</button></div></div>');
        f.querySelector('button').onclick = function () { S.famille.choisirProfilAvecCode(function () { f.remove(); }); };
        document.body.appendChild(f);
      }
    }, 60000);
  };

  /* ---------- Badges et progression ---------- */
  var Bd = {_defs: []};
  /* Socle.badges.definir({id:'quiz10', nom:'10 quiz réussis', icone:'🏅', compteur:'quiz-reussi', seuil:10}) */
  Bd.definir = function (d) { Bd._defs = Bd._defs.filter(function (x) { return x.id !== d.id; }); Bd._defs.push(d); };
  function etat() { return S.stock.lire('progression', {}); }
  Bd.progression = function (idProfil) { var e = etat()[idProfil || P.actif().id] || {points: 0, compteurs: {}, badges: {}, journal: []}; return e; };
  /* Note un exploit : points + compteur ; renvoie les nouveaux badges */
  Bd.gagner = function (compteur, points, libelle) {
    var all = etat(), id = P.actif().id;
    var e = all[id] || {points: 0, compteurs: {}, badges: {}, journal: []};
    e.points += points || 0;
    e.compteurs[compteur] = (e.compteurs[compteur] || 0) + 1;
    e.journal.unshift({quand: S.u.maintenant(), quoi: libelle || compteur, points: points || 0, logiciel: S.conf.logiciel});
    if (e.journal.length > 300) e.journal.length = 300;
    var nouveaux = [];
    Bd._defs.forEach(function (d) {
      if (e.badges[d.id]) return;
      var ok = d.compteur ? (e.compteurs[d.compteur] || 0) >= (d.seuil || 1) : d.points ? e.points >= d.points : false;
      if (ok) { e.badges[d.id] = S.u.maintenant(); nouveaux.push(d); }
    });
    all[id] = e; S.stock.ecrire('progression', all);
    nouveaux.forEach(function (d) { S.notifications && S.notifications.toast((d.icone || '🏅') + ' Nouveau badge : ' + d.nom, 'ok'); S.emettre('badge', d); });
    return nouveaux;
  };
  Bd.niveau = function (points) { return 1 + Math.floor(Math.sqrt((points || 0) / 50)); };
  Bd.carnet = function (idProfil) {
    var e = Bd.progression(idProfil);
    return {points: e.points, niveau: Bd.niveau(e.points), badges: Bd._defs.filter(function (d) { return e.badges[d.id]; }), aGagner: Bd._defs.filter(function (d) { return !e.badges[d.id]; }), recents: e.journal.slice(0, 20)};
  };
  Bd._init = function () {
    Bd.definir({id: 'premiers-pas', nom: 'Premiers pas', icone: '👣', points: 10});
    Bd.definir({id: 'curieux', nom: 'Curieux', icone: '🔎', points: 100});
    Bd.definir({id: 'expert', nom: 'Expert', icone: '🎓', points: 1000});
  };

  /* Changer de profil (code demandé pour quitter un profil enfant si un code existe) */
  function choisirProfilAvecCode(apres) {
    var l = P.liste();
    S.ui.panneau('Qui utilise le logiciel ?', '<div class="sc-profils">' + l.map(function (p) {
      return '<button class="sc-profil" data-id="' + S.u.esc(p.id) + '"><span>' + S.u.esc(p.avatar || '🙂') + '</span>' + S.u.esc(p.nom) + '</button>';
    }).join('') + '</div>', {apres: function (pan) {
      pan.querySelectorAll('.sc-profil').forEach(function (b) {
        b.onclick = async function () {
          var cible = l.find(function (x) { return x.id === b.dataset.id; });
          if (cible.role !== 'enfant' && P.actif().role === 'enfant' && S.securite && S.securite.aUnCode()) {
            var c = racine.prompt ? racine.prompt('Code parent :') : '';
            if (!(await S.securite.verifier(c))) { S.notifications.toast('Code incorrect', 'bad'); return; }
          }
          P.choisir(cible.id); S.ui.fermerPanneau(); if (apres) apres();
        };
      });
    }});
  }

  S.profils = P;
  S.ecran = T;
  S.badges = Bd;
  S.famille = {choisirProfilAvecCode: choisirProfilAvecCode};
  /* noms attendus par le noyau */
  var defsInit = Bd._init;
  Bd._init = function () { defsInit(); T._init(); };
})(typeof window !== 'undefined' ? window : globalThis);
