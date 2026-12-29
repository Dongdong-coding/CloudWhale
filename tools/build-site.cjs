// Keep the existing Sites checkout untouched. Build with the same entry point
// and the single web/ tree that Xcode includes in the app.
const fs=require('node:fs');
const os=require('node:os');
const path=require('node:path');
const {execFileSync}=require('node:child_process');

const root=path.resolve(__dirname,'..');
const temp=fs.mkdtempSync(path.join(os.tmpdir(),'cloudwhale-build-'));
try{
  for(const [source,dest] of [
    ['web','web'],
    ['Hosted/worker','worker'],
    ['Hosted/.openai/hosting.json','.openai/hosting.json']
  ]){
    fs.cpSync(path.join(root,source),path.join(temp,dest),{recursive:true});
  }
  execFileSync(process.execPath,[path.join(root,'Hosted/build.cjs')],{cwd:temp,stdio:'inherit'});
  fs.cpSync(path.join(temp,'dist'),path.join(root,'build/dist'),{recursive:true});
}finally{
  fs.rmSync(temp,{recursive:true});
}
