// Carnet « Tractions & pompes » : la fiche hebdo papier, en version téléphone.
// Une ligne par personne et par jour dans ft_barre ; le niveau et les rangs dans ft_barre_profil.
// Les tractions sont stockées en SÉRIES ({"libre": [3, 1]}) et pas en simple total : les rangs
// de la fiche parlent de tractions « d'affilée », il faut donc savoir ce qui a été enchaîné.

const BARRE_NIVEAUX = {
  1: {
    regle: 'À chaque passage : 1 traction + 5 pompes.',
    pompesDef: 5, pompesChoix: [5, 8, 10, 12],
    cols: [
      {k: 'pron_m', t: 'Pronation montée', s: 'Élastique', court: 'Pron. montée'},
      {k: 'pron_d', t: 'Pronation descente', s: 'Élastique', court: 'Pron. descente'},
      {k: 'sup_m',  t: 'Supination montée', s: 'Élastique', court: 'Sup. montée'},
      {k: 'sup_d',  t: 'Supination descente', s: 'Élastique', court: 'Sup. descente'},
      {k: 'libre',  t: 'Traction libre', s: 'Sans élastique', court: 'Libre'}],
    // [code, intitulé, acquis d'office, règle automatique]
    tractions: [
      ['T1', 'Traction complète avec élastique', true, null],
      ['T2', '5 tractions avec élastique d’affilée', false, {cols: ['pron_m', 'sup_m'], n: 5}],
      ['T3', 'Descente lente sans élastique (5 s)', false, null],
      ['T4', '3 descentes lentes sans élastique', false, null],
      ['T5', 'Une montée sans élastique', false, {cols: ['libre'], n: 1}],
      ['T6', 'Traction complète sans élastique', false, null]],
    pompes: [['P1', 5], ['P2', 10], ['P3', 15], ['P4', 20], ['P5', 25]]
  },
  2: {
    regle: 'À chaque passage : 1 traction + 10 à 15 pompes.',
    pompesDef: 12, pompesChoix: [10, 12, 15, 20],
    cols: [
      {k: 'pron_m', t: 'Pronation montée', s: 'Élastique', court: 'Pron. montée'},
      {k: 'sup_m',  t: 'Supination montée', s: 'Élastique', court: 'Sup. montée'},
      {k: 'pron_d', t: 'Pronation descente lente', s: 'Sans élastique', court: 'Pron. descente'},
      {k: 'sup_d',  t: 'Supination descente lente', s: 'Sans élastique', court: 'Sup. descente'},
      {k: 'libre',  t: 'Traction complète', s: 'Sans élastique', court: 'Complète'}],
    tractions: [
      ['T1', '1 traction sans élastique', true, null],
      ['T2', '3 montées élastique d’affilée', true, {cols: ['pron_m', 'sup_m'], n: 3}],
      ['T3', '3 descentes lentes d’affilée', false, {cols: ['pron_d', 'sup_d'], n: 3}],
      ['T4', '5 montées élastique d’affilée', false, {cols: ['pron_m', 'sup_m'], n: 5}],
      ['T5', '2 tractions sans élastique d’affilée', false, {cols: ['libre'], n: 2}],
      ['T6', '5 tractions sans élastique d’affilée', false, {cols: ['libre'], n: 5}]],
    pompes: [['P1', 15], ['P2', 20], ['P3', 25], ['P4', 30], ['P5', 40]]
  }
};

let barreProfil = {niveau: 1, rangs: []};
let barreJours = {};            // "2026-12-12" → {tractions:{k:[n,…]}, pompes:[n,…]}
let barreLundi = '';
let barreSaisie = null;         // panneau de saisie ouvert : {k, n, p, d}

