import assert from 'node:assert/strict';
import {once} from 'node:events';
import {createGameServer} from '../tools/dev.mjs';

const server=createGameServer();
server.listen(0,'127.0.0.1');
await once(server,'listening');
const origin='http://127.0.0.1:'+server.address().port;
async function post(api,body,cookie=''){
  const response=await fetch(origin+'/api/'+api,{
    method:'POST',headers:{'Content-Type':'application/json',Origin:origin,Cookie:cookie},
    body:JSON.stringify(body)
  });
  const result=await response.json();
  assert.equal(response.status,200,result.error);
  return {result,cookie:response.headers.get('set-cookie')?.split(';')[0]};
}

try{
  const html=await (await fetch(origin+'/')).text();
  assert.match(html,/구름고래/);
  const sources=[...html.matchAll(/<script[^>]+src="([^"]+)"/g)].map(m=>m[1]);
  const online=sources.find(name=>name.startsWith('online.js'));
  assert(online);
  for(const src of sources)assert.equal((await fetch(origin+'/'+src,{method:'HEAD'})).status,200,src);
  const js=await (await fetch(origin+'/'+online)).text();
  const version=Number(js.match(/version:\s*(\d+)/)?.[1]);
  assert(Number.isInteger(version));
  const media=await fetch(origin+'/skyride.mp3',{headers:{Range:'bytes=0-1'}});
  assert.equal(media.status,206);
  assert.equal((await media.arrayBuffer()).byteLength,2);

  const account={login:'localpilot',pass:crypto.randomUUID(),nick:'연습비행'};
  const signup=await post('player',{op:'signup',...account});
  assert.equal(signup.result.profile.nick,account.nick);
  await post('player',{op:'logout'},signup.cookie);
  const {cookie}=await post('player',{op:'login',...account});
  assert.equal((await post('player',{op:'me'},cookie)).result.profile.nick,account.nick);

  const {result:first}=await post('race',{op:'join',id:'fly',version},cookie);
  const {result:second}=await post('race',{op:'join',id:'falcon',version});
  assert.equal(second.players.length,2);
  assert.equal(second.players[0].nick,account.nick);
  const {result:host}=await post('race',{op:'start',key:first.key});
  const {result:guest}=await post('race',{op:'sync',key:second.key});
  assert(host.start>0);
  assert.equal(guest.start,host.start);
  assert.equal(guest.seed,host.seed);
  console.log('Local web assets, audio range, signup, re-login and two-player start passed.');
}finally{
  server.close();
  await once(server,'close');
}
