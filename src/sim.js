/* ================= SPELREGELS (overgenomen uit de Godot-remake) ================= */
const DT=1/60,GY=570,FLOORY=581,MIRROR=2132;
const BASEX=[118,2014],BASEY=565,BASEHW=156,BASEH=183;
const SPAWNX=[201,1931],SPAWNAREA=[233,1899];
const SLOTPOS=[[60,-174],[60,-244],[60,-334],[60,-427]];
const XPN=[4000,14000,45000,200000,Infinity];
const BASEMAX=[500,1100,2000,3200,4700];
const UCOST={cave:[15,25,100],knight:[50,75,500],medival:[200,400,1000],miltary:[1500,2000,7000],future:[5000,6000,20000]};
const TRAIN={melee:.5,range:1,tank:2,super_soldier:10};
const UNAME={cave:["Club Man","Slingshot Man","Dino Rider"],knight:["Sword Man","Archer","Knight"],medival:["Dueler","Musketeer","Cannoneer"],miltary:["Melee Infantry","Infantry","Tank"],future:["God's Blade","Blaster","War Machine"]};
const TNAME={cave:["Rock Slingshot","Egg Automatic","Primitive Catapult"],knight:["Catapult","Fire Catapult","Oil"],medival:["Small Cannon","Large Cannon","Explosive Cannon"],miltary:["Single Turret","Rocket Launcher","Double Turret"],future:["Titanium Shooter","Laser Cannon","Ion Cannon"]};
const TPRICE={cave:[100,200,500],knight:[500,750,1000],medival:[1500,3000,6000],miltary:[7500,9000,14000],future:[24000,40000,100000]};
const SLOTPRICE=[0,1000,3000,7500,Infinity];
const SUPERCOST=150000,SPCD=100;
const DIFHP=[1,1.25,1.5];
/* balans-instellingen voor 1v1 (0 = origineel gedrag) */
const BAL={wp:0,wpSch:3,wpMax:2,wpCost:400,wpSpd:.5,wpQ:2,mil:0,barb:0,barbT:15,barbN:2,barbAt:.15,terr:0,baseGold:0,baseXp:0,defRew:1,atkRew:1,spcd:1,siegeT:0,siegeR:120,war:0,wave:0,sdT:0,sdRate:0,var:0,crit:0,inc:0,bhp:1,train:1,spdmg:1,m0:175,ctr:null,combo:0,comboR:220,spdm:1,spst:[1,1,1,1,1],rewst:[1,1,1,1,1],bord:0,bs:1,fT:2,fR:250,tinc:0,spLand:0,spDeath:0,turLand:0,tup:0,locGold:1,bounty:0,rwPos:0,tct:[1,1,1],bdm:[1,1,1],spRes:1,spAct:0,farm:0,fCost:200,fInc:2,fMax:3,fStep:.5,fDis:0,bk:0,bkCost:300,bkMax:3,killRew:1,fFull:0,dual:0,fd0:175,g0:100,fBase:2,fUp:.5,fuCost:150,fuMax:3,fCapD:300,gUp:.25,guCost:200,guMax:3,trade:0,havCost:500,gran:0,grInc:1.5,grDecay:.01,akCost:150,akStep:.5,akMax:4,gmarg:1,supc:1,lastB:1,tech:0,schCost:300,schRate:.03,rCost:.25,rBonus:.1,rMax:3,rMaxTot:99,schMax:2,schStep:2.5,rCostUp:.04,rBt:null,schBuild:0,rgExtra:0,barb:0,schZone:.2};
const RBON=t=>BAL.rBt?BAL.rBt[t]:BAL.rBonus;
/* elk onderzoeksniveau maakt de eenheid rCostUp duurder, minstens 1 goud per niveau (anders verdwijnt het bij afronden) */
function uPrice(p,i){const b=UCOST[AGES[p.stage]][i];if(!BAL.tech||!p.ra)return b;return b+Math.max(1,Math.round(b*BAL.rCostUp))*(p.ra[i]+p.rd[i])}
function schPrice(p,lvl){return Math.round(BAL.schCost*Math.sqrt(ERASC[p.stage])*Math.pow(BAL.schStep,lvl))}
const XS=[4000,14000,45000,200000,400000];
function progX(s,x){const xx=s?MIRROR-x:x;return Math.max(0,Math.min(1,(xx-SPAWNX[0])/(SPAWNX[1]-SPAWNX[0])))}
function worth(s){let w=G.P[s].money;for(const u of G.U)if(u.s===s&&!u.dying)w+=u.S.rew||0;for(const t of G.P[s].base.tur)if(t){const[g,n]=t.k.split('_');w+=TPRICE[g][n-1]}return w}
function ownLand(s,x){const b=G.bx??MIRROR/2;return s===0?x<=b:x>=b}
const SPS=(j,u)=>!BAL.spLand||!ownLand(j.s,u.x);const SPM=u=>u.ty===2?BAL.spRes:1;
const TYI={melee:0,range:1,tank:2,super:2};
function comboOn(u){for(const v of G.U)if(v!==u&&v.s===u.s&&!v.dying&&v.ty!==u.ty&&Math.abs(v.x-u.x)<BAL.comboR)return true;return false}
function rv(){let m=BAL.var?1+(Math.random()*2-1)*BAL.var:1;if(BAL.crit&&Math.random()<BAL.crit)m*=2;return m}
const ERASC=[1,3.33,13.3,100,333];
const UKEYS=Object.keys(M.units),TKEYS=Object.keys(M.turrets);
for(const u of Object.values(M.units))for(const a of Object.values(u.anims))a.n=framePaths(a.f).length;
for(const t of Object.values(M.turrets))for(const a of Object.values(t.anims))a.n=framePaths(a.f).length;
for(const f of Object.values(M.fx))for(const a of Object.values(f.anims))a.n=framePaths(a.f).length;
const rnd=(a,b)=>a+Math.random()*(b-a),rndi=(a,b)=>a+Math.floor(Math.random()*(b-a+1));

let G=null;
function newPlayer(){return{money:BAL.dual?BAL.g0:BAL.m0,exp:0,stage:0,base:{hp:500*BAL.bhp,max:500*BAL.bhp,slots:[0,-1,-1,-1],tur:[null,null,null,null]},queue:[],loading:false,loadFinish:false,tw:0,twDur:0,spCd:0,heal:0,healOn:false,aura:0,farms:0,bkl:[0,0,0],fd:BAL.dual?BAL.fd0:0,fl:0,gl:0,hav:0,gr:0,ak:0,sch:0,rl:[0,0,0],ra:[0,0,0],rd:[0,0,0],rg:[0,0,0,0,0],sb:0,idle:0,idk:0,wp:0}}