const niv = () => BARRE_NIVEAUX[barreProfil.niveau] || BARRE_NIVEAUX[1];
// Ancien format : {libre: 3}. Nouveau : {libre: [2, 1]}. On lit les deux.
const series = (j, k) => { const v = (j.tractions || {})[k]; return Array.isArray(v) ? v : (+v ? [+v] : []); };
const jourDe = d => barreJours[d] || {tractions: {}, pompes: []};
const lundiDe = d => { const x = new Date(d + 'T12:00:00'); x.setDate(x.getDate() - ((x.getDay() + 6) % 7)); return x.toISOString().slice(0, 10); };
const jolieDate = (d, opt) => new Intl.DateTimeFormat('fr-FR', opt || {day: 'numeric', month: 'short'}).format(new Date(d + 'T12:00:00'));
const totalTr = j => niv().cols.reduce((a, c) => a + series(j, c.k).reduce((x, y) => x + (+y || 0), 0), 0);
const totalPo = j => (j.pompes || []).reduce((a, b) => a + (+b || 0), 0);
const meilleure = (j, cols) => Math.max(0, ...cols.flatMap(k => series(j, k)).map(Number));

async function loadBarre() {
  if (!me) { barreProfil = {niveau: 1, rangs: []}; barreJours = {}; return; }
  if (!barreLundi) barreLundi = lundiDe(todayStr());
  const q = encodeURIComponent(me);
  try {
    const [p] = await api('/ft_barre_profil?prenom=eq.' + q + '&select=*');
    if (p) barreProfil = {niveau: p.niveau || 1, rangs: p.rangs || []};
  } catch (e) {}
  try {
    const j = await api('/ft_barre?prenom=eq.' + q + '&date=gte.' + addDays(todayStr(), -120) + '&select=*');
    barreJours = {};
    j.forEach(r => barreJours[r.date] = {tractions: r.tractions || {}, pompes: r.pompes || []});
  } catch (e) {}
}
async function sauverJour(d) {
  const j = jourDe(d);
  try {
    await api('/ft_barre?on_conflict=prenom,date', {method: 'POST', headers: {Prefer: 'resolution=merge-duplicates'},
      body: JSON.stringify({prenom: me, date: d, niveau: barreProfil.niveau, tractions: j.tractions, pompes: j.pompes, updated_at: new Date().toISOString()})});
  } catch (e) { toast('Pas de réseau : réessaie dans un instant.'); }
}
async function sauverProfil() {
  try {
    await api('/ft_barre_profil?on_conflict=prenom', {method: 'POST', headers: {Prefer: 'resolution=merge-duplicates'},
      body: JSON.stringify({prenom: me, niveau: barreProfil.niveau, rangs: barreProfil.rangs, updated_at: new Date().toISOString()})});
  } catch (e) {}
}

/* Rangs : la plupart se déduisent des séries enregistrées, le reste se coche à la main. */
function rangsEtat() {
  const n = niv(), coches = new Set(barreProfil.rangs || []);
  const auto = new Set(), jours = Object.values(barreJours);
  let maxPompes = 0;
  jours.forEach(j => (j.pompes || []).forEach(p => { if (+p > maxPompes) maxPompes = +p; }));
  n.tractions.forEach(([k, , depart, regle]) => {
    if (depart) auto.add(k);
    if (regle && jours.some(j => meilleure(j, regle.cols) >= regle.n)) auto.add(k);
  });
  n.pompes.forEach(([k, seuil]) => { if (maxPompes >= seuil) auto.add(k); });
  return {auto, coches, maxPompes};
}
// Le rang suivant, avec ce qu'il reste à faire : c'est ça qui donne envie d'y retourner.
function prochainRang() {
  const n = niv(), {auto, coches, maxPompes} = rangsEtat(), rec = recordTraction();
  const reste = [];
  n.tractions.forEach(([k, txt, , r], i) => {
    if (auto.has(k) || coches.has(k)) return;
    if (!r) { reste.push({k, txt, reste: null, i}); return; }
    const best = Math.max(0, ...Object.values(barreJours).map(j => meilleure(j, r.cols)));
    reste.push({k, txt, reste: Math.max(0, r.n - best), actuel: best, cible: r.n, i});
  });
  n.pompes.forEach(([k, seuil], i) => {
    if (auto.has(k)) return;
    reste.push({k, txt: seuil + ' pompes d’affilée', reste: seuil - maxPompes, actuel: maxPompes, cible: seuil, i: i + 10});
  });
  if (!reste.length) return null;
  // Le plus proche d'abord : viser un rang à 1 de l'objectif motive plus que le premier de la liste.
  const chiffres = reste.filter(r => r.reste !== null);
  if (!chiffres.length) return reste[0];
  chiffres.sort((a, b) => a.reste - b.reste || a.i - b.i);
  return chiffres[0];
}
// Régularité de la semaine affichée, et série de jours consécutifs jusqu'à aujourd'hui.
function reguliarite(semaine) {
  const actifs = semaine.filter(d => totalTr(jourDe(d)) || totalPo(jourDe(d))).length;
  let suite = 0, d = todayStr();
  if (!totalTr(jourDe(d)) && !totalPo(jourDe(d))) d = addDays(d, -1);
  while (totalTr(jourDe(d)) || totalPo(jourDe(d))) { suite++; d = addDays(d, -1); }
  return {actifs, suite};
}
const recordTraction = () => Math.max(0, ...Object.values(barreJours).map(j => meilleure(j, niv().cols.map(c => c.k))));

