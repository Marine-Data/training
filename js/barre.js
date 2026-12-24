// Carnet « Tractions & pompes » : le tableau papier, tel quel.
// On coche une case en appuyant dessus ; on relie une série en glissant d'une case à l'autre.
// Une ligne par personne et par jour dans ft_barre.

const BARRE_CASES = 4;    // minimum de cases de tractions par jour et par colonne
const BARRE_POMPES = 3;   // minimum de cases de pompes par jour (1 case = 1 série)
const BARRE_MAX = 20;     // au-delà, la ligne n'est plus lisible
// La colonne s'allonge dès que la case la plus à droite de la semaine est cochée,
// pour qu'il reste toujours une case libre. Toutes les cellules d'une colonne gardent la même largeur.
function nbCases(semaine, k, mini) {
  let m = 0;
  semaine.forEach(d => { const c = cellule(d, k).c; for (let i = 0; i < c.length; i++) if (c[i]) m = Math.max(m, i + 1); });
  return Math.min(BARRE_MAX, Math.max(mini || BARRE_CASES, m + 1));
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
  // Niveau 2 : le sans-élastique passe devant, l'élastique ne sert plus qu'en fin de séance.
  2: {
    cols: [
      {k: 'pron_m', haut: 'Sans élastique', milieu: 'Pronation', bas: 'Montée'},
      {k: 'pron_d', haut: 'Sans élastique', milieu: 'Pronation', bas: 'Descente lente'},
      {k: 'sup_m',  haut: 'Sans élastique', milieu: 'Supination', bas: 'Montée'},
      {k: 'sup_d',  haut: 'Sans élastique', milieu: 'Supination', bas: 'Descente lente'},
      {k: 'pron_e', haut: 'Élastique', milieu: 'Pronation', bas: 'Montée'},
      {k: 'sup_e',  haut: 'Élastique', milieu: 'Supination', bas: 'Montée'}]
  },
  // Niveau 3 : plus d'élastique du tout. Les montées d'abord, les descentes ensuite, puis les dips.
  3: {
    cols: [
      {k: 'scap',   haut: 'Suspendue', milieu: 'Scapulaires', bas: '1 case = 5', lot: 5, min: 3},
      {k: 'pron_m', haut: 'Sans élastique', milieu: 'Pronation', bas: 'Montée'},
      {k: 'sup_m',  haut: 'Sans élastique', milieu: 'Supination', bas: 'Montée'},
      {k: 'pron_d', haut: 'Sans élastique', milieu: 'Pronation', bas: 'Descente lente'},
      {k: 'sup_d',  haut: 'Sans élastique', milieu: 'Supination', bas: 'Descente lente'},
      {k: 'dips',   haut: 'Sans aide', milieu: 'Dips', bas: '1 case = 10', lot: 10, min: 3},
      {k: 'ttb',    haut: 'Suspendue', milieu: 'Toes to bar', bas: '1 case = 5', lot: 5, min: 3},
      {k: 'elast',  haut: 'Élastique', milieu: 'Montées', bas: 'Les 2 prises · 1 case = 5', lot: 5, min: 3}]
  }
};

let barreProfil = {niveau: 1};
let barreJours = {};        // "2026-12-12" → {tractions:{k:{c:[bool], l:[bool]}}, pompes:[n|null]}
let barreLundi = '';

