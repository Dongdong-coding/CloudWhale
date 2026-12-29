'use strict';
(() => {
  const $=id=>document.getElementById(id);
  if(location.protocol!=='file:') $('install').href='app.webmanifest';
  const art={};
  // Version the changed textures for phones still controlled by an older service worker.
  const artURL=id=>'art/'+id+'.webp?v=18';
  const canvas=$('flight'), ctx=canvas.getContext('2d',{alpha:true});
  const meter=$('numbers'), distance=$('distance').querySelector('b'), audio=$('music');
  const stock=Array.from($('stock').children);
  const pads=[$('boost'),$('guard'),$('up'),$('skill')];
  const input=new Map();
  const assets='cave crystals headwind caveTop caveBase caveIsle ruby onigiri heart golem falcon0 falcon1 falcon2 bunny0 bunny1 bunny2 panda0 panda1 panda2 batUp batDown pop wind heal spray fly0 fly1 fly2 star charge wing vortex jet waves ghost0 ghost1 ghost2 firebird0 firebird1 firebird2 double gust phoenix petal mend revive attract gold treasure'.split(' ');
  const storage={
    get(k){try{return localStorage.getItem('cloudwhale.'+k);}catch{return null;}},
    set(k,v){try{localStorage.setItem('cloudwhale.'+k,String(v));}catch{}}
  };
  let playMusic=storage.get('sound')!=='off', best=+storage.get('best')||0;
  let bestPoints=+storage.get('bestPoints')||0;
  const fx=new SkyEffects();
  fx.set(playMusic);
  const cue=id=>fx.play(id);
  let selected=PILOTS.find(p=>p.id===storage.get('pilot'))||PILOTS[0];
  let oldCharge=-1;
  function select(hero){
    selected=hero;
    storage.set('pilot',hero.id);
    for(const button of $('crew').children)button.setAttribute('aria-pressed',String(button.dataset.pilot===hero.id));
    $('ability').replaceChildren();
    hero.skills.forEach((s,i)=>{
      const tag=document.createElement('span');
      tag.innerHTML='<b>'+(i+1)+'</b><img alt="" src="'+artURL(s.icon)+'">'+s.name;
      tag.title=s.hint;
      $('ability').appendChild(tag);
      stock[i].innerHTML='<img alt="" src="'+artURL(s.icon)+'">';
    });
  }
  for(const hero of PILOTS){
    const button=document.createElement('button');
    button.className='pilot';button.dataset.pilot=hero.id;
    button.setAttribute('aria-label',hero.name+' · '+hero.skills.map(s=>s.name).join(' · '));
    button.innerHTML='<span class="portrait"><img alt="" src="'+artURL(hero.id+'1')+'"></span><strong>'+hero.name+'</strong>';
    button.addEventListener('click',()=>{fx.unlock();select(hero);cue('select');});
    $('crew').appendChild(button);
  }
  select(selected);
  let round,match=newMatch(1);
  let phase='loading', world=new SkyRace(selected,cue), last=0, remainder=0;
  let pixelRatio=1,frame=0, W=0,H=0,S=0,Y=0,X=0,quality=1,steelHoop,trainHoop,vitality;
  let up=false, fast=false, dirty=true;
  let oldHP=-1,oldScore=-1,oldStars=-1,oldGuard='';
  // Read the fixed HUD bounds only at launch / resize, never in the animation loop.
  const leftHUD=['skill','heat','boost','guard','score'].map(id=>({node:$(id)}));
  function measureHUD(){
    const box=canvas.getBoundingClientRect();
    for(const slot of leftHUD){
      const b=slot.node.getBoundingClientRect();
      slot.right=(b.right-box.left)*W/box.width;
      slot.top=(b.top-box.top)*H/box.height;
      slot.bottom=(b.bottom-box.top)*H/box.height;
    }
  }
  function revealPilot(x,y,w){
    for(const slot of leftHUD){
      const overlap=phase==='playing'&&x-w*.5<slot.right&&y+w*.42>slot.top&&y-w*.46<slot.bottom;
      if(overlap!==slot.dim){
        slot.dim=overlap;
        slot.node.classList.toggle('behind',overlap);
      }
    }
  }
  // The view extents are also used by instant screen-wide abilities.
  function resize(){
    const w=canvas.clientWidth,h=canvas.clientHeight;
    if(!w||!h) return;
    const ratio=Math.min(window.devicePixelRatio||1,2,Math.sqrt(1480000/(w*h)))*quality;
    pixelRatio=ratio;W=Math.round(w*ratio);H=Math.round(h*ratio);
    if(canvas.width!==W)canvas.width=W;
    if(canvas.height!==H)canvas.height=H;
    const scale=Math.min(H,W/1.53);
    if(S!==scale){
      steelHoop=makeSteelHoop(scale);trainHoop=makeSteelHoop(scale,true);
      vitality=makeVitality(scale);
    }
    S=scale;
    Y=Math.round((H-S)*.435);
    X=Math.round(W*.20);
    if(round)round.setViewport(X/S,(W-X)/S);else world.setViewport(X/S,(W-X)/S);
    oldPan=-1;
    ctx.imageSmoothingEnabled=true;
    ctx.imageSmoothingQuality='medium';
    dirty=true;
    if(phase==='playing')measureHUD();
    if(phase!=='loading')draw();
  }
  function sprite(id,x,y,w){
    const im=art[id],h=w*im.height/im.width;
    ctx.drawImage(im,x-w/2,y-h/2,w,h);
  }
  let oldPan=-1;
  function background(idle){
    const sky=art.cave;
    // Keep a single slow panorama through every lap. The center of the
    // waterfall remains visible even as the opening narrows.
    const extent=.21,gutter=(Flight.maxSkyKick*S+2)/W;
    const pan=idle?0:world.skyX*S/W;
    // Separate the brief kick from the very slow panorama. The spare strip
    // keeps the left edge covered even during a hit at the end of the pan.
    const back=idle?0:world.cameraBack*Flight.skyKickRatio*S/W;
    const local=gutter+extent-Math.abs((pan+extent*.52)%(extent*2)-extent)-back;
    if(local===oldPan&&!dirty)return;
    if(dirty||oldPan<0){
      sky.style.width=(100*(1+extent+gutter))+'%';
      // On tall phones keep the waterfall in the visible tunnel. The
      // surrounding rock covers the rest of the screen while racing.
      sky.style.height=(idle?100:100*S/H)+'%';
      sky.style.top=(idle?0:100*Y/H)+'%';
    }
    sky.style.transform='translate3d('+(-100*local/(1+extent+gutter))+'%,0,0)';
    oldPan=local;
  }
  function player(offset){
    const t=world.motionTime;
    const host=world.host==null?null:round.others.find(o=>o.index===world.host&&o.hp&&!o.out);
    const riding=!!host||world.rider!=null;
    const y=Y+(host?host.y:world.y)*S;
    const x=X-world.recoil*S+(host?.021:0)*S;
    const tilt=world.vy*.51+world.kickDir*world.recoil*1.95;
    const rushing=world.hoopStacks>0;
    const boosted=(watching||fast)&&world.fast&&world.hp>0&&!world.stun;
    const w=S*(world.phoenix?PHOENIX_WIDTH:world.hp?world.hero.width*Flight.pilotScale:GHOST_WIDTH);
    revealPilot(x,y,w);
    drawStardust(ctx,world,trail,offset,Y,S);
    if(rushing)drawSlipstream(ctx,world,x,y,S);
    if(world.hp||world.headwind)drawBuffs(ctx,world,x,y,S,sprite);
    if(world.magnet>0)sprite('attract',x-S*.092,y-.027*S,.058*S);
    if(world.recovery>0)sprite('heal',x-S*.046,y-.059*S,.066*S);
    if(world.hp&&world.fever>0){
      const phase=t*2.6;
      for(let j=0;j<4;j++){
        const a=phase+Math.PI*j/2;
        sprite('star',x+Math.cos(a)*.075*S,y+Math.sin(a)*.059*S,.024*S);
      }
    }
    ctx.globalAlpha=world.hp && world.invincible>0 && !world.recovery && !world.phoenix && world.recoil<.06 && Math.floor(world.time*10)%2?.55:1;
    ctx.save();
    ctx.translate(x,y);ctx.rotate(riding?0:world.phoenix?tilt*.4:tilt);
    let belly;
    if(host){
      sprite(host.id+'1',0,0,RIVAL_WIDTH*S);belly=.032*S;
    }else if(!world.hp){
      ghostPilot(ctx,sprite,0,0,S,world.time);belly=.027*S;
    }else if(world.phoenix){
      belly=drawFirebird(ctx,art,0,0,S,t);
    }else if(boosted){
      belly=drawBoostPilot(ctx,art.headwind,world.hero,w,world.time);
    }else{
      const f=Math.floor(t*(rushing?11:7))%4;
      const which=f===0?0:f===2?2:1;
      const im=art[world.hero.id+which],h=w*im.height/im.width;
      ctx.drawImage(im,-w*.5,-h*world.hero.anchor[which],w,h);
      belly=h*(1-world.hero.anchor[which]);
    }
    ctx.restore();
    ctx.globalAlpha=1;
    if(world.frozen)drawFrozen(ctx,world,x,y,S);
    // Complete the hoop in front of the pilot, keeping the health bar readable.
    for(const g of world.rings)hoop(g,offset,true);
    const below=Math.min(H-S*.029,y+belly+.021*S);
    if(world.hp||host)drawVitality(ctx,host||world,x,below,S,sprite,vitality);
    if(riding)drawSip(ctx,sprite,x,y,S,world.sipProgress,below);
    const name=watching?.label||((round.online||match.nick)?round.label:world.hero.name);
    const font=Math.max(10*pixelRatio,Math.round(S*.034));
    ctx.save();
    ctx.textAlign='center';ctx.font='bold '+font+'px system-ui';ctx.lineJoin='round';
    ctx.lineWidth=Math.max(2,font*.24);ctx.strokeStyle='#0a224f';ctx.fillStyle=world.hp?'#fff4a4':'#acfcff';
    const labelX=Math.max(ctx.measureText(name).width/2+3,x),py=Math.max(font+1,y-S*(world.phoenix?.121:riding?.115:world.hp?.057:.055));
    ctx.strokeText(name,labelX,py);ctx.fillText(name,labelX,py);ctx.restore();
    if(world.shield>0){
      ctx.globalAlpha=world.shield<1?.68+.32*Math.sin(18*t):1;
      sprite('charge',x+.077*S,y-.035*S,S*.058);
      ctx.globalAlpha=1;
    }
  }
  function hoop(g,offset,front){
    const x=offset+S*g.x,y=Y+S*g.y;
    if(x<-.14*S||x>W+.1*S)return;
    drawSteelHoop(ctx,g.train?trainHoop:steelHoop,g,x,y,S,world.time,front);
  }
  let watching=null;
  function draw(){
    const view=phase==='playing'?round?.watch:null;
    if(view!==watching){
      watching=view;trail=[];oldPan=-1;
      $('watch').hidden=!watching;
      if(view){
        $('watchPic').src=artURL(view.id+'1');
        $('watchName').textContent=view.label;
      }
    }
    const own=world;
    if(watching)world=spectatorWorld(round,watching);
    try{drawScene();}finally{world=own;}
    if(round&&phase!=='ready'&&phase!=='lobby')hud();
  }
  function drawScene(){
    const idle=phase==='ready'||phase==='lobby';
    ctx.clearRect(0,0,W,H);
    background(idle);
    if(idle)return;
    const offset=X-world.viewX*S;
    for(const r of world.rocks){
      const x=offset+r.x*S;
      if(x>W||x+r.w*S<0) continue;
      drawIceRock(ctx,r,x,Y+(r.y+wallShift(r))*S,S,art);
    }
    drawIceTunnel(ctx,world.tunnel,offset,W,H,Y,S,art.crystals);
    for(const r of world.breaks)drawIceShards(ctx,r,offset,Y,S,world.time,sprite);
    for(const r of world.rubble)drawRubble(ctx,r,offset,Y,S,world.time,art);
    if(world.hp&&round?.goal!=null)drawFinish(ctx,world,offset,Y,S,W,round.goal+world.unscored);
    if(round)drawRivals(ctx,round,offset,Y,S,W,sprite,world,watching,art);
    for(const g of world.rings)hoop(g,offset,false);
    for(const p of world.items){
      const pulse=world.pickupPulse(p);
      if(!world.pickupVisible(p,pulse))continue;
      const x=offset+p.x*S;
      const size=pickupWidth(p.kind,pulse);
      const y=Y+S*(p.y+pulse);
      if(p.kind==='treasure')drawTreasure(ctx,sprite,x,y,size*S,world.time-p.spawnAt);
      else sprite(p.kind,x,y,size*S);
    }
    for(const e of world.foes){
      if(e.dead)continue;
      const x=offset+e.x*S;
      if(x>W+.12*S)continue;
      if(x<-.12*S)continue;
      const w=world.foeWidth(e),y=Y+e.y*S;
      if(e.imp){
        ctx.save();ctx.translate(x,y);ctx.rotate(.095*Math.cos(world.motionTime*e.rate+e.phase));
        sprite('golem',0,0,w*S);ctx.restore();
        if(e.casting&&!e.fired){
          const age=world.motionTime-e.casting;
          drawIceBall(ctx,x-w*S*.44,y-.021*S,S*(.039+Math.min(.25,age)*.15),age);
        }
      }else sprite(world.wingsUp(e)?'batUp':'batDown',x,y,w*S);
    }
    drawIceAttack(ctx,world,offset,Y,S);
    drawPowers(ctx,world,offset,Y,S,sprite);
    for(const b of world.projectiles){
      ctx.save();
      ctx.translate(offset+b.x*S,Y+b.y*S);ctx.rotate(b.theta);
      sprite(b.kind,0,0,S*(b.kind==='jet'?.19:.122));ctx.restore();
    }
    for(const burst of world.effects){
      const t=(world.time-burst.at)/.34;
      ctx.globalAlpha=Math.max(0,1-t);
      if((burst.kind==='star'||burst.kind==='charge')&&world.inPatrol(burst.x,burst.y-t*.15))continue;
      const impact=burst.kind==='spray'||burst.kind==='pop';
      const scale=PICKUP_WIDTH[burst.kind]?PICKUP_SCALE:1;
      sprite(burst.kind,offset+burst.x*S,Y+(burst.y-t*(impact?.046:.15))*S,S*(impact?.135+t*.134:(.039+t*.012)*scale));
    }
    ctx.globalAlpha=1;
    player(offset);
  }
  const timer=$('clock'),timerText=timer.querySelector('b'),signal=$('signal');
  const lane=$('lane').querySelector('i'),markers=$('markers'),iceText=$('frozen');
  let clockSecond,previousLight,trackTick,trail=[],pins=[];
  const chase=$('chase'),secondsLeft=$('seconds'),gapText=$('chaseGap');
  const meters=n=>Math.floor(n).toLocaleString('ko-KR')+' m';
  function setRaceHud(){
    trail=[];previousLight=null;clockSecond=trackTick=-1;
    round.previous=PlayerBook.best??best;
    $('toBest').hidden=!round.previous;
    $('distance').classList.remove('record');
    markers.replaceChildren();
    pins=[...round.others,{id:world.hero.id}].map((r,i)=>{
      const pin=document.createElement('img');
      pin.src=artURL('mini-'+r.id+'1');pin.alt='';
      pin.className=i===round.others.length?'mine':'';
      markers.append(pin);return pin;
    });
  }
  function chaseHud(seconds){
    const show=round.goal!=null&&phase==='playing'&&seconds>0;
    if(chase.hidden===show){
      chase.hidden=!show;
      document.body.classList.toggle('chasing',show);
    }
    const finished=show&&!!round.me.finish;
    if(document.body.classList.contains('finished')!==finished){
      document.body.classList.toggle('finished',finished);
      if(finished)clearInputs();
    }
    if(!show)return;
    const title=round.winner?'1등 확정':finished?'도착 성공':'추가 시간';
    if($('chaseTitle').textContent!==title)$('chaseTitle').textContent=title;
    if(secondsLeft.textContent!==String(seconds)){
      secondsLeft.textContent=seconds;
      secondsLeft.dataset.pulse=seconds%2;
    }
    const gap=Math.max(0,round.goal-(watching?.distance??world.raceX));
    const msg=watching?'남은 거리 '+meters(Math.ceil(24*gap)):finished?'1등 기록 '+meters(24*round.goal):'1등까지 '+meters(Math.ceil(24*gap));
    if(msg!==gapText.textContent)gapText.textContent=msg;
    if(watching){
      const only=round.others.filter(o=>!o.out&&!o.finish).length<2;
      $('prevPilot').hidden=$('nextPilot').hidden=only;
    }
  }
  function raceHud(){
    if(!round)return;
    const light=round.lamp;
    if(light!==previousLight){
      previousLight=light;
      signal.hidden=!light;
      signal.dataset.light=light;
      signal.querySelector('b').textContent=light==='green'?'출발!':round.label+' · 준비';
    }
    const seconds=Math.ceil(round.remaining);
    chaseHud(seconds);
    if(clockSecond!==seconds){
      clockSecond=seconds;
      timerText.textContent=Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0');
      timer.classList.toggle('urgent',seconds<=10);
    }
    const state=match.fails?'연결 중…':round.online&&round.ticks>=END_TICKS?'순위 확인 중…':
      round.online&&round.ticks===ROUND_TICKS&&round.goal==null?'최장 거리 확인 중…':round.me.finish?'':
      world.host!=null?'흡혈 중  ·  환생까지 '+Math.max(0,2-2*world.sipProgress).toFixed(1)+'초':
      world.rider!=null?'유령이 매달렸어!  ·  '+(world.charge&&!world.fever?'실드로 떼기':'가속 불가'):
      world.frozen?'빙결 '+world.frozen.toFixed(1)+'초':
      world.phoenix?'불사조  ·  무적 '+(Math.ceil(world.phoenix*10-1e-8)/10).toFixed(1)+'초':
      world.wave?'물보라  ·  '+(Math.ceil(world.wave*10-1e-8)/10).toFixed(1)+'초':
      world.headwind?'맞바람  ·  '+world.headwind.toFixed(1)+'초':
      !world.hp?'유령  ·  기록 정지  ·  2초 흡혈로 환생':
      world.double?'보물 제외 ×2  ·  '+world.double.toFixed(1)+'초':'';
    const kind=world.host!=null||world.rider!=null?'sip':world.phoenix?'flame':world.double?'bonus':'';
    if(iceText.dataset.kind!==kind)iceText.dataset.kind=kind;
    const locked=world.rider!=null||world.host!=null;
    if($('boost').disabled!==locked)$('boost').disabled=locked;
    iceText.hidden=!state;
    if(state!==iceText.textContent)iceText.textContent=state;
    if(!dirty&&round.ticks-trackTick<12&&!round.done)return;
    trackTick=round.ticks;
    const leader=round.others.reduce((x,o)=>o.out?x:Math.max(x,o.distance),world.raceX);
    const goal=Math.max(.001,round.goal??leader);
    lane.style.transform='scaleX('+Math.min(1,world.raceX/goal)+')';
    $('estimate').textContent=round.goal!=null?'1등 '+meters(round.goal*24):
      round.rank===1?'선두 '+meters(world.meters):'선두와 '+meters(Math.ceil((leader-world.raceX)*24));
    $('rank').textContent=round.online?(match.index+1)+'P · '+round.rank+'위':round.rank+'위';
    for(let i=0;i<pins.length;i++){
      const x=round.others[i]?.distance??world.raceX;
      pins[i].hidden=!!round.others[i]?.out;
      pins[i].style.left=Math.min(100,100*x/goal)+'%';
    }
  }
  const heat=$('heat'),heatText=heat.querySelector('b'),heatFill=heat.querySelector('i');
  const notice=$('notice'),mapCount=$('loot').querySelector('b');
  const stacks=$('rings'),stackCount=stacks.querySelector('b');
  let lastMeter=-1,lastPace='',lastFuel=-1,lastMap=-1,lastNotice='',lastStacks=-1;
  function courseHud(){
    if(dirty||world.hoopStacks!==lastStacks){
      lastStacks=world.hoopStacks;
      stackCount.textContent=lastStacks;
      stacks.setAttribute('aria-label','고리 가속 '+lastStacks+'단');
      $('pace').classList.toggle('rush',lastStacks>0);
    }
    if(dirty||lastMeter!==world.meters||world.rider!=null||world.host!=null||(lastPace==='×0.00')!==(world.stun>0)){
      lastMeter=world.meters;
      const pace='×'+world.multiplier.toFixed(2);
      if(pace!==lastPace){$('pace').textContent=lastPace=pace;}
    }
    if(dirty||lastMap!==world.chests){lastMap=world.chests;mapCount.textContent=lastMap;}
    const blazing=world.fever>0;
    const value=blazing?-Math.ceil(world.fever*10):world.energy;
    if(dirty||lastFuel!==value){
      lastFuel=value;
      heat.classList.toggle('hot',blazing);
      const amount=blazing?world.fever/Flight.feverTime:world.energy/Flight.fuel;
      heatFill.style.transform='scaleX('+amount+')';
      heatText.textContent=blazing?'피버 '+(-value/10).toFixed(1):'피버 '+value+'/'+Flight.fuel;
      heat.setAttribute('aria-valuenow',String(Math.round(amount*Flight.fuel)));
      heat.setAttribute('aria-valuetext',heatText.textContent);
    }
    const msg=world.time<world.announcementUntil?world.notice:'';
    if(dirty||lastNotice!==msg)notice.textContent=lastNotice=msg;
  }
  function hud(){
    courseHud();raceHud();
    if(dirty||oldHP!==world.hp){
      $('life').setAttribute('aria-valuenow',String(world.hp));
      $('life').setAttribute('aria-valuetext','생명 '+world.hp+'개');
      oldHP=world.hp;
    }
    if(dirty||world.meters!==oldScore||world.stars!==oldStars){
      if(dirty||oldScore!==world.meters){
        const value=round.me.mark?Math.floor(round.me.mark.x*24):world.meters;
        distance.textContent=value.toLocaleString('ko-KR');
        if(round.previous){
          const ahead=value>round.previous;
          $('distance').classList.toggle('record',ahead);
          $('toBest').textContent=ahead?'신기록  +'+meters(value-round.previous):'최고 '+meters(round.previous);
        }
      }
      if(dirty||oldStars!==world.stars)meter.textContent=world.stars;
      oldScore=world.meters;oldStars=world.stars;
    }
    const guard=world.shield>0?'lit':world.fever>0?'locked':world.charge?'':'empty';
    if(dirty||guard!==oldGuard){
      $('guard').classList.toggle('lit',guard==='lit');
      $('guard').classList.toggle('empty',guard==='empty'||guard==='locked');
      $('guard').setAttribute('aria-label',guard==='lit'?'방어막 작동 중':guard==='locked'?'피버 무적 중':guard==='empty'?'별을 모아 방어막 충전':'방어막 사용');
      oldGuard=guard;
    }
    if(dirty||oldCharge!==world.skillLevel){
      const level=oldCharge=world.skillLevel,skill=$('skill');
      const ability=world.hero.skills[level-1];
      stock.forEach((slot,i)=>{
        slot.classList.toggle('earned',i<level);
        slot.classList.toggle('selected',i===level-1);
      });
      $('stock').setAttribute('aria-label','스킬 날개 '+level+'개');
      skill.querySelector('b').textContent=ability?ability.name+' · '+level+'단계':'아이템  0/3';
      skill.dataset.rank=String(level);
      skill.setAttribute('aria-label',ability?'아이템 사용 · '+level+'단계 '+ability.name+' · '+ability.hint:'아이템 사용 · 날개를 모으세요');
    }
    dirty=false;
  }
  function music(){
    $('sound').setAttribute('aria-pressed',String(playMusic));
    $('sound').setAttribute('aria-label',playMusic?'소리 끄기':'소리 켜기');
    boostAudio();
    if(phase==='playing' && playMusic && !document.hidden){
      audio.play().catch(()=>{ /* iOS can require the next direct gesture after interruptions. */ });
    }else audio.pause();
  }
  function boostAudio(){
    fx.setBoost(fast&&phase==='playing'&&!round.ready&&!round.me.finish&&!world.stun&&world.rider==null&&world.hp>0&&!document.hidden);
  }
  function controls(){
    let lift=false,boost=false;
    for(const value of input.values()){
      if(value==='up')lift=true;
      if(value==='boost')boost=true;
    }
    if(lift&&!up&&!world.stun)world.startLift();
    up=lift;fast=boost;boostAudio();
    $('boost').classList.toggle('down',fast);
    $('up').classList.toggle('down',up);
  }
  let secondaryHeld=false,secondaryAt=-Infinity;
  function clearInputs(){
    secondaryHeld=false;
    input.clear(); controls();
    world.tap=0;world.rising=false;
  }
  function showBest(){
    $('personal').textContent='내 최고기록  '+meters(PlayerBook.best??best);
  }
  document.addEventListener('pilotrecord',showBest);
  function saveResult(){
    const me=round.result,previous=PlayerBook.best??best;
    round.best=Math.max(previous,me.meters);round.newBest=me.meters>previous;
    if(PlayerBook.best==null&&me.meters>best){best=me.meters;storage.set('best',best);}
    if(me.points>bestPoints){bestPoints=me.points;storage.set('bestPoints',bestPoints);}
  }
  let net=null,lastSeats='';
  const rules='제한 시간 2분 30초';
  function showMenu(){
    $('start').textContent='혼자 비행';$('friends').disabled=false;
    $('rules').textContent=rules;showBest();
    document.body.classList.remove('online');
  }
  function lobby(m,warning){
    if(phase!=='lobby')return;
    const key=m.players.map(p=>p.id+'/'+(p.nick||'')).join(',')+'-'+m.index;
    if(key!==lastSeats){
      lastSeats=key;
      $('seats').replaceChildren();
      for(let i=0;i<5;i++){
        const p=m.players[i],seat=document.createElement('div');
        if(p){
          const img=new Image();img.src=artURL(p.id+'1');img.alt='';
          const label=document.createElement('b');
          label.textContent=(i+1)+'P '+(i===m.index?'나':p.nick||(i===0?'방장':PILOTS.find(h=>h.id===p.id).name));
          seat.className=i===m.index?'mine':'filled';seat.append(img,label);
        }else seat.textContent='+';
        $('seats').append(seat);
      }
    }
    $('waiting').textContent=warning||(m.go?'곧 출발합니다!':m.players.length+' / 5명 · '+(m.index?'방장의 출발 신호를 기다려 주세요':m.players.length<2?'친구를 기다리는 중':'준비되면 출발하세요'));
    $('launchRace').disabled=m.players.length<2||m.index!==0||!!m.go;
    $('launchRace').hidden=m.index!==0;
    $('leave').disabled=!!m.go;
  }
  function online(){
    if(phase!=='ready')return;
    fx.unlock();cue('select');
    lastSeats='';$('seats').replaceChildren();
    $('waiting').textContent='대기실에 연결 중…';
    $('launchRace').disabled=$('leave').disabled=true;
    change('lobby');
    net=new OnlineMatch(selected,lobby,m=>{
      document.body.classList.add('online');
      match=m;begin();return round;
    },()=>change('over'),msg=>{
      clearInputs();net=null;change('ready');$('rules').textContent=msg;
    });
    net.poll('join');
  }
  $('friends').addEventListener('click',online);
  $('launchRace').addEventListener('click',()=>{fx.unlock();net?.poll('start')});
  $('leave').addEventListener('click',()=>{net?.close();net=null;change('ready')});
  function results(){
    const board=$('board');
    const winners=round.board.filter(e=>e.place===1);
    $('heading').textContent=(winners.length>1?'공동 ':'')+'1등  '+winners.map(e=>e.label).join(' · ');
    $('recordLine').hidden=false;
    $('recordLine').textContent='2분 30초 최장 거리  '+meters(winners[0].meters);
    board.hidden=false;board.replaceChildren();
    round.board.forEach((entry,i)=>{
      const row=document.createElement('li'),pic=new Image();
      pic.src=artURL(entry.id+'1');pic.alt='';
      if(entry.mine)row.className='me';
      if(!entry.place)row.classList.add('unranked');
      const rank=entry.out?'이탈':entry.place?entry.place+'위':'순위 밖';
      const time=entry.out?'':entry.finish?entry.place===1?'선두':'+'+((entry.finish-ROUND_TICKS)/RATE).toFixed(2)+'초':'시간 초과';
      for(const value of [rank,pic,entry.label,meters(entry.meters),time]){
        if(value===pic)row.append(pic);
        else{const span=document.createElement('span');span.textContent=value;row.append(span);}
      }
      board.append(row);
    });
    const my=round.result;
    $('summary').textContent='내 기록 '+meters(my.meters)+'  ·  '+(round.newBest?'최고기록 갱신!':'최고기록 '+meters(round.best));
    if(!PlayerBook.nick){
      const bonus=earned(my.meters,my.stars,my.place)-BASE_XP;
      $('gain').hidden=false;
      $('gain').textContent='로그인 시 기본 '+BASE_XP+' XP'+(bonus?' + 보너스 '+bonus+' XP':'');
    }
    $('again').textContent=round.online?'다시 모이기':'다시 하기';
    $('choose').textContent='캐릭터 선택';
  }
  function change(next){
    if(next!=='playing')fx.stopLong();
    phase=next;
    document.body.dataset.screen=phase;
    $('intro').hidden=next!=='ready';
    $('lobby').hidden=next!=='lobby';
    $('sheet').hidden=next!=='paused'&&next!=='over';
    if(next==='ready')showMenu();
    if(next==='over'){saveResult();results();PlayerBook.finish(round);}
    if(next==='paused'){
      $('board').hidden=$('recordLine').hidden=$('gain').hidden=true;
      $('heading').textContent='잠시 멈춤';
      $('summary').textContent=[round.label+'  ·  '+world.meters+' m  ·  남은 시간 '+timerText.textContent,
        ...world.hero.skills.map((s,i)=>(i+1)+'  '+s.name+'  ·  '+s.hint),
        '아이템 사용  ·  마우스 우클릭 / X / 아이템 버튼',
        '피해를 받으면 누적 가속과 날개가 사라져요'
      ].join('\n');
      $('again').textContent='계속하기';
      $('choose').textContent='캐릭터 선택';
    }
    clearInputs();
    cancelAnimationFrame(frame);
    last=0;remainder=0;dirty=true;
    music();
    if(next==='playing')measureHUD();
    draw();
    if(next==='playing')frame=requestAnimationFrame(tick);
  }
  function begin(){
    fx.unlock();
    if(phase==='over'&&round.online){change('ready');online();return;}
    if(phase==='over'||phase==='ready'||phase==='lobby'){
      if(phase!=='lobby')match={...newMatch(),nick:PlayerBook.nick};
      round=new RaceRound(selected,cue,match);
      world=round.me.w;PlayerBook.begin(round);
      round.setViewport(X/S,(W-X)/S);
      setRaceHud();
      cue('red');
    }
    change('playing');
  }
  function pause(){
    if(phase!=='playing')return;
    if(round.online){clearInputs();return;}
    change('paused');
  }
  let nFrames=0,slow=0;
  function tick(now){
    if(phase!=='playing')return;
    const delta=last?(now-last)/1000:0;

    last=now;
    if(delta>.48&&!round.online){pause();return;}
    const dt=Math.max(0,delta);
    if(phase==='playing'){
      // Shed fill cost under sustained load without changing speeds or touch sampling.
      if(delta>.022)++slow;
      if(++nFrames>=120){
        if(slow>52 && quality>.72){quality=Math.max(.72,quality*.86);resize();}
        nFrames=slow=0;
      }
      if(round.online){
        const now=performance.now();
        const ticks=round.goal==null?Math.min(ROUND_TICKS,Math.floor((now-match.go)*RATE/1000)):
          ROUND_TICKS+clamp(Math.floor((now-match.chaseGo)*RATE/1000),0,END_TICKS-ROUND_TICKS);
        remainder=clamp(ticks-(round.ticks-round.ready),0,120)*Flight.step;
      }else remainder+=dt;
      while(remainder>=Flight.step){
        remainder-=Flight.step;
        round.step(up,fast);
        if(round.done){change('over');return;}
      }

      boostAudio();
    }
    draw();
    frame=requestAnimationFrame(tick);
  }
  $('sound').addEventListener('click',()=>{playMusic=!playMusic; fx.set(playMusic);if(playMusic)fx.unlock(); storage.set('sound',playMusic?'on':'off'); music();});
  $('pause').addEventListener('click',pause);
  $('choose').addEventListener('click',()=>{
    net?.close();net=null;
    change('ready');
  });
  $('again').addEventListener('click',begin);
  $('start').addEventListener('click',begin);
  function press(key,action){
    if(action==='boost'&&(world.rider!=null||world.host!=null))return;
    if(round.me.finish||round.ticks>=END_TICKS||input.has(key)||(!world.hp&&action!=='boost'))return;
    if((round.ready||round.ticks===ROUND_TICKS&&round.goal==null)&&(action==='skill'||action==='guard'))return;
    input.set(key,action);
    if(action==='guard')world.guard();
    if(action==='skill'){
      world.useSkill();
      $('skill').animate?.([{filter:'brightness(1.6)'},{filter:'brightness(1)'}],{duration:180});
    }
    controls();
  }
  function release(key){ if(input.delete(key))controls(); }
  const main=document.querySelector('main');
  // On iOS, start audio on pointerup/click. Flight itself responds immediately on pointerdown.
  const controlClick=e=>e.ctrlKey&&e.button===0;
  function primaryDown(e){
    if(e.button!==0||controlClick(e))return;
    const button=e.target.closest('button');
    if(button && !pads.includes(button))return;
    if(phase==='ready')return;
    if(phase!=='playing')return;
    fx.unlock();e.preventDefault();
    try{main.setPointerCapture(e.pointerId);}catch{}
    press(e.pointerId,button?button.id:'up');
  }
  main.addEventListener('pointerdown',primaryDown);
  addEventListener('pointerup',e=>{
    release(e.pointerId);
    if(phase==='playing'&&playMusic){fx.unlock();if(audio.paused)music();}
  });
  for(const event of ['pointercancel','lostpointercapture']) addEventListener(event,e=>release(e.pointerId));
  // Some browsers emit only pointermove on a second mouse button. Others
  // send mousedown or a trackpad contextmenu. Consume each click just once.
  function mouseItem(e){
    if(phase!=='playing'||PlayerBook.opened||e.pointerType&&e.pointerType!=='mouse')return;
    const moving=e.type==='pointermove';
    if(moving){
      if(e.button===0){
        if(e.buttons&1)primaryDown(e);
        else release(e.pointerId);
      }
      if(!(e.buttons&2)){if(!e.ctrlKey)secondaryHeld=false;return;}
    }else if(e.button!==2&&!controlClick(e)&&e.type!=='contextmenu')return;
    e.preventDefault();
    const now=performance.now();
    if(secondaryHeld||e.type==='contextmenu'&&now-secondaryAt<450)return;
    secondaryAt=now;
    secondaryHeld=e.type!=='contextmenu';
    fx.unlock();
    press('mouse-item','skill');release('mouse-item');
  }
  for(const event of ['pointerdown','pointermove','mousedown'])main.addEventListener(event,mouseItem,true);
  for(const event of ['pointerup','mouseup','pointercancel','lostpointercapture'])addEventListener(event,e=>{
    if((!e.pointerType||e.pointerType==='mouse')&&!(e.buttons&2))secondaryHeld=false;
  },true);
  $('prevPilot').onclick=()=>round.changeView(-1);
  $('nextPilot').onclick=()=>round.changeView(1);
  addEventListener('contextmenu',e=>{
    if(PlayerBook.opened)return;
    e.preventDefault();
    if(!e.sourceCapabilities?.firesTouchEvents)mouseItem(e);
  },true);
  addEventListener('touchmove',e=>{if(!PlayerBook.opened)e.preventDefault()},{passive:false});
  // Physical keys also work while the keyboard is set to Korean.
  const keyActions={Space:'up',ArrowUp:'up',KeyW:'up',KeyZ:'guard',KeyX:'skill',KeyC:'boost',ArrowRight:'boost'};
  addEventListener('keydown',e=>{
    if(e.ctrlKey||e.metaKey||e.altKey||PlayerBook.opened)return;
    if(e.repeat){if(keyActions[e.code]&&phase==='playing')e.preventDefault();return;}
    if(watching&&(e.code==='ArrowRight'||e.code==='ArrowLeft')){
      e.preventDefault();round.changeView(e.code==='ArrowRight'?1:-1);return;
    }
    if(e.code==='Escape'||e.code==='KeyP'){
      e.preventDefault(); if(phase==='paused')begin();else pause();return;
    }
    if((e.code==='Enter'||(e.code==='Space'&&phase!=='playing'))&&
       e.target.closest?.('button')&&e.target.matches(':focus-visible'))return;
    if(e.code==='Enter'&&phase!=='playing'&&phase!=='loading'){e.preventDefault();begin();return;}
    if(!keyActions[e.code])return;
    e.preventDefault();
    if(phase==='loading'||phase==='lobby')return;
    $('pads').classList.add('keyboard');
    if(phase!=='playing')begin();
    press(e.code,keyActions[e.code]);
  });
  addEventListener('keyup',e=>release(e.code));
  addEventListener('pagehide',()=>{pause();if(phase==='lobby')net?.close()});
  addEventListener('blur',pause);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)pause();music();});
  addEventListener('resize',resize);
  new ResizeObserver(resize).observe(canvas);
  if('serviceWorker' in navigator && (location.protocol==='https:'||location.hostname==='localhost'||location.hostname==='127.0.0.1')){
    navigator.serviceWorker.register('./sw.js').catch(()=>{});
  }
  resize();
  Promise.all(assets.map(async id=>{
    const im=new Image();
    art[id]=im;
    im.src=artURL(id);
    await im.decode();
  })).then(()=>{
    art.cave.alt='';
    $('worlds').appendChild(art.cave);
    $('start').disabled=false;$('start').textContent='비행 시작';
    change('ready');
  }).catch(()=>{
    $('start').disabled=false;$('start').textContent='다시 불러오기';
    $('start').addEventListener('click',()=>location.reload(),{capture:true,once:true});
  });
})();
