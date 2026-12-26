import {api,adminPath,esc,labels} from "./api.js?v=30c70c0169cd";
import {toast} from "./ui.js?v=bfeb11417de5";
import {securityHistoryPage} from "./security-history.js?v=4d48ea9494b6";

const path="admin/security-center";
const date=v=>v?new Date(v).toLocaleString("az-AZ",{timeZone:"Asia/Baku",dateStyle:"medium",timeStyle:"short"}):"—";
const btn=(title,attr="",primary=false)=>`<button type="button" class="a-button ${primary?"a-button--primary":""}" ${attr}>${esc(title)}</button>`;
const row=(name,detail="",right="")=>`<div class="sc-row"><div><strong>${esc(name)}</strong><small>${esc(detail)}</small></div>${right}</div>`;
const empty='<p class="sc-empty">Hazırda qeyd yoxdur.</p>';
const panel=(title,content)=>`<section class="sc-panel"><h2>${esc(title)}</h2>${content||empty}</section>`;
const locationOf=d=>[d.ip,d.city,d.country].filter(Boolean).join(" · ")||"Məkan məlum deyil";

function otp(title,message){
  return new Promise(resolve=>{
    const d=document.createElement("dialog");
    d.className="sc-otp";
    d.innerHTML=`<form method="dialog"><h2>Əməliyyatı təsdiqlə</h2><p>${esc(title)}</p>
      <label>Authenticator kodu<input name="otp" required pattern="[0-9]{6}" inputmode="numeric" maxlength="6" autocomplete="one-time-code" autofocus></label>
      <p role="alert">${esc(message||"Giriş üçün istifadə etdiyiniz kodu təkrar yazmayın. Yeni 6 rəqəmli kodu gözləyin.")}</p>
      <footer>${btn("Ləğv et","data-cancel")}<button class="a-button a-button--primary" value="yes">Təsdiqlə</button></footer></form>`;
    document.body.append(d);
    d.querySelector("[data-cancel]").onclick=()=>d.close();
    d.onclose=()=>{const value=d.returnValue==="yes"?d.querySelector("input").value:null;d.remove();resolve(value)};
    d.showModal();
  });
}

export function protectPanel(session) {
  const request=window.fetch.bind(window);
  let locked=false,deadline=0,lastSignal=0,busy=false;
  function lock(){
    if(locked)return;
    locked=true;
    document.body.replaceChildren();
    location.replace(adminPath("login"));
  }
  const sync=(until,now)=>{deadline=Date.now()+Date.parse(until)-now};
  sync(session.admin.lock_at,session.serverTime);
  window.fetch=async(url,options={})=>{
    const target=new URL(url instanceof Request?url.url:url,location.href);
    const base=new URL(window.DigioneRuntime?.api("admin/")||"/api/admin/",location.href);
    if(target.origin!==location.origin || target.origin!==base.origin || !target.pathname.startsWith("/api/admin/"))return request(url,options);
    let response=await request(url,options);
    if(response.status===401){lock();return response}
    if(response.status!==428)return response;
    const info=await response.clone().json();
    if(info.code!=="OTP_REQUIRED")return response;
    let message="";
    for(let attempt=0;attempt<3;attempt++){
      const code=await otp(info.action,message);
      if(!code||locked||options.signal?.aborted)throw new Error("Əməliyyat ləğv edildi.");
      const headers=new Headers(options.headers);
      headers.set("X-Digione-OTP",code);
      response=await request(url,{...options,headers,redirect:"error"});
      if(response.status===401)lock();
      if(response.status!==403)break;
      const problem=await response.clone().json().catch(()=>({}));
      if(problem.code!=="OTP_INVALID")break;
      message=problem.error;
    }
    return response;
  };
  async function signal(event){
    if(locked||!event.isTrusted||document.hidden||busy||Date.now()-lastSignal<20000)return;
    if(Date.now()>=deadline)return lock();
    lastSignal=Date.now();busy=true;
    try{const data=await api(path+"/activity",{method:"POST",body:{}});sync(data.lock_at,data.now)}
    catch(e){if(e.status===401)lock()}finally{busy=false}
  }
  for(const name of ["pointerdown","keydown","wheel","touchstart","pointermove"])window.addEventListener(name,signal,{passive:true});
  async function check(){
    if(locked)return;
    if(Date.now()>=deadline)return lock();
    try{
      const r=await api("auth/admin/session");
      if(r.admin?.panel_id!==session.admin.panel_id)return lock();
      sync(r.admin.lock_at,r.serverTime);
    }catch(e){if(e.status===401)lock()}
  }
  setInterval(()=>{if(Date.now()>=deadline)lock()},1000);
  setInterval(()=>{if(!document.hidden)check()},30000);
  document.addEventListener("visibilitychange",()=>{if(!document.hidden)check()});
  window.addEventListener("pageshow",e=>{if(e.persisted)location.reload()});
}