const niv = () => BARRE_NIVEAUX[barreProfil.niveau] || BARRE_NIVEAUX[1];
// Une même colonne ne veut pas dire la même chose d'un niveau à l'autre (au niveau 2, la
// descente se fait sans élastique) : chaque niveau a donc ses propres cases. Le niveau 1 garde
// les clés d'origine, pour ne rien perdre de ce qui a déjà été coché.
const cleCol = k => barreProfil.niveau === 1 ? k : 'n' + barreProfil.niveau + '_' + k;
const colonnes = () => niv().cols.map(c => Object.assign({}, c, {k: cleCol(c.k)}));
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
  const chemin = '/ft_barre?on_conflict=prenom,date';
  const opts = {method: 'POST', headers: {Prefer: 'resolution=merge-duplicates'},
    body: JSON.stringify({prenom: me, date: d, niveau: barreProfil.niveau, tractions: j.tractions, pompes: j.pompes, updated_at: new Date().toISOString()})};
  try { await api(chemin, opts); }
  catch (e) {
    // L'absence de réseau est déjà gérée par api(), qui met la coche en file d'attente.
    // Arriver ici, c'est que le serveur a refusé : on garde la coche et on la renverra.
    mettreEnAttente(chemin, opts, 'Enregistrement reporté : ce sera renvoyé tout seul.');
    setTimeout(viderFileAttente, 15000);
  }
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
    if (i) h += `<button type="button" class="lien${cell.l[i - 1] ? ' on' : ''}" data-l="${i - 1}"
      aria-pressed="${cell.l[i - 1]}" aria-label="Relier les cases ${i} et ${i + 1} — ${esc(jour)}, ${esc(nomCol)}"></button>`;
    h += `<button type="button" class="case${cell.c[i] ? ' on' : ''}" data-i="${i}"
      aria-pressed="${cell.c[i]}" aria-label="${esc(jour)}, ${esc(nomCol)}, case ${i + 1}"></button>`;
  }
  return h + '</span>';
}

// Ce qui a été fait dans la semaine : une case cochée = une traction, les pompes sont notées.
function bilanSemaine(lundi) {
  const cols = colonnes();
  let tractions = 0, pompes = 0;
  for (let i = 0; i < 7; i++) {
    const d = addDays(lundi, i);
    if (!barreJours[d]) continue;   // pas de jour créé : rien à compter, et on n'en crée pas.
    cols.forEach(c => cellule(d, c.k).c.forEach(v => { if (v) tractions += c.lot || 1; }));
    (jourDe(d).pompes || []).forEach(v => { if (v != null) pompes += +v || 0; });
  }
  return {tractions, pompes};
}

function bilanHtml() {
  const ici = bilanSemaine(barreLundi), avant = bilanSemaine(addDays(barreLundi, -7));
  return `<strong>${ici.tractions}</strong> répétitions · <strong>${ici.pompes}</strong> pompes<span class="meta">${
    avant.tractions || avant.pompes ? ` — semaine précédente : ${avant.tractions} · ${avant.pompes}` : ''}</span>`;
}
function majBilan() {
  const p = document.querySelector('#viewBarre .bilan');
  if (p) p.innerHTML = bilanHtml();
}