/* regelsets: "orig" = origineel, "bal" = 1v1-balans, "gran" = 1v1-balans + graanschuur en tank/range-aanpassingen */
let RULES="orig";const ORIG={};
const BALDEF={"hp": {"cave_melee": 1, "cave_range": 1, "cave_tank": 1.2, "knight_melee": 1.15, "knight_range": 0.6, "knight_tank": 1, "medival_melee": 1.43, "medival_range": 0.83, "medival_tank": 1.02, "miltary_melee": 1.14, "miltary_range": 0.6, "miltary_tank": 1.68, "future_melee": 1.3, "future_range": 0.7, "future_tank": 1.5}, "dmg": {"cave_melee": 1, "cave_range": 1.02, "cave_tank": 1.4, "knight_melee": 1.15, "knight_range": 0.595, "knight_tank": 0.6, "medival_melee": 1, "medival_range": 0.85, "medival_tank": 1.02, "miltary_melee": 0.98, "miltary_range": 0.85, "miltary_tank": 1, "future_melee": 1.3, "future_range": 0.85, "future_tank": 0.6}, "tp": 1.5, "ctr": [[1, 1.5, 1], [1, 1, 1.5], [1.5, 1, 1]], "combo": 0, "spst": [0.5, 0.7, 1, 1, 1], "spdm": 1.15, "m0": 250, "rewst": [1.3, 1, 1, 1, 1], "baseXp": 0, "train": 0.7};
function setRules(r){if(!ORIG.u){ORIG.u={};for(const k in M.units)ORIG.u[k]={hp:M.units[k].hp,rew:M.units[k].rew,dmg:M.units[k].dmg};ORIG.t={};for(const k in M.turrets)ORIG.t[k]=M.turrets[k].dmg;ORIG.uc=JSON.stringify(UCOST);ORIG.tp=JSON.stringify(TPRICE)}
 for(const k in ORIG.u)Object.assign(M.units[k],ORIG.u[k]);for(const k in ORIG.t)M.turrets[k].dmg=ORIG.t[k];
 const uc=JSON.parse(ORIG.uc),tp=JSON.parse(ORIG.tp);for(const a in uc)UCOST[a]=uc[a];for(const a in tp)TPRICE[a]=tp[a];
 Object.assign(BAL,{schBuild:0,rgExtra:0,barb:0,rBt:null,tech:0,killRew:1,gran:0,tct:[1,1,1],bdm:[1,1,1],bord:0,tinc:0,locGold:1,bounty:0,spDeath:0,spLand:0,turLand:0,tup:0,atkRew:1,defRew:1,spcd:1,baseXp:0,train:1,ctr:null,combo:0,spst:[1,1,1,1,1],spdm:1,m0:175,rewst:[1,1,1,1,1]});
 if(r==="bal"||r==="gran"||r==="tech"){const D=BALDEF;for(const k in D.hp)M.units[k].hp=Math.round(M.units[k].hp*D.hp[k]);for(const k in D.dmg)M.units[k].dmg=Math.round(M.units[k].dmg*D.dmg[k]);
  for(const a in TPRICE)TPRICE[a]=TPRICE[a].map(v=>Math.round(v*D.tp));
  Object.assign(BAL,{atkRew:1.4,defRew:.85,spcd:1.25,baseXp:D.baseXp,train:D.train,ctr:D.ctr,combo:D.combo,spst:D.spst.slice(),spdm:D.spdm,m0:D.m0,rewst:D.rewst.slice()});
  if(r==="tech")Object.assign(BAL,{tech:1,schCost:300,schRate:.03,rCost:.25,rBonus:.1,rMax:3,rMaxTot:99,schMax:4,schStep:2.5,rCostUp:.1,rBt:[.06,.08,.09],m0:400,schBuild:35,rgExtra:1,barb:1,mil:1,barbT:7,wp:1});BAL.schCost=250;for(const k in M.units)if(k.endsWith("_range"))M.units[k].dmg=Math.max(1,Math.round(M.units[k].dmg*.9));
  if(r==="gran"){for(const k in M.units){if(k.endsWith("_tank"))M.units[k].hp=Math.round(M.units[k].hp*1.12);if(k.endsWith("_range"))M.units[k].dmg=Math.round(M.units[k].dmg*.9)}
  Object.assign(BAL,{killRew:.75,gran:1,grInc:1,grDecay:.02,akCost:250,akStep:.5,akMax:4,tct:[1,1,.8],bdm:[1,1,1.35]})}}
 RULES=r==="bal"||r==="gran"||r==="tech"?r:"orig"}
function newGame(mode,diff=0,rules,ctf){if(rules&&typeof M!=='undefined'&&M.units)setRules(rules||'orig');if(ctf!==undefined){BAL.bord=ctf?3:0;BAL.tinc=ctf?1:0}G={tick:0,t:0,mode,diff,ph:"play",win:-1,nid:1,U:[],J:[],P:[newPlayer(),newPlayer()],ai:null,ev:[],evId:0,shake:[0,0]};if(mode==="ai")G.ai=(RULES!=="orig"&&typeof newBotAI!=="undefined")?newBotAI():newAI();G.stat=[0,1].map(()=>({kgS:[0,0,0,0,0],gpS:[0,0,0,0,0],tS:[0,0,0,0,0],gp:0,gu:0,kg:0,eco:0,kt:[0,0,0],ut:[0,0,0],kv:{u:0,t:0,s:0},first:-1,tspend:0,gold0:0}));}

/* ---- events: geluid en beeld, lokaal afgespeeld en naar de gast gestuurd ---- */
function ev(e){e.id=++G.evId;G.ev.push(e);if(G.ev.length>60)G.ev.shift();applyEv(e)}

/* ---- eenheden ---- */
function unitCol(u){const c=u.S.col;return[u.x-c[0]/2,u.x+c[0]/2,GY+c[2]-c[1]/2,GY+c[2]+c[1]/2]}
function spawnUnit(s,key,x){const S=M.units[key];let hp=S.hp;if(G.mode==="ai"&&s===1)hp*=DIFHP[G.diff];const tyx=Math.min(2,TYI[key.split('_')[1]]??0);if(BAL.bk)hp=Math.round(hp*(1+BAL.bk*G.P[s].bkl[tyx]));if(BAL.tech)hp=Math.round(hp*(1+RBON(tyx)*G.P[s].rd[tyx]));
 const u={id:G.nid++,s,k:key,ty:TYI[key.split('_')[1]]??0,S,x,hp,max:hp,st:"walk",an:{n:"walk",f:0,t:0,on:true},dying:false,dieT:-1,pos:null};setPos(u,"walk");G.U.push(u);
 G.P[s].aura=1;ev({t:"aura",s});return u}
