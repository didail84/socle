/* Rapport « Santé des logiciels » : l'état de TOUS les tests de TOUS les logiciels sur une seule page.
   « node sante/sante.js »  (GitHub le lance chaque jour et à la demande : workflow « Santé des logiciels »)

   Pour chaque logiciel : dernier résultat de la série commune (Windows, Mac, Linux), du contrôle qualité,
   du test du test, dernière version publiée et son contrôle-qualite.json (Relais ne distribue que si ok).
   Écrit SANTE.md (lisible sur GitHub) et sante/sante.json (lu par Relais et par le Carrefour). */
'use strict';
const fs = require('fs');
const path = require('path');

const ICI = __dirname;
const L = JSON.parse(fs.readFileSync(path.join(ICI, 'logiciels.json'), 'utf8'));
const JETON = process.env.GITHUB_TOKEN || process.env.GH_TOKEN || '';

async function api(chemin) {
  const r = await fetch('https://api.github.com/' + chemin, {headers: Object.assign({'Accept': 'application/vnd.github+json', 'User-Agent': 'sante-didail84'}, JETON ? {Authorization: 'Bearer ' + JETON} : {})});
  if (r.status === 404) return null;
  if (!r.ok) throw new Error(chemin + ' : HTTP ' + r.status);
  return r.json();
}

function etatDe(run) {
  if (!run) return {etat: 'absent', icone: '⚪'};
  if (run.status !== 'completed') return {etat: 'en cours', icone: '🔄', date: run.created_at, lien: run.html_url};
  const ok = run.conclusion === 'success';
  return {etat: ok ? 'réussi' : (run.conclusion || 'échec'), icone: ok ? '✅' : '❌', date: run.updated_at, lien: run.html_url};
}

async function logiciel(l) {
  const d = L.proprietaire + '/' + l.depot;
  const res = {nom: l.nom, depot: d, suite: l.suite, lien: 'https://github.com/' + d};
  try {
    const wf = await api('repos/' + d + '/actions/workflows');
    const flux = (wf && wf.workflows) || [];
    const trouver = (re) => flux.find((w) => re.test(w.name) || re.test(w.path));
    const dernier = async (w) => { if (!w) return null; const r = await api('repos/' + d + '/actions/workflows/' + w.id + '/runs?branch=main&per_page=1'); return r && r.workflow_runs && r.workflow_runs[0]; };
    const serie = trouver(/s[ée]rie commune|serie-commune/i);
    const qualite = trouver(/contr[ôo]le qualit|qualite\.yml/i);
    res.serie = etatDe(await dernier(serie));
    res.qualite = etatDe(await dernier(qualite));
    if (serie) {
      const run = await dernier(serie);
      if (run) {
        const jobs = await api('repos/' + d + '/actions/runs/' + run.id + '/jobs?per_page=20');
        res.systemes = {};
        for (const j of (jobs && jobs.jobs) || []) {
          const os = /windows/i.test(j.name) ? 'Windows' : /macos/i.test(j.name) ? 'Mac' : /ubuntu/i.test(j.name) ? 'Linux' : /test du test/i.test(j.name) ? 'Test du test' : j.name;
          res.systemes[os] = j.status !== 'completed' ? '🔄' : j.conclusion === 'success' ? '✅' : '❌';
        }
      }
    }
    const rel = await api('repos/' + d + '/releases/latest');
    if (rel) {
      res.version = rel.tag_name; res.publiee = rel.published_at;
      const cq = (rel.assets || []).find((a) => a.name === 'controle-qualite.json');
      res.releaseControlee = cq ? 'oui' : 'non';
    }
    const vide = await api('repos/' + d + '/contents/');
    if (Array.isArray(vide) && !vide.length) res.remarque = 'dépôt vide';
  } catch (e) {
    res.erreur = e.message;
  }
  return res;
}

(async function () {
  const tous = [];
  for (const l of L.logiciels) tous.push(await logiciel(l));
  const ok = tous.filter((x) => x.serie && x.serie.icone === '✅').length;
  const date = new Date().toLocaleString('fr-FR', {timeZone: 'Europe/Paris'});
  let md = '# Santé des logiciels\n\n_Mis à jour le ' + date + ' — ' + ok + ' logiciel(s) sur ' + tous.length + ' avec la série commune au vert._\n\n';
  md += '| Logiciel | Suite | Série commune | Windows | Mac | Linux | Test du test | Contrôle qualité | Dernière version |\n|---|---|---|---|---|---|---|---|---|\n';
  for (const x of tous) {
    const s = x.systemes || {};
    md += '| [' + x.nom + '](' + x.lien + ') | ' + x.suite + ' | ' + (x.serie ? (x.serie.lien ? '[' + x.serie.icone + ' ' + x.serie.etat + '](' + x.serie.lien + ')' : x.serie.icone + ' ' + x.serie.etat) : '⚪') +
      ' | ' + (s.Windows || '—') + ' | ' + (s.Mac || '—') + ' | ' + (s.Linux || '—') + ' | ' + (s['Test du test'] || '—') +
      ' | ' + (x.qualite ? x.qualite.icone + ' ' + x.qualite.etat : '⚪') + ' | ' + (x.version ? x.version + (x.releaseControlee === 'oui' ? ' 🛡' : '') : '—') + (x.remarque ? ' (' + x.remarque + ')' : '') + (x.erreur ? ' ⚠️ ' + x.erreur : '') + ' |\n';
  }
  md += '\n✅ réussi · ❌ en échec · 🔄 en cours · ⚪ pas encore de résultat · 🛡 version publiée avec son contrôle qualité (Relais ne distribue que celles-là).\n\n';
  md += 'Rappel : un logiciel au vert est un logiciel dont **tous les cas connus** sont justes. Les calculs d’ouvrages (soutènement, barrage, structures) restent à faire valider par un ingénieur.\n';
  fs.writeFileSync(path.join(ICI, '..', 'SANTE.md'), md);
  fs.writeFileSync(path.join(ICI, 'sante.json'), JSON.stringify({date: new Date().toISOString(), logiciels: tous}, null, 2));
  console.log(md);
})();
