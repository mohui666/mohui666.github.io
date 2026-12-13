'use strict';

const list = document.getElementById('blog-list');
const statusLine = document.getElementById('results');
const tabs = document.querySelector('.tabs');
const buttons = [...tabs.querySelectorAll('button')];
const query = document.getElementById('query');
const lens = tabs.querySelector('.lens');
const params = new URLSearchParams(location.search);
let topic = buttons.find(b => b.dataset.type === params.get('topic'))?.dataset.type || 'all';
let posts;
query.value = params.get('q') || '';

function category(post) {
  if (post.tags.includes('lom_modkit')) return 'modkit';
  if (post.tags.includes('math')) return 'math';
  return 'other';
}

function positionLens() {
  const selected = tabs.querySelector('[aria-pressed=true]');
  lens.style.width = selected.offsetWidth + 'px';
  lens.style.transform = 'translateX(' + selected.offsetLeft + 'px)';
}

function node(tag, className, text) {
  const el = document.createElement(tag);
  if (className) el.className = className;
  if (text) el.textContent = text;
  return el;
}

function item(post, log) {
  const link = node('a', log ? 'log' : 'entry');
  link.href = post.url;
  const date = node('time', '', post.date.replaceAll('-', '.'));
  date.dateTime = post.date;
  if (log) {
    link.append(date, node('span', '', post.label || post.title), node('span', 'arrow', '→'));
    return link;
  }
  const copy = node('div', 'copy');
  const byline = node('div', 'byline');
  byline.append(date, node('span', '', post.label || post.tags[0]));
  const heading = node('h2');
  for (const phrase of post.title.split(/(?<=，)/)) {
    heading.append(node('span', '', phrase));
  }
  copy.append(byline, heading, node('p', '', post.excerpt || post.summary));
  link.append(copy);
  if (post.drawing) {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', '0 0 180 116');
    svg.setAttribute('aria-hidden', 'true');
    const drawing = document.createElementNS(svg.namespaceURI, 'use');
    drawing.setAttribute('href', 'drawings.svg#' + post.drawing);
    svg.append(drawing);
    link.append(svg);
  }
  return link;
}

// Reuse the articles' static indexes so even a version or problem absent from
// the article titles can be found. Load them only on the first search.
const shortcuts = [...document.querySelectorAll('[data-index]')].map(link => ({
  link, title: link.textContent, href: link.getAttribute('href'),
  topic: link.dataset.index === 'catalogue' ? 'math' : 'modkit'
}));

function showShortcuts(text) {
  const results = [];
  for (const shortcut of shortcuts) {
    const {link, title, href, rows} = shortcut;
    link.hidden = topic !== 'all' && topic !== shortcut.topic;
    if (link.hidden) continue;
    const target = new URL(href, location.href);
    link.textContent = title;
    if (text) {
      if (rows) {
        const hits = rows.filter(row => matchesQuery(row.text, text));
        link.hidden = hits.length === 0;
        link.textContent += ' · ' + hits.length;
        if (hits.length) results.push({title, hits, href: target.href});
      } else if (!shortcut.loading) {
        shortcut.loading = fetch(target.pathname).then(res => {
          if (!res.ok) throw new Error();
          return res.text();
        }).then(source => {
          const doc = new DOMParser().parseFromString(source, 'text/html');
          shortcut.rows = [...doc.querySelectorAll('.directory li')].map(row => ({
            text: directoryText(row), id: row.id,
            key: row.querySelector('small, b').textContent,
            title: row.querySelector('strong, span').textContent
          }));
          render();
        }).catch(() => { /* The direct search link still works. */ });
      }
      target.searchParams.set('q', text);
    }
    link.href = target;
  }
  return results;
}

function appendResults({title, hits, href}) {
  const target = new URL(href);
  list.append(node('h2', 'log-head', title));
  for (const hit of hits.slice(0, 5)) {
    const row = node('a', 'log');
    target.hash = hit.id;
    row.href = target;
    row.append(node('span', 'hit-key', hit.key), node('span', '', hit.title), node('span', 'arrow', '→'));
    list.append(row);
  }
  if (hits.length > 5) {
    const more = node('a', 'more', '查看全部 ' + hits.length + ' 条 →');
    more.href = href;
    more.search = new URLSearchParams({q: query.value.trim()});
    list.append(more);
  }
}

function render() {
  const text = query.value.trim();
  buttons.forEach(button => button.setAttribute('aria-pressed', button.dataset.type === topic));
  positionLens();
  if (!posts) return;
  const results = showShortcuts(text);
  const matches = posts.filter(post =>
    (topic === 'all' || topic === category(post)) &&
    matchesQuery([post.title, post.label, post.date, post.summary, post.excerpt, ...post.tags].join(' '), text));
  const notes = matches.filter(p => !p.tags.includes('changelog'));
  const logs = matches.filter(p => p.tags.includes('changelog'));
  statusLine.textContent = text ? '搜索结果' : topic !== 'all' ? '共 ' + matches.length + ' 篇' : '最近文章';
  list.replaceChildren(...notes.map(p => item(p, false)));
  if (logs.length) {
    list.append(node('h2', 'log-head', '活侠传 Modkit 开发日志'), ...logs.map(p => item(p, true)));
  }
  results.forEach(appendResults);
  if (!matches.length && !results.length) {
    const empty = node('div', 'empty');
    const reset = node('button', '', '查看全部');
    reset.addEventListener('click', () => {
      topic = 'all';
      query.value = '';
      refresh();
      query.focus();
    });
    empty.append(node('p', '', '没有找到匹配的文章。'), reset);
    list.append(empty);
  }
}

function refresh() {
  const url = new URL(location.href);
  if (topic !== 'all') url.searchParams.set('topic', topic);
  else url.searchParams.delete('topic');
  if (query.value.trim()) url.searchParams.set('q', query.value.trim());
  else url.searchParams.delete('q');
  history.replaceState(null, '', url);
  render();
}

buttons.forEach(button => button.addEventListener('click', () => {
  topic = button.dataset.type;
  refresh();
}));
query.addEventListener('input', refresh);
document.addEventListener('keydown', e => {
  if (e.key === '/' && !e.altKey && !e.ctrlKey && !e.metaKey && document.activeElement !== query) {
    e.preventDefault();
    query.focus();
  } else if (e.key === 'Escape' && document.activeElement === query && !e.isComposing) {
    e.preventDefault();
    query.value = '';
    refresh();
  }
});
new ResizeObserver(positionLens).observe(tabs);
render();
fetch('posts.json', {cache: 'no-cache'})
  .then(res => {
    if (!res.ok) throw new Error(res.status);
    return res.json();
  })
  .then(data => {
    posts = data.posts.sort((a, b) => b.date.localeCompare(a.date));
    render();
  })
  .catch(() => {
    const retry = node('button', '', '重新加载');
    retry.addEventListener('click', () => location.reload());
    list.replaceChildren(node('p', '', '暂时读不到文章列表。'), retry);
  });
