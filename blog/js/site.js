// Share the display preference and the theme switch with /profile/.
try {
  if (localStorage.getItem('mohui.theme') === 'dark') document.documentElement.dataset.theme = 'dark';
} catch {}

function setupBar() {
  const actions = document.querySelector('.actions');
  actions.insertAdjacentHTML('beforeend', `
    <svg width="0" height="0" class="symbols" aria-hidden="true">
      <symbol id="moon" viewBox="0 0 24 24"><path d="M20.9 13.2A9.2 9.2 0 0 1 10.8 3.1a9.15 9.15 0 1 0 10.1 10.1Z"/></symbol>
      <symbol id="sun" viewBox="0 0 24 24"><circle cx="12" cy="12" r="4.4"/><path d="M12 1.5v2.1m0 16.8v2.1M1.5 12h2.1m16.8 0h2.1M4.5 4.5 6 6m12 12 1.5 1.5m0-15L18 6M6 18l-1.5 1.5"/></symbol>
    </svg>
    <button id="theme" class="glass" aria-label="切换到夜晚"><svg class="icon" aria-hidden="true"><use href="#moon"/></svg></button>
  `);
}
document.addEventListener('readystatechange', () => {
  if (document.readyState === 'interactive') setupBar();
});

function matchesQuery(value, query) {
  const clean = s => s.toLowerCase().normalize('NFKC').replace(/[\s_-]/g, '');
  const haystack = clean(value);
  return query.trim().split(/\s+/).every(term => haystack.includes(clean(term)));
}

function directoryText(row) {
  return [row.id, row.closest('details').querySelector('summary').firstChild.textContent,
    row.querySelector('time')?.dateTime, row.textContent].join(' ');
}