/* barbaren: grijze melee-eenheden van jouw generatie, verschijnen vlak voor je basis als je te lang niet aanvalt */
function spawnBarb(s){const p=G.P[s],key=AGES[p.stage]+"_melee";for(let k=0;k<BAL.barbN;k++){const xx=SPAWNX[0]+(BAL.barbAt+k*.03)*(SPAWNX[1]-SPAWNX[0]),u=spawnUnit(1-s,key,s?MIRROR-xx:xx);u.barb=1;u.hp=u.max=M.units[key].hp}if(G.stat)G.stat[s].barb=(G.stat[s].barb||0)+1;ev({t:"barb",s})}
/* militie: wie blut is en niets in het veld heeft, krijgt 2 gratis melee-eenheden in plaats van barbaren */
/* werkplaats (vanaf schoolniveau wpSch): sneller opleiden en een langere rij, zodat een goudoverschot laat in het spel nog iets oplevert */
function qMax(p){return 5+BAL.wpQ*(p.wp||0)}
function wpPrice(p){return Math.round(BAL.wpCost*ERASC[p.stage]*Math.pow(2,p.wp||0))}
function broke(p){return p.money<uPrice(p,0)}
function spawnMil(s){const key=AGES[G.P[s].stage]+"_melee";const x0=s===0?SPAWNX[0]:(G.mode==="ai"?1874:SPAWNX[1]);for(let k=0;k<BAL.barbN;k++)spawnUnit(s,key,x0+(s?1:-1)*k*30).mil=1;if(G.stat)G.stat[s].mil=(G.stat[s].mil||0)+1;ev({t:"mil",s})}
function setPos(u,state){const p=u.S.pos[state]||[0,0];u.pos=[u.s?-p[0]:p[0],p[1]]}
function play(u,name){if(u.an.n===name&&u.an.on)return;u.an={n:name,f:0,t:0,on:true}}
function setState(u,st){u.st=st;setPos(u,st);
 if(u.S.kind==="melee"){if(st==="attack")play(u,u.S.multi?"attack_1":"attack");else if(st==="die")play(u,"die");else play(u,st)}
 else{if(st==="melee_attack")play(u,u.S.multi?"melee_attack_1":"melee_attack");else play(u,st)}}
function advanceAnim(o,spec,onLoop,onFin){const a=o.an;if(!a.on||!spec)return;const A_=spec.anims[a.n];if(!A_)return;let dur=(A_.d?A_.d[a.f]:1)/A_.fps;a.t+=DT;
 while(a.on&&a.t>=dur){a.t-=dur;a.f++;if(a.f>=A_.n){if(A_.loop){a.f=0;onLoop&&onLoop()}else{a.f=A_.n-1;a.on=false;onFin&&onFin()}}dur=(A_.d?A_.d[a.f]:1)/A_.fps}}
function isIdleish(v){if(!v)return false;return v.S.kind==="melee"?(v.st==="idle"||v.st==="attack"):(v.st==="idle"||v.st==="idle_attack"||v.st==="melee_attack")}
function isWalkish(v){return v.S.kind==="melee"?v.st==="walk":(v.st==="walk"||v.st==="walk_attack")}
function ray(u,spec,ignoreFriends){const dir=u.s?-1:1,ox=u.x,oy=GY+spec[0],ex=ox+dir*spec[1],lo=Math.min(ox,ex),hi=Math.max(ox,ex);let best=null,bd=1e9;
 for(const v of G.U){if(v===u||v.dying)continue;if(ignoreFriends&&v.s===u.s)continue;const[L,R,T,B]=unitCol(v);if(oy<T||oy>B)continue;if(ox>=L&&ox<=R)continue;if(R<lo||L>hi)continue;const d=dir>0?L-ox:ox-R;if(d<bd){bd=d;best={u:v,enemy:v.s!==u.s}}}
 const e=1-u.s,bx=BASEX[e],L=bx-BASEHW,R=bx+BASEHW;if(oy>=BASEY-BASEH&&oy<=BASEY&&!(ox>=L&&ox<=R)&&!(R<lo||L>hi)){const d=dir>0?L-ox:ox-R;if(d<bd){bd=d;best={base:e,enemy:true}}}
 return best}
function move(u){const dir=u.s?-1:1,hw=u.S.col[0]/2,front=u.x+dir*hw;let dx=u.S.spd*BAL.spdm*DT;
 for(const v of G.U){if(v===u||v.dying)continue;if((v.x-u.x)*dir<=0)continue;const near=v.x-dir*v.S.col[0]/2,gap=(near-front)*dir;if(gap<-.01)continue;if(gap<dx)dx=Math.max(0,gap)}
 u.x+=dir*dx}
function siege(){return BAL.siegeT&&G.t>BAL.siegeT?1+(G.t-BAL.siegeT)/BAL.siegeR:1}
function damage(h,d,u){if(!h)return;d*=rv();if(h.base!==undefined){const b=G.P[h.base].base;d*=siege();if(u)d*=BAL.bdm[Math.min(2,u.ty)];b.hp-=d;if(BAL.gran){const pp=G.P[h.base];b.akd=(b.akd||0)+d;const thr=b.max*.15;while(pp.ak>0&&b.akd>=thr){b.akd-=thr;pp.ak--;ev({t:"farmlost",s:h.base})}}if(u&&(BAL.baseGold||BAL.baseXp)){const k=1-h.base;G.P[k].money+=d*BAL.baseGold;G.P[k].exp+=d*BAL.baseXp}if(b.hp<=0&&G.ph==="play"){G.ph="end";G.win=1-h.base;ev({t:"end",w:G.win})}}else if(h.u&&h.enemy){if(u){if(BAL.ctr)d*=BAL.ctr[u.ty][h.u.ty];if(BAL.bk)d*=1+BAL.bk*G.P[u.s].bkl[Math.min(2,u.ty)];if(BAL.tech)d*=1+RBON(Math.min(2,u.ty))*G.P[u.s].ra[Math.min(2,u.ty)];if(BAL.combo&&comboOn(u))d*=1+BAL.combo;h.u.lh="u";h.u.lt=Math.min(2,u.ty)}h.u.hp-=d}}
function usfx(u,name){const p=u.S.sfx[name];if(p)ev({t:"snd",p,x:u.x,ch:u.id*8+(name.length%8)})}
function frameChecks(u,fn,targetFor){const list=u.S.frames[fn];if(!list)return;for(const e of list){if(e.a&&e.a!==u.an.n)continue;if(u.an.f!==e.f)continue;
 if(e.k==="dmg")damage(targetFor(e.r),u.S.dmg,u);else if(e.k==="sfx"&&e.s){if(u._snd!==G.tick-1||u._sndf!==e.f)usfx(u,e.s);u._snd=G.tick;u._sndf=e.f}}}
