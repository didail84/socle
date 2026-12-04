/*
 * Socle 2.0 — Notifications discrètes, centre de notifications unique,
 * alertes du jour pour le tableau d'accueil. Points 13 et 50.
 */
(function (racine) {
  'use strict';
  var S = racine.Socle;
  var MAX = 200;
  var N = {_sources: []};

  /* Petite notification qui disparaît seule (remplace les fenêtres d'alerte) */
  N.toast = function (message, type, action) {
    if (!S.aDom) return;
    var zone = document.querySelector('.sc-toasts') || document.body.appendChild(S.ui.el('<div class="sc-toasts" aria-live="polite"></div>'));
    var t = S.ui.el('<div class="sc-toast sc-' + (type || 'info') + '"><span></span></div>');
    t.querySelector('span').textContent = message;
    if (action) {
      var b = S.ui.el('<button class="sc-lien"></button>'); b.textContent = action.action;
      b.onclick = function () { action.fn(); t.remove(); }; t.appendChild(b);
    }
    zone.appendChild(t);
    setTimeout(function () { t.classList.add('sc-sort'); setTimeout(function () { t.remove(); }, 400); }, action ? 7000 : 3500);
  };

  /* Centre : notifications gardées (lues / non lues) */
  N.ajouter = function (message, type, lien) {
    var l = S.stock.lire('notifs', []);
    var n = {id: S.u.id(), message: message, type: type || 'info', quand: S.u.maintenant(), lu: false, lien: lien || null, logiciel: S.conf.logiciel};
    l.unshift(n); if (l.length > MAX) l.length = MAX;
    S.stock.ecrire('notifs', l);
    S.emettre('notification', n);
    N._badge();
    if (S.conf.pont && S.conf.pont.notifier && (type === 'warn' || type === 'bad')) S.conf.pont.notifier(S.conf.logiciel, message);
    return n;
  };
  N.liste = function () { return S.stock.lire('notifs', []); };
  N.nonLues = function () { return N.liste().filter(function (n) { return !n.lu; }).length; };
  N.toutLu = function () { S.stock.ecrire('notifs', N.liste().map(function (n) { n.lu = true; return n; })); N._badge(); };
  N._badge = function () {
    if (!S.aDom) return;
    var b = document.querySelector('.sc-cloche-n'); if (!b) return;
    var k = N.nonLues(); b.textContent = k > 99 ? '99+' : String(k); b.hidden = !k;
  };

  /* Alertes du jour : chaque logiciel déclare ses sources
     Socle.alertes.source(function(){ return [{texte:'Analyse d’eau à refaire à Apt', niveau:'warn', ouvrir:fn}] }) */
  N.source = function (fn) { N._sources.push(fn); };
  N.alertesDuJour = function () {
    var t = [];
    N._sources.forEach(function (fn) { try { (fn() || []).forEach(function (a) { t.push(a); }); } catch (e) { S.plantages && S.plantages.noter(e, 'alertes'); } });
    var ordre = {bad: 0, warn: 1, info: 2, ok: 3};
    return t.sort(function (a, b) { return (ordre[a.niveau] || 2) - (ordre[b.niveau] || 2); });
  };
  /* Bloc HTML prêt à poser sur le tableau de bord */
  N.blocAccueil = function (conteneur) {
    var a = N.alertesDuJour();
    conteneur.innerHTML = '<div class="sc-alertes"><h3>Aujourd’hui</h3>' +
      (a.length ? '<ul>' + a.map(function (x, i) { return '<li class="sc-' + (x.niveau || 'info') + '" data-i="' + i + '">' + S.u.esc(x.texte) + '</li>'; }).join('') + '</ul>'
        : '<p class="sc-vide">Rien à signaler aujourd’hui.</p>') + '</div>';
    conteneur.querySelectorAll('li').forEach(function (li) { var x = a[+li.dataset.i]; if (x.ouvrir) { li.style.cursor = 'pointer'; li.onclick = x.ouvrir; } });
  };

  N.ouvrirCentre = function () {
    var l = N.liste();
    S.ui.panneau('Notifications', (l.length ? '<button class="sc-btn sc-toutlu">Tout marquer comme lu</button><ul class="sc-liste">' +
      l.map(function (n) { return '<li class="sc-' + n.type + (n.lu ? ' sc-lu' : '') + '"><b>' + S.u.esc(n.message) + '</b><small>' + S.u.dateFr(n.quand) + '</small></li>'; }).join('') + '</ul>'
      : '<p class="sc-vide">Aucune notification.</p>'), {apres: function (p) { var b = p.querySelector('.sc-toutlu'); if (b) b.onclick = function () { N.toutLu(); N.ouvrirCentre(); }; }});
  };

  N._init = function () {
    S.alertes = {source: N.source, du_jour: N.alertesDuJour, bloc: N.blocAccueil};
    if (!S.aDom) return;
    racine.alert = function (m) { N.toast(String(m), 'info'); }; /* plus de fenêtres d'alerte bloquantes */
  };

  S.notifications = N;
})(typeof window !== 'undefined' ? window : globalThis);
