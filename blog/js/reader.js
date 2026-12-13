'use strict';

const article = document.querySelector('.post-body');
const header = document.querySelector('.bar');
const headings = [...article.querySelectorAll('h2')];

// Keep a filtered archive within reach, including when the article is reloaded.
if (document.referrer) {
  const from = new URL(document.referrer);
  const back = header.querySelector('.back');
  if (from.origin === location.origin && from.pathname.replace(/index\.html$/, '') === new URL(back.href).pathname) {
    back.search = from.search;
  }
}

function buildContents() {
  const nav = document.createElement('nav');
  nav.id = 'contents';
  nav.setAttribute('aria-label', '文章目录');
  const toggle = document.createElement('button');
  toggle.className = 'contents-toggle';
  toggle.setAttribute('aria-controls', nav.id);
  toggle.setAttribute('aria-expanded', 'false');
  toggle.textContent = '目录';
  header.querySelector('.actions').prepend(toggle);
  header.after(nav);
  const links = headings.map((heading, index) => {
    heading.id ||= 'section-' + (index + 1);
    const link = document.createElement('a');
    link.href = '#' + heading.id;
    link.textContent = heading.textContent;
    nav.append(link);
    return link;
  });

  function expand(open) {
    toggle.setAttribute('aria-expanded', String(open));
    nav.classList.toggle('shown', open);
  }
  toggle.addEventListener('click', () => expand(!nav.classList.contains('shown')));
  document.addEventListener('click', event => {
    if (!toggle.contains(event.target)) expand(false);
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && nav.classList.contains('shown')) {
      expand(false);
      toggle.focus();
    }
  });
  document.addEventListener('focusin', event => {
    if (!nav.contains(event.target) && !header.contains(event.target)) expand(false);
  });

  let current;
  function indicate() {
    const index = headings.findLastIndex(h => h.getBoundingClientRect().top <= header.offsetHeight + 45);
    const active = links[index];
    if (active === current) return;
    current?.removeAttribute('aria-current');
    current = active;
    if (current) {
      current.setAttribute('aria-current', 'location');
      if (current.offsetTop < nav.scrollTop || current.offsetTop + current.offsetHeight > nav.scrollTop + nav.clientHeight) {
        nav.scrollTop = current.offsetTop - nav.clientHeight / 2;
      }
    }
  }
  window.addEventListener('scroll', indicate, {passive: true});
  window.addEventListener('resize', indicate);
  indicate();
}
if (headings.length >= 2) buildContents();

const tags = article.querySelector('.tag-row');
if (tags) {
  for (const tag of tags.querySelectorAll('.tag')) {
    const link = document.createElement('a');
    link.href = '../?q=' + encodeURIComponent(tag.textContent);
    link.textContent = tag.textContent;
    tag.replaceChildren(link);
  }
  article.append(tags);
}

article.querySelectorAll('table,pre').forEach(block => {
  const wrap = document.createElement('div');
  wrap.className = block.matches('pre') ? 'code-block' : 'table-wrap';
  block.before(wrap);
  wrap.append(block);
  if (block.matches('table')) return;
  const copy = document.createElement('button');
  copy.textContent = '复制';
  copy.setAttribute('aria-label', '复制这段代码');
  copy.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(block.textContent);
      copy.textContent = '已复制';
    } catch {
      const range = document.createRange();
      range.selectNodeContents(block);
      const selection = window.getSelection();
      selection.removeAllRanges();
      selection.addRange(range);
      copy.textContent = '已选中';
    }
    setTimeout(() => { copy.textContent = '复制'; }, 2000);
  });
  wrap.prepend(copy);
});

function bindIndex(directory) {
  const input = directory.querySelector('.lookup');
  const output = directory.querySelector('output');
  const groups = [...directory.querySelectorAll('details')];
  const rows = [...directory.querySelectorAll('li')].map(el => [el, directoryText(el)]);
  input.closest('label').hidden = false;
  input.value = new URLSearchParams(location.search).get('q') || '';

  function filter() {
    const value = input.value.trim();
    let total = 0;
    for (const [row, text] of rows) {
      row.hidden = !matchesQuery(text, value);
      if (!row.hidden) total++;
    }
    groups.forEach(group => {
      const count = group.querySelectorAll('li:not([hidden])').length;
      group.querySelector('summary small').textContent = count;
      group.hidden = count === 0;
      group.open = !!value || group === groups[0];
    });
    output.textContent = total ? total + ' 条' : '没有匹配项';
  }
  input.addEventListener('input', () => {
    const url = new URL(location.href);
    if (input.value.trim()) url.searchParams.set('q', input.value.trim());
    else url.searchParams.delete('q');
    url.hash = directory.dataset.heading;
    history.replaceState(null, '', url);
    filter();
  });
  filter();
  function reveal() {
    const row = document.getElementById(location.hash.slice(1));
    if (row?.matches('.directory li') && !row.hidden) {
      row.closest('details').open = true;
      row.scrollIntoView({block: 'start'});
    }
  }
  window.addEventListener('hashchange', reveal);
  reveal();
}
article.querySelectorAll('.directory').forEach(bindIndex);
