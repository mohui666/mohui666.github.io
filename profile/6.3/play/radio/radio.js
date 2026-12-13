'use strict';

const stations=[
  {id:'train',title:'星夜列车',en:'Midnight Train',fm:'88.6',style:'Lo-fi 节拍',mix:[88,18,0,0,0]},
  {id:'cafe',title:'雨巷咖啡',en:'Rainy Café',fm:'93.2',style:'轻爵士',mix:[88,0,23,0,0]},
  {id:'lighthouse',title:'落日灯塔',en:'Sunset Lighthouse',fm:'101.7',style:'原声与氛围',mix:[90,0,0,22,0]},
  {id:'cabin',title:'雪松小屋',en:'Snowy Cabin',fm:'106.4',style:'静谧钢琴',mix:[93,0,0,0,18]}
];
const tracks=[
  ['靠窗的座位','Window Seat',158.84,'旁边的座位空着。书摊开在膝盖上，十公里过去了，还停在那一页。'],
  ['蓝色隧道','Blue Tunnel',147.51,'车窗忽然成了一面镜子。等眼睛适应了黑暗，海又在窗外亮起来。'],
  ['下一站是海','Next Stop, Sea',144.67,'报站声响过一遍，几个睡着的人同时醒来。潮水已漫到枕木边。'],
  ['檐下三拍','Under the Eaves',131.27,'雨从屋檐落下，一、二、三。门边那把透明雨伞还在等它的主人。'],
  ['半杯拿铁','Half a Latte',123.40,'在杯子变凉之前，给很久没见的朋友写了一张明信片。'],
  ['末班客人','Last Call',154.43,'打烊前的最后一张唱片，放给窗台上那位从来不点单的客人。'],
  ['潮汐来信','Tide Mail',154.87,'把信装进外套口袋，沿着石阶往上走。每转一个弯，海就大一点。'],
  ['金色航线','Golden Passage',146.60,'最后一艘帆船绕过岬角，在海面上留下一条金色的线。'],
  ['灯塔以西','West of the Light',177.04,'灯光扫过海面的时候，你也许会看见我，正举着手里那盏小灯。'],
  ['第一场雪','First Snow',141.91,'早上出门留下的脚印，入夜时已经快被填平了。'],
  ['炉火未眠','Embers Awake',168.10,'火炉里一截松木轻轻裂开。猫翻了个身，又睡着了。'],
  ['雪停以前','Before Daybreak',130.77,'天还没亮，山顶先有了颜色。再坐一会儿，等这一壶水烧开。']
].map(([name,en,seconds,note],id)=>({name,en,seconds,note,id,station:Math.floor(id/3)}));

const $=id=>document.getElementById(id);
const svg=(id,extra='')=>'<svg aria-hidden="true" class="icon '+extra+'"><use href="#i-'+id+'"/></svg>';
const label=(button,text,hint=text)=>{
  button.setAttribute('aria-label',text);button.title=hint;
};
const clamp=(n,min,max)=>Math.min(max,Math.max(min,n));
const pad=n=>String(n).padStart(2,'0');
const fmt=n=>Math.floor(n/60)+':'+pad(Math.floor(n%60));
function read(key, fallback) {
  try {return JSON.parse(localStorage.getItem('nightwave.'+key))??fallback} catch{return fallback}
}
function store(key,value) {
  try{localStorage.setItem('nightwave.'+key,JSON.stringify(value))}catch{}
}
function displayRange(input,value) {
  input.value=value;
  input.style.setProperty('--pos',100*(input.value-input.min)/(input.max-input.min)+'%');
}
let statusTimer;
function notify(msg,duration=1900){
  clearTimeout(statusTimer);
  $('status').textContent=msg;
  $('status').classList.add('show');
  statusTimer=setTimeout(()=>$('status').classList.remove('show'),duration);
}

