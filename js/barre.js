// Carnet « Tractions & pompes » : le tableau papier, tel quel.
// On coche une case en appuyant dessus ; on relie une série en glissant d'une case à l'autre.
// Une ligne par personne et par jour dans ft_barre.

const BARRE_CASES = 6;    // minimum de cases de tractions par jour et par colonne
const BARRE_POMPES = 3;   // minimum de cases de pompes par jour (1 case = 1 série)
const BARRE_MAX = 20;     // au-delà, la ligne n'est plus lisible
// La colonne s'allonge dès que la case la plus à droite de la semaine est cochée,
// pour qu'il reste toujours une case libre. Toutes les cellules d'une colonne gardent la même largeur.
function nbCases(semaine, k) {
  let m = 0;
  semaine.forEach(d => { const c = cellule(d, k).c; for (let i = 0; i < c.length; i++) if (c[i]) m = Math.max(m, i + 1); });
  return Math.min(BARRE_MAX, Math.max(BARRE_CASES, m + 1));
}
function nbPompes(semaine) {
  let m = 0;
  semaine.forEach(d => (jourDe(d).pompes || []).forEach((v, i) => { if (v != null) m = Math.max(m, i + 1); }));
  return Math.min(BARRE_MAX, Math.max(BARRE_POMPES, m + 1));
}

const BARRE_NIVEAUX = {
  1: {
    cols: [
      {k: 'pron_m', haut: 'Élastique', milieu: 'Pronation', bas: 'Montée'},
      {k: 'pron_d', haut: 'Élastique', milieu: 'Pronation', bas: 'Descente'},
      {k: 'sup_m',  haut: 'Élastique', milieu: 'Supination', bas: 'Montée'},
      {k: 'sup_d',  haut: 'Élastique', milieu: 'Supination', bas: 'Descente'},
      {k: 'libre',  haut: 'Sans élastique', milieu: 'Traction', bas: 'Libre'}]
  },
  2: {
    cols: [
      {k: 'pron_m', haut: 'Élastique', milieu: 'Pronation', bas: 'Montée'},
      {k: 'sup_m',  haut: 'Élastique', milieu: 'Supination', bas: 'Montée'},
      {k: 'pron_d', haut: 'Sans élastique', milieu: 'Pronation', bas: 'Descente lente'},
      {k: 'sup_d',  haut: 'Sans élastique', milieu: 'Supination', bas: 'Descente lente'},
      {k: 'libre',  haut: 'Sans élastique', milieu: 'Traction', bas: 'Complète'}]
  }
};

let barreProfil = {niveau: 1};
let barreJours = {};        // "2026-12-12" → {tractions:{k:{c:[bool], l:[bool]}}, pompes:[n|null]}
let barreLundi = '';
let barreGeste = null;      // glissé en cours : {d, k, debut, fin}

const niv = () => BARRE_NIVEAUX[barreProfil.niveau] || BARRE_NIVEAUX[1];
const lundiDe = d => { const x = new Date(d + 'T12:00:00'); x.setDate(x.getDate() - ((x.getDay() + 6) % 7)); return x.toISOString().slice(0, 10); };
const jolieDate = (d, opt) => new Intl.DateTimeFormat('fr-FR', opt || {day: 'numeric', month: 'short'}).format(new Date(d + 'T12:00:00'));
const jourDe = d => barreJours[d] || (barreJours[d] = {tractions: {}, pompes: []});

// Anciens formats ({libre: 3} puis {libre: [2,1]}) relus en cases cochées et reliées.
function cellule(d, k) {
  const j = jourDe(d), v = (j.tractions || {})[k];
  if (v && Array.isArray(v.c)) return v;
  const cell = {c: Array(BARRE_CASES).fill(false), l: Array(BARRE_CASES - 1).fill(false)};
  const ser = Array.isArray(v) ? v : (+v ? [+v] : []);
  let i = 0;
  ser.forEach(n => { for (let x = 0; x < (+n || 0) && i < BARRE_CASES; x++, i++) { cell.c[i] = true; if (x > 0) cell.l[i - 1] = true; } });
  j.tractions = Object.assign({}, j.tractions); j.tractions[k] = cell;
  return cell;
}

