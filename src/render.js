/* ================= TEKENEN ================= */
const cv=document.getElementById("cv"),c=cv.getContext("2d");
const VW=1152,VH=648;let SCL=1,DPR=1,OX=0,OY=0;
function resize(){DPR=Math.min(2,devicePixelRatio||1);const w=innerWidth,h=innerHeight;SCL=Math.min(w/VW,h/VH);cv.style.width=VW*SCL+"px";cv.style.height=VH*SCL+"px";cv.width=Math.round(VW*SCL*DPR);cv.height=Math.round(VH*SCL*DPR)}
addEventListener("resize",resize);resize();
let me=0; // welke kant de lokale speler bestuurt
const cam={x:576,shake:0,off:[0,0]};
const VIS={fx:[],aura:[0,0],trail:[]};
function listenerX(){return me?MIRROR-cam.x:cam.x}
const FONT="Lora, Georgia, serif";
function txt(s,x,y,size,col,opt={}){c.font=`700 ${size}px ${FONT}`;c.textAlign=opt.align||"left";c.textBaseline=opt.base||"top";
 if(opt.shadow!==false){c.fillStyle="#000";c.fillText(s,x+1,y+1)}c.fillStyle=col;c.fillText(s,x,y)}

function applyEv(e){
 if(e.t==="snd")AU.play(e.p,e.x??undefined);
 else if(e.t==="aura")VIS.aura[e.s]=1;
 else if(e.t==="money"){if(e.s===me)VIS.fx.push({k:"money",x:e.x,y:e.y,v:e.v,t:0})}
 else if(e.t==="ex"){VIS.fx.push({k:"ex",x:e.x,y:e.y,sc:e.sc,an:{n:"default",f:0,t:0,on:true},ttl:AU.dur("audio/sfx/explosion_01.mp3")});AU.play("audio/sfx/explosion_01.mp3",e.x,{pitch:rnd(.9,1.1),vol:e.q?.316:1})}
 else if(e.t==="fire"){VIS.fx.push({k:"fire",x:e.x,y:e.y,sc:e.sc,an:{n:"default",f:0,t:0,on:true},ttl:AU.dur("audio/sfx/fire_01.mp3")});AU.play("audio/sfx/fire_01.mp3",e.x,{pitch:rnd(.9,1.1)})}
 else if(e.t==="laser"){VIS.fx.push({k:"laser",x:e.x,y:GY,an:{n:"default",f:0,t:0,on:true},ttl:AU.dur("audio/sfx/future_tank_attack.mp3")});AU.play("audio/sfx/future_tank_attack.mp3",e.x)}
 else if(e.t==="shake"){if(e.s===me)cam.shake=10}
 else if(e.t==="evo"){if(e.s===me)UI.onEvolve()}
 else if(e.t==="end")onGameEnd(e.w)}

function tickVisuals(dt){
 for(const f of VIS.fx){if(f.k==="money"){f.t+=dt;f.y-=20*dt;if(f.t>4)f.gone=1;continue}if(f.k==="trail")continue;
  f.ttl-=dt;if(f.ttl<=0)f.gone=1;const spec=M.fx[f.k==="ex"?"explosion":f.k];
  const o={an:f.an};advanceAnimDT(o,spec,dt);if(f.k==="ex"&&!f.an.on)f.gone=1}
 VIS.fx=VIS.fx.filter(f=>!f.gone);
 for(let s=0;s<2;s++)VIS.aura[s]+=(0-VIS.aura[s])*Math.min(1,8*dt);
 if(cam.shake>0){cam.shake+=(0-cam.shake)*Math.min(1,dt);if(cam.shake<.05)cam.shake=0;cam.off=[rnd(-cam.shake,cam.shake),rnd(-cam.shake,cam.shake)]}else cam.off=[0,0]}
function advanceAnimDT(o,spec,dt){const a=o.an;if(!a.on)return;const A_=spec.anims[a.n];let dur=(A_.d?A_.d[a.f]:1)/A_.fps;a.t+=dt;while(a.on&&a.t>=dur){a.t-=dur;a.f++;if(a.f>=A_.n){if(A_.loop)a.f=0;else{a.f=A_.n-1;a.on=false}}dur=(A_.d?A_.d[a.f]:1)/A_.fps}}

