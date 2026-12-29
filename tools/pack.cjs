/* Build the mobile textures from the two source sheets. Run from the project root with sharp. */
const sharp = require('sharp');
const fs = require('node:fs');
const out = 'web/art/';
async function split(file, cells) {
  const {data,info:{width}} = await sharp('Design/'+file+'.png').ensureAlpha().raw().toBuffer({resolveWithObject:true});
  for(const [id,X,Y,R,B,max=400] of cells){
    if(!id)continue;
    let l=R, t=B, r=X, b=Y;
    for(let y=Y;y<B;++y)for(let x=X;x<R;++x){
      if(data[4*(y*width+x)+3]<95) continue;
      if(x<l)l=x;if(x>r)r=x;if(y<t)t=y;if(y>b)b=y;
    }
    const area = {left:l-2,top:t-2,width:r-l+5,height:b-t+5};
    console.log(id, Object.values(area).join(' '));
    await sharp('Design/'+file+'.png').extract(area)
      .resize({width:max,withoutEnlargement:true}).webp({quality:93,alphaQuality:100,effort:5}).toFile(out+id+'.webp');
  }
}
(async()=>{
  const crew=[];
  for(const [j,name] of [[1,'falcon'],[2,'bunny']]){
    for(let i=0;i<3;i++)crew.push([name+i,i*362,j*362,(i+1)*362,(j+1)*362,262]);
  }
  await split('crew',crew);
  const powers=['puff0','puff1','pop','water',null,'wind','heal',null,'spray'];
  await split('powers',powers.map((id,i)=>{
    const x=i%3*418,y=Math.floor(i/3)*418;
    return [id,x,y,x+418,y+418,204];
  }));
  await split('pilot',[
    ['fly0',0,0,410,410],['fly1',410,0,825,410],['fly2',825,0,1254,410],
    ['heart',0,415,410,834,136],['star',410,480,825,834,160],['charge',825,415,1254,834,160],
    ['boost',0,835,410,1254],['guard',410,835,825,1254],['up',825,835,1254,1254]]);
  await split('terrain',[
    ['overhang',0,0,519,530,500],['peak',519,0,1030,530,500],['ridge',1030,0,1536,530,500],
    ['ruins',0,537,513,1024,368],['cloud',513,537,1028,1024,360],['falls',1028,537,1536,1024,276]]);
  await sharp('Design/sky.png').resize(1620).webp({quality:90,effort:5}).toFile(out+'sky.webp');
  if(fs.existsSync('Design/icon.png')){
    for(const [sz,name] of [[180,'web/apple-touch-icon.png'],[192,'web/icon192.png'],[512,'web/icon512.png'],[1024,'ios/App/Assets.xcassets/AppIcon.appiconset/AppIcon.png']]){
      await sharp('Design/icon.png').resize(sz,sz).removeAlpha().png({compressionLevel:9}).toFile(name);
    }
  }
})().catch(e=>{ console.error(e); process.exitCode=1; });
