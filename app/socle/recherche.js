/*
 * Socle 2.0 — Recherche universelle (Ctrl+K), commandes, feuille des raccourcis (Ctrl+/),
 * favoris et épingles. Points 3, 46 et 49.
 *
 *   Socle.recherche.source('Chantiers', function (q) {
 *     return chantiers.map(c => ({titre:c.nom, sous:c.ville, mots:c.client, ouvrir:()=>ouvrir(c.id), type:'chantier', id:c.id}));
 *   });
 *   Socle.recherche.commande('Nouveau chantier', () => nouveau(), 'Ctrl+N');
 */
(function (racine) {
  'use strict';
  var S = racine.Socle;
  var R = {_sources: [], _commandes: []};

  R.source = function (nom, fn) { R._sources.push({nom: nom, fn: fn}); };
  R.commande = function (libelle, fn, raccourci) { R._commandes.push({titre: libelle, ouvrir: fn, sous: raccourci || 'Commande', groupe: 'Commandes'}); };

  /* Note de 0 à 1 : tous les mots tapés doivent se retrouver (début de mot = mieux) */
  R.note = function (requete, texte) {
    var q = S.u.norm(requete), t = S.u.norm(texte);
    if (!q) return 0.01;
    if (t === q) return 1;
    var mots = q.split(' '), total = 0;
    for (var i = 0; i < mots.length; i++) {
      var m = mots[i], p = t.indexOf(m);
      if (p < 0) {
        /* tolère une faute de frappe sur les mots de 5 lettres et plus */
        if (m.length >= 5 && t.split(' ').some(function (w) { return S.base && S.base.distance(w.slice(0, m.length + 1), m) <= 1; })) { total += 0.3; continue; }
        return 0;
      }
      total += (p === 0 || t[p - 1] === ' ') ? 1 : 0.6;
    }
    return Math.min(0.99, total / mots.length * (t.indexOf(q) === 0 ? 1 : 0.9));
  };

  R.chercher = function (requete, max) {
    var res = [];
    R._sources.forEach(function (s) {
      var items = [];
      try { items = s.fn(requete) || []; } catch (e) { S.plantages && S.plantages.noter(e, 'recherche ' + s.nom); }
      items.forEach(function (it) {
        var n = R.note(requete, [it.titre, it.sous, it.mots].join(' '));
        if (n > 0) res.push(Object.assign({groupe: s.nom, note: n}, it));
      });
    });
    R._commandes.forEach(function (c) { var n = R.note(requete, c.titre); if (n > 0) res.push(Object.assign({note: n * 0.95}, c)); });
    if (S.favoris) S.favoris.liste().forEach(function (f) { res.forEach(function (r) { if (r.type === f.type && r.id === f.id) r.note += 0.2; }); });
    if (S.usage) res.forEach(function (r) { r.note += Math.min(0.15, (S.usage.compte('ouvrir:' + r.titre) || 0) * 0.01); });
    res.sort(function (a, b) { return b.note - a.note; });
    return res.slice(0, max || 30);
  };

  /* ---------- Palette ---------- */
  R.ouvrir = function () {
    if (!S.aDom) return;
    var old = document.querySelector('.sc-palette'); if (old) { old.remove(); return; }
    var p = S.ui.el('<div class="sc-voile sc-palette"><div class="sc-pal"><input type="search" placeholder="Rechercher partout, ou taper une commande…" aria-label="Recherche">' +
      '<ul role="listbox"></ul><footer>↑↓ choisir · Entrée ouvrir · Échap fermer · Ctrl+/ raccourcis</footer></div></div>');
    var inp = p.querySelector('input'), ul = p.querySelector('ul'), res = [], sel = 0;
    function rendre() {
      res = R.chercher(inp.value, 40);
      var groupe = '';
      ul.innerHTML = res.length ? res.map(function (r, i) {
        var h = r.groupe !== groupe ? '<li class="sc-grp">' + S.u.esc(r.groupe) + '</li>' : '';
        groupe = r.groupe;
        return h + '<li role="option" data-i="' + i + '" class="' + (i === sel ? 'sc-sel' : '') + '"><b>' + S.u.esc(r.titre) + '</b><small>' + S.u.esc(r.sous || '') + '</small></li>';
      }).join('') : '<li class="sc-vide">Aucun résultat' + (inp.value ? ' pour « ' + S.u.esc(inp.value) + ' »' : '') + '</li>';
      ul.querySelectorAll('[data-i]').forEach(function (li) { li.onclick = function () { lancer(+li.dataset.i); }; });
    }
    function lancer(i) {
      var r = res[i]; if (!r) return;
      p.remove();
      if (S.usage) S.usage.noter('ouvrir:' + r.titre);
      if (r.ouvrir) r.ouvrir();
    }
    inp.oninput = function () { sel = 0; rendre(); };
    inp.onkeydown = function (e) {
      if (e.key === 'ArrowDown') { sel = Math.min(res.length - 1, sel + 1); rendre(); e.preventDefault(); }
      else if (e.key === 'ArrowUp') { sel = Math.max(0, sel - 1); rendre(); e.preventDefault(); }
      else if (e.key === 'Enter') lancer(sel);
      else if (e.key === 'Escape') p.remove();
    };
    p.onclick = function (e) { if (e.target === p) p.remove(); };
    document.body.appendChild(p); rendre(); inp.focus();
  };

  R.feuilleRaccourcis = function () {
    S.ui.panneau('Raccourcis clavier', '<table class="sc-table">' + S.raccourcis.map(function (r) {
      return '<tr><td><kbd>' + S.u.esc(r.combo).replace(/\+/g, '</kbd> + <kbd>') + '</kbd></td><td>' + S.u.esc(r.libelle) + '</td></tr>';
    }).join('') + '</table><p class="sc-note">Sur Mac, Ctrl = ⌘ Cmd.</p>');
  };

  R._init = function () {
    S.raccourci('Ctrl+K', 'Recherche universelle', R.ouvrir);
    S.raccourci('Ctrl+/', 'Voir les raccourcis clavier', R.feuilleRaccourcis);
    S.raccourci('F1', 'Aide', function () { S.aide && S.aide.ouvrir(); });
  };

  /* ---------- Favoris / épingles ---------- */
  var F = {};
  F.liste = function () { return S.stock.lire('favoris', []); };
  F.est = function (type, id) { return F.liste().some(function (f) { return f.type === type && f.id === id; }); };
  F.basculer = function (type, id, titre) {
    var l = F.liste(), i = l.findIndex(function (f) { return f.type === type && f.id === id; });
    if (i >= 0) l.splice(i, 1); else l.unshift({type: type, id: id, titre: titre, quand: S.u.maintenant()});
    S.stock.ecrire('favoris', l); S.emettre('favoris', l);
    return i < 0;
  };
  F._init = function () {
    R.source('Favoris', function () { return F.liste().map(function (f) { return {titre: '★ ' + f.titre, sous: f.type, type: f.type, id: f.id, ouvrir: function () { S.emettre('ouvrir', f); }}; }); });
  };

  S.recherche = R;
  S.favoris = F;
})(typeof window !== 'undefined' ? window : globalThis);