function barreHtml() {
  if (!me) return `<section class="carte"><h3>Tractions &amp; pompes</h3>
    <p class="meta">Dis-moi ton prénom pour ouvrir ton carnet.</p>
    <button type="button" class="btn primary" data-barre="nom">Commencer</button></section>`;

  if (!barreLundi) barreLundi = lundiDe(todayStr());
  const cols = colonnes(), today = todayStr();
  const semaine = Array.from({length: 7}, (_, i) => addDays(barreLundi, i));
  const cases = {}; cols.forEach(c => cases[c.k] = nbCases(semaine, c.k, c.min));
  const pompes = nbPompes(semaine);

  return `<section class="carte carnet">
    <div class="barrehead">
      <h3>Tractions &amp; pompes</h3>
      <div class="nivsel" role="group" aria-label="Niveau">
        ${[1, 2, 3].map(x => `<button type="button" class="fchip" data-barre="niveau" data-n="${x}" aria-pressed="${barreProfil.niveau === x}">Niv. ${x}</button>`).join('')}
      </div>
    </div>
    <div class="barrehead sem">
      <h4><button type="button" class="semtitre" data-barre="auj"
        aria-label="Semaine du ${jolieDate(barreLundi)} au ${jolieDate(addDays(barreLundi, 6))} — revenir à cette semaine"
        >Semaine du ${jolieDate(barreLundi)} au ${jolieDate(addDays(barreLundi, 6))}</button></h4>
      <span class="semnav">
        <button type="button" class="btn small" data-barre="sem" data-d="-7" aria-label="Semaine précédente">‹</button>
        <button type="button" class="btn small" data-barre="sem" data-d="7" aria-label="Semaine suivante"${barreLundi === lundiDe(today) ? ' disabled' : ''}>›</button>
      </span>
    </div>

    <div class="grillewrap"><div class="grille${cols.length > 5 ? ' serre' : ''}" tabindex="0" role="region" aria-label="Tableau de la semaine">
      <table>
        <thead><tr><th scope="col" class="jcol">Jour</th>
          ${cols.map(c => `<th scope="col">${c.haut ? `<small>${esc(c.haut)}</small>` : ''}${esc(c.milieu)}${c.bas ? `<span>${esc(c.bas)}</span>` : ''}</th>`).join('')}
          <th scope="col" class="pcol"><small>1 case = 1 série</small>Pompes<span>Note le nombre</span></th></tr></thead>
        <tbody>
          ${semaine.map(d => `<tr${d === today ? ' class="auj"' : ''}>
            <th scope="row" class="jcol"><span class="court">${jolieDate(d, {weekday: 'short'})}</span><span class="long">${jolieDate(d, {weekday: 'long'})}</span></th>
            ${cols.map(c => `<td>${celluleHtml(d, c.k, cases[c.k], c.milieu + ' ' + c.bas)}</td>`).join('')}
            <td class="pcol">${Array.from({length: pompes}, (_, i) => {
              const v = (jourDe(d).pompes || [])[i];
              return `<input type="number" inputmode="numeric" min="0" max="999" class="pompe" data-p="${d}|${i}"
                value="${v == null ? '' : v}" aria-label="${esc(jolieDate(d, {weekday: 'long'}))}, pompes, série ${i + 1}">`;
            }).join('')}</td></tr>`).join('')}
        </tbody>
      </table>
    </div></div>
    <p class="bilan">${bilanHtml()}</p>
    <p class="meta mini">Appuie sur une case pour la cocher, et entre deux cases pour les relier quand elles sont faites d’affilée.
      <span class="portrait-seul">Tourne ton téléphone pour voir tout le tableau d’un coup.</span></p>
  </section>`;
}

function renderBarre() {
  const el = $('viewBarre'); if (!el) return;
  // On garde la position du tableau et la case active : sans ça, cocher ramène aux premières colonnes.
  const ancien = el.querySelector('.grille');
  const x = ancien ? ancien.scrollLeft : 0;
  const actif = document.activeElement;
  const repere = actif && actif.closest && actif.closest('.cases')
    ? {cell: actif.closest('.cases').dataset.cell, i: actif.dataset.i, l: actif.dataset.l} : null;
  el.innerHTML = barreHtml();
  const g = el.querySelector('.grille');
  if (g) {
    // La largeur n'est connue qu'après calcul de la mise en page : on la force avant de replacer.
    void g.scrollWidth;
    g.scrollLeft = x;
    requestAnimationFrame(() => { if (g.scrollLeft !== x) g.scrollLeft = x; majDegrade(g); });
    majDegrade(g);
    g.addEventListener('scroll', () => majDegrade(g), {passive: true});
  }
  if (repere) {
    const strip = el.querySelector(`.cases[data-cell="${repere.cell}"]`);
    const b = strip && strip.querySelector(repere.i != null ? `.case[data-i="${repere.i}"]` : `.lien[data-l="${repere.l}"]`);
    if (b) b.focus({preventScroll: true});
  }
}
// Mise à jour d'une seule cellule : rien d'autre ne bouge, donc rien ne saute.
function majCellule(strip) {
  const [d, k] = strip.dataset.cell.split('|');
  const cell = cellule(d, k);
  strip.querySelectorAll('.case').forEach((b, i) => {
    b.classList.toggle('on', !!cell.c[i]); b.setAttribute('aria-pressed', String(!!cell.c[i]));
  });
  strip.querySelectorAll('.lien').forEach(b => {
    const i = +b.dataset.l;
    b.classList.toggle('on', !!cell.l[i]); b.setAttribute('aria-pressed', String(!!cell.l[i]));
  });
}
// Le tableau n'est refait que si une colonne doit gagner ou perdre une case.
function appliquer(strip) {
  const [d, k] = strip.dataset.cell.split('|');
  const semaine = Array.from({length: 7}, (_, i) => addDays(barreLundi, i));
  const col = colonnes().find(c => c.k === k);
  if (nbCases(semaine, k, col && col.min) === strip.querySelectorAll('.case').length) { majCellule(strip); majBilan(); }
  else renderBarre();
  sauverJour(d);
}
// Le dégradé du bord droit ne s'affiche que s'il reste quelque chose à voir.
function majDegrade(g) {
  const reste = g.scrollWidth - g.clientWidth - g.scrollLeft > 4;
  g.parentElement.classList.toggle('suite', reste);
  g.parentElement.classList.toggle('debut', g.scrollLeft > 4);
}

