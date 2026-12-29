// Rebuild the playable transparent animation frames and the web and iOS icons.
// Row cuts lie between silhouettes. Keep a common face height for each wingbeat.
const sharp=require('sharp');
const transparent='#00000000';
const prep=async (sheet,ys,xs,emit)=>{
  const src=await sharp('Design/'+sheet+'-hd.png').png().toBuffer();
  for(let row=0;row<ys.length-1;row++){
    for(let col=0;col<xs.length-1;col++){
      const rect={left:xs[col],top:ys[row],width:xs[col+1]-xs[col],height:ys[row+1]-ys[row]};
      const pixels=await sharp(src).extract(rect).png().toBuffer();
      const {data,info}=await sharp(pixels).trim({threshold:44,background:transparent}).png().toBuffer({resolveWithObject:true});
      await emit(sharp(data),row,col,info);
    }
  }
};
async function pack(im,id){
  // Drop near-invisible matte specks during conversion, retaining the
  // antialiased rim. In particular the gold pickup has one silhouette.
  const {data,info:{width,height}}=await im.ensureAlpha().raw().toBuffer({resolveWithObject:true});
  for(let a=3;a<data.length;a+=4)if(data[a]<10)data[a]=0;
  await sharp(data,{raw:{width,height,channels:4}}).webp({quality:95,alphaQuality:100,effort:5})
    .toFile('web/art/'+id+'.webp');
}
const pilots=['fly','falcon','bunny','panda'];
(async()=>{
  await prep('pilots',[0,242,502,762,1024],[0,511,1024,1536],async (im,row,col,info)=>{
    const name=pilots[row]+col;
    console.log(name,info.width,info.height,info.trimOffsetTop);
    await pack(im.resize({width:[376,310,305,364][row]}),name);
  });
  const width=312,height=156,tiles=[];
  await prep('boost',[0,323,620,946,1254],[0,628,1254],async(im,row,col,info)=>{
    const tile=await im.resize({width:300,height:150,fit:'inside'}).png().toBuffer({resolveWithObject:true});
    const left=width-5-tile.info.width,top=height-3-tile.info.height;
    tiles.push({input:tile.data,left:col*width+left,top:row*height+top});
  });
  await pack(sharp({create:{width:width*2,height:height*4,channels:4,background:transparent}}).composite(tiles),'headwind');
  await prep('spirits',[0,500,1024],[0,512,1024,1536],async(im,row,col,info)=>{
    const name=['ghost','firebird'][row]+col;
    console.log(name,info.width,info.height,info.trimOffsetTop);
    await pack(im.resize({width:row?368:200}),name);
  });
  const names=[
    ['vortex','jet','waves'],['double','gust','phoenix'],['petal','mend','revive'],
    ['attract','gold','treasure'],['wing','heart','star'],['batUp','batDown','golem']
  ];
  await prep('powers',[0,275,515,774,1007,1241,1536],[0,349,672,1024],async(im,row,col)=>{
    const name=names[row][col],size=row===5?208:144;
    await pack(im.resize({width:size,height:size,fit:'inside'}),name);
  });
  const items=[['onigiri','charge','fever'],['ruby','pop','spray'],['heal','wind','caveIcon']];
  await prep('pickups',[0,427,821,1254],[0,424,818,1254],async(im,row,col)=>{
    const id=items[row][col],size=['spray','pop'].includes(id)?246:144;
    await pack(im.resize({width:size,height:size,fit:'inside'}),id);
  });
  // WebKit can alias the miniature standings portraits if it has to
  // reduce the full-size selection art to under twenty CSS pixels.
  for(const id of [...pilots.map(id=>id+'1'),'star','treasure','fever']){
    await pack(sharp('web/art/'+id+'.webp').resize({width:id==='fever'?68:48}),'mini-'+id);
  }
  for(const [id,size] of [['web/apple-touch-icon.png',180],['web/icon192.png',192],['web/icon512.png',512],
    ['ios/App/Assets.xcassets/AppIcon.appiconset/AppIcon.png',1024]]){
    await sharp('Design/icon-hd.png').removeAlpha().resize(size,size).png({compressionLevel:9}).toFile(id);
  }
})().catch(e=>{console.error(e);process.exitCode=1});
