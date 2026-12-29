// Exercise the same offline helpers and server referee with delayed room packets.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const source=['web/duel.js','Hosted/worker/room.js'].map(f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8')).join('\n');
const {advanceRoom,raceUpdate,roomPowers,standings,saveRoom,joiner,ROUND_TICKS,END_TICKS,skillTargets}=
  new Function(source+';return {advanceRoom,raceUpdate,roomPowers,standings,saveRoom,joiner,ROUND_TICKS,END_TICKS,skillTargets}')();
const start=3000,bell=start+150000;
const room={start,players:['fly','falcon','bunny','panda','fly'].map((id,i)=>({...joiner(id,start),slot:i,uid:'player'+i}))};
const [a,b,c,d,e]=room.players;
const send=(p,tick,x,now,finish,fire)=>{
  p.seen=now;
  raceUpdate(room,p,{move:{tick,x,y:.47,v:1,hp:p.hp,points:4000+tick,stars:40,finish},fire},now);
};
for(const [i,p] of room.players.entries())send(p,ROUND_TICKS-120,149-i,bell-1000);
advanceRoom(room,bell-1000);
assert(!room.goal&&!room.end);
for(const [i,p] of room.players.entries())if(i!==0)send(p,ROUND_TICKS,150-i,bell+6);
advanceRoom(room,bell+6);
assert.equal(room.goal,undefined);
send(a,ROUND_TICKS,150,bell+100);
advanceRoom(room,bell+100);
assert.equal(room.goal,150);
assert.equal(a.finish,ROUND_TICKS);
assert.equal(b.mark.x,149);
const go=room.chase;
send(a,ROUND_TICKS+500,152,go+4200);
assert.equal(a.x,150);
// Later finisher reports first. Only the clock decides.
send(c,ROUND_TICKS+204,150,go+1700,ROUND_TICKS+200);
send(b,ROUND_TICKS+230,150,go+1920,ROUND_TICKS+121);
send(d,END_TICKS-1,149.99,go+4990);
send(e,END_TICKS-1,149.99,go+4993);
advanceRoom(room,go+5000);
assert(!room.end);
send(d,END_TICKS,150,go+5070,END_TICKS);
send(e,END_TICKS+1,150,go+5080,END_TICKS+1);
advanceRoom(room,go+5950);
assert(room.end);
assert.deepEqual(standings(room.players).map(p=>[p.place,p.meters]),[[1,3600],[2,3576],[3,3552],[4,3528],[0,3504]]);
const stored=[];
const db={prepare:()=>({bind:(...values)=>values}),batch:async values=>stored.push(...values)};
async function check(){
  await saveRoom(db,room);
  assert.equal(stored.length,5);
  assert.equal(stored[4][8],15);
  assert.deepEqual(stored.map(p=>p[7]),[1,2,3,4,0]);
  assert.equal(stored[2][5],4000+ROUND_TICKS);
  for(const p of room.players){p.x=0;p.finish=null;}
  e.x=1.9;d.x=-.15;b.x=.16;c.x=.4;
  const shot={left:.306,right:1.224,slots:[2,3]};
  assert.deepEqual(skillTargets(a,room.players,'waves',shot),[c,d]);
  assert.deepEqual(skillTargets(a,room.players,'jet',{...shot,slots:[1]}),[b]);
  assert.deepEqual(skillTargets(a,room.players,'jet',{...shot,slots:[]}),[]);
  b.finish=ROUND_TICKS;
  assert.deepEqual(skillTargets(a,room.players,'jet',{...shot,slots:[1]}),[]);
  console.log('Room clock, crossing order, delayed packets, XP, record cutoff and water attacks passed');
}
check().catch(e=>{console.error(e);process.exitCode=1});

