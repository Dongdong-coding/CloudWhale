// Build the ice castle sprites and textures from the full-resolution originals.
const sharp=require('sharp');
async function pack(){
  const atlas='Design/ice-sprites.png';
  const {width,height}=await sharp(atlas).metadata();
  const names=['batUp','batDown','golem','wing'];
  const save=(source,name)=>source.webp({quality:94,alphaQuality:100,effort:5}).toFile('web/art/'+name+'.webp');
  for(const [i,name] of names.entries()){
    const box={left:i%2*width/2,top:(i>>1)*height/2,width:width/2,height:height/2};
    const cell=await sharp(atlas).extract(box).png().toBuffer();
    await save(sharp(cell).trim({threshold:25}).resize({width:192}),name);
  }
  await save(sharp('Design/ice-palace.png').resize({width:1664}),'palace');
  await save(sharp('Design/ice-blocks.png').resize(640,640),'blocks');
}
pack().catch(e=>{console.error(e);process.exitCode=1});
