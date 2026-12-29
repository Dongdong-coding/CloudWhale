// Cut the transparent atlas along the empty gutters. The center of each
// phoenix's face stays at the same height through the three wing beats.
const sharp=require('sharp');
const names=['ghost0','ghost1','ghost2','firebird0','firebird1','firebird2','double','gust','phoenix'];
(async()=>{
  const rows=[[64,392],[435,831],[862,1244]];
  const wisp=await sharp('Design/spirit-final.png').metadata();
  for(const [i,name] of names.entries()){
    const y=Math.floor(i/3),x=i%3,[top,end]=rows[y];
    const side=Math.floor(wisp.width/3);
    const region=y?{left:418*x,top,width:418,height:end-top}:{left:side*x,top:0,width:side,height:wisp.height};
    const cell=await sharp(y?'Design/spirits.png':'Design/spirit-final.png').extract(region).png().toBuffer();
    const trimmed=await sharp(cell).trim({background:'#00000000',threshold:44}).png().toBuffer();
    const {width,height}=await sharp(trimmed).metadata();
    console.log(name,width,height);
    await sharp(trimmed).resize({width:[164,322,144][y]})
      .webp({quality:96,alphaQuality:100,effort:5}).toFile('web/art/'+name+'.webp');
  }
})().catch(e=>{console.error(e);process.exitCode=1});
