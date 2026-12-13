'use strict';

function duel(demo) {
  const lines = {
    win: ['胜利后', '「承让。」'],
    draw: ['僵持后', '「好，说好三招，就三招。」'],
    loss: ['失败后', '「师兄，再教我一遍。」']
  };
  function update() {
    const result = demo.querySelector('[name="result"]:checked').value;
    const fallback = result === 'draw' && demo.querySelector('#legacy').checked;
    const [label, line] = lines[fallback ? 'win' : result];
    demo.querySelector('small').textContent = fallback ? '未指定僵持目标，沿用胜利分支' : label;
    demo.querySelector('strong').textContent = line;
  }
  demo.addEventListener('change', update);
  update();
}

function powers(demo) {
  const input = demo.querySelector('input');
  const digits = demo.querySelector('output');
  const detail = demo.querySelector('figcaption');
  function update() {
    digits.replaceChildren();
    const k = input.valueAsNumber;
    if (!Number.isInteger(k) || k < 0 || k > 1000) {
      detail.textContent = '请输入 0 到 1000 之间的整数。';
      return;
    }
    const value = (3n ** BigInt(k)).toString();
    let count = 0;
    for (const digit of value) {
      if (digit === '5') {
        const mark = document.createElement('mark');
        mark.textContent = digit;
        digits.append(mark);
        count++;
      } else {
        digits.append(digit);
      }
    }
    const pos = value.length - 1 - value.lastIndexOf('5');
    detail.textContent = '共 ' + value.length + ' 位，' + (count
      ? '有 ' + count + ' 个 5。从右数，第一个 5 在第 ' + pos + ' 位（个位是第 0 位）。'
      : '一个 5 也没有。');
  }
  demo.querySelectorAll('button').forEach(button => button.addEventListener('click', () => {
    input.value = button.textContent;
    update();
  }));
  input.addEventListener('input', update);
  update();
}

function openings(demo) {
  const svg = demo.querySelector('svg');
  const select = demo.querySelector('select');
  const output = demo.querySelector('output');
  // Number points in row order. Store undirected edges with the smaller end first.
  function edge(a, b) { return [Math.min(a, b), Math.max(a, b)].join(','); }
  function rotate(p) { return 7 * (p % 7) + 6 - Math.floor(p / 7); }
  function reflect(p) { return p + 6 - 2 * (p % 7); }
  const visited = new Set();
  const groups = [];
  function collect(a, b) {
    if (visited.has(edge(a, b))) return;
    const group = new Set();
    for (let turn = 0; turn < 4; turn++) {
      group.add(edge(a, b));
      group.add(edge(reflect(a), reflect(b)));
      a = rotate(a);
      b = rotate(b);
    }
    group.forEach(pair => visited.add(pair));
    select.add(new Option([...group][0].replace(',', ' → '), groups.length));
    groups.push([...group]);
  }
  function add(shape, attrs) {
    const element = document.createElementNS(svg.namespaceURI, shape);
    for (const [key, val] of Object.entries(attrs)) element.setAttribute(key, val);
    svg.append(element);
  }
  const x = p => 34 * (p % 7);
  const y = p => 34 * Math.floor(p / 7);
  for (let p = 0; p < 49; p++) {
    if (p % 7 < 6) collect(p, p + 1);
    if (p < 42) collect(p, p + 7);
  }
  function update() {
    const group = groups[select.selectedIndex];
    svg.replaceChildren();
    group.forEach((pair, i) => {
      const [a, b] = pair.split(',').map(Number);
      add('line', {x1:x(a), y1:y(a), x2:x(b), y2:y(b), class:i ? 'equivalent' : 'chosen'});
    });
    for (let p = 0; p < 49; p++) add('circle', {cx:x(p), cy:y(p), r:2.7});
    output.textContent = '第 ' + (select.selectedIndex + 1) + ' / ' + groups.length + ' 类，共 ' + group.length + ' 条等价边。';
  }
  select.addEventListener('change', update);
  update();
}

for (const demo of document.querySelectorAll('.demo')) {
  if (demo.matches('.duel')) duel(demo);
  if (demo.matches('.powers')) powers(demo);
  if (demo.matches('.orbit')) openings(demo);
  demo.hidden = false;
}
