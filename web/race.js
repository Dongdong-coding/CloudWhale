'use strict';
const LAMP_TICKS=90;
function raceRandom(seed){
  return ()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
}
function newMatch(){return {seed:Math.floor(Math.random()*4294967296)}}
function trackAt(w,x){
  const i=w.gates.findIndex(g=>g.x>x);
  const a=w.gates[i-1]||{x:0,y:.495},b=w.gates[i];
  return b?trailAt(a,b,clamp((x-a.x)/(b.x-a.x),0,1)):w.y;
}
function racerData(w){
  return {id:w.hero.id,x:w.x,raceX:w.raceX,y:w.y,stars:w.stars,hp:w.hp,v:w.speed,points:w.points,iced:w.frozen>0,
    host:w.host,rider:w.rider,linkAt:w.linkAt,phoenix:w.phoenix,
    immune:!!(w.fever||w.phoenix||w.invincible),guard:!!(w.shield||w.petal),safe:w.soulGuard>0,stunned:w.stun>0};
}
function onlineLabel(p,i){return p.nick||((i+1)+'P · '+PILOTS.find(h=>h.id===p.id).name)}
function syncRide(w,r,tick){
  const host=r.host??null,rider=r.rider??null;
  if(w.host!==host||w.rider!==rider){
    const thrown=w.host!=null&&host==null&&!r.hp&&!w.hp;
    w.host=host;w.rider=rider;
    if(thrown&&!r.finish){
      w.stun=.56;w.speed=0;w.kick(true);w.sound('block');w.message('떨어졌어요!',.8);
    }
    if(host!=null||rider!=null){
      w.fast=false;
      w.speed=Math.min(w.speed,cruiseAt(w.meters)*.35);
      w.sound('sip');
    }else w.sound('sipEnd');
  }
  w.linkAt=r.linkAt||0;
  w.sipProgress=host==null&&rider==null?0:clamp((tick-w.linkAt)/SIP_TICKS,0,1);
}
function receive(w,kind){
  if(kind==='life'){
    w.double=w.headwind=w.gust=w.phoenix=w.wave=0;
    w.hp=1;w.setRecord(w.raceX);w.invincible=2;w.soulGuard=2;w.recovery=1.1;w.stun=w.frozen=w.tap=w.vy=w.bounce=0;
    w.y=trackAt(w,w.x);w.recoil=0;w.kickAt=-5;w.speed=cruiseAt(w.meters);
    w.message('환생!  생명 +1',1.1);w.sound('heal');
  }else if(kind==='drain'&&w.hp){
    --w.hp;w.fast=false;w.hoopStacks=w.skillLevel=w.streak=0;
    w.speed=0;w.stun=Flight.impactPause;
    w.frozen=w.fever=w.recovery=0;w.invincible=1.4;w.kick(false,true);w.sound('hit');w.message('유령이 생명 1칸을 가져갔어요');
  }else if(kind==='gust'&&!w.phoenix){
    w.headwind=GALE_SECONDS;w.sound('gust');w.message('맞바람!  속도 감소',.92);
  }else if((kind==='attack'||kind==='burn')&&w.hp){
    const blocked=w.shield||w.petal;
    if(w.hit(false,kind==='burn'))w.message(blocked?'스킬 방어!':kind==='burn'?'불사조에 부딪혔어요!':'상대 스킬에 적중!',.96);
  }
}
class Racer {
  constructor(hero,seed,cue,slot=0){
    this.w=new SkyRace(hero,cue,raceRandom(seed));
    this.w.soulGuard=0;
    this.slot=slot;this.decide=raceRandom(seed^(slot*17407));
    this.next=0;this.lift=this.boost=false;
  }
  drive(tick){
    const w=this.w;
    if(tick>=this.next){
      const skill=this.slot;
      this.next=tick+22+skill*4+Math.floor(this.decide()*15);
      this.lift=w.y>trackAt(w,w.x+.05+.16*w.speed)+(this.decide()-.5)*(.08+.011*skill);
      this.boost=w.meters>24&&this.decide()<.49-skill*.09;
      if(w.charge&&this.decide()<.035)w.guard();
      if(w.hero.id==='falcon'){
        if(!w.skillLevel)this.saveFor=0;
        else{
          this.saveFor||=1+Math.floor(this.decide()*3);
          if(w.skillLevel>=this.saveFor&&this.decide()<.25&&w.useSkill())this.saveFor=0;
        }
      }else if(w.skillLevel>=2&&this.decide()<.16)w.useSkill();
    }
    this.advance(this.lift,this.boost);
  }
  advance(up,boost){
    const w=this.w;
    w.soulGuard=Math.max(0,w.soulGuard-Flight.step);
    if(w.hp){w.advance(up,boost);return;}
    // No automatic respawn. A ghost can cross solid objects but cannot
    // collect items, attack or keep the previous pilot's boost stacks.
    w.heldX??=w.raceX;
    w.time+=Flight.step;w.advanceImpact();
    w.headwind=Math.max(0,w.headwind-Flight.step);
    w.phoenix=w.gust=w.double=w.wave=0;
    w.stun=w.stun<=Flight.step+1e-8?0:w.stun-Flight.step;
    if(w.frozen)w.frozen=w.stun;
    if(w.stun)return;
    w.motionTime+=Flight.step;
    const target=this.target;
    const gap=target?target.x-w.x:Infinity;
    if(w.host!=null&&target){
      // Render the passenger on its carrier, while keeping scored distance monotonic.
      w.fast=false;w.vy=0;w.y=target.y;
      w.speed=Math.min(target.v,cruiseAt(target.x*24)*.35);
      const correction=clamp((gap-.021)*6,-w.speed,.31);
      w.x+=Math.min((w.speed+correction)*Flight.step,Math.max(0,gap));
    }else{
      const aim=target?target.y:trackAt(w,w.x+.13);
      w.vy+=(clamp((aim-w.y)*10,-.83,.83)-w.vy)*.17;
      w.y=clamp(w.y+w.vy*Flight.step,.04,.96);
      w.fast=boost;
      w.speed=(target?(boost?1.60:1.39):.53)*(w.headwind>0?.48:1);
      w.speed=Math.min(w.speed,Math.max(0,gap)/Flight.step);
      w.x+=w.speed*Flight.step;
    }
    w.course.extend(w);w.course.checkTreasure(w);
    w.tunnel.discard(w.x-1.8);
    for(const list of [w.gates,w.rocks,w.items,w.rings,w.foes])while(list.length&&list[0].x<w.x-1.8)list.shift();
    w.effects.length=w.pulls.length=w.rubble.length=w.snowballs.length=w.projectiles.length=0;
    for(const g of w.rings)if(g.x<=w.bodyX)g.judged=true;
  }
}
class RaceRound {
  constructor(hero,cue,match){
    this.match=match;this.cue=cue;
    this.online=!!match.players;
    this.me=new Racer(hero,match.seed,cue);
    this.label=this.online?onlineLabel(match.players[match.index],match.index):match.nick||hero.name+' (나)';
    this.bots=this.online?[]:PILOTS.filter(h=>h!==hero).map((h,i)=>new Racer(h,match.seed,()=>{},i+1));
    this.all=[this.me,...this.bots];
    this.ticks=0;this.ready=2*LAMP_TICKS;this.done=false;this.board=null;
    this.goal=null;this.watch=null;
    this.others=this.online?match.players.map((p,i)=>({...p,index:i,label:onlineLabel(p,i),distance:p.x})).filter(r=>r.index!==match.index):
      this.bots.map(b=>({id:b.w.hero.id,label:b.w.hero.name+' CPU',w:b.w,index:b.slot}));
    this.all.forEach(p=>{
      p.w.onShake=()=>{
        if(!this.online)this.localRides(false);
        else{
          syncRide(p.w,{},this.ticks);
          match.shake?.();
        }
      };
      p.w.rivals=()=>this.online?this.others.map(r=>({...r,slot:r.index})):
        this.all.filter(o=>o!==p).map(o=>({slot:o.slot,x:o.w.pilotX,y:o.w.y,hp:o.w.hp,phoenix:o.w.phoenix,finish:o.finish}));
      p.w.onCast=(power,shot)=>{
        if(p.finish)return;
        if(this.online){match.cast(power,shot);return;}
        if(power==='phoenix'){this.fireTouches(p);return;}
        if(power==='waves'){p.waveHits=0;this.waveTouches(p);return;}
        const roster=this.roster();
        for(const target of skillTargets(roster[p.slot],roster,power,shot)){
          receive(this.all[target.slot].w,power==='gust'?'gust':'attack');
        }
      };
    });
    this.refreshRivals();
  }
  setViewport(left,right){
    for(const p of this.all)p.w.setViewport(left,right);
  }
  get remaining(){return ((this.goal==null?ROUND_TICKS:END_TICKS)-this.ticks)/RATE;}
  get lamp(){return this.ready>LAMP_TICKS?'red':this.ready?'amber':this.ticks<72?'green':'';}
  get rank(){
    return 1+this.others.filter(b=>!b.out&&(this.me.finish?!!b.finish&&b.finish<this.me.finish:
      b.finish||b.distance>this.me.w.raceX)).length;
  }
  get winner(){return this.me.finish===ROUND_TICKS;}
  get result(){return this.board.find(e=>e.mine);}
  changeView(dir=0){
    if(!this.winner)return null;
    const options=this.others.filter(o=>!o.out&&!o.finish).sort((a,b)=>b.distance-a.distance);
    if(!options.length)return this.watch=null;
    const i=options.indexOf(this.watch);
    return this.watch=options[i<0?0:(i+dir+options.length)%options.length];
  }
  refreshRivals(){
    for(const r of this.others){
      if(r.w){
        r.host=r.w.host;r.rider=r.w.rider;r.linkAt=r.w.linkAt;r.phoenix=r.w.phoenix;
        r.x=r.w.pilotX;r.y=r.w.y;r.position=r.w.x;r.distance=r.w.raceX;r.hp=r.w.hp;r.finish=this.all[r.index].finish;
        continue;
      }
      const state=this.match.players[r.index];
      r.host=state.host;r.rider=state.rider;r.linkAt=state.linkAt;r.phoenix=state.phoenix;
      r.out=state.out;r.hp=state.hp;r.finish=state.finish;
      const lead=state.finish?0:clamp((this.ticks-state.tick)/RATE,0,.22);
      r.v=state.rider!=null?Math.min(state.v,cruiseAt(state.x*24)*.35):state.v;
      r.position=state.x+r.v*lead;
      r.distance=Math.min(this.goal??Infinity,(state.raceX??state.x)+(state.hp?r.v*lead:0));
      r.x+=(r.position-r.x)*.15;r.y+=(state.y-r.y)*.18;
    }
    if(this.winner&&(!this.watch||this.watch.finish||this.watch.out))this.changeView();
  }
  roster(){
    return this.all.map(a=>({...racerData(a.w),slot:a.slot,finish:a.finish}));
  }
  waveTouches(p){
    const w=p.w;
    if(!w.hp||p.finish)return;
    for(const other of this.all){
      if(other===p||other.finish||p.waveHits&(1<<other.slot))continue;
      const v=other.w;
      if(!waveContact(p.waveHits,{...racerData(v),slot:other.slot},v.pilotX-w.viewX,w.left,w.right))continue;
      p.waveHits|=1<<other.slot;
      receive(v,'attack');
    }
  }
  fireTouches(p){
    const w=p.w;
    if(this.online||!w.phoenix||p.finish)return;
    const source={x:w.pilotX,y:w.y,hp:w.hp,phoenix:true};
    for(const other of this.all){
      if(other===p||other.finish||(w.fireHits&(1<<other.slot)))continue;
      const v=other.w;
      if(!fireContact(source,{...racerData(v),x:v.pilotX}))continue;
      w.fireHits|=1<<other.slot;
      receive(v,'burn');
    }
  }
  syncMyRide(){
    const w=this.me.w,r=this.match.players[this.match.index];
    syncRide(w,w.hp&&(w.shield||w.petal||w.soulGuard||w.phoenix||w.stun)?{...r,rider:null}:r,this.ticks);
  }
  localRides(attach){
    const rows=this.roster();
    updateRides(rows,this.ticks,(g,h)=>{
      const passenger=this.all[g.slot].w,carrier=this.all[h.slot].w;
      receive(carrier,'drain');receive(passenger,'life');
      g.hp=1;g.safe=true;h.hp=carrier.hp;h.stunned=true;
    },attach);
    rows.forEach((o,i)=>syncRide(this.all[i].w,o,this.ticks));
    return rows;
  }
  souls(){
    if(!this.all.some(p=>!p.w.hp||p.w.rider!=null))return;
    const roster=this.online?this.others.filter(r=>!r.out).map(r=>{
      const state=this.match.players[r.index];
      const x=state.rider!=null?r.position:Math.min(r.position,state.x+.082);
      return {...r,x,slot:r.index};
    }):this.localRides(true);
    for(const p of this.all){
      if(p.finish||p.w.hp)continue;
      if(p.w.host!=null){
        p.target=roster.find(o=>o.slot===p.w.host);continue;
      }
      p.target=roster.filter(o=>o.hp&&!o.out&&!o.finish&&o.x>=p.w.x).sort((a,b)=>a.x-b.x)[0];
    }
  }
  beginChase(goal){
    if(this.goal!=null)return;
    this.goal=goal;
    for(const a of this.all){
      a.mark=recordAtBell(a.w);
      if(this.online?this.match.players[this.match.index].finish===ROUND_TICKS:a.w.raceX>=goal)a.finish=ROUND_TICKS;
    }
    this.cue('bellTime');
    this.refreshRivals();
  }
  finish(){
    if(this.done)return;
    this.done=true;
    const rows=this.online?this.match.players.map((p,i)=>({...p,label:onlineLabel(p,i),mine:i===this.match.index})):
      this.all.map((a,i)=>({...racerData(a.w),mark:a.mark,finish:a.finish,mine:!i,label:i?this.others[i-1].label:this.label}));
    this.board=standings(rows);
    this.cue('finish');
  }
  step(up,boost){
    if(this.done||this.ticks>=END_TICKS||this.ticks===ROUND_TICKS&&this.goal==null)return;
    if(this.ready){
      this.ready--;
      if(this.ready===LAMP_TICKS)this.cue('amber');
      if(this.ready===0)this.cue('green');
      return;
    }
    this.souls();
    if(!this.online)for(const a of this.all){
      if(a.w.phoenix)this.fireTouches(a);
      if(a.w.wave)this.waveTouches(a);
    }
    if(!this.me.finish)this.me.advance(up,boost);
    for(const bot of this.bots)if(!bot.finish)bot.drive(this.ticks);
    this.ticks++;
    if(this.ticks===ROUND_TICKS&&!this.online)this.beginChase(Math.max(...this.all.map(a=>a.w.raceX)));
    if(this.goal!=null){
      for(const a of this.all)if(!a.finish&&a.w.raceX>=this.goal){
        a.finish=this.ticks;a.w.x-=a.w.raceX-this.goal;
        if(a===this.me)this.cue('heal');
      }
    }
    if(this.online){
      this.syncMyRide();
    }else if(this.all.some(p=>p.w.host!=null))this.localRides(false);
    this.refreshRivals();
    if(!this.online&&this.ticks===END_TICKS)this.finish();
  }
}

