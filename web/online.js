'use strict';
// One shared lobby. Only the per-tab player ticket may update a given slot.
// Movement stays local between snapshots. The referee orders attacks, ghost
// transfers and finishing ticks so every screen gets the same winner.
class OnlineMatch {
  constructor(hero,onLobby,onGo,onEnd,onError){
    this.hero=hero;this.onLobby=onLobby;this.onGo=onGo;this.onEnd=onEnd;this.onError=onError;
    this.index=-1;this.key='';this.ack=this.action=this.fails=0;this.players=[];
    this.bestLag=Infinity;this.live=false;this.closed=false;
    this.api=location.protocol==='file:'?'https://cloudwhale-skyride.cada-official.chatgpt.site/api/race':'/api/race';
  }
  shake(){
    if(!this.busy&&!this.closed){clearTimeout(this.timer);this.poll();}
  }
  cast(power,shot){this.fire={power,shot,tick:this.round.ticks,n:++this.action};}
  async rpc(op){
    const start=performance.now(),r=this.round,ctl=new AbortController();
    const timeout=setTimeout(()=>ctl.abort(),4500);
    const move=r&&{...racerData(r.me.w),tick:r.ticks,finish:r.me.finish};
    if(r?.me.w.wave){
      const w=r.me.w;
      move.waveView=[w.left+w.cameraBack,w.right-w.cameraBack];
    }
    if(r&&r.ticks>=ROUND_TICKS-RATE&&!r.me.finish)move.cam=cameraState(r.me.w);
    try{
      const response=await fetch(this.api,{method:'POST',headers:{'Content-Type':'application/json'},cache:'no-store',
        body:JSON.stringify({op,version:18,key:this.key,id:this.hero.id,ack:this.ack,move,fire:this.fire}),signal:ctl.signal});
      const data=await response.json();
      if(!response.ok)throw Object.assign(new Error(data.error),{status:response.status});
      if(this.closed)return;
      if(data.key)this.key=data.key;
      this.seed=data.seed;this.index=data.index;this.players=data.players;
      this.fails=0;
      const half=(performance.now()-start)/2;
      if(data.start&&!this.live&&half<this.bestLag){
        this.bestLag=half;
        this.go=performance.now()+data.start-data.now-half;
      }
      if(!this.live){
        this.onLobby(this);
        if(data.start&&!this.scheduled){
          this.scheduled=true;
          this.launch=setTimeout(()=>{
            if(this.closed)return;
            this.live=true;this.round=this.onGo(this);
          },Math.max(0,this.go-performance.now()-1500));
        }
      }
      if(r){
        if(data.goal!=null&&r.goal==null){
          this.chaseGo=performance.now()+data.chase-data.now-half;
          const me=data.players[data.index];
          r.ticks=ROUND_TICKS;r.me.w.x=me.mark.position;r.me.w.setRecord(me.mark.x);
          r.beginChase(data.goal);
        }
        r.syncMyRide();
        r.refreshRivals();
        for(const ev of data.mail){
          if(ev.n<=this.ack)continue;
          this.ack=ev.n;if(!r.me.finish)receive(r.me.w,ev.kind);
        }
        if(data.end){this.close(false);r.finish();this.onEnd();}
      }
    }finally{clearTimeout(timeout);}
  }
  async poll(op='sync'){
    if(this.closed)return;
    if(this.busy){if(op==='start')this.startRequested=true;return;}
    this.busy=true;
    const at=performance.now();
    try{await this.rpc(op);}
    catch(e){
      if(this.closed)return;
      ++this.fails;
      if(op==='join'||e.status===403||e.status===410||this.fails>=6){
        this.close(false);this.onError(e.status?e.message:'연결이 끊어졌어요. 다시 입장해 주세요.');return;
      }
      if(op==='start')this.onLobby(this,e.message);
    }finally{this.busy=false;}
    if(this.closed)return;
    if(this.startRequested){this.startRequested=false;this.poll('start');return;}
    const gap=this.fails?560:this.live?135:this.scheduled?270:690;
    clearTimeout(this.timer);
    this.timer=setTimeout(()=>this.poll(),Math.max(18,gap-(performance.now()-at)));
  }
  close(leave=true){
    if(this.closed)return;
    this.closed=true;clearTimeout(this.timer);clearTimeout(this.launch);
    if(leave&&this.key)fetch(this.api,{method:'POST',headers:{'Content-Type':'application/json'},keepalive:true,
      body:JSON.stringify({op:'leave',key:this.key})}).catch(()=>{});
  }
}
