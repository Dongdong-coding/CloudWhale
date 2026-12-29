// Run with: node tests/progression.cjs
// This runs the same flight model as Safari. It does not change the production game.
const assert=require('node:assert/strict');
const path=require('node:path'),fs=require('node:fs');
const source=['surfaces','ice','duel','course','flight','crew','race'].map(n=>fs.readFileSync(path.join(__dirname,'../web',n+'.js'),'utf8')).join('\n');
const {PILOTS,Flight,SkyRace,cruiseAt,tunnelWidth,pickupWidth,rockEdge,SURFACES,RaceRound,newMatch,trackAt,racerData,receive,skillTargets,soulTarget,earned,standings,ROUND_TICKS,END_TICKS}=new Function(source+';return {PILOTS,Flight,SkyRace,cruiseAt,tunnelWidth,pickupWidth,rockEdge,SURFACES,RaceRound,newMatch,trackAt,racerData,receive,skillTargets,soulTarget,earned,standings,ROUND_TICKS,END_TICKS}')();
function rng(seed){return ()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)}
function race(seed=1,idx=0){return new SkyRace(PILOTS[idx],()=>{},rng(seed))}
assert(Math.abs(Flight.pilotScale-.3136)<1e-8);
assert.equal(Flight.parallax,.012);
assert.equal(Flight.bodyRadius,.014*.8);
assert.deepEqual([0,300,600,1200].map(cruiseAt).map(x=>x.toFixed(4)),['0.4800','0.6360','0.7920','0.8232']);
function wings(game,n){
  for(let i=0;i<n;i++)game.take({kind:'wing',x:game.pilotX,y:game.y});
}
for(const [name,before] of Object.entries({star:.0408,onigiri:.043,wing:.0505,treasure:.0492})){
  assert.equal(pickupWidth(name),before*1.3);
}
assert.deepEqual([0,300,600,900,30000].map(m=>Math.round(tunnelWidth(m)*100)),[78,61,44,44,44]);
// Fly into the real ceiling, including a final hit and protected rebounds.
for(const mode of ['normal','shield','last','fever','phoenix']){
  const game=race(7,mode==='phoenix'?1:0),cues=[];
  game.sound=id=>cues.push(id);
  if(mode==='last')game.hp=1;
  if(mode==='shield')assert(game.guard());
  if(mode==='fever')game.reward(18);
  if(mode==='phoenix'){wings(game,3);assert(game.useSkill())}
  for(let i=0;i<250&&!game.breaks.length;i++)game.advance(true,false);
  assert.equal(game.breaks.length,1,mode);
  const loss=mode==='last'||mode==='normal';
  assert.equal(game.hp,mode==='last'?0:mode==='normal'?2:3);
  assert.equal(cues.includes('hit'),loss);
  assert.equal(cues.includes('block'),mode==='shield');
  assert.equal(cues.filter(id=>id==='break').length,1);
  const impact=game.breaks[0];
  const {pilotX,meters,hp,y,points,x}=game;
  for(let i=0;i<(loss?140:72);i++){
    if(hp)game.advance(false,false);
    else if(game.finishCrash())break;
    if(i===15){
      if(mode==='phoenix'||mode==='fever')assert.equal(game.recoil,0);
      else assert(game.pilotX<pilotX && game.y>y && game.recoil>.10);
      if(loss){
        assert(Math.abs(game.cameraBack-.16)<1e-8&&game.recoil===.2);
        assert(game.viewX<x&&game.x===x&&game.speed===0);
        assert(Math.abs(game.viewX-game.pilotX-game.recoil)<1e-8);
      }else assert.equal(game.cameraBack,0);
    }
    assert(game.meters>=meters);
  }
  assert(!game.breaks.includes(impact));
  assert(game.breaks.every(e=>game.time-e.at<Flight.debrisLife));
  assert.equal(game.hp,hp);
  assert.equal(game.recoil,0,mode+' '+game.time+' last '+game.kickAt);
  assert.equal(game.cameraBack,0);
  if(!hp)assert.equal(game.points,points);
}
// A second visit to a seam deepens both halves of the notch, never a hole.
for(const above of [true,false]){
  const w=race(),t=w.tunnel;
  const a=t.sections[2],b=t.sections[3],x=a.end;
  assert.equal(b.x,x);
  w.items=[];w.rocks=[];w.rings=[];w.x=x-Flight.nose;
  const edge=()=>t.edge(a,x,above);
  const original=edge();
  for(let n=1;n<=2;n++){
    w.time+=2;w.stun=w.invincible=0;
    w.y=edge()+(above?.005:-.005);
    const before=edge();
    w.collide();
    assert.equal(w.breaks.length,n);
    assert.equal(w.hp,3-n);
    assert(Math.abs(edge()-original)>Math.abs(before-original));
    assert.equal(edge(),t.edge(b,x,above));
    w.collide();assert.equal(w.breaks.length,n);
  }
  for(let j=0;j<60;j++)t.chip(x,above,.077,.043);
  assert(edge()>.02&&edge()<.98);
}
// Hit every type of moving and static structure, including both sides of
// floating islands. Test the post-impact silhouette used by projectile hits.
const scene=race(9);
scene.x=600/24;scene.course.extend(scene);
let wallChecks=0;
for(const original of scene.rocks)for(const above of original.island?[true,false]:[original.upper]){
  if(original.island){
    const w=arena(),cues=[];
    w.sound=id=>cues.push(id);w.rocks=[original];
    w.x=original.x+original.w*.5-Flight.nose;w.y=original.y+original.h*.5;
    w.collide();w.collide();assert(!w.rocks.length);
    assert.equal(w.rubble.length,1);assert.equal(w.hp,2);assert.equal(w.stun,1);
    assert.deepEqual(cues,['crash']);continue;
  }
  const rock={...original},trial=arena();
  trial.rocks=[rock];
  const mask=SURFACES[rock.type],col=Math.floor(mask.anchor*36);
  trial.x=rock.x+rock.w*(col+.5)/36-Flight.nose;
  const first=rockEdge(rock,col,above);
  for(let n=1;n<=2;n++){
    const prev=rockEdge(rock,col,above);
    trial.time+=2;trial.invincible=trial.stun=0;
    trial.y=rock.y+prev+(above?.003:-.003);
    trial.collide();
    assert.equal(trial.rocks[0],rock);
    assert.equal(trial.hp,3-n);
    assert.equal(trial.breaks.length,n);
    assert.equal(trial.kickDir,above?1:-1);
    const cut=rockEdge(rock,col,above);
    assert(Math.abs(cut-first)>Math.abs(prev-first),rock.type);
    assert.equal(trial.rockAt(trial.bodyX,rock.y+(cut+prev)/2,0),null);
    trial.collide();assert.equal(trial.breaks.length,n);
    assert.equal(rockEdge(rock,col,above),cut);
  }
  ++wallChecks;
}
for(let i=1;i<1300;i++){
  assert(cruiseAt(i)>=cruiseAt(i-1));
  assert(cruiseAt(i)-cruiseAt(i-1)<.00053);
}
assert.equal(cruiseAt(99999),cruiseAt(1200));
let f=race();
while(f.meters<31)f.advance(false,false);
assert.equal(f.hp,3);assert.equal(f.hoops,1);assert.equal(f.y,.495);
assert.equal(f.hoopStacks,1);assert(Math.abs(f.speed/cruiseAt(f.x*24)-1.05)<.001);
f=race();for(let j=0;j<24;j++)f.advance(true,false);
assert(Math.abs((.495-f.y)-.04488)<.002);
f=race();f.guard();f.hit(false);assert.equal(f.hp,3);assert(!f.shield);
f=race();f.reward(18);assert.equal(f.fever,Flight.feverTime);f.hit(false);assert.equal(f.hp,3);
f.reward(1);assert.equal(f.stars,20);
f=race();f.hp=2;
for(let j=0;j<3;j++)f.take({kind:'ruby',x:.2,y:.5});
assert.equal(f.hp,3);assert.equal(f.rubies,3);
assert.equal(f.skillLevel,0);assert.equal(f.useSkill(),false);
f=race();
function cross(game,boost,y){
  game.rings=[{x:game.bodyX,y:.5}];game.y=y;game.fast=boost;
  game.checkHoops();game.checkHoops();
}
cross(f,false,.5);assert.equal(f.bonus,10);
cross(f,true,.5);assert.equal(f.bonus,50);
cross(f,true,.25);assert.equal(f.streak,0);assert.equal(f.bestStreak,2);
assert.equal(f.hoopStacks,2); // Missing a hoop only breaks the points streak.
cross(f,true,.5);assert.equal(f.bonus,70);assert.equal(f.hoops,3);
assert.equal(f.hoopStacks,3);
f.hit(false);assert.equal(f.streak,0);assert.equal(f.hoopStacks,0);
function arena(index=0){
  const game=race(3,index);
  game.rocks=[];game.items=[];game.foes=[];game.rings=[];game.tunnel=null;game.course.extend=game.course.checkTreasure=()=>{};
  game.setViewport(.4,1.6);
  return game;
}
function enemy(w,x=.62,y=.495){
  const e={x,y,base:y,phase:0,rate:1,amplitude:.01,dead:false};
  w.foes.push(e);
  return e;
}
function run(w,n){for(let i=0;i<n;i++)w.advance(false,false)}
// Strong hit, brief peak, then a single slow return even when sliding past
// another rim. Only the first second suspend forward progress.
for(const upper of [true,false]){
  const w=arena();
  assert(w.hit(upper,true));
  let previous=0;
  for(let frame=1;frame<=140;frame++){
    w.advance(false,false);
    if(frame<=10)assert(w.recoil>=previous);
    if(frame===5)assert(w.recoil>.17);
    if(frame>=10&&frame<=19)assert.equal(w.recoil,.2);
    if(frame===120)assert.equal(w.x,0);
    if(frame===68){
      assert(w.x===0&&w.recoil>.11&&w.recoil<.13);
      w.rings=[{x:w.bodyX,y:w.y-Flight.hoopRadius}];
      w.checkHoops();assert.equal(w.kickAt,0);
    }
    if(frame>=20)assert(w.recoil<=previous);
    if(frame===108)assert(w.recoil>.02&&w.recoil<.03);
    if(frame>=133)assert.equal(w.recoil,0);
    assert(Math.abs(w.cameraBack-w.recoil*.80)<1e-8);
    previous=w.recoil;
  }
  assert(!w.recoiling&&w.hp===2);
}
const boosted=arena();
for(let j=0;j<17;j++)boosted.advance(false,true);
assert(boosted.speed>.96&&boosted.speed<.97);
for(let j=0;j<40;j++)boosted.advance(false,false);
assert(Math.abs(boosted.speed-cruiseAt(boosted.x*24))<.001);
assert.equal(boosted.foeWidth({imp:true}),.131*.85);
assert.equal(boosted.foeWidth({phase:0}),.145*.85);
assert.equal(boosted.foeWidth({phase:1}),.129*.85);
for(const dx of [.050,.054]){
  const w=arena();enemy(w,w.bodyX,w.y+dx);
  w.advance(false,false);assert.equal(w.hp,dx<.051?2:3);
}
const drop=arena();
for(let i=0;i<40;i++)drop.advance(true,false);
const apex=drop.y;
run(drop,4);assert(drop.vy>0);
run(drop,20);assert(drop.y>apex+.033&&drop.vy>.29);
run(drop,36);assert(Math.abs(drop.vy-.30)<.0001);
// Keep the hoop centerline fixed. Test both edges of the slimmer rim, including
// the two bands previously treated as solid that must now be clear.
assert.equal(Flight.hoopRadius,.091);
assert(Math.abs(Flight.rimHalf-.007)<1e-10);
for(const sign of [-1,1]){
  for(const [distance,result] of [[.062,'pass'],[.064,'strike'],[.118,'strike'],[.120,'miss']]){
    const w=arena(),cues=[];
    w.sound=id=>cues.push(id);
    w.rings=[{x:w.bodyX,y:w.y-sign*distance}];
    w.checkHoops();w.checkHoops();
    assert.equal(w.hoops,result==='pass'?1:0);
    assert.equal(w.hp,result==='strike'?2:3);
    assert.deepEqual(cues,result==='strike'?['ding']:result==='pass'?['hoop']:[]);
  }
}
// Both rims are solid. A rebound cannot grant a second judgement, erase steel,
// play the wall hit or allow a simultaneous pickup to cover the damage.
for(const side of [-1,1])for(const defense of [false,true]){
  const w=arena(),sounds=[];
  const ring={x:w.bodyX,y:w.y-side*Flight.hoopRadius};
  w.rings=[ring];
  w.hoopStacks=4;w.streak=3;wings(w,2);
  if(defense)w.guard();
  w.sound=id=>sounds.push(id);
  w.items=[{x:w.x,y:w.y,kind:'wing'}];
  w.collide();
  assert.equal(ring.struck,side);
  assert(!ring.passed&&ring.judged);
  assert.equal(w.kickDir,-side);
  assert.equal(w.hp,defense?3:2);assert.equal(w.stun,defense?0:Flight.impactPause);
  assert.equal(w.hoopStacks,defense?4:0);assert.equal(w.streak,0);
  assert.equal(w.skillLevel,defense?3:0);
  w.items=[];w.checkHoops();run(w,16);assert(w.recoil>.1);assert.equal(w.cameraBack>0,!defense);
  run(w,120);assert.equal(w.recoil,0);
  assert.equal(w.rings[0],ring);assert(!ring.upperCuts&&!ring.lowerCuts);
  assert.equal(w.hoops,0);assert.equal(w.hp,defense?3:2);
  assert.deepEqual(sounds.filter(s=>['hit','block','ding','break','hoop'].includes(s)),['ding']);
}
for(const type of ['enemy','rock']){
  const w=arena();
  cross(w,false,.5);cross(w,false,.5);run(w,150);
  assert(w.speed>cruiseAt(w.x*24)*1.085);assert.equal(w.hoopStacks,2);
  if(type==='enemy')enemy(w,w.bodyX,w.y);
  else w.rocks=[{type:'peak',x:w.bodyX-.5*SURFACES.peak.anchor,w:.5,h:.6,y:w.y-.09,upper:false,gate:{shift:0}}];
  run(w,1);
  assert.equal(w.hoopStacks,0);assert.equal(w.speed,0);assert.equal(w.hp,2);
  run(w,170);
  assert.equal(w.hoopStacks,0);assert(Math.abs(w.speed-cruiseAt(w.x*24))<.001);
  cross(w,false,.5);assert.equal(w.hoopStacks,1);
}
console.log('Release response, steel rims, one ding, blocked strike and damage during boost passed');
for(const boost of [false,true]){
  const a=arena(),b=arena();
  a.rings=[{x:.75,y:a.y}];
  b.rings=[{x:.75,y:a.y+.16}];
  while(a.hoopStacks===0){
    a.advance(false,boost);b.advance(false,boost);
    assert.equal(a.x,b.x);
    assert(a.meters<=18);
  }
  assert.equal(a.hoopStacks,1);assert.equal(b.hoopStacks,0);
  for(let i=0;i<28;i++){a.advance(false,boost);b.advance(false,boost);}
  assert(a.speed>b.speed+.019);
  assert.equal(a.hoops,1);assert.equal(b.hoops,0);
  assert.equal(a.multiplier,a.speed/.48);
  a.invincible=0;a.hit(false);
  assert.equal(a.hoopStacks,0);assert.equal(a.speed,0);
  cross(b,boost,.5);cross(b,boost,.5);
  assert.equal(b.hoopStacks,2);
  for(let j=0;j<240;j++){
    b.advance(b.y>.5,boost);assert(b.speed<=Flight.boostLimit);
  }
  assert.equal(b.hoopStacks,2);assert(Math.abs(b.speed-cruiseAt(b.x*24)*1.09-(boost?.48:0))<.001);
  // Fixed late-game cruise speed isolates the bonus from distance-based acceleration.
  b.x=1250/24;
  for(let j=0;j<45;j++)b.advance(b.y>.5,boost);
  for(let n=3;n<=80;n++){
    const was=b.speed;
    cross(b,boost,.5);
    for(let j=0;j<12;j++)b.advance(b.y>.5,boost);
    assert(b.speed>was&&b.speed<=Flight.boostLimit);
    assert.equal(b.hoopStacks,n);
  }
  for(let j=0;j<1800;j++)b.advance(b.y>.5,false);
  assert.equal(b.hoopStacks,80);assert(b.speed>.96);
  assert(b.guard());b.hit(false,true);assert.equal(b.hoopStacks,80);
  b.invincible=0;b.hit(false,true);assert.equal(b.hoopStacks,0);assert.equal(b.speed,0);
}
const loot=arena(),pick=kind=>loot.take({kind,x:loot.x,y:loot.y});
loot.hp=2;pick('onigiri');assert.equal(loot.hp,3);pick('onigiri');assert.equal(loot.stars,3);
const pre=loot.points;pick('treasure');assert.equal(loot.points,pre+100);
assert.equal(loot.chests,1);assert(loot.notice.includes('지도 조각'));
loot.items=['star','ruby','onigiri','treasure','wing'].map(kind=>({kind,x:.86,y:.26}));
loot.magnet=Flight.step*1.5;run(loot,48);
assert.equal(loot.magnet,0);assert(loot.items[0].taken);assert(!loot.items.slice(1).some(p=>p.taken));
assert.equal(loot.skillLevel,0);assert.equal(loot.rubies,0);
console.log('Persistent hoop bonuses, missed hoops, shield, damage reset and pickups passed');
function skill(w,n){
  wings(w,n);
  assert.equal(w.skillLevel,n);
  assert(w.useSkill(),w.hero.name+' '+n);
  assert.equal(w.skillLevel,0);
}
assert.deepEqual(PILOTS.map(p=>p.name),['동동','씽싱','수수','자몽']);
assert.deepEqual(PILOTS.map(p=>p.id),['fly','falcon','bunny','panda']);
assert.equal(new Set(PILOTS.flatMap(h=>h.skills.map(s=>s.name))).size,12);
for(let i=0;i<PILOTS.length;i++){
  const p=arena(i);
  for(let j=0;j<16;j++)p.take({kind:'star',x:0,y:.5});
  assert(!p.useSkill());assert.equal(p.skillLevel,0);
  wings(p,4);assert.equal(p.skillLevel,3);
  assert(p.guard());p.hit(false,true);assert.equal(p.skillLevel,3);
  assert.equal(p.hp,3);assert.equal(p.stun,0);
  p.invincible=0;p.hit(true);
  assert.equal(p.skillLevel,0);assert.equal(p.hp,2);assert(!p.useSkill());
  const oldX=p.x;
  run(p,17);assert(p.recoil>.10);assert.equal(p.speed,0);
  assert.equal(p.x,oldX);assert.equal(p.skyX,oldX*.012);
  run(p,121);assert.equal(p.recoil,0);assert(p.x>oldX);assert.equal(p.skyX,p.x*.012);
}
assert.deepEqual(PILOTS[0].skills.map(s=>s.name),['물대포','흡수','물보라']);
for(const [left,right] of [[.43,1.73],[.306,1.224],[.57,2.28]]){
  f=arena();f.hp=2;f.x=2;f.setViewport(left,right);
  f.items=[
    {kind:'star',x:f.x-left-.01,y:.12},{kind:'ruby',x:f.x+.33,y:.6},
    {kind:'onigiri',x:f.x+.6,y:.76},{kind:'wing',x:f.x+right-.05,y:.2},
    {kind:'treasure',x:f.x+right+.01,y:.9},{kind:'star',x:f.x-left-.04,y:.5},
    {kind:'wing',x:f.x+right+.04,y:.6},{kind:'star',x:f.x+.5,y:.3,taken:true}
  ];
  wings(f,2);assert(f.useSkill());
  assert(f.items.slice(0,5).every(p=>p.taken));assert(f.items.slice(5,7).every(p=>!p.taken));
  assert.equal(f.pulls.length,5);assert.equal(f.rubies,1);assert.equal(f.chests,1);
  assert.equal(f.hp,3);assert.equal(f.skillLevel,1);
}
f=arena();let front=enemy(f,.64,.33),rear=enemy(f,-.15),far=enemy(f,1.13);
skill(f,1);run(f,34);assert(front.dead&&!rear.dead&&!far.dead);assert.equal(f.kills,1);
const wall=()=>({type:'peak',x:.2,w:.5,h:.65,y:.30,upper:false,gate:{shift:0}});
f=arena();f.rocks=[{...wall(),island:true},{...wall(),x:1.1}];front=enemy(f,.85);
skill(f,1);run(f,37);assert.equal(f.rocks.length,1);assert.equal(f.rubble.length,1);assert(!front.dead);
for(const [left,right] of [[.43,1.73],[.306,1.224],[.57,2.28]]){
  f=arena();f.setViewport(left,right);
  const targets=[enemy(f,-left-.19),enemy(f,-left+.03),enemy(f,.58),enemy(f,right+.03),enemy(f,right+.19)];
  skill(f,3);assert.deepEqual(targets.map(t=>t.dead),[false,true,true,true,false]);
  assert.equal(f.kills,3);assert.equal(f.wave,3);
  const arrived=enemy(f,.45,.75);run(f,20);assert(arrived.dead);
  run(f,339);assert(f.wave>0&&targets[4].dead&&!targets[0].dead);
  const last=enemy(f,f.x+.52),island={...wall(),island:true,x:f.x+.68};
  f.rocks.push(island);run(f,1);assert(last.dead&&!f.rocks.includes(island));assert.equal(f.wave,0);
  const late=enemy(f,f.x+.7);run(f,1);assert(!late.dead);
}
f=arena(1);f.hp=1;const calls=[];f.sound=id=>calls.push(id);skill(f,1);
assert(calls.includes('double'));assert.equal(f.double,2);
const treasure={kind:'treasure',x:0,y:.4},beforeChest=f.points;
f.take(treasure);f.take(treasure);
assert.equal(f.chests,1);assert.equal(f.points-beforeChest,100);
for(const kind of ['star','wing','onigiri','ruby'])f.take({kind,x:0,y:.4});
assert.deepEqual([f.stars,f.skillLevel,f.hp,f.chests,f.rubies],[12,2,3,1,2]);
run(f,239);assert(f.double>0);run(f,1);assert.equal(f.double,0);
f.take({kind:'star',x:1,y:.4});assert.equal(f.stars,13);
for(const left of [.306,.44,.61]){
  const r=new RaceRound(PILOTS[1],()=>{},{seed:29});r.setViewport(left,left*4);
  const pilot=r.me.w,[a,b,c]=r.bots.map(b=>b.w),audio=[];
  pilot.x=10;a.x=10-left-.045;b.x=10-left-.047;c.x=10+.01;
  a.sound=k=>audio.push(k);
  skill(pilot,2);assert.equal(a.headwind,2);assert.equal(b.headwind,0);assert.equal(c.headwind,0);
  assert(audio.includes('gust'));assert.equal(a.hp,3);
  a.speed=1.2;a.advance(false,true);assert(a.speed<.58);
  c.x=9.8;assert.equal(c.headwind,0);
}
{
  const r=new RaceRound(PILOTS[1],()=>{},{seed:107});
  const pilot=r.me.w,[a,b,c]=r.bots.map(b=>b.w);
  a.x=.124;b.x=.4;c.x=.18;
  skill(pilot,3);assert.equal(pilot.phoenix,3);assert(!pilot.hit(false,true));
  assert.equal(a.hp,2);assert(a.stun===1&&a.speed===0);assert(b.hp===3&&c.hp===3);
  a.invincible=0;c.x=.05;r.fireTouches(r.me);assert(a.hp===2&&c.hp===2);
  assert.equal(a.kickProfile,Flight.damageKick);
}
f=arena(1);skill(f,3);run(f,359);assert(f.phoenix>0);assert(!f.hit(true));
run(f,1);assert.equal(f.phoenix,0);assert(f.hit(true)&&f.hp===2);
f=arena(2);skill(f,1);wings(f,1);f.hit(true);assert(!f.petal&&f.hp===3&&f.skillLevel===1);
f=arena(2);f.hp=1;skill(f,2);assert.equal(f.hp,2);f.hit(false);assert.equal(f.hp,2);
f=arena(2);f.hp=1;skill(f,3);wings(f,2);f.hit(false);assert(f.hp===2&&!f.revive&&f.skillLevel===0);
f=arena(3);f.items=[{kind:'star',x:.85,y:.74},{kind:'wing',x:.8,y:.78}];
skill(f,1);run(f,70);assert(f.items[0].taken&&!f.items[1].taken);assert.equal(f.skillLevel,0);
f=arena(3);skill(f,2);f.take({kind:'star',x:0,y:.5});assert.equal(f.stars,2);f.fever=1;f.take({kind:'star',x:0,y:.5});assert.equal(f.stars,6);
f=arena(3);front=enemy(f,.30);far=enemy(f,1.45);skill(f,3);assert(front.dead&&far.dead&&f.rubies===2);
console.log('12 skills, charges, protection, recoil, scrolling and viewport passed');
// The new patrols must actually cross space but never cover a pickup.
// Inspect the course beyond five laps.
let maps=0,batCount=0,swoops=0,golems=0,rows=0;
const places=new Set();
for(let seed=1;seed<=150;seed++){
  const preview=race(seed*5471);
  const expected=preview.course.treasureAt!==null;
  preview.x=3820/24;preview.course.extend(preview);
  for(const lap of [0,1,2,3,4]){
    const inside=p=>Math.floor(p.x*24/600)===lap;
    const gates=preview.gates.filter(inside),items=preview.items.filter(inside);
    assert.equal(gates.filter(g=>g.narrow).length,6);
    assert.equal(gates.filter(g=>g.shape==='shelf').length,5);
    assert.equal(gates.filter(g=>g.shape==='stagger').length,7);
    assert.deepEqual(['onigiri','wing','treasure'].map(k=>items.filter(i=>i.kind===k).length),[8,4,0]);
    const hoops=preview.rings.filter(inside);
    const trains=new Set(hoops.filter(g=>g.train).map(g=>g.train));
    assert.equal(trains.size,5);
    for(const train of trains){
      const row=hoops.filter(g=>g.train===train);
      assert(row.length>=6&&row.length<=9);
      for(let i=1;i<row.length;i++)assert(Math.abs((row[i].x-row[i-1].x)*24-2.125)<1e-7);
      rows++;
    }
  }
  const tunnel=preview.tunnel;
  for(const [i,seg] of tunnel.sections.entries()){
    if(i){
      const prev=tunnel.sections[i-1];
      assert.equal(seg.roof[0],prev.roof[prev.n]);assert.equal(seg.floor[0],prev.floor[prev.n]);
    }
    for(let k=0;k<=seg.n;k++){
      const x=seg.x+seg.w*k/seg.n;
      assert(Math.abs(seg.floor[k]-seg.roof[k]-tunnelWidth(x*24,seg.narrow,k/seg.n))<1e-6);
    }
  }
  for(const g of preview.rings){
    for(let j=-4;j<=4;j++){
      const dx=j*.25,x=g.x+dx*Flight.hoopWidth(g),seg=tunnel.section(x);
      if(!seg){assert(x>preview.course.last.x);continue}
      const h=Flight.hoopRadius*Math.sqrt(1-dx*dx)+Flight.rimHalf;
      assert(g.y>tunnel.edge(seg,x,true)+h&&g.y<tunnel.edge(seg,x,false)-h,'tunnel '+g.x*24);
    }
    for(const r of preview.rocks){
      if(g.x<r.x||g.x>=r.x+r.w)continue;
      const col=Math.floor((g.x-r.x)*36/r.w);
      if(SURFACES[r.type].top[col]>=SURFACES[r.type].bottom[col])continue;
      const above=r.island?g.y>r.y+r.h/2:r.upper;
      const gap=(g.y-r.y-rockEdge(r,col,above))*(above?1:-1);
      assert(gap-r.gate.swing>Flight.hoopRadius+Flight.rimHalf,'buried hoop at '+g.x*24);
    }
  }
  for(const e of preview.foes){
    assert(tunnel.fits(e.x,e.base,e.amplitude+(e.imp?.068:.055)));
    if(e.imp)golems++;else{batCount++;if(e.amplitude>=.05)swoops++}
    for(const item of preview.items){
      if(Math.abs(item.x-e.x)>=.105)continue;
      assert(Math.abs(item.y-e.base)-e.amplitude>=.095,'overlap at '+e.x*24);
    }
  }
  const chest=preview.course.treasure;
  assert.equal(!!chest,expected);
  if(chest){
    maps++;places.add(Math.floor(chest.x*24));
    preview.x=chest.x-.971;
    preview.course.checkTreasure(preview);assert(!preview.items.includes(chest));
    assert(preview.meters>=1500);
    preview.x+=.004;
    for(let i=0;i<20;i++)preview.course.checkTreasure(preview);
    assert.equal(preview.items.filter(i=>i.kind==='treasure').length,1);
    assert(!preview.rockAt(chest.x,chest.y,.035));
  }
}
assert(maps>0&&maps<150&&places.size>10);
assert(swoops>0&&golems>0);
console.log({wallChecks,rows,maps,batCount,swoops,golems});
for(const shield of [true,false]){
  const w=arena(),audio=[];w.sound=id=>audio.push(id);
  const g=enemy(w,1.16,.56);g.imp=true;
  if(shield)w.guard();
  for(let i=0;i<210&&!audio.includes('iced')&&!audio.includes('block');i++)w.advance(false,false);
  assert(audio.includes('windup')&&audio.includes('throw'));
  assert.equal(w.hp,shield?3:2);assert.equal(w.frozen,shield?0:1.5);
  if(!shield){
    const x=w.x;
    run(w,179);assert.equal(w.x,x);assert(w.frozen>0);
    run(w,1);assert.equal(w.frozen,0);assert.equal(w.x,x);run(w,1);assert(w.x>x);
  }
}
// Hit is by skill only. Health transfers exactly one point and never creates HP.
const round=new RaceRound(PILOTS[0],()=>{},{seed:7});
assert.deepEqual(round.bots.map(b=>b.w.hero.id),['falcon','bunny','panda']);
const me=round.me.w,them=round.bots[0].w;
for(const b of round.bots.slice(1))b.w.x=.9;
for(let i=0;i<180;i++)round.step(false,false);
assert.equal(round.lamp,'green');assert.equal(me.x,0);
round.step(false,false);assert.equal(me.hp,3);assert.equal(them.hp,3);
them.x=me.x+.08;wings(me,1);me.useSkill();assert.equal(them.hp,2);
me.hp=0;me.stun=0;them.stun=0;round.souls();assert.equal(me.hp,0);assert.equal(them.hp,2);
assert.equal(me.host,1);assert.equal(them.rider,0);
them.stun=0;them.speed=1.2;round.bots[0].drive=()=>round.bots[0].advance(false,true);
for(let i=0;i<239;i++)round.step(false,true);
assert.equal(them.hp,2);assert(!them.fast);assert(them.speed<.19);assert(me.sipProgress>.99);
round.step(false,true);assert.equal(them.rider,null);assert.equal(me.host,null);assert.equal(them.hp,1);
{
  const test=new RaceRound(PILOTS[1],()=>{},{seed:6});
  const host=test.me.w,g=test.bots[0].w;
  host.x=.03;g.hp=0;for(const other of test.bots.slice(1))other.w.x=2;test.souls();
  assert.equal(g.host,0);assert.equal(host.rider,1);
  skill(host,3);test.souls();assert.equal(g.host,null);assert.equal(host.rider,null);
  assert.equal(host.hp,3);assert.equal(g.hp,0);
}
round.souls();assert.equal(me.hp,1);assert.equal(them.hp,1);
assert.equal(skillTargets({id:'bunny',hp:2},[],'petal').length,0);
// One target across all categories. Large rocks and rings survive both water skills.
for(const target of ['island','pilot','foe','waves']){
  const test=new RaceRound(PILOTS[0],()=>{},{seed:6});
  const a=test.me.w,b=test.bots[0].w,c=test.bots[1].w,d=test.bots[2].w;
  a.setViewport(.4,1.6);a.foes=[];a.items=[];
  const small={...wall(),island:true,x:target==='island'?.08:.60,w:.15,y:.44,h:.1};
  const edge={...small,x:-.46},outside={...small,x:1.7},big={...wall(),x:.035};
  a.rocks=[edge,big,small,outside];const hoops=a.rings.slice();
  const monster=enemy(a,target==='foe'?.14:.8),hidden=enemy(a,2);
  b.x=target==='pilot'?.17:.47;c.x=-.29;d.x=1.9;
  skill(a,target==='waves'?3:1);
  for(let i=0;i<64;i++)a.stepShots(1/120);
  assert.equal(a.rocks.includes(small),!['island','waves'].includes(target));
  assert.equal(a.rocks.includes(edge),target!=='waves');
  assert(a.rocks.includes(big)&&a.rocks.includes(outside)&&!hidden.dead);
  assert.deepEqual(a.rings,hoops);
  assert.equal(monster.dead,['foe','waves'].includes(target));
  assert.equal(b.hp,['pilot','waves'].includes(target)?2:3);
  assert.equal(c.hp,target==='waves'?2:3);assert.equal(d.hp,3);
}
{
  const r=new RaceRound(PILOTS[0],()=>{},{seed:13}),a=r.me.w,[b,c,d]=r.bots.map(o=>o.w);
  r.ready=0;r.bots.forEach(o=>o.drive=()=>{});
  a.rocks=[];a.rings=[];a.foes=[];a.items=[];a.tunnel=null;a.course.extend=()=>{};
  b.x=.5;c.x=d.x=5;
  skill(a,3);assert.equal(b.hp,2);assert.equal(c.hp,3);
  b.invincible=b.stun=0;
  for(let i=0;i<359;i++)r.step(false,false);
  assert.equal(b.hp,2);
  c.x=a.x+.43;r.step(false,false);assert.equal(c.hp,2);
  d.x=a.x+.43;r.step(false,false);assert.equal(d.hp,3);
}
console.log('Dongdong cannon, screen-wide pickups, 3s waves, one hit per pilot and 3s phoenix passed');
// Keep physical position and distance earned separated through interruptions.
for(const kind of ['guard','petal','ice','steel','wall','island']){
  const test=new RaceRound(PILOTS[2],()=>{},{seed:203});test.ready=0;
  const h=test.me.w,g=test.bots[0].w;
  for(const other of test.bots.slice(1))other.w.x=2;
  g.hp=0;g.x=.3;h.x=.36;
  test.souls();assert.equal(h.rider,1);assert.equal(g.host,0);
  const score=g.points,meters=g.meters;
  test.bots[0].advance(false,true);
  for(const name of ['onigiri','star','treasure','wing'])g.take({kind:name,x:g.x,y:g.y});
  assert.deepEqual([g.hp,g.stars,g.chests,g.skillLevel,g.points,g.meters],[0,0,0,0,score,meters]);
  if(kind==='guard')h.guard();
  if(kind==='petal')skill(h,1);
  if(kind==='steel')h.hit(false,true,'steel');
  if(kind==='ice')h.hit(false,true,'snow');
  if(kind==='wall')h.chipEdge(null,false,h.x,.74);
  if(kind==='island'){
    const island={...wall(),island:true};h.rocks=[island];h.chipEdge(island,false,.43,.48);
  }
  assert.equal(h.rider,null,kind);assert.equal(g.host,null);assert(g.stun>0);
  assert.equal(g.hp,0);test.ticks=249;test.souls();assert.equal(g.hp,0);
  if(h.shield||h.petal){
    h.soulGuard=0;g.stun=0;g.y=h.y;test.souls();assert.equal(g.host,null);
  }
}
{
  const demo=new RaceRound(PILOTS[3],()=>{},{seed:314});demo.ready=0;
  const a=demo.me.w,b=demo.bots[0].w;
  a.x=9;a.hp=0;b.x=12;
  for(const other of demo.bots.slice(1))other.w.x=5;
  for(const bot of demo.bots)bot.drive=()=>{};
  for(let n=0;n<110;n++)demo.step(false,true);
  assert(a.x>10&&a.raceX===9&&a.meters===216&&a.points===216);
  for(let n=0;n<500&&!a.hp;n++)demo.step(false,true);
  assert.equal(a.hp,1);assert.equal(a.meters,216);assert.equal(a.points,216);
  demo.step(false,false);assert(a.raceX>9&&a.raceX<9.02);
  a.hp=0;demo.ticks=ROUND_TICKS-1;a.x=22;a.heldX=9;
  demo.step(false,false);assert.equal(demo.goal,12);assert.equal(demo.rank,2);
  demo.ticks=END_TICKS-1;demo.step(false,true);
  assert.equal(demo.result.meters,216);assert.equal(demo.result.place,0);
}
const first=new RaceRound(PILOTS[3],()=>{},{seed:1});
first.ready=0;first.me.w.x=3199.99/24;first.me.w.course.extend(first.me.w);
first.step(false,false);assert(!first.done&&first.goal==null&&first.me.w.meters>=3200);
first.ticks=ROUND_TICKS-1;
for(const [i,p] of first.all.entries()){
  p.w.stars=30;p.w.x=151-i;
  p.drive=p.advance=()=>{};
}
first.step(false,false);
assert.equal(first.goal,151);assert.equal(first.remaining,5);assert(first.winner&&!first.done);
assert.equal(first.watch.index,1);first.changeView(1);assert.equal(first.watch.index,2);
first.bots.forEach((p,j)=>p.drive=t=>{if(t>=ROUND_TICKS+[83,599,600][j])p.w.x=152;p.w.stars=900;});
for(let i=0;i<599;i++)first.step(false,false);
assert(!first.done);first.step(false,false);
assert.equal(first.ticks,END_TICKS);assert(first.done);assert.equal(first.remaining,0);
assert.deepEqual(first.board.map(p=>p.place),[1,2,3,0]);
assert.deepEqual(first.board.map(p=>p.meters),[3624,3600,3576,3552]);
assert(first.board.every(o=>o.stars===30));
assert.equal(first.board[2].finish,END_TICKS);
assert.equal(earned(3901,300,0),15);
assert.equal(earned(3901,300,2),15+48+30+20);
const tied=standings([{finish:18000,x:122},{finish:18000,x:122},{finish:18042,x:122},{x:113},{x:137,out:true}]);
assert.deepEqual(tied.map(p=>p.place),[1,1,3,0,0]);
console.log('Countdown, immunity, skill combat, life transfer, freeze, timed records, spectator and cutoffs passed');
