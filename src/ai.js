/* computertegenstander: dezelfde bot als in het balanslab (tools/balans/bots.js) */
const NOISE=1,EPS=0.1,CAP=6;
function nearCount(s,frac){return G.U.filter(u=>u.s!==s&&!u.dying&&(s?2132-u.x:u.x)<2132*frac).length}
function ownFront(s){let f=0;for(const u of G.U)if(u.s===s&&!u.dying){const pr=s?2132-u.x:u.x;if(pr>f)f=pr}return f}
const STYLES={
 rush:{w:[1,0,0],tb:0,slots:1},
 range:{w:[1,2,0],tb:0,slots:1},
 tank:{w:[.25,0,1],tb:0,slots:1},
 mix:{w:[2,1.5,1],tb:0,slots:1},
 hybrid:{w:[2,1.5,1],tb:.3,slots:2},
 counter:{w:[1,1,1],tb:.25,slots:2,react:1},
 turtle:{w:[1,1,.5],tb:.6,slots:4},
 wait:{w:[2,1.5,1],tb:.45,slots:3,wait:6},
 eco:{w:[2,1.5,1],tb:.12,slots:1,fN:3},
 ecodef:{w:[2,1.5,1],tb:.4,slots:3,fN:2},
 ecolate:{w:[2,1.5,1],tb:.2,slots:2,fN:3,fT:120},
 goldeco:{w:[2,1.5,1],tb:.3,slots:2,gN:3},
 bkmel:{w:[3,1,.5],tb:.15,slots:1,upT:0,uN:3},
 bktank:{w:[1,.5,2],tb:.15,slots:1,upT:2,uN:3},
 push:{w:[2,1.5,1],tb:.08,slots:1},
 tankrange:{w:[.3,1.5,1.5],tb:.15,slots:1},
 techmel:{w:[3,1,.5],tb:.15,slots:1,rT:0},
 techrange:{w:[1,2.5,.5],tb:.15,slots:1,rT:1},
 techtank:{w:[.5,1.2,2],tb:.15,slots:1,rT:2},
 techmix:{w:[2,1.5,1],tb:.25,slots:2,rT:-1,sT:60,sN:2},
 smart:{w:[2,1.5,1],tb:.2,slots:2,rT:-1,sT:60,sN:2,opp:1},
 smarttank:{w:[1,1.2,2],tb:.15,slots:1,rT:2,sT:45,opp:1},
};
function bot(s,p,st,sty){const ag=AGES[p.stage],C=UCOST[ag];st.spent=st.spent||[0,0];st.cnt=st.cnt||[0,0,0];
 if(p.stage<4&&p.exp>=XPN[p.stage]*(sty.evo||1)&&CMD.evolve(s)===true)return;
 const spN=BAL.spLand?G.U.filter(u=>u.s!==s&&!u.dying&&!ownLand(s,u.x)).length:nearCount(s,.5);if(p.spCd<=0&&spN>=3){CMD.special(s);return}
 const threat=nearCount(s,.45);
 if(sty.opp){const G_=G,e=1-s,ep=G_.P[e];const val=q=>G_.U.filter(u=>u.s===q&&!u.dying).reduce((a,u)=>a+(u.S.rew||0),0);
  const tv=q=>G_.P[q].base.tur.filter(Boolean).reduce((a,t)=>{const[g,n]=t.k.split('_');return a+TPRICE[g][n-1]},0);
  const mine_=val(s)+p.money,theirs=val(e)+.6*tv(e),eb=ep.base.hp/ep.base.max;
  const sc=[1,3.33,13.3,100,333][p.stage],my=val(s);st.rush=G_.t>60&&my>120*sc&&((my+p.money>1.6*theirs+150*sc)||(eb<.35&&my>.8*theirs));st.force=tv(e)>0&&ownFront(s)>.6*MIRROR&&val(e)<.5*val(s);
  if(BAL.tech&&p.sch&&p.base.hp<.3*p.base.max&&threat>0&&p.money<C[0])CMD.sellSchool(s)}
 if(BAL.dual&&BAL.trade&&!p.hav&&p.money>=BAL.havCost*[1,3.33,13.3,100,333][p.stage]*1.2)CMD.haven(s);
 /* rijk laat in het spel: school naar werkplaatsniveau en werkplaats kopen (alle stijlen) */
 if(BAL.wp&&p.stage>=3&&threat===0&&(p.wp||0)<BAL.wpMax){if(p.sch<BAL.wpSch){if(p.sb<=0&&p.money>=schPrice(p,p.sch)*2&&CMD.school(s)===true)return}else if(p.money>=wpPrice(p)*1.5&&CMD.workshop(s)===true)return}
 if(BAL.tech&&sty.rT!==undefined&&!st.rush){const sN=Math.min(BAL.schMax,(sty.sN||1)+(p.stage>=2?1:0)+(p.stage>=3&&sty.sN>=2?1:0));if(p.sch<sN&&threat===0&&G.t>=(sty.sT||0)){if(CMD.school(s)===true)return}
  if(p.sch&&p.rg[p.stage]<p.sch){const ty=sty.rT<0?[0,1,2].sort((x,y)=>(p.ra[x]+p.rd[x])-(p.ra[y]+p.rd[y]))[0]:sty.rT;const kd=p.ra[ty]<=p.rd[ty]?0:1,L=kd?p.rd:p.ra;if(L[ty]<BAL.rMax&&p.exp>=BAL.rCost*XS[p.stage]*(L[ty]+1))CMD.research(s,ty,kd)}}
 if(BAL.dual&&threat===0){if(sty.fN&&p.fl<sty.fN&&CMD.farmUp(s)===true)return;if(sty.gN&&p.gl<sty.gN&&CMD.goldUp(s)===true)return}
 if(BAL.gran&&sty.fN&&p.ak<sty.fN&&threat===0&&G.t>=(sty.fT||0)){if(CMD.akker(s)===true)return}
 if(BAL.farm&&sty.fN&&p.farms<sty.fN&&threat===0&&G.t>=(sty.fT||0)){if(CMD.farm(s)===true)return;if(p.queue.length>0||G.U.some(u=>u.s===s&&!u.dying))return}
 if(BAL.bk&&sty.uN&&threat===0){const ty=sty.upT;if(p.bkl[ty]<sty.uN){if(CMD.upg(s,ty)===true)return;if(G.U.some(u=>u.s===s&&!u.dying))return}}
 // torens vervangen na evolutie
 if(sty.tb>0)for(let i=0;i<4;i++){const t=p.base.tur[i];if(t&&t.k.split('_')[0]!==ag){const[a0,n]=t.k.split('_');const refund=Math.floor(TPRICE[a0][n-1]/2);if(p.money+refund>=TPRICE[ag][0]*1.2){CMD.sell(s,i);if(CMD.turret(s,1,i)===true)st.spent[1]+=TPRICE[ag][0];return}}}
 // torens volgens budget
 if(sty.tb>0){const tot=st.spent[0]+st.spent[1]+175;const free=p.base.slots.indexOf(0),nsl=p.base.slots.filter(v=>v>=0).length;
  if(st.spent[1]<sty.tb*tot||st.spent[1]===0){
   if(free>=0){for(const tier of[3,2,1]){const c=TPRICE[ag][tier-1];if(p.money>=c&&(threat===0||p.money>=c+C[0])){if(CMD.turret(s,tier,free)===true){st.spent[1]+=c;return}}}}
   else if(nsl<sty.slots&&p.money>=SLOTPRICE[nsl]*1.3){if(CMD.slot(s)===true){st.spent[1]+=SLOTPRICE[nsl];return}}
  }}
 if(p.queue.length>=4)return;
 if(st.force&&p.money>=C[2]&&CMD.unit(s,2)===true){st.cnt[2]++;st.spent[0]+=C[2];return}
 const mine=G.U.filter(u=>u.s===s&&!u.dying).length;const capN=(sty.cap||CAP)?(st.rush?(sty.cap||CAP)+5:(sty.cap||CAP)):0;if(capN>0&&mine+p.queue.length>=capN&&threat===0)return;
 // gewenst type: grootste tekort t.o.v. gewichten
 let w=sty.w;if(sty.react){const ec=[0,0,0];for(const u of G.U)if(u.s!==s&&!u.dying)ec[Math.min(2,u.ty)]+=1;const tot=ec[0]+ec[1]+ec[2];if(tot){const CO=[2,0,1];w=[.6,.6,.6];for(let e=0;e<3;e++)w[CO[e]]+=2*ec[e]/tot}}let best=0,bd=-1e9;for(let i=0;i<3;i++){if(!w[i])continue;const d=w[i]-st.cnt[i]*(1/ (w[0]+w[1]+w[2]));const score=w[i]/(1+st.cnt[i]);if(score>bd){bd=score;best=i}}
 let want=best;if(Math.random()<EPS){const ok=[0,1,2].filter(i=>AIB(p)>=C[i]);if(ok.length)want=ok[Math.floor(Math.random()*ok.length)]}
 if(sty.wait&&threat===0&&AIB(p)<C[want]*sty.wait)return;
 const bu=sty.wait?1:(sty.burst||1);if(bu>1&&!st.rel&&AIB(p)<C[want]*bu&&threat===0)return;st.rel=bu>1&&AIB(p)>=C[want]?(st.rel||bu)-1:0;
 if(AIB(p)>=C[want]){if(CMD.unit(s,want)===true){st.cnt[want]++;st.spent[0]+=C[want]}return}
 // niet genoeg geld: bij dreiging goedkoopste eenheid, anders sparen
 if(threat>0&&p.queue.length===0&&ownFront(s)<300&&mine<=1){for(const i of[0,1]){if(w[i]>0||i===0){if(AIB(p)>=C[i]&&CMD.unit(s,i)===true){st.cnt[i]++;st.spent[0]+=C[i];return}}}}
 // super soldaat als er veel geld is
 if(p.stage===4&&AIB(p)>=150000*BAL.supc*1.1&&CMD.unit(s,3)===true)st.spent[0]+=150000*BAL.supc}