function unitTick(u){
 if(u.dying){if(u.dieT>=0){u.dieT-=DT;if(u.dieT<=0)u.gone=true}else advanceAnim(u,u.S,null,()=>{u.dieT=1});return}
 const S=u.S;
 if(S.kind==="melee"){
  if(u.st==="walk"){const h=ray(u,S.ray,false);if(h){if(h.enemy)setState(u,"attack");else if(isIdleish(h.u))setState(u,"idle")}else move(u)}
  else if(u.st==="attack"){const h=ray(u,S.ray,false);if(!h){setState(u,"walk")}else frameChecks(u,"attack_state",()=>h)}
  else if(u.st==="idle"){if(!ray(u,S.ray,false))setState(u,"walk")}
 }else{
  const rm=()=>ray(u,S.rm,false),rr=()=>ray(u,S.rr,true);
  if(u.st==="idle"){const m=rm();if(!m)setState(u,"walk");else if(!m.enemy&&rr())setState(u,"idle_attack")}
  else if(u.st==="idle_attack"){const st0=u.st;if(!rr())setState(u,"walk");if(!rm())setState(u,"walk_attack");if(u.st===st0){const r=rr(),m=rm();frameChecks(u,"idle_attack_state",w=>w==="r"?r:m)}}
  else if(u.st==="melee_attack"){const m=rm(),r=rr();if(!m&&r)setState(u,"walk_attack");else if(!m&&!r)setState(u,"walk");else frameChecks(u,"melee_attack_state",w=>w==="r"?r:m)}
  else if(u.st==="walk"){move(u);const r=rr(),m=rm();if(r){if(m&&!m.enemy&&isWalkish(m.u))setState(u,"walk_attack");else if(!m)setState(u,"walk_attack")}
   if(m){if(m.enemy)setState(u,"melee_attack");else if(isIdleish(m.u))setState(u,"idle")}}
  else if(u.st==="walk_attack"){move(u);const st0=u.st;if(!rr())setState(u,"walk");const m=rm();if(m){if(m.enemy)setState(u,"melee_attack");else if(isIdleish(m.u))setState(u,"idle_attack")}
   if(u.st===st0){const r=rr(),m2=rm();frameChecks(u,"walk_attack_state",w=>w==="r"?r:m2)}}
 }
 if(u.hp<=0&&!u.dying){u.dying=true;setState(u,"die");if(u.barb){ev({t:"snd",p:S.dieSfx||("audio/sfx/die_0"+rndi(1,5)+".mp3"),x:u.x});return}const k=1-u.s,rew=S.rew*BAL.rewst[["cave","knight","medival","miltary","future"].indexOf(u.k.split('_')[0])];if(G.stat){const z=G.stat[k];z.kv[u.lh||"u"]+=S.rew;if(z.first<0)z.first=G.t}
  const ds=S.dieSfx||("audio/sfx/die_0"+rndi(1,5)+".mp3");ev({t:"snd",p:ds,x:u.x});
  const own=BAL.bord===3?(k?MIRROR-u.x:u.x)<MIRROR/2:ownLand(k,u.x);let rm=own?BAL.defRew:BAL.atkRew;if(BAL.rwPos){const f=progX(k,u.x),g=BAL.rwPos===2?Math.sqrt(f):f;rm=BAL.defRew+(BAL.atkRew-BAL.defRew)*g}if(G.stat&&u.lt!==undefined){G.stat[k].kt[u.lt]+=S.rew}if(BAL.bord===1)G.bx+=(u.x-G.bx)*BAL.bs;if(BAL.spDeath){const vp=G.P[u.s];vp.spCd=Math.max(0,vp.spCd-BAL.spDeath*S.rew/ERASC[["cave","knight","medival","miltary","future"].indexOf(u.k.split('_')[0])]/100)}const bm=BAL.bounty?Math.max(.5,Math.min(2,Math.pow((worth(u.s)+100)/(worth(k)+100),BAL.bounty))):1,gm=(BAL.locGold?rm:1)*bm;{const kg=Math.round(rew*gm*BAL.killRew*(BAL.dual?1+BAL.gUp*G.P[k].gl:1));G.P[k].money+=kg;if(G.stat){G.stat[k].kg+=kg;G.stat[k].kgS[G.P[k].stage]+=kg/ERASC[G.P[k].stage]}}if(G.stat)G.stat[k].gold0+=G.P[k].stage===0?Math.round(rew*gm):0;G.P[k].exp+=2*rew*rm;if(G.stat)G.stat[k].xk=(G.stat[k].xk||0)+2*rew*rm/XS[G.P[k].stage];G.P[u.s].exp+=Math.floor(rew/2);if(rew>0)ev({t:"money",s:k,x:u.x+(u.s?23:-23)+0,y:GY-97,v:Math.round(rew*gm)})}
 advanceAnim(u,S,()=>{if(u.st==="attack"&&(u.an.n==="attack_1"||u.an.n==="attack_2"))u.an={n:"attack_"+rndi(1,2),f:0,t:0,on:true};
   if(u.st==="melee_attack"&&(u.an.n==="melee_attack_1"||u.an.n==="melee_attack_2"))u.an={n:"melee_attack_"+rndi(1,2),f:0,t:0,on:true}},
  ()=>{if(u.dying)u.dieT=1})}

/* ---- wachtrij en kopen ---- */
function spawnBlocked(s){const a=G.mode==="ai"&&s===1?1874:SPAWNAREA[s];return G.U.some(u=>u.s===s&&!u.dying&&(()=>{const[L,R]=unitCol(u);return R>a-25&&L<a+25})())}
function queueTick(s){const p=G.P[s];
 if(p.queue.length&&!p.loading){p.loading=true;p.loadFinish=false;p.tw=0;p.twDur=p.queue[0][1]/(1+BAL.wpSpd*(p.wp||0))}
 if(p.loading&&!p.loadFinish){p.tw+=DT;if(p.tw>=p.twDur){p.tw=p.twDur;trySpawnQ(s)}}
 else if(p.queue.length&&p.loading&&p.loadFinish&&!spawnBlocked(s))trySpawnQ(s)}