async function devices(root,tab,refresh) {
  const {sessions,devices}=await api(path+"/mine");
  const current=sessions.find(s=>s.current);
  root.innerHTML=tab==="sessions"?panel("Aktiv sessiyalar",sessions.map(s=>row(
    (s.label||"Əvvəlki sessiya")+(s.current?" · Bu cihaz":""),
    locationOf(s)+" · Son aktivlik "+date(s.last_activity)+" · Bitir "+date(s.expires_at),
    s.current?"":btn("Bağla",'data-remove="'+s.id+'"'))).join("")+
    (sessions.length>1?btn("Bütün digər sessiyaları bağla",'data-remove="others"'):"")):
    panel("Cihazlar",devices.map(d=>row((d.label||"Cihaz")+(d.id===current?.device_id?" · Bu cihaz":""),
      locationOf(d)+" · İlk giriş "+date(d.first_seen)+" · Son giriş "+date(d.last_seen)+" · "+(d.trusted?"Etibarlıdır · "+date(d.trusted_until)+" tarixinədək":"Yadda saxlanmayıb"),
      btn("Girişi ləğv et",'data-remove="'+d.id+'"'))).join(""));
  for(const b of root.querySelectorAll("[data-remove]"))b.onclick=async()=>{
    b.disabled=true;
    try{
      await api(path+"/"+tab+"/"+b.dataset.remove,{method:"DELETE"});
      if(b.dataset.remove===current?.device_id)return location.replace(adminPath("login"));
      toast("Giriş ləğv edildi.");await refresh();
    }catch(e){toast(e.message,true)}finally{b.disabled=false}
  };
}
export function myDevices(){
  const d=document.createElement("dialog");d.className="sc-otp sc-wide";
  d.innerHTML='<nav class="sc-tabs">'+btn("Sessiyalar","data-s")+btn("Cihazlar","data-d")+btn("Bağla","data-x")+'</nav><div></div>';
  document.body.append(d);d.showModal();d.onclose=()=>d.remove();
  let tab="sessions";
  const load=()=>devices(d.querySelector("div"),tab,load).catch(e=>toast(e.message,true));
  d.querySelector("[data-x]").onclick=()=>d.close();
  d.querySelector("[data-s]").onclick=()=>{tab="sessions";load()};
  d.querySelector("[data-d]").onclick=()=>{tab="devices";load()};
  load();
}