// Comme sur la fiche : une coche par traction, et on relie celles faites d'affilée.
function cochesHtml(ser) {
  if (!ser.length) return '';
  return ser.map(nb => {
    const n = +nb || 0;
    if (n > 6) return `<span class="grp long">✓<b>×${n}</b></span>`;
    return `<span class="grp">${'<i>✓</i>'.repeat(n)}</span>`;
  }).join('');
}

/* --- Saisie d'un passage : prise, nombre d'affilée, pompes --- */
function saisieHtml() {
  const n = niv(), s = barreSaisie;
  const hier = addDays(todayStr(), -1);
  return `<div class="passage" role="group" aria-label="Nouveau passage">
    <p class="plabel">Quel jour ?</p>
    <div class="chips">
      <button type="button" class="fchip" data-barre="pd" data-v="${todayStr()}" aria-pressed="${s.d === todayStr()}">Aujourd’hui</button>
      <button type="button" class="fchip" data-barre="pd" data-v="${hier}" aria-pressed="${s.d === hier}">Hier</button>
    </div>
    <p class="plabel">Quelle prise ?</p>
    <div class="chips">${n.cols.map(c => `<button type="button" class="fchip" data-barre="pk" data-k="${c.k}" aria-pressed="${s.k === c.k}">
      ${esc(c.court)}<small>${esc(c.s)}</small></button>`).join('')}</div>
    <p class="plabel">Combien d’affilée ?</p>
    <div class="chips">${[1, 2, 3, 5].map(x => `<button type="button" class="fchip" data-barre="pn" data-v="${x}" aria-pressed="${s.n === x}">${x}</button>`).join('')}
      ${[1, 2, 3, 5].includes(s.n) ? '' : `<span class="fchip fige">${s.n}</span>`}
      <button type="button" class="fchip" data-barre="pn" data-v="plus" aria-label="Une traction de plus">+</button></div>
    <p class="plabel">Et les pompes ?</p>
    <div class="chips">${n.pompesChoix.map(x => `<button type="button" class="fchip" data-barre="pp" data-v="${x}" aria-pressed="${s.p === x}">${x}</button>`).join('')}
      ${n.pompesChoix.includes(s.p) || !s.p ? '' : `<span class="fchip fige">${s.p}</span>`}
      <button type="button" class="fchip" data-barre="pp" data-v="plus" aria-label="Une pompe de plus">+</button>
      <button type="button" class="fchip" data-barre="pp" data-v="0" aria-pressed="${s.p === 0}">aucune</button></div>
    <div class="pactions">
      <button type="button" class="btn primary big" data-barre="valider">Enregistrer</button>
      <button type="button" class="btn small" data-barre="annuler">Annuler</button>
    </div></div>`;
}

