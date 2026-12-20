/* ================= IN-GAME MENU (zoals in_game_menu.tscn) ================= */
const RB=[733,813,893,973,1053],UB=[733,813,893,973],BACK=1075;
const UI={mode:"root",rootLabel:"",unitLabel:"",ghost:null,ghostTier:0,mouse:[-1,-1],inside:false,hover:null,hoverUnit:-1,hoverSlot:-1,
 reset(){this.mode="root";this.rootLabel="";this.unitLabel="";this.ghost=null},
 onEvolve(){}};
function img(key,x,y,w,h){const a=A.get(key);if(!a)return false;const f=a.fr[0];if(!f)return false;c.drawImage(a.img,f[0],f[1],f[2],f[3],x,y,w,h);return true}
function imgC(key,cx,cy,s){const a=A.get(key);if(!a)return false;const f=a.fr[0];const k=1/a.sc,w=f[6]*k*s,h=f[7]*k*s;c.drawImage(a.img,f[0],f[1],f[2],f[3],cx-w/2,cy-h/2,w,h);return true}
function fitRect(key,x,y,w,h){const sz=imgSize(key);if(!sz)return;const ar=sz[0]/sz[1];let dw=w,dh=w/ar;if(dh>h){dh=h;dw=h*ar}img(key,x+(w-dw)/2,y+(h-dh)/2,dw,dh)}
function inR(p,x,y,w,h){return p[0]>=x&&p[0]<x+w&&p[1]>=y&&p[1]<y+h}
function btnAt(p,V){const P=V.P[me];
 if(UI.mode==="root"){for(let i=0;i<5;i++)if(inR(p,RB[i],40,68,68))return"r"+i;if(RULES==="gran"&&inR(p,653,40,68,68))return"ak";}
 if(RULES==="tech"&&inR(p,1027,222,113,46))return"sc";
 if(UI.mode==="research"){for(let i=0;i<3;i++){if(inR(p,UB[i],40,68,34))return"xa"+i;if(inR(p,UB[i],74,68,34))return"xd"+i}if(inR(p,UB[3],40,68,23))return"su";if(inR(p,UB[3],63,68,22))return"wp";if(inR(p,UB[3],85,68,23))return"ss";if(inR(p,BACK,40,68,68))return"back"}
 if(UI.mode==="units"){for(let i=0;i<4;i++)if(inR(p,UB[i],40,68,68))return"u"+i;if(inR(p,BACK,40,68,68))return"back"}
 if(UI.mode==="turret"){for(let i=0;i<3;i++)if(inR(p,UB[i],40,68,68))return"t"+i;if(inR(p,BACK,40,68,68))return"back"}
 if(UI.mode==="buy"||UI.mode==="sell"){if(inR(p,750,11,380,90))return"cancel"}
 if(inR(p,1027,145,113,50))return"sp";
 return null}
