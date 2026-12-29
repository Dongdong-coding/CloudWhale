'use strict';
// Keep the star route independent of ring placement. Every train slides a
// little within its safe stretch, away from the entrances of the split lanes.
const TRAINS=[46,137,255,402,489];
const SINGLES=[18,117,217,236,309,348,366,575,589];
const STAGGERS=new Set([137,255,291,384,402,507,589]);
const SHELVES=new Set([156,273,366,420,524]);
const TREASURE_CHANCE=.30;
function cruiseAt(meters){
  // Limit late acceleration for thumb control.
  return 1.2*(.40+.26*Math.min(1,meters/600)+.026*Math.min(1,Math.max(0,(meters-600)/600)));
}
class Course {
  constructor(random=Math.random){
    this.random=random;
    this.plan=[];
    this.lap=0;
    this.count=0;
    this.last={x:0,y:.495,center:.5,kind:'open'};
    this.lastEnemy=0;
    this.hoops=[];
    this.pickups=[];
    // One lottery per match. All clients use the same seeded map stream.
    this.treasureAt=random()<TREASURE_CHANCE?1545+Math.floor(random()*1620):null;
    this.treasure=null;
  }
  // A bag of authored phrases keeps useful breathing spaces between harder sections.
  prepare(){
    const at=this.lap*LAP;
    const rand=n=>Math.floor(this.random()*n);
    for(const m of SINGLES)this.hoops.push({m:at+m});
    for(const start of TRAINS){
      const count=6+rand(4),first=at+start-rand(4);
      for(let i=0;i<count;i++)this.hoops.push({m:first+i*2.125,train:at+start});
    }
    this.hoops.sort((a,b)=>a.m-b.m);
    // Rice balls and wings replace trail stars. Chests are rolled in flight.
    for(const m of [24,61,120,158,204,267,307,353,421,463,508,574]){
      const kind=[24,158,307,463].includes(m)?'wing':'onigiri';
      this.pickups.push({m:at+m+rand(7)-3,kind});
    }
    const pick=options=>options[Math.floor(this.random()*options.length)].split(' ');
    const section=(positions,types)=>{
      positions.forEach((m,i)=>this.plan.push({m:at+m,kind:types[i]}));
    };
    if(this.lap===0){
      section([18,46,72,96],['rise','dip','arch','fork']);
    }else{
      section([5,23,40,59,78,96],pick([
        'squeeze dip arch rise lift fork','dip arch rise pinch squeeze fork','lift rise pinch dip arch fork'
      ]));
    }
    section([117,137,156,177,197,217,236],pick([
      'dip low arch high fork dip squeeze','rise high arch low fork rise lift',
      'arch rise squeeze dip fork high low'
    ]));
    section([255,273,291,309,329,348,366,384],pick([
      'lift high low squeeze fork arch dip lift','squeeze low high lift fork dip rise squeeze',
      'high lift dip arch fork rise lift pinch'
    ]));
    section([402,420,437,454,471,489,507,524,541,558,575,589],pick([
      'lift high squeeze low fork rise pinch dip lift fork arch squeeze',
      'arch low lift high fork dip lift rise squeeze fork pinch low',
      'squeeze high low pinch fork rise dip squeeze arch fork lift high'
    ]));
    // Leave a wide entrance and exit at every fork. Vary the position,
    // taper and length of each short choke point independently per lap.
    const stretches=[this.lap?[23,40,59,78]:[72],[137,156,177],[255,273,291,309],
      [366,384,402],[420,437,454],[507,524,541]];
    for(const choices of stretches){
      const m=at+choices[rand(choices.length)];
      const gate=this.plan.find(g=>g.m===m);
      gate.narrow={from:.05+this.random()*.17,to:.78+this.random()*.17,
        ramp:.13+this.random()*.09,width:.202+.06*this.random()+.13*Math.max(0,1-m/LAP)};
    }
    ++this.lap;
  }
  extend(w){
    while(true){
      if(!this.plan.length)this.prepare();
      if(this.plan[0].m/24>w.x+4.6){
        if(this.treasureAt&&this.last.x*24>this.treasureAt+24)this.reserveTreasure(w);
        return;
      }
      this.place(w,this.plan.shift());
    }
  }
  reserveTreasure(w){
    // Reserve the same gap well before any player's suction can move stars.
    let best=-Infinity;
    for(let step=-56;step<=56;step++){
      const x=this.treasureAt/24+step*.012;
      const i=w.gates.findIndex(g=>g.x>x),a=w.gates[i-1],b=w.gates[i];
      const y=trailAt(a,b,(x-a.x)/(b.x-a.x));
      if(w.items.some(p=>Math.abs(x-p.x)<.099)||w.rings.some(g=>Math.abs(x-g.x)<.122))continue;
      if(!w.tunnel.fits(x,y,.05)||!this.fits(w.rocks,x,y,0,.045))continue;
      const clear=!w.foes.some(e=>Math.abs(e.x-x)<.14&&Math.abs(e.base-y)<.11+e.amplitude);
      const score=(clear?1:0)-Math.abs(step)*.005;
      if(score>best){this.treasure={x,y,kind:'treasure'};best=score;}
    }
    if(!this.treasure){this.treasureAt+=16;return;}
    this.treasureAt=null;
  }
  checkTreasure(w){
    const spot=this.treasure;
    if(!spot||w.x<spot.x-.97)return;
    this.treasure=null;
    spot.spawnAt=w.time;
    const index=w.items.findIndex(p=>p.x>spot.x);
    w.items.splice(index<0?w.items.length:index,0,spot);
  }
  place(w,{m,kind,narrow}){
    const x=m/24;
    const prior=this.last, span=x-prior.x;
    const level=Math.min(1,m/600);
    const starter=m<100;
    const random=this.random;
    const delta=()=>2*random()-1;
    const part=m%LAP;
    const shape=STAGGERS.has(part)?'stagger':SHELVES.has(part)?'shelf':'';
    const gate={x,y:.5,kind,shape,shift:0,swing:0,phase:random()*Math.PI*2};
    const lastSide=prior.y>.5?1:-1;
    const prefer=kind==='rise'||kind==='high'?-1:kind==='dip'||kind==='low'?1:-lastSide;
    let offset=kind==='arch'?.095:.138+.064*level;
    if(kind==='lift'||kind==='pinch'||kind==='squeeze')offset=.093;
    if(kind==='high'||kind==='low')offset=.213;
    let desire=starter?(m===18?.48:m===46?.58:.425):.5+prefer*offset+delta()*.035;
    // Approach and rejoin both lanes near mid-height.
    const junction=!starter&&(prior.kind==='fork'||this.plan[0]?.kind==='fork');
    if(junction)desire=.5+prefer*.019;
    // Start returning to the middle one turn sooner, before the split's entry ring.
    if(!starter&&this.plan[1]?.kind==='fork')desire=clamp(desire,.365,.635);
    // Leave time to change direction at the new cruise and boost speeds.
    gate.y=clamp(desire,prior.y-.219*span,prior.y+.171*span);
    const channel=starter?.54:(.49-.184*level)+(junction?.114:0);
    const island=(at,mid,width)=>{
      const type='caveIsle',h=width/1.75;
      w.rocks.push({gate,type,x:at-width/2,y:mid-h*.5,w:width,h,island:true});
    };
    const wall=(upper,edge,dx=0)=>{
      const type=upper?'caveTop':'caveBase';
      const mask=SURFACES[type];
      const depth=upper?edge:1-edge;
      const h=Math.max(.41,depth+.108);
      const width=Math.min(h*mask.aspect,starter?.78:shape==='stagger'?.46:.62);
      const y=edge-h*mask.edge;
      const anchor=mask.anchor;
      w.rocks.push({gate,type,x:x+dx-width*anchor,y,w:width,h,upper});
    };
    if(kind==='fork'){
      const upper=prior.y<.5;
      const offset=.121+.034*(1-level);
      gate.y=.5+(upper?-offset:offset);
      const width=.17+.054*(1-level);
      if(starter)island(x,.5,.27);
      else{
        island(x-width*.48,.49,width);
        island(x+width*.48,.51,width);
      }
    }else if(shape==='stagger'){
      // Put the first lip on the outside of the turn and the second past its apex.
      const shift=gate.y<prior.y?.127:-.127;
      wall(true,gate.y-channel/2,shift);
      wall(false,gate.y+channel/2,-shift);
    }else if(shape==='shelf'){
      // A floating ledge and a moving opening replace a straight shaft.
      const upper=gate.y>.5,sign=upper?-1:1;
      const gap=.166+(1-level)*.046;
      gate.rate=1.31+level*.44;
      gate.swing=.028+level*.016;
      island(x-.071,gate.y+sign*(gap+.092),.31);
      wall(!upper,gate.y-sign*(gap+.027),.052);
    }else if(kind==='rise'||kind==='dip'){
      const upper=kind==='dip';
      const clearance=(upper?gate.y:1-gate.y)-(junction?.198:.148);
      const depth=starter?(m===18?.24:.374):clearance-.028*random();
      wall(upper,upper?depth:1-depth);
    }else{
      const width=kind==='pinch'?channel-.035:kind==='lift'?channel+.1:kind==='squeeze'?channel+.107:channel;
      if(kind==='lift'||kind==='squeeze'){
        gate.swing=kind==='lift'?.046+level*.024:.052+level*.018;
        gate.rate=1.52+.53*level;
      }
      wall(true,gate.y-width/2);
      wall(false,gate.y+width/2);
    }
    // Center the tunnel on the safe path and keep both fork exits inside it.
    gate.center=kind==='fork'?.5:.5+(gate.y-.5)*.78;
    w.gates.push(gate);
    const lane=t=>prior.y+(gate.y-prior.y)*t*t*(3-2*t);
    const ex=prior.x+span*.54;
    const spacing=m<100?52:m<240?34:m<400?26:16;
    const patrol=ex*24>=58&&(ex-this.lastEnemy)*24>=spacing&&kind!=='fork'&&prior.kind!=='fork';
    // The trail bends away from the patrol. Leave its endpoints fixed at each opening.
    const side=lane(.54)>.5?-1:1;
    const climb=Math.abs(gate.y-prior.y);
    const arc=patrol?clamp(.044+level*.058-climb*.23-Math.max(0,climb/span-.16)*.29,.012,.09):0;
    gate.bend=-side*arc*Math.min(1,span*span);
    gate.cove=patrol?side*.042*level:0;
    if(narrow){
      if(this.hoops[0]?.m<=m)narrow.width=Math.max(.274,narrow.width);
      gate.narrow=narrow;
    }
    w.tunnel.extend(prior,gate);
    while(this.hoops.length&&this.hoops[0].m<=m){
      const point=this.hoops.shift(),px=point.m/24;
      w.rings.push({x:px,y:trailAt(prior,gate,(px-prior.x)/span),train:point.train});
    }
    // Align pickups with ring centers so gold stars cannot resemble arrows
    // on the rim. The previous endpoint may be next to a newly added hoop.
    const centerPickup=p=>{
      if(!p||p.kind==='treasure')return;
      let nearest=.087,match;
      for(const ring of w.rings){
        const dist=Math.abs(p.x-ring.x);
        if(dist<nearest){nearest=dist;match=ring;}
      }
      if(match){p.x=match.x;p.y=match.y;}
    };
    centerPickup(w.items[w.items.length-1]);
    const n=Math.max(2,Math.round(span/.287));
    for(let j=1;j<=n;j++){
      const t=j/n,px=prior.x+span*t;
      let pick='star';
      if(this.pickups[0]?.m<=(px+span/(2*n))*24)pick=this.pickups.shift().kind;
      const item={x:px,y:trailAt(prior,gate,t),kind:pick};
      centerPickup(item);
      w.items.push(item);
    }
    if(patrol){
      const imp=m>=145&&this.count%3!==0;
      const amplitude=(imp?.044:.037)-level*.022;
      const phase=random()*Math.PI*2;
      // Check the full travel envelope, including both wing poses and pickup bob.
      // Search both sides of the lane. An empty slot is preferable to blocking a star.
      let placed=false;
      const pair=imp&&(this.count%3===1||m>=400&&this.count%2===0);
      // Patrol a vertical strip between pickups. Keep the entire flight
      // envelope clear of the nearest stars, steel, moving lips and masonry.
      if(!imp){
        let best;
        for(let j=0;j<=26;j++){
          const t=.24+.02*j,px=prior.x+span*t,mid=trailAt(prior,gate,t);
          if(w.rings.some(r=>Math.abs(px-r.x)<.134))continue;
          const nearby=w.items.filter(p=>Math.abs(px-p.x)<.105);
          for(const dir of [side,-side]){
            const open=y=>!nearby.some(p=>Math.abs(y-p.y)<.096)
              &&w.tunnel.fits(px,y,.055)&&this.fits(w.rocks,px,y,0,.06);
            let start=mid;
            for(const p of nearby)start=dir>0?Math.max(start,p.y+.097):Math.min(start,p.y-.097);
            if(!open(start))continue;
            let from=start,to=start;
            for(let k=1;k<=10&&open(start-dir*k*.013);k++)from=start-dir*k*.013;
            for(let k=1;k<=14&&open(start+dir*k*.013);k++)to=start+dir*k*.013;
            const amplitude=Math.abs(to-from)/2,base=(to+from)/2;
            const score=amplitude-.23*Math.abs(mid-base)-.034*Math.abs(t-.5);
            if(amplitude>=.05&&(!best||score>best.score))best={score,x:px,amplitude,base};
          }
        }
        if(best){
          const {x,base,amplitude}=best;
          w.foes.push({x,base,y:base,phase,imp:false,amplitude,rate:3.6+level*1.35,dead:false});
          this.lastEnemy=x;placed=true;
        }
      }
      for(const dir of [side,-side]){
        if(placed&&!pair)break;
        for(const t of [.5,.56,.44,.61,.39,.67,.33]){
          const px=prior.x+span*t;
          let limit=lane(t)+gate.bend*Math.sin(Math.PI*t)**2;
          for(const item of w.items){
            if(Math.abs(px-item.x)>.157)continue;
            limit=dir>0?Math.max(limit,item.y):Math.min(limit,item.y);
          }
          for(const ring of w.rings){
            if(Math.abs(ring.x-px)<.142){
              limit=dir>0?Math.max(limit,ring.y+.055):Math.min(limit,ring.y-.055);
            }
          }
          const base=limit+dir*(.128+amplitude);
          if(!w.tunnel.fits(px,base,amplitude+(imp?.068:.055)))continue;
          if(!this.fits(w.rocks,px,base,amplitude))continue;
          w.foes.push({x:px,base,y:base,phase:phase+(placed?Math.PI:0),imp,amplitude,rate:imp?2.55+level:2.05,dead:false});
          this.lastEnemy=px;
          placed=true;break;
        }
        if(placed&&!pair)break;
      }
    }
    this.count++;
    this.last=gate;
  }
  fits(rocks,x,y,travel,pad=.085){
    for(const r of rocks){
      if(x+.10<r.x||x-.10>r.x+r.w)continue;
      const mask=SURFACES[r.type];
      const left=Math.max(0,Math.floor((x-.1-r.x)/r.w*36));
      const right=Math.min(35,Math.floor((x+.1-r.x)/r.w*36));
      for(let i=left;i<=right;i++){
        if(mask.top[i]>=mask.bottom[i])continue;
        const top=r.y+mask.top[i]*r.h/100-r.gate.swing;
        const bottom=r.y+mask.bottom[i]*r.h/100+r.gate.swing;
        if(top<y+travel+pad&&bottom>y-travel-pad)return false;
      }
    }
    return true;
  }
}
