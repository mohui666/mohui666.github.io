'use strict';
const $ = (selector, parent = document) => parent.querySelector(selector);
const $$ = selector => [...document.querySelectorAll(selector)];
const icon = id => `<svg class="icon" aria-hidden="true"><use href="#${id}"/></svg>`;
const player = $('#player');
const motion = matchMedia('(prefers-reduced-motion: reduce)');
const status = $('#status');
const nav = $('nav');
const paper = $('.paper');
const siteName = '默绘 · Mohui';
const profile = 'https://github.com/mohui666';
const external = (url, label) => `<a class="text-link" href="${url}" target="_blank" rel="noopener noreferrer">${label}${icon('out')}</a>`;

const notes = [
  {id:'flow', name:'三条路经过同一个点', kind:'2026.10.17',
    content:`<p>学 Flow Matching 时我有个疑问。三条路径同时经过一个点，方向各不相同。只告诉网络位置和时刻，它该往哪边走？</p>
    <h2>把问题缩到一维</h2><p>假设走到这里的三种速度分别是 2、6 和 −2，概率相同。网络只能报一个数，记作 a。把三份平方误差加起来取平均，配方后得到</p>
    <div class="equation">L(a) = (a − 2)² + 32 / 3</div><p>填 2 时误差最小。这个数刚好是三种速度的平均值。</p>
    <p>训练时，最小化平方误差的目标就是这个条件平均速度。即使采样的路径都是直线，沿着平均速度走出来的轨迹也可能是弯的。</p>`},
  {id:'noise', name:'给一个数字加两次噪声',kind:'2026.10.15',
    content:`<p>DDPM 的公式里有两个特别容易看混的量。一个是单步保留率 α，另一个是从第一步乘到当前步的累计保留率 ᾱ。</p>
    <h2>从 2 出发</h2><p>设连续两步的 α 都是 0.9。乘起来得到 0.81，这才是第二步的累计保留率。要直接从原始数据算到第二步，还要记得给这两个系数开平方。</p>
    <div class="equation">x₂ = √0.81 × 2 + √0.19 × ε</div>
    <p>如果合成噪声 ε 刚好取到 0.5，算出来是 2.017945，比出发时的 2 还大了一点。</p><p>这道算例提醒我，加噪时衰减的是原信号的系数。单看某一次采样，数字完全有可能变大。</p>`},
  {id:'vae',name:'VAE 里两个容易混的 KL',kind:'2026.09.29',
    content:`<p>「下界取等时，KL 就等于零。」读到这里，得在旁边补一句，指的是哪两个分布之间的 KL？</p>
    <h2>一个能算出后验的例子</h2><p>设潜变量 z 来自标准正态分布，观测值在 z 上叠加一份独立的标准正态噪声。现在看到 x = 2，把后验指数里的二次项配方。</p>
    <div class="equation">z² + (2 − z)² = 2(z − 1)² + 2</div>
    <p>后验是均值 1、方差 1/2 的正态分布。让编码器刚好输出这个分布，它和真实后验之间的 KL 就是零，证据下界也就取到了等号。</p><p>但编码器输出与先验之间的 KL 仍然约为 0.597。训练目标里常见的是这一项。两个式子都写着 KL，右边放的分布不同。</p>`}
];

// Both the project list and the notebook use shareable fragment links.
const projects = [
  { name:'6.3 眩晕瘫坐', kind:'周六特辑', url:'6.3/' },
  { id:'mortal', name:'活侠传工具箱', kind:'游戏 Mod',
    content:`<p>打完一轮《活侠传》，我最想知道的是，唐门还有多少话没听过？</p>
      <p>把存档拖进分析器，就能看到漏掉的对话和还没拿到的结局。想自己写一段剧情，可以用编辑器把对话、选项和分支连起来，打成一个 .lommod 文件发给朋友。</p>
      ${external('https://mohui666.github.io/lom_save_analyzer/', '打开存档分析器')}
      ${external(profile+'/lom_modkit', '剧情编辑器和加载器')}` },
  { id:'island', name:'默绘岛', kind:'三维漫游',
    content:`<p>我把作品集做成了一座小岛。这里的项目散落在六个地方，得自己开车去找。</p>
      <p>山路可以骑摩托，到了码头就换快艇。手机上用摇杆也能逛。</p>
      ${external('../island/', '去岛上兜一圈')}` },
  { id:'mylife', name:'MyLife', kind:'本地笔记',
    content:`<p>翻旧笔记时，我常想从某个决定往前找，看看当时为什么会选这条路。</p>
      <p>MyLife 把经历和想法存在 Markdown 文件里，再用一张能转动的球形图谱把它们串起来。仓库里的 demo.html 用了一套虚构的日记，下载后双击就能看。</p>
      ${external(profile+'/mylife-core','查看 MyLife 和示例')}` },
  { id:'zotero', name:'Zotero 侧栏', kind:'阅读工具',
    content:`<p>读论文时碰到一句绕口的话，选中它，就能在 PDF 旁边直接问 ChatGPT。上下文不够时，也可以把整篇论文带进对话。</p>
      <p>插件用的是 ChatGPT 网页，装好后登录自己的账号就行。</p>
      ${external(profile+'/zotero-chatgpt-sidebar','查看安装方法')}` },
  { id:'mine', name:'井下综采工作面', kind:'图形学',
    content:`<p>在矿大学图形学，课程设计的场景也选在了矿井里。</p>
      <p>我用 C++ 和 OpenGL 搭了一个井下综采工作面。沿着煤壁排了 30 台液压支架。采煤机往前走，后面的支架也得一架一架跟上。</p>
      ${external(profile+'/2026-Computer-Graphics-Course-Project','打开课程项目')}` }
];
notes.push(
  {name:'数学证明集',kind:'Lean 4',url:profile+'/math'},
  {name:'CS231n 自学习题',kind:'2026 春',url:profile+'/cs231n-2026-assignments'}
);
const pageNames = {start:'首页', works:'作品', notes:'笔记', about:'关于'};
const about = `<p>我是默绘，在中国矿业大学（北京）读书，最近在学深度学习。</p>
  <p>我喜欢《活侠传》，给它写过<a href="#mortal">存档分析器和剧情编辑器</a>。也喜欢 A-SOUL。关注嘉然，顿顿解馋。</p>
  <p>这片湖上有两艘船。右上角那张唱片放的是《潮汐来信》，来自我做的<a href="6.3/#radio">夜航电台</a>。</p>
  ${external(profile,'GitHub · @mohui666')}
  ${external('../','原来的 Persona 主页')}`;