// Une ligne de rang. franchis = true : ceux déjà obtenus, rangés derrière un repli.
function rangsHtml(franchis) {
  const n = niv(), {auto, coches} = rangsEtat();
  const ligne = (k, t, regle, cochable) => {
    const parAuto = auto.has(k), ok = parAuto || coches.has(k);
    if (ok !== !!franchis) return '';
    const dedans = `<span class="coche" aria-hidden="true">${ok ? '✓' : ''}</span><b>${k}</b> <span class="rtxt">${esc(t)}</span>${regle ? '<i class="autoflag">auto</i>' : ''}`;
    return `<li class="${ok ? 'ok' : ''}">${parAuto || !cochable
      ? `<span>${dedans}</span>`
      : `<button type="button" data-barre="rang" data-k="${k}" aria-pressed="${ok}">${dedans}</button>`}</li>`;
  };
  return n.tractions.map(([k, t, , regle]) => ligne(k, t, regle, true)).join('')
    + n.pompes.map(([k, seuil]) => ligne(k, seuil + ' pompes d’affilée', true, false)).join('');
}
function barreHtml() {
  if (!me) return `<section class="carte"><h3>Tractions &amp; pompes</h3>
    <p class="meta">Dis-moi ton prénom pour ouvrir ton carnet.</p>
    <button type="button" class="btn primary" data-barre="nom">Commencer</button></section>`;

  if (!barreLundi) barreLundi = lundiDe(todayStr());
  const n = niv(), today = todayStr(), j = jourDe(today);
  const semaine = Array.from({length: 7}, (_, i) => addDays(barreLundi, i));
  const semTr = semaine.reduce((a, d) => a + totalTr(jourDe(d)), 0);
  const semPo = semaine.reduce((a, d) => a + totalPo(jourDe(d)), 0);
  const precTr = semaine.reduce((a, d) => a + totalTr(jourDe(addDays(d, -7))), 0);
  const precPo = semaine.reduce((a, d) => a + totalPo(jourDe(addDays(d, -7))), 0);
  const {auto, coches, maxPompes} = rangsEtat();
  const recTr = recordTraction();
  const faits = n.cols.filter(c => series(j, c.k).length);
  const reg = reguliarite(semaine);
  const tousRangs = n.tractions.map(([k]) => k).concat(n.pompes.map(([k]) => k));
  const nbFranchis = tousRangs.filter(k => auto.has(k) || coches.has(k)).length;
  const nbRestants = tousRangs.length - nbFranchis;

  return `
  <section class="carte barre">
    <div class="barrehead">
      <h3>Tractions &amp; pompes</h3>
      <div class="nivsel" role="group" aria-label="Niveau">
        ${[1, 2].map(x => `<button type="button" class="fchip" data-barre="niveau" data-n="${x}" aria-pressed="${barreProfil.niveau === x}">Niv. ${x}</button>`).join('')}
      </div>
    </div>
    <p class="meta">${n.regle}</p>

    <div class="aujourd">
      <div class="gros"><b>${totalTr(j)}</b><span>traction${totalTr(j) > 1 ? 's' : ''}</span></div>
      <div class="gros"><b>${totalPo(j)}</b><span>pompe${totalPo(j) > 1 ? 's' : ''}</span></div>
      <small>aujourd’hui</small>
    </div>

    ${barreSaisie ? saisieHtml() : `<button type="button" class="btn primary big passbtn" data-barre="ouvrir">＋ J’ai fait un passage</button>`}

    ${(() => { const pr = prochainRang(); if (!pr) return '<p class="objectif ok">Tous les rangs du niveau sont franchis. Passe au niveau suivant !</p>';
      return `<div class="objectif"><span class="olabel">Prochain rang</span>
        <b>${pr.k}</b> <span>${esc(pr.txt)}</span>
        ${pr.reste === null ? '<small>À cocher quand tu l’auras fait.</small>'
          : pr.reste === 0 ? '<small>C’est tout près.</small>'
          : `<small>Ton record : ${pr.actuel}. Il t’en manque <b>${pr.reste}</b>.</small>
             <span class="jauge" aria-hidden="true"><i style="width:${Math.round(pr.actuel / pr.cible * 100)}%"></i></span>`}</div>`; })()}

    ${faits.length || (j.pompes || []).length ? `<ul class="dujour">${faits.map(c => `<li>
      <span class="dnom"><b>${esc(c.court)}</b><small>${esc(c.s)}</small></span>
      <span class="sers">${series(j, c.k).map((x, i) => `<button type="button" class="ser" data-barre="delser" data-k="${c.k}" data-i="${i}" aria-label="Retirer cette série de ${x}">${x}</button>`).join('')}</span></li>`).join('')
      + ((j.pompes || []).length ? `<li><span class="dnom"><b>Pompes</b></span><span class="sers">${j.pompes.map((p, i) =>
        `<button type="button" class="ser" data-barre="delpompe" data-i="${i}" aria-label="Retirer la série de ${p} pompes">${p}</button>`).join('')}</span></li>` : '')
      }</ul><p class="meta mini">Un appui sur une série la retire.</p>` : ''}
  </section>

  <section class="carte barre">
    <div class="barrehead">
      <h4>Semaine du ${jolieDate(barreLundi)} au ${jolieDate(addDays(barreLundi, 6))}</h4>
      <span class="semnav">
        <button type="button" class="btn small" data-barre="sem" data-d="-7" aria-label="Semaine précédente">‹</button>
        <button type="button" class="btn small" data-barre="sem" data-d="7" aria-label="Semaine suivante"${barreLundi === lundiDe(today) ? ' disabled' : ''}>›</button>
      </span>
    </div>
    <div class="grille" tabindex="0" role="region" aria-label="Grille de la semaine, défile latéralement">
      <table>
        <thead><tr><th scope="col" class="jcol">Jour</th>
          ${n.cols.map(c => `<th scope="col"><span>${esc(c.court).replace(' ', '<br>')}</span><small>${esc(c.s)}</small></th>`).join('')}
          <th scope="col">Pompes</th></tr></thead>
        <tbody>
          ${semaine.map(d => {
            const x = jourDe(d), auj = d === today;
            return `<tr${auj ? ' class="auj"' : ''}>
              <th scope="row" class="jcol">${jolieDate(d, {weekday: 'short'})}</th>
              ${n.cols.map(c => `<td>${cochesHtml(series(x, c.k))}</td>`).join('')}
              <td class="pcol">${(x.pompes || []).length ? x.pompes.map(p => `<i>${p}</i>`).join('') : ''}</td></tr>`;
          }).join('')}
        </tbody>
        <tfoot><tr><th scope="row" class="jcol">Total</th>
          ${n.cols.map(c => { const t = semaine.reduce((a, d) => a + series(jourDe(d), c.k).reduce((u, v) => u + (+v || 0), 0), 0);
            return `<td>${t || ''}</td>`; }).join('')}
          <td class="pcol">${semPo || ''}</td></tr></tfoot>
      </table>
    </div>
    <p class="meta mini">Fais glisser la grille pour voir les dernières colonnes.</p>
    <p class="meta"><b>${semTr}</b> traction${semTr > 1 ? 's' : ''} · <b>${semPo}</b> pompe${semPo > 1 ? 's' : ''} · <b>${reg.actifs}</b> jour${reg.actifs > 1 ? 's' : ''} sur 7${
      precTr || precPo ? ` — la semaine précédente : ${precTr} et ${precPo}` : ''}${
      reg.suite > 1 ? ` · ${reg.suite} jours d’affilée en ce moment` : ''}</p>
  </section>

  <section class="carte barre">
    <h4>Rangs à franchir</h4>
    ${nbFranchis ? `<details class="franchis"><summary>${nbFranchis} rang${nbFranchis > 1 ? 's' : ''} franchi${nbFranchis > 1 ? 's' : ''}</summary><ul class="rangs">${rangsHtml(true)}</ul></details>` : ''}
    <ul class="rangs">
      ${rangsHtml(false)}
    </ul>
    ${barreProfil.niveau === 1 && !nbRestants ? '<button type="button" class="btn primary" data-barre="niveau" data-n="2">Passer au niveau 2</button>' : ''}
    <p class="meta">Tes records : <b>${recTr}</b> traction${recTr > 1 ? 's' : ''} d’affilée, <b>${maxPompes}</b> pompe${maxPompes > 1 ? 's' : ''} d’affilée.
      Les rangs « auto » se cochent d’après tes séries ; les autres, à toi de les cocher.</p>
  </section>`;
}