/* --- Cocher et relier, au toucher --- */
// Appuyer sur une case la coche ; appuyer entre deux cases les relie.
// Aucun glissé : le doigt reste libre de faire défiler le tableau latéralement.
// Un appui de travers efface une coche, et parfois ses liens. On propose de revenir en arrière,
// mais seulement quand quelque chose a été effacé : cocher n'a rien à annuler.
function offrirRetour(d, k, avant, texte) {
  toast(texte, {label: 'Annuler', fn: () => {
    jourDe(d).tractions[k] = avant;
    const s = document.querySelector(`.cases[data-cell="${d}|${k}"]`);
    if (s) appliquer(s); else { renderBarre(); sauverJour(d); }
  }}, 4500);
}
const copieCell = c => ({c: c.c.slice(), l: c.l.slice()});

function agirSurCase(strip, i) {
  const [d, k] = strip.dataset.cell.split('|');
  const cell = cellule(d, k);
  while (cell.c.length <= i) { cell.c.push(false); cell.l.push(false); }
  const avant = copieCell(cell);
  cell.c[i] = !cell.c[i];
  const efface = !cell.c[i];
  if (efface) { if (i > 0) cell.l[i - 1] = false; if (i < cell.l.length) cell.l[i] = false; }
  appliquer(strip);
  if (efface) offrirRetour(d, k, avant, 'Case décochée.');
}
function agirSurLien(strip, i) {
  const [d, k] = strip.dataset.cell.split('|');
  const cell = cellule(d, k);
  while (cell.c.length <= i + 1) { cell.c.push(false); cell.l.push(false); }
  const avant = copieCell(cell);
  const neuf = !cell.l[i];
  cell.l[i] = neuf;
  // Relier deux cases, c'est dire qu'elles ont été faites d'affilée : on les coche au besoin.
  if (neuf) { cell.c[i] = true; cell.c[i + 1] = true; }
  appliquer(strip);
  if (!neuf) offrirRetour(d, k, avant, 'Série séparée.');
}
// Le navigateur recentre la case touchée quand elle prend le focus. On ne bloque rien
// (sinon le doigt ne ferait plus défiler le tableau) : on note la position avant, on la remet après.
let barreScroll = null;
document.addEventListener('pointerdown', e => {
  const b = e.target.closest && e.target.closest('.case, .lien');
  if (!b) { barreScroll = null; return; }
  const g = document.querySelector('#viewBarre .grille');
  barreScroll = g ? g.scrollLeft : null;
  // On donne le focus nous-mêmes, sans défilement : celui du navigateur n'aura plus rien à faire.
  try { b.focus({preventScroll: true}); } catch (err) {}
}, {passive: true});
function rendrePosition() {
  if (barreScroll == null) return;
  const g = document.querySelector('#viewBarre .grille');
  const x = barreScroll; barreScroll = null;
  if (g && g.scrollLeft !== x) g.scrollLeft = x;
}
document.addEventListener('click', e => {
  const strip = e.target.closest('.cases'); if (!strip) return;
  const c = e.target.closest('.case'), l = e.target.closest('.lien');
  if (c) agirSurCase(strip, +c.dataset.i);
  else if (l) agirSurLien(strip, +l.dataset.l);
  rendrePosition();
});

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
  if (a === 'auj') {   // Appuyer sur le titre ramène à la semaine en cours, en un geste.
    const l = lundiDe(todayStr());
    if (l !== barreLundi) { barreLundi = l; renderBarre(); }
    return;
  }
});
