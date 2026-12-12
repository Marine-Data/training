// Carnet « Tractions & pompes » : la fiche hebdo papier, en version téléphone.
// Une ligne par personne et par jour dans ft_barre ; le niveau et les rangs dans ft_barre_profil.

const BARRE_NIVEAUX = {
  1: {
    regle: 'À chaque passage : 1 traction + 5 pompes.',
    pompesCible: '5 pompes',
    cols: [
      {k: 'pron_m', t: 'Pronation montée', s: 'Élastique'},
      {k: 'pron_d', t: 'Pronation descente', s: 'Élastique'},
      {k: 'sup_m',  t: 'Supination montée', s: 'Élastique'},
      {k: 'sup_d',  t: 'Supination descente', s: 'Élastique'},
      {k: 'libre',  t: 'Traction libre', s: 'Sans élastique'}],
    tractions: [
      ['T1', 'Traction complète avec élastique', true],
      ['T2', '5 tractions avec élastique d’affilée', false],
      ['T3', 'Descente lente sans élastique (5 s)', false],
      ['T4', '3 descentes lentes sans élastique', false],
      ['T5', 'Une montée sans élastique', false],
      ['T6', 'Traction complète sans élastique', false]],
    pompes: [['P1', 5], ['P2', 10], ['P3', 15], ['P4', 20], ['P5', 25]]
  },
  2: {
    regle: 'À chaque passage : 1 traction + 10 à 15 pompes.',
    pompesCible: '10 à 15 pompes',
    cols: [
      {k: 'pron_m', t: 'Pronation montée', s: 'Élastique'},
      {k: 'sup_m',  t: 'Supination montée', s: 'Élastique'},
      {k: 'pron_d', t: 'Pronation descente lente', s: 'Sans élastique'},
      {k: 'sup_d',  t: 'Supination descente lente', s: 'Sans élastique'},
      {k: 'libre',  t: 'Traction complète', s: 'Sans élastique'}],
    tractions: [
      ['T1', '1 traction sans élastique', true],
      ['T2', '3 montées élastique d’affilée', true],
      ['T3', '3 descentes lentes d’affilée', false],
      ['T4', '5 montées élastique d’affilée', false],
      ['T5', '2 tractions sans élastique d’affilée', false],
      ['T6', '5 tractions sans élastique d’affilée', false]],
    pompes: [['P1', 15], ['P2', 20], ['P3', 25], ['P4', 30], ['P5', 40]]
  }
};

let barreProfil = {niveau: 1, rangs: []};
let barreJours = {};          // "2026-12-12" → {tractions:{}, pompes:[]}
let barreLundi = '';          // lundi de la semaine affichée

const niv = () => BARRE_NIVEAUX[barreProfil.niveau] || BARRE_NIVEAUX[1];
const jourDe = d => barreJours[d] || {tractions: {}, pompes: []};
const lundiDe = d => { const x = new Date(d + 'T12:00:00'); x.setDate(x.getDate() - ((x.getDay() + 6) % 7)); return x.toISOString().slice(0, 10); };
const jolieDate = (d, opt) => new Intl.DateTimeFormat('fr-FR', opt || {day: 'numeric', month: 'short'}).format(new Date(d + 'T12:00:00'));
const totalTr = j => Object.values(j.tractions || {}).reduce((a, b) => a + (+b || 0), 0);
const totalPo = j => (j.pompes || []).reduce((a, b) => a + (+b || 0), 0);

async function loadBarre() {
  if (!me) { barreProfil = {niveau: 1, rangs: []}; barreJours = {}; return; }
  if (!barreLundi) barreLundi = lundiDe(todayStr());
  const q = encodeURIComponent(me);
  try {
    const [p] = await api('/ft_barre_profil?prenom=eq.' + q + '&select=*');
    if (p) barreProfil = {niveau: p.niveau || 1, rangs: p.rangs || []};
  } catch (e) {}
  try {
    // 12 semaines d'historique : assez pour la courbe et les semaines précédentes.
    const depuis = addDays(todayStr(), -84);
    const j = await api('/ft_barre?prenom=eq.' + q + '&date=gte.' + depuis + '&select=*');
    barreJours = {};
    j.forEach(r => barreJours[r.date] = {tractions: r.tractions || {}, pompes: r.pompes || []});
  } catch (e) {}
}