/* ---- wereld ---- */
function drawWorld(V){// V = weergavetoestand (lokaal G of snapshot van de host)
 c.save();c.translate(-(cam.x-576)+cam.off[0],44+cam.off[1]);if(me){c.translate(MIRROR,0);c.scale(-1,1)}
 // achtergrond
 for(const[x,y]of[[-1397,168],[1574,169]]){c.save();c.translate(x,y);c.scale(.5,.5);if(!spr(c,"i:bg",0)){c.restore();c.fillStyle="#9ccfe8";c.fillRect(-2973,-400,6200,1000);c.fillStyle="#6a8f3a";c.fillRect(-2973,GY,6200,200);break}c.restore()}
 // stervende eenheden achteraan
 for(const u of V.U)if(u.dying)drawUnit(u,V);
 for(let s=0;s<2;s++)drawBase(s,V.P[s]);
 if(RULES==="gran")for(let s=0;s<2;s++)drawFarms(s,V.P[s]);
 for(const b of (V.B||[]))drawBarb(b);
 for(const u of V.U)if(!u.dying&&u.s===1)drawUnit(u,V);
 for(const u of V.U)if(!u.dying&&u.s===0)drawUnit(u,V);
 for(let s=0;s<2;s++)for(const t of V.P[s].base.tur)if(t)drawTurret(t);
 // spawn-aura
 for(let s=0;s<2;s++)if(VIS.aura[s]>.01){c.save();const ax=V.mode==="ai"&&s===1?1874-10:(s?MIRROR-(233-26):233-26);c.translate(ax,565-43);c.globalAlpha=VIS.aura[s];c.scale(.5,.5);spr(c,"i:heal",0);c.restore()}
 for(const j of V.J)drawProj(j);
 for(const f of VIS.fx)drawFx(f);
 drawSlotButtons(V);
 drawGhost();
 c.restore()}
function drawBorder(bx,held){// eigen getekende grensvlag; groen = eigen land, rood = vijandelijk land (vanuit de kijker)
 const L=SPAWNX[0],R=SPAWNX[1],ownL=me===0;c.save();c.globalAlpha=.22;
 c.fillStyle=ownL?"#3fbf4f":"#d84a3a";c.fillRect(L,GY+4,bx-L,10);c.fillStyle=ownL?"#d84a3a":"#3fbf4f";c.fillRect(bx,GY+4,R-bx,10);c.globalAlpha=1;
 const y0=held?GY-60:GY+8,top=held?GY-215:GY-150;c.strokeStyle="#5a3a1a";c.lineWidth=5;c.beginPath();c.moveTo(bx,y0);c.lineTo(bx,top);c.stroke();
 const t=performance.now()/(held?150:400),w=Math.sin(t)*(held?7:4);c.translate(0,top-(GY-150));c.fillStyle="#f4d35e";c.strokeStyle="#7a5a10";c.lineWidth=2;
 c.beginPath();c.moveTo(bx+2,GY-150);c.quadraticCurveTo(bx+30,GY-150+w,bx+56,GY-140);c.quadraticCurveTo(bx+30,GY-128+w,bx+2,GY-122);c.closePath();c.fill();c.stroke();
 c.restore()}