function btnDisabled(id,V){const P=V.P[me];if(id==="sp")return P.spCd>0;if(id==="u3")return P.stage!==4;if(id==="r4")return P.stage>=4;return false}
function hoverText(id,V){const P=V.P[me],ag=AGES[P.stage];if(id==="sc"){const O=V.P[1-me],oa=O.ra||[0,0,0],od=O.rd||[0,0,0],pt=[];["Melee","Range","Tank"].forEach((n,i)=>{if(oa[i])pt.push(n+" aanval "+oa[i]);if(od[i])pt.push(n+" verd. "+od[i])});const opp=" | Tegenstander: "+(O.sch?(pt.join(", ")||"school, nog geen onderzoek"):"geen school");return["r",(P.sb>0?"School in aanbouw (ligt stil als er vijanden vlak bij je basis staan)":P.sch?"Onderzoek kiezen":"School: "+schPrice(P,0)+" goud, 35 s bouwen")+opp]}if(id==="ss")return["r","School verkopen: "+Math.round(schPrice(P,Math.max(0,P.sch-1))*.5)+" goud terug, onderzoek blijft"];if(id==="wp"){if(!BAL.wp)return["r","Geen werkplaats in deze regels"];if((P.wp||0)>=BAL.wpMax)return["r","Werkplaats is maximaal"];if(P.sch<BAL.wpSch)return["r","Werkplaats: eerst school niveau "+BAL.wpSch];return["r","Werkplaats "+((P.wp||0)+1)+": "+wpPrice(P)+" goud. Eenheden "+Math.round(BAL.wpSpd*100)+"% sneller opgeleid, rij +"+BAL.wpQ]}if(id==="su"){if(P.sch>=BAL.schMax)return["r","School is maximaal"];return["r","School niveau "+(P.sch+1)+": "+schPrice(P,P.sch)+" goud, "+(P.sch+1)+" onderzoek per generatie"]}if(id&&id[0]==="x"){const i=+id[2],kd=id[1]==="d",L=kd?(P.rd||[0,0,0]):(P.ra||[0,0,0]),n=["Melee","Range","Tank"][i]+(kd?" verdediging":" aanval");if(L[i]>=BAL.rMax)return["r",n+": maximaal"];if((P.rg||[])[P.stage]>=P.sch+BAL.rgExtra)return["r","Deze generatie al "+(P.sch+BAL.rgExtra)+"x onderzocht"];return["r",n+" +"+Math.round(RBON(i)*100)+"%: "+Math.round(BAL.rCost*XS[P.stage]*(L[i]+1))+" XP, eenheid +"+Math.round(BAL.rCostUp*100)+"% duurder"]}if(id==="ak"){if((P.ak||0)>=BAL.akMax)return["r","Alle akkers gebouwd"];return["r","Akker: "+akPrice(P)+" goud, +"+Math.round(BAL.grInc*ERASC[P.stage]*10)/10+" graan/s"]}
 switch(id){case"r0":return["r","Train units menu"];case"r1":return["r","Build turrets menu"];case"r2":return["r","Sell a turret"];
  case"r3":{const n=P.base.slots.filter(v=>v>=0).length,pr=SLOTPRICE[n];return["r",pr===Infinity?"Cannot add any more turret spots":`$${pr} - Add a turret spot`]}
  case"r4":return["r",XPN[P.stage]===Infinity?"Already at max age!":`${XPN[P.stage]} Xp - Evolve to next age`];
  case"u0":case"u1":case"u2":{const i=+id[1];return["u",`$${uPrice(P,i)} - ${UNAME[ag][i]}`]}
  case"u3":return P.stage===4?["u","$150000 - super soldier"]:null;
  case"t0":case"t1":case"t2":{const i=+id[1];return["r",`$${TPRICE[ag][i]} - ${TNAME[ag][i]}`]}
  case"back":return[UI.mode==="units"?"u":"r","Return to previous menu"]}return null}
function uiClick(p,V){if(inR(p,1102,598,42,42)){openPause();return}const id=btnAt(p,V);const P=V.P[me];
 if(!id){ // klik in de wereld: torenplek kiezen
  if(UI.mode==="buy"||UI.mode==="sell"){const i=slotUnderMouse(V);if(i<0)return;
   if(UI.mode==="buy"&&P.base.slots[i]===0){sendCmd("turret",UI.ghostTier,i);UI.ghost=null;UI.mode="turret"}
   else if(UI.mode==="sell"&&P.base.slots[i]===1){sendCmd("sell",i);UI.ghost=null;UI.mode="root"}}
  return}
 if(btnDisabled(id,V))return;
 const say=(r,k="r")=>{if(typeof r==="string"&&r){if(k==="u")UI.unitLabel=r;else UI.rootLabel=r}};
 if(id==="r0"){UI.mode="units"}else if(id==="r1"){UI.mode="turret"}
 else if(id==="r2"){UI.mode="sell";UI.ghost="sell"}
 else if(id==="r3")say(localCheck("slot",V))
 else if(id==="r4")say(localCheck("evolve",V))
 else if(id[0]==="u"){const r=localCheck("unit",V,+id[1]);say(r,"u")}
 else if(id[0]==="t"){const i=+id[1],pr=TPRICE[AGES[P.stage]][i];if(P.money>=pr){UI.mode="buy";UI.ghost=AGES[P.stage]+"_"+(i+1);UI.ghostTier=i+1}else UI.rootLabel="Not enough money!"}
 else if(id==="back"){UI.mode="root";UI.unitLabel=""}
 else if(id==="cancel"){UI.mode=UI.mode==="buy"?"turret":"root";UI.ghost=null}
 else if(id==="sp")sendCmd("special")
 else if(id==="ak")sendCmd("akker")
 else if(id==="sc"){if(!P.sch&&!(P.sb>0))sendCmd("school");else if(P.sch)UI.mode="research"}
 else if(id==="su")sendCmd("school");else if(id==="wp")sendCmd("workshop")
 else if(id==="ss"){sendCmd("sellSchool");UI.mode="root"}
 else if(id[0]==="x")sendCmd("research",+id[2],id[1]==="d"?1:0)}
