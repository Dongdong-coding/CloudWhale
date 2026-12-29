// Compile the original Frozen Cave panorama and its four transparent atlas cells.
// Keep separate URLs from the ice castle, including for older offline WebKit installs.
const fs=require('node:fs'),vm=require('node:vm'),sharp=require('sharp');
const out='web/art/';
const write=(source,name)=>source.webp({quality:93,alphaQuality:100,effort:5}).toFile(out+name+'.webp');
async function pack(){
  await write(sharp('Design/frozen-cave.png'),'cave');
  const atlas='Design/cave-objects.png',masks='web/surfaces.js';
  const surfaces=vm.runInNewContext(fs.readFileSync(masks,'utf8')+'\nSURFACES');
  const cells=[
    ['caveTop',3,20,617,628],['caveBase',638,23,1245,628],
    ['caveIsle',5,659,625,1205],['crystals',626,707,1254,1130]
  ];
  for(const [name,left,top,right,bottom] of cells){
    const cell=await sharp(atlas).extract({left,top,width:right-left,height:bottom-top}).png().toBuffer();
    await write(sharp(cell).trim({threshold:34,background:'#00000000'}).resize(name==='caveIsle'?256:432),name);
    if(name==='crystals')continue;
    const {data,info:{width:w,height:h}}=await sharp(out+name+'.webp').ensureAlpha().raw().toBuffer({resolveWithObject:true});
    const high=[],low=[];
    // Keep the same 36-column representation used to cut away damaged corners.
    for(let col=0;col<36;col++){
      const x0=Math.floor(w*col/36),x1=Math.floor(w*(col+1)/36);
      let a=h,b=0;
      for(let y=0;y<h;y++){
        let n=0;
        for(let x=x0;x<x1;x++)if(data[(y*w+x)*4+3]>=160)n++;
        if(n>(x1-x0)*.45){a=Math.min(a,y);b=Math.max(b,y);}
      }
      high.push(Math.round(a*100/h));low.push(Math.round(b*100/h));
    }
    const ceil=name==='caveTop';
    const edge=ceil?Math.max(...low):Math.min(...high);
    const at=(ceil?low:high).indexOf(edge);
    surfaces[name]={aspect:+(w/h).toFixed(3),anchor:+((at+.5)/36).toFixed(3),edge:edge/100,top:high,bottom:low};
    console.log(name,w,h,surfaces[name].anchor,surfaces[name].edge);
  }
  fs.writeFileSync(masks,"'use strict';\n// Generated from alpha masks by tools/pack-routes.cjs, then tools/pack-cave.cjs.\nconst SURFACES = "+JSON.stringify(surfaces)+";\n");
}
pack().catch(e=>{console.error(e);process.exitCode=1});