function trySpawnQ(s){const p=G.P[s];if(!spawnBlocked(s)){const[type,,stage]=p.queue[0];spawnUnit(s,stage+"_"+type,s===0?SPAWNX[0]:(G.mode==="ai"?1874:SPAWNX[1]));p.tw=0;p.loading=false;p.queue.shift();p.loadFinish=false}else p.loadFinish=true}
const CMD={
 school(s){const p=G.P[s];if(!BAL.tech||p.sch>=BAL.schMax)return"Max";if(p.sb>0)return"School wordt al gebouwd";const c=schPrice(p,p.sch);if(p.money<c)return"Not enough money!";p.money-=c;if(BAL.schBuild>0)p.sb=BAL.schBuild;else p.sch++;if(G.stat)G.stat[s].eco+=c;ev({t:"build",s,k:"school"});return true},
 workshop(s){const p=G.P[s];if(!BAL.wp||!BAL.tech)return"Max";if((p.wp||0)>=BAL.wpMax)return"Werkplaats is maximaal";if(p.sch<BAL.wpSch)return"Eerst school niveau "+BAL.wpSch;const c=wpPrice(p);if(p.money<c)return"Not enough money!";p.money-=c;p.wp=(p.wp||0)+1;if(G.stat)G.stat[s].wpS=(G.stat[s].wpS||0)+c;ev({t:"build",s,k:"school"});return true},
 sellSchool(s){const p=G.P[s];if(!BAL.tech||!p.sch)return"Max";const c=Math.round(schPrice(p,p.sch-1)*.5);p.money+=c;p.sch--;ev({t:"build",s,k:"sellschool"});return true},
 research(s,ty,kd=0){const p=G.P[s];if(!BAL.tech||!p.sch)return"Max";const L=kd?p.rd:p.ra;if(L[ty]>=BAL.rMax)return"Max";if(p.rg[p.stage]>=p.sch+BAL.rgExtra)return"Volgende generatie weer";const c=Math.round(BAL.rCost*XS[p.stage]*(L[ty]+1));if(p.exp<c)return"Not enough XP!";p.exp-=c;L[ty]++;p.rl[ty]=p.ra[ty]+p.rd[ty];p.rg[p.stage]++;ev({t:"build",s,k:"research",ty});return true},
 akker(s){const p=G.P[s];if(!BAL.gran||p.ak>=BAL.akMax)return"Max";const c=Math.round(BAL.akCost*ERASC[p.stage]*(1+BAL.akStep*p.ak));if(p.money<c)return"Not enough money!";p.money-=c;p.ak++;if(G.stat)G.stat[s].eco+=c;ev({t:"build",s,k:"akker"});return true},
 haven(s){const p=G.P[s];if(!BAL.dual||!BAL.trade||p.hav)return"Max";const c=Math.round(BAL.havCost*ERASC[p.stage]);if(p.money<c)return"Not enough money!";p.money-=c;p.hav=1;if(G.stat)G.stat[s].eco+=c;ev({t:"build",s,k:"haven"});return true},
 farmUp(s){const p=G.P[s];if(!BAL.dual||p.fl>=BAL.fuMax)return"Max";const c=Math.round(BAL.fuCost*ERASC[p.stage]*(p.fl+1));if(p.money<c)return"Not enough money!";p.money-=c;p.fl++;if(G.stat)G.stat[s].eco+=c;ev({t:"build",s,k:"farmUp"});return true},
 goldUp(s){const p=G.P[s];if(!BAL.dual||p.gl>=BAL.guMax)return"Max";const c=Math.round(BAL.guCost*ERASC[p.stage]*(p.gl+1));if(p.money<c)return"Not enough money!";p.money-=c;p.gl++;if(G.stat)G.stat[s].eco+=c;ev({t:"build",s,k:"goldUp"});return true},
 farm(s){const p=G.P[s];if(!BAL.farm||p.farms>=BAL.fMax)return"Max";const c=Math.round(BAL.fCost*ERASC[p.stage]*(1+BAL.fStep*p.farms));if(p.money<c)return"Not enough money!";p.money-=c;p.farms++;if(G.stat)G.stat[s].eco+=c;ev({t:"build",s,k:"farm"});return true},
 upg(s,ty){const p=G.P[s];if(!BAL.bk||p.bkl[ty]>=BAL.bkMax)return"Max";const c=Math.round(BAL.bkCost*ERASC[p.stage]*(p.bkl[ty]+1));if(p.money<c)return"Not enough money!";p.money-=c;p.bkl[ty]++;if(G.stat)G.stat[s].eco+=c;ev({t:"build",s,k:"upg",ty});return true},
 unit(s,i){const p=G.P[s],ag=AGES[p.stage];if(i===3){if(p.stage!==4)return"";if((BAL.dual?p.fd:p.money)>=SUPERCOST*BAL.supc&&p.queue.length<qMax(p)){if(BAL.dual)p.fd-=SUPERCOST*BAL.supc;else p.money-=SUPERCOST*BAL.supc;p.queue.push(["super_soldier",10,ag]);return true}return"Not enough money!"}
  const c=uPrice(p,i);if(BAL.dual){const tg=p.hav&&BAL.trade?Math.max(0,c-p.fd)*BAL.trade:0;if(p.fd>=c||(tg>0&&p.money>=tg)){if(p.queue.length<qMax(p)){if(p.fd>=c)p.fd-=c;else{p.money-=tg;p.fd=0}if(G.stat)G.stat[s].ut[i]+=c;p.queue.push([UTYPES[i],TRAIN[UTYPES[i]]*BAL.train,ag]);return true}return false}return"Not enough food!"}
  const gu=BAL.gran?Math.min(p.gr,c):0,gc=(c-gu)*(BAL.gran?BAL.gmarg:1);if(p.money>=gc){if(p.queue.length<qMax(p)){p.gr-=gu;p.money-=gc;if(G.stat)G.stat[s].gu+=gu;if(G.stat)G.stat[s].ut[i]+=c;p.queue.push([UTYPES[i],TRAIN[UTYPES[i]]*BAL.train,ag]);return true}return false}return"Not enough money!"},
 turret(s,tier,slot){const p=G.P[s],ag=AGES[p.stage],c=TPRICE[ag][tier-1];if(p.base.slots[slot]!==0)return false;if(p.money<c)return"Not enough money!";p.money-=c;if(G.stat)G.stat[s].tspend+=c;placeTurret(s,slot,ag+"_"+tier);return true},
 sell(s,slot){const b=G.P[s].base,t=b.tur[slot];if(!t||b.slots[slot]!==1)return false;const[ag,n]=t.k.split("_");G.P[s].money+=Math.floor(TPRICE[ag][n-1]/2);b.tur[slot]=null;b.slots[slot]=0;return true},
 slot(s){const p=G.P[s],b=p.base,n=b.slots.filter(v=>v>=0).length,c=SLOTPRICE[n];if(c===Infinity)return"Already at Max turret spots";if(p.money<c)return"Not enough money to add a new turret spot";p.money-=c;if(G.stat)G.stat[s].tspend+=c;const i=b.slots.indexOf(-1);b.slots[i]=0;return true},
 evolve(s){const p=G.P[s];if(p.stage<4&&p.exp>=XPN[p.stage]){p.stage++;const b=p.base;b.hp+=[0,600,900,1200,1500][p.stage]*BAL.bhp*(p.stage===4?BAL.lastB:1);b.max=BASEMAX[p.stage]*BAL.bhp;ev({t:"evo",s,st:p.stage});return true}return"Not enough XP!"},
 special(s){const p=G.P[s];if(p.spCd>0)return false;p.spCd=SPCD*BAL.spcd;special(s,p.stage);return true}};