/* controleer lokaal (voor directe tekst) en stuur door */
function localCheck(cmd,V,arg){const P=V.P[me];
 if(cmd==="unit"){const ag=AGES[P.stage];if(arg===3){if(P.money>=SUPERCOST&&P.queue.length<qMax(P)){sendCmd("unit",3);return true}return"Not enough money!"}if(P.money>=uPrice(P,arg)){if(P.queue.length<qMax(P))sendCmd("unit",arg);return true}return"Not enough money!"}
 if(cmd==="slot"){const n=P.base.slots.filter(v=>v>=0).length,c_=SLOTPRICE[n];if(c_===Infinity)return"Already at Max turret spots";if(P.money<c_)return"Not enough money to add a new turret spot";sendCmd("slot");return true}
 if(cmd==="evolve"){if(P.exp>=XPN[P.stage]){sendCmd("evolve");return true}return"Not enough XP!"}}
function slotUnderMouse(V){const[mx,my]=mouseWorldRaw();for(let i=0;i<4;i++){const[x,y]=slotBtnWorldRaw(i);if(mx>=x&&mx<x+32&&my>=y&&my<y+32)return i}return-1}
function mouseWorldRaw(){const x=UI.mouse[0]+(cam.x-576),y=UI.mouse[1]-44;return[x,y]} // in schermwereld (gespiegeld voor gast)
function slotBtnWorldRaw(i){const off=[[44,-190],[44,-260],[44,-350],[44,-443]][i];return[BASEX[0]+off[0],BASEY+off[1]]}

