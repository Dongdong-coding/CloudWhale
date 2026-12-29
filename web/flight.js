'use strict';
class Flight {
  static step=1/120;
  static fuel=18;
  static feverTime=3.6;
  static pilotScale=.392*.80;
  static nose=.017*.80;
  static halfBody=.019*.80;
  static bodyRadius=.014*.80;
  static hoopRadius=.091;
  static hoopBody=.021;
  static hoopWidth=g=>g.train?.032:.055;
  static rimScale=2/3;
  static rimHalf=.0105*Flight.rimScale;
  static dropSpeed=.30;
  static releaseEase=1-Math.exp(-Flight.step/.046);
  static maxLevel=3;
  static boostGain=.48;
  static boostLimit=1.29;
  static impactPause=1;
  // Times are measured from contact. A damaging hit lingers briefly at full
  // extension before easing home. A protected bounce keeps its old timing.
  static damageKick={distance:.20,attack:.08,release:.16,duration:1.10,camera:.8};
  static lightKick={distance:.107,attack:.14,release:.14,duration:.56,camera:0};
  static skyKickRatio=.50;
  static maxSkyKick=Flight.damageKick.distance*Flight.damageKick.camera*Flight.skyKickRatio;
  static parallax=.012;
  static debrisLife=.43;
  constructor(random){
    this.unscored=0;this.heldX=null;
    this.x=this.time=this.vy=this.stars=this.sparks=0;
    this.invincible=this.bounce=this.shield=this.tap=0;
    this.recoil=this.kickFrom=this.kickDir=0;
    this.kickAt=-1;
    this.kickProfile=Flight.lightKick;
    this.breaks=[];
    this.fever=this.energy=this.feverCount=this.rubies=0;
    this.skillLevel=this.hoops=this.streak=this.bestStreak=this.bonus=0;
    this.stun=this.motionTime=this.frozen=this.gold=0;
    this.petal=this.revive=false;
    this.fast=false;
    this.hoopStacks=this.chests=0;
    this.announcementUntil=0;
    this.notice='';
    this.phoenix=this.recovery=this.kills=this.double=this.gust=this.headwind=0;
    this.host=this.rider=null;this.linkAt=0;this.sipProgress=0;this.soulGuard=0;
    this.hp=3;
    this.charge=true;
    this.speed=cruiseAt(0);
    this.y=.495;
    this.rising=this.launched=false;
    this.rocks=[];this.items=[];this.effects=[];this.gates=[];this.foes=[];
    this.course=new Course(random);
    this.rings=[];
    this.tunnel=new IceTunnel(this.course.last);
    this.contact=null;this.lastChip=-1;
    this.course.extend(this);
  }
  // Course coordinates still move while a ghost pursues a carrier.
  // The clock, record, bonuses and ranking use living flight only.
  get raceX(){return this.heldX??Math.max(0,this.x-this.unscored);}
  setRecord(value){
    this.unscored=Math.max(0,this.x-value);
    this.heldX=this.hp?null:value;
  }
  get meters(){return Math.floor(this.raceX*24);}
  releaseRider(){
    if(this.rider==null)return;
    this.soulGuard=Math.max(this.soulGuard,1.25);
    this.onShake?.();
  }
  // Distance never rewinds. On real damage the camera retreats as well as
  // the pilot. Keep contact coordinates aligned with the moving foreground.
  get recoiling(){return this.time-this.kickAt<this.kickProfile.duration;}
  get cameraBack(){return this.recoil*this.kickProfile.camera;}
  get viewX(){return this.x-this.cameraBack;}
  get pilotX(){return this.viewX-this.recoil;}
  get bodyX(){return this.pilotX+Flight.nose;}
  get skyX(){return this.x*Flight.parallax;}
  get points(){return this.meters+this.stars*5+this.kills*20+this.rubies*50+this.chests*100+this.bonus;}
  get multiplier(){return this.stun>0?0:this.speed/cruiseAt(0);}
  // Independent of the score streak. Each hoop adds speed until an unblocked hit.
  // Smaller increments at high counts keep the later turns playable.
  get hoopPower(){return this.hoopStacks/(this.hoopStacks+8);}
  startLift(){this.tap=.058;}
  guard(){
    if(!this.charge||this.shield>0||this.hp<=0||this.fever>0||this.stun>0)return false;
    this.charge=false;this.shield=5;this.sparks=0;this.releaseRider();
    return true;
  }
  message(label,seconds=1.15){this.notice=label;this.announcementUntil=this.time+seconds;}
  reward(amount){
    this.stars+=amount*(this.fever>0?2:1);
    if(!this.charge && (this.sparks+=amount)>=8)this.charge=true;
    this.addHeat(amount);
  }
  addHeat(amount){
    if(this.fever>0)return;
    this.energy+=amount;
    if(this.energy>=Flight.fuel){
      this.energy=0;
      this.fever=Flight.feverTime;
      this.feverCount++;
      this.bounce=0;
      this.message('피버!  무적 · 별 2배');
      this.sound('fever');
    }
  }
  take(item){
    if(item.taken||this.hp<=0||this.stun>0)return;
    item.taken=true;
    this.effects.push({x:item.x,y:item.y,at:this.time,kind:item.kind});
    // A map fragment is unique, even when double rewards are active.
    const units=this.double>0&&item.kind!=='treasure'?2:1;
    if(item.kind==='wing'){
      if(this.skillLevel<Flight.maxLevel){
        this.skillLevel=Math.min(Flight.maxLevel,this.skillLevel+units);
        this.sound('wing');
        this.message(this.skillLevel+'단계  '+this.hero.skills[this.skillLevel-1].name,.88);
      }
      return;
    }
    if(item.kind==='onigiri'){
      const heal=Math.min(3-this.hp,units),extra=(units-heal)*3;
      this.hp+=heal;
      this.sound('heal');
      this.message('주먹밥  ·  '+(heal?'생명 +'+heal:'생명 가득')+(extra?' · 별 +'+extra:''),.83);
      if(extra)this.reward(extra);
      return;
    }
    if(item.kind==='treasure'){
      this.chests++;
      this.sound('treasure');this.message('지도 조각 '+this.chests+'개  ·  +100점',1.2);
      return;
    }
    if(item.kind==='ruby'){
      const heal=this.rubies%3+units>=3;
      this.rubies+=units;
      if(heal)this.hp=Math.min(3,this.hp+1);
      this.message(heal?'보석 3개 · 생명 회복':'보석!  별 +'+(5*units));
      this.sound('ruby');this.reward(5*units);
      return;
    }
    this.reward(units*(this.gold>0?2:1));
  }
  checkHoops(){
    for(const g of this.rings){
      if(g.judged||this.bodyX<g.x)continue;
      g.judged=true;
      // Judge the pilot's body at the plane of this side-on hoop. The projected
      // sides are in front of and behind the pilot; only its top and bottom are solid.
      const dy=this.y-g.y;
      const separation=Math.abs(dy)-Flight.hoopRadius;
      const margin=Flight.rimHalf+Flight.hoopBody;
      if(separation>=-margin){
        this.streak=0;
        if(separation<=margin){
          g.struck=dy<0?-1:1;
          g.rimAt=this.time;
          const upper=dy<0;
          if(!this.hit(upper,true,'steel')&&!this.phoenix&&!this.fever&&!this.recovery){
            if(!this.recoiling)this.kick(upper);
            this.sound('ding');
          }
        }
        continue;
      }
      g.passed=true;
      g.passedAt=this.time;
      this.hoopStacks++;
      this.hoops++;
      this.bestStreak=Math.max(this.bestStreak,++this.streak);
      const boosted=this.fast;
      const pts=10*Math.min(5,this.streak)*(boosted?2:1);
      this.bonus+=pts;
      this.message('누적 가속 '+this.hoopStacks+'단  ·  +'+pts+'점',.83);
      this.sound('hoop');
    }
  }
  hit(upper,wall=false){
    if(wall)this.releaseRider();
    if(!this.hp||this.invincible>0||this.fever>0||this.phoenix>0)return false;
    const blocked=this.shield>0||this.petal;
    if(this.shield>0)this.shield=0;
    else if(this.petal)this.petal=false;
    else{
      --this.hp;
      this.streak=0;
      if(this.hoopStacks)this.message(this.skillLevel?'가속 · 스킬 초기화':'가속 초기화',.87);
      else if(this.skillLevel)this.message('피격!  스킬 초기화',.87);
      this.hoopStacks=0;
      this.skillLevel=0;
      this.stun=Flight.impactPause;
      this.speed=0;
      this.fast=false;
      if(!this.hp&&this.revive){
        this.revive=false;this.hp=2;this.recovery=2.5;
        this.sound('heal');this.message('부활!  생명 +2');
      }
    }
    this.invincible=1.62;this.bounce=.185;
    this.invincible=Math.max(this.invincible,this.recovery);
    this.vy=upper?.22:-.315;
    if(wall||!blocked)this.kick(upper,!blocked);
    return true;
  }
  kick(upper,damage=false){
    this.kickAt=this.time;
    this.kickProfile=damage?Flight.damageKick:Flight.lightKick;
    this.kickFrom=this.recoil;
    this.kickDir=upper?1:-1;
    this.vy=this.kickDir*.33;
    this.bounce=.145;
  }
  advanceImpact(){
    const age=this.time-this.kickAt,k=this.kickProfile;
    if(age>=k.duration&&!this.recoil&&!this.breaks.length)return;
    if(age<k.attack)this.recoil=k.distance-(k.distance-this.kickFrom)*(1-age/k.attack)**3;
    else{
      const t=clamp((age-k.release)/(k.duration-k.release),0,1);
      this.recoil=k.distance*(1-easeLane(t));
    }
    while(this.breaks.length&&this.time-this.breaks[0].at>=Flight.debrisLife)this.breaks.shift();
  }
  finishCrash(){
    // Give even the last hit time to play, without advancing the score or pickups.
    this.time+=Flight.step;
    this.advanceImpact();
    this.y=clamp(this.y+this.vy*Flight.step,.04,.96);
    this.vy*=.965;
    return !this.recoiling;
  }
  chipEdge(rock,upper,x,edge){
    this.releaseRider();
    if(rock?.island){
      this.destroy(rock,x,edge,true);
      this.hit(upper,true,'island');
      return;
    }
    // Keep one impact per approach. Resting against the same surface cannot
    // drain health or generate a rapid series of chips during a single frame.
    const body=rock||this.tunnel;
    if(this.contact===body&&this.contactUpper===upper&&this.time-this.contactTime<.075){
      this.contactTime=this.time;
      return;
    }
    this.contact=body;
    this.contactUpper=upper;
    this.contactTime=this.time;
    if(this.time-this.lastChip<.21)return;
    this.lastChip=this.time;
    const radius=rock?Math.min(.122,rock.w*.31):.118;
    const depth=rock?Math.min(.091,rock.h*.28):.079;
    if(rock)chipRock(rock,x,upper,radius,depth);
    else this.tunnel.chip(x,upper,radius,depth);
    this.breaks.push({rock,upper,at:this.time,x,y:edge,radius});
    if(this.invincible>0&&!this.phoenix&&!this.fever&&!this.recovery&&!this.recoiling)this.kick(upper);
    else this.hit(upper,true);
    this.sound('break');
  }
  collide(){
    const cx=this.bodyX;
    let penetration=0,rock=null,upper=false,edge,impactX,limit;
    // Resolve the deepest contact once. An overhang can meet the ceiling or
    // touch two body samples at once without causing duplicate damage or audio.
    for(let j=-1;j<=1;j++){
      const px=cx+Flight.halfBody*j,radius=j===0?Flight.bodyRadius:.0072;
      const seg=this.tunnel?.section(px);
      if(seg){
        const roof=this.tunnel.edge(seg,px,true),floor=this.tunnel.edge(seg,px,false);
        const above=roof+radius-this.y,below=this.y+radius-floor;
        if(Math.max(above,below)>penetration){
          upper=above>below;
          penetration=upper?above:below;
          rock=null;edge=upper?roof:floor;
          impactX=px;limit=upper?roof+radius:floor-radius;
        }
      }
      for(const r of this.rocks){
        if(px<r.x||px>=r.x+r.w)continue;
        const col=Math.floor((px-r.x)*36/r.w);
        const profile=SURFACES[r.type];
        if(profile.top[col]>=profile.bottom[col])continue;
        const y=r.y+wallShift(r);
        const top=y+rockEdge(r,col,false),bottom=y+rockEdge(r,col,true);
        const high=r.island?this.y>(top+bottom)/2:r.upper;
        const overlap=high?bottom+radius-this.y:this.y+radius-top;
        if(overlap<=penetration)continue;
        penetration=overlap;rock=r;upper=high;
        edge=upper?bottom:top;impactX=r.x+(col+.5)*r.w/36;
        limit=upper?bottom+radius:top-radius;
      }
    }
    if(penetration>1e-8){
      this.chipEdge(rock,upper,impactX,edge);
      if(!rock?.island&&!this.phoenix&&!this.fever&&!this.recovery){
        this.y=clamp(limit,.035,.965);
        this.vy=upper?Math.max(0,this.vy):Math.min(0,this.vy);
      }else if(!rock)this.y=limit;
    }
    if(this.hp<=0||this.stun>0)return;
    this.checkHoops();
    if(this.hp<=0||this.stun>0)return;
    for(const p of this.items){
      const dx=p.x-cx;
      if(p.taken||dx<-.091||dx>.091)continue;
      const dy=p.y-this.y;
      if(dx*dx+dy*dy*1.15<.0081)this.take(p);
    }
  }
  advance(up,boost){
    if(this.hp<=0)return;
    const dt=Flight.step;
    this.time+=dt;
    this.advanceImpact();
    if(this.stun>0){
      // Let the pilot, camera and loose chips move during the impact pause.
      this.stun=this.stun<=dt+1e-8?0:this.stun-dt;
      if(this.frozen){
        this.frozen=this.stun;
        if(!this.frozen)this.sound('thaw');
        return;
      }
      this.bounce=Math.max(0,this.bounce-dt);
      this.y=clamp(this.y+this.vy*dt,.04,.96);
      this.vy*=.926;
      return;
    }
    this.motionTime+=dt;
    const cruise=cruiseAt(this.x*24);
    const heavy=this.rider!=null;
    this.fast=boost=!!boost&&!heavy;
    // A carrier cannot clear the slowdown with boost or stacked hoops.
    const base=boost?Math.min(Flight.boostLimit-.09,cruise+Flight.boostGain):cruise;
    const push=Math.min(.45*cruise,Flight.boostLimit-base)*this.hoopPower;
    const target=heavy?cruise*.35:(base+push)*(this.headwind>0?.48:1);
    if(heavy||this.headwind>0)this.speed=Math.min(this.speed,target);
    const accel=boost&&this.speed<target?3.6:this.speed<cruise-.012?3.2:1.6;
    this.speed+=clamp(target-this.speed,-accel*dt,accel*dt);
    this.x+=this.speed*dt;
    this.course.checkTreasure(this);
    this.invincible=Math.max(0,this.invincible-dt);
    if(this.fever>0){
      this.fever=Math.max(0,this.fever-dt);
      if(this.fever===0)this.invincible=Math.max(this.invincible,.75);
    }else this.shield=Math.max(0,this.shield-dt);
    const rising=up||this.tap>0;
    this.tap=Math.max(0,this.tap-dt);
    if(this.bounce>0)this.bounce-=dt;
    else{
      if(rising&&!this.rising)this.vy=Math.min(this.vy,-.055);
      if(rising||this.meters>=32)this.launched=true;
      const vertical=rising?-.315:(this.launched?Flight.dropSpeed:0);
      const ease=rising?.0989248943:Flight.releaseEase;
      this.vy+=(vertical-this.vy)*ease;
    }
    this.rising=rising;
    this.y=clamp(this.y+this.vy*dt,.035,.965);
    for(const gate of this.gates){
      if(gate.swing)gate.shift=gate.swing*Math.sin(gate.phase+gate.rate*this.motionTime);
    }
    this.collide();
    this.tunnel?.discard(this.x-1.8);
    while(this.rings.length&&this.rings[0].x<this.x-1.2)this.rings.shift();
    while(this.rocks.length&&this.rocks[0].x+this.rocks[0].w<this.x-1.2)this.rocks.shift();
    while(this.gates.length&&this.gates[0].x<this.x-1.8)this.gates.shift();
    while(this.items.length&&this.items[0].x<this.x-1.8)this.items.shift();
    while(this.effects.length&&this.time-this.effects[0].at>.34)this.effects.shift();
    this.course.extend(this);
  }
}
