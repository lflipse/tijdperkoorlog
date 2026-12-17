/* ================= ONLINE 1v1 (room-capability, host rekent alles) ================= */
const ANAMES=["walk","idle","attack","attack_1","attack_2","die","idle_attack","melee_attack","melee_attack_1","melee_attack_2","walk_attack","default"];
const PK=["p","o","b","c","a","plane"];
const NET={role:null,room:null,r:null,code:"",guest:null,host:null,lastN:0,cmdN:0,cmds:[],snap:null,snapAt:0,evSeen:0,gid:0,status:"",unsubs:[]};
let ROOM=null;
(async()=>{try{if(LOCAL)ROOM=localRoom();else if(window.claude&&claude.use)ROOM=await claude.use("room")}catch(e){ROOM=null}})();
/* lokale server: zelfde vorm als de room-capability, via POST + Server-Sent Events */
function localRoom(){const me_=Math.random().toString(36).slice(2,10);
 return{async join(name){let pres={},subs=[],es=null,peers=[],sending=false,dirty=false;
  const push=async()=>{if(sending){dirty=true;return}sending=true;try{await fetch(`/room/${encodeURIComponent(name)}/${me_}`,{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify(pres)})}catch(e){}sending=false;if(dirty){dirty=false;push()}};
  es=new EventSource(`/room/${encodeURIComponent(name)}/${me_}/events`);
  es.onmessage=e=>{let list;try{list=JSON.parse(e.data)}catch(_){return}peers=list.map(p=>({peer:p.id,isMe:p.id===me_,presence:p.p||{}}));subs.forEach(f=>f({peers,joined:[],left:[],updated:[]}))};
  await new Promise(r=>{es.onopen=r;setTimeout(r,1500)});
  return{name,presence:async patch=>{for(const k in patch){if(patch[k]===null)delete pres[k];else pres[k]=patch[k]}push()},
   onPeers:f=>{subs.push(f);return()=>{subs=subs.filter(x=>x!==f)}},peers:()=>peers,connected:()=>es&&es.readyState===1,
   leave:async()=>{if(es)es.close();es=null;subs=[];fetch(`/room/${encodeURIComponent(name)}/${me_}`,{method:"DELETE"}).catch(()=>{})}}}}}
function randCode(){const a="ABCDEFGHJKLMNPQRSTUVWXYZ";let s="";for(let i=0;i<4;i++)s+=a[Math.floor(Math.random()*a.length)];return s}
async function netHost(){if(!ROOM)throw new Error("Online spelen werkt alleen op de gedeelde artifact-pagina in Claude.");
 NET.role="host";NET.code=randCode();NET.r=await ROOM.join("aow-"+NET.code.toLowerCase());NET.guest=null;NET.lastN=0;
 await NET.r.presence({r:"h",lobby:1});
 NET.unsubs.push(NET.r.onPeers(ch=>{const others=ch.peers.filter(p=>!p.isMe);
  if(!NET.guest){const g=others.find(p=>p.presence&&p.presence.r==="g");if(g){NET.guest=g.peer;onGuestJoined()}}
  else{const g=ch.peers.find(p=>p.peer===NET.guest);if(!g){onPeerLeft();return}const cm=g.presence&&g.presence.c;if(Array.isArray(cm))for(const x of cm){if(!Array.isArray(x)||typeof x[0]!=="number")continue;if(x[0]>NET.lastN){NET.lastN=x[0];runGuestCmd(x)}}}}))}
function runGuestCmd(x){if(!G||G.mode!=="net"||G.ph!=="play")return;const[,name,...args]=x;const ok={unit:1,turret:1,sell:1,slot:1,evolve:1,special:1};if(!ok[name])return;
 const a=args.map(v=>Number(v)).filter(v=>Number.isFinite(v));
 if(name==="unit"&&!(a[0]>=0&&a[0]<=3))return;if(name==="turret"&&!(a[0]>=1&&a[0]<=3&&a[1]>=0&&a[1]<=3))return;if(name==="sell"&&!(a[0]>=0&&a[0]<=3))return;
 CMD[name](1,...a)}
async function netJoin(code){if(!ROOM)throw new Error("Online spelen werkt alleen op de gedeelde artifact-pagina in Claude.");
 NET.role="guest";NET.code=code.toUpperCase();NET.r=await ROOM.join("aow-"+NET.code.toLowerCase());NET.snap=null;NET.evSeen=0;NET.cmdN=0;NET.cmds=[];
 await NET.r.presence({r:"g",c:[]});
 NET.unsubs.push(NET.r.onPeers(ch=>{const h=ch.peers.find(p=>!p.isMe&&p.presence&&p.presence.r==="h");
  if(!h){if(NET.host){NET.host=null;onPeerLeft()}return}NET.host=h.peer;const s=h.presence.s;if(s&&s!==NET.lastRaw){NET.lastRaw=s;onSnapshot(s)}}))}