function drawUI(V){const P=V.P[me];
 img("i:ui_grad",0,0,1152,178);
 fitRect("i:ui_left",-125,-25,273,178);
 if(RULES==="tech")drawSchoolPanel(P,UI.hover);
 fitRect("i:ui_right",898,59,490,153);
 c.fillStyle="rgba(0,0,0,.31)";c.fillRect(900,103,306,40);
 txt("Special:",942,154,20,"#fff");
 fitRect("i:ui_right",690,-10,490,153);
 const hov=UI.hover;
 if(UI.mode==="root"){if(!imgC("i:ui_root",927,74,.5)){c.fillStyle="#6b4423";c.fillRect(733,40,388,68)}txt("Menu",733,3,22,"#fff");btnFx(RB,hov,"r",V)}
 if(UI.mode==="units"){if(!imgC(`i:ui_units_${P.stage}`,938,74,.5)){c.fillStyle="#6b4423";c.fillRect(733,40,410,68)}txt("Menu - Units",733,3,22,"#fff");btnFx(UB,hov,"u",V);btnOne(BACK,hov==="back")}
 if(UI.mode==="turret"){if(!imgC(`i:ui_tur_${P.stage}`,937,74,.5)){c.fillStyle="#6b4423";c.fillRect(733,40,410,68)}txt("Menu - Turrets",733,3,22,"#fff");btnFx(UB.slice(0,3),hov,"t",V);btnOne(BACK,hov==="back")}
 if(UI.mode==="buy"||UI.mode==="sell"){c.save();if(!imgC("i:cancel",940,56,.466495)){c.fillStyle="#6b4423";c.fillRect(750,11,380,90);txt("Cancel",900,45,22,"#fff")}if(hov==="cancel"){c.fillStyle="rgba(255,255,255,.12)";c.fillRect(750,11,380,90)}c.restore()}
 // geld en ervaring
 txt(String(Math.floor(P.money)),32,14,18,"#ff0");c.save();if(!img("i:coin",7,16,20,20)){c.fillStyle="#ffd700";c.beginPath();c.arc(17,26,9,0,7);c.fill()}c.restore();
 txt("Exp:",6,45,18,"#000",{shadow:false});txt(String(Math.floor(P.exp)),41,45,18,"#f00");
 // wachtrij
 for(let i=0;i<5;i++){if(i<P.queue.length){c.fillStyle="rgba(255,255,255,.588)";c.fillRect(590+i*20,14,16,16)}if(!imgC("i:box",598+i*20,22,.5)){c.strokeStyle="#000";c.lineWidth=2;c.strokeRect(590+i*20,14,16,16)}}
 const prog=P.loading?Math.min(1,P.tw/P.twDur):0;c.fillStyle="#ff0001";c.fillRect(152,14,432*prog,16);
 c.fillStyle="#000";c.fillRect(152,13,432,2);c.fillRect(152,29,432,2);c.fillRect(151,13,2,18);c.fillRect(583,13,2,18);
 if(P.loading)txt(P.loadFinish?"Waiting for space":`Training ${uname(P.queue[0])}...`,163,33,16,"#f00");
 if(UI.mode==="units"&&UI.unitLabel)txt(UI.unitLabel,163,56,20,"#ff0");else if(UI.rootLabel&&UI.mode!=="units")txt(UI.rootLabel,163,56,20,"#ff0");
 // speciale knop
 if(!img(`i:ui_sp_${P.stage}`,1027,145,113,50)){c.fillStyle="#7a3a10";c.fillRect(1027,145,113,50);txt(["Meteor","Arrows","Heal","Airstrike","Laser"][P.stage],1083,162,14,"#fff",{align:"center"})}
 if(P.spCd>0){c.fillStyle="rgba(51,51,51,.588)";c.fillRect(1059,149,48,41);const SD=SPCD*BAL.spcd,v=Math.round((SD-P.spCd)/SD*100);
  c.fillStyle="rgba(20,20,20,.75)";c.fillRect(1027,145,113,50);c.fillStyle="rgba(84,150,220,.85)";c.fillRect(1029,147,109*v/100,46);txt(v+"%",1083,160,16,"#fff",{align:"center"})}
 else if(hov==="sp"){c.fillStyle="rgba(255,255,255,.15)";c.fillRect(1027,145,113,50)}
 // akker en graanschuur (alleen bij 1v1 + graanschuur)
 if(RULES==="gran")drawGranary(P,hov==="ak");
 if(RULES==="tech")drawSchool(P,hov,V);
 // menuknop rechtsonder
 const mh=UI.inside&&inR(UI.mouse,1102,598,42,42);c.fillStyle=mh?"rgba(60,40,20,.95)":"rgba(40,25,10,.8)";c.beginPath();c.roundRect(1102,598,42,42,8);c.fill();c.strokeStyle="#e8c27a";c.lineWidth=2;c.stroke();
 c.fillStyle="#f2e6c9";for(let i=0;i<3;i++)c.fillRect(1113,608+i*9,20,4)}
function uname(q){if(!q)return"";const[type,,stage]=q;if(type==="super_soldier")return"super soldier";return UNAME[stage][UTYPES.indexOf(type)]}
function btnFx(xs,hov,pre,V){xs.forEach((x,i)=>{const id=pre+i;if(btnDisabled(id,V)){c.fillStyle="rgba(0,0,0,.45)";c.fillRect(x,40,68,68)}else if(hov===id){c.fillStyle="rgba(255,255,255,.18)";c.fillRect(x,40,68,68)}})}
function btnOne(x,h){if(h){c.fillStyle="rgba(255,255,255,.18)";c.fillRect(x,40,68,68)}}