function listing(items) {
  const rows = items.map(item => {
    const blank = item.url?.startsWith('https://') ? ' target="_blank" rel="noopener noreferrer"' : '';
    return `<li><a href="${item.url || '#'+item.id}"${blank}><span>${item.name}</span>
      <small>${item.kind}</small>${icon(item.url?'out':'arrow')}</a></li>`;
  });
  return '<ul class="list">'+rows.join('')+'</ul>';
}

function renderPage(event) {
  const id = location.hash.slice(1);
  const project = projects.find(item => item.id === id);
  const note = notes.find(item => item.id === id);
  const detail = project || note;
  const page = project ? 'works' : note ? 'notes' : Object.hasOwn(pageNames,id) ? id : 'start';
  const title = detail?.name || pageNames[page];
  const isHome = page === 'start';
  const slot = Object.keys(pageNames).indexOf(page);
  document.title = isHome ? siteName : title+' · 默绘';
  nav.style.setProperty('--slot',slot);
  $$('nav a').forEach((link,i)=>{
    if(i===slot) link.setAttribute('aria-current','page');
    else link.removeAttribute('aria-current');
  });
  $('#start').hidden = !isHome;
  $('#pages').hidden = isHome;
  paper.replaceChildren();
  if (!isHome) {
    const close = `<a href="#start" class="close" aria-label="回到首页">${icon('close')}</a>`;
    if (detail) {
      paper.innerHTML = `<div class="page-head">
        <a class="back" href="#${page}">${icon('arrow')}${pageNames[page]}</a>${close}</div>
        <article><h1>${title}</h1><div class="subline">${detail.kind}</div>${detail.content}</article>`;
    } else {
      const works = page === 'works';
      const more = works ? ['../projects/','全部项目'] : ['../blog/','博客与开发日志'];
      const body = page === 'about' ? about : listing(works ? projects : notes)
        + `<a class="catalog" href="${more[0]}">${more[1]}${icon('out')}</a>`;
      paper.innerHTML = `<article><div class="heading"><h1>${title}</h1>${close}</div>${body}</article>`;
    }
    paper.scrollTop=0;
  }
  if (event && !document.activeElement.closest('header,nav')) {
    (isHome ? $('nav a') : paper).focus({preventScroll:true});
  }
  window.scrollTo(0,0);
}
window.addEventListener('hashchange',renderPage);
window.addEventListener('keydown',event=>{
  if(event.key==='Escape' && !$('#pages').hidden) location.hash=$('.back')?.hash || '#start';
});
renderPage();

const music = $('#music');
function updateAudio(){
  const live = !player.paused;
  music.setAttribute('aria-pressed',live);
  music.title=(live?'暂停':'播放')+'《潮汐来信》';
  music.setAttribute('aria-label',music.title);
  $('use',music).setAttribute('href',live?'#pause':'#play');
}
player.volume=.58;
player.addEventListener('play',updateAudio);
player.addEventListener('pause',updateAudio);
music.addEventListener('click', async ()=>{
  status.textContent='';
  if (!player.paused) return player.pause();
  try { await player.play(); }
  catch (error) {
    if (error.name==='AbortError') return;
    status.textContent='曲目暂时无法播放';
    setTimeout(()=>{status.textContent='';},3000);
    updateAudio();
  }
});
window.addEventListener('pagehide',()=>player.pause());
updateAudio();