function slotWorld(s,i){const sx=s?-1:1;return[BASEX[s]+sx*SLOTPOS[i][0],BASEY+SLOTPOS[i][1]]}
function placeTurret(s,slot,k){const[x,y]=slotWorld(s,slot);G.P[s].base.tur[slot]={k,T:M.turrets[k],s,slot,x,y,an:{n:"idle",f:0,t:0,on:true},q:[],inside:new Set(),rot:0,snd:-9};G.P[s].base.slots[slot]=1}

/* ---- torens ---- */
function inRange(t,u){if(BAL.turLand&&!ownLand(t.s,u.x))return false;const[L,R,T_,B]=unitCol(u),rg=t.T.range,sx=t.s?-1:1;
 if(rg.r){const cx=Math.max(L,Math.min(t.x,R)),cy=Math.max(T_,Math.min(t.y,B));return(cx-t.x)**2+(cy-t.y)**2<=rg.r*rg.r}
 const[px,py,w,h]=rg.rect,cx=t.x+sx*px,cy=t.y+py;return R>cx-w/2&&L<cx+w/2&&B>cy-h/2&&T_<cy+h/2}
function turretTick(t){const T=t.T,sx=t.s?-1:1;
 for(const u of G.U){if(u.s===t.s||u.barb)continue;const inn=!u.dying&&inRange(t,u);if(inn&&!t.inside.has(u.id)){t.inside.add(u.id);t.q.push(u)}else if(!inn)t.inside.delete(u.id)}
 if(t.q.length){const cur=t.q[0];if(!cur||cur.dying||cur.gone||!G.U.includes(cur)){t.q.shift();advanceAnim(t,T);return}
  const ox=t.x+sx*T.off[0],oy=t.y+T.off[1],tx=cur.x-ox,ty=GY+cur.S.col[2]-oy;
  if(t.an.n==="idle")t.an={n:"attack",f:0,t:0,on:true};
  if(!T.noRot)t.rot=Math.atan2(ty,tx*sx);
  const f=t.an.f;
  if(f===T.sf||f===T.sf2){const l=Math.hypot(tx,ty)||1;spawnProj(t.s,ox,oy,tx/l,ty/l,T,t.rot)}
  else if((f===T.af||f===T.af2)&&(t.snd<G.tick-1||T.rep)){if(t.snd!==G.tick-1)ev({t:"snd",p:T.sfx,x:t.x});t.snd=G.tick}
 }else if(t.an.n!=="idle")t.an={n:"idle",f:0,t:0,on:true};
 advanceAnim(t,T)}
function spawnProj(s,x,y,dx,dy,T,rot){G.J.push({k:"p",s,x,y,vx:dx*T.spd,vy:dy*T.spd,dmg:T.dmg,tex:"i:p:"+T.tex,rot,rs:T.pRot?rnd(-100,100):0,sx:s?-1:1,off:T.offspring,offTex:"i:p:"+(T.offTex||T.tex),expl:T.expl,ttl:3,w:16,h:16,sc:.5})}

/* ---- speciale aanvallen ---- */
function special(s,stage){const mx=x=>s?MIRROR-x:x,mdx=d=>s?-d:d;const fb=BAL.spLand?(s?MIRROR-G.bx:G.bx):300,X=()=>rnd(Math.max(300,fb),Math.max(fb+250,1500));G.shake[s]=10;
 if(stage===0){for(let i=0;i<25;i++){const d=[rnd(-.5,.5),rnd(2,4)],l=Math.hypot(...d),dx=mdx(d[0]/l),dy=d[1]/l;G.J.push({k:"c",s,x:mx(X()),y:rnd(-1000,-200),vx:dx*rndi(250,350),vy:dy*rndi(250,350),dmg:80,ttl:8,w:32,h:32,rot:Math.atan2(dy,dx),an:{n:"default",f:0,t:0,on:true},dead:false})}}
 if(stage===1){for(let i=0;i<35;i++){const d=[rnd(-.5,.5),rnd(2,4)],l=Math.hypot(...d),dx=mdx(d[0]/l),dy=d[1]/l;G.J.push({k:"a",s,x:mx(X()),y:rnd(-2000,-200),vx:dx*400,vy:dy*400,dmg:150,ttl:12,w:8,h:20,cy:-10,rot:Math.atan2(dy,dx),an:{n:"default",f:0,t:0,on:true}})}}
 if(stage===2){G.P[s].healOn=true;G.P[s].heal=5}
 if(stage===3){G.J.push({k:"plane",s,x:mx(-100),y:150,v:mdx(200),bt:-1,an:{n:"default",f:0,t:0,on:true}});ev({t:"snd",p:"audio/sfx/miltary_special_attack.mp3",x:null})}
 if(stage===4){G.J.push({k:"lasers",s,i:0,t:.1})}
 if(stage!==2)ev({t:"shake",s})}