function renderBarre() { const el = $('viewBarre'); if (el) el.innerHTML = barreHtml(); }

document.addEventListener('click', async e => {
  const b = e.target.closest('[data-barre]'); if (!b) return;
  const a = b.dataset.barre, today = todayStr();

  if (a === 'nom') { if (await ensureName()) { await loadBarre(); renderBarre(); } return; }
  if (a === 'niveau') { barreProfil.niveau = +b.dataset.n; barreSaisie = null; renderBarre(); sauverProfil(); return; }
  if (a === 'sem') { barreLundi = addDays(barreLundi, +b.dataset.d); renderBarre(); return; }

  if (a === 'ouvrir') {
    // On repropose la dernière prise utilisée : deux appuis suffisent pour un passage ordinaire.
    let dern = '';
    Object.keys(barreJours).sort().reverse().some(d => niv().cols.some(c => series(jourDe(d), c.k).length && (dern = c.k)));
    barreSaisie = {k: dern || niv().cols[0].k, n: 1, p: niv().pompesDef, d: todayStr()};
    renderBarre(); return;
  }
  if (a === 'annuler') { barreSaisie = null; renderBarre(); return; }
  if (a === 'pd') { barreSaisie.d = b.dataset.v; renderBarre(); return; }
  if (a === 'pk') { barreSaisie.k = b.dataset.k; renderBarre(); return; }
  if (a === 'pn') { barreSaisie.n = b.dataset.v === 'plus' ? Math.min(barreSaisie.n + 1, 50) : +b.dataset.v; renderBarre(); return; }
  if (a === 'pp') { barreSaisie.p = b.dataset.v === 'plus' ? Math.min((barreSaisie.p || 0) + 1, 200) : +b.dataset.v; renderBarre(); return; }
  if (a === 'valider') {
    const s = barreSaisie, d = s.d || today, j = jourDe(d), avant = rangsEtat().auto;
    j.tractions = Object.assign({}, j.tractions);
    j.tractions[s.k] = series(j, s.k).concat(s.n);
    if (s.p > 0) j.pompes = (j.pompes || []).concat(s.p);
    barreJours[d] = j; barreSaisie = null;
    renderBarre(); sauverJour(d);
    const apres = rangsEtat().auto;
    const neufs = [...apres].filter(k => !avant.has(k));
    toast(neufs.length ? 'Rang franchi : ' + neufs.join(', ') + ' !'
      : s.n + ' traction' + (s.n > 1 ? 's' : '') + (s.p ? ' et ' + s.p + ' pompes' : '') + ', c’est noté.');
    return;
  }
  if (a === 'delser' || a === 'delpompe') {
    // Un appui suffit à retirer une série : on propose donc de revenir en arrière.
    const j = jourDe(today), i = +b.dataset.i;
    const avant = {tractions: JSON.parse(JSON.stringify(j.tractions || {})), pompes: (j.pompes || []).slice()};
    let quoi;
    if (a === 'delser') {
      const k = b.dataset.k, l = series(j, k).slice(); quoi = l[i] + (l[i] > 1 ? ' tractions retirées' : ' traction retirée');
      l.splice(i, 1);
      j.tractions = Object.assign({}, j.tractions);
      if (l.length) j.tractions[k] = l; else delete j.tractions[k];
    } else {
      j.pompes = (j.pompes || []).slice(); quoi = j.pompes[i] + (j.pompes[i] > 1 ? ' pompes retirées' : ' pompe retirée'); j.pompes.splice(i, 1);
    }
    barreJours[today] = j; renderBarre(); sauverJour(today);
    toast(quoi, {label: 'Annuler', fn: () => { barreJours[today] = avant; renderBarre(); sauverJour(today); }}, 5000);
    return;
  }
  if (a === 'rang') {
    const k = b.dataset.k, r = new Set(barreProfil.rangs || []);
    r.has(k) ? r.delete(k) : r.add(k);
    barreProfil.rangs = [...r]; renderBarre(); sauverProfil(); return;
  }
});
