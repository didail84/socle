/*
 * Socle 2.0 — Assistant IA commun. Points 5, 30, 31, 32, 33 (34 : voir CAHIER).
 *
 *  - Gemini (clé dans Réglages) dans l'appli ; Claude dans la page Claude ;
 *  - l'IA reçoit le contexte de l'écran ouvert (chantier, fiche…) ;
 *  - plafond de requêtes par jour, réponses mises en cache ;
 *  - si pas de réseau / pas de clé : règles hors ligne propres au logiciel ;
 *  - chaque réponse porte l'étiquette 🤖 « estimation IA » + la source.
 */
(function (racine) {
  'use strict';
  var S = racine.Socle;
  var I = {_regles: [], _suggestions: [], _contexte: null};
  var STYLE = 'Tu es l’assistant du logiciel « {logiciel} » de Didier Beltran. Réponds en français, court et concret. ' +
    'Si tu n’es pas sûr, dis-le. N’invente ni norme ni prix : signale « à vérifier ». ';

  I.reglages = function () {
    return Object.assign({cle: '', modele: 'gemini-2.5-flash', plafondJour: 200}, S.stock.lire('ia', {}));
  };
  I.regler = function (r) { S.stock.ecrire('ia', Object.assign(I.reglages(), r)); };

  /* Le logiciel dit ce qui est affiché : Socle.ia.contexte({type:'chantier', nom:'Apt', donnees:{…}}) */
  I.contexte = function (c) { I._contexte = c; };
  /* Règles hors ligne : fn(question, contexte) → texte ou null */
  I.regle = function (fn) { I._regles.push(fn); };

  function hash(s) { var h = 5381; for (var i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0; return (h >>> 0).toString(36); }
  function compteur() {
    var c = S.stock.lire('ia-compteur', {jour: '', n: 0});
    if (c.jour !== S.u.jour()) c = {jour: S.u.jour(), n: 0};
    return c;
  }
  I.restantAujourdhui = function () { return Math.max(0, I.reglages().plafondJour - compteur().n); };

  I.construirePrompt = function (question, opts) {
    var ctx = (opts && opts.contexte) || I._contexte;
    var p = STYLE.replace('{logiciel}', S.conf.logiciel);
    if (ctx) p += '\nContexte (écran ouvert) : ' + JSON.stringify(ctx).slice(0, 6000);
    return p + '\nQuestion : ' + question;
  };

  async function gemini(prompt, image, json) {
    var r = I.reglages();
    var parts = [{text: prompt}];
    if (image) parts.push({inline_data: {mime_type: image.type || 'image/jpeg', data: image.base64}});
    var corps = {contents: [{parts: parts}]};
    if (json) corps.generationConfig = {response_mime_type: 'application/json'};
    var rep = await fetch('https://generativelanguage.googleapis.com/v1beta/models/' + encodeURIComponent(r.modele) + ':generateContent', {
      method: 'POST', headers: {'Content-Type': 'application/json', 'x-goog-api-key': r.cle}, body: JSON.stringify(corps)
    });
    if (!rep.ok) throw new Error('Gemini a répondu ' + rep.status + (rep.status === 400 || rep.status === 403 ? ' (clé à vérifier dans Réglages)' : rep.status === 429 ? ' (trop de demandes, réessayez plus tard)' : ''));
    var j = await rep.json();
    var c0 = ((j.candidates || [])[0] || {}).content;
    if (!c0 || !c0.parts) throw new Error('Gemini n’a pas donné de réponse (contenu bloqué ou vide)');
    return c0.parts.map(function (x) { return x.text || ''; }).join('');
  }

  /* Demande principale → {texte, source:'gemini'|'claude'|'règles'|'cache', estimation:true} */
  I.demander = async function (question, opts) {
    opts = opts || {};
    var prompt = I.construirePrompt(question, opts);
    var cleCache = hash(prompt + (opts.image ? opts.image.base64.length : ''));
    var cache = S.stock.lire('ia-cache', {});
    if (cache[cleCache] && !opts.sansCache) return Object.assign({}, cache[cleCache], {source: 'cache'});

    var res = null;
    var enLigne = !S.horsligne || S.horsligne.enLigne();
    try {
      if (enLigne && typeof racine.claude !== 'undefined' && racine.claude.complete && !I.reglages().cle) {
        res = {texte: await racine.claude.complete(prompt), source: 'claude'};
      } else if (enLigne && I.reglages().cle) {
        var c = compteur();
        if (c.n >= I.reglages().plafondJour) throw new Error('Plafond IA du jour atteint (' + I.reglages().plafondJour + ' demandes) — modifiable dans Réglages');
        c.n++; S.stock.ecrire('ia-compteur', c);
        res = {texte: await gemini(prompt, opts.image, opts.json), source: 'gemini'};
      }
    } catch (e) {
      res = {erreur: e.message};
    }
    if (!res || res.erreur) {
      var ctx = opts.contexte || I._contexte;
      for (var i = 0; i < I._regles.length; i++) {
        var t = null; try { t = I._regles[i](question, ctx); } catch (e2) { t = null; }
        if (t) { res = {texte: t, source: 'règles', remarque: res && res.erreur}; break; }
      }
    }
    if (!res || res.erreur) throw new Error((res && res.erreur) || 'Pas d’IA disponible : ajoutez une clé Gemini dans Réglages, ou connectez-vous à Internet');
    res.estimation = res.source !== 'règles';
    res.etiquette = res.source === 'règles' ? '📚 règle du logiciel' : '🤖 estimation IA (' + res.source + ') — à vérifier';
    res.quand = S.u.maintenant();
    if (res.source !== 'règles') {
      cache[cleCache] = res;
      var k = Object.keys(cache); if (k.length > 300) delete cache[k[0]];
      S.stock.ecrire('ia-cache', cache);
    }
    return res;
  };

  I.resumer = function (objet, consigne) {
    return I.demander((consigne || 'Fais un résumé en 5 points maximum de ce dossier, avec ce qui reste à faire.') + '\n' + JSON.stringify(objet).slice(0, 12000), {contexte: null});
  };
  /* Photo → identification (plante, animal, pièce, carte, défaut d'ouvrage…) */
  I.identifier = function (image, quoi) {
    return I.demander('Identifie sur cette photo : ' + (quoi || 'l’objet principal') + '. Réponds en JSON {"nom":"","confiance":0-100,"details":"","a_verifier":""}.', {image: image, json: true, sansCache: false});
  };

  /* Suggestions proactives (sans IA, instantanées) :
     Socle.ia.suggestion(function(ctx){ if (ctx.bache && !ctx.geotextile) return 'Ce bassin n’a pas de géotextile'; }) */
  I.suggestion = function (fn) { I._suggestions.push(fn); };
  I.suggestions = function (ctx) {
    ctx = ctx || (I._contexte && I._contexte.donnees) || {};
    var t = [];
    I._suggestions.forEach(function (fn) { try { var r = fn(ctx); if (r) t = t.concat(r); } catch (e) { /* rien */ } });
    return t;
  };

  /* Comparaison avant/après de deux photos (point 35) */
  I.comparer = function (avant, apres, sujet) {
    return I.demander('Compare ces deux photos (avant puis après) de : ' + (sujet || 'ce lieu') + '. Liste les changements visibles et ce qui reste à faire.', {image: avant, sansCache: true})
      .then(function (r1) { return I.demander('Voici la photo « après ». Changements par rapport à cette description de l’avant : ' + r1.texte, {image: apres, sansCache: true}); });
  };

  I.ouvrir = function () {
    if (!S.aDom) return;
    S.ui.panneau('Assistant', '<div class="sc-ia"><div class="sc-ia-fil"></div>' +
      (I.suggestions().length ? '<div class="sc-ia-sugg">' + I.suggestions().map(function (s) { return '<p>💡 ' + S.u.esc(s) + '</p>'; }).join('') + '</div>' : '') +
      '<textarea rows="3" placeholder="Votre question…"></textarea><button class="sc-btn sc-prim">Demander</button>' +
      '<p class="sc-note">' + I.restantAujourdhui() + ' demandes restantes aujourd’hui</p></div>', {apres: function (p) {
      var ta = p.querySelector('.sc-ia textarea'), fil = p.querySelector('.sc-ia-fil'), b = p.querySelector('.sc-ia button');
      async function go() {
        var q = ta.value.trim(); if (!q) return;
        fil.insertAdjacentHTML('beforeend', '<p class="sc-q">' + S.u.esc(q) + '</p>'); ta.value = ''; b.disabled = true;
        try { var r = await I.demander(q); fil.insertAdjacentHTML('beforeend', '<div class="sc-r">' + S.u.esc(r.texte).replace(/\n/g, '<br>') + '<small>' + S.u.esc(r.etiquette) + '</small></div>'); }
        catch (e) { fil.insertAdjacentHTML('beforeend', '<div class="sc-r sc-bad">' + S.u.esc(e.message) + '</div>'); }
        b.disabled = false;
      }
      b.onclick = go; ta.onkeydown = function (e) { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) go(); }; ta.focus();
    }});
  };
  I._init = function () {
    S.raccourci('Ctrl+I', 'Assistant IA', I.ouvrir);
    if (S.recherche) S.recherche.commande('Demander à l’assistant IA', I.ouvrir, 'Ctrl+I');
  };

  S.ia = I;
})(typeof window !== 'undefined' ? window : globalThis);