function projTick(j){
 if(j.k==="plane"){j.x+=j.v*DT;advanceAnim(j,M.fx.plane);const px=j.s?MIRROR-j.x:j.x;
  if(px>2400){j.gone=true;return}if(px>1500){j.bt=-2}else if(px>200&&j.bt===-1)j.bt=.5;
  if(j.bt>0){j.bt-=DT;if(j.bt<=0){j.bt=.5;G.J.push({k:"b",s:j.s,x:j.x,y:j.y+16,dy:1,sp:10,dmg:500,ttl:5,w:60,h:20,rot:0,rs:rnd(-100,100)})}}return}
 if(j.k==="lasers"){j.t-=DT;if(j.t<=0){j.t=.1;if(j.i===20){j.gone=true;return}j.i++;const x=j.s?MIRROR-(250+64*j.i):250+64*j.i;
  for(const u of G.U){if(u.s===j.s||u.dying)continue;const[L,R,T_,B]=unitCol(u);if(R>x-24&&L<x+24&&B>GY-88&&T_<GY&&SPS(j,u)){u.hp-=600*BAL.spst[4]*SPM(u);u.lh="s"}}
  ev({t:"laser",x,s:j.s})}return}
 j.ttl-=DT;if(j.ttl<=0){j.gone=true;return}
 if(j.k==="c"&&j.dead){return}
 if(j.k==="o"){j.x+=j.dx*j.sp*DT;j.y+=j.dy*j.sp*DT;j.dy+=20*DT}
 else if(j.k==="b"){j.y+=j.dy*j.sp*DT;j.dy+=20*DT;j.rot+=j.rs*DT*Math.PI/180}
 else{j.x+=j.vx*DT;j.y+=j.vy*DT;if(j.rs)j.rot+=j.rs*DT*Math.PI/180;if(j.an)advanceAnim(j,j.k==="c"?M.fx.caveSp:M.fx.arrowSp)}
 if(j.k==="o"&&j.dy<=0)return;
 const cy=j.y+(j.cy||0),L=j.x-j.w/2,R=j.x+j.w/2,T_=cy-j.h/2,B=cy+j.h/2;
 for(const u of G.U){if(u.s===j.s||u.dying)continue;const c=unitCol(u);if(R>c[0]&&L<c[1]&&B>c[2]&&T_<c[3]){hitProj(j,u);return}}
 if(B>=FLOORY)hitProj(j,null)}
function hitProj(j,u){
 if(j.k==="c"){if(u&&SPS(j,u)){u.hp-=j.dmg*BAL.spdmg*BAL.spst[0]*SPM(u);u.lh="s"}j.dead=true;j.ttl=3;return}
 if(j.k==="b"){if(u&&SPS(j,u)){u.hp-=j.dmg*BAL.spdmg*BAL.spst[3]*SPM(u);u.lh="s"}ev({t:"ex",x:j.x,y:j.y-64,sc:.5});j.gone=true;return}
 if(j.k==="o"){if(u){u.hp-=j.dmg*rv()*BAL.tct[Math.min(2,u.ty)];u.lh="t"}if(j.expl){if(u)ev({t:"ex",x:j.x,y:j.y-32,sc:.125,q:1});else{ev({t:"ex",x:j.x,y:j.y-48+rndi(0,32),sc:.125,q:1});ev({t:"fire",x:j.x,y:j.y-32+rndi(0,32),sc:.06})}}j.gone=true;return}
 if(j.off)for(let i=0;i<3;i++)G.J.push({k:"o",s:j.s,x:j.x,y:j.y,dx:rnd(-10,10),dy:rnd(-30,-20),sp:10,dmg:10,ttl:5,w:8,h:8,tex:j.offTex,expl:j.expl,sc:.25,rot:0});
 if(u&&(j.k!=="a"||SPS(j,u))){u.hp-=j.dmg*rv()*(j.k==="a"?BAL.spdmg*BAL.spst[1]*SPM(u):BAL.tct[Math.min(2,u.ty)]);u.lh=j.k==="a"?"s":"t";if(j.expl)ev({t:"ex",x:j.x,y:j.y-32,sc:.25})}
 else if(j.expl){ev({t:"ex",x:j.x,y:j.y-48+rndi(0,32),sc:.25});ev({t:"fire",x:j.x,y:j.y-32+rndi(0,32),sc:.125})}
 j.gone=true}

/* ---- hoofdstap ---- */
function borderTick(){if(G.bx===undefined){G.bx=MIRROR/2;G.ft=[0,0];G.fr={x:MIRROR/2,side:0,cross:0,mid:0,n:0}}
 const A=[0,1].map(s=>G.U.filter(u=>u.s===s&&!u.dying));
 if(BAL.bord===2)for(let s=0;s<2;s++){let f=null;for(const u of A[s]){if(s===0?u.x>G.bx:u.x<G.bx){if(!f||(s===0?u.x>f.x:u.x<f.x))f=u}}
  if(f&&!A[1-s].some(v=>Math.abs(v.x-f.x)<BAL.fR)){G.ft[s]+=DT;if(G.ft[s]>=BAL.fT){G.bx=f.x;G.ft[s]=0;ev({t:"flag",s,x:f.x})}}else G.ft[s]=0}
 const F=G.fr;if(A[0].length&&A[1].length){const a=Math.max(...A[0].map(u=>u.x)),b=Math.min(...A[1].map(u=>u.x));F.x=(a+b)/2}
 const m=MIRROR/2,sd=F.x>m+120?1:F.x<m-120?-1:0;if(sd&&sd!==F.side){if(F.side)F.cross++;F.side=sd}F.n++;if(Math.abs(F.x-m)<150)F.mid++;
 if(BAL.bord===3){if(G.car){const u=A[0].concat(A[1]).find(v=>v.id===G.car);if(u)G.bx=u.x;else{G.car=0;ev({t:"flagdrop",x:G.bx})}}
  else{for(const u of A[0].concat(A[1]))if(Math.abs(u.x-G.bx)<18){G.car=u.id;G.cs=u.s;ev({t:"flag",s:u.s,x:u.x});break}}}
 if(BAL.bord===0)G.bx=MIRROR/2}