function netLeave(){for(const u of NET.unsubs)try{u()}catch(e){}NET.unsubs=[];if(NET.r)NET.r.leave().catch(()=>{});NET.r=null;NET.role=null;NET.guest=null;NET.host=null;NET.snap=null}
function sendCmd(name,...args){
 if(NET.role==="guest"){NET.cmdN++;NET.cmds.push([NET.cmdN,name,...args]);NET.cmds=NET.cmds.slice(-12);NET.r&&NET.r.presence({c:NET.cmds}).catch(()=>{});return}
 if(G&&G.ph==="play"){const r=CMD[name](me,...args);if(typeof r==="string"&&r)UI.rootLabel=r}}

/* ---- snapshot ---- */
function pack(){const P=G.P.map(p=>[Math.floor(p.money),Math.floor(p.exp),p.stage,Math.round(p.base.hp),p.base.max,p.base.slots,p.queue.map(q=>UTYPES.indexOf(q[0])*10+AGES.indexOf(q[2])),p.loading?1:0,p.loadFinish?1:0,p.twDur?Math.round(p.tw/p.twDur*100):0,Math.ceil(p.spCd*10),p.healOn?1:0,
  p.base.tur.map(t=>t?[TKEYS.indexOf(t.k),t.an.n==="attack"?1:0,t.an.f,Math.round(t.rot*100)]:0),Math.floor(p.gr||0),p.ak||0,p.sch||0,p.rl||[0,0,0],p.ra||[0,0,0],p.rd||[0,0,0],p.rg||[0,0,0,0,0],Math.ceil(p.sb||0),Math.floor(p.idle||0)]);
 const U=[];for(const u of G.U)U.push(u.id,UKEYS.indexOf(u.k),u.s,Math.round(u.x),Math.max(0,Math.round(u.hp)),Math.round(u.max),ANAMES.indexOf(u.st),ANAMES.indexOf(u.an.n),u.an.f,u.dying?1:0);
 const J=[];for(const j of G.J){const ki=PK.indexOf(j.k);if(ki<0||(j.k==="c"&&j.dead))continue;J.push([ki,Math.round(j.x),Math.round(j.y),Math.round((j.rot||0)*100),j.k==="p"||j.k==="o"?M.img_idx[j.tex]??0:(j.an?j.an.f:0),j.s,Math.round(j.vx||0),Math.round(j.vy||0)])}
 const E=G.ev.filter(e=>e.id>(NET.sentEv||0)-40).slice(-30).map(packEv);
 let o={g:NET.gid,k:G.tick,t:Math.round(G.t*100)/100,ph:G.ph,w:G.win,P,U,J,E,B:(G.B||[]).map(b=>[b.s,Math.round(b.x),b.id,b.st||0]),mo:G.mode,ru:RULES,bx:Math.round(G.bx??MIRROR/2),fc:G.car?1:0,cf:BAL.bord===3?1:0};let s=JSON.stringify(o);
 while(s.length>3900&&o.J.length){o.J=o.J.slice(0,Math.floor(o.J.length*.7));s=JSON.stringify(o)}
 while(s.length>3900&&o.E.length>3){o.E=o.E.slice(-Math.floor(o.E.length*.6));s=JSON.stringify(o)}
 return o}
function packEv(e){const o={i:e.id,t:e.t};for(const k of["s","x","y","v","sc","q","w","st"])if(e[k]!==undefined&&e[k]!==null)o[k]=typeof e[k]==="number"?Math.round(e[k]*1000)/1000:e[k];if(e.p)o.p=M.audio.indexOf(e.p);return o}
function unpackEv(o){const e={id:o.i,t:o.t,s:o.s,x:o.x??null,y:o.y,v:o.v,sc:o.sc,q:o.q,w:o.w,st:o.st};if(o.p!==undefined)e.p=M.audio[o.p];return e}
let lastSent=0;
function hostSend(){if(NET.role!=="host"||!NET.r||!NET.guest||!G)return;if(G.tick-lastSent<3&&G.ph==="play")return;lastSent=G.tick;const o=pack();NET.sentEv=G.evId;NET.r.presence({s:o}).catch(()=>{})}

