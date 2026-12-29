const fs=require('node:fs'),path=require('node:path');
const read=n=>fs.readFileSync(n,'utf8');
const js=read('web/sw.js');
const list=new Function(js.slice(js.indexOf('const files='),js.indexOf("self.addEventListener"))+';return files')();
const files={};
for(const item of [...list,'sw.js']){
  const name=item.split('?')[0];
  if(name==='./')continue;
  files[name]=fs.readFileSync('web/'+name).toString('base64');
}
fs.mkdirSync('dist/server',{recursive:true});fs.mkdirSync('dist/.openai',{recursive:true});
fs.copyFileSync('.openai/hosting.json','dist/.openai/hosting.json');
fs.writeFileSync('dist/server/index.js',[read('web/duel.js'),read('worker/bcrypt.js'),read('worker/pilots.js'),read('worker/room.js'),read('worker/assets.js'),'const files='+JSON.stringify(files)+';'].join('\n'));
console.log('Worker ready',Object.keys(files).length,fs.statSync('dist/server/index.js').size);
