'use strict';
// Exact simulation clock shared by the client, CPU pilots and room referee.
const SECONDS=150,GRACE=5,RATE=120,ROUND_TICKS=SECONDS*RATE,END_TICKS=ROUND_TICKS+GRACE*RATE;
const BASE_XP=15,MAX_SPEED=1.64;
function earned(meters,stars,place){
  if(!place)return BASE_XP;
  return BASE_XP+Math.floor(meters/80)+Math.min(30,Math.floor(stars/10))+30-5*place;
}
function recordAtBell(p){
  return {x:p.raceX??p.x,position:p.x,points:p.points,stars:p.stars||0};
}
function standings(rows){
  // The extra time only decides places. The personal record stops at the bell.
  const table=rows.map(p=>{
    const mark=p.mark||recordAtBell(p);
    return {...p,meters:Math.floor(mark.x*24),stars:mark.stars,points:mark.points,place:0};
  }).sort((a,b)=>Number(!!a.out)-Number(!!b.out)||(a.finish||Infinity)-(b.finish||Infinity)||(b.raceX??b.x)-(a.raceX??a.x));
  table.forEach((p,i)=>{
    if(!p.finish||p.out)return;
    p.place=table[i-1]?.finish===p.finish?table[i-1].place:i+1;
  });
  return table;
}
const SIP_TICKS=2*RATE,PHOENIX_TICKS=3*RATE,WAVE_TICKS=3*RATE,GALE_SECONDS=2;
const RIVAL_WIDTH=.092,GHOST_WIDTH=RIVAL_WIDTH,PHOENIX_WIDTH=.273*.3136*3;
function waveContact(hits,o,dx,left,right){
  return !(hits&(1<<o.slot))&&o.hp>0&&!o.finish&&!o.out&&!o.immune&&!o.phoenix&&
    dx+RIVAL_WIDTH/2>=-left&&dx-RIVAL_WIDTH/2<=right;
}
function inDraft(x,left,o){
  const half=(o.hp?RIVAL_WIDTH:GHOST_WIDTH)/2;
  return !o.finish&&!o.out&&!o.phoenix&&o.x<x&&o.x+half>=x-left;
}
function skillTargets(p,roster,power,shot,lag=0){
  if(!p.hp||p.finish||p.out)return [];
  if(p.id==='falcon'&&power==='gust'){
    if(!Array.isArray(shot?.slots)||shot.slots.length>5||!Number.isFinite(shot.left))return [];
    // Targets are picked at the moment of casting. Allow for the time
    // between seeing a peer and receiving the packet at the referee.
    return roster.filter(o=>o!==p&&shot.slots.includes(o.slot)&&
      inDraft(p.x+lag,Math.min(shot.left,1.8)+2*lag,o));
  }
  const active=roster.filter(o=>o!==p&&o.hp>0&&!o.immune&&!o.out&&!o.finish);
  if(p.id==='fly'&&(power==='jet'||power==='waves')){
    // Initial snapshot only. The referee tracks subsequent wave contacts.
    // A jet locked onto scenery never also hurts a remote pilot.
    if(!Array.isArray(shot?.slots)||shot.slots.length>5)return [];
    const left=Math.min(1.8,Math.max(0,shot.left)),right=Math.min(7.2,Math.max(0,shot.right));
    const seen=active.filter(o=>shot.slots.includes(o.slot)&&o.x>=p.x-(power==='jet'?0:left)-.46&&o.x<=p.x+right+.46);
    return power==='jet'?seen.slice(0,1):seen;
  }
  return [];
}
function soulTarget(p,roster){
  if(p.hp||p.stunned||p.finish||p.out||p.host!=null||p.busy||p.dropped)return;
  return roster.filter(o=>o!==p&&!o.out&&!o.finish&&o.hp>0&&!o.safe&&!o.phoenix&&!o.guard&&!o.stunned&&
    !o.busy&&o.rider==null&&o.x>=p.x&&o.x-p.x<.095&&Math.abs(o.y-p.y)<.074)
    .sort((a,b)=>a.x-b.x)[0];
}
// Slot zero is a valid ID. A carrier and a ghost can each belong to only
// one pair. The two health changes happen in the same simulation tick.
function updateRides(rows,tick,transfer,attach=true){
  for(const g of rows){
    if(g.host==null)continue;
    const h=rows.find(p=>p.slot===g.host);
    const valid=h&&h.rider===g.slot&&!g.out&&!g.finish&&!g.hp&&h.hp&&!h.out&&!h.finish&&!h.phoenix&&!h.guard&&!h.safe&&!h.stunned;
    if(valid&&tick-g.linkAt<SIP_TICKS)continue;
    g.host=null;g.linkAt=0;
    if(h?.rider===g.slot){h.rider=null;h.linkAt=0;}
    if(valid)transfer(g,h);else g.dropped=true;
  }
  if(!attach)return;
  for(const g of rows){
    const h=soulTarget(g,rows);
    if(h){g.host=h.slot;h.rider=g.slot;g.linkAt=h.linkAt=tick;}
  }
}
// Sweep between two samples so a quick pass between network packets counts.
function fireContact(source,other,previous){
  if(!source.phoenix||source===other||!source.hp||source.out||source.finish||
      !other.hp||other.out||other.finish||other.immune||other.phoenix)return false;
  const x=(other.x-source.x)/(.45*PHOENIX_WIDTH+.028),y=(other.y-source.y)/(.245*PHOENIX_WIDTH+.019);
  if(x*x+y*y<=1)return true;
  if(!previous)return false;
  const dx=previous[0]/(.45*PHOENIX_WIDTH+.028)-x,dy=previous[1]/(.245*PHOENIX_WIDTH+.019)-y;
  const f=Math.max(0,Math.min(1,-(x*dx+y*dy)/(dx*dx+dy*dy||1)));
  return (x+f*dx)**2+(y+f*dy)**2<=1;
}