async function loadBarre() {
  if (!me) { barreJours = {}; return; }
  if (!barreLundi) barreLundi = lundiDe(todayStr());
  const q = encodeURIComponent(me);
  try {
    const [p] = await api('/ft_barre_profil?prenom=eq.' + q + '&select=*');
    if (p) barreProfil = {niveau: p.niveau || 1};
  } catch (e) {}
  try {
    const j = await api('/ft_barre?prenom=eq.' + q + '&date=gte.' + addDays(todayStr(), -200) + '&select=*');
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
      body: JSON.stringify({prenom: me, niveau: barreProfil.niveau, rangs: [], updated_at: new Date().toISOString()})});
  } catch (e) {}
}

/* Une cellule : les cases cochables, et les traits de liaison entre elles. */
function celluleHtml(d, k, n, nomCol) {
  const cell = cellule(d, k);
  const jour = jolieDate(d, {weekday: 'long', day: 'numeric', month: 'long'});
  let h = '<span class="cases" data-cell="' + d + '|' + k + '">';
  for (let i = 0; i < n; i++) {
    if (i) h += `<i class="lien${cell.l[i - 1] ? ' on' : ''}" aria-hidden="true"></i>`;
    h += `<button type="button" class="case${cell.c[i] ? ' on' : ''}" data-i="${i}"
      aria-pressed="${cell.c[i]}" aria-label="${esc(jour)}, ${esc(nomCol)}, case ${i + 1}"></button>`;
  }
  return h + '</span>';
}

function barreHtml() {
  if (!me) return `<section class="carte"><h3>Tractions &amp; pompes</h3>
    <p class="meta">Dis-moi ton prénom pour ouvrir ton carnet.</p>
    <button type="button" class="btn primary" data-barre="nom">Commencer</button></section>`;

  if (!barreLundi) barreLundi = lundiDe(todayStr());
  const n = niv(), today = todayStr();
  const semaine = Array.from({length: 7}, (_, i) => addDays(barreLundi, i));
  const cases = {}; n.cols.forEach(c => cases[c.k] = nbCases(semaine, c.k));
  const pompes = nbPompes(semaine);

  return `<section class="carte carnet">
    <div class="barrehead">
      <h3>Tractions &amp; pompes</h3>
      <div class="nivsel" role="group" aria-label="Niveau">
        ${[1, 2].map(x => `<button type="button" class="fchip" data-barre="niveau" data-n="${x}" aria-pressed="${barreProfil.niveau === x}">Niv. ${x}</button>`).join('')}
      </div>
    </div>
    <div class="barrehead sem">
      <h4>Semaine du ${jolieDate(barreLundi)} au ${jolieDate(addDays(barreLundi, 6))}</h4>
      <span class="semnav">
        <button type="button" class="btn small" data-barre="sem" data-d="-7" aria-label="Semaine précédente">‹</button>
        <button type="button" class="btn small" data-barre="sem" data-d="7" aria-label="Semaine suivante"${barreLundi === lundiDe(today) ? ' disabled' : ''}>›</button>
      </span>
    </div>

    <div class="grillewrap"><div class="grille" tabindex="0" role="region" aria-label="Tableau de la semaine">
      <table>
        <thead><tr><th scope="col" class="jcol">Jour</th>
          ${n.cols.map(c => `<th scope="col"><small>${esc(c.haut)}</small>${esc(c.milieu)}<span>${esc(c.bas)}</span></th>`).join('')}
          <th scope="col" class="pcol"><small>1 case = 1 série</small>Pompes<span>Note le nombre</span></th></tr></thead>
        <tbody>
          ${semaine.map(d => `<tr${d === today ? ' class="auj"' : ''}>
            <th scope="row" class="jcol">${jolieDate(d, {weekday: 'long'})}</th>
            ${n.cols.map(c => `<td>${celluleHtml(d, c.k, cases[c.k], c.milieu + ' ' + c.bas)}</td>`).join('')}
            <td class="pcol">${Array.from({length: pompes}, (_, i) => {
              const v = (jourDe(d).pompes || [])[i];
              return `<input type="number" inputmode="numeric" min="0" max="999" class="pompe" data-p="${d}|${i}"
                value="${v == null ? '' : v}" aria-label="${esc(jolieDate(d, {weekday: 'long'}))}, pompes, série ${i + 1}">`;
            }).join('')}</td></tr>`).join('')}
        </tbody>
      </table>
    </div></div>
    <p class="meta mini">Appuie sur une case pour la cocher. Glisse d’une case à l’autre pour relier une série.</p>
  </section>`;
}