async function sauverJour(d) {
  const j = jourDe(d);
  const corps = {prenom: me, date: d, niveau: barreProfil.niveau, tractions: j.tractions, pompes: j.pompes, updated_at: new Date().toISOString()};
  try {
    await api('/ft_barre?on_conflict=prenom,date', {method: 'POST', headers: {Prefer: 'resolution=merge-duplicates'}, body: JSON.stringify(corps)});
  } catch (e) { toast('Pas de réseau : réessaie dans un instant.'); }
}
async function sauverProfil() {
  const corps = {prenom: me, niveau: barreProfil.niveau, rangs: barreProfil.rangs, updated_at: new Date().toISOString()};
  try {
    await api('/ft_barre_profil?on_conflict=prenom', {method: 'POST', headers: {Prefer: 'resolution=merge-duplicates'}, body: JSON.stringify(corps)});
  } catch (e) {}
}

/* Les rangs de pompes se déduisent des séries faites ; ceux de tractions se cochent à la main. */
function rangsAcquis() {
  const n = niv(), acquis = new Set(barreProfil.rangs || []);
  n.tractions.forEach(([k, , acquisDepart]) => { if (acquisDepart) acquis.add(k); });
  let max = 0;
  Object.values(barreJours).forEach(j => (j.pompes || []).forEach(p => { if (+p > max) max = +p; }));
  n.pompes.forEach(([k, seuil]) => { if (max >= seuil) acquis.add(k); });
  return {acquis, maxPompes: max};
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
  const prec = semaine.map(d => addDays(d, -7));
  const precTr = prec.reduce((a, d) => a + totalTr(jourDe(d)), 0);
  const precPo = prec.reduce((a, d) => a + totalPo(jourDe(d)), 0);
  const {acquis, maxPompes} = rangsAcquis();
  const estSemaineEnCours = barreLundi === lundiDe(today);

  return `
  <section class="carte barre">
    <div class="barrehead">
      <h3>Tractions &amp; pompes</h3>
      <div class="nivsel" role="group" aria-label="Niveau">
        ${[1, 2].map(x => `<button type="button" class="fchip" data-barre="niveau" data-n="${x}" aria-pressed="${barreProfil.niveau === x}">Niveau ${x}</button>`).join('')}
      </div>
    </div>
    <p class="meta">${n.regle}</p>

    <h4>Aujourd’hui · ${jolieDate(today, {weekday: 'long', day: 'numeric', month: 'long'})}</h4>
    <ul class="trlist">
      ${n.cols.map(c => {
        const v = +(j.tractions[c.k] || 0);
        return `<li>
          <span class="trtxt"><b>${esc(c.t)}</b><small>${esc(c.s)}</small></span>
          <span class="trcnt">
            <button type="button" class="btn small" data-barre="moins" data-k="${c.k}" aria-label="Enlever une ${esc(c.t)}"${v ? '' : ' disabled'}>−</button>
            <b aria-live="polite">${v}</b>
            <button type="button" class="btn small plus" data-barre="plus" data-k="${c.k}" aria-label="Ajouter une ${esc(c.t)}">+</button>
          </span></li>`;
      }).join('')}
    </ul>

    <h4>Pompes du jour <small>${esc(n.pompesCible)} par passage</small></h4>
    <div class="pompes">
      ${(j.pompes || []).map((p, i) => `<button type="button" class="serie" data-barre="delpompe" data-i="${i}" aria-label="Retirer la série de ${p} pompes">${p}</button>`).join('')}
      <form class="addpompe" data-barre="addpompe">
        <input type="number" inputmode="numeric" min="1" max="200" placeholder="+" aria-label="Nombre de pompes de la série">
        <button type="submit" class="btn small">Ajouter</button>
      </form>
    </div>
    <p class="meta">${totalTr(j)} traction${totalTr(j) > 1 ? 's' : ''} · ${totalPo(j)} pompe${totalPo(j) > 1 ? 's' : ''} aujourd’hui</p>
  </section>

  <section class="carte barre">
    <div class="barrehead">
      <h4>Semaine du ${jolieDate(barreLundi)} au ${jolieDate(addDays(barreLundi, 6))}</h4>
      <span class="semnav">
        <button type="button" class="btn small" data-barre="sem" data-d="-7" aria-label="Semaine précédente">‹</button>
        <button type="button" class="btn small" data-barre="sem" data-d="7" aria-label="Semaine suivante"${estSemaineEnCours ? ' disabled' : ''}>›</button>
      </span>
    </div>
    <div class="grille">
      <table>
        <thead><tr><th scope="col">Jour</th>${n.cols.map(c => `<th scope="col" title="${esc(c.t)}">${esc(c.t.split(' ')[0].slice(0, 4))}<small>${esc(c.t.split(' ').slice(1).join(' ').slice(0, 9) || '—')}</small></th>`).join('')}<th scope="col">Pompes</th></tr></thead>
        <tbody>
          ${semaine.map(d => {
            const x = jourDe(d), auj = d === today;
            return `<tr${auj ? ' class="auj"' : ''}><th scope="row">${jolieDate(d, {weekday: 'short'})}</th>
              ${n.cols.map(c => `<td>${x.tractions[c.k] ? '<b>' + x.tractions[c.k] + '</b>' : '<span class="vide">·</span>'}</td>`).join('')}
              <td>${totalPo(x) || '<span class="vide">·</span>'}</td></tr>`;
          }).join('')}
        </tbody>
      </table>
    </div>
    <p class="meta"><b>${semTr}</b> traction${semTr > 1 ? 's' : ''} · <b>${semPo}</b> pompe${semPo > 1 ? 's' : ''} cette semaine${
      precTr || precPo ? ` — semaine précédente : ${precTr} et ${precPo}` : ''}</p>
  </section>

  <section class="carte barre">
    <h4>Rangs à franchir</h4>
    <ul class="rangs">
      ${n.tractions.map(([k, t]) => `<li class="${acquis.has(k) ? 'ok' : ''}">
        <button type="button" data-barre="rang" data-k="${k}" aria-pressed="${acquis.has(k)}">
          <span class="coche" aria-hidden="true">${acquis.has(k) ? '✓' : ''}</span><b>${k}</b> ${esc(t)}</button></li>`).join('')}
      ${n.pompes.map(([k, seuil]) => `<li class="${acquis.has(k) ? 'ok' : ''} auto">
        <span><span class="coche" aria-hidden="true">${acquis.has(k) ? '✓' : ''}</span><b>${k}</b> ${seuil} pompes d’affilée</span></li>`).join('')}
    </ul>
    <p class="meta">Les rangs de pompes se cochent tout seuls : ton record est de ${maxPompes || 0} d’affilée. Les tractions, à toi de les cocher.</p>
  </section>`;
}

