const H=require('./harness.js');
function nearCount(s,frac){return H.G.U.filter(u=>u.s!==s&&!u.dying&&(s?2132-u.x:u.x)<2132*frac).length}
function ownFront(s){let f=0;for(const u of H.G.U)if(u.s===s&&!u.dying){const pr=s?2132-u.x:u.x;if(pr>f)f=pr}return f}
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
function bot(s,p,st,sty){const ag=H.AGES[p.stage],C=H.UCOST[ag];st.spent=st.spent||[0,0];st.cnt=st.cnt||[0,0,0];
 if(p.stage<4&&p.exp>=H.XPN[p.stage]*(sty.evo||1)&&H.CMD.evolve(s)===true)return;
 const spN=H.BAL.spLand?H.G.U.filter(u=>u.s!==s&&!u.dying&&!H.ownLand(s,u.x)).length:nearCount(s,.5);if(p.spCd<=0&&spN>=3){H.CMD.special(s);return}
 const threat=nearCount(s,.45);
 if(sty.opp){const G_=H.G,e=1-s,ep=G_.P[e];const val=q=>G_.U.filter(u=>u.s===q&&!u.dying).reduce((a,u)=>a+(u.S.rew||0),0);
  const tv=q=>G_.P[q].base.tur.filter(Boolean).reduce((a,t)=>{const[g,n]=t.k.split('_');return a+H.TPRICE[g][n-1]},0);
  const mine_=val(s)+p.money,theirs=val(e)+.6*tv(e),eb=ep.base.hp/ep.base.max;
  const sc=[1,3.33,13.3,100,333][p.stage],my=val(s);st.rush=G_.t>60&&my>120*sc&&((my+p.money>1.6*theirs+150*sc)||(eb<.35&&my>.8*theirs));st.force=tv(e)>0&&ownFront(s)>.6*H.MIRROR&&val(e)<.5*val(s);
  if(H.BAL.tech&&p.sch&&p.base.hp<.3*p.base.max&&threat>0&&p.money<C[0])H.CMD.sellSchool(s)}
 if(H.BAL.dual&&H.BAL.trade&&!p.hav&&p.money>=H.BAL.havCost*[1,3.33,13.3,100,333][p.stage]*1.2)H.CMD.haven(s);
 if(H.BAL.tech&&sty.rT!==undefined&&!st.rush){const sN=sty.sN||1;if(p.sch<sN&&threat===0&&H.G.t>=(sty.sT||0)){if(H.CMD.school(s)===true)return}
  if(p.sch&&p.rg[p.stage]<p.sch+H.BAL.rgExtra){const ty=sty.rT<0?[0,1,2].sort((x,y)=>(p.ra[x]+p.rd[x])-(p.ra[y]+p.rd[y]))[0]:sty.rT;const kd=p.ra[ty]<=p.rd[ty]?0:1,L=kd?p.rd:p.ra;if(L[ty]<H.BAL.rMax&&p.exp>=H.BAL.rCost*H.XS[p.stage]*(L[ty]+1))H.CMD.research(s,ty,kd)}}
 if(H.BAL.dual&&threat===0){if(sty.fN&&p.fl<sty.fN&&H.CMD.farmUp(s)===true)return;if(sty.gN&&p.gl<sty.gN&&H.CMD.goldUp(s)===true)return}
 if(H.BAL.gran&&sty.fN&&p.ak<sty.fN&&threat===0&&H.G.t>=(sty.fT||0)){if(H.CMD.akker(s)===true)return}
 if(H.BAL.farm&&sty.fN&&p.farms<sty.fN&&threat===0&&H.G.t>=(sty.fT||0)){if(H.CMD.farm(s)===true)return;if(p.queue.length>0||H.G.U.some(u=>u.s===s&&!u.dying))return}
 if(H.BAL.bk&&sty.uN&&threat===0){const ty=sty.upT;if(p.bkl[ty]<sty.uN){if(H.CMD.upg(s,ty)===true)return;if(H.G.U.some(u=>u.s===s&&!u.dying))return}}
 // torens vervangen na evolutie
 if(sty.tb>0)for(let i=0;i<4;i++){const t=p.base.tur[i];if(t&&t.k.split('_')[0]!==ag){const[a0,n]=t.k.split('_');const refund=Math.floor(H.TPRICE[a0][n-1]/2);if(p.money+refund>=H.TPRICE[ag][0]*1.2){H.CMD.sell(s,i);if(H.CMD.turret(s,1,i)===true)st.spent[1]+=H.TPRICE[ag][0];return}}}
 // torens volgens budget
 if(sty.tb>0){const tot=st.spent[0]+st.spent[1]+175;const free=p.base.slots.indexOf(0),nsl=p.base.slots.filter(v=>v>=0).length;
  if(st.spent[1]<sty.tb*tot||st.spent[1]===0){
   if(free>=0){for(const tier of[3,2,1]){const c=H.TPRICE[ag][tier-1];if(p.money>=c&&(threat===0||p.money>=c+C[0])){if(H.CMD.turret(s,tier,free)===true){st.spent[1]+=c;return}}}}
   else if(nsl<sty.slots&&p.money>=H.SLOTPRICE[nsl]*1.3){if(H.CMD.slot(s)===true){st.spent[1]+=H.SLOTPRICE[nsl];return}}
  }}
 if(p.queue.length>=4)return;
 if(st.force&&p.money>=C[2]&&H.CMD.unit(s,2)===true){st.cnt[2]++;st.spent[0]+=C[2];return}
 const mine=H.G.U.filter(u=>u.s===s&&!u.dying).length;const capN=(sty.cap||CAP)?(st.rush?(sty.cap||CAP)+5:(sty.cap||CAP)):0;if(capN>0&&mine+p.queue.length>=capN&&threat===0)return;
 // gewenst type: grootste tekort t.o.v. gewichten
 let w=sty.w;if(sty.react){const ec=[0,0,0];for(const u of H.G.U)if(u.s!==s&&!u.dying)ec[Math.min(2,u.ty)]+=1;const tot=ec[0]+ec[1]+ec[2];if(tot){const CO=[2,0,1];w=[.6,.6,.6];for(let e=0;e<3;e++)w[CO[e]]+=2*ec[e]/tot}}let best=0,bd=-1e9;for(let i=0;i<3;i++){if(!w[i])continue;const d=w[i]-st.cnt[i]*(1/ (w[0]+w[1]+w[2]));const score=w[i]/(1+st.cnt[i]);if(score>bd){bd=score;best=i}}
 let want=best;if(Math.random()<EPS){const ok=[0,1,2].filter(i=>UB(p)>=C[i]);if(ok.length)want=ok[Math.floor(Math.random()*ok.length)]}
 if(sty.wait&&threat===0&&UB(p)<C[want]*sty.wait)return;
 const bu=sty.wait?1:(sty.burst||1);if(bu>1&&!st.rel&&UB(p)<C[want]*bu&&threat===0)return;st.rel=bu>1&&UB(p)>=C[want]?(st.rel||bu)-1:0;
 if(UB(p)>=C[want]){if(H.CMD.unit(s,want)===true){st.cnt[want]++;st.spent[0]+=C[want]}return}
 // niet genoeg geld: bij dreiging goedkoopste eenheid, anders sparen
 if(threat>0&&p.queue.length===0&&ownFront(s)<300&&mine<=1){for(const i of[0,1]){if(w[i]>0||i===0){if(UB(p)>=C[i]&&H.CMD.unit(s,i)===true){st.cnt[i]++;st.spent[0]+=C[i];return}}}}
 // super soldaat als er veel geld is
 if(p.stage===4&&UB(p)>=150000*H.BAL.supc*1.1&&H.CMD.unit(s,3)===true)st.spent[0]+=150000*H.BAL.supc}
