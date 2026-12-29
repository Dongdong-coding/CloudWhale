'use strict';
// World units are relative to the playable height, including in portrait mode.
const LAP=600;
const clamp=(v,lo,hi)=>Math.min(hi,Math.max(lo,v));
const PICKUP_WIDTH={star:.0408,onigiri:.043,wing:.0505,treasure:.0492,ruby:.0408};
const PICKUP_SCALE=1.3;
function pickupWidth(kind,pulse=0){
  return PICKUP_SCALE*(PICKUP_WIDTH[kind]+(kind==='treasure'?0:pulse*.5));
}
function tunnelWidth(meters,narrow,t){
  const width=.78-.34*clamp(meters/LAP,0,1);
  if(!narrow)return width;
  const depth=clamp(Math.min(t-narrow.from,narrow.to-t)/narrow.ramp,0,1);
  return width+(narrow.width-width)*easeLane(depth);
}
function easeLane(t){return t*t*(3-2*t);}
function trailAt(a,b,t){
  return a.y+(b.y-a.y)*easeLane(t)+b.bend*Math.sin(Math.PI*t)**2;
}
// Adjacent sections share their end samples. Both drawing and contact use these
// same outlines, even when an impact spans a seam between two sections.
class IceTunnel {
  constructor(start){
    this.sections=[];
    this.extend({...start,x:-2},start);
  }
  extend(a,b){
    const w=b.x-a.x, n=Math.ceil(w*96);
    const roof=new Float32Array(n+1),floor=new Float32Array(n+1);
    const first=a.kind==='fork'?.5:a.y,last=b.kind==='fork'?.5:b.y;
    for(let i=0;i<=n;i++){
      const t=i/n,x=a.x+w*t,half=tunnelWidth(x*24,b.narrow,t)*.5;
      const center=a.center+(b.center-a.center)*easeLane(t)+(b.cove||0)*Math.sin(Math.PI*t)**2;
      const ripple=.007*Math.sin(13*x)+.003*Math.cos(35*x)+.002*Math.sin(71*x);
      // Shift both sides together to leave room for the entire steel circle.
      const lane=first+(last-first)*easeLane(t)+(b.bend||0)*Math.sin(Math.PI*t)**2;
      const room=Math.max(0,half-.133);
      const y=clamp(clamp(center+ripple,lane-room,lane+room),half+.063,1-half-.063);
      roof[i]=y-half;
      floor[i]=y+half;
    }
    this.sections.push({x:a.x,end:b.x,w,n,roof,floor,narrow:b.narrow,layer:null});
  }
  section(x){
    for(const seg of this.sections)if(x>=seg.x&&x<=seg.end)return seg;
  }
  edge(seg,x,upper){
    const at=clamp((x-seg.x)*seg.n/seg.w,0,seg.n);
    const i=Math.min(Math.floor(at),seg.n-1),line=upper?seg.roof:seg.floor;
    return line[i]+(line[i+1]-line[i])*(at-i);
  }
  fits(x,y,travel){
    for(let i=-2;i<=2;i++){
      const px=x+i*.037,seg=this.section(px);
      if(!seg||y-travel<this.edge(seg,px,true)||y+travel>this.edge(seg,px,false))return false;
    }
    return true;
  }
  chip(x,upper,radius,depth){
    for(const seg of this.sections){
      if(seg.x>x+radius||seg.end<x-radius)continue;
      const line=upper?seg.roof:seg.floor;
      for(let i=0;i<=seg.n;i++){
        const u=(seg.x+seg.w*i/seg.n-x)/radius;
        if(Math.abs(u)>=1)continue;
        const remaining=upper?line[i]-.024:.976-line[i];
        const d=Math.min(depth*fracture(u),remaining*.48);
        line[i]+=upper?-d:d;
      }
      seg.layer=null;
    }
  }
  discard(x){
    while(this.sections.length&&this.sections[0].end<x)this.sections.shift();
  }
}
// A broad central chip with two uneven shoulders. Repeated hits add depth.
function fracture(u){
  const slope=Math.abs(u);
  return (1-slope)*(.94+.12*Math.cos(15*u)+.08*Math.sin(25*u));
}
function wallShift(r){
  return r.gate.kind==='squeeze'&&!r.upper?-r.gate.shift:r.gate.shift;
}
function rockEdge(r,col,upper){
  const mask=SURFACES[r.type];
  const original=(upper?mask.bottom:mask.top)[col]*r.h*.01;
  return original+(upper?-(r.lowerCuts?.[col]||0):(r.upperCuts?.[col]||0));
}
function chipRock(r,x,upper,radius,depth){
  const mask=SURFACES[r.type];
  const cuts=upper?(r.lowerCuts??=new Float32Array(36)):(r.upperCuts??=new Float32Array(36));
  for(let i=0;i<36;i++){
    const u=(r.x+(i+.5)*r.w/36-x)/radius;
    if(Math.abs(u)>=1||mask.top[i]>=mask.bottom[i])continue;
    const limit=(mask.bottom[i]-mask.top[i])*r.h*.0045;
    cuts[i]+=Math.min((limit-cuts[i])*.56,depth*fracture(u));
  }
}
