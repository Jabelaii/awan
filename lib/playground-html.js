import TPL from './playground-template.js';

const FILTERS = [['game', 'Game'], ['roblox', 'Roblox'], ['3d', '3D'], ['audio', 'Audio'], ['kamera', 'Kamera']];
const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const two = (n) => String(n).padStart(2, '0');
const isExt = (u) => /^https?:\/\//i.test(u || '');
const safeUrl = (u) => (/^(https?:\/\/|\/|#)/i.test(u || '') ? u : '#');

// kartu grid = kartu biasa + game Roblox (dari daftar Roblox, biar cukup diisi sekali)
export function gridCards(pg) {
  const rb = pg.roblox.items.filter((r) => r.visible !== false && r.title);
  return pg.cards.filter((c) => c.visible !== false && c.title).concat(rb.map((r) => ({
    kind: 'link', tags: ['roblox'], labels: ['Roblox'], title: r.title, desc: r.desc, cta: pg.roblox.cardCta, url: r.url, image: r.image, badge: '',
  })));
}

function card(c) {
  const tags = esc((c.tags || []).join(' '));
  const tx = `<span class="pg-card-tx"><span class="pg-tags">${(c.labels || []).map((l) => `<i>${esc(l)}</i>`).join('')}</span><b>${esc(c.title)}</b><span class="adesc">${esc(c.desc)}</span><span class="pg-card-ft"><span class="pg-play">${esc(c.cta)}</span>${c.kind === 'game' ? '<span class="mono abest">Rekor: 0</span>' : ''}</span></span>`;
  if (c.kind === 'game') {
    return `    <button class="acard pg-card" type="button" data-g="${esc(c.game)}" data-tags="${tags}">
      <span class="pg-card-im"><canvas class="aprev" aria-label="Preview 3D ${esc(c.title)}"></canvas></span>
      ${tx}
    </button>`;
  }
  const url = safeUrl(c.url);
  return `    <a class="pg-card" href="${esc(url)}"${isExt(url) ? ' target="_blank" rel="noopener"' : ''} data-tags="${tags}">
      <span class="pg-card-im"><img src="${esc(c.image)}" alt="" loading="lazy">${c.badge ? `<span class="pg-badge">${esc(c.badge)}</span>` : ''}</span>
      ${tx}
    </a>`;
}

export function renderPlayground(site) {
  const pg = site.playground;
  const cards = gridCards(pg);
  const rb = pg.roblox.items.filter((r) => r.visible !== false && r.title);
  const count = (f) => cards.filter((c) => (c.tags || []).includes(f)).length;
  const tapeOne = pg.tape.map((t) => esc(t) + ' ✱').join(' ');
  const tapeSpan = `<span>${tapeOne} ${tapeOne}</span>`;
  const semua = `<section class="pg-sec pg-o3" id="semua">
  <div class="pg-head"><h2>Semua eksperimen <span class="pg-acc">(${two(cards.length)})</span></h2><p class="pg-lbl">Game kecil bisa langsung dimainkan di sini</p></div>
  <div class="pg-filters" role="group" aria-label="Filter eksperimen">
    <button type="button" data-f="all" aria-pressed="true">Semua · ${cards.length}</button>
${FILTERS.filter(([f]) => count(f)).map(([f, n]) => `    <button type="button" data-f="${f}" aria-pressed="false">${n} · ${count(f)}</button>`).join('\n')}
  </div>
  <div class="pg-grid">
${cards.map(card).join('\n')}
  </div>
</section>`;
  const roblox = `<section class="pg-sec pg-o2" id="roblox">
  <div class="pg-head"><h2>Game Roblox <span class="pg-acc">(${two(rb.length)})</span></h2><p class="pg-lbl">${esc(pg.roblox.intro)}</p></div>
  <div class="pg-rbs">
${rb.map((r) => `    <a class="pg-rb" href="${esc(safeUrl(r.url))}" target="_blank" rel="noopener">
      <span class="pg-rb-im"><img src="${esc(r.image)}" alt="${esc(r.alt)}" loading="lazy"></span>
      <span class="pg-rb-tx"><span class="pg-lbl pg-acc">${esc(r.status)}</span><b>${esc(r.title)}</b><span>${esc(r.desc)}</span><span class="pg-play">${esc(pg.roblox.cta)}</span></span>
    </a>`).join('\n')}
  </div>
</section>`;
  const map = {
    TITLE: esc(pg.title), DESC: esc(pg.description), LEDE: esc(pg.lede), TAPE: tapeSpan + '\n    ' + tapeSpan,
    SEMUA: semua, ROBLOX: roblox, RB_N: String(rb.length), RB_IMG: esc((rb[1] || rb[0] || {}).image || '/assets/media/roblox/night-clerk.jpg'),
  };
  return TPL.replace(/\{\{([A-Z_]+)\}\}/g, (m, k) => (k in map ? map[k] : m));
}
