'use strict';
const VERSION='cloudwhale-v18-waves';
const index=new URL('./',self.registration.scope).href;
const music=new URL('skyride.mp3',index).href;
const files=['./','index.html','app.webmanifest','game.css?v=18','surfaces.js?v=18','ice.js?v=18','duel.js?v=18','course.js?v=18','flight.js?v=18','impact.js?v=18','bell.js?v=18','crash.js?v=18','race-cues.js?v=18','fx.js?v=18','crew.js?v=18','race.js?v=18','visuals.js?v=18','ice-art.js?v=18','profile.js?v=18','online.js?v=18','game.js?v=18','apple-touch-icon.png?v=18','icon192.png?v=18','icon512.png?v=18','skyride.mp3',
  ...'mini-fly1 mini-falcon1 mini-bunny1 mini-panda1 mini-fever mini-star mini-treasure'.split(' ').map(name=>'art/'+name+'.webp?v=18'),
  ...'cave crystals headwind caveTop caveBase caveIsle ruby onigiri heart golem falcon0 falcon1 falcon2 bunny0 bunny1 bunny2 panda0 panda1 panda2 batUp batDown pop wind heal spray fly0 fly1 fly2 star charge wing vortex jet waves ghost0 ghost1 ghost2 firebird0 firebird1 firebird2 double gust phoenix petal mend revive attract gold treasure fever caveIcon'.split(' ').map(name=>'art/'+name+'.webp?v=18')];
self.addEventListener('install',event=>event.waitUntil((async()=>{
  const store=await caches.open(VERSION);
  await store.addAll(files.map(path=>new Request(new URL(path,index),{cache:'reload'})));
  await self.skipWaiting();
})()));
self.addEventListener('activate',event=>event.waitUntil((async()=>{
  for(const name of await caches.keys()){
    if(name.startsWith('cloudwhale-')&&name!==VERSION)await caches.delete(name);
  }
  await self.clients.claim();
})()));
async function serve(request){
  const store=await caches.open(VERSION);
  // Always check for a new ruleset when opening a saved link. Keep the
  // self-contained copy for offline launches and brief network failures.
  if(request.mode==='navigate'){
    if(self.navigator.onLine===false){
      const local=await store.match(index);
      if(local)return local;
    }
    const abort=new AbortController();
    const timeout=setTimeout(()=>abort.abort(),3500);
    try{
      const page=await fetch(request,{cache:'no-cache',signal:abort.signal});
      if(page.status<500)return page;
    }catch{}finally{clearTimeout(timeout);}
    return (await store.match(index))||Response.error();
  }
  const response=await store.match(request.url);
  if(!response)return fetch(request);
  const range=request.headers.get('range');
  if(request.url!==music||!range)return response;
  // WebKit probes media with a two-byte range, including on the first offline launch.
  const match=/^bytes=(\d*)-(\d*)$/i.exec(range);
  const blob=await response.blob();
  const len=blob.size;
  const start=match && match[1]?Number(match[1]):Math.max(0,len-Number(match && match[2]));
  const end=match && match[1] && match[2]?Math.min(len-1,Number(match[2])):len-1;
  if(!match||start>end||start>=len)return new Response(null,{status:416,headers:{'Content-Range':'bytes */'+len}});
  return new Response(blob.slice(start,end+1,'audio/mpeg'),{status:206,headers:{
    'Content-Type':'audio/mpeg','Accept-Ranges':'bytes','Content-Length':String(end-start+1),
    'Content-Range':'bytes '+start+'-'+end+'/'+len
  }});
}
self.addEventListener('fetch',event=>{
  if(event.request.method!=='GET' || !event.request.url.startsWith(self.registration.scope))return;
  const url=new URL(event.request.url);
  // Let account login, callbacks and provider-owned routes pass through.
  if(event.request.mode==='navigate'){
    if(![index,index+'index.html'].includes(url.origin+url.pathname))return;
    if(url.search&&!/^\?(?:race|crew|journey|impact|route|powers|rings|bell|boost|ice|ride|wind)=\d+$/.test(url.search))return;
  }
  event.respondWith(serve(event.request));
});
