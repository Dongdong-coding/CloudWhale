// Run with Node 22.13+ against a disposable, in-memory player database.
const {DatabaseSync}=require('node:sqlite');
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const read=f=>fs.readFileSync(path.join(__dirname,'..','Hosted',f),'utf8');
const sql=new DatabaseSync(':memory:');
sql.exec(read('drizzle/0001_player_records.sql'));
const DB={
  batch:async batch=>batch.map(q=>({results:q.all()})),
  prepare(query){
    const stmt=sql.prepare(query);
    return {bind:(...v)=>({all:()=>stmt.all(...v),first:()=>stmt.get(...v),run:()=>({meta:stmt.run(...v)})})};
  }
};
const source=['bcrypt','pilots','room'].map(f=>read('worker/'+f+'.js')).join('\n');
const {accountAPI,Bcrypt}=new Function(source+';return {accountAPI,Bcrypt}')();
async function request(op,login,pass,expected,nick='테스트'){
  const req=new Request('https://local.test/api/player',{method:'POST',headers:{'Content-Type':'application/json'},
    body:JSON.stringify({op,login,pass,nick})});
  const res=await accountAPI(req,{DB});
  const data=await res.json();
  assert.equal(res.status,expected,data.error);
  if(expected===200)assert.equal(data.profile.nick,nick);
}
(async()=>{
  for(const [id,pass] of [['pilot','abcdef'],['tester','abcde'],['tester','🍙'.repeat(5)],
      ['a'.repeat(25),'abcdef'],['tester','비'.repeat(25)]]){
    await request('signup',id,pass,400);
  }
  assert.equal(sql.prepare('SELECT count(*) n FROM pilots').get().n,0);
  await request('signup','pilot6','flight',200);
  await request('login','pilot6','flight',200);
  await request('signup','flyer1','구름고래게임',200,'새계정');
  await request('login','flyer1','구름고래게임',200,'새계정');
  for(const id of ['old4','old05']){
    const nick='기존'+id;
    sql.prepare('INSERT INTO pilots(uid,login,pass,nick) VALUES(?,?,?,?)')
      .run(crypto.randomUUID(),id,Bcrypt.hashSync('old-account',10),nick);
    await request('login',id,'old-account',200,nick);
  }
  console.log('Signup minimums, byte limit, six-character re-login and both legacy ID lengths passed.');
})().catch(err=>{console.error(err);process.exitCode=1}).finally(()=>sql.close());
