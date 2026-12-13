'use strict';
function initTheme() {
  const root = document.documentElement;
  const button = document.getElementById('theme');
  function apply(dark) {
    root.dataset.theme = dark ? 'dark' : 'light';
    button.title = dark ? '切换到白天' : '切换到夜晚';
    button.setAttribute('aria-label', button.title);
    button.querySelector('use').setAttribute('href', dark ? '#sun' : '#moon');
    document.querySelector('meta[name=theme-color]').content = getComputedStyle(root).getPropertyValue('--sky').trim();
  }
  apply(root.dataset.theme === 'dark');
  button.addEventListener('click', () => {
    apply(root.dataset.theme !== 'dark');
    try { localStorage.setItem('mohui.theme', root.dataset.theme); } catch {}
  });
  window.addEventListener('pageshow', () => {
    try { apply(localStorage.getItem('mohui.theme') === 'dark'); } catch {}
  });
}
initTheme();