const embedded=typeof window.nightwaveSongs!=='undefined';
const audio=embedded ? new LocalTrack() : new Audio();
if(!embedded)audio.preload='metadata';
const desk=new Desk(audio,embedded);
const sky=paintNight($('sky'));
const prefs=read('mixes',[]);
const mixes=stations.map((s,i)=> prefs?.[i]?.length===5?prefs[i].map(v=>clamp(Number(v)||0,0,100)):s.mix.slice());
const likes=new Set([].concat(read('likes',[])).filter(id=>Number.isInteger(id)&&tracks[id]));
const modes=['all','one','shuffle'];
const modeNames=['列表循环','单曲循环','随机播放'];
let mode=clamp(Number(read('mode',0))||0,0,2);
let trackId=0,stationId=-1,listeningToLikes=false,likedTab=false;
let volume=clamp(Number(read('volume',68)),0,100),lastVolume=volume||68;
let historyIds=[], playing=false;
let deadline=0,endOfTrack=false,fade=1,sleepClock;
let panelType='';
let isScrubbing=false;
const channelSongs=id=>tracks.filter(t=>t.station===id).map(t=>t.id);
function queueIds(){return listeningToLikes && likes.size ? Array.from(likes) : channelSongs(stationId)}
function updateLevels(){
  desk.set(mixes[stationId],volume,playing,fade);
}
function changeVolume(value){
  volume=clamp(Number(value),0,100);
  if(volume>0) lastVolume=volume;
  displayRange($('volume'),volume);
  $('volume').setAttribute('aria-valuetext',volume+'%');
  label($('mute'),volume?'静音':'取消静音',(volume?'静音':'取消静音')+' (M)');
  $('mute').innerHTML=svg(volume?'speaker':'mute');
  store('volume',volume);
  if($('master')){
    displayRange($('master'),volume);
    $('masterVal').textContent=volume+'%';
  }
  updateLevels();
}
$('mute').onclick=()=>changeVolume(volume?0:lastVolume);
$('volume').oninput=e=>changeVolume(e.target.value);

function showMode(){
  $('mode').innerHTML=svg(modes[mode]);
  $('mode').dataset.mode=modes[mode];
  label($('mode'),'播放模式，'+modeNames[mode],modeNames[mode]+' · 点击切换');
}
$('mode').onclick=()=>{
  mode=(mode+1)%modes.length;
  store('mode',mode);
  showMode();notify(modeNames[mode]);
};
function syncPlayback(value){
  playing=value;
  document.documentElement.classList.toggle('playing',value);
  $('play').innerHTML=svg(value?'pause':'play');
  label($('play'),value?'暂停':'播放',(value?'暂停':'播放')+' (空格)');
  if($('audition')) $('audition').innerHTML=svg(value?'pause':'play')+(value?'暂停':'试听');
  if(panelType==='list') showQueueStatus();
  if('mediaSession' in navigator) navigator.mediaSession.playbackState=value?'playing':'paused';
  updateLevels();
}
function renderTime(time=audio.currentTime||0){
  const d=Number.isFinite(audio.duration)&&audio.duration>0?audio.duration:tracks[trackId].seconds;
  $('seek').max=d;
  displayRange($('seek'),time);
  $('elapsed').textContent=fmt(time);
  $('length').textContent=fmt(Math.round(d));
  $('seek').setAttribute('aria-valuetext',fmt(time)+' / '+fmt(Math.round(d)));
}
async function start(){
  try{
    desk.unlock();
    await audio.play();
  }catch(e){
    if(e.name!=='AbortError'){
      syncPlayback(false);
      notify('未能播放，请再点一次播放键');
    }
  }
}
function togglePlay(){
  if(!audio.paused) audio.pause();
  else start();
}
$('play').onclick=togglePlay;
audio.onplaying=()=>{syncPlayback(true); tickSleep()};
audio.onpause=()=>syncPlayback(false);
audio.onloadedmetadata=()=>renderTime();
audio.ontimeupdate=()=>{
  if(!isScrubbing)renderTime();
  if(deadline||endOfTrack)tickSleep();
};
audio.onerror=()=>{
  syncPlayback(false);
  notify('音轨没有载入，请切换曲目或重新打开网页',4000);
};
$('seek').onpointerdown=()=>{isScrubbing=true};
$('seek').oninput=e=>{
  const pos=Number(e.target.value);
  if(Number.isFinite(audio.duration))audio.currentTime=pos;
  else audio.addEventListener('loadedmetadata',()=>{audio.currentTime=pos},{once:true});
  renderTime(pos);
  if(endOfTrack)tickSleep();
};
for(const e of ['pointerup','change','blur','pointercancel'])$('seek').addEventListener(e,()=>{isScrubbing=false});

