/* Assemble les modules du socle en un seul fichier : dist/socle.js (+ socle.css).
   Usage : node construire.js */
'use strict';
const fs = require('fs');
const path = require('path');
const ORDRE = ['noyau', 'historique', 'securite', 'sauvegarde', 'notifications', 'recherche', 'base', 'ia', 'exports', 'famille', 'confort', 'suivi', 'carrefour', 'partage', 'sources', 'interface'];
const dir = path.join(__dirname, 'app', 'socle');
const version = /S\.version = '([^']+)'/.exec(fs.readFileSync(path.join(dir, 'noyau.js'), 'utf8'))[1];
const corps = ORDRE.map((m) => `/* ===== ${m}.js ===== */\n` + fs.readFileSync(path.join(dir, m + '.js'), 'utf8')).join('\n');
fs.mkdirSync(path.join(__dirname, 'dist'), {recursive: true});
fs.writeFileSync(path.join(__dirname, 'dist', 'socle.js'), `/* Socle ${version} — didail84/socle — fichier assemblé, ne pas modifier : changer app/socle/*.js puis « node construire.js » */\n` + corps);
fs.copyFileSync(path.join(dir, 'socle.css'), path.join(__dirname, 'dist', 'socle.css'));
console.log('dist/socle.js et dist/socle.css — socle ' + version + ', ' + ORDRE.length + ' modules');
module.exports = {ORDRE};