const AIB=p=>BAL.gran?p.gr+p.money/BAL.gmarg:BAL.dual?p.fd+(p.hav&&BAL.trade?p.money/BAL.trade:0):p.money;
function gauss(){return Math.sqrt(-2*Math.log(Math.random()||1e-9))*Math.cos(2*Math.PI*Math.random())}
function persona(k){const b=STYLES[k];if(!NOISE)return b;return{w:b.w.map(v=>v?v*Math.exp(gauss()*.5*NOISE):0),tb:b.tb?Math.min(.9,b.tb*Math.exp(gauss()*.4*NOISE)):0,slots:b.slots,react:b.react,wait:b.wait,fN:b.fN,fT:b.fT,gN:b.gN,upT:b.upT,uN:b.uN,rT:b.rT,sT:b.sT,sN:b.sN,opp:b.opp,burst:1+Math.floor(Math.random()*4*NOISE),evo:Math.random()<.3*NOISE?1.5:1}}
const AIMIX={tech:[["smart",.5],["smarttank",.3],["techrange",.2]],gran:[["ecodef",.49],["eco",.31],["ecolate",.2]],bal:[["push",.56],["wait",.28],["range",.16]]};
const AINAME={smart:"zoekt zwaktes, onderzoek gemengd",smarttank:"zoekt zwaktes, tanks om door te breken",techtank:"tanks + onderzoek",techmel:"melee + onderzoek",techrange:"range + onderzoek",techmix:"leger + torens + onderzoek",push:"steeds aanvallen",wait:"afwachten, dan grote golf",range:"veel range",ecodef:"akkers + torens",eco:"akkers + leger",ecolate:"eerst leger, later akkers",tankrange:"tanks + range",hybrid:"leger + torens"};
function newBotAI(){const mx=AIMIX[RULES]||AIMIX.bal;let r=Math.random(),k=mx[0][0];for(const[n,w]of mx){if(r<w){k=n;break}r-=w}return{bot:1,style:k,st:{},P:persona(k),next:.25}}
function botAITick(){const a=G.ai;if(G.t>=a.next){a.next=G.t+.4+Math.random()*.3;bot(1,G.P[1],a.st,a.P)}}