// A signed distance to each rounded rectangle gives the inward-facing normal.
// Sample further inside the glass near its rim, where the surface curves away.
const svgNS = 'http://www.w3.org/2000/svg';
function lensFilter(element, id) {
  const width = element.offsetWidth, height = element.offsetHeight;
  if (!width || !height) return;
  const r = Math.min(width, height)/2;
  const canvas=document.createElement('canvas');
  canvas.width=width;
  canvas.height=height;
  const ctx=canvas.getContext('2d');
  const map=ctx.createImageData(width,height);
  const edge=Math.min(11,r*.32);
  for(let y=0;y<height;y++) for(let x=0;x<width;x++) {
    const px=x+.5,py=y+.5;
    const dx=Math.max(r,Math.min(px,width-r))-px;
    const dy=Math.max(r,Math.min(py,height-r))-py;
    const magnitude=Math.hypot(dx,dy);
    const t=Math.min(1,Math.max(0,(r-magnitude)/edge));
    const amount=126*(1-t)**2*(.8+.2*Math.sin(t*Math.PI))/(magnitude||1);
    const offset=(y*width+x)*4;
    map.data[offset]=128+dx*amount;
    map.data[offset+1]=128+dy*amount;
    map.data[offset+3]=255;
  }
  ctx.putImageData(map,0,0);
  const filter=document.createElementNS(svgNS,'filter');
  filter.id=id;
  filter.setAttribute('color-interpolation-filters','sRGB');
  filter.setAttribute('filterUnits','userSpaceOnUse');
  Object.entries({x:0,y:0,width,height}).forEach(([key,value])=>filter.setAttribute(key,value));
  const image=document.createElementNS(svgNS,'feImage');
  image.setAttribute('href',canvas.toDataURL());
  image.setAttribute('result','bend');
  image.setAttribute('width',width);
  image.setAttribute('height',height);
  const refraction=document.createElementNS(svgNS,'feDisplacementMap');
  Object.entries({in:'SourceGraphic',in2:'bend',xChannelSelector:'R',yChannelSelector:'G',scale:edge*3.1}).forEach(([key,value])=>refraction.setAttribute(key,value));
  filter.append(image,refraction);
  $(`#${id}`)?.remove();
  $('#optics').append(filter);
  element.style.setProperty('--bend',`url(#${id})`);
}
// WebKit falls back to native blur and layered highlights.
if ('SVGFEImageElement' in window && /Chrome|Chromium/.test(navigator.userAgent)) {
  const controls = [nav,$('#music'),$('#theme')];
  const observer=new ResizeObserver(entries=>{
    for (const {target} of entries) lensFilter(target,'refraction-'+controls.indexOf(target));
  });
  controls.forEach(control=>observer.observe(control));
}
function sparkles(parent, count, lake) {
  for (let i=0;i<count;i++) {
    const point=document.createElement('i');
    const offset=Math.random();
    const width=lake?2+Math.random()*5:Math.random()*1.8+.3;
    const x=lake?33+(Math.random()-.5)*(7+offset*42):Math.random()*100;
    const y=lake?62+offset*38:Math.random()*43;
    point.style.cssText=`--x:${x}%;--y:${y}%;--w:${width}px;--h:${lake?1+offset:width}px;--delay:${Math.random()*-7}s;--speed:${lake?2+Math.random()*3:3+Math.random()*7}s`;
    parent.append(point);
  }
}
sparkles($('#glitter'),38,true);
sparkles($('#stars'),68,false);

// Mirror the drawing into 2-pixel wave bands. Their phases move independently
// so the reflection breaks up increasingly as it approaches the viewer.
const sail=$('#sail'),mirror=$('#reflection');
const reflection=mirror.getContext('2d');
let raf=0, lastFrame=0;
function reflect(now) {
  if (now === 0 || now-lastFrame>65){
    lastFrame=now;
    const {width:w,height:h}=mirror;
    reflection.setTransform(1,0,0,-1,0,h);
    reflection.clearRect(0,0,w,h);
    const l=sail.naturalHeight;
    const t=now*.001;
    for(let y=0;y<h;y+=2) {
      const u=y/h;
      const ripple=Math.sin(1.13*y-t*1.79)+.6*Math.cos(.67*y+1.5*t)+Math.sin(.40*y-t);
      const swell=Math.cos(.16*y+t*1.45)+.6*Math.sin(.076*y-t);
      const shift=(3+u*24)*(ripple+.69*swell);
      const z=1-u*.975-.021-(ripple+swell)*(.008+.035*u);
      reflection.globalAlpha=.42+.5*Math.abs(Math.cos(y*.82-swell));
      reflection.drawImage(sail,0,z*l,sail.naturalWidth,4,w*.158+shift,h-y-2,w*.684,2.12);
    }
  }
  if(!motion.matches && !document.hidden)raf=requestAnimationFrame(reflect);
}
function startReflection(){
  cancelAnimationFrame(raf);
  if(sail.naturalWidth && !document.hidden)reflect(0);
}
sail.addEventListener('load',startReflection);
startReflection();
motion.addEventListener('change',startReflection);
document.addEventListener('visibilitychange',startReflection);
