// Keep the original three rows of active pilots and the new Jamong frames
// in the same order as WIND_POSES. Each boost pair shares a single baseline.
const sharp=require('sharp');
const frames=[
  [[18,80],[511,80]],    // whale
  [[6,644],[497,644]],   // falcon
  [[0,917],[492,917]]    // bunny
];
const output=(p,name)=>p.webp({quality:95,alphaQuality:100,effort:5}).toFile('web/art/'+name+'.webp');
const empty='#00000000';
async function jamongSheet(i){
  const cell=await sharp('Design/jamong.png').extract({
    left:i%3*607,top:i<3?0:432,width:607,height:431
  }).png().toBuffer();
  const trimmed=await sharp(cell).trim({threshold:32,background:empty}).png().toBuffer();
  return sharp(trimmed);
}
(async()=>{
  const cells=[],width=224,height=112;
  for(const [row,pair] of frames.entries())for(const [column,[left,top]] of pair.entries()){
    const input=await sharp('Design/headwind.png').extract({left,top,width:480,height:240})
      .resize(width,height).png().toBuffer();
    cells.push({input,left:column*width,top:row*height});
  }
  for(let i=0;i<3;i++){
    const normal=await jamongSheet(i);
    await output(normal.resize({width:262}),'panda'+i);
  }
  for(let i=0;i<2;i++){
    const boost=await jamongSheet(i+3);
    const input=await boost.resize({width:212}).png().toBuffer();
    cells.push({input,left:i*width+6,top:frames.length*height+[12,15][i]});
  }
  const star=await jamongSheet(5);
  await output(star.resize(144,144,{fit:'contain',background:empty}),'attract');
  await output(sharp({create:{width:width*2,height:height*(frames.length+1),channels:4,background:empty}}).composite(cells),'headwind');
})().catch(e=>{console.error(e);process.exitCode=1});