/* ---- muis en camera ---- */
function toVirt(e){const r=cv.getBoundingClientRect();return[(e.clientX-r.left)/SCL,(e.clientY-r.top)/SCL]}
cv.addEventListener("pointermove",e=>{UI.mouse=toVirt(e);UI.inside=true});
cv.addEventListener("pointerleave",()=>{UI.inside=false;UI.hover=null});
cv.addEventListener("pointerdown",e=>{AU.init();UI.mouse=toVirt(e);const V=viewState();if(!V||!playing())return;uiClick(UI.mouse,V)});
const keys={};addEventListener("keydown",e=>{keys[e.key]=1;if(e.key==="m"||e.key==="M")AU.setMuted(!AU.muted)});addEventListener("keyup",e=>{keys[e.key]=0});
cv.addEventListener("wheel",e=>{cam.x=Math.max(550,Math.min(1625,cam.x+(e.deltaX||e.deltaY)));e.preventDefault()},{passive:false});
function uiFrame(dt,V){
 const id=UI.inside?btnAt(UI.mouse,V):null;if(id!==UI.hover){const prev=UI.hover;UI.hover=id;if(id){const h=hoverText(id,V);if(h){if(h[0]==="u")UI.unitLabel=h[1];else UI.rootLabel=h[1]}}else if(prev&&prev[0]==="u")UI.unitLabel=""}
 UI.hoverSlot=(UI.mode==="buy"||UI.mode==="sell")?slotUnderMouse(V):-1;
 // camera: zijvlakken van 200 px (alleen onder y=208) en pijltjestoetsen
 let v=0;const overHud=UI.hover||(RULES==="tech"&&UI.mouse[0]>895&&UI.mouse[1]<285);if(UI.inside&&UI.mouse[1]>=208&&!overHud){if(UI.mouse[0]>952)v=Math.max(0,Math.min(1,(UI.mouse[0]-952)/200));else if(UI.mouse[0]<200)v=-Math.max(0,Math.min(1,1-UI.mouse[0]/200))}
 if(keys.ArrowRight||keys.d)v=1;if(keys.ArrowLeft||keys.a)v=-1;
 cam.x=Math.max(550,Math.min(1625,cam.x+Math.trunc(v*dt*800)));
 // muis boven eenheid: levensbalk
 UI.hoverUnit=-1;if(UI.inside){const[mx,my]=mouseWorld();for(const u of V.U){if(u.dying)continue;const col=M.units[u.k].col;if(mx>=u.x-col[0]/2&&mx<=u.x+col[0]/2&&my>=GY+col[2]-col[1]/2&&my<=GY+col[2]+col[1]/2){UI.hoverUnit=u.id;break}}}}

function akPrice(P){return Math.round(BAL.akCost*ERASC[P.stage]*(1+BAL.akStep*(P.ak||0)))}
function drawGranary(P,h){const full=(P.ak||0)>=BAL.akMax;
 if(UI.mode==="root"){const x=653,y=40;c.fillStyle=h&&!full?"#7a5428":"#5b3d1c";c.beginPath();c.roundRect(x,y,68,68,6);c.fill();c.strokeStyle="#e8c27a";c.lineWidth=2;c.stroke();
  c.save();c.translate(x+34,y+30);c.strokeStyle="#e9c046";c.fillStyle="#e9c046";c.lineWidth=2.5;for(const dx of[-12,0,12]){c.beginPath();c.moveTo(dx,18);c.lineTo(dx,-8);c.stroke();for(let k=0;k<3;k++){c.beginPath();c.ellipse(dx-3,-8+k*6,2.4,4.2,-.5,0,7);c.ellipse(dx+3,-8+k*6,2.4,4.2,.5,0,7);c.fill()}}c.restore();
  txt((P.ak||0)+"/"+BAL.akMax,x+34,y+50,13,"#f2e6c9",{align:"center"});if(full){c.fillStyle="rgba(0,0,0,.45)";c.fillRect(x,y,68,68)}}
 const g=Math.floor(P.gr||0),x=12,y=86;c.fillStyle="rgba(45,30,12,.82)";c.beginPath();c.roundRect(x,y,128,22,6);c.fill();
 const cap=Math.max(1,(P.ak||0)*BAL.grInc*ERASC[P.stage]/BAL.grDecay);c.fillStyle="#c9a33a";c.fillRect(x+3,y+3,122*Math.min(1,g/cap),16);
 txt("Graan "+g,x+64,y+3,13,"#fff",{align:"center"})}

function themedBtn(x,y,w,h,hl,dim){c.fillStyle=hl?"#9b9b9b":"#7d7d7d";c.fillRect(x+3,y+3,w-6,h-6);c.strokeStyle="#d9a91c";c.lineWidth=4;c.strokeRect(x+2,y+2,w-4,h-4);c.strokeStyle="#8a6410";c.lineWidth=1;c.strokeRect(x+5,y+5,w-10,h-10);
 c.fillStyle="#b3261e";for(const[a,b]of[[x+4,y+4],[x+w-4,y+4],[x+4,y+h-4],[x+w-4,y+h-4]]){c.beginPath();c.arc(a,b,3,0,7);c.fill()}if(dim){c.fillStyle="rgba(0,0,0,.45)";c.fillRect(x,y,w,h)}}