function renderBarre() {
  const el = $('viewBarre'); if (!el) return;
  el.innerHTML = barreHtml();
  const g = el.querySelector('.grille');
  if (g) { majDegrade(g); g.addEventListener('scroll', () => majDegrade(g), {passive: true}); }
}
// Le dégradé du bord droit ne s'affiche que s'il reste quelque chose à voir.
function majDegrade(g) {
  const reste = g.scrollWidth - g.clientWidth - g.scrollLeft > 4;
  g.parentElement.classList.toggle('suite', reste);
  g.parentElement.classList.toggle('debut', g.scrollLeft > 4);
}

/* --- Cocher et relier --- */
// Pendant le glissé, on ne reconstruit pas le tableau : on déplace juste la surbrillance,
// sinon la case sous le doigt est remplacée à chaque pas et le geste tremble.
function caseSous(x, y) {
  const el = document.elementFromPoint(x, y); if (!el) return null;
  const c = el.closest('.case'); if (!c) return null;
  const s = c.closest('.cases'); if (!s) return null;
  const [d, k] = s.dataset.cell.split('|');
  return {d, k, i: +c.dataset.i, strip: s};
}
function marquerVise(strip, a, b) {
  strip.querySelectorAll('.case').forEach((c, i) => c.classList.toggle('vise', i >= a && i <= b));
}
document.addEventListener('pointerdown', e => {
  const c = caseSous(e.clientX, e.clientY); if (!c) return;
  e.preventDefault();
  barreGeste = {d: c.d, k: c.k, debut: c.i, fin: c.i, strip: c.strip, id: e.pointerId};
  try { c.strip.setPointerCapture(e.pointerId); } catch (err) {}
  marquerVise(c.strip, c.i, c.i);
});
document.addEventListener('pointermove', e => {
  const g = barreGeste; if (!g) return;
  const c = caseSous(e.clientX, e.clientY);
  if (!c || c.d !== g.d || c.k !== g.k || c.i === g.fin) return;
  g.fin = c.i;
  marquerVise(g.strip, Math.min(g.debut, g.fin), Math.max(g.debut, g.fin));
});
function finGeste(annule) {
  const g = barreGeste; if (!g) return;
  barreGeste = null;
  try { g.strip.releasePointerCapture(g.id); } catch (err) {}
  if (annule) { marquerVise(g.strip, -1, -1); return; }
  const cell = cellule(g.d, g.k);
  const a = Math.min(g.debut, g.fin), b = Math.max(g.debut, g.fin);
  while (cell.c.length <= b) { cell.c.push(false); cell.l.push(false); }
  if (a === b) {
    // Appui simple : on coche, ou on décoche en détachant ses liens.
    cell.c[a] = !cell.c[a];
    if (!cell.c[a]) { if (a > 0) cell.l[a - 1] = false; if (a < BARRE_CASES - 1) cell.l[a] = false; }
  } else {
    // Glissé : les cases traversées sont cochées et reliées ; un second glissé défait la série.
    const deja = cell.c.slice(a, b + 1).every(Boolean) && cell.l.slice(a, b).every(Boolean);
    for (let i = a; i <= b; i++) cell.c[i] = !deja;
    for (let i = a; i < b; i++) cell.l[i] = !deja;
    if (deja) { if (a > 0) cell.l[a - 1] = false; if (b < BARRE_CASES - 1) cell.l[b] = false; }
  }
  renderBarre(); sauverJour(g.d);
}
document.addEventListener('pointerup', () => finGeste(false));
document.addEventListener('pointercancel', () => finGeste(true));

document.addEventListener('change', e => {
  const i = e.target.closest('.pompe'); if (!i) return;
  const [d, idx] = i.dataset.p.split('|');
  const j = jourDe(d), l = (j.pompes || []).slice();
  while (l.length < BARRE_POMPES) l.push(null);
  const v = i.value.trim();
  l[+idx] = v === '' ? null : Math.max(0, Math.min(999, Math.round(+v)));
  while (l.length && l[l.length - 1] == null) l.pop();
  j.pompes = l; sauverJour(d);
});

document.addEventListener('click', async e => {
  const b = e.target.closest('[data-barre]'); if (!b) return;
  const a = b.dataset.barre;
  if (a === 'nom') { if (await ensureName()) { await loadBarre(); renderBarre(); } return; }
  if (a === 'niveau') { barreProfil.niveau = +b.dataset.n; renderBarre(); sauverProfil(); return; }
  if (a === 'sem') { barreLundi = addDays(barreLundi, +b.dataset.d); renderBarre(); return; }
});