const names={overview:"Ümumi",sessions:"Sessiyalar",devices:"Cihazlar",history:"Giriş tarixçəsi",blocks:"Bloklanmış IP-lər",events:"Şübhəli fəaliyyət",audit:"Əməliyyatlar",server:"Server",telegram:"Telegram",settings:"Ayarlar"};
const eventNames={login_failed:"Yanlış giriş",mfa_failed:"Uğursuz 2FA",login_blocked:"Bloklanmış giriş",suspicious_activity:"Şübhəli fəaliyyət"};
const card=(title,value)=>`<div><small>${esc(title)}</small><b>${esc(value)}</b></div>`;
export async function securityPage(main,heading,current,userId){
  main.innerHTML=heading(btn("Yenilə","data-sc-reload"),"Hesab girişləri və serverin vəziyyəti")+
    '<nav class="sc-tabs">'+Object.entries(names).map(([k,v])=>btn(v,'data-sc="'+k+'"')).join("")+'</nav><div data-sc-body></div>';
  const body=main.querySelector("[data-sc-body]");
  let tab="overview",version=0;
  async function load(){
    const seq=++version,live=()=>current()&&seq===version;
    for(const b of main.querySelectorAll("[data-sc]"))b.setAttribute("aria-pressed",String(b.dataset.sc===tab));
    const view=document.createElement("div");view.textContent="Yüklənir…";body.replaceChildren(view);
    try{
      if(tab==="history")return await securityHistoryPage(view,(extra)=>'<div class="sc-tabs">'+extra+'</div>',live,userId);
      if(tab==="sessions"||tab==="devices")return await devices(view,tab,load);
      const d=await api(path);
      if(!live())return;
      const m=d.monitor,stale=!m||Date.now()/1000-m.time>180;
      const events=d.events.map(e=>row(eventNames[e.event_type]||e.event_type,locationOf(e)+" · "+date(e.created_at)));
      const changes=d.auditRows.map(a=>row(a.actor_name+" · "+(labels[a.action]||a.action),a.resource+" · "+date(a.created_at)));
      switch(tab){
        case "overview":
          view.innerHTML='<div class="sc-grid">'+card("Server",stale?"Məlumat yoxdur":Object.keys(m.issues).length?"Xəbərdarlıq":"Normal")+card("Aktiv IP blokları",d.blocks.length)+card("Avtomatik kilid",d.prefs.idle_minutes+" dəq")+card("Telegram",d.telegram?"Qoşulub":"Qoşulmayıb")+'</div><div class="sc-cols">'+panel("Son xəbərdarlıqlar",events.slice(0,5).join(""))+panel("Son əməliyyatlar",changes.slice(0,5).join(""))+'</div>';break;
        case "events":view.innerHTML=panel(names[tab],events.join(""));break;
        case "audit":view.innerHTML=panel("Son 50 əməliyyat",changes.join(""));break;
        case "blocks":view.innerHTML=panel("Mövcud giriş blokları",d.blocks.map(b=>row(b.ip||"—",b.failures+" cəhd · "+date(b.locked_until)+" tarixinədək")).join(""));break;
        case "server":
          view.innerHTML=panel(stale?"Monitor məlumatı yenilənməyib":"Son yoxlama · "+date(m.time*1000),
            !m?empty:Object.entries(m.metrics).map(([k,v])=>row(k,m.issues[k]||m.issues["TLS "+k]||"",'<b>'+esc(Array.isArray(v)?"HTTP "+v[0]+" · SSL "+(v[1]??"—")+" gün":typeof v==="boolean"?(v?"Aktiv":"Dayanıb"):v==null?"—":v+"%")+'</b>')).join(""));break;
        case "telegram":view.innerHTML=panel(d.telegram?"Telegram qoşulub":"Telegram qoşulmayıb",d.notices.map(n=>row(n.title,date(n.created_at),n.delivered?"Göndərildi":"Təsdiqlənməyib")).join(""));break;
        case "settings":
          view.innerHTML=panel("Bütün administratorlar üçün",`<form class="sc-settings"><label>Fəaliyyətsizlikdən sonra kilid<select name="idle">${[5,10,15].map(n=>`<option value="${n}" ${n===d.prefs.idle_minutes?"selected":""}>${n} dəqiqə</option>`).join("")}</select></label><label><input type="checkbox" name="changes" ${d.prefs.notify_changes?"checked":""}> Kritik əməliyyatları Telegram-a göndər</label><p>Giriş xəbərdarlıqları aktiv qalır. Sessiyanın maksimum müddəti 8 saatdır.</p><button class="a-button a-button--primary">Yadda saxla</button></form>`);
          view.querySelector("form").onsubmit=async e=>{e.preventDefault();const f=e.target.elements;try{await api(path+"/preferences",{method:"POST",body:{idle:Number(f.idle.value),notifyChanges:f.changes.checked}});toast("Ayarlar saxlanıldı.");load()}catch(err){toast(err.message,true)}};break;
      }
    }catch(e){if(live())view.textContent=e.message}
  }
  main.querySelector("[data-sc-reload]").onclick=load;
  for(const b of main.querySelectorAll("[data-sc]"))b.onclick=()=>{tab=b.dataset.sc;load()};
  await load();
}