function schoolIcon(x,y,s){c.save();c.translate(x,y);c.scale(s,s);c.fillStyle="#f2ead2";c.beginPath();c.moveTo(-20,0);c.lineTo(0,-14);c.lineTo(20,0);c.closePath();c.fill();c.fillRect(-15,0,30,16);c.fillStyle="#6b6b6b";for(const dx of[-9,0,9])c.fillRect(dx-2,4,4,12);c.restore()}
function pips(x,y,n,col){for(let k=0;k<BAL.rMax;k++){c.fillStyle=k<n?col:"rgba(0,0,0,.35)";c.fillRect(x+k*9,y,7,6)}}
function drawSchool(P,hov,V){const ra=P.ra||[0,0,0],rd=P.rd||[0,0,0],used=(P.rg||[])[P.stage]||0;
 if(UI.mode==="research"){if(!imgC(`i:ui_units_${P.stage}`,938,74,.5)){c.fillStyle="#6b4423";c.fillRect(733,40,410,68)}txt("Onderzoek "+used+"/"+(P.sch+BAL.rgExtra)+" deze generatie",733,3,22,"#fff");
  for(let i=0;i<3;i++){const x=UB[i],L=[ra[i],rd[i]];[0,1].forEach(k=>{const y=40+k*34,h=hov===(k?"xd":"xa")+i,full=L[k]>=BAL.rMax||used>=P.sch+BAL.rgExtra;
    c.fillStyle=h&&!full?"rgba(255,255,255,.22)":full?"rgba(0,0,0,.35)":"rgba(0,0,0,.12)";c.fillRect(x+4,y+2,60,30);
    c.fillStyle="rgba(0,0,0,.55)";c.fillRect(x+4,y+(k?20:2),60,12);txt(k?"verdediging":"aanval",x+34,y+(k?19:1),10,"#fff",{align:"center"});pips(x+20,y+(k?14:16),L[k],k?"#5aa0e6":"#f0c419")})}
  const x=UB[3];c.fillStyle="#6b4423";c.fillRect(x,40,68,68);[["su","School +",P.sch>=BAL.schMax],["wp","Werkplaats",!BAL.wp||P.sch<BAL.wpSch||(P.wp||0)>=BAL.wpMax],["ss","Verkoop",!P.sch]].forEach(([id,t,dim],k)=>{c.fillStyle=hov===id&&!dim?"#8a5a2b":"#5b3a1c";c.fillRect(x+3,42+k*22,62,20);c.strokeStyle="#e8c27a";c.lineWidth=1.5;c.strokeRect(x+3,42+k*22,62,20);txt(t,x+34,45+k*22,11,dim?"#999":"#fff",{align:"center"})})
  btnOne(BACK,hov==="back")}}

function drawSchoolPanel(P,hov){fitRect("i:ui_right",898,134,490,153);c.fillStyle="rgba(0,0,0,.31)";c.fillRect(900,178,306,40);txt("School:",942,229,20,"#fff");
 const bx=1027,by=222;c.fillStyle=hov==="sc"?"#8a5a2b":"#6b4423";c.fillRect(bx,by,113,46);c.strokeStyle="#e8c27a";c.lineWidth=2;c.strokeRect(bx+1,by+1,111,44);
 schoolIcon(bx+26,by+20,.8);txt(P.sb>0?"bouwt "+Math.ceil(P.sb)+"s":P.sch?"niveau "+P.sch:"bouwen",bx+76,by+7,14,"#fff",{align:"center"});
 if(!(P.sb>0))txt(P.sch>=BAL.schMax?"max":"$"+schPrice(P,P.sch),bx+76,by+25,13,P.sch<BAL.schMax&&P.money<schPrice(P,P.sch)?"#ff8a7a":"#ffd84a",{align:"center"});
 if(BAL.barb&&(P.idle||0)>0){const left=Math.max(0,BAL.barbT-P.idle),w=150,mil=P.idk===2;c.fillStyle="rgba(0,0,0,.35)";c.fillRect(163,72,w+4,20);c.fillStyle=mil?"#3f8f4a":(left<5?"#b08a4a":"#8a8a8a");c.fillRect(165,74,w*left/BAL.barbT,16);txt((mil?"Militie helpt over ":"Barbaren over ")+Math.ceil(left)+"s",165+w/2+2,76,12,"#fff",{align:"center"})}
 }