function renderLike(){
  const liked=likes.has(trackId);
  $('like').setAttribute('aria-pressed',String(liked));
  label($('like'),liked?'取消收藏':'收藏当前曲目');
}
function like(id){
  if(likes.has(id)){
    likes.delete(id);
    if(!likes.size || (listeningToLikes && id===trackId)) listeningToLikes=false;
  }else {
    likes.add(id);
    if(id===trackId){
      $('like').classList.remove('pulse');
      void $('like').offsetWidth;
      $('like').classList.add('pulse');
    }
  }
  store('likes',Array.from(likes));
  renderLike();
  if(panelType==='list')renderQueue();
  else notify(likes.has(id)?'已加入我的收藏':'已取消收藏');
}
$('like').onclick=()=>like(trackId);

function paintStation(index){
  const s=stations[index];
  const cover=document.querySelector('.station-info');
  if(stationId!==-1 && !matchMedia('(prefers-reduced-motion: reduce)').matches){
    cover.animate([{opacity:.05,transform:'translateY(13px)'},{opacity:1,transform:'translateY(0)'}],{duration:540,easing:'cubic-bezier(.15,.8,.25,1)'});
  }
  stationId=index;
  document.documentElement.dataset.station=index;
  document.querySelectorAll('.scene').forEach((el,i)=>el.classList.toggle('show',i===index));
  $('frequency').textContent='FM '+s.fm;
  $('stationEn').textContent=s.en;
  const h=document.querySelector('h1');
  h.setAttribute('aria-label',s.title);
  h.innerHTML=Array.from(s.title).map(c=>'<span aria-hidden="true">'+c+'</span>').join('');
  Array.from($('dial').children).forEach((b,i)=>b.setAttribute('aria-pressed',String(index===i)));
  sky(index);
}
function loadTrack(id,autoplay=false){
  const t=tracks[id];
  if(t.station!==stationId)paintStation(t.station);
  trackId=id;
  audio.pause();
  if(embedded)audio.select(window.nightwaveSongs[id],t.seconds);
  else if(id===6) audio.src='../../../assets/tide.mp3';
  else audio.src='assets/music/'+pad(id+1)+'.mp3';
  $('trackName').textContent=t.name;
  $('englishName').textContent=t.en;
  $('sleeve').className='cover a'+stationId;
  document.title=t.name+' · '+stations[stationId].title+' | 夜航电台';
  isScrubbing=false;
  renderTime(0);
  renderLike();
  $('seek').max=t.seconds;
  $('length').textContent=fmt(Math.round(t.seconds));
  if('mediaSession'in navigator && window.MediaMetadata){
    navigator.mediaSession.metadata=new MediaMetadata({title:t.name,artist:'夜航电台',album:stations[stationId].title});
  }
  if(panelType==='list')renderQueue();
  if(panelType==='record')showRecord();
  if(panelType==='mix')showMix();
  fade=1;
  if(autoplay)start();
  else syncPlayback(false);
}
function tune(index){
  index=(index+stations.length)%stations.length;
  if(index===stationId)return;
  historyIds=[];
  listeningToLikes=false;
  loadTrack(index*3,!audio.paused);
}
function skip(direction,byEnd=false){
  if(byEnd && mode===1){audio.currentTime=0;start();return}
  const ids=queueIds();
  const k=ids.indexOf(trackId);
  let next=ids[(k+direction+ids.length)%ids.length];
  if(mode===2 && ids.length>1){
    if(direction<0 && historyIds.length)next=historyIds.pop();
    else {
      const rest=ids.filter(i=>i!==trackId);
      next=rest[Math.floor(Math.random()*rest.length)];
      historyIds.push(trackId);
      if(historyIds.length>100)historyIds.shift();
    }
  }
  loadTrack(next,true);
}
$('next').onclick=()=>skip(1);
$('prev').onclick=()=>skip(-1);
audio.onended=()=>{
  if(endOfTrack || (deadline&&deadline<=Date.now()))finishSleep();
  else skip(1,true);
};
$('stationBack').onclick=()=>tune(stationId-1);
$('stationNext').onclick=()=>tune(stationId+1);
stations.forEach((s,i)=>{
  const b=document.createElement('button');
  label(b,'切换到'+s.title,'FM '+s.fm+' · '+s.title);
  b.onclick=()=>tune(i);$('dial').append(b);
});

