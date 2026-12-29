'use strict';
const PlayerBook=(()=>{
  const $=id=>document.getElementById(id);
  let profile=null,view='login',ticket=null;
  const box=$('account'),form=$('pilotForm'),note=$('accountNote'),entry=$('accountButton');
  const local=location.protocol==='file:';
  async function api(op,data={}){
    const response=await fetch('/api/player',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({op,...data}),cache:'no-store'});
    if(!response.headers.get('content-type')?.includes('application/json'))throw Error('인터넷 연결을 확인해 주세요.');
    const value=await response.json();
    if(!response.ok)throw Error(value.error||'저장에 실패했어요.');
    return value;
  }
  function update(p){
    profile=p;
    document.dispatchEvent(new Event("pilotrecord"));
    entry.textContent=p?'Lv.'+p.level+'  '+p.nick:'로그인 · 가입';
    entry.classList.toggle('signed',!!p);
  }
  function show(next){
    view=next;
    box.hidden=false;note.textContent='';
    const signed=!!profile,signup=view==='signup';
    $('accountTitle').textContent=signed?'내 비행 기록':signup?'새 조종사 등록':'조종사 로그인';
    $('playerStats').hidden=$('logout').hidden=$('removePilot').hidden=!signed;
    $('savePilot').classList.remove('danger');
    $('changeMode').hidden=$('loginField').hidden=$('passwordField').hidden=signed;
    $('password').required=$('loginName').required=!signed;
    // Retain access to accounts registered before the six-character rule.
    $('loginName').minLength=signup?6:4;
    $('loginName').placeholder=signup?'영문, 숫자, 밑줄 6~24자':'가입한 아이디';
    $('password').autocomplete=signup?'new-password':'current-password';
    $('nickField').hidden=!(signup||signed);
    $('nickname').required=signup||signed;
    $('savePilot').textContent=signed?'닉네임 저장':signup?'가입하고 시작':'로그인';
    $('changeMode').textContent=signup?'로그인으로 돌아가기':'처음이라면 가입하기';
    if(signed){
      $('nickname').value=profile.nick;
      $('level').textContent='Lv.'+profile.level+' · '+profile.xp%100+' / 100 XP';
      $('exp').value=profile.xp%100;
      $('totals').textContent=profile.games+'판 · '+profile.wins+'승 · 최고 '+profile.best+' m · '+profile.score+'점';
      const log=$('recent');log.replaceChildren();
      for(const row of profile.recent.slice(0,3)){
        const li=document.createElement('li');
        // Never discard XP or crash the history view when a pilot retires.
        const hero=PILOTS.find(h=>h.id===row.hero)?.name||'이전 캐릭터';
        li.textContent=(row.mode==='solo'?'혼자':'친구')+' · '+hero+' · '+(row.place?row.place+'위':'순위 밖')+' · '+row.meters+' m · +'+row.xp+' XP';
        log.append(li);
      }
    }
  }
  function close(){box.hidden=true;form.reset();note.textContent='';}
  entry.onclick=()=>show(profile?'profile':'login');
  $('closeAccount').onclick=close;
  $('changeMode').onclick=()=>show(view==='login'?'signup':'login');
  box.addEventListener('keydown',e=>{e.stopPropagation();if(e.key==='Escape')close()});
  async function action(op){
    const fields=profile?{nick:$('nickname').value}:{login:$('loginName').value,pass:$('password').value,nick:$('nickname').value};
    if(op==='signup'){
      if(!/^[a-zA-Z0-9_]{6,24}$/.test(fields.login.trim())){
        note.textContent='아이디는 영문, 숫자, 밑줄로 6~24자예요.';$('loginName').focus();return;
      }
      if(Array.from(fields.pass).length<6||new TextEncoder().encode(fields.pass).length>72){
        note.textContent='비밀번호는 6자 이상, 72바이트 이내로 적어 주세요.';$('password').focus();return;
      }
    }
    const buttons=box.querySelectorAll('button');buttons.forEach(b=>b.disabled=true);
    note.textContent='저장 중…';
    try{
      const {profile:p}=await api(op,op==='remove'?{pass:$('password').value,confirm:'remove'}:fields);
      update(p);close();
    }catch(e){note.textContent=e.message;}
    finally{buttons.forEach(b=>b.disabled=false);}
  }
  form.onsubmit=e=>{e.preventDefault();action(view==='remove'?'remove':profile?'nick':view)};
  $('removePilot').onclick=()=>{
    view='remove';
    $('removePilot').hidden=$('nickField').hidden=$('playerStats').hidden=$('logout').hidden=true;
    $('nickname').required=false;
    $('passwordField').hidden=false;$('password').value='';$('password').required=true;
    $('accountTitle').textContent='계정 삭제';
    note.textContent='현재 비밀번호를 입력하고 삭제하면 이 계정과 경기 기록을 복구할 수 없어요.';
    $('savePilot').textContent='계정과 기록 영구 삭제';$('savePilot').classList.add('danger');
    $('password').focus();
  };
  $('logout').onclick=()=>action('logout');
  if(!local)api('me').then(d=>{if(!profile&&box.hidden)update(d.profile)}).catch(()=>{});
  else {entry.textContent='온라인으로 열기';entry.onclick=()=>{location.href='https://cloudwhale-skyride.cada-official.chatgpt.site/?race=18';};}
  return {
    get best(){return profile?.best},
    get nick(){return profile?.nick},
    get opened(){return !box.hidden},
    begin(round){
      $('gain').hidden=true;
      ticket=profile&&!round.online?api('start',{hero:round.me.w.hero.id}).catch(()=>null):null;
    },
    async finish(round){
      if(!profile)return;
      const gain=$('gain'),old=profile,me=round.result;
      gain.hidden=false;gain.textContent='기록 저장 중…';
      try{
        const t=await ticket;
        let result;
        if(round.online)result=await api('me');
        else{
          if(!t?.race)throw Error('기록 저장 실패');
          result=await api('score',{race:t.race,meters:me.meters,stars:me.stars,points:me.points,place:me.place});
        }
        const p=result.profile;
        if(!p||p.games<=old.games)throw Error('저장 대기');
        if(profile!==old)return;
        update(p);
        const bonus=p.xp-old.xp-BASE_XP;
        gain.textContent=(p.level>old.level?'레벨 업!  ':'')+'Lv.'+p.level+'  ·  기본 '+BASE_XP+' XP'+(bonus?' + 보너스 '+bonus+' XP':'');
      }catch{gain.textContent='온라인 기록 저장을 확인하지 못했어요.';}
    }
  };
})();
