/*
 * Socle 2.0 — Sécurité : code de verrouillage, verrouillage automatique,
 * chiffrement AES-GCM des sauvegardes et données sensibles. Point 11.
 * (Touch ID n'existe pas sur le MacBook Pro 2011 : code à 4-8 chiffres.)
 */
(function (racine) {
  'use strict';
  var S = racine.Socle;
  var sub = (racine.crypto && racine.crypto.subtle) || null;
  var ITER = 150000;
  var enc = new TextEncoder(), dec = new TextDecoder();

  function b64(buf) {
    var b = new Uint8Array(buf), s = '';
    for (var i = 0; i < b.length; i++) s += String.fromCharCode(b[i]);
    return (typeof btoa !== 'undefined' ? btoa(s) : Buffer.from(s, 'binary').toString('base64'));
  }
  function deb64(t) {
    var s = typeof atob !== 'undefined' ? atob(t) : Buffer.from(t, 'base64').toString('binary');
    var b = new Uint8Array(s.length); for (var i = 0; i < s.length; i++) b[i] = s.charCodeAt(i); return b;
  }
  function alea(n) { var b = new Uint8Array(n); racine.crypto.getRandomValues(b); return b; }

  async function cle(motDePasse, sel) {
    var base = await sub.importKey('raw', enc.encode(motDePasse), 'PBKDF2', false, ['deriveKey', 'deriveBits']);
    return sub.deriveKey({name: 'PBKDF2', salt: sel, iterations: ITER, hash: 'SHA-256'}, base, {name: 'AES-GCM', length: 256}, false, ['encrypt', 'decrypt']);
  }
  async function empreinte(code, sel) {
    var base = await sub.importKey('raw', enc.encode(code), 'PBKDF2', false, ['deriveBits']);
    return b64(await sub.deriveBits({name: 'PBKDF2', salt: sel, iterations: ITER, hash: 'SHA-256'}, base, 256));
  }

  var X = {disponible: !!sub};

  /* Chiffre un texte → objet JSON {chiffre:true, sel, iv, donnees} */
  X.chiffrer = async function (texte, motDePasse) {
    var sel = alea(16), iv = alea(12);
    var k = await cle(motDePasse, sel);
    var c = await sub.encrypt({name: 'AES-GCM', iv: iv}, k, enc.encode(texte));
    return {chiffre: true, algo: 'AES-GCM-256/PBKDF2', sel: b64(sel), iv: b64(iv), donnees: b64(c)};
  };
  X.dechiffrer = async function (paquet, motDePasse) {
    var k = await cle(motDePasse, deb64(paquet.sel));
    try {
      var t = await sub.decrypt({name: 'AES-GCM', iv: deb64(paquet.iv)}, k, deb64(paquet.donnees));
      return dec.decode(t);
    } catch (e) { throw new Error('Mot de passe incorrect ou fichier abîmé'); }
  };

  /* ---------- Code de verrouillage ---------- */
  X.aUnCode = function () { return !!S.stock.lire('verrou', null); };
  X.definirCode = async function (code) {
    if (!/^\d{4,8}$/.test(String(code))) throw new Error('Le code doit faire 4 à 8 chiffres');
    var sel = alea(16);
    S.stock.ecrire('verrou', {sel: b64(sel), h: await empreinte(String(code), sel), minutes: (S.stock.lire('verrou', {}) || {}).minutes || 10});
  };
  X.retirerCode = function () { S.stock.effacer('verrou'); };
  X.verifier = async function (code) {
    var v = S.stock.lire('verrou', null); if (!v) return true;
    return (await empreinte(String(code), deb64(v.sel))) === v.h;
  };
  X.delai = function (minutes) { var v = S.stock.lire('verrou', null); if (v) { v.minutes = minutes; S.stock.ecrire('verrou', v); } };

  X.verrouiller = function () {
    if (!S.aDom || !X.aUnCode() || document.querySelector('.sc-verrou')) return;
    var f = S.ui.el('<div class="sc-verrou"><div class="sc-boite"><div class="sc-cadenas">🔒</div><h2></h2>' +
      '<input type="password" inputmode="numeric" maxlength="8" placeholder="Code" autocomplete="off">' +
      '<p class="sc-err"></p><button class="sc-btn sc-prim">Déverrouiller</button></div></div>');
    f.querySelector('h2').textContent = S.conf.logiciel;
    var inp = f.querySelector('input'), err = f.querySelector('.sc-err');
    async function ok() {
      if (await X.verifier(inp.value)) { f.remove(); S.emettre('deverrouille'); }
      else { err.textContent = 'Code incorrect'; inp.value = ''; inp.focus(); }
    }
    f.querySelector('button').onclick = ok;
    inp.onkeydown = function (e) { if (e.key === 'Enter') ok(); };
    document.body.appendChild(f); inp.focus();
  };

  X._init = function () {
    if (!S.aDom) return;
    if (X.aUnCode()) X.verrouiller();
    var dernier = Date.now();
    ['mousemove', 'keydown', 'click', 'touchstart'].forEach(function (t) { document.addEventListener(t, function () { dernier = Date.now(); }, {passive: true}); });
    setInterval(function () {
      var v = S.stock.lire('verrou', null);
      if (v && v.minutes && Date.now() - dernier > v.minutes * 60000) X.verrouiller();
    }, 30000);
    S.raccourci('Ctrl+Maj+L', 'Verrouiller', X.verrouiller);
  };

  S.securite = X;
})(typeof window !== 'undefined' ? window : globalThis);
