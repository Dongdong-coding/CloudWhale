'use strict';
const ids=['fly','falcon','bunny','panda'];
const reply=(body,status=200)=>Response.json(body,{status,headers:{'Cache-Control':'no-store'}});
const fail=(msg,status=400)=>reply({error:msg},status);
const random=()=>crypto.getRandomValues(new Uint32Array(1))[0];
function joiner(id,now){
  return {key:crypto.randomUUID(),id,seen:now,tick:0,x:0,raceX:0,y:.495,hp:3,points:0,v:0,mail:[],serial:0,action:0};
}
function report(code,room,p,issue=false){
  return reply({code,key:issue?p.key:undefined,index:room.players.indexOf(p),seed:room.seed,now:Date.now(),
    start:room.start,goal:room.goal,chase:room.chase,end:room.end,closed:room.closed,mail:p.mail,players:room.players.map(o=>({
      id:ids.includes(o.id)?o.id:ids[0],nick:o.nick,x:o.x,raceX:o.raceX??o.x,y:o.y,hp:o.hp,v:o.v,tick:o.tick,points:o.points,out:o.out,finish:o.finish,iced:o.iced,
      host:o.host,rider:o.rider,linkAt:o.linkAt,phoenix:o.phoenix,
      mark:o.mark,stars:o.stars,cam:p.finish===ROUND_TICKS&&!o.finish?o.cam:undefined
    }))});
}
function command(p,kind,now,source){
  p.mail.push({n:++p.serial,kind,source});
  if(kind==='gust')return;
  if(kind==='life'){p.hp=1;p.safe=true;p.immune=true;}
  else if(kind==='drain'||!p.guard)p.hp=Math.max(0,p.hp-1);
  p.until=now+1400;p.immune=true;
}
function advanceRoom(room,now){
  const bell=room.start+SECONDS*1000;
  if(room.end||now<bell)return;
  const active=room.players.filter(p=>!p.out);
  if(!active.length){room.end=true;return;}
  if(room.goal==null){
    // Accept in-flight final samples, never samples later than tick 18000.
    if(now<bell+950&&active.some(p=>p.tick<ROUND_TICKS))return;
    room.goal=Math.max(...active.map(p=>p.raceX??p.x));
    room.chase=now+300;
    for(const p of active){
      p.mark=recordAtBell(p);
      if(p.mark.x===room.goal){p.finish=ROUND_TICKS;p.mail=[];}
    }
  }
  const end=room.chase+GRACE*1000;
  if(now>=end&&(active.every(p=>p.finish||p.tick>=END_TICKS)||now>=end+900))room.end=true;
}
function raceUpdate(room,p,input,now){
  if(room.end||now<room.start||p.out||p.finish)return;
  const s=input.move,chasing=room.goal!=null;
  if(!s||![s.x,s.y,s.v,s.hp,s.points].every(Number.isFinite)||!Number.isInteger(s.tick))return;
  const elapsed=chasing?now-room.chase:now-room.start;
  const limit=(chasing?ROUND_TICKS:0)+Math.floor((elapsed+350)*RATE/1000);
  if(s.tick<=p.tick||s.tick>Math.min(chasing?END_TICKS:ROUND_TICKS,limit))return;
  if(s.x<p.x||s.x>p.x+(s.tick-p.tick)/RATE*MAX_SPEED+.002)return;
  p.mail=p.mail.filter(e=>e.n>Math.min(input.ack||0,p.serial));
  if(!p.mail.length){
    p.hp=Math.max(0,Math.min(3,Math.floor(s.hp)));
    p.immune=!!s.immune||now<p.until;p.safe=!!s.safe;
    p.stunned=!!s.stunned;p.guard=!!s.guard;p.iced=!!s.iced;
  }
  const before=p.tick,x=p.raceX??p.x;
  // Exclude all ghost travel, including the part of a packet which occurs
  // before an acknowledged resurrection. Never convert the gap to points.
  const ghostFlight=p.wasGhost&&s.hp===0;
  const requested=Number.isFinite(s.raceX)?s.raceX:s.x;
  p.raceX=ghostFlight?x:Math.max(x,Math.min(requested,x+(s.x-p.x)));
  p.wasGhost=s.hp===0;
  p.tick=s.tick;p.x=s.x;p.y=Math.min(.97,Math.max(.03,s.y));
  if(p.wave&&Array.isArray(s.waveView)&&s.waveView.length===2&&s.waveView.every(Number.isFinite)){
    p.wave.left=Math.min(1.8,Math.max(0,s.waveView[0]));
    p.wave.right=Math.min(7.2,Math.max(0,s.waveView[1]));
  }
  if(!ghostFlight)p.stars=Math.min(3000,Math.max(0,Math.floor(Number(s.stars)||0)));
  p.v=Math.min(MAX_SPEED,Math.max(0,s.v));if(!ghostFlight)p.points=Math.max(0,Math.min(999999,Math.floor(s.points)));
  if(s.tick>=ROUND_TICKS-RATE&&Array.isArray(s.cam)&&s.cam.length<=8&&
    s.cam.every(row=>Array.isArray(row)&&row.length<=96&&row.every(n=>Number.isFinite(n)&&Math.abs(n)<=1000000)))p.cam=s.cam;
  if(chasing&&p.raceX+1e-8>=room.goal){
    p.x-=p.raceX-room.goal;p.raceX=room.goal;p.mail=[];
    // Resolve order by the actual crossing tick, independent of network order.
    p.finish=Number.isInteger(s.finish)&&s.finish>Math.max(before,ROUND_TICKS)&&s.finish<=s.tick&&
      x+(s.finish-before)/RATE*MAX_SPEED+.002>=room.goal?s.finish:s.tick;
    return;
  }
  if(s.tick===ROUND_TICKS||s.tick===END_TICKS)return;
  const roster=room.players.filter(r=>!r.out&&!r.finish&&now-r.seen<2200&&!r.mail.length);
  if(!roster.includes(p))return;
  if(p.hp&&Number.isSafeInteger(input.fire?.n)&&input.fire.n>p.action){
    p.action=input.fire.n;
    const {power,shot,tick}=input.fire;
    if(!Number.isInteger(tick)||tick>p.tick||tick<p.tick-RATE||p.stunned)return;
    if(p.id==='falcon'&&power==='phoenix'){
      p.flameEnd=tick+PHOENIX_TICKS;
      p.fireHits=0;p.sweep={};p.phoenix=true;
      return;
    }
    if(now<(p.reload||0))return;
    p.reload=now+650;
    if(p.id==='fly'&&power==='waves'){
      if(!Array.isArray(shot?.slots)||shot.slots.length>5||!Number.isFinite(shot.left)||!Number.isFinite(shot.right))return;
      p.wave={end:tick+WAVE_TICKS,hits:0,left:Math.min(1.8,Math.max(0,shot.left)),right:Math.min(7.2,Math.max(0,shot.right))};
    }
    for(const t of skillTargets(p,roster,power,shot,.28)){
      if(power==='waves')p.wave.hits|=1<<t.slot;
      command(t,power==='gust'?'gust':'attack',now,p.id);
    }
  }
}
function roomPowers(room,now){
  if(room.end||now<room.start)return;
  const tick=room.chase==null?Math.min(ROUND_TICKS,Math.floor((now-room.start)*RATE/1000)):
    Math.min(END_TICKS,ROUND_TICKS+Math.max(0,Math.floor((now-room.chase)*RATE/1000)));
  const rows=room.players;
  for(const p of rows){
    if(p.dropped&&p.retryAt==null)p.retryAt=tick+67;
    if(tick>=p.retryAt){delete p.retryAt;delete p.dropped;}
    p.busy=p.mail.length>0||now-p.seen>1400;
    p.phoenix=!!(p.hp&&!p.out&&!p.finish&&p.flameEnd>tick);
    if(!p.phoenix)delete p.sweep;
    if(p.wave&&(!p.hp||p.out||p.finish||tick>=p.wave.end))delete p.wave;
  }
  // Bring asynchronous snapshots to the same clock before testing contact.
  const project=r=>r.x+r.v*Math.max(0,Math.min(.2,(tick-r.tick)/RATE));
  for(const p of rows){
    if(p.wave&&!p.busy&&p.hp){
      const wave=p.wave,x=project(p);
      for(const o of rows){
        if(o===p||o.busy||!waveContact(wave.hits,o,project(o)-x,wave.left,wave.right))continue;
        wave.hits|=1<<o.slot;
        command(o,'attack',now,p.id);o.busy=true;
      }
    }
    if(!p.phoenix||p.busy)continue;
    const sweep=p.sweep??={};
    for(const o of rows){
      if(o===p||o.finish||o.out||p.fireHits&(1<<o.slot))continue;
      const a={...p,x:project(p)},b={...o,x:project(o)};
      if(!o.busy&&fireContact(a,b,sweep[o.slot])){
        p.fireHits|=1<<o.slot;
        command(o,'burn',now,p.id);o.busy=true;
      }
      sweep[o.slot]=[b.x-a.x,b.y-a.y];
    }
  }
  // A lost connection releases the other pilot. Never award life twice
  // when either browser retries a request or acknowledges late.
  for(const g of rows){
    if(g.host==null)continue;
    const h=rows[g.host];
    if(!h||now-g.seen>1400||now-h.seen>1400){
      g.host=null;g.linkAt=0;
      if(h){h.rider=null;h.linkAt=0;}
    }
  }
  updateRides(rows,tick,(g,h)=>{
    command(h,'drain',now,g.id);command(g,'life',now,h.id);
    g.busy=h.busy=true;
  },tick<END_TICKS&&tick!==ROUND_TICKS);
}
async function saveRoom(db,room){
  const saves=[];
  for(const p of standings(room.players)){
    if(!p.uid||p.out)continue;
    const {meters,place}=p;
    saves.push(db.prepare('INSERT OR IGNORE INTO runs(uid,race,hero,mode,since,meters,points,stars,place,xp) SELECT uid,?,?,?,?,?,?,?,?,? FROM pilots WHERE uid=?').bind(
      p.key,p.id,'online',room.start,meters,p.points,p.stars||0,place,earned(meters,p.stars||0,place),p.uid));
  }
  if(saves.length)await db.batch(saves);
}
const code='aurora';
async function roomAPI(request,env){
  if(request.method!=='POST'||!request.headers.get('Content-Type')?.startsWith('application/json'))return fail('요청 형식 오류',405);
  if(+(request.headers.get('Content-Length')||0)>4096)return fail('요청이 너무 깁니다.',413);
  let body;
  try{body=await request.json()}catch{return fail('요청 형식 오류')}
  if(!body||typeof body!=='object')return fail('잘못된 요청');
  const {op,id,key}=body,db=env.DB;
  if(op==='join'&&body.version!==18)return fail('새 버전으로 새로고침한 뒤 다시 입장해 주세요.',409);
  if(op==='join'&&!ids.includes(id))return fail('캐릭터를 선택해 주세요.');
  const profile=op==='join'?await signedPlayer(request,db):null;
  for(let attempt=0;attempt<8;attempt++){
    const now=Date.now();
    const row=await db.prepare('SELECT state,rev FROM race_rooms WHERE code=?').bind(code).first();
    const room=row?JSON.parse(row.state):{seed:random(),players:[],start:0,end:false};
    if(room.previous&&room.previous.until<now)delete room.previous;
    if(room.previous&&key){
      const prior=room.previous.players.find(o=>o.key===key);
      if(prior)return report(code,room.previous,prior);
    }
    if(!room.start)room.players=room.players.filter(o=>now-o.seen<20000);
    let p=room.players.find(o=>o.key===key);
    if(op==='join'){
      if(room.end||room.start&&now-room.start>(SECONDS+GRACE+4)*1000||room.players.every(o=>o.out||now-o.seen>20000)){
        if(room.end)room.previous={players:room.players,start:room.start,seed:room.seed,goal:room.goal,chase:room.chase,end:true,until:now+60000};
        room.players=[];room.start=0;room.end=false;room.seed=random();delete room.stopAt;delete room.goal;delete room.chase;
      }
      if(room.start)return fail('레이스 진행 중 · 약 '+Math.max(1,Math.ceil((room.start-now)/1000+SECONDS+GRACE+2))+'초 이내에 다시 열려요.',409);
      if(room.players.length>=5)return fail('대기실에 5명이 모두 모였어요.',409);
      if(profile&&room.players.some(o=>o.uid===profile.uid))return fail('다른 기기에서 이미 참가 중이에요.',409);
      p=joiner(id,now);if(profile){p.nick=profile.nick;p.uid=profile.uid;}room.players.push(p);
    }else{
      if(!p||p.out)return fail('대기실에 다시 입장해 주세요.',403);
      if(room.end){await saveRoom(db,room);return report(code,room,p);}
      if(op==='leave'){
        if(room.start){p.out=!p.finish;roomPowers(room,now);}
        else room.players.splice(room.players.indexOf(p),1);
      }else if(op==='start'){
        if(p!==room.players[0])return fail('방장만 출발할 수 있어요.',403);
        if(room.players.length<2)return fail('친구가 들어오면 출발할 수 있어요.');
        if(!room.start){
          room.start=now+3500;
          room.players.forEach((r,i)=>r.slot=i);
        }
      }else if(op!=='sync')return fail('잘못된 요청');
      if(room.start&&op==='sync'){
        for(const r of room.players)if(now-r.seen>20000)r.out=true;
        raceUpdate(room,p,body,now);
        advanceRoom(room,now);
        p.seen=now;roomPowers(room,now);
      }
    }
    p.seen=now;
    const args=[JSON.stringify(room),code];
    const saved=row?await db.prepare('UPDATE race_rooms SET state=?,rev=rev+1 WHERE code=? AND rev=?').bind(...args,row.rev).run()
      :await db.prepare('INSERT OR IGNORE INTO race_rooms(state,code,rev,expires) VALUES (?,?,0,?)').bind(...args,now+900000).run();
    if(saved.meta.changes){
      if(room.end)await saveRoom(db,room);
      return report(code,room,p,op==='join');
    }
  }
  return fail('동기화 재시도',503);
}