const UB=p=>H.BAL.gran?p.gr+p.money/H.BAL.gmarg:H.BAL.dual?p.fd+(p.hav&&H.BAL.trade?p.money/H.BAL.trade:0):p.money;
const NOISE=+(process.env.NOISE||0),EPS=+(process.env.EPS??0.1),CAP=+(process.env.CAP||0);
function gauss(){return Math.sqrt(-2*Math.log(Math.random()||1e-9))*Math.cos(2*Math.PI*Math.random())}
function persona(k){const b=STYLES[k];if(!NOISE)return b;return{w:b.w.map(v=>v?v*Math.exp(gauss()*.5*NOISE):0),tb:b.tb?Math.min(.9,b.tb*Math.exp(gauss()*.4*NOISE)):0,slots:b.slots,react:b.react,wait:b.wait,fN:b.fN,fT:b.fT,gN:b.gN,upT:b.upT,uN:b.uN,rT:b.rT,sT:b.sT,sN:b.sN,opp:b.opp,burst:1+Math.floor(Math.random()*4*NOISE),evo:Math.random()<.3*NOISE?1.5:1}}
const BOTS={};for(const k in STYLES)BOTS[k]=(s,p,st)=>{st.P=st.P||persona(k);bot(s,p,st,st.P)};
const POOL=['mix','hybrid','turtle','range','tank','push'];
function lead(s){const G=H.G,w=[0,1].map(q=>G.P[q].money+G.U.filter(u=>u.s===q&&!u.dying).reduce((a,u)=>a+(u.S.rew||0),0)+G.P[q].base.tur.filter(Boolean).reduce((a,t)=>{const[g,n]=t.k.split('_');return a+H.TPRICE[g][n-1]},0));
 const L=Math.log((w[0]+50)/(w[1]+50))+1.5*(G.P[0].stage-G.P[1].stage)+2*(G.P[0].base.hp/G.P[0].base.max-G.P[1].base.hp/G.P[1].base.max);return s?-L:L}