// Both members see the same two second ride. Test slot zero, concurrent
// ghosts, exactly-once transfer, cancellation and a swept phoenix pass.
function spiritRoom(){
  const players=['falcon','fly','panda'].map((id,slot)=>({...joiner(id,start),slot,x:1-slot*.042,y:.5,hp:slot?0:3}));
  return {start,players};
}
function syncAt(room,ms){
  for(const p of room.players){p.tick=Math.floor(ms*.12);p.seen=start+ms;}
  roomPowers(room,start+ms);
}
{
  const r=spiritRoom(),[host,g1,g2]=r.players;
  syncAt(r,10);
  assert.equal(host.rider,1);assert.equal(g1.host,0);assert(g2.host==null);
  syncAt(r,2000);assert.equal(host.hp,3);assert.equal(g1.hp,0);
  syncAt(r,2010);assert.equal(host.hp,2);assert.equal(g1.hp,1);
  syncAt(r,2050);assert.equal(host.mail.length,1);assert.equal(g1.mail.length,1);
  assert.equal(host.mail[0].kind,'drain');assert.equal(g1.mail[0].kind,'life');
}
for(const abort of ['finish','out','phoenix','lost','guard','safe','stunned']){
  const r=spiritRoom(),[h,g]=r.players;
  syncAt(r,100);
  if(abort==='lost')h.hp=0;else if(abort==='phoenix')h.flameEnd=450;else h[abort]=true;
  syncAt(r,310);syncAt(r,2150);assert.equal(g.hp,0);assert.equal(h.mail.length,0);
  assert(h.rider==null&&g.host==null);
}
{
  const r=spiritRoom(),[p,t,o]=r.players;p.flameEnd=360;t.hp=o.hp=3;
  p.x=.76;t.x=1.05;o.x=1.8;syncAt(r,20);assert.equal(t.hp,3);
  p.x=1.31;syncAt(r,390);assert.equal(t.hp,2);assert.equal(t.mail[0].kind,'burn');
  p.x=1;t.immune=false;t.mail=[];syncAt(r,1290);assert.equal(t.hp,2);
  syncAt(r,2999);assert(p.phoenix);
  p.x=1.8;syncAt(r,3000);assert.equal(o.hp,3);assert(!p.phoenix);
}
{
  const r=spiritRoom(),[t,p,o]=r.players;
  p.hp=o.hp=3;o.x=3.5;
  const late={...joiner('bunny',start),slot:3,x:4};r.players.push(late);
  const move={x:1,y:.5,v:0,hp:3,points:0,tick:12};
  const fire={power:'waves',tick:12,n:1,shot:{slots:[0],left:.4,right:1.6}};
  raceUpdate(r,p,{move,fire},start+100);syncAt(r,100);
  assert.equal(t.hp,2);assert.equal(t.mail.length,1);assert.equal(o.hp,3);
  t.immune=false;t.mail=[];syncAt(r,2000);assert.equal(t.hp,2);
  o.x=2.63;syncAt(r,3099);assert.equal(o.hp,2);assert.equal(o.mail.length,1);
  late.x=1.9;syncAt(r,3100);assert.equal(late.hp,3);assert(!p.wave);
}
console.log('One rider, one transfer at 2s, interruption and phoenix contact passed');

{
  const r=spiritRoom(),[h,g]=r.players;r.players.pop();
  Object.assign(h,{x:14,raceX:14,tick:1000});
  Object.assign(g,{x:20,raceX:11,tick:1000,points:264,wasGhost:true});
  const ghostMove=(tick,x,hp,raceX)=>raceUpdate(r,g,{move:{tick,x,y:.4,v:1,hp,raceX,stars:0,points:264}},start+tick/120*1000);
  ghostMove(1120,21,0,21);assert.equal(g.raceX,11);
  ghostMove(1240,22,1,11.42);assert.equal(g.raceX,11.42);
  advanceRoom(r,bell+999);assert.equal(r.goal,14);assert.equal(h.finish,ROUND_TICKS);
  assert.equal(g.mark.position,22);assert.equal(g.mark.x,11.42);
  assert.equal(standings(r.players)[1].meters,274);
}
console.log('Unscored ghost travel, shield and wall release passed');