/* gast: wereld opbouwen uit snapshot, met lokale animatie tussen snapshots */
const GV={U:[],J:[],P:null,mode:"net",ph:"play"};
function onSnapshot(o){if(!o||typeof o!=="object")return;NET.snapAt=performance.now();if(typeof o.t==="number"){NET.hostT=o.t;NET.hostTAt=performance.now()}
 if(NET.snap&&o.g!==NET.snap.g){GV.U=[];GV.J=[];NET.evSeen=0;VIS.fx=[];UI.reset();hideOverlay()}
 NET.snap=o;if(o.ru&&o.ru!==RULES)setRules(o.ru);GV.bx=o.bx;GV.B=(o.B||[]).map(a=>({s:a[0],x:a[1],id:a[2],st:a[3]}));GV.fc=o.fc;GV.cf=o.cf;GV.mode=o.mo||"net";GV.ph=o.ph;
 GV.P=o.P.map(a=>({money:a[0],exp:a[1],stage:a[2],base:{hp:a[3],max:a[4],slots:a[5],tur:a[12].map((t,i)=>t?{k:TKEYS[t[0]],s:0,an:{n:t[1]?"attack":"idle",f:t[2],t:0,on:true},rot:t[3]/100}:null)},queue:a[6].map(v=>[UTYPES[Math.floor(v/10)],0,AGES[v%10]]),loading:!!a[7],loadFinish:!!a[8],tw:a[9],twDur:100,spCd:a[10]/10,healOn:!!a[11],gr:a[13]||0,ak:a[14]||0,sch:a[15]||0,rl:a[16]||[0,0,0],ra:a[17]||[0,0,0],rd:a[18]||[0,0,0],rg:a[19]||[0,0,0,0,0],sb:a[20]||0,idle:a[21]||0}));
 GV.P.forEach((p,s)=>p.base.tur.forEach((t,i)=>{if(t){t.s=s;const[x,y]=slotWorld(s,i);t.x=x;t.y=y}}));
 const old=new Map(GV.U.map(u=>[u.id,u])),U=[];const a=o.U;
 for(let i=0;i+9<a.length+0&&i<a.length;i+=10){const id=a[i],k=UKEYS[a[i+1]],s=a[i+2],x=a[i+3],st=ANAMES[a[i+6]],an=ANAMES[a[i+7]],f=a[i+8];if(!k)continue;
  let u=old.get(id);if(!u){u={id,k,s,x,dx:x,an:{n:an,f,t:0,on:true}}}
  u.x=x;u.hp=a[i+4];u.max=a[i+5];u.st=st;u.dying=!!a[i+9];const S=M.units[k];const p=S.pos[st]||[0,0];u.pos=[s?-p[0]:p[0],p[1]];
  const AN=S.anims[an],cnt=AN?AN.n:1,df=Math.abs(u.an.f-f),dist=AN&&AN.loop?Math.min(df,cnt-df):df;
  if(u.an.n!==an||dist>2){u.an={n:an,f,t:0,on:f<cnt-1||(AN&&AN.loop)}}
  U.push(u)}
 GV.U=U;
 GV.J=o.J.map(j=>({k:PK[j[0]],x:j[1],y:j[2],rot:j[3]/100,tex:M.img_keys[j[4]],an:{n:"default",f:j[4],t:0,on:true},s:j[5],sx:j[5]?-1:1,vx:j[6],vy:j[7],dead:false}));
 for(const e of o.E){if(e.i>NET.evSeen){NET.evSeen=e.i;applyEv(unpackEv(e))}}
 if(o.ph==="end"&&!GV.ended){GV.ended=true}if(o.ph==="play")GV.ended=false}
function guestFrame(dt){for(const u of GV.U){const S=M.units[u.k];u.dx=u.dx===undefined?u.x:u.dx+(u.x-u.dx)*Math.min(1,dt*15);advanceAnimDT(u,S,dt)}
 for(const j of GV.J){if(j.k==="p"||j.k==="c"||j.k==="a"){j.x+=j.vx*dt;j.y+=j.vy*dt}if(j.k==="c")advanceAnimDT(j,M.fx.caveSp,dt);if(j.k==="a")advanceAnimDT(j,M.fx.arrowSp,dt);if(j.k==="plane")advanceAnimDT(j,M.fx.plane,dt)}}
function guestView(){if(!GV.P)return null;return{P:GV.P,U:GV.U.map(u=>({...u,x:u.dx??u.x})),J:GV.J,mode:GV.mode}}