function twin(adapt){return(s,p,st)=>{if(!st.cur){st.cur=POOL[Math.floor(Math.random()*POOL.length)];st.nx=60}
 if(adapt&&H.G.t>=st.nx){st.nx=H.G.t+45;if(lead(s)<-0.3){const opts=POOL.concat(['counter']).filter(x=>x!==st.cur);st.cur=opts[Math.floor(Math.random()*opts.length)];st.P=null;st.sw=(st.sw||0)+1}}
 st.P=st.P||persona(st.cur);bot(s,p,st,st.P)}}
BOTS.adapt=twin(true);BOTS.fixed=twin(false);
function play(a,b,opts={}){const maxT=opts.maxT||+(process.env.MAXT||1200);H.newGame('net');const G=H.G;
 const st=[{},{}],names=[a,b];let next=[0,.25];
 let samp=0,adv=[0,0],bdmg=[0,0],lastHp=[G.P[0].base.hp,G.P[1].base.hp];
 while(G.ph==='play'&&G.t<maxT){H.step();for(let s=0;s<2;s++){if(G.t>=next[s]){next[s]=G.t+.4+Math.random()*.3;BOTS[names[s]](s,G.P[s],st[s])}if(!st[s].evo1&&G.P[s].stage>0)st[s].evo1=G.t}
  if(G.tick%300===0){if(!st.pt){st.pt={lc:0,hp:[G.P[0].base.hp,G.P[1].base.hp],sg:[0,0],fx:G.fr?G.fr.x:1066,stall:0,maxSt:0}}const pt=st.pt;const hp=[G.P[0].base.hp,G.P[1].base.hp],sgs=[G.P[0].stage,G.P[1].stage],fx=G.fr?G.fr.x:1066;
   if(hp[0]<pt.hp[0]-1||hp[1]<pt.hp[1]-1||sgs[0]!==pt.sg[0]||sgs[1]!==pt.sg[1]||Math.abs(fx-pt.fx)>150){pt.lc=G.t;pt.fx=fx}pt.hp=hp;pt.sg=sgs;if(G.t-pt.lc>180)pt.stall+=5;pt.maxSt=Math.max(pt.maxSt,Math.min(sgs[0],sgs[1]));
   const w=[0,1].map(s=>G.P[s].money+G.U.filter(u=>u.s===s&&!u.dying).reduce((a,u)=>a+(u.S.rew||0),0)+G.P[s].base.tur.filter(Boolean).reduce((a,t)=>{const[g,n]=t.k.split('_');return a+H.TPRICE[g][n-1]},0)+G.P[s].stage*1e9*0);
   const L=Math.log((w[0]+50)/(w[1]+50))+1.5*(G.P[0].stage-G.P[1].stage)+2*(G.P[0].base.hp/G.P[0].base.max-G.P[1].base.hp/G.P[1].base.max);
   if(!st.sn)st.sn={lc:0,sg:0,l3:null};const sg=L>.3?1:L<-.3?-1:0;if(sg&&sg!==st.sn.sg){if(st.sn.sg)st.sn.lc++;st.sn.sg=sg}if(st.sn.l3===null&&G.t>=180)st.sn.l3=L}
  if(G.tick%30===0){samp++;for(let s=0;s<2;s++){if(ownFront(s)>1066)adv[s]++;const h=G.P[1-s].base.hp;if(h<lastHp[1-s])bdmg[s]+=lastHp[1-s]-h;lastHp[1-s]=h}}}
 const wl=G.P.map((p,s)=>p.money+G.U.filter(u=>u.s===s&&!u.dying).reduce((a,u)=>a+(u.S.rew||0),0)+p.base.tur.filter(Boolean).reduce((a,t)=>{const[g,n]=t.k.split('_');return a+H.TPRICE[g][n-1]},0));
 const evo=st.map(x=>x.evo1||G.t);
 return{rs:H.G.P.map(q=>[q.ra||[0,0,0],q.rd||[0,0,0],q.sch||0]),pt:st.pt||{stall:0,maxSt:0},endSt:[G.P[0].stage,G.P[1].stage],sn:st.sn||{lc:0,l3:null},wl,evo,stat:G.stat,fr:{cross:G.fr?G.fr.cross:0,mid:G.fr?G.fr.mid/Math.max(1,G.fr.n):0},ex:G.P.map(p=>p.exp),win:G.ph==='end'?G.win:-1,t:G.t,stage:G.P.map(p=>p.stage),hp:G.P.map(p=>p.base.hp/p.base.max),adv:adv.map(a=>a/Math.max(1,samp))}}
module.exports={BOTS,play,H,STYLES};
