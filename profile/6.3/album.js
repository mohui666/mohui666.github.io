'use strict';
const works = [
  { id:'sunset', title:'落日速递', group:'web', label:'像素跑酷',
    caption:'点画面或按空格起跳，空中还能再跳一次。跑过 600 米，三封信就都送到了。' },
  { id:'tide', title:'潮汐邮局', group:'web', label:'绘画回放',
    caption:'这张明信片一共画了 145,120 笔。点「重播绘画」，看邮局的灯一点点亮起。' },
  { id:'ride', title:'鹈鹕环游记', group:'web', label:'三维骑行',
    caption:'拖动换角度，按两次跳跃翻个跟头。点一下鹈鹕，它会按车铃。' },
  { id:'lighthouse', title:'风过灯塔', group:'art', label:'小画',
    caption:'三张小画之一。海边的风把草帽上的红丝带吹到了身后。' },
  { id:'harbor', title:'鲸落港', group:'web', label:'城市漫游',
    caption:'在声呐街抬头等鲸游过。点「自动巡游」逛一圈，也可以自己走去猫屋拉面。' },
  { id:'moon', title:'探月', group:'art', label:'小画',
    caption:'三张小画之二。猫爪刚碰到水面，金鱼就游了过来。', position:'50% 54%' },
  { id:'radio', title:'夜航电台', group:'web', label:'四个频道',
    caption:'十二首曲子，四个频道。主页的《潮汐来信》在第三台「落日灯塔」。' },
  { id:'astra', title:'一滴水的宇宙', group:'film', label:'01:04',
    caption:'从一颗水滴到一圈引力透镜。画面用 Metal 逐帧渲染，雨滴声和画面共用一条时间轴。' },
  { id:'diana', title:'两张嘉然', group:'art', label:'临摹',
    caption:'一张是表情包，一张是毛绒头像。', other:'fluffy', swap:'看毛绒头像', back:'看表情包' },
  { id:'lunaria', title:'星夜漫游', group:'web', label:'交互星图',
    caption:'点亮星星，听它们连成一段旋律。也可以画一个自己的星座。' },
  { id:'share', title:'分你一半', group:'art', label:'小画',
    caption:'三张小画之三。下雨了，老鼠把叶子伞往狐狸那边挪了挪。' },
  { id:'whale', title:'向光而游', group:'film', label:'00:12',
    caption:'给 DeepSeek 做的十二秒小短片。鲸、鱼群、海草和水面的光都由程序绘制。' },
  { id:'starry', title:'星月夜', group:'art', label:'临摹',
    caption:'临摹梵高的《星月夜》。这里选的是纯笔刷版，放大可以看见每一笔的走向。', position:'50% 40%' },
  { id:'keep', title:'白垒回廊', group:'film', label:'01:19',
    caption:'把一张手绘地图搭成 Godot 白模。这是跑图实录，可以看见庭院、长阶和绕回起点的升降梯。' },
  { id:'luma', title:'Luma', group:'app', label:'Mac 菜单栏',
    caption:'用量和剩余额度分开看。界面使用示例数据。', other:'calendar', swap:'看日历', back:'看总览' }
];
const get = id => document.getElementById(id);
const dialog = document.querySelector('dialog');
const stage = get('stage');
const flip = get('flip');
const albumTitle = document.title;
const gallery = get('prints');
const filters = [...document.querySelectorAll('[data-filter]')];
let visible = works;
let current;
let showingOther = false;

function showGallery(group) {
  visible = group==='all' ? works : works.filter(item => item.group===group);
  filters.forEach(button => button.setAttribute('aria-pressed',button.dataset.filter===group));
  get('count').textContent=visible.length+' 组';
  get('previous').disabled=get('following').disabled=visible.length<2;
  gallery.innerHTML=visible.map((item,index)=>`<li>
    <a href="#${item.id}" class="print">
      <span class="photo">
        <img width="816" height="510" src="thumbs/${item.id}.webp" alt="" style="object-position:${item.position||'center'}" loading="${index<3?'eager':'lazy'}">
        ${item.group==='film'?'<svg class="icon" aria-hidden="true"><use href="#play"/></svg>':''}
      </span>
      <span class="label"><strong>${item.title}</strong><small>${item.label}</small></span>
    </a>
  </li>`).join('');
}

function mountWork() {
  const item = current;
  const id = showingOther ? item.other : item.id;
  const name = item.title + (showingOther ? ' · '+item.swap.slice(1) : '');
  let media;
  let url;
  if (item.group==='web') {
    url = id==='radio' ? 'play/radio/' : 'play/'+id+'.html';
    media = document.createElement('iframe');
    media.title = item.title;
    media.allowFullscreen = true;
    media.className = 'loading';
    media.addEventListener('load',()=>media.classList.remove('loading'),{once:true});
  } else if (item.group==='film') {
    url = 'media/'+id+'.mp4';
    media = document.createElement('video');
    media.controls = true;
    media.playsInline = true;
    media.preload = 'metadata';
    media.poster = 'thumbs/'+id+'.webp';
    media.setAttribute('aria-label',item.title);
  } else {
    url = 'media/'+id+'.webp';
    media = document.createElement('img');
    media.alt = name;
    if (item.group==='app') media.className='panel';
  }
  get('open').href=url;
  get('work-title').textContent = item.title;
  get('caption').textContent=item.caption;
  flip.hidden = !item.other;
  flip.textContent = (showingOther ? item.back : item.swap) || '';
  media.src=url;
  stage.replaceChildren(media);
  document.title = item.title+' · '+albumTitle;
}

// Keep one history entry per visit to the viewer, even after paging through it.
function route() {
  const id=location.hash.slice(1);
  current = works.find(item=>item.id===id);
  if (!current) {
    const previousId = dialog.dataset.item;
    if (dialog.open) dialog.close();
    stage.replaceChildren();
    document.title=albumTitle;
    if (previousId) {
      gallery.querySelector('a[href="#'+previousId+'"]')?.focus({preventScroll:true});
      delete dialog.dataset.item;
    }
    return;
  }
  if (!visible.includes(current)) showGallery('all');
  if (!dialog.open) dialog.showModal();
  dialog.dataset.item=current.id;
  showingOther=false;
  mountWork();
}
function changeItem(delta) {
  if(!current || visible.length<2) return;
  const index = (visible.indexOf(current)+delta+visible.length)%visible.length;
  history.replaceState(history.state,'','#'+visible[index].id);
  route();
}
function dismiss() {
  if(history.state?.fromGallery) history.back();
  else {
    history.replaceState(null,'',location.pathname+location.search);
    route();
  }
}

filters.forEach(button=>button.addEventListener('click',()=>showGallery(button.dataset.filter)));
gallery.addEventListener('click',event=>{
  const link=event.target.closest('a');
  if (!link || event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return;
  event.preventDefault();
  history.pushState({fromGallery:true},'',link.hash);
  route();
});
get('previous').onclick=()=>changeItem(-1);
get('following').onclick=()=>changeItem(1);
get('dismiss').onclick=dismiss;
flip.onclick=()=>{showingOther=!showingOther;mountWork()};
dialog.addEventListener('cancel',event=>{event.preventDefault();dismiss()});
dialog.addEventListener('click',event=>{if(event.target===dialog)dismiss()});
dialog.addEventListener('keydown',event=>{
  if (event.target.tagName==='VIDEO' || event.altKey || event.ctrlKey || event.metaKey) return;
  if(event.key==='ArrowLeft') changeItem(-1);
  if(event.key==='ArrowRight') changeItem(1);
});
window.addEventListener('hashchange',route);
showGallery('all');
route();
