/*
 * Socle 2.0 — Exports pro partout : PDF à en-tête, Excel, CSV (Excel français),
 * JSON (format ouvert), impression, envoi par mail. Points 6, 57, 62.
 * PDF : jsPDF si présent (déjà dans les logiciels), sinon impression du navigateur.
 */
(function (racine) {
  'use strict';
  var S = racine.Socle;
  var E = {};
  var ENTETES = {chantier: 'Compagnie des Forestiers — Ressource en eau'};

  E.telecharger = function (nom, contenu, type) {
    if (S.conf.pont && S.conf.pont.enregistrerSous) {
      /* Electron : un Blob ne passe pas tel quel vers l'ordinateur → octets */
      if (typeof Blob !== 'undefined' && contenu instanceof Blob) return contenu.arrayBuffer().then(function (b) { return S.conf.pont.enregistrerSous(nom, new Uint8Array(b)); });
      return S.conf.pont.enregistrerSous(nom, contenu);
    }
    if (!S.aDom) return nom;
    var blob = contenu instanceof Blob ? contenu : new Blob([contenu], {type: type || 'application/octet-stream'});
    var a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = nom;
    document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
    return nom;
  };

  /* lignes = [{col: val}], colonnes = [{cle, titre}] (facultatif) */
  function colonnesDe(lignes, colonnes) {
    if (colonnes) return colonnes.map(function (c) { return typeof c === 'string' ? {cle: c, titre: c} : c; });
    var k = []; lignes.forEach(function (l) { Object.keys(l).forEach(function (x) { if (k.indexOf(x) < 0) k.push(x); }); });
    return k.map(function (x) { return {cle: x, titre: x}; });
  }
  /* CSV lisible directement par Excel en français : « ; », virgule décimale, BOM UTF-8 */
  E.csv = function (lignes, colonnes) {
    var cols = colonnesDe(lignes, colonnes);
    function cell(v) {
      if (v == null) return '';
      if (typeof v === 'number') return String(v).replace('.', ',');
      var s = String(v);
      return /[";\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
    }
    return '﻿' + [cols.map(function (c) { return cell(c.titre); }).join(';')].concat(
      lignes.map(function (l) { return cols.map(function (c) { return cell(l[c.cle]); }).join(';'); })).join('\r\n');
  };
  E.exporterCSV = function (nom, lignes, colonnes) { return E.telecharger(nom.replace(/\.csv$/, '') + '.csv', E.csv(lignes, colonnes), 'text/csv;charset=utf-8'); };
  E.exporterJSON = function (nom, donnees) { return E.telecharger(nom.replace(/\.json$/, '') + '.json', JSON.stringify(donnees, null, 2), 'application/json'); };
  E.exporterExcel = function (nom, feuilles) {
    /* feuilles = {'Nom feuille': {lignes, colonnes}} */
    if (!racine.XLSX) { var p = Object.keys(feuilles)[0]; return E.exporterCSV(nom, feuilles[p].lignes, feuilles[p].colonnes); }
    var wb = racine.XLSX.utils.book_new();
    Object.keys(feuilles).forEach(function (n) {
      var f = feuilles[n], cols = colonnesDe(f.lignes, f.colonnes);
      var aoa = [cols.map(function (c) { return c.titre; })].concat(f.lignes.map(function (l) { return cols.map(function (c) { return l[c.cle]; }); }));
      racine.XLSX.utils.book_append_sheet(wb, racine.XLSX.utils.aoa_to_sheet(aoa), n.slice(0, 31));
    });
    var buf = racine.XLSX.write(wb, {bookType: 'xlsx', type: 'array'});
    return E.telecharger(nom.replace(/\.xlsx$/, '') + '.xlsx', new Blob([buf], {type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'}));
  };

  E.entete = function () {
    var c = S.carrefour && S.stock.lire('entete', null);
    if (c && c.societe && S.conf.suite === 'chantier') return [c.societe, [c.adresse, [c.cp, c.ville].filter(Boolean).join(' ')].filter(Boolean).join(', '), c.siret ? 'SIRET ' + c.siret : ''].filter(Boolean).join(' — ');
    return S.conf.entete || ENTETES[S.conf.suite] || S.conf.logiciel;
  };

  /* PDF simple et pro : titre, blocs de texte et tableaux, en-tête et numéros de page.
     blocs = [{titre:'…'}, {texte:'…'}, {tableau:{lignes, colonnes}}] */
  E.pdf = function (titre, blocs) {
    var J = racine.jspdf && racine.jspdf.jsPDF;
    if (!J) return E.imprimerHtml(titre, blocs);
    var doc = new J({unit: 'mm', format: 'a4'}), y = 30, L = 210, M = 15;
    var accent = S.conf.couleur || '#1F7A52';
    function rgb(h) { return [parseInt(h.substr(1, 2), 16), parseInt(h.substr(3, 2), 16), parseInt(h.substr(5, 2), 16)]; }
    function place(h) { if (y + h > 280) { doc.addPage(); y = 30; } }
    doc.setFont('helvetica', 'bold'); doc.setFontSize(16); doc.text(titre, M, y); y += 9;
    blocs.forEach(function (b) {
      if (b.titre) { place(10); doc.setFont('helvetica', 'bold'); doc.setFontSize(12); doc.setTextColor.apply(doc, rgb(accent)); doc.text(b.titre, M, y); doc.setTextColor(0); y += 7; }
      if (b.texte) {
        doc.setFont('helvetica', 'normal'); doc.setFontSize(10);
        doc.splitTextToSize(String(b.texte), L - 2 * M).forEach(function (l) { place(5); doc.text(l, M, y); y += 5; }); y += 2;
      }
      if (b.tableau) {
        var cols = colonnesDe(b.tableau.lignes, b.tableau.colonnes), w = (L - 2 * M) / cols.length;
        place(8); doc.setFontSize(9); doc.setFont('helvetica', 'bold');
        doc.setFillColor(238, 241, 237); doc.rect(M, y - 4.5, L - 2 * M, 6.5, 'F');
        cols.forEach(function (c, i) { doc.text(String(c.titre).slice(0, 28), M + i * w + 1, y); }); y += 6;
        doc.setFont('helvetica', 'normal');
        b.tableau.lignes.forEach(function (l) {
          place(6);
          cols.forEach(function (c, i) { var v = l[c.cle]; doc.text(typeof v === 'number' ? v.toLocaleString('fr-FR') : String(v == null ? '' : v).slice(0, 34), M + i * w + 1, y); });
          y += 5.5;
        });
        y += 3;
      }
    });
    var n = doc.getNumberOfPages(), date = new Date().toLocaleDateString('fr-FR');
    for (var p = 1; p <= n; p++) {
      doc.setPage(p); doc.setFontSize(8); doc.setFont('helvetica', 'normal');
      doc.setFillColor.apply(doc, rgb(accent)); doc.rect(0, 0, L, 3, 'F');
      doc.setTextColor(90); doc.text(E.entete(), M, 12); doc.text(date, L - M, 12, {align: 'right'});
      doc.text(S.conf.logiciel + ' ' + S.conf.version, M, 290); doc.text('Page ' + p + ' / ' + n, L - M, 290, {align: 'right'});
      doc.setTextColor(0);
    }
    return doc;
  };
  E.exporterPDF = function (nom, titre, blocs) {
    var d = E.pdf(titre, blocs);
    if (d && d.output) return E.telecharger(nom.replace(/\.pdf$/, '') + '.pdf', d.output('blob'));
    return null;
  };
  /* Repli : page imprimable (« Enregistrer en PDF » du système) */
  E.imprimerHtml = function (titre, blocs) {
    if (!S.aDom) return null;
    var h = '<h1>' + S.u.esc(titre) + '</h1>' + blocs.map(function (b) {
      if (b.titre) return '<h2>' + S.u.esc(b.titre) + '</h2>';
      if (b.texte) return '<p>' + S.u.esc(b.texte) + '</p>';
      if (b.tableau) { var c = colonnesDe(b.tableau.lignes, b.tableau.colonnes); return '<table><tr>' + c.map(function (x) { return '<th>' + S.u.esc(x.titre) + '</th>'; }).join('') + '</tr>' + b.tableau.lignes.map(function (l) { return '<tr>' + c.map(function (x) { return '<td>' + S.u.esc(l[x.cle]) + '</td>'; }).join('') + '</tr>'; }).join('') + '</table>'; }
      return '';
    }).join('');
    var w = racine.open('', '_blank');
    if (!w) return null;
    w.document.write('<!doctype html><meta charset="utf-8"><title>' + S.u.esc(titre) + '</title><style>body{font:11pt system-ui;margin:15mm}h1{font-size:18pt}h2{color:' + S.conf.couleur + '}table{border-collapse:collapse;width:100%}td,th{border:1px solid #ccc;padding:4px;text-align:left}header{display:flex;justify-content:space-between;color:#666;font-size:9pt;border-top:4px solid ' + S.conf.couleur + ';padding-top:6px}</style><header><span>' + S.u.esc(E.entete()) + '</span><span>' + new Date().toLocaleDateString('fr-FR') + '</span></header>' + h);
    w.document.close(); w.focus(); w.print();
    return w;
  };
  /* Prépare un mail avec le fichier à joindre (le fichier est d'abord téléchargé) */
  E.parMail = function (sujet, corps) {
    var url = 'mailto:?subject=' + encodeURIComponent(sujet) + '&body=' + encodeURIComponent(corps || '');
    if (S.conf.pont && S.conf.pont.ouvrirExterne) return S.conf.pont.ouvrirExterne(url);
    if (S.aDom) racine.location.href = url;
    return url;
  };

  S.exports = E;
})(typeof window !== 'undefined' ? window : globalThis);