function wtext(s,x,y,size,col,opt){c.save();c.translate(x,y);if(me)c.scale(-1,1);txt(s,0,0,size,col,opt);c.restore()}
function drawBase(s,p){const ag=AGES[p.stage],b=p.base;c.save();c.translate(BASEX[s],BASEY);if(s)c.scale(-1,1);
 const parts=[["base",0,-123,true],["tb",52,-261,b.slots[1]!==-1],["tp",64,-350,b.slots[2]!==-1],["tt",62,-458,b.slots[3]!==-1]];
 for(const[k,x,y,show]of parts){if(!show)continue;c.save();c.translate(x,y);c.scale(.5,.5);if(!spr(c,`i:${k}_${ag}`,0)&&k==="base"){c.restore();c.fillStyle="#8a7a68";c.fillRect(-150,-180,300,180);continue}c.restore()}
 // levensbalk
 c.fillStyle="rgba(255,255,255,.588)";c.fillRect(-91,-443,21,250);c.fillStyle="#f00";const h=Math.max(0,250*b.hp/b.max);c.fillRect(-91,-193-h,21,h);
 c.strokeStyle="#000";c.lineWidth=2;c.strokeRect(-91,-443,21,250);
 c.restore();
 const sbx=me?MIRROR-BASEX[s]:BASEX[s],lx=sbx<1000?sbx-68:sbx+48;wtext(String(Math.round(b.hp)),me?MIRROR-lx:lx,BASEY-405,18,"#d10000",{shadow:false})}
/* eigen getekend schoolbord bij de basis: toont of er een school is en de onderzoeksniveaus */
function drawTechBoard(s,p){if(!p.sch)return;const ra=p.ra||[0,0,0],rd=p.rd||[0,0,0],x0=300,x=s?MIRROR-x0-80:x0,y=GY-74;
 c.fillStyle="#5b3d1c";c.fillRect(x+38,y+44,4,30);c.fillStyle="#3b4a2f";c.fillRect(x,y,80,46);c.strokeStyle="#8a6a3a";c.lineWidth=3;c.strokeRect(x,y,80,46);
 c.font="11px sans-serif";["M","R","T"].forEach((n,i)=>{c.fillStyle="#e9e3cf";c.fillText(n,x+5,y+13+i*13);for(let k=0;k<3;k++){c.fillStyle=k<ra[i]?"#f0c419":"rgba(255,255,255,.18)";c.fillRect(x+17+k*10,y+5+i*13,8,8);c.fillStyle=k<rd[i]?"#5aa0e6":"rgba(255,255,255,.18)";c.fillRect(x+49+k*10,y+5+i*13,8,8)}})}
/* barbaar: eigen getekend figuurtje (bruin vel, knots), loopt naar de basis van de afwachtende speler */
function drawBarb(b){const t=performance.now()/80+b.id,sw=Math.sin(t)*7,dir=b.s?1:-1,x=b.x,y=GY,st=b.st||0;c.save();c.translate(x,y);c.scale(-dir,1);
 const SK=["#8b5a2b","#7a6a5a","#6b4a6b","#4a5a3a","#3a3a4a"][st],HD=["#5a3a1a","#9a9a9a","#7a5a2a","#b03030","#202020"][st];
 c.strokeStyle="#2b1a0a";c.lineWidth=5;c.lineCap="round";c.beginPath();c.moveTo(0,-30);c.lineTo(-7+sw,0);c.moveTo(0,-30);c.lineTo(7-sw,0);c.stroke();
 c.fillStyle=SK;c.beginPath();c.ellipse(0,-44,13,17,0,0,7);c.fill();c.fillStyle="#e0b48a";c.beginPath();c.arc(0,-68,10,0,7);c.fill();
 c.fillStyle=HD;c.beginPath();c.arc(0,-72,10.5,Math.PI,0);c.fill();
 if(st===1){c.fillStyle="#e8e0c8";c.beginPath();c.moveTo(-9,-74);c.lineTo(-16,-88);c.lineTo(-5,-78);c.fill();c.beginPath();c.moveTo(9,-74);c.lineTo(16,-88);c.lineTo(5,-78);c.fill()}
 if(st===4){c.fillStyle="#3cf";c.fillRect(-2,-72,12,3)}
 c.strokeStyle="#6b4a2a";c.lineWidth=st===2?3:5;c.beginPath();c.moveTo(8,-48);c.lineTo(st===2?28:22,(st===2?-90:-72)+sw);c.stroke();
 if(st===0){c.fillStyle="#6b4a2a";c.beginPath();c.arc(23,-75+sw,7,0,7);c.fill()}
 if(st===1){c.fillStyle="#b8b8b8";c.beginPath();c.moveTo(20,-70+sw);c.lineTo(30,-80+sw);c.lineTo(30,-62+sw);c.closePath();c.fill()}
 if(st===2){c.fillStyle="#c8c8c8";c.beginPath();c.moveTo(28,-90+sw);c.lineTo(32,-100+sw);c.lineTo(25,-93+sw);c.fill()}
 if(st===3){c.fillStyle="#d0d0d0";c.fillRect(20,-76+sw,4,10)}
 if(st===4){c.strokeStyle="#5ff";c.lineWidth=3;c.beginPath();c.moveTo(22,-72+sw);c.lineTo(34,-92+sw);c.stroke()}
 c.restore()}
