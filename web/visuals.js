'use strict';
// Rasterize the polished steel tube once for each display size, not for every gate on every frame.
function makeSteelHoop(scale,train=false){
  const radius=Flight.hoopWidth({train});
  const image=document.createElement('canvas');
  image.width=2*Math.ceil(.12*scale);image.height=Math.ceil(.26*scale);
  const c=image.getContext('2d');
  c.translate(image.width/2,image.height/2);
  c.scale(scale,scale);
  const tube=c.createLinearGradient(0,-.11,0,.11);
  for(const [stop,color] of [[0,'#f8ffff'],[.12,'#9affff'],[.23,'#37b2ee'],[.33,'#1567c7'],
    [.48,'#c4ffff'],[.53,'#fff'],[.71,'#38cef9'],[.79,'#104fbc'],[.91,'#80e4ff'],[1,'#fff']]){
    tube.addColorStop(stop,color);
  }
  c.beginPath();c.ellipse(0,0,radius,Flight.hoopRadius,0,0,Math.PI*2);
  const k=Flight.rimScale;
  for(const [width,color] of [[2*Flight.rimHalf,'#102659'],[.014*k,tube]]){
    c.lineWidth=width;c.strokeStyle=color;c.stroke();
  }
  c.beginPath();c.ellipse(-.003*k,0,radius,Flight.hoopRadius,0,0,Math.PI*2);
  c.strokeStyle='#e8ffff';c.lineWidth=.003*k;c.stroke();
  // Faceted crystal rivets mark the two solid edges of the steel core.
  for(const dir of [-1,1]){
    c.save();c.translate(0,dir*Flight.hoopRadius);c.scale(k,k);
    c.beginPath();c.moveTo(0,-.014);c.lineTo(.018,0);c.lineTo(0,.014);c.lineTo(-.018,0);c.closePath();
    c.lineWidth=.0055;c.strokeStyle='#132964';c.stroke();c.fillStyle='#36dbff';c.fill();
    c.fillStyle='#146fcc';
    c.beginPath();c.moveTo(-.018,0);c.lineTo(.018,0);c.lineTo(0,.014);c.fill();
    c.fillStyle='#fff';
    c.beginPath();c.moveTo(-.018,0);c.lineTo(0,-.014);c.lineTo(.006,0);c.fill();
    c.restore();
  }
  return image;
}
function drawSteelHoop(ctx,image,g,x,y,S,time,front){
  const dt=g.struck?time-g.rimAt:1;
  const ringX=x+(dt<.32?Math.sin(dt*85)*.006*S*(1-dt/.32):0);
  // The pilot enters behind the near (left) arc and exits in front of the far
  // arc. Split at an integer column so even the crystal tips meet exactly.
  const mid=image.width/2,h=image.height,src=front?0:mid;
  ctx.drawImage(image,src,0,mid,h,Math.round(ringX)-mid+src,Math.round(y-h*.5),mid,h);
  // Only the light and local sparks fade. The steel hoop stays on the course.
  if(g.passed&&time-g.passedAt<.34){
    ctx.save();ctx.globalAlpha=1-(time-g.passedAt)/.34;
    const start=front?Math.PI/2:-Math.PI/2;
    ctx.beginPath();ctx.ellipse(x,y,Flight.hoopWidth(g)*S,Flight.hoopRadius*S,0,start,start+Math.PI);
    ctx.lineWidth=.012*Flight.rimScale*S;ctx.strokeStyle='#ffffff';ctx.stroke();
    if(!front){ctx.restore();return;}
    const u=(time-g.passedAt)/.34;
    ctx.beginPath();
    for(let i=0;i<6;i++){
      const a=(i+.5)*Math.PI/3;
      const px=x+Math.cos(a)*(Flight.hoopWidth(g)+.032*u)*S,py=y+Math.sin(a)*(.09+.05*u)*S;
      const r=(1-u)*.013*S;
      ctx.moveTo(px-r,py);ctx.lineTo(px+r,py);ctx.moveTo(px,py-r*1.4);ctx.lineTo(px,py+r*1.4);
    }
    ctx.lineWidth=.005*S;ctx.strokeStyle='#e0ffff';ctx.stroke();ctx.restore();
  }
  if(front&&dt<.32){
    const u=dt/.32;
    ctx.save();ctx.translate(ringX,y+g.struck*Flight.hoopRadius*S);ctx.scale(S,S);
    ctx.globalAlpha=1-u;
    ctx.beginPath();
    for(let k=0;k<8;k++){
      const a=k*Math.PI/4+.18,r=.012+(.047+.026*(k%2))*u;
      ctx.moveTo(r*Math.cos(a),r*Math.sin(a));
      const tip=r+.025*(1-u);
      ctx.lineTo(tip*Math.cos(a),tip*Math.sin(a));
    }
    ctx.lineWidth=.011;ctx.strokeStyle='#2487f9';ctx.stroke();
    ctx.lineWidth=.005;ctx.strokeStyle='#ffffdc';ctx.stroke();
    ctx.restore();
  }
}
function drawTreasure(ctx,sprite,x,y,size,age){
  // Spiral inward, then pop the chest up through the center. The effect
  // stays attached to its position in the tunnel even under camera recoil.
  const t=Math.min(1,age/.54),open=Math.min(1,t*4),fade=1-t*t;
  if(t<1){
    ctx.save();
    ctx.translate(x,y);
    ctx.rotate(-10*t);
    ctx.globalAlpha=.94*fade;
    sprite('vortex',0,0,size*(.45+1.87*open)*(1-.28*t));
    ctx.scale(size,size);
    ctx.fillStyle='#ffef89';
    for(let i=0;i<8;i++){
      ctx.rotate(Math.PI/4);
      const r=(1.48-(i%2)*.37)*(1-t*.8);
      ctx.beginPath();ctx.moveTo(r-.18,0);ctx.lineTo(r,-.067);
      ctx.lineTo(r+.18,0);ctx.lineTo(r,.067);ctx.fill();
    }
    ctx.restore();
  }
  const u=clamp(t*2.5,0,1);
  if(u>0)sprite('treasure',x,y,size*(1+(u-1)**2*(3.6*u-1)));
}
// Rasterize the four health states on resize. The translucent blue rim
// separates the capsule from both snow and masonry without a black box.
function makeVitality(S){
  const width=Math.max(29,Math.round(.118*S)),h=Math.max(4,Math.round(.015*S));
  const rim=Math.max(.72,.13*h),cell=(width-2*rim)/3;
  const shades=[null,['#ffb1b3','#ff516b','#da2e55'],['#fff4ad','#ffbf43','#ef8a24'],['#c0ffe1','#44f1ac','#0fb989']];
  return shades.map((colors,hp)=>{
    const image=document.createElement('canvas');
    image.width=width;image.height=h;
    const c=image.getContext('2d');
    function pill(left,top,w,height){
      const r=height/2;
      c.beginPath();
      c.arc(left+w-r,top+r,r,-Math.PI/2,Math.PI/2);
      c.arc(left+r,top+r,r,Math.PI/2,Math.PI*1.5);
      c.closePath();c.fill();
    }
    c.fillStyle='#365b85dc';pill(0,0,width,h);
    c.fillStyle='#c9e3efb0';pill(rim,rim,width-2*rim,h-2*rim);
    if(hp){
      const glow=c.createLinearGradient(0,rim,0,h-rim);
      glow.addColorStop(0,colors[0]);glow.addColorStop(.42,colors[1]);glow.addColorStop(1,colors[2]);
      c.fillStyle=glow;
      pill(rim,rim,cell*hp,h-2*rim);
    }
    c.fillStyle='#365b85a6';
    for(let i=1;i<3;i++)c.fillRect(rim+i*cell-rim*.38,rim,rim*.76,h-2*rim);
    return image;
  });
}
function drawVitality(ctx,w,x,y,S,sprite,bars){
  const image=bars[w.hp],width=image.width,l=Math.round(x-width/2);
  ctx.drawImage(image,l,Math.round(y-image.height*.5));
  if(w.revive)sprite('revive',l+width+.026*S,y,.051*S);
  if(w.petal)sprite('petal',x-.061*S,y-.13*S,.064*S);
  if(w.gold>0)sprite('gold',x-.052*S,y-.13*S,.056*S);
}
// Both frames share a nose position. Extra width extends towards the tail,
// so the windblown parts can move independently of the pilot's hit area.
const WIND_POSES={
  fly:   {row:0,span:1.19,anchor:.58},
  falcon:{row:1,span:1.39,anchor:.51},
  bunny: {row:2,span:1.36,anchor:.59},
  panda: {row:3,span:1.32,anchor:.56}
};
function drawBoostPilot(ctx,image,hero,width,time){
  const pose=WIND_POSES[hero.id];
  const frame=Math.floor(time*12)%2,sw=image.width/2,sh=image.height/PILOTS.length;
  const w=width*pose.span,h=w*sh/sw;
  // Air wraps around the nose and peels away above and below the body.
  // Keep the streaks close to the pilot, clear of the health bar.
  const tip=width*(.61+.013*Math.sin(time*34));
  ctx.lineCap='round';
  for(const side of [-1,1]){
    const dy=side*h*(side<0?.63:.48);
    ctx.beginPath();ctx.moveTo(tip,0);
    ctx.bezierCurveTo(tip,dy*.85,width*.14,dy*1.09,-width*.39,dy);
    ctx.bezierCurveTo(width*.12,dy*.92,tip-width*.056,dy*.68,tip-width*.056,0);
    ctx.fillStyle='#ebffffee';ctx.fill();
    for(let i=0;i<2;i++){
      const u=(time*4.6+i*.53+side*.18+1)%1;
      const x=width*(.23-1.53*u),y=dy*(1.09+.17*i);
      ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x-width*(.16+.42*u),y);
      ctx.strokeStyle=i?'#99f6ffad':'#f1ffffeb';
      ctx.lineWidth=Math.max(.1,width*.038*Math.sin(u*Math.PI));ctx.stroke();
    }
  }
  ctx.drawImage(image,frame*sw,pose.row*sh,sw,sh,width*.52-w,-h*pose.anchor,w,h);
  return h*(1-pose.anchor);
}
// Keep the sensation of speed local to the pilot. Never pan or shake the view for a boost.
function drawSlipstream(ctx,w,x,y,S){
  const strength=.36+.64*w.hoopPower;
  ctx.save();
  ctx.translate(x,y);
  ctx.rotate(w.vy*.87);
  ctx.scale(S,S);
  const length=.12+strength*.17;
  const fade=ctx.createLinearGradient(-length,0,-.018,0);
  fade.addColorStop(0,'#ffaf1500');fade.addColorStop(.65,'#ff9a17');fade.addColorStop(1,'#fff27c');
  ctx.globalAlpha=.93*strength;
  ctx.fillStyle=fade;
  for(let j=-1;j<=1;j++){
    const dy=j*.018;
    const tail=-length*(1-.18*Math.abs(j)+.054*Math.sin(22*w.time+2*j));
    ctx.beginPath();ctx.moveTo(-.017,dy-.009);ctx.lineTo(tail,dy*1.32);ctx.lineTo(-.017,dy+.009);ctx.fill();
  }
  ctx.fillStyle='#fffcc8';
  ctx.beginPath();ctx.moveTo(-.025,-.006);ctx.lineTo(-length*.74,0);ctx.lineTo(-.025,.007);ctx.fill();
  ctx.restore();
}
// Large pieces are only used for destructive attacks. A body collision has its own small chip.
function drawRubble(ctx,rock,offset,Y,S,time,art){
  const dt=time-rock.at,u=dt/.49;
  if(u>=1)return;
  const img=art[rock.type],ww=img.width/4,hh=img.height/3;
  const width=rock.w*S*(1-u*.67)/4,height=rock.h*S*(1-u*.67)/3;
  ctx.globalAlpha=1-u*u;
  for(let n=0;n<12;n++){
    const i=n%4,j=Math.floor(n/4);
    const x=rock.x+rock.w*(i+.5)/4+(i-1.03)*(rock.crash?.57:.31)*dt;
    const y=rock.y+rock.h*(j+.5)/3+(j-1.5)*(rock.crash?.64:.37)*dt+1.5*dt*dt;
    ctx.save();ctx.translate(offset+x*S,Y+y*S);ctx.rotate(Math.sin(n*11+2)*dt*5);
    ctx.drawImage(img,i*ww,j*hh,ww,hh,-width/2,-height/2,width,height);
    ctx.restore();
  }
  ctx.globalAlpha=1;
}
function drawPowers(ctx,w,offset,Y,S,sprite){
  const x=offset+w.pilotX*S,y=Y+w.y*S;
  if(w.wave>0){
    const elapsed=WAVE_TICKS/RATE-w.wave;
    const swell=Math.sin(Math.PI*elapsed)**2;
    const width=(w.left+w.right)*S;
    // One swell per second. Leave the course legible through the water.
    const base=Y+S*(.82-.51*swell);
    const fade=Math.min(1,w.wave*4);
    ctx.save();ctx.globalAlpha=.44*fade;
    const blue=ctx.createLinearGradient(0,base,0,base+S*.51);
    blue.addColorStop(0,'#dcffff');blue.addColorStop(.13,'#18daff');blue.addColorStop(1,'#096ef622');
    ctx.fillStyle=blue;ctx.strokeStyle='#f5ffff';ctx.lineWidth=.012*S;
    const crest=p=>base+S*(.064*Math.sin(p*9-elapsed*10)+.023*Math.cos(p*22+elapsed*8));
    ctx.beginPath();ctx.moveTo(-.05*S,Y+S);
    for(let p=-.05;p<width/S+.1;p+=.03)ctx.lineTo(p*S,crest(p));
    ctx.lineTo(width+.12*S,Y+S);ctx.fill();ctx.globalAlpha=.75*fade;ctx.stroke();
    ctx.fillStyle='#ecffff';
    for(let i=0;i<39;i++){
      const p=i/38*width/S+.024*Math.sin(3*i+8*elapsed);
      const h=crest(p)-S*(.028+.086*(1+Math.cos(i*13))*swell);
      ctx.beginPath();ctx.arc(p*S,h,S*(.005+.009*(i%5)/5),0,Math.PI*2);ctx.fill();
    }
    ctx.restore();
  }
  if(w.suction>0){
    ctx.save();ctx.translate(x,y);ctx.rotate(w.suction*13);
    ctx.globalAlpha=Math.min(.78,3*w.suction);
    sprite('vortex',0,0,S*(.12+w.suction*.41));ctx.restore();
  }
  for(const p of w.pulls){
    const t=Math.min(1,(w.time-p.at)/.28),a=(1-t)**2;
    const scale=PICKUP_WIDTH[p.kind]?PICKUP_SCALE:1;
    sprite(p.kind,x+(offset+S*p.x-x)*a,y+(Y+S*p.y-y)*a-.06*S*Math.sin(t*Math.PI),S*(.052-.029*t)*scale);
  }
}
// Tiny samples follow the pilot's actual curved path. Other racers never
// leave this white-gold trail, even if they use the same character.
function drawStardust(ctx,w,history,offset,Y,S){
  const t=w.time;
  if(!history.length||t-history[history.length-1].at>.023)history.push({at:t,x:w.pilotX-.034,y:w.y});
  while(history.length&&t-history[0].at>.39)history.shift();
  if(w.stun||!w.hp||history.length<2){if(w.stun||!w.hp)history.length=0;return;}
  ctx.save();
  ctx.translate(offset,Y);ctx.scale(S,S);
  ctx.lineCap='round';
  for(let i=1;i<history.length;i++){
    const p=history[i],a=history[i-1],life=1-(t-p.at)/.39;
    ctx.globalAlpha=.57*life;
    ctx.beginPath();ctx.moveTo(a.x,a.y);ctx.lineTo(p.x,p.y);
    ctx.lineWidth=.032*life;ctx.strokeStyle='#68eaff';ctx.stroke();
    ctx.lineWidth=.009*life;ctx.strokeStyle='#fff8c3';ctx.stroke();
    if(w.inPatrol(p.x,p.y)||i%2===0)continue;
    const y=p.y+Math.sin(p.at*42)*(.012+.03*(1-life));
    const size=(.013+.005*Math.sin(p.at*27))*Math.sqrt(life);
    ctx.globalAlpha=life;ctx.fillStyle=i%4===1?'#fff7ac':'white';
    ctx.beginPath();
    for(let k=0;k<8;k++){
      const r=k%2?size*.28:size;
      ctx.lineTo(p.x+Math.cos(k*Math.PI/4)*r,y+Math.sin(k*Math.PI/4)*r*1.38);
    }
    ctx.closePath();ctx.fill();
  }
  ctx.restore();
}
function drawFirebird(ctx,art,x,y,S,t){
  const k=[0,1,2,1][Math.floor(t*11)%4],im=art['firebird'+k];
  const width=S*PHOENIX_WIDTH,h=width*im.height/im.width;
  ctx.save();ctx.translate(x,y);
  // Anchor the beak so that beating the wings never shakes the camera.
  const top=h*[.516,.483,.457][k];
  const halo=ctx.createRadialGradient(0,0,.025*S,0,0,.163*S);
  halo.addColorStop(0,'#fff9aecc');halo.addColorStop(.5,'#ff761786');halo.addColorStop(1,'#ff462000');
  ctx.fillStyle=halo;ctx.fillRect(-.17*S,-.17*S,.34*S,.34*S);
  for(let j=0;j<15;j++){
    const u=(t*1.9+j*.618)%1;
    const dx=-S*(.05+.25*u),dy=S*(.059*Math.sin(j*4.35+6*u)-.036*u);
    ctx.fillStyle=j%3?'#ffab26':'#fff6ac';ctx.globalAlpha=1-u;
    ctx.beginPath();ctx.ellipse(dx,dy,.018*S*(1-u),.005*S*(1-u),Math.sin(4*j)*.4,0,Math.PI*2);ctx.fill();
  }
  ctx.globalAlpha=1;ctx.drawImage(im,-width/2,-top,width,h);
  ctx.restore();
  return .123*S;
}
function ghostPilot(ctx,sprite,x,y,S,time){
  ctx.save();ctx.translate(x,y+S*.003*Math.sin(7*time));ctx.rotate(.045*Math.sin(8*time));
  ctx.globalAlpha*=.57;
  sprite('ghost0',0,0,GHOST_WIDTH*S);
  ctx.restore();
}
// Each gulp carries a small heart from the carrier's vitality bar to the
// ghost's mouth. The pink line below the bar counts the two seconds.
function drawSip(ctx,sprite,x,y,S,u,barY){
  const pulse=u*3.25%1,swallow=Math.sin(pulse*Math.PI);
  const gx=x-S*.029,gy=y-S*(.054+.006*swallow);
  ctx.save();
  ctx.lineCap='round';
  const endX=gx+.031*S,endY=gy+.001*S;
  const arc=1-pulse;
  ctx.beginPath();ctx.moveTo(x+.032*S,barY);
  ctx.quadraticCurveTo(x+.087*S,y-.019*S,endX,endY);
  ctx.strokeStyle='#690f5399';ctx.lineWidth=.008*S;ctx.stroke();
  ctx.strokeStyle='#ff6699';ctx.lineWidth=.0045*S;ctx.stroke();
  const hx=arc*arc*(x+.032*S)+2*pulse*arc*(x+.087*S)+pulse*pulse*endX;
  const hy=arc*arc*barY+2*pulse*arc*(y-.019*S)+pulse*pulse*endY;
  ctx.shadowBlur=S*.012;ctx.shadowColor='#ff5c90';
  sprite('heart',hx,hy,S*(.021+.015*swallow));
  ctx.shadowBlur=0;
  ctx.beginPath();ctx.moveTo(x-S*.044,barY+.012*S);ctx.lineTo(x+S*.044,barY+.012*S);
  ctx.strokeStyle='#391347aa';ctx.lineWidth=.008*S;ctx.stroke();
  ctx.beginPath();ctx.moveTo(x-S*.044,barY+.012*S);ctx.lineTo(x+S*(.088*u-.044),barY+.012*S);
  ctx.strokeStyle='#ff7796';ctx.lineWidth=.0055*S;ctx.stroke();
  ctx.globalAlpha*=.65;ctx.translate(gx,gy);ctx.rotate(-.12+.08*swallow);
  sprite(pulse<.46?'ghost1':'ghost2',0,0,S*GHOST_WIDTH);
  ctx.restore();
}
function drawBuffs(ctx,w,x,y,S,sprite){
  if(w.double>0){
    for(let i=0;i<2;i++){
      const a=w.time*9+i*Math.PI;
      sprite('star',x+.065*S*Math.cos(a),y+.032*S*Math.sin(a),.027*S);
    }
  }
  if(!w.gust&&!w.headwind)return;
  const cast=w.gust>0;
  const origin=x+(cast?-.026:.175)*S;
  ctx.save();ctx.translate(origin,y);ctx.scale(S,S);ctx.lineCap='round';
  for(let j=0;j<8;j++){
    const f=(w.time*2.8+j*.536)%1,dx=-f*(cast?.46:.288),dy=((j%4)-1.5)*.042;
    ctx.globalAlpha=(.52+.41*Math.sin(Math.PI*f))*Math.min(1,(cast?w.gust:w.headwind)*6);
    ctx.strokeStyle=j%2?'#dcffff':'#62f7f2';ctx.lineWidth=j%2?.005:.009;
    ctx.beginPath();ctx.moveTo(dx,dy);
    ctx.bezierCurveTo(dx-.06,dy,dx-.083,dy+.025,dx-.115,dy+.008);
    ctx.quadraticCurveTo(dx-.14,dy-.008,dx-.118,dy-.015);
    ctx.stroke();
  }
  ctx.restore();
}
function drawRivals(ctx,round,offset,Y,S,W,sprite,me,watch,art){
  ctx.save();
  for(const r of round.others){
    if(r===watch||r.finish||r.out||r.host!=null||r.index===me.host)continue;
    const x=offset+S*r.x,y=Y+S*r.y;
    const reach=(r.phoenix?PHOENIX_WIDTH:RIVAL_WIDTH)*S/2;
    if(x<-reach||x>W+reach)continue;
    const overlap=Math.hypot(me.pilotX-r.x,me.y-r.y)<.103;
    ctx.globalAlpha=r.phoenix?.91:overlap?.26:r.hp?.61:.88;
    if(r.phoenix)drawFirebird(ctx,art,x,y,S,me.time);
    else if(r.hp)sprite(r.id+'1',x,y,S*RIVAL_WIDTH);
    else ghostPilot(ctx,sprite,x,y,S,me.time);
    if(r.rider!=null)drawSip(ctx,sprite,x,y,S,clamp((round.ticks-r.linkAt)/SIP_TICKS,0,1),y+.051*S);
    if(overlap)continue;
    ctx.globalAlpha=.9;ctx.font='bold '+Math.max(11,S*.027)+'px system-ui';
    ctx.textAlign='center';ctx.strokeStyle='#182f6a';ctx.fillStyle='#e4f5ff';ctx.lineWidth=S*.006;
    const name=round.online?r.label:r.w.hero.name;
    const labelY=y-S*(r.phoenix?.117:r.rider!=null?.113:r.hp?.046:.056);
    ctx.strokeText(name,x,labelY);ctx.fillText(name,x,labelY);
  }
  ctx.restore();
}
function drawIceBall(ctx,x,y,size,age){
  ctx.save();ctx.translate(x,y);ctx.rotate(age*6);ctx.scale(size,size);
  ctx.beginPath();ctx.arc(0,0,.49,0,Math.PI*2);
  ctx.fillStyle='#279eea';ctx.fill();ctx.strokeStyle='#0b2963';ctx.lineWidth=.13;ctx.stroke();
  ctx.lineWidth=.069;ctx.strokeStyle='#c8ffff';ctx.stroke();
  ctx.fillStyle='#99fbff';ctx.beginPath();ctx.arc(-.08,-.09,.319,0,Math.PI*2);ctx.fill();
  ctx.strokeStyle='white';ctx.lineWidth=.083;
  for(let j=0;j<3;j++){
    ctx.rotate(Math.PI/3);ctx.beginPath();ctx.moveTo(-.425,0);ctx.lineTo(.425,0);ctx.stroke();
  }
  ctx.restore();
}
function drawIceAttack(ctx,w,offset,Y,S){
  for(const b of w.snowballs){
    const x=offset+b.x*S,y=Y+b.y*S;
    ctx.save();ctx.fillStyle='#c9ffff';
    for(let k=1;k<=4;k++){
      ctx.globalAlpha=1-.21*k;
      ctx.beginPath();ctx.arc(x-b.vx*.028*k*S,y-b.vy*.028*k*S,S*(.023-k*.0045),0,Math.PI*2);ctx.fill();
    }
    ctx.restore();drawIceBall(ctx,x,y,.064*S,b.age);
  }
}
function drawFrozen(ctx,w,x,y,S){
  const size=S*.077;
  ctx.save();ctx.translate(x,y);ctx.scale(size,size);ctx.rotate(-.08);
  ctx.fillStyle='#66deff6b';ctx.strokeStyle='#e9ffff';ctx.lineWidth=.063;
  ctx.beginPath();
  for(let k=0;k<6;k++){const a=(k+.5)*Math.PI/3;ctx.lineTo(Math.cos(a)*1.12,Math.sin(a));}
  ctx.closePath();ctx.fill();ctx.stroke();
  ctx.strokeStyle='#0654b6';ctx.lineWidth=.027;ctx.stroke();
  ctx.fillStyle='#f4ffffbe';ctx.beginPath();ctx.moveTo(-.96,-.49);ctx.lineTo(0,-1);
  ctx.lineTo(.97,-.49);ctx.lineTo(.08,-.61);ctx.lineTo(-.64,-.29);ctx.lineTo(-.96,.4);ctx.fill();
  ctx.restore();
}
function drawFinish(ctx,w,offset,Y,S,W,line){
  if(line==null)return;
  const x=offset+S*line;
  if(x>W+.1*S||x<0)return;
  const seg=w.tunnel.section(line);
  if(!seg)return;
  const roof=w.tunnel.edge(seg,line,true),floor=w.tunnel.edge(seg,line,false);
  ctx.save();ctx.translate(x,Y+roof*S);
  const step=(floor-roof)*S/18;
  ctx.fillStyle='#fff';ctx.fillRect(-step,0,step*2,step*18);
  ctx.fillStyle='#0b2052';
  for(let i=0;i<18;i++)ctx.fillRect((i%2-1)*step,i*step,step,step);
  ctx.strokeStyle='#ffe770';ctx.lineWidth=.005*S;ctx.strokeRect(-step,0,step*2,step*18);
  ctx.restore();
}
