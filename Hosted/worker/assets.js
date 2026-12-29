// Deploy as a single Worker module. The app bundle and this module use
// identical bytes, including the local soundtrack and both impact samples.
const types={html:'text/html;charset=utf-8',js:'text/javascript;charset=utf-8',css:'text/css;charset=utf-8',
  webp:'image/webp',png:'image/png',mp3:'audio/mpeg',webmanifest:'application/manifest+json'};
function file(request,name){
  const body=files[name];
  if(typeof body!=='string')return new Response('Not found',{status:404});
  const type=name.split('.').pop();
  const data=Uint8Array.from(atob(body),c=>c.charCodeAt(0));
  const h={'Content-Type':types[type],'Cache-Control':'no-cache','Accept-Ranges':'bytes'};
  const range=request.headers.get('Range')?.match(/^bytes=(\d+)-(\d*)$/);
  if(range){
    const a=Number(range[1]),b=Math.min(data.length-1,range[2]?Number(range[2]):data.length-1);
    if(b<a)return new Response(null,{status:416});
    h['Content-Range']='bytes '+a+'-'+b+'/'+data.length;
    return new Response(data.subarray(a,b+1),{status:206,headers:h});
  }
  return new Response(request.method==='HEAD'?null:data,{headers:h});
}
export default {
  async fetch(request,env){
    const path=new URL(request.url).pathname;
    if(path==='/api/player')return accountAPI(request,env);
    if(path==='/api/race'){
      if(request.headers.get('Origin')==='null'){
        const h={'Access-Control-Allow-Origin':'null','Access-Control-Allow-Headers':'Content-Type','Access-Control-Allow-Methods':'POST, OPTIONS','Vary':'Origin'};
        if(request.method==='OPTIONS')return new Response(null,{status:204,headers:h});
        const r=await roomAPI(request,env);
        return new Response(r.body,{status:r.status,headers:{...Object.fromEntries(r.headers),...h}});
      }
      return roomAPI(request,env);
    }
    return file(request,path==='/'?'index.html':path.slice(1));
  }
};
