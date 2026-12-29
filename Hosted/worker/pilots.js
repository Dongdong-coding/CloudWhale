'use strict';
// Game credentials are separate from the site owner's identity. No account
// names, session cookies or internal player ids are sent to fellow racers.
const validNick=n=>typeof n==='string'&&/^[가-힣a-zA-Z0-9_]{2,10}$/.test(n);
// Count characters, not the UTF-16 halves of an emoji. A pre-existing
// password may have been accepted under the old ten-code-unit check.
const validPass=(p,existing=false)=>typeof p==='string'&&!Bcrypt.truncates(p)&&
  (Array.from(p).length>=6||(existing&&p.length>=10));
const hex=async v=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(v))),b=>b.toString(16).padStart(2,'0')).join('');
async function signedPlayer(request,db){
  const token=request.headers.get('Cookie')?.match(/(?:^|;\s*)cw_pilot=([a-f0-9-]{36})(?:;|$)/)?.[1];
  return token?db.prepare('SELECT p.uid,p.nick,s.digest FROM pilots p JOIN sessions s ON s.uid=p.uid WHERE s.digest=? AND s.expires>?').bind(await hex(token),Date.now()).first():null;
}
async function details(db,p){
  if(!p)return null;
  const [summary,recent]=await db.batch([
    db.prepare('SELECT count(*) as games,coalesce(max(meters),0) as best,coalesce(max(points),0) as score,coalesce(sum(xp),0) as xp,coalesce(sum(place=1),0) as wins FROM runs WHERE uid=? AND xp IS NOT NULL').bind(p.uid),
    db.prepare('SELECT hero,mode,meters,points,place,xp,stars FROM runs WHERE uid=? AND xp IS NOT NULL ORDER BY since DESC LIMIT 5').bind(p.uid)
  ]);
  const stats=summary.results[0];
  return {nick:p.nick,...stats,recent:recent.results,level:1+Math.floor(stats.xp/100)};
}
function accountReply(profile,token,more={}){
  const h={'Cache-Control':'private, no-store'};
  if(token!==undefined)h['Set-Cookie']='cw_pilot='+token+'; Path=/; HttpOnly; SameSite=Lax; Secure; Max-Age='+(token?2592000:0);
  return Response.json({profile,...more},{headers:h});
}
async function limitAuth(db,request,account){
  const now=Date.now(),tags=['user:'+account,'net:'+(request.headers.get('CF-Connecting-IP')||'unknown')];
  const calls=await Promise.all(tags.map(async t=>db.prepare('INSERT INTO attempts(tag,n,until) VALUES(?,1,?) ON CONFLICT(tag) DO UPDATE SET n=CASE WHEN until<=? THEN 1 ELSE n+1 END,until=CASE WHEN until<=? THEN excluded.until ELSE until END RETURNING n').bind(await hex(t),now+300000,now,now)));
  const [a,b]=await db.batch(calls);
  return a.results[0].n<=12&&b.results[0].n<=60;
}
async function accountAPI(request,env){
  const db=env.DB;
  if(request.method!=='POST'||!request.headers.get('Content-Type')?.startsWith('application/json'))return fail('지원하지 않는 요청',405);
  if((request.headers.get('Sec-Fetch-Site')||'same-origin')==='cross-site')return fail('접속 주소를 확인해 주세요.',403);
  if(Number(request.headers.get('Content-Length')||0)>2400)return fail('입력 길이를 확인해 주세요.',413);
  const b=await request.json().catch(()=>null);
  if(!b)return fail('입력값을 확인해 주세요.');
  const op=b.op,nick=typeof b.nick==='string'?b.nick.trim().normalize('NFC'):'';
  if(op==='signup'||op==='login'){
    const login=typeof b.login==='string'?b.login.trim().toLowerCase():'';
    if(op==='signup'&&!/^[a-z0-9_]{6,24}$/.test(login))return fail('아이디는 영문, 숫자, 밑줄로 6~24자예요.');
    if(op==='login'&&!/^[a-z0-9_]{4,24}$/.test(login))return fail('가입한 아이디를 확인해 주세요.');
    if(!validPass(b.pass,op==='login'))return fail('비밀번호는 6자 이상, 72바이트 이내로 적어 주세요.');
    if(op==='signup'&&!validNick(nick))return fail('닉네임은 한글, 영문, 숫자, 밑줄로 2~10자예요.');
    if(!await limitAuth(db,request,login))return fail('시도가 많아요. 5분 뒤 다시 시도해 주세요.',429);
    let player;
    if(op==='signup'){
      const uid=crypto.randomUUID();
      const created=await db.prepare('INSERT OR IGNORE INTO pilots(uid,login,pass,nick) VALUES(?,?,?,?)').bind(uid,login,Bcrypt.hashSync(b.pass,10),nick).run();
      if(!created.meta.changes)return fail('이미 사용 중인 아이디나 닉네임이에요.',409);
      player={uid,nick};
    }else{
      player=await db.prepare('SELECT uid,nick,pass FROM pilots WHERE login=?').bind(login).first();
      if(!player)Bcrypt.hashSync(b.pass,10);
      if(!player||!Bcrypt.compareSync(b.pass,player.pass))return fail('아이디와 비밀번호를 확인해 주세요.',401);
    }
    const token=crypto.randomUUID(),now=Date.now();
    await db.batch([
      db.prepare('DELETE FROM sessions WHERE expires<?').bind(now),
      db.prepare('DELETE FROM attempts WHERE until<?').bind(now),
      db.prepare('DELETE FROM runs WHERE xp IS NULL AND since<?').bind(now-86400000),
      db.prepare('INSERT INTO sessions(digest,uid,expires) VALUES(?,?,?)').bind(await hex(token),player.uid,now+2592000000)
    ]);
    return accountReply(await details(db,player),token);
  }
  const p=await signedPlayer(request,db);
  if(op==='me')return accountReply(await details(db,p));
  if(!p)return fail('로그인이 필요해요.',401);
  if(op==='logout'){
    await db.prepare('DELETE FROM sessions WHERE digest=?').bind(p.digest).run();
    return accountReply(null,'');
  }
  if(op==='remove'&&b.confirm==='remove'){
    const current=await db.prepare('SELECT login,pass FROM pilots WHERE uid=?').bind(p.uid).first();
    if(!current||!await limitAuth(db,request,current.login))return fail('잠시 후 다시 시도해 주세요.',429);
    if(!validPass(b.pass,true)||!Bcrypt.compareSync(b.pass,current.pass))return fail('현재 비밀번호를 확인해 주세요.',401);
    // Both foreign keys cascade only from the authenticated user's row.
    await db.prepare('DELETE FROM pilots WHERE uid=?').bind(p.uid).run();
    return accountReply(null,'');
  }
  if(op==='nick'){
    if(!validNick(nick))return fail('닉네임은 한글, 영문, 숫자, 밑줄로 2~10자예요.');
    const edited=await db.prepare('UPDATE OR IGNORE pilots SET nick=? WHERE uid=?').bind(nick,p.uid).run();
    if(!edited.meta.changes&&p.nick!==nick)return fail('이미 사용 중인 닉네임이에요.',409);
    p.nick=nick;return accountReply(await details(db,p));
  }
  if(op==='start'&&ids.includes(b.hero)){
    const race=crypto.randomUUID();
    await db.prepare('INSERT INTO runs(uid,race,hero,mode,since) VALUES(?,?,?,?,?)').bind(p.uid,race,b.hero,'solo',Date.now()).run();
    return reply({race});
  }
  if(op==='score'&&typeof b.race==='string'){
    const {meters,points,place,stars}=b;
    if(![meters,points,place,stars].every(Number.isInteger)||meters<0||meters>Math.ceil(SECONDS*24*MAX_SPEED)||points<0||points>999999||place<0||place>4||stars<0||stars>3000)return fail('기록을 확인해 주세요.');
    const xp=earned(meters,stars,place);
    const result=await db.prepare('UPDATE runs SET meters=?,points=?,place=?,stars=?,xp=? WHERE uid=? AND race=? AND mode=? AND xp IS NULL AND since<=?').bind(
      meters,points,place,stars,xp,p.uid,b.race,'solo',Date.now()-(SECONDS-1)*1000).run();
    if(!result.meta.changes)return fail('이미 끝났거나 유효하지 않은 경기예요.',409);
    return accountReply(await details(db,p),undefined,{gain:xp});
  }
  return fail('지원하지 않는 요청');
}