// The winner renders the same course seed at the watched pilot's coordinates.
// Only send dynamic objects around that pilot during the final seconds.
function cameraState(w){
  const near=o=>o.x>=w.x-1.5&&o.x<=w.x+Math.max(w.right+.48,2.8);
  const compact=values=>values.map(n=>Math.round(n*10000)/10000);
  return [
    compact([w.motionTime,w.vy,w.recoil,w.cameraBack,+w.fast,w.shield,w.fever,w.phoenix,w.gust,w.wave,w.suction,w.hoopStacks,w.stun,w.double,w.headwind]),
    compact(w.rocks.filter(r=>r.island&&near(r)).map(r=>r.x)),
    compact(w.foes.filter(e=>!e.dead&&near(e)).map(e=>e.x)),
    compact(w.items.filter(p=>!p.taken&&near(p)).slice(0,96).map(p=>p.x)),
    compact(w.snowballs.slice(-6).flatMap(b=>[b.x,b.y,b.age])),
    compact(w.projectiles.slice(-6).flatMap(b=>[b.x,b.y,b.theta,+(b.kind==='jet')]))
  ];
}
function spectatorWorld(round,r){
  if(r.w)return r.w;
  const state=round.match.players[r.index],cam=state.cam;
  if(!r.camera){
    const hero=PILOTS.find(h=>h.id===r.id);
    const w=r.camera=new SkyRace(hero,()=>{},raceRandom(round.match.seed));
    // Keep course generation local and bounded on long flights.
    for(let x=3;x<r.position;x+=3){
      w.x=x;w.course.extend(w);w.tunnel.discard(x-1.8);
      for(const list of [w.gates,w.rocks,w.items,w.rings,w.foes])
        while(list.length&&list[0].x<x-1.8)list.shift();
    }
  }
  const w=r.camera;
  w.setViewport(round.me.w.left,round.me.w.right);
  w.x=r.x;w.y=r.y;w.hp=r.hp;w.setRecord(r.distance);w.speed=state.v;w.time=round.ticks/RATE;
  w.course.extend(w);w.course.checkTreasure(w);
  if(cam?.length===6&&cam[0].length===15){
    const [motion,vy,recoil,back,fast,shield,fever,phoenix,gust,wave,suction,hoopStacks,stun,double,headwind]=cam[0];
    Object.assign(w,{vy,recoil,fast,shield,fever,phoenix,gust,wave,suction,hoopStacks,stun,double,headwind});
    syncRide(w,state,round.ticks);
    w.kickProfile={camera:recoil?back/recoil:0};
    w.motionTime=motion+(stun?0:clamp((round.ticks-state.tick)/RATE,0,.22));
    w.frozen=state.iced?stun:0;
    if(w.snapshot!==cam){
      w.snapshot=cam;
      const missing=(o,list)=>o.x>=state.x-1.5&&o.x<state.x+2.8&&!list.includes(Math.round(o.x*10000)/10000);
      w.rocks=w.rocks.filter(o=>!o.island||!missing(o,cam[1]));
      for(const o of w.foes)o.dead=missing(o,cam[2]);
      for(const o of w.items)o.taken=missing(o,cam[3]);
      w.snowballs=[];w.projectiles=[];
      const balls=cam[4],shots=cam[5];
      for(let j=0;j+2<balls.length;j+=3)w.snowballs.push({x:balls[j],y:balls[j+1],age:balls[j+2]});
      for(let j=0;j+3<shots.length;j+=4)w.projectiles.push({x:shots[j],y:shots[j+1],theta:shots[j+2],kind:'jet'});
    }
  }
  for(const g of w.gates)if(g.swing)g.shift=g.swing*Math.sin(g.phase+g.rate*w.motionTime);
  for(const e of w.foes)e.y=e.base+Math.sin(e.rate*w.motionTime+e.phase)*e.amplitude;
  return w;
}
