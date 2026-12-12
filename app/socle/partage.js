/*
 * Socle 3.3 — « Partager » : envoyer (WhatsApp, mail), imprimer, numériser, pièces jointes, contacts communs.
 *
 * Le logiciel n'a rien à coder : par défaut, on envoie / imprime la vue affichée (PDF de la page).
 * Il peut préciser ce qu'il envoie :
 *   S.conf.partage = function () { return {titre, texte, pdf: async () => Uint8Array|Blob, fichiers: [{nom, octets}], a: 'mail@…'}; };
 *   S.conf.contexte = function () { return {nom: 'Chantier Dupont'}; };   // dossier proposé pour les pièces jointes
 *   S.conf.surNumerisation = function (doc) { … };                       // reçoit {nom, octets (PDF), images}
 *
 * Accès : boutons 📤 🖨 📎 dans la barre du bas, Ctrl+Maj+E (envoyer), Ctrl+P (imprimer, si le logiciel
 * ne l'utilise pas déjà), Ctrl+Maj+J (documents), et Ctrl+K « Envoyer… / Imprimer / Numériser / Documents ».
 */
(function (racine) {
  'use strict';
  var S = racine.Socle;
  var P = S.partage = {};
  function pont() { return S.conf.pont || null; }
  function e(t) { return S.u.esc(t); }
  function toast(t, k) { if (S.notifications) S.notifications.toast(t, k || 'info'); }
  function q(r, s) { return r.querySelector(s); }
  P.MENTION = '© DIDIER BELTRAN — Toute reproduction et modification du logiciel est interdite.';

  /* ================= Utilitaires fichiers ================= */
  function versOctets(x) {
    if (!x) return Promise.resolve(null);
    if (x instanceof Uint8Array) return Promise.resolve(x);
    if (x instanceof ArrayBuffer) return Promise.resolve(new Uint8Array(x));
    if (typeof Blob !== 'undefined' && x instanceof Blob) return x.arrayBuffer().then(function (b) { return new Uint8Array(b); });
    if (typeof x === 'string') return Promise.resolve(new TextEncoder().encode(x));
    return Promise.resolve(null);
  }
  P.versOctets = versOctets;
  function typeDe(nom) {
    var x = String(nom).toLowerCase().split('.').pop();
    return {pdf: 'application/pdf', jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp', csv: 'text/csv', json: 'application/json', txt: 'text/plain', xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'}[x] || 'application/octet-stream';
  }
  function telechargerLocal(nom, o) {
    var a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([o], {type: typeDe(nom)})); a.download = nom;
    document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1500);
  }
  function nomPropre(t) { return String(t || 'Document').replace(/[<>:"/\\|?*\u0000-\u001f]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 80) || 'Document'; }
  function dateCourte() { var d = new Date(); return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
  function titreVue() {
    if (typeof document === 'undefined') return S.conf.logiciel;
    var h = document.querySelector('main h1, main h2, [role=main] h1, .vue h1, .vue h2, h1');
    var t = (h && h.textContent.trim()) || document.title || S.conf.logiciel;
    return t.slice(0, 90);
  }

  /* ================= PDF minimal (images JPEG → pages A4) ================= */
  P.pdfImages = function (images) { // images : [{jpeg: Uint8Array, l, h}]
    var enc = new TextEncoder(), morceaux = [], pos = 0, offs = [];
    function ajoute(x) { var b = typeof x === 'string' ? enc.encode(x) : x; morceaux.push(b); pos += b.length; }
    function objet(n, corps) { offs[n] = pos; ajoute(n + ' 0 obj\n'); corps.forEach(ajoute); ajoute('\nendobj\n'); }
    var n = images.length, kids = [];
    ajoute('%PDF-1.4\n%âãÏÓ\n');
    for (var i = 0; i < n; i++) kids.push((3 + i * 3) + ' 0 R');
    objet(1, ['<< /Type /Catalog /Pages 2 0 R >>']);
    objet(2, ['<< /Type /Pages /Count ' + n + ' /Kids [' + kids.join(' ') + '] >>']);
    images.forEach(function (im, i) {
      var W = 595.28, H = 841.89, m = 18, k = Math.min((W - 2 * m) / im.l, (H - 2 * m) / im.h);
      if (im.l > im.h) { W = 841.89; H = 595.28; k = Math.min((W - 2 * m) / im.l, (H - 2 * m) / im.h); }
      var w = im.l * k, h = im.h * k, x = (W - w) / 2, y = (H - h) / 2;
      var p = 3 + i * 3, flux = 'q ' + w.toFixed(2) + ' 0 0 ' + h.toFixed(2) + ' ' + x.toFixed(2) + ' ' + y.toFixed(2) + ' cm /Im' + i + ' Do Q';
      objet(p, ['<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ' + W.toFixed(2) + ' ' + H.toFixed(2) + '] /Resources << /XObject << /Im' + i + ' ' + (p + 2) + ' 0 R >> >> /Contents ' + (p + 1) + ' 0 R >>']);
      objet(p + 1, ['<< /Length ' + flux.length + ' >>\nstream\n', flux, '\nendstream']);
      objet(p + 2, ['<< /Type /XObject /Subtype /Image /Width ' + im.l + ' /Height ' + im.h + ' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ' + im.jpeg.length + ' >>\nstream\n', im.jpeg, '\nendstream']);
    });
    var total = 3 + n * 3, xref = pos;
    ajoute('xref\n0 ' + total + '\n0000000000 65535 f \n');
    for (var j = 1; j < total; j++) ajoute(('0000000000' + offs[j]).slice(-10) + ' 00000 n \n');
    ajoute('trailer\n<< /Size ' + total + ' /Root 1 0 R >>\nstartxref\n' + xref + '\n%%EOF');
    var out = new Uint8Array(pos), o = 0;
    morceaux.forEach(function (b) { out.set(b, o); o += b.length; });
    return out;
  };

  /* ================= Contacts communs (Documents/Didail/contacts.json) ================= */
  var C = S.contacts = {};
  C.liste = function () { return S.carrefour.lire('contacts.json', []).then(function (l) { return Array.isArray(l) ? l : []; }); };
  C.noter = function (c) { // {nom, tel, mail} — remonte en tête de liste
    if (!c || !(c.tel || c.mail)) return Promise.resolve();
    return S.carrefour.modifier('contacts.json', [], function (l) {
      l = Array.isArray(l) ? l : [];
      var cle = function (x) { return (x.tel || '').replace(/\D/g, '') + '|' + (x.mail || '').toLowerCase(); };
      var ancien = l.filter(function (x) { return (c.tel && x.tel && x.tel.replace(/\D/g, '') === c.tel.replace(/\D/g, '')) || (c.mail && x.mail && x.mail.toLowerCase() === c.mail.toLowerCase()); })[0] || {};
      var neuf = Object.assign({}, ancien, c, {nom: c.nom || ancien.nom || '', vu: S.u.maintenant(), n: (ancien.n || 0) + 1, logiciel: S.conf.logiciel});
      return [neuf].concat(l.filter(function (x) { return x !== ancien && cle(x) !== cle(neuf); })).slice(0, 300);
    });
  };
  C.oublier = function (i) { return S.carrefour.modifier('contacts.json', [], function (l) { l.splice(i, 1); return l; }); };
  /* 06 12 34 56 78 → 33612345678 (format WhatsApp) */
  C.telInternational = function (t) {
    var d = String(t || '').replace(/[^\d+]/g, '');
    if (!d) return '';
    if (d.indexOf('+') === 0) return d.slice(1);
    if (d.indexOf('00') === 0) return d.slice(2);
    if (d.length === 10 && d.charAt(0) === '0') return '33' + d.slice(1);
    return d;
  };

  /* ================= Contenu à partager ================= */
  P.contenu = function () {
    var c = null;
    try { c = typeof S.conf.partage === 'function' ? S.conf.partage() : null; } catch (x) { if (S.plantages) S.plantages.noter(x, 'partage'); }
    var explicite = !!c && Object.prototype.hasOwnProperty.call(c, 'pdf');
    c = Object.assign({titre: titreVue(), texte: '', fichiers: []}, c || {});
    if (!c.texte) c.texte = c.titre + ' — ' + S.conf.logiciel;
    if (!explicite && pont() && pont().pagePDF) c.pdf = function () { return P.pdfDeLaVue(c.titre); };
    return c;
  };
  P.pdfDeLaVue = function (titre) {
    var p = pont();
    if (!p || !p.pagePDF) return Promise.resolve(null);
    var ent = S.exports && S.exports.entete ? S.exports.entete() : '';
    return avecMiseEnPage(function () { return p.pagePDF({titre: titre || titreVue(), entete: ent, logiciel: S.conf.logiciel + ' ' + S.conf.version}); });
  };
  /* Prépare les fichiers à joindre : enregistrés dans Documents/Didail/Envois/<logiciel>/<date>/ */
  P.preparer = function (c, avecPdf) {
    var l = (c.fichiers || []).slice(), base = nomPropre(c.titre) + ' ' + dateCourte();
    var att = avecPdf && c.pdf ? Promise.resolve(c.pdf()).then(versOctets).then(function (o) { if (o) l.unshift({nom: base + '.pdf', octets: o}); }) : Promise.resolve();
    return att.then(function () {
      return Promise.all(l.map(function (f) {
        return versOctets(f.octets || f.contenu || f.blob).then(function (o) {
          if (!o) return null;
          var p = pont();
          if (p && p.enregistrerEnvoi) return p.enregistrerEnvoi(S.conf.logiciel, f.nom, o).then(function (ch) { return {nom: f.nom, chemin: ch, octets: o}; });
          return {nom: f.nom, octets: o};
        });
      }));
    }).then(function (r) { return r.filter(Boolean); });
  };

  /* ================= Envoyer ================= */
  P.whatsapp = function (opts) {
    var o = opts || {}, num = C.telInternational(o.tel);
    var url = 'https://wa.me/' + num + '?text=' + encodeURIComponent(o.texte || '');
    var p = pont();
    if (p && p.ouvrirExterne) return p.ouvrirExterne(url);
    racine.open(url, '_blank', 'noopener'); return Promise.resolve(true);
  };
  P.mail = function (opts) {
    var o = opts || {}, p = pont(), chemins = (o.fichiers || []).map(function (f) { return f.chemin; }).filter(Boolean);
    if (p && p.mailAvecPJ && chemins.length && p.plateforme === 'win32' && o.mode !== 'simple') {
      return p.mailAvecPJ(S.conf.logiciel, {a: o.a || '', sujet: o.sujet || '', corps: o.corps || '', chemins: chemins}).then(function (r) {
        if (r && r.erreur) { toast('Brouillon non ouvert (' + r.erreur + ') : le fichier est montré dans son dossier.', 'bad'); return p.montrerFichier(r.chemin); }
        return true;
      });
    }
    var url = 'mailto:' + encodeURIComponent(o.a || '') + '?subject=' + encodeURIComponent(o.sujet || '') + '&body=' + encodeURIComponent(o.corps || '');
    var ouvre = p && p.ouvrirExterne ? p.ouvrirExterne(url) : Promise.resolve(racine.location.href = url);
    return Promise.resolve(ouvre).then(function () { if (chemins.length && p && p.montrerFichier) return p.montrerFichier(chemins[0]); });
  };
  P.ouvrirEnvoyer = function () {
    var c = P.contenu(), a = c.a || '';
    C.liste().then(function (contacts) {
      var opts = contacts.slice(0, 40).map(function (x, i) { return '<option value="' + i + '">' + e((x.nom || x.mail || x.tel) + (x.tel ? ' · ' + x.tel : '') + (x.mail ? ' · ' + x.mail : '')) + '</option>'; }).join('');
      var win = pont() && pont().plateforme === 'win32';
      S.ui.panneau('Envoyer', '<p class="sc-aide">' + e(c.titre) + '</p>' +
        '<label>Destinataire récent<select class="sc-ct"><option value="">— nouveau —</option>' + opts + '</select></label>' +
        '<div class="sc-grille2"><label>Nom<input class="sc-nm" autocomplete="off"></label><label>Téléphone (WhatsApp)<input class="sc-tl" inputmode="tel" placeholder="06 12 34 56 78"></label></div>' +
        '<label>Mail<input class="sc-ml" type="email" value="' + e(a) + '" placeholder="nom@exemple.fr"></label>' +
        '<label>Message<textarea class="sc-tx" rows="5">' + e(c.texte) + '</textarea></label>' +
        (c.pdf || (c.fichiers || []).length ? '<label class="sc-ligne"><input type="checkbox" class="sc-pj" checked> Joindre ' + (c.pdf ? 'le PDF de « ' + e(c.titre) + ' »' : '') + ((c.fichiers || []).length ? (c.pdf ? ' et ' : '') + c.fichiers.length + ' fichier(s)' : '') + '</label>' : '') +
        '<div class="sc-actions sc-envoi"><button class="sc-btn sc-prim sc-wa">🟢 WhatsApp</button><button class="sc-btn sc-prim sc-mail">✉️ Mail</button><button class="sc-btn sc-cp">📋 Copier le texte</button>' + (c.pdf ? '<button class="sc-btn sc-dl">⬇ Enregistrer le PDF</button>' : '') + '</div>' +
        '<p class="sc-aide">WhatsApp s’ouvre avec le message prêt ; le PDF est enregistré et son dossier s’ouvre : glissez-le dans la conversation (WhatsApp ne permet pas de le joindre tout seul).' +
        (win ? ' Le mail s’ouvre en brouillon avec la pièce jointe (Outlook, ou votre logiciel de mail).' : ' Le mail s’ouvre avec le message ; le PDF est montré dans son dossier, à glisser dans le mail.') + '</p>', {apres: function (pn) {
          var sel = q(pn, '.sc-ct');
          sel.onchange = function () { var x = contacts[+sel.value] || {}; q(pn, '.sc-nm').value = x.nom || ''; q(pn, '.sc-tl').value = x.tel || ''; q(pn, '.sc-ml').value = x.mail || a; };
          function lire() { return {nom: q(pn, '.sc-nm').value.trim(), tel: q(pn, '.sc-tl').value.trim(), mail: q(pn, '.sc-ml').value.trim(), texte: q(pn, '.sc-tx').value, pj: !!q(pn, '.sc-pj') && q(pn, '.sc-pj').checked}; }
          function occupe(b, ok) { pn.querySelectorAll('.sc-envoi button').forEach(function (x) { x.disabled = !ok; }); if (b) b.classList.toggle('sc-occupe', !ok); }
          q(pn, '.sc-wa').onclick = function () {
            var v = lire(), b = this; occupe(b, false);
            (v.pj ? P.preparer(c, true) : Promise.resolve([])).then(function (fichiers) {
              C.noter({nom: v.nom, tel: v.tel, mail: v.mail});
              return P.whatsapp({tel: v.tel, texte: v.texte}).then(function () {
                v.n = fichiers.length;
                if (!fichiers.length) return;
                var p = pont();
                if (p && p.montrerFichier && fichiers[0].chemin) return p.montrerFichier(fichiers[0].chemin);
                fichiers.forEach(function (f) { telechargerLocal(f.nom, f.octets); });
              });
            }).then(function () { S.carrefour.noter && S.carrefour.noter({type: 'envoi', titre: 'WhatsApp : ' + c.titre}); toast('WhatsApp ouvert' + (v.n ? ' — glissez le fichier dans la conversation' : ''), 'ok'); })
              .catch(function (x) { toast('Envoi impossible : ' + x.message, 'bad'); }).then(function () { occupe(b, true); });
          };
          q(pn, '.sc-mail').onclick = function () {
            var v = lire(), b = this; occupe(b, false);
            (v.pj ? P.preparer(c, true) : Promise.resolve([])).then(function (fichiers) {
              C.noter({nom: v.nom, tel: v.tel, mail: v.mail});
              if (!pont() && fichiers.length) fichiers.forEach(function (f) { telechargerLocal(f.nom, f.octets); });
              return P.mail({a: v.mail, sujet: c.titre, corps: v.texte, fichiers: fichiers});
            }).then(function () { S.carrefour.noter && S.carrefour.noter({type: 'envoi', titre: 'Mail : ' + c.titre}); toast('Mail préparé', 'ok'); })
              .catch(function (x) { toast('Mail impossible : ' + x.message, 'bad'); }).then(function () { occupe(b, true); });
          };
          q(pn, '.sc-cp').onclick = function () { var t = lire().texte; (navigator.clipboard ? navigator.clipboard.writeText(t) : Promise.reject(new Error('presse-papiers indisponible'))).then(function () { toast('Texte copié', 'ok'); }, function (x) { toast(x.message, 'bad'); }); };
          var dl = q(pn, '.sc-dl');
          if (dl) dl.onclick = function () { P.preparer(c, true).then(function (f) { var p = pont(); if (f[0] && f[0].chemin && p && p.montrerFichier) { p.montrerFichier(f[0].chemin); toast('PDF enregistré dans Documents › Didail › Envois', 'ok'); } else if (f[0]) telechargerLocal(f[0].nom, f[0].octets); }); };
        }});
    });
  };

  /* ================= Imprimer ================= */
  function avecMiseEnPage(fn, navigateur) {
    var h = document.documentElement, ent = S.exports && S.exports.entete ? S.exports.entete() : '';
    var t = document.createElement('div'); t.className = 'sc-impr-tete';
    t.innerHTML = '<b>' + e(S.conf.logiciel) + '</b><span>' + e(ent) + '</span><span>' + new Date().toLocaleDateString('fr-FR') + '</span>';
    var b = document.createElement('div'); b.className = 'sc-impr-pied'; b.textContent = P.MENTION;
    document.body.appendChild(t); document.body.appendChild(b); h.classList.add('sc-impression'); if (navigateur) h.classList.add('sc-impr-nav');
    function fin() { h.classList.remove('sc-impression', 'sc-impr-nav'); t.remove(); b.remove(); }
    return Promise.resolve().then(fn).then(function (r) { fin(); return r; }, function (x) { fin(); throw x; });
  }
  P.imprimer = function () {
    var p = pont(), ent = S.exports && S.exports.entete ? S.exports.entete() : '';
    if (typeof S.conf.imprimer === 'function') return Promise.resolve(S.conf.imprimer());
    if (p && p.imprimer) return avecMiseEnPage(function () { return p.imprimer({titre: titreVue(), entete: ent, logiciel: S.conf.logiciel + ' ' + S.conf.version}); }).then(function (r) { if (r && !r.ok && r.raison && !/cancel/i.test(r.raison)) toast('Impression : ' + r.raison, 'bad'); return r; });
    return avecMiseEnPage(function () { racine.print(); }, true);
  };

  /* ================= Numériser ================= */
  function chargerImage(octets, type) {
    return new Promise(function (ok, ko) {
      var url = URL.createObjectURL(new Blob([octets], {type: type || 'image/jpeg'})), im = new Image();
      im.onload = function () { ok(im); setTimeout(function () { URL.revokeObjectURL(url); }, 2000); };
      im.onerror = function () { ko(new Error('Image illisible')); };
      im.src = url;
    });
  }
  /* Nettoyage « document » : recadrage sur la feuille, contraste, option noir et blanc */
  P.nettoyer = function (source, opts) {
    var o = opts || {}, max = 2200;
    var W = source.naturalWidth || source.videoWidth || source.width, H = source.naturalHeight || source.videoHeight || source.height;
    var k = Math.min(1, max / Math.max(W, H)), w = Math.round(W * k), h = Math.round(H * k);
    var c = document.createElement('canvas'), rot = ((o.rotation || 0) % 360 + 360) % 360;
    var t = document.createElement('canvas'); t.width = w; t.height = h; t.getContext('2d').drawImage(source, 0, 0, w, h);
    var x0 = 0, y0 = 0, x1 = w, y1 = h;
    if (o.recadrer !== false) { // feuille claire sur fond plus sombre : boîte des pixels clairs (seuil d'Otsu)
      var pw = 160, ph = Math.max(1, Math.round(160 * h / w)), pc = document.createElement('canvas'); pc.width = pw; pc.height = ph;
      var g = pc.getContext('2d'); g.drawImage(t, 0, 0, pw, ph);
      var d = g.getImageData(0, 0, pw, ph).data, hist = new Array(256).fill(0), lum = new Uint8Array(pw * ph);
      for (var i = 0; i < pw * ph; i++) { var L = (d[i * 4] * 299 + d[i * 4 + 1] * 587 + d[i * 4 + 2] * 114) / 1000 | 0; lum[i] = L; hist[L]++; }
      var tot = pw * ph, sum = 0, sB = 0, wB = 0, best = 0, seuil = 128;
      for (var v = 0; v < 256; v++) sum += v * hist[v];
      for (v = 0; v < 256; v++) { wB += hist[v]; if (!wB) continue; var wF = tot - wB; if (!wF) break; sB += v * hist[v]; var mB = sB / wB, mF = (sum - sB) / wF, var_ = wB * wF * (mB - mF) * (mB - mF); if (var_ > best) { best = var_; seuil = v; } }
      var bx0 = pw, by0 = ph, bx1 = -1, by1 = -1, lignes = new Array(ph).fill(0), cols = new Array(pw).fill(0);
      for (var yy = 0; yy < ph; yy++) for (var xx = 0; xx < pw; xx++) if (lum[yy * pw + xx] > seuil) { lignes[yy]++; cols[xx]++; }
      for (yy = 0; yy < ph; yy++) if (lignes[yy] > pw * 0.25) { by0 = Math.min(by0, yy); by1 = Math.max(by1, yy); }
      for (xx = 0; xx < pw; xx++) if (cols[xx] > ph * 0.25) { bx0 = Math.min(bx0, xx); bx1 = Math.max(bx1, xx); }
      var aire = (bx1 - bx0 + 1) * (by1 - by0 + 1) / tot;
      if (bx1 > bx0 && by1 > by0 && aire > 0.25 && aire < 0.97) { x0 = Math.floor(bx0 * w / pw); x1 = Math.ceil((bx1 + 1) * w / pw); y0 = Math.floor(by0 * h / ph); y1 = Math.ceil((by1 + 1) * h / ph); }
    }
    var cw = x1 - x0, ch = y1 - y0, tourne = rot === 90 || rot === 270;
    c.width = tourne ? ch : cw; c.height = tourne ? cw : ch;
    var ctx = c.getContext('2d');
    ctx.save(); ctx.translate(c.width / 2, c.height / 2); ctx.rotate(rot * Math.PI / 180); ctx.drawImage(t, x0, y0, cw, ch, -cw / 2, -ch / 2, cw, ch); ctx.restore();
    if (o.filtre !== 'couleur') {
      var id = ctx.getImageData(0, 0, c.width, c.height), p = id.data, hh = new Array(256).fill(0), n = p.length / 4;
      for (var j = 0; j < p.length; j += 4) hh[(p[j] * 299 + p[j + 1] * 587 + p[j + 2] * 114) / 1000 | 0]++;
      var acc = 0, bas = 0, haut = 255;
      for (v = 0; v < 256; v++) { acc += hh[v]; if (acc > n * 0.02) { bas = v; break; } }
      acc = 0; for (v = 255; v >= 0; v--) { acc += hh[v]; if (acc > n * 0.08) { haut = v; break; } }
      var ech = 255 / Math.max(30, haut - bas);
      for (j = 0; j < p.length; j += 4) {
        var y = ((p[j] * 299 + p[j + 1] * 587 + p[j + 2] * 114) / 1000 - bas) * ech;
        if (o.filtre === 'nb') y = y > 150 ? 255 : (y < 90 ? 0 : (y - 90) * 4.25);
        y = y < 0 ? 0 : y > 255 ? 255 : y;
        p[j] = p[j + 1] = p[j + 2] = y;
      }
      ctx.putImageData(id, 0, 0);
    }
    return c;
  };
  function canvasJpeg(c) {
    return new Promise(function (ok) { c.toBlob(function (b) { b.arrayBuffer().then(function (a) { ok({jpeg: new Uint8Array(a), l: c.width, h: c.height}); }); }, 'image/jpeg', 0.85); });
  }
  P.ouvrirNumeriser = function (suite) {
    var pages = [], pdfs = [], depuis = Date.now() - 5000, minuterie = null, flux = null;
    var p = pont();
    function arret() { if (minuterie) clearInterval(minuterie); minuterie = null; if (flux) { flux.getTracks().forEach(function (t) { t.stop(); }); flux = null; } }
    var pn = S.ui.panneau('Numériser un document', '<div class="sc-actions">' +
      (p && p.lancerScanner ? '<button class="sc-btn sc-prim sc-scan">🖨 Scanner</button>' : '') +
      '<button class="sc-btn sc-cam">📷 Caméra</button><label class="sc-btn">🖼 Photo ou PDF…<input type="file" accept="image/*,application/pdf" multiple hidden class="sc-fic"></label></div>' +
      '<p class="sc-aide sc-etat-scan">' + (p && p.lancerScanner ? '« Scanner » ouvre l’outil de numérisation de l’ordinateur ; dès que le document est enregistré, il apparaît ici.' : 'Prenez une photo du document ou choisissez un fichier.') + '</p>' +
      '<div class="sc-video" hidden><video autoplay playsinline muted></video><button class="sc-btn sc-prim sc-declic">📸 Prendre la page</button></div>' +
      '<div class="sc-trouves"></div>' +
      '<label>Rendu<select class="sc-filtre"><option value="gris">Document (gris, contrasté)</option><option value="nb">Noir et blanc</option><option value="couleur">Couleur</option></select></label>' +
      '<div class="sc-pages"></div>' +
      '<label>Nom du document<input class="sc-nomdoc" value="Document ' + e(dateCourte()) + '"></label>' +
      '<div class="sc-actions"><button class="sc-btn sc-prim sc-fini" disabled>✔ Créer le PDF</button></div>', {});
    var obs = new MutationObserver(function () { if (!pn.isConnected) { arret(); obs.disconnect(); } });
    obs.observe(document.body, {childList: true});
    function filtre() { return q(pn, '.sc-filtre').value; }
    function rafraichir() {
      var z = q(pn, '.sc-pages');
      z.innerHTML = pages.map(function (pg, i) { return '<figure class="sc-page"><img src="' + pg.apercu + '" alt="page ' + (i + 1) + '"><figcaption>Page ' + (i + 1) + ' <button class="sc-x2" data-r="' + i + '" title="Tourner">↻</button><button class="sc-x2" data-s="' + i + '" title="Retirer">✕</button></figcaption></figure>'; }).join('') +
        pdfs.map(function (f, i) { return '<div class="sc-ligne">📄 ' + e(f.nom) + ' <button class="sc-x2" data-sp="' + i + '">✕</button></div>'; }).join('');
      z.querySelectorAll('[data-r]').forEach(function (b) { b.onclick = function () { var pg = pages[+b.dataset.r]; pg.rotation = (pg.rotation + 90) % 360; traiter(pg).then(rafraichir); }; });
      z.querySelectorAll('[data-s]').forEach(function (b) { b.onclick = function () { pages.splice(+b.dataset.s, 1); rafraichir(); }; });
      z.querySelectorAll('[data-sp]').forEach(function (b) { b.onclick = function () { pdfs.splice(+b.dataset.sp, 1); rafraichir(); }; });
      q(pn, '.sc-fini').disabled = !(pages.length || pdfs.length);
    }
    function traiter(pg) { var c = P.nettoyer(pg.source, {rotation: pg.rotation, filtre: filtre()}); pg.canvas = c; pg.apercu = c.toDataURL('image/jpeg', 0.5); return Promise.resolve(pg); }
    function ajouter(octets, nom, type) {
      if (/pdf/i.test(type) || /\.pdf$/i.test(nom)) { pdfs.push({nom: nom, octets: octets}); rafraichir(); return Promise.resolve(); }
      return chargerImage(octets, type).then(function (im) { var pg = {source: im, rotation: 0}; pages.push(pg); return traiter(pg); }).then(rafraichir).catch(function (x) { toast(nom + ' : ' + x.message, 'bad'); });
    }
    q(pn, '.sc-filtre').onchange = function () { Promise.all(pages.map(traiter)).then(rafraichir); };
    q(pn, '.sc-fic').onchange = function () { Array.prototype.forEach.call(this.files, function (f) { f.arrayBuffer().then(function (a) { ajouter(new Uint8Array(a), f.name, f.type); }); }); this.value = ''; };
    var bs = q(pn, '.sc-scan');
    if (bs) bs.onclick = function () {
      depuis = Date.now() - 2000;
      p.lancerScanner().then(function (r) {
        q(pn, '.sc-etat-scan').textContent = r.ok ? r.outil + ' est ouvert : numérisez, enregistrez, puis revenez ici (le document sera repéré tout seul).' : 'Outil de numérisation introuvable (' + r.outil + '). Enregistrez le document numérisé dans Documents › Didail › Numérisations, ou utilisez « Photo ou PDF… ».';
        if (minuterie) clearInterval(minuterie);
        var vus = {}, fin = Date.now() + 15 * 60000;
        minuterie = setInterval(function () {
          if (!pn.isConnected || Date.now() > fin) return arret();
          p.nouveauxFichiers(depuis).then(function (l) {
            var neufs = l.filter(function (f) { return !vus[f.chemin]; });
            neufs.forEach(function (f) {
              vus[f.chemin] = 1;
              var z = q(pn, '.sc-trouves'), b = S.ui.el('<div class="sc-ligne">🆕 ' + e(f.nom) + ' <small>(' + e(f.dossier) + ')</small> <button class="sc-btn">Ajouter</button></div>');
              b.querySelector('button').onclick = function () { b.remove(); p.lireFichier(f.chemin).then(function (o) { return ajouter(o, f.nom, typeDe(f.nom)); }); };
              z.appendChild(b);
            });
          }).catch(function () {});
        }, 2500);
      });
    };
    q(pn, '.sc-cam').onclick = function () {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) return toast('Caméra non disponible ici', 'bad');
      navigator.mediaDevices.getUserMedia({video: {facingMode: 'environment', width: {ideal: 1920}}}).then(function (st) {
        flux = st; var z = q(pn, '.sc-video'); z.hidden = false; q(z, 'video').srcObject = st;
      }).catch(function (x) { toast('Caméra refusée : ' + x.message, 'bad'); });
    };
    q(pn, '.sc-declic').onclick = function () { var v = q(pn, 'video'); if (!v.videoWidth) return; var c = document.createElement('canvas'); c.width = v.videoWidth; c.height = v.videoHeight; c.getContext('2d').drawImage(v, 0, 0); var pg = {source: c, rotation: 0}; pages.push(pg); traiter(pg).then(rafraichir); };
    q(pn, '.sc-fini').onclick = function () {
      var nom = nomPropre(q(pn, '.sc-nomdoc').value);
      Promise.all(pages.map(function (pg) { return canvasJpeg(pg.canvas); })).then(function (ims) {
        var docs = [];
        if (ims.length) docs.push({nom: nom + '.pdf', octets: P.pdfImages(ims)});
        pdfs.forEach(function (f, i) { docs.push({nom: (pdfs.length > 1 || ims.length ? nom + ' (' + (i + 1 + (ims.length ? 1 : 0)) + ')' : nom) + '.pdf', octets: f.octets}); });
        arret();
        if (typeof suite === 'function') return suite(docs);
        if (typeof S.conf.surNumerisation === 'function') { docs.forEach(function (d) { S.conf.surNumerisation(d); }); S.ui.fermerPanneau(); return; }
        return Promise.all(docs.map(function (d) { return P.pieces.ajouter(P.pieces.dossierParDefaut(), d.nom, d.octets); })).then(function () { toast(docs.length + ' document(s) rangé(s) dans « ' + P.pieces.dossierParDefaut() + ' »', 'ok'); P.ouvrirPieces(); });
      }).catch(function (x) { toast('PDF impossible : ' + x.message, 'bad'); });
    };
  };

  /* ================= Pièces jointes ================= */
  var PJ = P.pieces = {};
  var IDB = 'didail-pieces';
  function base() {
    return new Promise(function (ok, ko) { var r = indexedDB.open(IDB, 1); r.onupgradeneeded = function () { r.result.createObjectStore('f'); }; r.onsuccess = function () { ok(r.result); }; r.onerror = function () { ko(r.error); }; });
  }
  function tx(mode, fn) { return base().then(function (db) { return new Promise(function (ok, ko) { var t = db.transaction('f', mode), st = t.objectStore('f'), r = fn(st); t.oncomplete = function () { ok(r && r.result); }; t.onerror = function () { ko(t.error); }; }); }); }
  var prefixe = function () { return S.conf.logiciel + '/'; };
  PJ.dossierParDefaut = function () {
    try { var c = typeof S.conf.contexte === 'function' ? S.conf.contexte() : null; if (c && c.nom) return nomPropre(c.nom); } catch (x) { /* rien */ }
    return S.stock.lire('pieces-dossier', 'Général');
  };
  PJ.dossiers = function () {
    var p = pont();
    if (p && p.piecesDossiers) return p.piecesDossiers(S.conf.logiciel);
    return tx('readonly', function (st) { return st.getAllKeys(); }).then(function (k) {
      var d = {}; (k || []).forEach(function (x) { if (x.indexOf(prefixe()) === 0) d[x.slice(prefixe().length).split('/')[0]] = 1; }); return Object.keys(d).sort();
    }).catch(function () { return []; });
  };
  PJ.lister = function (dossier) {
    var p = pont();
    if (p && p.piecesLister) return p.piecesLister(S.conf.logiciel, dossier);
    var pre = prefixe() + dossier + '/';
    return tx('readonly', function (st) { return st.getAll(); }).then(function (l) { return (l || []).filter(function (x) { return x.cle.indexOf(pre) === 0; }).map(function (x) { return {nom: x.nom, taille: x.octets.length, date: x.date}; }).sort(function (a, b) { return b.date - a.date; }); }).catch(function () { return []; });
  };
  PJ.ajouter = function (dossier, nom, contenu) {
    return versOctets(contenu).then(function (o) {
      S.stock.ecrire('pieces-dossier', dossier);
      var p = pont();
      if (p && p.pieceAjouter) return p.pieceAjouter(S.conf.logiciel, dossier, nom, o);
      var cle = prefixe() + dossier + '/' + nom;
      return tx('readwrite', function (st) { return st.put({cle: cle, nom: nom, octets: o, date: Date.now()}, cle); });
    }).then(function (r) { S.emettre && S.emettre('pieces', {dossier: dossier, nom: nom}); return r; });
  };
  PJ.supprimer = function (dossier, nom) {
    var p = pont();
    if (p && p.pieceSupprimer) return p.pieceSupprimer(S.conf.logiciel, dossier, nom);
    var cle = prefixe() + dossier + '/' + nom;
    return tx('readwrite', function (st) { return st.delete(cle); });
  };
  PJ.ouvrir = function (dossier, f) {
    var p = pont();
    if (p && p.ouvrirFichier && f.chemin) return p.ouvrirFichier(f.chemin);
    var cle = prefixe() + dossier + '/' + f.nom;
    return tx('readonly', function (st) { return st.get(cle); }).then(function (x) { if (x) telechargerLocal(x.nom, x.octets); });
  };
  function taille(n) { return n > 1e6 ? (n / 1e6).toFixed(1) + ' Mo' : Math.max(1, Math.round(n / 1e3)) + ' ko'; }
  P.ouvrirPieces = function (dossier) {
    var d = dossier || PJ.dossierParDefaut();
    Promise.all([PJ.dossiers(), PJ.lister(d)]).then(function (r) {
      var ds = r[0], fs = r[1];
      if (ds.indexOf(d) < 0) ds = [d].concat(ds);
      S.ui.panneau('Documents et photos', '<div class="sc-grille2"><label>Dossier<select class="sc-dos">' + ds.map(function (x) { return '<option' + (x === d ? ' selected' : '') + '>' + e(x) + '</option>'; }).join('') + '</select></label>' +
        '<label>Nouveau dossier<input class="sc-nd" placeholder="ex. Chantier Dupont"></label></div>' +
        '<div class="sc-actions"><label class="sc-btn sc-prim">➕ Ajouter des fichiers<input type="file" multiple hidden class="sc-aj"></label><button class="sc-btn sc-num">🖨 Numériser</button><button class="sc-btn sc-env">📤 Envoyer…</button></div>' +
        (fs.length ? '<table class="sc-table">' + fs.map(function (f, i) { return '<tr><td>' + (/\.(jpe?g|png|webp|heic)$/i.test(f.nom) ? '🖼' : /\.pdf$/i.test(f.nom) ? '📄' : '📎') + ' ' + e(f.nom) + '</td><td>' + taille(f.taille) + '</td><td>' + new Date(f.date).toLocaleDateString('fr-FR') + '</td><td><button class="sc-x2" data-o="' + i + '" title="Ouvrir">👁</button><button class="sc-x2" data-e="' + i + '" title="Envoyer">📤</button><button class="sc-x2" data-s="' + i + '" title="Mettre à la corbeille">🗑</button></td></tr>'; }).join('') + '</table>'
          : '<p class="sc-vide">Aucun document dans ce dossier. Ajoutez des fichiers, des photos ou numérisez un papier.</p>') +
        '<p class="sc-aide">' + (pont() && pont().piecesLister ? 'Rangés dans Documents › Didail › Pièces jointes › ' + e(S.conf.logiciel) + ' (copiés avec « Copier toutes les sauvegardes » du Carrefour).' : 'Gardés dans ce navigateur.') + '</p>', {apres: function (pn) {
          q(pn, '.sc-dos').onchange = function () { P.ouvrirPieces(this.value); };
          q(pn, '.sc-nd').onchange = function () { var v = nomPropre(this.value); if (v) { S.stock.ecrire('pieces-dossier', v); P.ouvrirPieces(v); } };
          q(pn, '.sc-aj').onchange = function () { var l = Array.prototype.slice.call(this.files); Promise.all(l.map(function (f) { return PJ.ajouter(d, f.name, f); })).then(function () { toast(l.length + ' fichier(s) ajouté(s)', 'ok'); P.ouvrirPieces(d); }); };
          q(pn, '.sc-num').onclick = function () { S.stock.ecrire('pieces-dossier', d); P.ouvrirNumeriser(function (docs) { return Promise.all(docs.map(function (x) { return PJ.ajouter(d, x.nom, x.octets); })).then(function () { P.ouvrirPieces(d); }); }); };
          q(pn, '.sc-env').onclick = function () { P.ouvrirEnvoyer(); };
          pn.querySelectorAll('[data-o]').forEach(function (b) { b.onclick = function () { PJ.ouvrir(d, fs[+b.dataset.o]); }; });
          pn.querySelectorAll('[data-s]').forEach(function (b) { b.onclick = function () { var f = fs[+b.dataset.s]; S.ui.confirmer('Mettre « ' + f.nom + ' » à la corbeille ?', function () { PJ.supprimer(d, f.nom).then(function () { P.ouvrirPieces(d); }); }); }; });
          pn.querySelectorAll('[data-e]').forEach(function (b) { b.onclick = function () {
            var f = fs[+b.dataset.e], avant = S.conf.partage;
            var lire = pont() && pont().lireFichier && f.chemin ? pont().lireFichier(f.chemin) : tx('readonly', function (st) { return st.get(prefixe() + d + '/' + f.nom); }).then(function (x) { return x && x.octets; });
            lire.then(function (o) { S.conf.partage = function () { return {titre: f.nom.replace(/\.[^.]+$/, ''), texte: f.nom + ' — ' + S.conf.logiciel, pdf: null, fichiers: [{nom: f.nom, octets: o}]}; }; P.ouvrirEnvoyer(); S.conf.partage = avant; });
          }; });
        }});
    });
  };

  /* ================= Boutons dans la barre du bas ================= */
  P.outils = function () {
    var x = document.createElement('span'); x.className = 'sc-outils-bas';
    x.innerHTML = '<button type="button" data-o="env" title="Envoyer par WhatsApp ou mail (Ctrl+Maj+E)">📤</button><button type="button" data-o="imp" title="Imprimer (Ctrl+P)">🖨</button><button type="button" data-o="doc" title="Documents, photos et numérisation (Ctrl+Maj+J)">📎</button>';
    x.addEventListener('click', function (ev) { var b = ev.target.closest('button'); if (!b) return; ({env: P.ouvrirEnvoyer, imp: P.imprimer, doc: function () { P.ouvrirPieces(); }})[b.dataset.o](); });
    return x;
  };

  P._init = function () {
    if (!S.aDom) return;
    S.recherche.commande('Envoyer… (WhatsApp, mail)', P.ouvrirEnvoyer, 'Ctrl+Maj+E');
    S.recherche.commande('Imprimer', P.imprimer, 'Ctrl+P');
    S.recherche.commande('Numériser un document', function () { P.ouvrirNumeriser(); });
    S.recherche.commande('Documents et photos (pièces jointes)', function () { P.ouvrirPieces(); }, 'Ctrl+Maj+J');
    S.raccourci('Ctrl+Maj+E', 'Envoyer (WhatsApp, mail)', P.ouvrirEnvoyer);
    S.raccourci('Ctrl+Maj+J', 'Documents et photos', function () { P.ouvrirPieces(); });
    if (!S.raccourcis.some(function (r) { return r.combo === 'Ctrl+P'; })) S.raccourci('Ctrl+P', 'Imprimer', P.imprimer);
    if (S.carrefour && S.carrefour.action) {
      S.carrefour.action('📤 Envoyer (WhatsApp, mail)', P.ouvrirEnvoyer);
      S.carrefour.action('🖨 Imprimer', P.imprimer);
      S.carrefour.action('📎 Documents et numérisation', function () { P.ouvrirPieces(); });
    }
  };
})(typeof window !== 'undefined' ? window : globalThis);
