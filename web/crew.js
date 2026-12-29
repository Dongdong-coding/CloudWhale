'use strict';
function ability(name,icon,hint,cue){return {name,icon,hint,cue};}
const PILOTS=[
  {id:'fly',name:'동동',width:.345,anchor:[.516,.514,.509],skills:[
    ability('물대포','jet','전방의 가장 가까운 선수·작은 구조물·몬스터 중 하나 명중','water'),
    ability('흡수','vortex','화면에 보이는 모든 아이템을 한 번에 흡수','suck'),
    ability('물보라','waves','3초간 화면 속 상대 공격 · 몬스터와 작은 구조물 제거','waves')
  ]},
  {id:'falcon',name:'씽싱',width:.273,anchor:[.5,.482,.445],skills:[
    ability('두 배 보상','double','2초간 아이템 보상 2배 · 보물상자 제외','double'),
    ability('날개짓','gust','화면에 보이는 뒤쪽 선수에게 2초간 맞바람','gust'),
    ability('불사조','phoenix','3초간 3배 크기로 변신 · 무적과 접촉 공격','blaze')
  ]},
  {id:'bunny',name:'수수',width:.265,anchor:[.56,.507,.47],skills:[
    ability('꽃방패','petal','시간 제한 없이 피해 한 번 방어','guard'),
    ability('하트 날개','mend','생명 하나 회복 · 2.8초 무적','heal'),
    ability('부활','revive','마지막 생명을 잃으면 한 번 부활','heal')
  ]},
  {id:'panda',name:'자몽',width:.303,anchor:[.529,.515,.499],skills:[
    ability('별 자석','attract','5초간 별을 끌어당김','magnet'),
    ability('황금별','gold','6초간 별 획득 2배 · 피버 중 4배','ruby'),
    ability('보물 잔치','treasure','화면의 적을 보석으로 바꿔 수집','treasure')
  ]}
];
class SkyRace extends Flight {
  static foeScale=.85;
  constructor(hero,sound,random){
    super(random);
    this.hero=hero;
    this.sound=sound;
    this.projectiles=[];
    this.snowballs=[];
    this.nextVolley=0;
    this.pulls=[];
    this.rubble=[];
    this.magnet=this.suction=this.wave=this.fireHits=0;
    this.setViewport(.4,1.6);
  }
  setViewport(left,right){this.left=left;this.right=right;}
  pickupPulse(p){return .0024*Math.sin(p.x*19-this.time*3.1);}
  pickupVisible(p,pulse=this.pickupPulse(p)){
    const half=pickupWidth(p.kind,pulse)/2;
    return !p.taken&&p.x+half>=this.viewX-this.left&&p.x-half<=this.viewX+this.right&&
      p.y+pulse+half>=0&&p.y+pulse-half<=1;
  }
  wingsUp(e){return Math.floor(this.motionTime*6+e.phase)%2===0;}
  foeWidth(e){return SkyRace.foeScale*(e.imp?.131:this.wingsUp(e)?.145:.129);}
  visible(e){
    const r=this.foeWidth(e)*.5;
    return !e.dead&&e.x+r>=this.viewX-this.left&&e.x-r<=this.viewX+this.right;
  }
  hit(upper,wall=false,material=''){
    const blocked=this.shield>0||this.petal;
    if(!super.hit(upper,wall))return false;
    if(material!=='island')this.sound(material==='steel'?'ding':blocked?'block':material==='snow'?'iced':'hit');
    if(!wall||blocked)this.effects.push({kind:blocked?'charge':'pop',x:this.pilotX+.042,y:this.y,at:this.time});
    return true;
  }
  guard(){const used=super.guard();if(used)this.sound('guard');return used;}
  pop(e,kind){
    if(e.dead)return;
    e.dead=true;this.kills++;
    this.reward(2);
    this.sound('pop');
    this.effects.push({kind:kind==='jet'||kind==='waves'?'spray':'pop',x:e.x,y:e.y,at:this.time});
  }
  // Use the same per-column outlines as the body collision. Only damage a solid pixel.
  rockAt(x,y,pad){
    for(const r of this.rocks){
      if(x<r.x||x>=r.x+r.w)continue;
      const col=Math.min(35,Math.floor((x-r.x)*36/r.w));
      const mask=SURFACES[r.type],a=mask.top[col],b=mask.bottom[col];
      if(a>=b)continue;
      const top=r.y+wallShift(r);
      if(y+pad>=top+rockEdge(r,col,false)&&y-pad<=top+rockEdge(r,col,true))return r;
    }
    return null;
  }
  destroy(r,x,y,crash=false){
    const i=this.rocks.indexOf(r);
    if(i<0)return;
    this.rocks.splice(i,1);
    this.rubble.push({type:r.type,x:r.x,y:r.y+wallShift(r),w:r.w,h:r.h,at:this.time,crash});
    this.effects.push({kind:'spray',x,y,at:this.time});
    this.sound(crash?'crash':'break');
  }
  waterRivals(){
    return (this.rivals?.()||[]).filter(r=>!r.out&&!r.finish&&r.hp>0&&
      r.x+RIVAL_WIDTH/2>=this.viewX-this.left&&r.x-RIVAL_WIDTH/2<=this.viewX+this.right);
  }
  sweepWave(){
    for(const e of this.foes)if(this.visible(e))this.pop(e,'waves');
    for(let i=this.rocks.length-1;i>=0;i--){
      const r=this.rocks[i];
      if(r.island&&r.x+r.w>=this.viewX-this.left&&r.x<=this.viewX+this.right)
        this.destroy(r,r.x+r.w/2,r.y+wallShift(r)+r.h/2,true);
    }
  }
  waterCast(power,targets){
    this.onCast?.(power,{slots:targets.map(r=>r.slot),left:this.left,right:this.right});
  }
  fire(kind,x,y,theta,v,life,target=null){
    this.projectiles.push({kind,x,y,theta,v,life,target});
  }
  cannon(){
    const x=this.pilotX,y=this.y;
    let best=Infinity,goal=null;
    function consider(type,body,px,py){
      if(px<x)return;
      const d=(px-x)**2+(py-y)**2;
      if(d>=best)return;
      best=d;goal={type,body,x:px,y:py};
    }
    for(const r of this.waterRivals())consider('pilot',r,r.x,r.y);
    for(const e of this.foes)if(this.visible(e))consider('foe',e,e.x,e.y);
    for(const r of this.rocks)if(r.island&&r.x<=this.viewX+this.right)
      consider('island',r,r.x+r.w/2,r.y+wallShift(r)+r.h/2);
    // Lock exactly once. Even a miss is a visual shot, never a second hit test.
    if(goal?.type==='pilot')this.waterCast('jet',[goal.body]);
    this.fire('jet',x,y,goal?Math.atan2(goal.y-y,goal.x-x):0,3.8,2.4,goal);
  }
  collectFrom(p){
    this.pulls.push({kind:p.kind,x:p.x,y:p.y,at:this.time});
    this.take(p);
  }
  useSkill(){
    if(!this.hp||this.stun>0)return false;
    if(!this.skillLevel){this.message('날개를 모아 주세요',.83);return false;}
    const level=this.skillLevel,s=this.hero.skills[level-1];
    if((s.icon==='petal'&&this.petal)||(s.icon==='revive'&&this.revive)){
      this.message(s.name+' 준비 완료',.85);return false;
    }
    this.skillLevel=0;
    this.sound(s.cue);

    this.message(s.name+'!',.82);
    const x=this.pilotX,y=this.y;
    switch(s.icon){
      case 'vortex':
        this.suction=.48;
        for(const p of this.items)if(this.pickupVisible(p))this.collectFrom(p);
        break;
      case 'jet':this.cannon();break;
      case 'waves':
        this.wave=WAVE_TICKS/RATE;
        this.waterCast('waves',this.waterRivals());
        this.sweepWave();
        break;
      case 'double':
        this.double=2;break;
      case 'gust':{
        this.gust=.84;
        const left=this.left+this.pilotX-this.viewX;
        const slots=(this.rivals?.()||[]).filter(o=>inDraft(x,left,o)).map(o=>o.slot);
        this.onCast?.('gust',{slots,left});
        break;
      }
      case 'phoenix':
        this.phoenix=PHOENIX_TICKS/RATE;this.releaseRider();this.fireHits=0;this.bounce=this.headwind=0;
        this.onCast?.('phoenix');break;
      case 'petal':this.petal=true;this.releaseRider();break;
      case 'mend':
        this.hp=Math.min(3,this.hp+1);
        this.invincible=Math.max(this.invincible,2.8);this.recovery=2.8;
        this.effects.push({x,y,kind:'mend',at:this.time});break;
      case 'revive':this.revive=true;break;
      case 'attract':this.magnet=5;break;
      case 'gold':this.gold=6;break;
      case 'treasure':{
        let count=0;
        for(const e of this.foes)if(this.visible(e)){
          ++count;this.pop(e,'treasure');this.collectFrom({kind:'ruby',x:e.x,y:e.y});
        }
        if(!count)this.collectFrom({kind:'ruby',x:x+.32,y:y-.1});
        break;
      }
    }
    return true;
  }
  inPatrol(x,y){
    for(const f of this.foes){
      if(!f.dead&&Math.abs(f.x-x)<.205&&Math.abs(f.base-y)<.19+f.amplitude)return true;
    }
    return false;
  }
  stepShots(dt){
    for(let i=this.projectiles.length-1;i>=0;i--){
      const b=this.projectiles[i];
      b.life-=dt;
      const g=b.target;
      if(g){
        if(g.type==='foe'){g.x=g.body.x;g.y=g.body.y;}
        if(g.type==='island')g.y=g.body.y+wallShift(g.body)+g.body.h/2;
        b.theta=Math.atan2(g.y-b.y,g.x-b.x);
        if(Math.hypot(g.x-b.x,g.y-b.y)<=.048+b.v*dt){
          if(g.type==='foe')this.pop(g.body,'jet');
          else if(g.type==='island')this.destroy(g.body,g.x,g.y,true);
          else this.effects.push({kind:'spray',x:g.x,y:g.y,at:this.time});
          this.projectiles.splice(i,1);continue;
        }
      }
      b.x+=Math.cos(b.theta)*b.v*dt;b.y+=Math.sin(b.theta)*b.v*dt;
      if(b.life<=0||b.x-this.viewX>this.right+.12||b.y<-.16||b.y>1.15)this.projectiles.splice(i,1);
    }
  }
  // Lock the aim when a golem starts its throwing motion.
  stepIce(dt){
    for(const e of this.foes){
      if(!e.imp||e.dead||e.fired)continue;
      const dx=e.x-this.pilotX;
      if(dx<.32||dx>Math.min(1.36,this.right-.09))continue;
      if(!e.casting){
        if(this.motionTime<this.nextVolley)continue;
        e.casting=this.motionTime;
        e.aim=this.y;
        this.nextVolley=this.motionTime+2.9;
        this.sound('windup');
      }
      if(this.motionTime-e.casting<.25)continue;
      e.fired=true;e.casting=0;
      const vx=-.64,eta=Math.max(.22,(dx-.06)/(this.speed-vx));
      this.snowballs.push({x:e.x-.056,y:e.y,vx,vy:clamp((e.aim-e.y)/eta,-.78,.78),age:0});
      this.sound('throw');
    }
    for(let i=this.snowballs.length-1;i>=0;i--){
      const b=this.snowballs[i];
      b.x+=b.vx*dt;b.y+=b.vy*dt;b.age+=dt;
      const seg=this.tunnel?.section(b.x);
      const solid=seg&&(b.y-.02<this.tunnel.edge(seg,b.x,true)||b.y+.02>this.tunnel.edge(seg,b.x,false));
      const contact=(b.x-this.bodyX)**2+(b.y-this.y)**2<.043**2;
      if(solid||this.rockAt(b.x,b.y,.018)||contact||b.x<this.pilotX-.24||b.age>2.5){
        this.snowballs.splice(i,1);
        if(solid||contact)this.effects.push({kind:'spray',at:this.time,x:b.x,y:b.y});
        if(!contact||solid)continue;
        const protectedHit=this.shield>0||this.petal;
        if(this.hit(b.y<this.y,true,'snow')&&!protectedHit){
          this.stun=this.frozen=1.5;
          this.vy=this.bounce=this.tap=0;
          this.message('빙결!',1.5);
        }
      }
    }
  }
  advance(up,fast){
    if(this.wave&&this.hp)this.sweepWave();
    this.movePilot(up,fast);
    if(!this.hp)this.wave=0;
    for(const k of TIMERS)if(this[k]>0)this[k]=this[k]<=Flight.step+1e-8?0:this[k]-Flight.step;
  }
  movePilot(up,fast){
    if(this.hp<=0)return;
    if(this.stun>0){super.advance(up,fast);return;}
    const dt=Flight.step;
    while(this.rubble.length&&this.time-this.rubble[0].at>=.49)this.rubble.shift();
    while(this.pulls.length&&this.time-this.pulls[0].at>=.28)this.pulls.shift();
    const previous=this.stars,charged=this.charge;
    if(this.magnet>0||this.fever>0||this.pulling){
      this.pulling=false;
      for(const p of this.items){
        if(p.taken||p.kind!=='star')continue;
        // Stars already in flight finish the trip when a temporary magnet expires.
        if(!p.pulling){
          const reach=this.magnet>0?1.12:this.fever>0?.47:0;
          if(!reach||p.x-this.pilotX>reach||p.x<this.pilotX-.5)continue;
          p.pulling=true;
        }
        this.pulling=true;
        const nextX=p.x+(this.bodyX-p.x)*.064;
        const nextY=p.y+(this.y-p.y)*.067;
        if(this.inPatrol(nextX,nextY)){this.take(p);continue;}
        p.x=nextX;p.y=nextY;
      }
    }
    super.advance(up,fast);
    if(this.hp<=0||this.stun>0)return;
    if(this.stars>previous)this.sound('star');
    if(!charged&&this.charge)this.sound('ready');
    for(const e of this.foes)e.y=e.base+Math.sin(e.rate*this.motionTime+e.phase)*e.amplitude;
    this.stepShots(dt);
    this.stepIce(dt);
    if(!this.hp||this.stun>0)return;
    for(const e of this.foes){
      if(e.dead||Math.abs(e.x-this.bodyX)>.186)continue;
      if((e.x-this.bodyX)**2+(e.y-this.y)**2>(this.phoenix>0?.032:(.047*SkyRace.foeScale+Flight.bodyRadius)**2))continue;
      if(this.phoenix>0||this.fever>0)this.pop(e,'wind');
      else if(this.invincible<=0){this.releaseRider();this.hit(this.y>e.y);e.dead=true;}
    }
    while(this.foes.length&&(this.foes[0].x<this.viewX-this.left-.13||this.foes[0].dead))this.foes.shift();
  }
}
const TIMERS=['double','phoenix','headwind','gust','magnet','recovery','gold','suction','wave'];
