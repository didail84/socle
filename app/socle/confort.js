/*
 * Socle 2.0 — Confort : thèmes (clair, sombre, saisonniers), taille du texte,
 * densité, contraste, lecture à voix haute, visite guidée et bulles d'aide,
 * traduction. Points 9, 14, 45, 58.
 */
(function (racine) {
  'use strict';
  var S = racine.Socle;

  /* ---------- Accessibilité et thèmes ---------- */
  var A = {};
  var DEFAUT = {theme: 'auto', saison: 'auto', texte: 100, densite: 'confort', contraste: false, animations: true, voix: 1};
  A.reglages = function () { return Object.assign({}, DEFAUT, S.stock.lire('confort', {})); };
  /* Saison du moment (thèmes saisonniers) */
  A.saisonDu = function (d) {
    d = d || new Date();
    var m = d.getMonth() + 1, j = d.getDate();
    if (m === 12 || (m === 1 && j <= 6)) return 'noel';
    if (m === 10 && j >= 20 || m === 11 && j <= 2) return 'halloween';
    if (m >= 3 && m <= 5) return 'printemps';
    if (m >= 6 && m <= 8) return 'ete';
    if (m >= 9 && m <= 11) return 'automne';
    return 'hiver';
  };
  A.appliquer = function (r) {
    r = r || A.reglages();
    if (!S.aDom) return r;
    var h = document.documentElement;
    /* le thème du logiciel n'est touché que si on l'a choisi dans le socle */
    if (r.theme !== 'auto') { h.setAttribute('data-theme', r.theme === 'sombre' ? 'dark' : 'light'); A._themePose = true; }
    else if (A._themePose) { h.removeAttribute('data-theme'); A._themePose = false; }
    var saison = r.saison === 'auto' ? A.saisonDu() : r.saison;
    if (saison && saison !== 'aucune') h.dataset.saison = saison; else delete h.dataset.saison;
    if (r.texte !== 100 || h.style.fontSize) h.style.fontSize = r.texte === 100 ? '' : r.texte + '%';
    h.dataset.densite = r.densite;
    h.classList.toggle('sc-contraste', !!r.contraste);
    h.classList.toggle('sc-sans-anim', !r.animations);
    return r;
  };
  A.regler = function (champs) { var r = Object.assign(A.reglages(), champs); S.stock.ecrire('confort', r); A.appliquer(r); S.emettre('confort', r); return r; };
  A.grossir = function (pas) { var r = A.reglages(); return A.regler({texte: Math.max(80, Math.min(160, r.texte + pas))}); };

  /* Lecture à voix haute (texte sélectionné, ou texte donné) */
  A.lire = function (texte) {
    var syn = racine.speechSynthesis; if (!syn) { S.notifications && S.notifications.toast('Lecture à voix haute indisponible sur cet ordinateur', 'warn'); return false; }
    texte = texte || (racine.getSelection && String(racine.getSelection())) || '';
    if (!texte.trim()) { S.notifications && S.notifications.toast('Sélectionnez d’abord un texte à lire', 'info'); return false; }
    syn.cancel();
    var u = new racine.SpeechSynthesisUtterance(texte.slice(0, 4000));
    u.lang = 'fr-FR'; u.rate = A.reglages().voix;
    var v = syn.getVoices().find(function (x) { return /^fr/i.test(x.lang); }); if (v) u.voice = v;
    syn.speak(u); return true;
  };
  A.stopLecture = function () { if (racine.speechSynthesis) racine.speechSynthesis.cancel(); };

  A._init = function () {
    A.appliquer();
    S.raccourci('Ctrl+=', 'Agrandir le texte', function () { A.grossir(10); });
    S.raccourci('Ctrl++', 'Agrandir le texte', function () { A.grossir(10); });
    S.raccourci('Ctrl+-', 'Réduire le texte', function () { A.grossir(-10); });
    S.raccourci('Ctrl+0', 'Taille de texte normale', function () { A.regler({texte: 100}); });
    S.raccourci('Ctrl+Maj+D', 'Basculer clair / sombre', function () {
      var r = A.reglages(), sombre = r.theme === 'sombre' || (r.theme === 'auto' && racine.matchMedia && racine.matchMedia('(prefers-color-scheme: dark)').matches);
      A.regler({theme: sombre ? 'clair' : 'sombre'});
    });
    S.raccourci('Ctrl+Maj+V', 'Lire la sélection à voix haute', function () { A.lire(); });
  };

  /* ---------- Aide : visite guidée et bulles ---------- */
  var G = {_etapes: [], _pages: []};
  /* Socle.aide.visite([{selecteur:'#nouveau', texte:'Créez ici votre premier chantier'}]) */
  G.visite = function (etapes) { G._etapes = etapes || []; };
  /* Pages d'aide (avec vidéo facultative) : {titre, texte, video:'https://…'} */
  G.page = function (p) { G._pages.push(p); };
  G.lancerVisite = function () {
    if (!S.aDom || !G._etapes.length) return;
    var i = 0, bulle = null;
    function fin() { if (bulle) bulle.remove(); document.querySelectorAll('.sc-cible').forEach(function (x) { x.classList.remove('sc-cible'); }); S.stock.ecrire('visite-faite-' + S.conf.version.split('.')[0], true); }
    function montrer() {
      if (bulle) bulle.remove();
      document.querySelectorAll('.sc-cible').forEach(function (x) { x.classList.remove('sc-cible'); });
      var e = G._etapes[i]; if (!e) return fin();
      var cible = e.selecteur && document.querySelector(e.selecteur);
      bulle = S.ui.el('<div class="sc-bulle sc-visite"><p></p><div class="sc-actions"><small>' + (i + 1) + ' / ' + G._etapes.length + '</small><button class="sc-btn">Passer</button><button class="sc-btn sc-prim">' + (i === G._etapes.length - 1 ? 'Terminer' : 'Suivant') + '</button></div></div>');
      bulle.querySelector('p').textContent = e.texte;
      var b = bulle.querySelectorAll('button'); b[0].onclick = fin; b[1].onclick = function () { i++; montrer(); };
      document.body.appendChild(bulle);
      if (cible) {
        cible.classList.add('sc-cible'); cible.scrollIntoView && cible.scrollIntoView({block: 'center'});
        var r = cible.getBoundingClientRect();
        bulle.style.top = Math.min(racine.innerHeight - 160, r.bottom + 10) + 'px';
        bulle.style.left = Math.max(10, Math.min(racine.innerWidth - 330, r.left)) + 'px';
      } else { bulle.style.top = '40%'; bulle.style.left = 'calc(50% - 160px)'; }
    }
    montrer();
  };
  G.ouvrir = function () {
    S.ui.panneau('Aide — ' + S.conf.logiciel,
      '<p><button class="sc-btn sc-prim sc-revoir">Revoir la visite guidée</button> <button class="sc-btn sc-rac">Raccourcis clavier</button></p>' +
      G._pages.map(function (p) {
        return '<details><summary>' + S.u.esc(p.titre) + '</summary><p>' + S.u.esc(p.texte) + '</p>' +
          (p.video ? '<p><a href="' + S.u.esc(p.video) + '" target="_blank" rel="noopener">▶ Voir le tutoriel vidéo</a></p>' : '') + '</details>';
      }).join('') + '<p class="sc-note">Socle ' + S.version + ' · ' + S.u.esc(S.conf.logiciel) + ' ' + S.u.esc(S.conf.version) + '</p>',
      {apres: function (p) {
        p.querySelector('.sc-revoir').onclick = function () { S.ui.fermerPanneau(); G.lancerVisite(); };
        p.querySelector('.sc-rac').onclick = function () { S.recherche.feuilleRaccourcis(); };
      }});
  };
  /* Bulles : tout élément avec data-aide="texte" montre une bulle au survol prolongé */
  G._init = function () {
    if (!S.aDom) return;
    var minuteur = null, bulle = null;
    document.addEventListener('mouseover', function (e) {
      var t = e.target.closest && e.target.closest('[data-aide]'); clearTimeout(minuteur);
      if (bulle) { bulle.remove(); bulle = null; }
      if (!t) return;
      minuteur = setTimeout(function () {
        bulle = S.ui.el('<div class="sc-bulle sc-infobulle"></div>'); bulle.textContent = t.dataset.aide;
        var r = t.getBoundingClientRect(); bulle.style.top = (r.bottom + 6) + 'px'; bulle.style.left = Math.max(6, Math.min(racine.innerWidth - 290, r.left)) + 'px';
        document.body.appendChild(bulle);
      }, 600);
    });
    setTimeout(function () { if (G._etapes.length && !S.stock.lire('visite-faite-' + S.conf.version.split('.')[0], false)) G.lancerVisite(); }, 1500);
  };

  /* ---------- Traduction (français par défaut) ---------- */
  var TR = {langue: 'fr', dicos: {
    en: {'Rechercher': 'Search', 'Sauvegarde faite': 'Backup done', 'Annulé': 'Undone', 'Rétabli': 'Redone', 'Notifications': 'Notifications', 'Aide': 'Help', 'Réglages': 'Settings', 'Corbeille': 'Bin', 'Profil': 'Profile', 'Assistant': 'Assistant', 'Hors ligne': 'Offline', 'En ligne': 'Online'},
    es: {'Rechercher': 'Buscar', 'Sauvegarde faite': 'Copia hecha', 'Annulé': 'Deshecho', 'Rétabli': 'Rehecho', 'Notifications': 'Notificaciones', 'Aide': 'Ayuda', 'Réglages': 'Ajustes', 'Corbeille': 'Papelera', 'Profil': 'Perfil', 'Assistant': 'Asistente', 'Hors ligne': 'Sin conexión', 'En ligne': 'En línea'}
  }};
  TR.t = function (texte) { var d = TR.dicos[TR.langue]; return (d && d[texte]) || texte; };
  TR.ajouter = function (langue, dico) { TR.dicos[langue] = Object.assign(TR.dicos[langue] || {}, dico); };
  TR.choisir = function (l) { TR.langue = l; S.stock.ecrire('langue', l); S.emettre('langue', l); };
  TR._init = function () { TR.langue = S.stock.lire('langue', 'fr'); };

  S.accessibilite = A;
  S.aide = G;
  S.traduction = TR;
  S.t = TR.t;
})(typeof window !== 'undefined' ? window : globalThis);
