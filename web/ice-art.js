'use strict';
// A world-anchored network of glacier facets. Reuse the same vertices across
// the edge of each canvas, so damage and resizes never redraw a different cave.
function facetNoise(i,j){
  let h=Math.imul(i,374761393)+Math.imul(j,668265263)|0;
  h=Math.imul(h^(h>>>13),1274126177);
  return ((h^h>>>16)>>>0)/4294967296;
}
function glacier(c,left,w,top,bottom){
  const gap=.211,depth=.145,colors=['#07183e','#092453','#0e3271','#123878','#0b2354','#12418a','#151e5a','#10609c'];
  const vertex=(i,j)=>[(i+(j%2?.24:0)+facetNoise(i,j)*.64)*gap-left,(j+facetNoise(i-77,j)*.84)*depth];
  function tri(a,b,d,k){
    c.beginPath();c.moveTo(...a);c.lineTo(...b);c.lineTo(...d);c.closePath();
    c.fillStyle=c.strokeStyle=colors[Math.floor(k*colors.length)];
    c.lineWidth=.002;c.stroke();c.fill();
    if(k>.78){
      c.beginPath();c.moveTo(...a);c.lineTo(...d);
      c.lineWidth=.0011;c.strokeStyle='#69dfff5c';c.stroke();
    }
  }
  c.fillStyle='#09224c';c.fillRect(0,top,w,bottom-top);
  for(let i=Math.floor(left/gap)-2;i<=(left+w)/gap+1;i++){
    for(let j=Math.floor(top/depth)-1;j<=bottom/depth;j++){
      const a=vertex(i,j),b=vertex(i+1,j),e=vertex(i,j+1),f=vertex(i+1,j+1);
      if(facetNoise(i+16,j)>.5){
        tri(a,b,e,facetNoise(i,j-9));tri(b,f,e,facetNoise(i-53,j));
      }else{
        tri(a,b,f,facetNoise(i-95,j));tri(a,f,e,facetNoise(i,j+180));
      }
    }
  }
}
function makeIceLayer(seg,S,H,Y,crystals){
  const surface=document.createElement('canvas'),scale=Math.min(800,S);
  surface.width=Math.ceil(seg.w*scale);
  surface.height=Math.ceil(scale*H/S);
  const c=surface.getContext('2d');
  c.scale(surface.width/seg.w,surface.height*S/H);
  c.translate(0,Y/S);
  const top=-Y/S,bottom=(H-Y)/S;
  const stride=seg.w/seg.n;
  function trace(line){
    c.moveTo(0,line[0]);
    for(let i=1;i<=seg.n;i++)c.lineTo(i*stride,line[i]);
  }
  c.fillStyle='#061634';c.fillRect(0,top,seg.w,H/S);
  glacier(c,seg.x,seg.w,Math.max(top,-.32),Math.min(bottom,1.32));
  c.lineJoin='round';c.lineCap='round';
  for(const upper of [true,false]){
    const d=upper?1:-1,line=upper?seg.roof:seg.floor;
    c.save();
    c.beginPath();trace(line);c.lineTo(seg.w,upper?top:bottom);c.lineTo(0,upper?top:bottom);c.closePath();c.clip();
    function rim(width,color){
      c.beginPath();trace(line);c.lineWidth=width;c.strokeStyle=color;c.stroke();
    }
    rim(.41,'#050e3440');rim(.28,'#05133666');rim(.185,'#204fb64a');
    // Internal veins follow the real, destructible contour. They never
    // project into empty space or conceal a ring.
    for(let i=0;i<seg.n;){
      const k=Math.round((seg.x+stride*i)*103),n=facetNoise(k,upper?83:11);
      const j=Math.min(i+3+Math.floor(n*9),seg.n);
      const x=stride*i,x1=stride*j,a=line[i],b=line[j];
      const tx=(x+x1)/2+(facetNoise(k,62)-.5)*.15;
      const ty=(a+b)/2-d*(.043+.174*n*n);
      const g=c.createLinearGradient(x,a,tx,ty);
      g.addColorStop(0,n>.62?'#239ef6':'#166bc9');g.addColorStop(.5,n>.42?'#103894bd':'#2440af92');g.addColorStop(1,'#0b1c5407');
      c.beginPath();c.moveTo(x,a);c.lineTo(tx,ty);c.lineTo(x1,b);c.fillStyle=g;c.fill();
      c.beginPath();c.moveTo(x,a);c.lineTo(tx,ty);c.lineTo(x+(x1-x)*.25,a+(b-a)*.25);
      c.fillStyle=n>.53?'#659dff42':'#12093d52';c.fill();
      i=j;
    }
    const span=Math.min(.37,seg.w*.46);
    const seed=Math.round(seg.x*76);
    if(facetNoise(seed,upper?18:21)>.33){
      const pos=Math.floor(seg.n*(.29+facetNoise(seed,53)*.41)),y=line[pos],x=pos*stride;
      c.save();c.translate(x,y-d*.004);
      c.scale(1,d);c.globalAlpha=.42;
      c.drawImage(crystals,-span/2,-span*.51,span,span*.54);c.restore();
    }
    rim(.081,'#1d89e765');rim(.041,'#36d5ff70');rim(.019,'#76eeff');rim(.007,'#e5fcff');
    c.restore();
  }
  c.globalCompositeOperation='destination-out';
  c.beginPath();trace(seg.roof);
  for(let i=seg.n;i>=0;i--)c.lineTo(i*stride,seg.floor[i]);
  c.closePath();c.fillStyle='black';c.fill();
  c.globalCompositeOperation='source-over';
  const shade=c.createLinearGradient(0,top,0,bottom);
  shade.addColorStop(0,'#030c28');shade.addColorStop((Y+.08*S)/H,'#04103944');
  shade.addColorStop((Y+.19*S)/H,'#071e5400');shade.addColorStop((Y+.81*S)/H,'#071e5400');
  shade.addColorStop((Y+.92*S)/H,'#06104144');shade.addColorStop(1,'#030c28');
  c.fillStyle=shade;c.fillRect(0,top,seg.w,H/S);
  return {surface,S,H};
}
function drawIceTunnel(ctx,tunnel,offset,W,H,Y,S,texture){
  for(const seg of tunnel.sections){
    const x=Math.round(offset+S*seg.x),end=Math.round(offset+S*seg.end);
    if(x>=W||end<=0)continue;
    if(!seg.layer||seg.layer.S!==S||seg.layer.H!==H)seg.layer=makeIceLayer(seg,S,H,Y,texture);
    ctx.drawImage(seg.layer.surface,x,0,end-x,H);
  }
}
// Join the eroded column centers. Cuts from both sides of an island can
// coexist and never cancel one another, including after multiple rebounds.
function drawIceRock(ctx,r,x,y,S,art){
  const w=r.w*S,h=r.h*S;
  const chipped=r.upperCuts||r.lowerCuts;
  if(chipped){
    ctx.save();ctx.beginPath();
    for(let side=0;side<2;side++){
      const cuts=side?r.lowerCuts:r.upperCuts;
      for(let j=0;j<36;j++){
        const i=side?35-j:j;
        const h0=cuts?.[i]?rockEdge(r,i,side)*S:(side?h+1:-1);
        if(!j){
          if(!side)ctx.moveTo(x,y+h0);
          else ctx.lineTo(x+w,y+h0);
        }
        ctx.lineTo(x+(i+.5)*w/36,y+h0);
        if(j===35)ctx.lineTo(side?x:x+w,y+h0);
      }
    }
    ctx.closePath();ctx.clip();
  }
  ctx.drawImage(art[r.type],x,y,w,h);
  if(chipped)ctx.restore();
}
function drawIceShards(ctx,event,offset,Y,S,time,sprite){
  const dt=time-event.at,t=dt/Flight.debrisLife,dir=event.upper?1:-1;
  const x=offset+event.x*S,y=Y+event.y*S;
  ctx.save();ctx.globalAlpha=1-t*t;
  for(let i=0;i<9;i++){
    const f=i/8-.5;
    const sz=S*event.radius*(.29+.14*Math.sin(i*4+1))*(1-.45*t);
    const px=x+S*(f*event.radius+(.09+f*.99)*dt);
    const py=y+S*((dir*.44-.15+.22*Math.cos(i*4))*dt+.79*dt*dt);
    ctx.save();ctx.translate(px,py);ctx.rotate(i*2+(i%2?1:-1)*dt*8);ctx.scale(sz,sz);
    ctx.fillStyle='#088bdb';ctx.strokeStyle='#0d3272';ctx.lineWidth=.09;
    ctx.beginPath();ctx.moveTo(-.6,-.22);ctx.lineTo(.39,-.6);
    ctx.lineTo(.48,.35);ctx.lineTo(-.22,.57);ctx.closePath();ctx.fill();ctx.stroke();
    ctx.fillStyle='#bbfeff';
    ctx.beginPath();ctx.moveTo(-.57,-.22);ctx.lineTo(.39,-.6);ctx.lineTo(-.1,.32);ctx.fill();
    ctx.restore();
  }
  if(dt<.17){
    ctx.globalAlpha=1-dt/.17;
    sprite('spray',x,y,(.10+dt*.58)*S);
  }
  ctx.restore();
}
