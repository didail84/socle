/* Banc interne du logiciel (module Contrôle qualité) lancé SANS fenêtre, directement dans Node.
   « node tests/banc-noeud.js » — en quelques secondes, sur Windows, Mac et Linux.
   Sert aussi au « test du test » (tests/test-du-test.js), qui le relance des dizaines de fois.

   Liste des fichiers à charger, dans l'ordre, dans tests/serie.json :
     "bancNoeud": ["app/calculs.js", "app/qualite/qualite.js", "app/qualite/cas-reference.js"]
   Un seul cas faux = code de sortie 1. */
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const RACINE = process.env.SERIE_RACINE || path.join(__dirname, '..');
const CONF = JSON.parse(fs.readFileSync(path.join(RACINE, 'tests', 'serie.json'), 'utf8'));
const liste = CONF.bancNoeud || [];
if (!liste.length) { console.log('· Pas de "bancNoeud" dans tests/serie.json : rien à lancer.'); process.exit(0); }

class Stockage {
  constructor() { this._d = new Map(); }
  get length() { return this._d.size; }
  key(i) { return [...this._d.keys()][i] ?? null; }
  getItem(k) { return this._d.has(k) ? this._d.get(k) : null; }
  setItem(k, v) { this._d.set(String(k), String(v)); }
  removeItem(k) { this._d.delete(k); }
  clear() { this._d.clear(); }
}
const ctx = {console, setTimeout, clearTimeout, setInterval, clearInterval, Date, Math, JSON, Intl, performance: {now: () => Number(process.hrtime.bigint()) / 1e6},
  localStorage: new Stockage(), sessionStorage: new Stockage(), navigator: {onLine: true, userAgent: 'node', language: 'fr-FR'}, location: {href: 'file:///banc', hash: '', search: ''},
  atob: globalThis.atob, btoa: globalThis.btoa, Blob: globalThis.Blob, Uint8Array, ArrayBuffer, DataView, Float32Array, Float64Array, Int32Array, Uint16Array, Uint32Array, TextDecoderStream: globalThis.TextDecoderStream, CompressionStream: globalThis.CompressionStream, DecompressionStream: globalThis.DecompressionStream, Response: globalThis.Response,
  __BANC_ESSAI__: true, structuredClone: globalThis.structuredClone, TextEncoder, TextDecoder, URL, crypto: globalThis.crypto};
ctx.window = ctx; ctx.self = ctx; ctx.globalThis = ctx;
vm.createContext(ctx);
for (const f of liste) {
  const code = fs.readFileSync(path.join(RACINE, f), 'utf8');
  try { vm.runInContext(code, ctx, {filename: f}); } catch (e) { console.log('✘ Chargement de ' + f + ' impossible : ' + e.message); process.exit(2); }
}
const Q = ctx.Qualite;
if (!Q || !Q.lancer) { console.log('✘ Module Contrôle qualité absent après chargement'); process.exit(2); }
const r = Q.lancer({complet: true});
/* Cas qui ont besoin de la fenêtre complète (page, socle branché) : lancés par la série commune dans le navigateur */
const fenetre = (CONF.bancNoeudFenetre || []).map((t) => t.toLowerCase());
const reserve = (x) => fenetre.some((t) => x.nom.toLowerCase().startsWith(t));
(r.resultats || []).forEach((x) => { if (x.statut === 'echec' && reserve(x)) { x.statut = 'ignore'; r.total--; } });
const echecs = (r.resultats || []).filter((x) => x.statut === 'echec');
echecs.forEach((x) => console.log('  ✘ ' + x.nom + ' : ' + x.message));
const ignores = (r.resultats || []).filter((x) => x.statut === 'ignore').length;
console.log((echecs.length || !r.total ? '❌' : '✅') + ' Banc de ' + (r.logiciel || CONF.logiciel || path.basename(RACINE)) + ' (sans fenêtre) : ' + r.reussis + '/' + r.total + ' cas justes, ' + r.controles + ' contrôles' + (ignores ? ', ' + ignores + ' réservé(s) à la fenêtre' : ''));
process.exit(echecs.length || !r.total ? 1 : 0);