/* eigen getekende akkers voor de basis; kleur van het gewas wisselt per generatie */
const FARMCOL=["#d9b54a","#c9a33a","#b8c44a","#9fbf3f","#7fd0c8"];
function drawFarms(s,p){const n=p.ak||0;if(!n)return;for(let i=0;i<n;i++){const x0=330+i*58,x=s?MIRROR-x0-50:x0,y=GY+6;
 c.fillStyle="#6b4a2a";c.fillRect(x,y,50,14);c.strokeStyle=FARMCOL[p.stage];c.lineWidth=2;
 for(let k=0;k<6;k++){const xx=x+5+k*8;c.beginPath();c.moveTo(xx,y+12);c.lineTo(xx,y-6);c.stroke();c.beginPath();c.arc(xx,y-7,2.2,0,7);c.fillStyle=FARMCOL[p.stage];c.fill()}}}
/* per generatie dezelfde zichtbare grootte: de bronplaatjes worden per tijdperk groter */
const VSCALE={cave:1,knight:1,medival:.75,miltary:.85,future:.76};
function drawUnit(u,V){const S=M.units[u.k];c.save();c.translate(u.x,GY);
 if(!u.dying){c.save();const sh=S.shadow||[.5,.5];c.scale(u.s?-sh[0]:sh[0],sh[1]);spr(c,"i:shadow",0);c.restore()}
 c.save();const vs=VSCALE[u.k.split('_')[0]]||1;c.scale(vs,vs);c.translate(u.pos[0],u.pos[1]);c.scale(S.sc[0],S.sc[1]);
 const ok=spr(c,`u:${u.k}:${u.an.n}`,u.an.f,u.s===1);c.restore();
 if(!ok){const col=S.col;c.fillStyle=u.s?"#c0392b":"#2c6fbf";c.globalAlpha=u.dying?.4:1;c.fillRect(-col[0]/2,col[2]-col[1]/2,col[0],col[1]);c.globalAlpha=1}
 if(V.P[u.s].healOn&&!u.dying){c.save();c.translate(0,-74);c.scale(.8*.5,.8*.5);spr(c,"i:heal",0);c.restore()}
 if(!u.dying&&UI.hoverUnit===u.id){c.fillStyle="rgba(150,150,150,.588)";const bx=u.s?-25:-23;c.fillRect(bx,-97,48,5);c.fillStyle="#f00";c.fillRect(bx,-97,48*Math.max(0,u.hp/u.max),5)}
 c.restore()}
function drawTurret(t){const T=M.turrets[t.k];c.save();c.translate(t.x,t.y);if(t.s)c.scale(-1,1);c.rotate(t.rot||0);c.scale(T.sc[0],T.sc[1]);
 if(!spr(c,`t:${t.k}:${t.an.n}`,t.an.f,false,T.aoff[0],T.aoff[1])){c.fillStyle="#444";c.fillRect(-20,-20,80,40)}c.restore()}