const panel=$('panel'),inside=$('inside');
function openPanel(type,title){
  panelType=type;
  panel.dataset.type=type;
  $('panelTitle').textContent=title;
  inside.replaceChildren();
  if(!panel.open)panel.showModal();
  panel.scrollTop=0;
}
function closePanel(){
  panelType='';
  panel.close();
}
$('close').onclick=closePanel;
panel.addEventListener('close',()=>{if(!panel.open){panelType='';inside.replaceChildren()}});
let outside=false;
panel.onpointerdown=e=>{outside=e.target===panel};
panel.onclick=e=>{if(e.target===panel && outside){
  const b=panel.getBoundingClientRect();
  if(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom)closePanel();
}};

$('stations').onclick=()=>{
  openPanel('stations','频道列表');
  inside.innerHTML='<div class="stations">'+stations.map((s,i)=>
    '<button class="postcard" data-id="'+s.id+'" aria-pressed="'+(i===stationId)+'" data-index="'+i+'">'+
    '<span class="tag">FM '+s.fm+'</span><strong>'+s.title+'</strong><span>'+s.style+'</span>'+
    (i===stationId?'<i>'+svg('check')+'</i>':'')+'</button>').join('')+'</div>';
  for(const btn of inside.querySelectorAll('button'))btn.onclick=()=>{closePanel();tune(+btn.dataset.index)};
};
function showRecord(){
  const t=tracks[trackId],s=stations[stationId];
  $('panelTitle').textContent=s.title+' · 唱片内页';
  inside.innerHTML='<div class="record"><div class="cover a'+stationId+'"></div><span class="tag">FM '+s.fm+' &nbsp; · &nbsp; '+pad(t.id%3+1)+' / 03</span>'+
  '<h3>'+t.name+'</h3><p lang="en">'+t.en+'</p><p class="notes">'+t.note+'</p></div>';
}
$('sleeve').onclick=()=>{openPanel('record','唱片内页');showRecord()};
function showQueueStatus(){
  inside.querySelectorAll('.song-row').forEach(row=>{
    const current=Number(row.dataset.index)===trackId;
    const btn=row.querySelector('.choose');
    btn.setAttribute('aria-current',String(current));
    const active=playing&&current;
    btn.querySelector('.cover').innerHTML=current?svg(active?'pause':'play'):'';
    label(btn,(active?'暂停':'播放')+'《'+tracks[+row.dataset.index].name+'》');
  });
}
function renderQueue(){
  const ids=likedTab?Array.from(likes):channelSongs(stationId);
  const scroll=inside.querySelector('.rows')?.scrollTop||0;
  const position=document.activeElement?.dataset.action;
  inside.innerHTML='<div class="tabs"><button data-action="channel" aria-pressed="'+!likedTab+'">'+stations[stationId].title+' · '+3+'</button>'+
    '<button data-action="likes" aria-pressed="'+likedTab+'">我的收藏 · '+likes.size+'</button></div>'+
    '<div class="rows">'+ids.map(id=>{
      const t=tracks[id],liked=likes.has(id);
      return '<div class="song-row line" data-index="'+id+'"><button class="choose" data-action="track'+id+'">'+
      '<span class="cover a'+t.station+'"></span><span class="song-text"><strong>'+t.name+'</strong><span>'+t.en+'</span></span>'+
      '<time>'+fmt(Math.round(t.seconds))+'</time></button><button class="like" data-action="like'+id+'" aria-label="'+(liked?'取消收藏':'收藏')+t.name+'" aria-pressed="'+liked+'">'+svg('heart')+'</button></div>';
    }).join('')+(!ids.length?'<div class="empty">'+svg('heart')+'<p>点一下歌名旁的爱心，就能在这里重听。</p></div>':'')+'</div>';
  inside.querySelectorAll('.tabs button').forEach((b,i)=>b.onclick=()=>{likedTab=!!i;renderQueue()});
  inside.querySelectorAll('.song-row').forEach(row=>{
    const id=Number(row.dataset.index);
    row.querySelector('.like').onclick=()=>like(id);
    row.querySelector('.choose').onclick=()=>{
      const sameList=listeningToLikes===likedTab;
      listeningToLikes=likedTab;
      historyIds=[];
      closePanel();
      if(id!==trackId)loadTrack(id,true);
      else if(!playing||sameList)togglePlay();
    };
  });
  showQueueStatus();
  inside.querySelector('.rows').scrollTop=scroll;
  if(position) (inside.querySelector('[data-action="'+position+'"]')||inside.querySelector('.tabs [aria-pressed=true]')).focus({preventScroll:true});
}
$('queue').onclick=()=>{likedTab=listeningToLikes;openPanel('list','播放列表');renderQueue()};