function renderBarre() {
  const el = $('viewBarre'); if (!el) return;
  el.innerHTML = barreHtml();
}

document.addEventListener('click', async e => {
  const b = e.target.closest('[data-barre]'); if (!b || b.tagName === 'FORM') return;
  const a = b.dataset.barre, today = todayStr();
  if (a === 'nom') { if (await ensureName()) { await loadBarre(); renderBarre(); } return; }
  if (a === 'niveau') { barreProfil.niveau = +b.dataset.n; renderBarre(); sauverProfil(); return; }
  if (a === 'sem') { barreLundi = addDays(barreLundi, +b.dataset.d); renderBarre(); return; }
  if (a === 'plus' || a === 'moins') {
    const j = jourDe(today), k = b.dataset.k;
    j.tractions = Object.assign({}, j.tractions);
    j.tractions[k] = Math.max(0, (+j.tractions[k] || 0) + (a === 'plus' ? 1 : -1));
    if (!j.tractions[k]) delete j.tractions[k];
    barreJours[today] = j; renderBarre(); sauverJour(today); return;
  }
  if (a === 'delpompe') {
    const j = jourDe(today); j.pompes = (j.pompes || []).slice(); j.pompes.splice(+b.dataset.i, 1);
    barreJours[today] = j; renderBarre(); sauverJour(today); return;
  }
  if (a === 'rang') {
    const k = b.dataset.k, r = new Set(barreProfil.rangs || []);
    r.has(k) ? r.delete(k) : r.add(k);
    barreProfil.rangs = [...r]; renderBarre(); sauverProfil(); return;
  }
});

document.addEventListener('submit', e => {
  const f = e.target.closest('[data-barre="addpompe"]'); if (!f) return;
  e.preventDefault();
  const i = f.querySelector('input'), v = Math.round(+i.value);
  if (!v || v < 1) return;
  const today = todayStr(), j = jourDe(today);
  j.pompes = (j.pompes || []).concat(Math.min(v, 200));
  barreJours[today] = j; i.value = '';
  renderBarre(); sauverJour(today);
});
