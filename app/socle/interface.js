/*
 * Socle 2.0 — Interface commune : barre d'état (enregistré, réseau, profil, version,
 * recherche, assistant, notifications) et panneau « Réglages communs »
 * (sauvegardes, profils, affichage, sécurité, IA, historique, corbeille, usage, démo, plantages).
 *
 *   Socle.ui.installer({barre: true});   // barre en bas, si le logiciel n'a pas déjà la sienne
 *   Socle.ui.reglages();                  // ouvre le panneau (aussi : Ctrl+,)
 */
(function (racine) {
  'use strict';
  var S = racine.Socle;
  var e = function (s) { return S.u.esc(s); };

  S.ui.installer = function (opts) {
    opts = opts || {};
    if (!S.aDom) return;
    function poser() {
      if (opts.barre !== false && !document.querySelector('.sc-barre')) {
        var b = S.ui.el('<footer class="sc-barre" role="status">' +
          '<span class="sc-enreg">● Enregistré</span><span class="sc-etat-reseau"></span><span class="sc-profil-nom"></span>' +
          '<span class="sc-demo-badge">MODE DÉMO</span><span class="sc-esp"></span>' +
          '<button data-aide="Recherche universelle (Ctrl+K)" class="sc-b-rech">🔍 Rechercher <kbd>Ctrl K</kbd></button>' +
          '<button data-aide="Assistant IA (Ctrl+I)" class="sc-b-ia">💡</button>' +
          '<button data-aide="Notifications" class="sc-b-cloche">🔔<span class="sc-cloche-n" hidden></span></button>' +
          '<button data-aide="Réglages communs (Ctrl+,)" class="sc-b-reg">⚙</button>' +
          '<span class="sc-version">' + e(S.conf.logiciel) + ' ' + e(S.conf.version) + '</span></footer>');
        b.querySelector('.sc-b-rech').onclick = function () { S.recherche.ouvrir(); };
        b.querySelector('.sc-b-ia').onclick = function () { S.ia.ouvrir(); };
        b.querySelector('.sc-b-cloche').onclick = function () { S.notifications.ouvrirCentre(); };
        b.querySelector('.sc-b-reg').onclick = function () { S.ui.reglages(); };
        b.querySelector('.sc-profil-nom').onclick = function () { S.famille.choisirProfilAvecCode(); };
        document.body.appendChild(b);
        document.documentElement.classList.add('sc-avec-barre');
      }
      majBarre();
      S.notifications._badge();
      S.sur('profil', majBarre);
      S.sur('modification', function () { var x = document.querySelector('.sc-enreg'); if (x) { x.textContent = '◌ Modifié'; x.classList.add('sc-modif'); } });
      S.sur('sauvegarde', function () { var x = document.querySelector('.sc-enreg'); if (x) { x.textContent = '● Enregistré'; x.classList.remove('sc-modif'); } });
      S.horsligne._init && S.emettre('reseau', S.horsligne.enLigne());
      var r = document.querySelector('.sc-etat-reseau'); if (r) r.textContent = S.horsligne.enLigne() ? '● En ligne' : '○ Hors ligne';
    }
    if (document.body) poser(); else document.addEventListener('DOMContentLoaded', poser);
    S.raccourci('Ctrl+,', 'Réglages communs', S.ui.reglages);
    S.recherche.commande('Réglages communs', S.ui.reglages, 'Ctrl+,');
    S.recherche.commande('Sauvegarder maintenant', function () { S.sauvegarde.sauvegarder('manuelle').then(function () { S.notifications.toast('Sauvegarde faite', 'ok'); }); }, 'Ctrl+Maj+S');
    S.recherche.commande('Restaurer une sauvegarde', function () { S.ui.reglages('sauvegardes'); });
    S.recherche.commande('Ouvrir la corbeille', function () { S.ui.reglages('historique'); });
    S.recherche.commande('Changer de profil', function () { S.famille.choisirProfilAvecCode(); });
    S.recherche.commande('Mode sombre / clair', function () { var r = S.accessibilite.reglages(); S.accessibilite.regler({theme: r.theme === 'sombre' ? 'clair' : 'sombre'}); }, 'Ctrl+Maj+D');
    S.recherche.commande('Aide et visite guidée', function () { S.aide.ouvrir(); }, 'F1');
    S.recherche.commande('Verrouiller', function () { S.securite.verrouiller(); }, 'Ctrl+Maj+L');
  };
  function majBarre() {
    var p = S.profils.actif(), x = document.querySelector('.sc-profil-nom');
    if (x) x.textContent = (p.avatar || '🙂') + ' ' + p.nom;
  }

  /* ---------- Panneau Réglages communs ---------- */
  var ONGLETS = [
    ['sauvegardes', 'Sauvegardes'], ['profils', 'Profils'], ['affichage', 'Affichage'], ['securite', 'Sécurité'],
    ['ia', 'Assistant IA'], ['communs', 'Partage et société'], ['historique', 'Historique et corbeille'], ['usage', 'Statistiques'], ['avance', 'Avancé']
  ];
  S.ui.reglages = function (onglet) {
    onglet = typeof onglet === 'string' ? onglet : 'sauvegardes';
    var p = S.ui.panneau('Réglages communs', '<nav class="sc-onglets">' + ONGLETS.map(function (o) {
      return '<button data-o="' + o[0] + '" class="' + (o[0] === onglet ? 'sc-on' : '') + '">' + o[1] + '</button>';
    }).join('') + '</nav><div class="sc-contenu">Chargement…</div>');
    p.classList.add('sc-large');
    p.querySelectorAll('.sc-onglets button').forEach(function (b) { b.onclick = function () { S.ui.reglages(b.dataset.o); }; });
    var c = p.querySelector('.sc-contenu');
    Promise.resolve(VUES[onglet](c)).catch(function (err) { c.innerHTML = '<p class="sc-bad">' + e(err.message) + '</p>'; });
  };
  function q(c, s) { return c.querySelector(s); }
  function admin(c) { if (!S.profils.peut('reglages')) { c.innerHTML = '<p class="sc-vide">Réservé au profil administrateur.</p>'; return false; } return true; }

  var VUES = {
    sauvegardes: async function (c) {
      var l = await S.sauvegarde.liste(), d = S.stock.lire('sauvegarde-dossier2', '');
      var ou = S.sauvegarde._cible() === undefined ? '' : (S.conf.pont && S.conf.pont.ecrireSauvegarde ? 'Dans Documents/Didail/Sauvegardes' : 'Dans ce navigateur (5 dernières) — exportez un fichier pour la garder ailleurs');
      c.innerHTML = '<p>' + e(ou) + '</p><p><button class="sc-btn sc-prim sc-sv">Sauvegarder maintenant</button> <button class="sc-btn sc-ex">Exporter un fichier…</button> <label class="sc-btn">Importer un fichier…<input type="file" accept=".json" hidden></label></p>' +
        (S.conf.pont && S.conf.pont.choisirDossier ? '<p>2ᵉ copie (NAS, Google Drive…) : <b>' + e(d || 'aucune') + '</b> <button class="sc-btn sc-d2">Choisir…</button></p>' : '') +
        '<table class="sc-table"><tr><th>Date</th><th>Type</th><th>Version</th><th></th></tr>' + l.map(function (s) {
          return '<tr><td>' + e(S.u.dateFr(s.date)) + '</td><td>' + e(s.raison) + '</td><td>' + e(s.version) + '</td><td><button class="sc-lien" data-id="' + e(s.id) + '">Restaurer</button></td></tr>';
        }).join('') + '</table>' + (l.length ? '' : '<p class="sc-vide">Pas encore de sauvegarde.</p>');
      q(c, '.sc-sv').onclick = function () { S.sauvegarde.sauvegarder('manuelle').then(function () { S.notifications.toast('Sauvegarde faite', 'ok'); S.ui.reglages('sauvegardes'); }); };
      q(c, '.sc-ex').onclick = function () {
        var mdp = racine.prompt('Mot de passe pour chiffrer le fichier (laisser vide = non chiffré) :', '');
        if (mdp === null) return;
        S.sauvegarde.exporterFichier(mdp || null).then(function (n) { S.notifications.toast('Fichier exporté : ' + n, 'ok'); });
      };
      q(c, 'input[type=file]').onchange = function (ev) {
        var f = ev.target.files[0]; if (!f) return;
        f.text().then(function (t) {
          return S.sauvegarde.importerTexte(t).catch(function (err) {
            if (err.motDePasse) return S.sauvegarde.importerTexte(t, racine.prompt('Mot de passe du fichier :'));
            throw err;
          });
        }).then(function () { S.notifications.toast('Données importées', 'ok'); if (S.conf.recharger) S.conf.recharger(); else racine.location.reload(); })
          .catch(function (err) { S.notifications.toast(err.message, 'bad'); });
      };
      var d2 = q(c, '.sc-d2'); if (d2) d2.onclick = async function () { var x = await S.conf.pont.choisirDossier(); if (x) { S.stock.ecrire('sauvegarde-dossier2', x); S.ui.reglages('sauvegardes'); } };
      c.querySelectorAll('[data-id]').forEach(function (b) {
        b.onclick = function () { S.ui.confirmer('Remettre les données de cette sauvegarde ? (L’état actuel est sauvegardé avant, vous pourrez revenir en arrière.)', function () { S.sauvegarde.restaurer(b.dataset.id); }); };
      });
    },
    profils: function (c) {
      var l = S.profils.liste(), act = S.profils.actif();
      c.innerHTML = '<table class="sc-table"><tr><th></th><th>Nom</th><th>Rôle</th><th>Âge</th><th>Écran / jour</th><th>Points</th><th></th></tr>' + l.map(function (p) {
        var cn = S.badges.carnet(p.id);
        return '<tr><td>' + e(p.avatar) + '</td><td>' + e(p.nom) + (p.id === act.id ? ' <small>(actif)</small>' : '') + '</td><td>' + e(p.role) + '</td><td>' + e(p.age || '') + '</td><td>' + (p.minutesParJour ? p.minutesParJour + ' min (' + S.ecran.utilise(p.id) + ' utilisées)' : '—') + '</td><td>' + cn.points + ' · niv. ' + cn.niveau + ' · ' + cn.badges.length + ' 🏅</td><td><button class="sc-lien" data-c="' + e(p.id) + '">Choisir</button>' + (S.profils.peut('reglages') && p.id !== act.id ? ' <button class="sc-lien" data-r="' + e(p.id) + '">Retirer</button>' : '') + '</td></tr>';
      }).join('') + '</table>' + (S.profils.peut('reglages') ? '<h3>Ajouter un profil</h3><p class="sc-form"><input class="n" placeholder="Prénom"> <select class="r"><option value="adulte">Adulte</option><option value="enfant">Enfant</option><option value="admin">Administrateur</option><option value="invite">Invité (lecture seule)</option></select> <input class="a" type="number" min="1" max="99" placeholder="Âge" style="width:5em"> <input class="m" type="number" min="0" placeholder="Min/jour" style="width:6em"> <input class="v" placeholder="🙂" style="width:3em"> <button class="sc-btn sc-prim sc-aj">Ajouter</button></p><p class="sc-note">Les enfants de 6 ans et moins ont le mode simple (grosses images). « Min/jour » = temps d’écran maximum (0 = sans limite).</p>' : '');
      c.querySelectorAll('[data-c]').forEach(function (b) { b.onclick = function () { S.profils.choisir(b.dataset.c); S.ui.reglages('profils'); }; });
      c.querySelectorAll('[data-r]').forEach(function (b) { b.onclick = function () { try { S.profils.retirer(b.dataset.r); S.ui.reglages('profils'); } catch (err) { S.notifications.toast(err.message, 'bad'); } }; });
      var aj = q(c, '.sc-aj'); if (aj) aj.onclick = function () {
        try { S.profils.ajouter({nom: q(c, '.n').value.trim(), role: q(c, '.r').value, age: +q(c, '.a').value || null, minutesParJour: +q(c, '.m').value || 0, avatar: q(c, '.v').value || '🙂'}); S.ui.reglages('profils'); }
        catch (err) { S.notifications.toast(err.message, 'bad'); }
      };
    },
    affichage: function (c) {
      var r = S.accessibilite.reglages();
      function sel(nom, opts) { return '<select data-k="' + nom + '">' + opts.map(function (o) { return '<option value="' + o[0] + '"' + (String(r[nom]) === String(o[0]) ? ' selected' : '') + '>' + o[1] + '</option>'; }).join('') + '</select>'; }
      c.innerHTML = '<p class="sc-form"><label>Thème ' + sel('theme', [['auto', 'Comme le système'], ['clair', 'Clair'], ['sombre', 'Sombre']]) + '</label></p>' +
        '<p class="sc-form"><label>Décor de saison ' + sel('saison', [['auto', 'Automatique (' + S.accessibilite.saisonDu() + ')'], ['aucune', 'Aucun'], ['noel', 'Noël'], ['printemps', 'Printemps'], ['ete', 'Été'], ['automne', 'Automne'], ['halloween', 'Halloween'], ['hiver', 'Hiver']]) + '</label></p>' +
        '<p class="sc-form"><label>Taille du texte <input data-k="texte" type="range" min="80" max="160" step="10" value="' + r.texte + '"> <span>' + r.texte + ' %</span></label></p>' +
        '<p class="sc-form"><label>Niveau d’affichage des calculs <select class="sc-niv"><option value="simple">Simple — la réponse en clair</option><option value="detail">Détail — les étapes</option><option value="expert">Expert — formules, normes, coefficients</option></select></label></p>' +
        '<p class="sc-form"><label>Densité ' + sel('densite', [['confort', 'Confort'], ['compacte', 'Compacte'], ['gros', 'Gros boutons (gants, chantier)']]) + '</label></p>' +
        '<p class="sc-form"><label><input data-k="contraste" type="checkbox"' + (r.contraste ? ' checked' : '') + '> Contraste renforcé</label> <label><input data-k="animations" type="checkbox"' + (r.animations ? ' checked' : '') + '> Animations</label></p>' +
        '<p class="sc-form"><label>Vitesse de lecture à voix haute <input data-k="voix" type="range" min="0.6" max="1.6" step="0.1" value="' + r.voix + '"></label> <button class="sc-btn sc-essai">Essayer</button></p>' +
        '<p class="sc-form"><label>Langue <select class="sc-lg"><option value="fr">Français</option><option value="en">English</option><option value="es">Español</option></select></label> <small>(textes communs ; le reste du logiciel reste en français pour l’instant)</small></p>';
      c.querySelectorAll('[data-k]').forEach(function (i) {
        i.onchange = i.oninput = function () {
          var v = i.type === 'checkbox' ? i.checked : i.type === 'range' ? +i.value : i.value;
          var o = {}; o[i.dataset.k] = v; S.accessibilite.regler(o);
          if (i.dataset.k === 'texte') i.nextElementSibling.textContent = v + ' %';
        };
      });
      q(c, '.sc-essai').onclick = function () { S.accessibilite.lire('Bonjour, voici la lecture à voix haute de ' + S.conf.logiciel + '.'); };
      var nv = q(c, '.sc-niv'); nv.value = S.carrefour.niveau(); nv.onchange = function () { S.carrefour.choisirNiveau(nv.value); };
      var lg = q(c, '.sc-lg'); lg.value = S.traduction.langue; lg.onchange = function () { S.traduction.choisir(lg.value); };
    },
    securite: function (c) {
      if (!admin(c)) return;
      var v = S.stock.lire('verrou', null);
      c.innerHTML = '<p>' + (v ? '🔒 Un code de verrouillage est actif. Verrouillage automatique après <input class="dl" type="number" min="0" value="' + (v.minutes || 0) + '" style="width:4em"> min d’inactivité (0 = jamais).' : 'Aucun code de verrouillage.') + '</p>' +
        '<p class="sc-form"><input class="cd" type="password" inputmode="numeric" maxlength="8" placeholder="Nouveau code (4 à 8 chiffres)"> <button class="sc-btn sc-prim sc-def">' + (v ? 'Changer le code' : 'Définir un code') + '</button>' + (v ? ' <button class="sc-btn sc-ret">Retirer le code</button>' : '') + '</p>' +
        '<p class="sc-note">Conseillé pour Le Carnet de Bourse, Le Carnet de Comptes et la gestion d’affaires. Le code sert aussi de « code parent » pour quitter un profil enfant. Les fichiers exportés peuvent être chiffrés (AES-256) par mot de passe.</p>';
      q(c, '.sc-def').onclick = function () { S.securite.definirCode(q(c, '.cd').value).then(function () { S.notifications.toast('Code enregistré', 'ok'); S.ui.reglages('securite'); }).catch(function (err) { S.notifications.toast(err.message, 'bad'); }); };
      var r = q(c, '.sc-ret'); if (r) r.onclick = function () { S.securite.retirerCode(); S.ui.reglages('securite'); };
      var dl = q(c, '.dl'); if (dl) dl.onchange = function () { S.securite.delai(+dl.value); };
    },
    ia: function (c) {
      if (!admin(c)) return;
      var r = S.ia.reglages();
      c.innerHTML = '<p class="sc-form"><label>Clé Gemini <input class="k" type="password" value="' + e(r.cle) + '" style="width:22em"></label> <a href="https://aistudio.google.com/apikey" target="_blank" rel="noopener">Obtenir une clé gratuite</a></p>' +
        '<p class="sc-form"><label>Modèle <input class="m" value="' + e(r.modele) + '"></label> <label>Plafond par jour <input class="p" type="number" min="1" value="' + r.plafondJour + '" style="width:5em"></label></p>' +
        '<p>Restant aujourd’hui : <b>' + S.ia.restantAujourdhui() + '</b> demandes. Les réponses déjà données sont gardées en mémoire (pas de nouvelle demande pour la même question).</p>' +
        '<p><button class="sc-btn sc-prim sc-ok">Enregistrer</button> <button class="sc-btn sc-test">Tester</button> <button class="sc-btn sc-vc">Vider le cache</button></p><p class="sc-res"></p>';
      q(c, '.sc-ok').onclick = function () { S.ia.regler({cle: q(c, '.k').value.trim(), modele: q(c, '.m').value.trim() || 'gemini-2.5-flash', plafondJour: +q(c, '.p').value || 200}); S.notifications.toast('Réglages IA enregistrés', 'ok'); };
      q(c, '.sc-test').onclick = function () { q(c, '.sc-res').textContent = '…'; S.ia.demander('Réponds seulement « OK ».', {sansCache: true, contexte: null}).then(function (x) { q(c, '.sc-res').textContent = '✅ ' + x.texte + ' (' + x.source + ')'; }).catch(function (err) { q(c, '.sc-res').textContent = '❌ ' + err.message; }); };
      q(c, '.sc-vc').onclick = function () { S.stock.ecrire('ia-cache', {}); S.notifications.toast('Cache vidé', 'ok'); };
    },
    communs: function (c) {
      var en = S.carrefour.entete(), part = S.carrefour.partage();
      var champs = [['societe', 'Société'], ['adresse', 'Adresse'], ['cp', 'Code postal'], ['ville', 'Ville'], ['tel', 'Téléphone'], ['mail', 'Courriel'], ['siret', 'SIRET'], ['mentions', 'Mentions bas de page']];
      c.innerHTML = '<h3>Réglages partagés entre tous les logiciels</h3><p><label><input type="checkbox" class="sc-part"' + (part ? ' checked' : '') + '> Ce logiciel utilise les réglages communs</label></p>' +
        '<p class="sc-note">Thème, taille du texte, densité, langue, niveau d’affichage, clé de l’assistant IA, code de verrouillage, profils et en-tête société : changés ici ou dans n’importe quel logiciel, ils s’appliquent partout (fichier Documents/Didail/reglages-communs.json).</p>' +
        '<h3>En-tête société (PDF, devis, notes de calcul)</h3>' + champs.map(function (x) { return '<p class="sc-form"><label>' + x[1] + ' <input data-e="' + x[0] + '" value="' + e(en[x[0]] || '') + '" style="width:22em"></label></p>'; }).join('') +
        '<p><button class="sc-btn sc-prim sc-ent">Enregistrer l’en-tête</button></p>' +
        '<h3>Le Carrefour</h3><p><button class="sc-btn sc-car">Ouvrir le Carrefour (Ctrl+Maj+K)</button> <button class="sc-btn sc-fen">Fenêtre et dispositions</button> <button class="sc-btn sc-nv">Quoi de neuf</button> <button class="sc-btn sc-pro">Prochainement et mes idées</button></p>' +
        '<p><label><input type="checkbox" class="sc-ast"' + (S.stock.lire('astuces', true) !== false ? ' checked' : '') + '> Montrer une astuce par jour au démarrage</label></p>';
      q(c, '.sc-part').onchange = function (ev) { S.stock.ecrire('commun-actif', ev.target.checked); if (ev.target.checked) S.carrefour.relireReglages(); };
      q(c, '.sc-ent').onclick = function () { var o = {}; c.querySelectorAll('[data-e]').forEach(function (i) { o[i.dataset.e] = i.value.trim(); }); S.stock.ecrire('entete', o); S.notifications.toast('En-tête enregistré pour tous les logiciels', 'ok'); };
      q(c, '.sc-car').onclick = function () { S.carrefour.ouvrir(); };
      q(c, '.sc-fen').onclick = function () { S.fenetre.ouvrirDispositions(); };
      q(c, '.sc-nv').onclick = function () { S.carrefour.montrerNouveautes(true); };
      q(c, '.sc-pro').onclick = function () { S.carrefour.ouvrirProchainement(); };
      q(c, '.sc-ast').onchange = function (ev) { S.stock.ecrire('astuces', ev.target.checked); };
    },
    historique: function (c) {
      var j = S.historique.journal().slice(0, 40), co = S.corbeille.liste();
      c.innerHTML = '<p><button class="sc-btn sc-an">↶ Annuler (Ctrl+Z)</button> <button class="sc-btn sc-re">↷ Rétablir (Ctrl+Maj+Z)</button></p>' +
        '<h3>Corbeille (' + co.length + ') — vidée automatiquement après 30 jours</h3>' + (co.length ? '<table class="sc-table">' + co.map(function (x) {
          return '<tr><td>' + e(x.libelle) + '</td><td>' + e(x.type) + '</td><td>' + e(S.u.dateFr(x.quand)) + '</td><td><button class="sc-lien" data-id="' + e(x.id) + '">Restaurer</button></td></tr>';
        }).join('') + '</table>' + (S.profils.peut('supprimer') ? '<p><button class="sc-btn sc-vd">Vider la corbeille</button></p>' : '') : '<p class="sc-vide">La corbeille est vide.</p>') +
        '<h3>Dernières modifications</h3>' + (j.length ? '<table class="sc-table">' + j.map(function (x) {
          return '<tr><td>' + e(S.u.dateFr(x.quand)) + '</td><td>' + e(x.qui) + '</td><td>' + e(x.libelle || x.cle) + '</td></tr>';
        }).join('') + '</table>' : '<p class="sc-vide">Aucune modification notée.</p>');
      q(c, '.sc-an').onclick = function () { S.historique.annuler(); S.ui.reglages('historique'); };
      q(c, '.sc-re').onclick = function () { S.historique.retablir(); S.ui.reglages('historique'); };
      c.querySelectorAll('[data-id]').forEach(function (b) { b.onclick = function () { S.corbeille.restaurer(b.dataset.id); S.notifications.toast('Restauré', 'ok'); S.ui.reglages('historique'); }; });
      var vd = q(c, '.sc-vd'); if (vd) vd.onclick = function () { S.ui.confirmer('Vider définitivement la corbeille ?', function () { S.corbeille.vider(); S.ui.reglages('historique'); }); };
    },
    usage: function (c) {
      var t = S.usage.classement(25), dm = S.perf.demarrage();
      c.innerHTML = '<p class="sc-note">Ces chiffres restent sur cet ordinateur. Ils servent à savoir quels écrans servent vraiment.</p>' +
        '<table class="sc-table"><tr><th>Écran / action</th><th>Fois</th><th>Dernière</th></tr>' + t.map(function (x) { return '<tr><td>' + e(x.quoi) + '</td><td>' + x.n + '</td><td>' + e(x.dernier) + '</td></tr>'; }).join('') + '</table>' +
        '<h3>Démarrage</h3><p>' + dm.map(function (m) { return e(m.nom) + ' : ' + m.ms + ' ms'; }).join(' · ') + '</p><p><button class="sc-btn sc-ef">Remettre à zéro</button></p>';
      q(c, '.sc-ef').onclick = function () { S.usage.effacer(); S.ui.reglages('usage'); };
    },
    avance: function (c) {
      var pl = S.plantages.liste().slice(0, 10), fa = S.horsligne.enAttente();
      c.innerHTML = '<h3>Mode démo</h3><p>' + (S.demo.actif() ? 'Le mode démo est <b>actif</b> : les données affichées sont fictives, vos vraies données sont mises de côté. <button class="sc-btn sc-prim sc-dm">Revenir à mes données</button>' : 'Pour montrer le logiciel (au groupe, à des collègues) sans dévoiler noms, téléphones, adresses et prix. <button class="sc-btn sc-dm">Activer le mode démo</button>') + '</p>' +
        '<h3>Actions en attente de réseau (' + fa.length + ')</h3>' + (fa.length ? '<p><button class="sc-btn sc-rj">Réessayer maintenant</button></p>' : '<p class="sc-vide">Rien en attente.</p>') +
        '<h3>Plantages notés (' + pl.length + ')</h3>' + (pl.length ? '<table class="sc-table">' + pl.map(function (x, i) { return '<tr><td>' + e(S.u.dateFr(x.quand)) + '</td><td>' + e(x.message) + (x.fois > 1 ? ' (×' + x.fois + ')' : '') + '</td><td>' + (S.conf.depot ? '<a href="' + e(S.plantages.lienGitHub(x)) + '" target="_blank" rel="noopener">Signaler</a>' : '') + '</td></tr>'; }).join('') + '</table>' : '<p class="sc-vide">Aucun plantage. 👍</p>') +
        '<h3>À propos</h3><p>' + e(S.conf.logiciel) + ' ' + e(S.conf.version) + ' · socle ' + S.version + ' · suite ' + e((S.SUITES[S.conf.suite] || {}).nom || S.conf.suite) + '</p><p class="sc-mention-apropos">' + e(S.mention.TEXTE) + '</p>';
      q(c, '.sc-dm').onclick = function () {
        S.ui.fermerPanneau();
        if (S.demo.actif()) { S.demo.desactiver(); S.notifications.toast('Vos vraies données sont revenues', 'ok'); } else { S.demo.activer(null, S.conf.demo); S.notifications.toast('Mode démo : données fictives', 'warn'); }
        if (S.conf.recharger) S.conf.recharger(); else racine.location.reload();
      };
      var rj = q(c, '.sc-rj'); if (rj) rj.onclick = function () { S.horsligne.rejouer().then(function () { S.ui.reglages('avance'); }); };
    }
  };

  /* ---------- Mention de propriété (3.2.0) ----------
   * « © DIDIER BELTRAN — Toute reproduction et modification du logiciel est interdite. »
   * Placée dans la barre du bas de la fenêtre (visible sur l'accueil et partout) :
   *   1. S.conf.mentionDans (sélecteur choisi par le logiciel), sinon
   *   2. la barre d'état du socle (.sc-barre), sinon
   *   3. la barre d'état propre au logiciel (footer collé en bas), sinon
   *   4. une ligne fine en bas de la fenêtre.
   * Elle se remet toute seule si l'affichage est redessiné. Aussi dans « À propos ». */
  S.mention = {
    TEXTE: '© DIDIER BELTRAN — Toute reproduction et modification du logiciel est interdite.',
    COURT: '© DIDIER BELTRAN — reproduction et modification interdites',
    _el: function () {
      var x = document.createElement('span');
      x.className = 'sc-mention'; x.setAttribute('data-aide', S.mention.TEXTE); x.title = S.mention.TEXTE;
      x.textContent = S.mention.TEXTE;
      return x;
    },
    _cible: function () {
      var c = S.conf.mentionDans && document.querySelector(S.conf.mentionDans);
      if (c) return c;
      c = document.querySelector('.sc-barre'); if (c) return c;
      var h = window.innerHeight || 0;
      var f = Array.prototype.slice.call(document.querySelectorAll('footer')).filter(function (e) {
        if (e.closest('.sc-panneau, .modal, [role=dialog]')) return false;
        var r = e.getBoundingClientRect();
        return r.width > 300 && r.height > 0 && r.height < 60 && Math.abs(r.bottom - h) < 3;
      });
      return f[0] || null;
    },
    /* Texte complet si la place suffit, sinon version courte qui ne se coupe pas. */
    _ajuster: function (m) {
      if (!m.isConnected) return;
      m.classList.remove('sc-mention-court'); m.textContent = S.mention.TEXTE;
      if (m.scrollWidth > m.clientWidth + 1 || m.clientWidth === 0) {
        m.classList.add('sc-mention-court'); m.textContent = S.mention.COURT;
      }
    },
    _tient: function (m, cible) {
      var r = m.getBoundingClientRect(), c = cible.getBoundingClientRect();
      return r.width > 20 && r.right <= Math.min(c.right, window.innerWidth || c.right) + 1 && m.scrollWidth <= m.clientWidth + 1;
    },
    placer: function (force) {
      if (!S.aDom || !document.body) return;
      /* chemin rapide (sans mesure de la page) : la mention est toujours à sa place */
      var c0 = S.mention._cibleEl, m0 = S.mention._m;
      if (!force && c0 && m0 && c0.isConnected && m0.isConnected &&
          (c0.contains(m0) || (m0.classList.contains('sc-mention-seule') && S.mention._plein === c0)) &&
          !(S.conf.mentionDans && document.querySelector(S.conf.mentionDans) !== c0)) return;
      var deja = document.querySelectorAll('.sc-mention'), cible = S.mention._cible();
      S.mention._cibleEl = cible;
      if (cible) {
        if (deja.length === 1 && deja[0].classList.contains('sc-mention-seule') && S.mention._plein === cible) {
          S.mention._m = deja[0];
          deja[0].style.bottom = Math.max(0, Math.round((window.innerHeight || 0) - cible.getBoundingClientRect().top)) + 'px';
          return;
        }
        if (deja.length === 1 && cible.contains(deja[0])) { S.mention._m = deja[0]; S.mention._ajuster(deja[0]); if (S.mention._tient(deja[0], cible)) return; }
        else {
          Array.prototype.forEach.call(deja, function (x) { x.remove(); });
          var m = S.mention._el(), v = cible.querySelector('.sc-version'); S.mention._m = m;
          if (v) cible.insertBefore(m, v); else cible.appendChild(m);
          document.documentElement.classList.remove('sc-avec-mention');
          S.mention._ajuster(m);
          if (S.mention._tient(m, cible)) return;
        }
        /* barre trop pleine : ligne fine juste au-dessus de la barre */
        Array.prototype.forEach.call(document.querySelectorAll('.sc-mention'), function (x) { x.remove(); });
        S.mention._plein = cible;
        var au = S.mention._el(); au.classList.add('sc-mention-seule'); S.mention._m = au;
        au.style.bottom = Math.max(0, Math.round((window.innerHeight || 0) - cible.getBoundingClientRect().top)) + 'px';
        document.body.appendChild(au);
      } else {
        if (deja.length === 1 && deja[0].classList.contains('sc-mention-seule')) { S.mention._m = deja[0]; return; }
        Array.prototype.forEach.call(deja, function (x) { x.remove(); });
        var l = S.mention._el(); l.classList.add('sc-mention-seule'); S.mention._m = l;
        document.body.appendChild(l);
        document.documentElement.classList.add('sc-avec-mention');
      }
    },
    _init: function () {
      if (!S.aDom) return;
      var attente = null;
      function plus_tard() { if (attente) return; attente = setTimeout(function () { attente = null; S.mention.placer(); }, 150); }
      function go() {
        S.mention.placer();
        try { new MutationObserver(function (l) {
          for (var i = 0; i < l.length; i++) { var t = l[i].target; if (!(t.classList && (t.classList.contains('sc-mention')))) { plus_tard(); return; } }
        }).observe(document.body, {childList: true, subtree: true}); } catch (e) { /* vieux moteur : placement unique */ }
        setTimeout(function () { S.mention.placer(true); }, 1500);
        window.addEventListener('resize', function () { S.mention._plein = null; clearTimeout(S.mention._rz); S.mention._rz = setTimeout(function () { S.mention.placer(true); }, 200); });
      }
      if (document.body) setTimeout(go, 0); else document.addEventListener('DOMContentLoaded', go);
    }
  };
  S.ui._vues = VUES;
})(typeof window !== 'undefined' ? window : globalThis);