function showMix(){
  const names=['音乐','列车','雨声','海浪','炉火'];
  const images=['note','train','rain','sea','fire'];
  const row=(name,image,id,value)=>'<div class="slider line"><label for="'+id+'">'+svg(image)+name+'</label>'+
    '<input id="'+id+'" min="0" max="100" type="range" value="'+value+'"><output id="'+id+'Val" for="'+id+'">'+value+'%</output></div>';
  inside.innerHTML='<div class="mix-body">'+row('总音量','speaker','master',volume)+'<div class="split"></div>'+
    names.map((n,i)=>row(n,images[i],'level'+i,mixes[stationId][i])).join('')+'</div>'+
    '<div class="line actions"><button id="resetMix">恢复本台默认</button>'+
    '<button class="primary" id="audition">'+svg(playing?'pause':'play')+(playing?'暂停':'试听')+'</button></div>';
  displayRange($('master'),volume);
  $('master').oninput=e=>changeVolume(e.target.value);
  names.forEach((n,i)=>{
    const id='level'+i, input=$(id);
    displayRange(input,mixes[stationId][i]);
    input.oninput=()=>{
      mixes[stationId][i]=+input.value;
      $(id+'Val').textContent=input.value+'%';
      displayRange(input,input.value);
      updateLevels();store('mixes',mixes);
    };
  });
  $('resetMix').onclick=()=>{
    mixes[stationId]=stations[stationId].mix.slice();
    updateLevels();store('mixes',mixes);
    showMix();$('resetMix').focus();
  };
  $('audition').onclick=togglePlay;
}
$('mixer').onclick=()=>{openPanel('mix','环境音');showMix()};

function showSleep(){
  const on=endOfTrack||deadline;
  inside.innerHTML='<div id="timerStatus"></div><div class="times">'+
    [15,30,45,60].map(t=>'<button class="option" data-minutes="'+t+'">'+t+' 分钟</button>').join('')+
    '<button class="option" id="end" aria-pressed="'+endOfTrack+'">本曲结束</button>'+
    '<button class="option" id="custom" aria-expanded="false">自定义</button></div>'+
    '<form id="duration" hidden><label for="minutes">分钟</label><input required type="number" id="minutes" inputmode="numeric" min="1" max="720" value="20"><button class="primary">开始计时</button></form>'+
    (on?'<button class="cancel-timer" id="cancelSleep">取消定时</button>':'');
  inside.querySelectorAll('[data-minutes]').forEach(b=>b.onclick=()=>setSleep(Number(b.dataset.minutes)));
  $('end').onclick=()=>setSleep(-1);
  $('custom').onclick=()=>{
    const visible=$('duration').hidden;
    $('duration').hidden=!visible;
    $('custom').setAttribute('aria-expanded',visible);
    if(visible){$('minutes').focus();$('minutes').select()}
  };
  $('duration').onsubmit=e=>{e.preventDefault();setSleep(Number($('minutes').value))};
  if(on)$('cancelSleep').onclick=()=>setSleep(0);
  tickSleep();
}
function setSleep(mins){
  clearInterval(sleepClock);
  closePanel();
  endOfTrack=mins===-1;
  deadline=mins>0?Date.now()+mins*60000:0;
  if(deadline||endOfTrack)sleepClock=setInterval(tickSleep,500);
  tickSleep();
  notify(endOfTrack?'将在本曲结束后停止播放':mins?mins+' 分钟后停止播放':'已取消定时');
}
function finishSleep(){
  deadline=0;endOfTrack=false;
  clearInterval(sleepClock);
  audio.pause();
  if(audio.ended)audio.currentTime=0;
  fade=1;syncPlayback(false);tickSleep();
  if(panelType==='sleep')showSleep();
  notify('已停止播放，晚安。');
}
function tickSleep(){
  const seconds=deadline?(deadline-Date.now())/1000:0;
  if(deadline&&seconds<=0){finishSleep();return}
  const left=endOfTrack?(audio.duration||tracks[trackId].seconds)-audio.currentTime:seconds;
  const gain=(endOfTrack||deadline)?clamp(left/8,0,1):1;
  if(gain!==fade){fade=gain;updateLevels()}
  const msg=deadline?fmt(Math.ceil(seconds)):endOfTrack?'本曲结束':'睡眠定时';
  const on=!!(deadline||endOfTrack);
  $('sleep').classList.toggle('active',on);
  $('sleep').querySelector('span').textContent=msg;
  const desc=deadline?'还剩 '+msg+' 停止播放':endOfTrack?'本曲结束后停止播放':'睡眠定时';
  label($('sleep'),desc);
  if($('timerStatus'))$('timerStatus').textContent=on?desc:'定时结束前，声音会慢慢变轻。';
}
$('sleep').onclick=()=>{openPanel('sleep','睡眠定时');showSleep()};