function drawProj(j){c.save();c.translate(j.x,j.y);
 if(j.k==="p"){c.scale(j.sx,1);c.rotate(j.rot);c.scale(.5,.5);if(!spr(c,j.tex,0)){c.fillStyle="#333";c.fillRect(-8,-8,16,16)}}
 else if(j.k==="o"){c.scale(.25,.25);if(!spr(c,j.tex,0)){c.fillStyle="#333";c.fillRect(-4,-4,8,8)}}
 else if(j.k==="b"){c.rotate(j.rot);c.translate(-1.574,.5);c.scale(.7037,.7037);if(!spr(c,"i:bomb",0)){c.fillStyle="#333";c.fillRect(-30,-10,60,20)}}
 else if(j.k==="c"){if(!j.dead){c.rotate(j.rot);c.scale(.5,.5);if(!spr(c,"f:caveSp",j.an.f,false,-42.225,0)){c.fillStyle="#7a4a2a";c.beginPath();c.arc(0,0,30,0,7);c.fill()}}
  c.restore();if(!j.dead&&Math.random()<.8)VIS.fx.push({k:"trail",x:j.x+rnd(-6,6),y:j.y-24+rnd(-6,6),t:0,ttl:.6,vx:-j.vx*.05,vy:-j.vy*.05,gone:0});return}
 else if(j.k==="a"){c.translate(0,-17);c.rotate(j.rot);c.scale(.5,.5);if(!spr(c,"f:arrowSp",j.an.f)){c.fillStyle="#ddd";c.fillRect(-20,-2,40,4)}}
 else if(j.k==="plane"){if(j.s)c.scale(-1,1);c.scale(.5,.5);if(!spr(c,"f:plane",j.an.f)){c.fillStyle="#555";c.fillRect(-120,-30,240,60)}}
 c.restore()}
function drawFx(f){c.save();c.translate(f.x,f.y);
 if(f.k==="money"){c.restore();const a=f.t<1?1:Math.max(0,1-(f.t-1));c.globalAlpha=a;wtext(" +"+f.v,f.x,f.y,16,"#ffd700");c.globalAlpha=1;return}
 if(f.k==="trail"){f.t+=1/60;f.x+=f.vx/60;f.y+=f.vy/60;if(f.t>f.ttl)f.gone=1;c.globalAlpha=Math.max(0,1-f.t/f.ttl)*.8;c.scale(.25,.25);if(!spr(c,"i:fireTrail",0)){c.fillStyle="#ff8a00";c.beginPath();c.arc(0,0,20,0,7);c.fill()}c.restore();return}
 if(f.k==="ex"){c.scale(f.sc,f.sc);spr(c,"f:explosion",f.an.f)}
 else if(f.k==="fire"){c.scale(f.sc,f.sc);spr(c,"f:fire",f.an.f)}
 else if(f.k==="laser"){c.translate(3,-636);c.scale(.5,.5);spr(c,"f:laser",f.an.f)}
 c.restore()}
function drawSlotButtons(V){if(UI.mode!=="buy"&&UI.mode!=="sell")return;const b=V.P[me].base;
 for(let i=0;i<4;i++){const en=UI.mode==="buy"?b.slots[i]===0:b.slots[i]===1;const[x,y]=slotBtnWorld(i);const hov=UI.hoverSlot===i;
  c.fillStyle=en?(hov?"#5a5a5a":"#3b3b3b"):"rgba(30,30,30,.45)";c.strokeStyle=en?"#bbb":"#555";c.lineWidth=1.5;c.beginPath();c.roundRect(x,y,32,32,3);c.fill();c.stroke()}}
function slotBtnWorld(i){const bx=[44,-190,-260,-350,-443];const off=[[44,-190],[44,-260],[44,-350],[44,-443]][i];return me?[BASEX[1]-off[0]-32,BASEY+off[1]]:[BASEX[0]+off[0],BASEY+off[1]]}
function drawGhost(){if(!UI.ghost)return;const[wx_,wy_]=mouseWorld();c.save();c.translate(wx_,wy_);c.globalAlpha=.5;if(me)c.scale(-1,1);
 if(UI.ghost==="sell"){c.scale(1,1);spr(c,"i:sell",0)}else{const T=M.turrets[UI.ghost];c.scale(.5,.5);spr(c,`t:${UI.ghost}:attack`,0)}c.restore()}
function mouseWorld(){const vx=UI.mouse[0],vy=UI.mouse[1],x=vx+(cam.x-576),y=vy-44;return[me?MIRROR-x:x,y]}
