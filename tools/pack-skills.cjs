// Export active icons from the original 4-by-4 abilities atlas.
const sharp=require('sharp');
const tiles=[
  ['token',36,52,317,330],['vortex',331,45,619,329],['jet',622,83,918,293],['waves',918,47,1238,329],
  ['blades',919,347,1232,614],
  ['dash',19,663,325,882],['twister',325,628,620,919],['petal',629,626,901,918],['mend',907,652,1237,889],
  ['revive',28,935,315,1203],['gold',619,939,904,1187],['treasure',921,920,1224,1220]
];
(async()=>{
 for(const [id,left,top,right,bottom] of tiles){
  await sharp('Design/abilities.png').extract({left,top,width:right-left,height:bottom-top})
   .resize(144,144,{fit:'contain',background:'#0000'}).webp({quality:95,alphaQuality:100,effort:5}).toFile('web/art/'+id+'.webp');
 }
})().catch(e=>{console.error(e);process.exitCode=1});
