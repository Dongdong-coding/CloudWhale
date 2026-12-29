'use strict';
// Short interaction cues are mixed locally. No file request in any input handler.
class SkyEffects {
  constructor(){this.enabled=true;this.limits=Object.create(null);this.long=new Map();}
  unlock(){
    if(!this.enabled)return;
    if(!this.ctx){
      const Context=window.AudioContext||window.webkitAudioContext;
      if(!Context)return;
      try {
        const c=this.ctx=new Context({latencyHint:'interactive'});
        this.mix=c.createGain(); this.mix.gain.value=.67;this.mix.connect(c.destination);
        this.air=c.createBuffer(1,Math.floor(c.sampleRate*.65),c.sampleRate);
        const samples=this.air.getChannelData(0);
        for(let i=0;i<samples.length;i++)samples[i]=2*Math.random()-1;
        const bytes=Uint8Array.from(atob(IMPACT_WAV),ch=>ch.charCodeAt(0));
        c.decodeAudioData(bytes.buffer).then(buffer=>{this.hit=buffer}).catch(()=>{});
        const bell=Uint8Array.from(atob(TEMPLE_BELL_WAV),ch=>ch.charCodeAt(0));
        c.decodeAudioData(bell.buffer).then(buffer=>{this.bell=buffer}).catch(()=>{});
        const crash=Uint8Array.from(atob(ICE_CRASH),ch=>ch.charCodeAt(0));
        c.decodeAudioData(crash.buffer).then(buffer=>{this.crash=buffer}).catch(()=>{});
        this.samples={};
        for(const [id,wav] of Object.entries(RACE_CUES)){
          const bytes=Uint8Array.from(atob(wav),ch=>ch.charCodeAt(0));
          c.decodeAudioData(bytes.buffer).then(buffer=>{this.samples[id]=buffer}).catch(()=>{});
        }
      }catch{return;}
    }
    if(this.ctx.state!=='running')this.ctx.resume().catch(()=>{});
  }
  set(on){
    this.enabled=on;
    if(this.mix)this.mix.gain.value=on?.67:0;
    if(!on && this.ctx){
      this.setBoost(false);
      this.stopBell(0);this.stopLong();
      this.ctx.suspend().catch(()=>{});
    }
  }
  setBoost(held){
    const c=this.ctx,voice=this.engine;
    if(!c||!this.mix)return;
    const t=c.currentTime;
    if(!held||!this.enabled){
      if(!voice)return;
      this.engine=null;
      const level=voice.gain.gain,stop=t+(this.enabled?.055:0);
      const current=level.value;
      level.cancelScheduledValues(t);
      level.setValueAtTime(current,t);
      level.linearRampToValueAtTime(0,stop);
      voice.motor.stop(stop);voice.wobble.stop(stop);
      return;
    }
    if(voice)return;
    // A single sustained motor with a short spin-up. Its upper harmonics
    // carry the low hum through small phone speakers without looping a cue.
    const motor=c.createOscillator(),gain=c.createGain();
    this.motorWave??=c.createPeriodicWave(new Float32Array(6),new Float32Array([0,1,.69,.41,.18,.07]));
    motor.setPeriodicWave(this.motorWave);
    motor.frequency.setValueAtTime(76,t);
    motor.frequency.exponentialRampToValueAtTime(144,t+.12);
    motor.frequency.setTargetAtTime(134,t+.12,.08);
    const wobble=c.createOscillator(),depth=c.createGain();
    wobble.frequency.value=6.8;depth.gain.value=24;
    wobble.connect(depth);depth.connect(motor.detune);
    gain.gain.setValueAtTime(0,t);
    gain.gain.linearRampToValueAtTime(.24,t+.03);
    gain.gain.linearRampToValueAtTime(.17,t+.24);
    motor.connect(gain);gain.connect(this.mix);
    motor.onended=()=>{
      motor.disconnect();wobble.disconnect();depth.disconnect();gain.disconnect();
    };
    this.engine={motor,wobble,gain};
    wobble.start(t);motor.start(t);
  }
  stopBell(fade){
    const voice=this.ringing;
    if(!voice)return;
    const t=this.ctx.currentTime;
    voice.gain.gain.setValueAtTime(voice.gain.gain.value,t);
    voice.gain.gain.linearRampToValueAtTime(0,t+fade);
    voice.source.stop(t+fade);
    this.ringing=null;
  }
  strikeBell(){
    if(!this.bell)return;
    // A second impact damps the previous bronze resonance without cutting it off abruptly.
    this.stopBell(.085);
    const c=this.ctx,source=c.createBufferSource(),gain=c.createGain();
    source.buffer=this.bell;
    gain.gain.value=.92;
    source.connect(gain);gain.connect(this.mix);
    this.ringing={source,gain};
    source.onended=()=>{
      if(this.ringing?.source===source)this.ringing=null;
      source.disconnect();gain.disconnect();
    };
    source.start();
  }
  stopLong(id){
    for(const [k,voice] of this.long){
      if(id&&id!==k)continue;
      voice.stop();this.long.delete(k);
    }
  }
  play(id){
    if(id==='sipEnd'){this.stopLong('sip');return;}
    const c=this.ctx;
    if(!this.enabled||!c||c.state!=='running')return;
    const t=c.currentTime;
    if(this.limits[id]>t)return;
    this.limits[id]=t+(id==='star'?.087:.047);
    const sweep=(from,to,duration,volume,delay=0,wave='sine')=>{
      const start=t+delay, end=start+duration;
      const v=c.createGain();
      v.gain.setValueAtTime(0,start);
      v.gain.linearRampToValueAtTime(volume,start+.006);
      v.gain.exponentialRampToValueAtTime(.0001,end);
      v.connect(this.mix);
      let src;
      if(wave==='air'){
        src=c.createBufferSource();src.buffer=this.air;
        const band=c.createBiquadFilter();band.type='bandpass';band.Q.value=1.22;
        band.frequency.setValueAtTime(from,start);band.frequency.exponentialRampToValueAtTime(to,end);
        src.connect(band);band.connect(v);
      }else{
        src=c.createOscillator();src.type=wave;
        src.frequency.setValueAtTime(from,start);src.frequency.exponentialRampToValueAtTime(to,end);
        src.connect(v);
      }
      src.start(start);src.stop(end+.003);
    };
    const sample=this.samples?.[id];
    if(sample){
      const src=c.createBufferSource();src.buffer=sample;
      if(id==='blaze')src.playbackRate.value=sample.duration/(PHOENIX_TICKS/RATE);
      if(id==='sip'||id==='gust'||id==='blaze'){
        this.stopLong(id);this.long.set(id,src);
      }
      src.connect(this.mix);src.start(t);
      src.onended=()=>{if(this.long.get(id)===src)this.long.delete(id);src.disconnect()};
    }
    switch(id){
      case 'sip':
        if(!sample)for(let n=0;n<3;n++){sweep(250,2200,.33,.53,n*.6,'air');sweep(610,110,.16,.33,n*.6+.24);}
        break;
      case 'double':sweep(960,1160,.21,.14);sweep(1450,1780,.33,.16,.19);break;
      case 'gust':sweep(310,1580,.43,.43,0,'air');sweep(1500,220,.59,.47,.26,'air');break;
      case 'blaze':if(!sample)for(let n=0;n<6;n++)sweep(900,170,.57,.79,n*.47,'air');break;
      case 'crash':{
        if(this.crash){
          const src=c.createBufferSource();src.buffer=this.crash;
          src.connect(this.mix);src.start(t);
        }else sweep(3100,250,.36,.64,0,'air');
        sweep(161,43,.4,.32,0,'triangle');break;
      }
      case 'red':case 'amber':{
        const base=id==='red'?448:562;
        sweep(base,base,.22,.36);sweep(base*2,base*2,.15,.115);break;
      }
      case 'green':
        if(!sample){sweep(2740,3110,.48,.32);sweep(3130,3060,.4,.13,.03);}
        sweep(95,54,.37,.31);sweep(450,3600,.31,.34,0,'air');break;
      case 'bellTime':sweep(1260,1080,.36,.29);sweep(1890,1830,.49,.21,.084);break;
      case 'finish':sweep(500,1280,.4,.3);sweep(2520,2490,.65,.15,.15);sweep(1240,1230,.81,.24,.15);break;
      case 'windup':sweep(500,1280,.25,.088,0,'triangle');break;
      case 'throw':sweep(2810,450,.31,.5,0,'air');sweep(1330,390,.27,.112);break;
      case 'iced':
        sweep(880,115,.32,.21);sweep(4610,870,.54,sample?.16:.49,0,'air');
        for(let i=0;i<4;i++)sweep(2050+i*413,1770+i*475,.48,.096,.045+.066*i);
        break;
      case 'thaw':sweep(1280,2900,.28,.12);sweep(4300,2210,.29,.39,0,'air');break;
      case 'wing':sweep(470,1440,.18,.2,0,'triangle');sweep(1200,2270,.163,.115,.05);break;
      case 'suck':sweep(160,2750,.46,.41,0,'air');sweep(165,970,.4,.19);break;
      case 'waves':
        sweep(216,75,.5,.32);
        for(let n=0;n<WAVE_TICKS/RATE;n++){
          sweep(124,1870,.59,n?.36:.78,n,'air');
          sweep(3700,160,.62,n?.29:.59,n+.15,'air');
        }
        break;
      case 'treasure':sweep(740,2680,.51,.19,0,'triangle');sweep(2900,4550,.24,.16,.13);break;
      case 'hoop':{
        // Short round pop, then a sparkling glass tail. Keep consecutive
        // passes light and lift the timbre slightly within each train.
        this.chain=t-this.lastPass<.51?Math.min(8,this.chain+1):0;
        this.lastPass=t;
        const hz=866+this.chain*34;
        sweep(395,901,.084,.115);
        sweep(hz*.97,hz,.26,.184);
        sweep(hz*2.03,hz*2.01,.23,.065,.004);
        sweep(hz*1.49,hz*1.51,.359,.195,.058);
        sweep(hz*3.07,hz*3.03,.172,.049,.062);
        sweep(2350,5600,.115,.18,.017,'air');
        this.limits.star=t+.104;
        break;
      }
      case 'ding':this.strikeBell();break;
      case 'break':
        sweep(3170,500,.19,.34,0,'air');
        sweep(1820,470,.12,.17,.075,'air');
        sweep(970,270,.13,.13,.153,'air');break;
      case 'zone':sweep(210,1600,.48,.2,0,'air');sweep(298,1100,.34,.145,.035,'triangle');break;
      case 'ruby':sweep(709,2030,.24,.18);sweep(2485,3320,.17,.096,.08);break;
      case 'fever':sweep(246,1650,.5,.28,0,'triangle');sweep(350,5600,.47,.38,0,'air');break;
      case 'hit':
        if(this.hit){const r=c.createBufferSource();r.buffer=this.hit;r.playbackRate.value=.73;r.connect(this.mix);r.start(t);}
        sweep(1100,168,.132,.48,0,'air');sweep(217,57,.22,.56,0,'triangle');sweep(390,94,.244,.32,.054);break;
      case 'water':
        sweep(190,54,.26,.33);sweep(5200,370,.41,.38,0,'air');
        for(let j=0;j<5;j++)sweep(270+34*j,930,.125,.198,.05*j+.035);break;
      case 'wind':sweep(280,5800,.59,.59,0,'air');sweep(175,590,.44,.22);break;
      case 'heal':sweep(440,1250,.37,.23);sweep(590,1580,.37,.16,.11);break;
      case 'magnet':sweep(120,1380,.38,.26,0,'triangle');sweep(1620,320,.32,.162,.18);break;
      case 'pop':sweep(1250,150,.16,.355);sweep(4100,440,.17,.51,0,'air');break;
      case 'block':sweep(1420,476,.29,.31);sweep(3100,862,.25,.25,.012,'air');break;
      case 'boost':sweep(300,1600,.30,.34,0,'air');break;
      case 'select':sweep(430,965,.108,.22);break;
      case 'guard':case 'ready':sweep(534,1850,.24,.215,0,'triangle');break;
      case 'star':sweep(1210,1610,.13,.142);sweep(2330,2430,.096,.038);break;
    }
  }
}
