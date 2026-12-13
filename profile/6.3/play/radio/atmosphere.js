'use strict';

// Four continuous stereo beds. Synthesis happens on demand, off the audio thread.
// Each uses independent left and right textures and a crossfade at its loop point.
function soundBed(ctx, type) {
  const sr = 24000, size = sr * (type === 2 ? 26 : 17);
  const buf = ctx.createBuffer(2, size, sr);
  const pi2 = 2 * Math.PI;
  let seed = 7001 + type;
  const random = () => ((seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296);
  const overlap = sr * .5;
  for (let ch = 0; ch < 2; ch++) {
    const out = buf.getChannelData(ch);
    const a = new Float32Array(size + overlap);
    let low = 0, mid = 0, broad = 0, body = 0;
    for (let i = 0; i < a.length; i++) {
      const x = random() * 2 - 1, time = i / sr, phase = pi2 * i / size;
      low += .035 * (x - low);
      mid += .15 * (x - mid);
      broad += .55 * (x - broad);
      body += .014 * (low - body);
      if (type === 0) {
        const roll = .8 + .12 * Math.cos(phase*6) + .08 * Math.cos(phase*11);
        a[i] = (body * 1.4 + .22 * low + .12 * mid + .056 * broad + .034 * Math.sin(pi2 * 64 * time + Math.sin(phase*5))) * roll;
      } else if (type === 1) {
        a[i] = (.39*low + .26*mid + .117*broad + .06*x) * (.95+.045*Math.sin(phase*3+ch*.3));
      } else if (type === 2) {
        const swell = .52+.28*Math.sin(phase*4+ch*.3)+.145*Math.sin(phase*5+.92)+.065*Math.sin(phase*7+2);
        a[i] = 1.16*low*(.32+swell)+mid*(.13+.45*swell)+broad*.24*swell**2;
      } else {
        a[i] = 1.14*body + .39*low + .08*mid + .023*broad;
      }
    }
    if (type === 0) {
      // Each pair of wheels has two contacts with a rail joint.
      for (let j = 0; j < 21; j++) {
        const axle = (j / 21) * size + .16 * sr + Math.sin(j * .5)*sr*.004;
        for (const delay of [0, .143]) {
          const offset = Math.round(axle + (ch * .0016 + delay) * sr);
          const amp = (.64+random()*.36)*(delay ? .68 : .88);
          for (let k=0; k<sr*.18; k++) {
            const t=k/sr;
            const thud = Math.sin(pi2*121*t)+.42*Math.sin(pi2*233*t);
            const rattle = Math.sin(pi2*716*t)*.32 + (random()-.5)*.92;
            a[offset+k] += amp * (thud*.34*Math.exp(-31*t)+rattle*.52*Math.exp(-73*t)) * Math.min(1,k/16);
          }
        }
      }
    } else if (type === 1 || type === 3) {
      const rain=type===1;
      for (let j=0; j<(rain?900:436); j++) {
        const offset=Math.floor(random()*size);
        const amp=(.12+.8*random()**4)*(rain ? .62 : 1);
        const decay=(rain?85:154)+365*random(), hz=400+random()*2400;
        for(let k=0;k<2000;k++){
          const t=k/sr;
          const y = rain ? Math.sin(pi2*hz*t*(1+5*t))*.35+random()-.5 : 1.05*(random()-.5)+.42*Math.sin(pi2*hz*t);
          a[offset+k]+=amp*y*Math.exp(-decay*t)*Math.min(1,k/(rain?17:4));
        }
      }
    }
    out.set(a.subarray(0,size));
    for (let i = 0; i < overlap; i++) {
      const w = i / overlap;
      out[i]=w*out[i]+(1-w)*a[size+i];
    }
    let energy = 0;
    for(const value of out) energy+=value*value;
    const scale = .111 / Math.sqrt(energy/size);
    for (let i=0;i<size;i++) out[i]=Math.tanh(out[i]*scale);
  }
  return buf;
}

// Local WebKit can play a Blob's media clock but supply an all-zero signal to a
// MediaElementAudioSourceNode. In the self-contained file we already have the
// compressed bytes. Decode just the selected track and route it into the mixer.
class LocalTrack {
  constructor(){
    this.paused=true;
    this.generation=0;
    this.offset=0;
    this.source=null;
  }
  select(base64,seconds) {
    this.pause();
    this.encoded=base64;
    this.pcm=null;
    this.duration=seconds;
    this.offset=0;
    this.ended=false;
  }
  get currentTime(){
    return this.source ? Math.min(this.duration,this.offset+this.output.context.currentTime-this.startTime) : this.offset;
  }
  set currentTime(value){
    this.offset=Math.max(0,Math.min(value,this.duration));
    this.ended=false;
    if(this.source)this.begin();
  }
  stopSource(){
    if(!this.source)return;
    const now=this.output.context.currentTime;
    this.source.onended=null;
    this.fader.gain.cancelScheduledValues(now);
    this.fader.gain.setValueAtTime(this.fader.gain.value,now);
    this.fader.gain.linearRampToValueAtTime(0,now+.014);
    this.source.stop(now+.016);
    this.source=null;
    clearInterval(this.updates);
  }
  pause(){
    if(this.paused)return;
    this.generation++;
    this.offset=this.currentTime;
    this.stopSource();
    this.paused=true;
    this.onpause();
  }
  async play(){
    if(!this.paused)return;
    if(this.ended || this.offset>=this.duration)this.offset=0;
    this.ended=false;
    this.paused=false;
    const generation=++this.generation;
    if(!this.pcm) {
      const raw=atob(this.encoded),bytes=new Uint8Array(raw.length);
      for(let i=0;i<raw.length;i++)bytes[i]=raw.charCodeAt(i);
      try {
        const pcm=await this.output.context.decodeAudioData(bytes.buffer);
        if(generation!==this.generation)return;
        this.pcm=pcm;
        this.duration=pcm.duration;
        this.onloadedmetadata();
      }catch(err){
        if(generation!==this.generation)return;
        this.paused=true;
        throw err;
      }
    }
    this.begin();
    this.onplaying();
  }
  begin(){
    this.stopSource();
    const ctx=this.output.context;
    const src=this.source=ctx.createBufferSource();
    const fade=this.fader=ctx.createGain();
    src.buffer=this.pcm;
    src.connect(fade);fade.connect(this.output);
    this.startTime=ctx.currentTime;
    fade.gain.setValueAtTime(0,this.startTime);
    fade.gain.linearRampToValueAtTime(1,this.startTime+.018);
    src.onended=()=>{
      if(this.source!==src)return;
      clearInterval(this.updates);
      this.ended=true;this.paused=true;this.offset=this.duration;
      this.source=null;
      this.onpause();
      this.onended();
    };
    src.start(this.startTime,Math.min(this.offset,this.duration-.001));
    this.updates=setInterval(()=>this.ontimeupdate(),215);
  }
}

class Desk {
  constructor(audio,embedded) {
    this.audio=audio;
    this.direct=!embedded && location.protocol==='file:';
    this.channels=[];
  }
  unlock() {
    const AudioCtx=window.AudioContext || window.webkitAudioContext;
    if(!this.ctx && AudioCtx) {
      const ctx=this.ctx=new AudioCtx();
      this.master=ctx.createGain();
      this.master.gain.value=0;
      this.master.connect(ctx.destination);
      if(!this.direct){
        this.music=ctx.createGain();
        if(this.audio instanceof LocalTrack)this.audio.output=this.music;
        else ctx.createMediaElementSource(this.audio).connect(this.music);
        this.music.connect(this.master);
      }
    }
    clearTimeout(this.suspendTimer);
    if(this.ctx && this.ctx.state!=='running') this.ctx.resume().catch(()=>{});
  }
  set(levels,volume,active,fade=1) {
    if(!this.music && this.direct) this.audio.volume=volume*levels[0]*fade/10000;
    if(!this.ctx) return;
    const ctx=this.ctx;
    const ramp=(node,value,speed)=>node.gain.setTargetAtTime(value,ctx.currentTime,speed);
    if (this.music) ramp(this.music,levels[0]/100,.018);
    ramp(this.master,active ? volume * fade / 100 : 0,active ? .032 : .016);
    for(let i=0;i<4;i++) {
      const level=levels[i+1];
      if(active && level && !this.channels[i]){
        const source=ctx.createBufferSource(), gain=ctx.createGain();
        source.buffer=soundBed(ctx,i);
        source.loop=true;
        source.connect(gain);
        gain.gain.value=0;
        gain.connect(this.master);
        source.start();
        this.channels[i]=gain;
      }
      if(this.channels[i])ramp(this.channels[i],level/100,.14);
    }
    clearTimeout(this.suspendTimer);
    if(!active)this.suspendTimer=setTimeout(()=>ctx.suspend().catch(()=>{}),700);
  }
}

// Particles float over the illustration. No filters or displacements are
// applied to the underlying artwork.
function paintNight(canvas) {
  const ctx=canvas.getContext('2d'), reduce=matchMedia('(prefers-reduced-motion: reduce)');
  const tau=2*Math.PI, rnd=Math.random;
  const dots=Array.from({length:195},()=>({
    x:rnd(),y:rnd(),t:rnd()*tau,d:rnd(),l:rnd(),s:rnd()
  }));
  let w=0,h=0,station=0,request=0,last=0,change=0;
  const sparkle=(x,y,r,color,alpha)=>{
    ctx.globalAlpha=alpha;
    ctx.fillStyle=color;
    ctx.beginPath();ctx.arc(x,y,r,0,tau);ctx.fill();
  };
  function render(ms) {
    request=requestAnimationFrame(render);
    if(ms-last<1000/26)return;
    last=ms;
    const t=ms*.001;
    ctx.clearRect(0,0,w,h);
    const fade=Math.min(1,(ms-change)/730);
    if(fade<=0)return;
    if(station===0 || station===2){
      const night=station===0;
      for(let i=0;i<(night?117:53);i++){
        const p=dots[i];
        const alpha=Math.max(.04,.19+.39*Math.sin(t*(.46+p.s)+p.t));
        sparkle(w*p.x,h*p.y*(night ? .49 : .22),p.d*.96+.34,'#fff6d6',alpha*fade);
      }
      if(night){
        const interval=t%18;
        if(interval>6 && interval<7.3){
          const f=(interval-6)/1.3;
          const x=w*(.63-.29*f),y=h*(.02+.29*f);
          const glow=ctx.createLinearGradient(x,y,x+.09*w,y-.09*h);
          glow.addColorStop(0,'#fffdeb');glow.addColorStop(1,'#c8e6ff00');
          ctx.strokeStyle=glow;ctx.globalAlpha=Math.sin(f*Math.PI)*.88*fade;
          ctx.lineWidth=1.25;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+.09*w,y-.09*h);ctx.stroke();
        }
        for(let i=0;i<20;i++){
          const p=dots[i];
          const x=w*p.x+Math.sin(p.t+t*.43)*16,y=h*(.72+.33*p.y)+Math.sin(p.t+t*.48)*19;
          const a=fade*Math.max(0,.49+.5*Math.sin(t*1.24+p.t));
          sparkle(x,y,p.d*6+3,'#ffc855',a*.067);
          sparkle(x,y,p.d*1.55+.41,'#ffda87',a*.83);
        }
      }
      for(let i=0;i<69;i++){
        const p=dots[i];
        ctx.fillStyle='#ffefd1';
        ctx.globalAlpha=fade*.42*Math.max(0,Math.cos(p.t+t*(1+p.l)))**5;
        ctx.fillRect((night?(.46+p.x*.43):(.02+p.x*.48))*w,(night ? .813 : .677)*h+.13*p.y*h,1+p.s*6,.85);
      }
    } else if(station===1){
      ctx.lineWidth=.84;
      ctx.strokeStyle='#c2dbff';
      for(const p of dots){
        const y=(h*p.y+t*(390+p.d*540))%(h+40);
        const x=(p.x*w-y*.17+w)%w,length=6+p.l*22;
        ctx.globalAlpha=fade*(.065+.21*p.d);
        ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+length*.17,y-length);ctx.stroke();
      }
    } else {
      for(const p of dots){
        const x=(p.x*w+Math.sin(p.t+t*.42)*23+12*t)%w;
        const y=(h*p.y+t*(12+p.d*47))%(h+5);
        sparkle(x,y,.5+p.d**2*2,'#f3f7ff',fade*(.19+.56*p.d));
      }
    }
    ctx.globalAlpha=1;
  }
  function reset(){
    cancelAnimationFrame(request);
    const ratio=Math.min(1.65,devicePixelRatio||1);
    w=canvas.clientWidth;h=canvas.clientHeight;
    canvas.width=w*ratio;canvas.height=h*ratio;
    ctx.scale(ratio,ratio);
    if(!document.hidden && !reduce.matches)request=requestAnimationFrame(render);
  }
  new ResizeObserver(reset).observe(canvas);
  document.addEventListener('visibilitychange',reset);
  reduce.addEventListener?.('change',reset);
  reset();
  return index=>{station=index;change=performance.now()};
}