let enteredFullscreen=false;
function leaveView(){
  document.body.classList.remove('immersive');
  if(enteredFullscreen&&document.fullscreenElement)document.exitFullscreen().catch(()=>{});
  enteredFullscreen=false;
  $('focus').focus({preventScroll:true});
}
function enjoy(){
  if(document.body.classList.contains('immersive')){leaveView();return}
  document.body.classList.add('immersive');
  $('leave').focus({preventScroll:true});
  if(document.fullscreenEnabled&&!document.fullscreenElement){
    document.documentElement.requestFullscreen().then(()=>{enteredFullscreen=true}).catch(()=>{});
  }
  notify('轻点画面或按 Esc 返回',2300);
}
$('leave').onclick=leaveView;
$('focus').onclick=enjoy;
document.addEventListener('fullscreenchange',()=>{
  if(!document.fullscreenElement&&document.body.classList.contains('immersive'))leaveView();
});
document.addEventListener('keydown',e=>{
  if(e.defaultPrevented||e.ctrlKey||e.metaKey||e.altKey||panel.open)return;
  if(e.key==='Escape'&&document.body.classList.contains('immersive')){leaveView();return}
  if(e.target.tagName==='INPUT')return;
  if(e.code==='Space'&&e.target.tagName==='BUTTON'&&e.target.matches(':focus-visible')&&e.target!==$('leave'))return;
  if(e.code==='Space'&&!e.repeat)togglePlay();
  else if(e.key==='ArrowLeft')e.shiftKey?tune(stationId-1):skip(-1);
  else if(e.key==='ArrowRight')e.shiftKey?tune(stationId+1):skip(1);
  else if(e.key==='ArrowUp')changeVolume(volume+5);
  else if(e.key==='ArrowDown')changeVolume(volume-5);
  else if(e.key.toLowerCase()==='m')$('mute').click();
  else if(e.key.toLowerCase()==='f')enjoy();
  else return;
  e.preventDefault();
});
let drag;
$('stage').addEventListener('touchstart',e=>{
  drag=e.touches.length===1&&!e.target.closest('button,.player,header')?e.touches[0]:null;
},{passive:true});
$('stage').addEventListener('touchend',e=>{
  if(!drag||!e.changedTouches.length)return;
  const d=e.changedTouches[0];
  const dx=d.clientX-drag.clientX,dy=d.clientY-drag.clientY;
  if(Math.abs(dx)>56&&Math.abs(dx)>2*Math.abs(dy))tune(stationId+(dx<0?1:-1));
  drag=null;
},{passive:true});
if('mediaSession' in navigator) {
  const actions={play:start,pause:()=>audio.pause(),nexttrack:()=>skip(1),previoustrack:()=>skip(-1),seekto:({seekTime})=>{if(Number.isFinite(audio.duration))audio.currentTime=clamp(seekTime,0,audio.duration)}};
  for(const [cmd,fn] of Object.entries(actions)){try{navigator.mediaSession.setActionHandler(cmd,fn)}catch{}}
}
document.addEventListener('visibilitychange',()=>{if(!document.hidden)tickSleep()});
loadTrack(0);
changeVolume(volume);
showMode();