function step(){if(G.ph!=="play"||G.paused)return;G.tick++;G.t+=DT;
 if(BAL.wave&&G.t>=(G.nextWave??BAL.wave)){G.nextWave=(G.nextWave??BAL.wave)+BAL.wave;for(let s=0;s<2;s++){const p=G.P[s],ag=AGES[p.stage];for(const ty of["melee","range"])if(p.queue.length<qMax(p))p.queue.push([ty,TRAIN[ty],ag]);ev({t:"wave",s})}}
 borderTick();
 for(let s=0;s<2;s++){const p=G.P[s];queueTick(s);if(p.spCd>0){let rt=1;if(BAL.spAct){let f=0;for(const u of G.U)if(u.s===s&&!u.dying){const pr=progX(s,u.x);if(pr>f)f=pr}rt=1-BAL.spAct+BAL.spAct*Math.min(1,2*f)}p.spCd=Math.max(0,p.spCd-DT*rt)}
  if(G.stat)G.stat[s].tS[p.stage]+=DT;
  if(p.sb>0){if(!G.U.some(u=>u.s!==s&&!u.dying&&progX(s,u.x)<BAL.schZone)){p.sb-=DT;if(p.sb<=0){p.sb=0;p.sch++;ev({t:"build",s,k:"schooldone"})}}}
  if(BAL.barb){/* klok loopt alleen bij een leeg veld en zolang er geen barbaren meer bij je basis staan */if(G.U.some(u=>!u.dying&&(u.s===s&&!u.barb||u.barb&&u.s!==s)))p.idle=0;else {/* soort vastleggen bij de start van de klok: blut = militie, anders barbaren */if(p.idle===0)p.idk=BAL.mil&&broke(p)?2:1;p.idle+=DT}if(p.idle>=BAL.barbT){p.idle=0;if(p.idk===2)spawnMil(s);else spawnBarb(s)}}
  if(p.sch){const x=BAL.schRate*p.sch*XS[p.stage]/60*DT;p.exp+=x;if(G.stat)G.stat[s].xs=(G.stat[s].xs||0)+x/XS[p.stage]}
  if(BAL.gran){const add=p.ak*BAL.grInc*ERASC[p.stage]*DT;p.gr+=add-p.gr*BAL.grDecay*DT;if(G.stat){G.stat[s].gp+=add;G.stat[s].gpS[p.stage]+=add/ERASC[p.stage]}}
  if(BAL.dual){const cap=BAL.fCapD*ERASC[p.stage];if(p.fd<cap)p.fd=Math.min(cap,p.fd+BAL.fBase*(1+BAL.fUp*p.fl)*ERASC[p.stage]*DT)}
  if(p.farms&&!(BAL.fFull&&p.money>=BAL.fFull*ERASC[p.stage])){let f=1;if(BAL.fDis&&G.U.some(u=>u.s!==s&&!u.dying&&!(s===0?u.x>MIRROR/2:u.x<MIRROR/2)))f=1-BAL.fDis;p.money+=p.farms*BAL.fInc*ERASC[p.stage]*f*DT}
  if(BAL.tinc){const f=s===0?(G.bx-SPAWNX[0])/(SPAWNX[1]-SPAWNX[0]):(SPAWNX[1]-G.bx)/(SPAWNX[1]-SPAWNX[0]);p.money+=BAL.tinc*ERASC[p.stage]*Math.max(0,Math.min(1,f))*DT}
  if(BAL.tup){const n=p.base.tur.filter(Boolean).length;if(n>1)p.money=Math.max(0,p.money-BAL.tup*ERASC[p.stage]*(n-1)*(n)/2*DT)}
  if(BAL.inc)p.money+=BAL.inc*ERASC[p.stage]*DT;
  if(BAL.war)p.money+=BAL.war*ERASC[p.stage]*(G.t/60)*DT;
  if(BAL.terr){let f=0;for(const u of G.U)if(u.s===s&&!u.dying){const pr=(s?MIRROR-u.x:u.x)-SPAWNX[0];if(pr>f)f=pr}p.money+=BAL.terr*ERASC[p.stage]*Math.min(1,f/1600)*DT}
  if(p.healOn){p.heal-=DT;for(const u of G.U)if(u.s===s&&!u.dying){u.max+=1;u.hp+=1}if(p.heal<=0)p.healOn=false}}
 if(BAL.sdT&&G.t>BAL.sdT){for(let s=0;s<2;s++){const b=G.P[s].base;b.hp-=b.max*BAL.sdRate*DT}
  const r=G.P.map(p=>p.base.hp/p.base.max);if((r[0]<=0||r[1]<=0)&&G.ph==="play"){G.ph="end";G.win=r[0]<r[1]?1:0;ev({t:"end",w:G.win});return}}
 for(let s=0;s<2;s++)for(const t of G.P[s].base.tur)if(t)turretTick(t);
 for(const u of G.U.filter(u=>u.s===0))unitTick(u);
 for(const u of G.U.filter(u=>u.s===1))unitTick(u);
 if(G.ai){if(G.ai.bot)botAITick();else aiTick()}
 for(const j of G.J.slice())projTick(j);
 G.J=G.J.filter(j=>!j.gone);G.U=G.U.filter(u=>!u.gone)}

/* ================= COMPUTER (ai_spawner + base-AI) ================= */
function newAI(){return{unitT:3,ageT:180,turT:30,phase:0,phaseT:60,age:0,blocked:false}}
function aiTick(){const a=G.ai,s=1,ag=AGES[a.age];
 const bl=G.U.some(u=>!u.dying&&(()=>{const[L,R]=unitCol(u);return R>1874-25&&L<1874+25})());
 if(bl){a.blocked=true}else{if(a.blocked){a.blocked=false;a.unitT=a.unitWait||3}a.unitT-=DT;
  if(a.unitT<=0){let w=3;const sp=t=>spawnUnit(1,ag+"_"+t,1874);
   if(a.phase===0){sp("melee");w=rnd(2,8)}else if(a.phase===1){if(rndi(1,2)===1){sp("melee");w=rnd(2,6)}else{sp("range");w=rnd(3,6)}}
   else{const r=rndi(1,4);if(r===1){sp("melee");w=rnd(2,4)}else if(r===2){sp("range");w=rnd(2,4)}else{sp("tank");w=rnd(4,6)}}
   a.unitT=w;a.unitWait=w}}
 if(a.phase<2){a.phaseT-=DT;if(a.phaseT<=0){a.phase++;a.phaseT=60}}
 if(a.age<4){a.ageT-=DT;if(a.ageT<=0){a.age++;a.ageT=[0,200,220,240,0][a.age];const p=G.P[1];p.stage=a.age;p.base.hp+=[0,600,900,1200,1500][a.age];p.base.max=BASEMAX[a.age];a.phase=0;a.phaseT=60;ev({t:"evo",s:1,st:a.age})}}
 a.turT-=DT;if(a.turT<=0){a.turT=a.turWait||30;const b=G.P[1].base,c=rndi(1,4),agn=AGES[a.age];
  if(c===1){const i=b.slots.indexOf(0);if(i>=0){placeTurret(1,i,agn+"_1");a.turWait=(a.turWait||30)+15}}
  else if(c===2){const i=rndi(0,3);const t=b.tur[i];if(b.slots[i]===1&&t){const[tag,tier]=t.k.split("_");if(tag!==agn){placeTurret(1,i,agn+"_1")}else if(+tier<3)placeTurret(1,i,agn+"_"+(+tier+1))}}
  else if(c===3){const i=b.slots.indexOf(-1);if(i>=0){b.slots[i]=0;a.turWait=(a.turWait||30)+15}}
  else{for(let i=0;i<4;i++){const t=b.tur[i];if(t&&t.k.split("_")[0]!==agn){b.tur[i]=null;b.slots[i]=0;break}}}}}
