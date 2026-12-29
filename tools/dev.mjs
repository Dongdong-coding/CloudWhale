// Loopback-only development server. Never reads a live database or credentials.
import {createServer} from 'node:http';
import {readFileSync,readdirSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {DatabaseSync} from 'node:sqlite';
import worker from '../build/dist/server/index.js';

const host='127.0.0.1';
function createDB(sql){
  const migrations=new URL('../Hosted/drizzle/',import.meta.url);
  for(const file of readdirSync(migrations).filter(f=>f.endsWith('.sql')).sort()){
    sql.exec(readFileSync(new URL(file,migrations),'utf8'));
  }
  // Only the D1 methods used by the game's player and room APIs.
  return {
    prepare(query){
      const stmt=sql.prepare(query);
      return {bind(...args){
        return {
          first:()=>stmt.get(...args)??null,
          run:()=>({meta:stmt.run(...args)}),
          all:()=>({results:stmt.all(...args)})
        };
      }};
    },
    batch(statements){
      sql.exec('BEGIN');
      try{
        const result=statements.map(stmt=>stmt.all());
        sql.exec('COMMIT');
        return result;
      }catch(error){
        sql.exec('ROLLBACK');
        throw error;
      }
    }
  };
}

export function createGameServer(){
  const sql=new DatabaseSync(':memory:');
  const DB=createDB(sql);
  const server=createServer(async(req,res)=>{
    try{
      const authority=host+':'+server.address().port;
      if(req.headers.host!==authority){res.writeHead(403).end();return;}
      const origin='http://'+authority;
      if(req.method==='POST'&&req.headers.origin&&req.headers.origin!==origin){
        res.writeHead(403).end();return;
      }
      // Let a refresh after restarting the dev server pick up new game assets.
      if(req.url==='/sw.js'){
        res.writeHead(200,{'Content-Type':'text/javascript','Cache-Control':'no-store'});
        res.end('self.skipWaiting();self.addEventListener("activate",e=>e.waitUntil(self.clients.claim()));');
        return;
      }
      const chunks=[];
      let size=0;
      for await(const chunk of req){
        size+=chunk.length;
        if(size>65536){res.writeHead(413).end();return;}
        chunks.push(chunk);
      }
      const request=new Request(origin+req.url,{
        method:req.method,headers:req.headers,body:size?Buffer.concat(chunks):undefined
      });
      const result=await worker.fetch(request,{DB});
      const headers=Object.fromEntries(result.headers);
      headers['cache-control']='no-store';
      res.writeHead(result.status,headers);
      res.end(Buffer.from(await result.arrayBuffer()));
    }catch(error){
      console.error(error);
      if(!res.headersSent)res.writeHead(500);
      res.end();
    }
  });
  server.once('close',()=>sql.close());
  return server;
}

if(process.argv[1]===fileURLToPath(import.meta.url)){
  const port=Number(process.argv[2]??8787);
  if(!Number.isInteger(port)||port<1||port>65535)throw Error('포트는 1~65535 사이의 숫자로 지정해 주세요.');
  const server=createGameServer();
  server.on('error',err=>{
    console.error(err.code==='EADDRINUSE'?'포트가 사용 중입니다. npm start -- 8790 처럼 다른 포트를 지정하세요.':err.message);
    process.exitCode=1;
  });
  server.listen(port,host,()=>{
    console.log('구름고래 로컬 게임   http://'+host+':'+port+'/');
    console.log('서버를 종료하면 테스트 계정과 기록이 사라집니다. 종료하려면 Ctrl+C를 누르세요.');
  });
}
