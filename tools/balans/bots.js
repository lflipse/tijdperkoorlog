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
 push:{w:[2,1.5,1],tb:.08,slots:1},
};
function bot(s,p,st,sty){const ag=H.AGES[p.stage],C=H.UCOST[ag];st.spent=st.spent||[0,0];st.cnt=st.cnt||[0,0,0];
 if(p.stage<4&&p.exp>=H.XPN[p.stage]*(sty.evo||1)&&H.CMD.evolve(s)===true)return;
 const spN=H.BAL.spLand?H.G.U.filter(u=>u.s!==s&&!u.dying&&!H.ownLand(s,u.x)).length:nearCount(s,.5);if(p.spCd<=0&&spN>=3){H.CMD.special(s);return}
 const threat=nearCount(s,.45);
 // torens vervangen na evolutie
 if(sty.tb>0)for(let i=0;i<4;i++){const t=p.base.tur[i];if(t&&t.k.split('_')[0]!==ag){const[a0,n]=t.k.split('_');const refund=Math.floor(H.TPRICE[a0][n-1]/2);if(p.money+refund>=H.TPRICE[ag][0]*1.2){H.CMD.sell(s,i);if(H.CMD.turret(s,1,i)===true)st.spent[1]+=H.TPRICE[ag][0];return}}}
 // torens volgens budget
 if(sty.tb>0){const tot=st.spent[0]+st.spent[1]+175;const free=p.base.slots.indexOf(0),nsl=p.base.slots.filter(v=>v>=0).length;
  if(st.spent[1]<sty.tb*tot||st.spent[1]===0){
   if(free>=0){for(const tier of[3,2,1]){const c=H.TPRICE[ag][tier-1];if(p.money>=c&&(threat===0||p.money>=c+C[0])){if(H.CMD.turret(s,tier,free)===true){st.spent[1]+=c;return}}}}
   else if(nsl<sty.slots&&p.money>=H.SLOTPRICE[nsl]*1.3){if(H.CMD.slot(s)===true){st.spent[1]+=H.SLOTPRICE[nsl];return}}
  }}
 if(p.queue.length>=4)return;
 // gewenst type: grootste tekort t.o.v. gewichten
 let w=sty.w;if(sty.react){const ec=[0,0,0];for(const u of H.G.U)if(u.s!==s&&!u.dying)ec[Math.min(2,u.ty)]+=1;const tot=ec[0]+ec[1]+ec[2];if(tot){const CO=[2,0,1];w=[.6,.6,.6];for(let e=0;e<3;e++)w[CO[e]]+=2*ec[e]/tot}}let best=0,bd=-1e9;for(let i=0;i<3;i++){if(!w[i])continue;const d=w[i]-st.cnt[i]*(1/ (w[0]+w[1]+w[2]));const score=w[i]/(1+st.cnt[i]);if(score>bd){bd=score;best=i}}
 const want=best;
 if(sty.wait&&threat===0&&p.money<C[want]*sty.wait)return;
 const bu=sty.wait?1:(sty.burst||1);if(bu>1&&!st.rel&&p.money<C[want]*bu&&threat===0)return;st.rel=bu>1&&p.money>=C[want]?(st.rel||bu)-1:0;
 if(p.money>=C[want]){if(H.CMD.unit(s,want)===true){st.cnt[want]++;st.spent[0]+=C[want]}return}
 // niet genoeg geld: bij dreiging goedkoopste eenheid, anders sparen
 if(threat>0&&p.queue.length===0&&ownFront(s)<500){for(const i of[0,1]){if(w[i]>0||i===0){if(p.money>=C[i]&&H.CMD.unit(s,i)===true){st.cnt[i]++;st.spent[0]+=C[i];return}}}}
 // super soldaat als er veel geld is
 if(p.stage===4&&p.money>=150000*1.1&&H.CMD.unit(s,3)===true)st.spent[0]+=150000}
const NOISE=+(process.env.NOISE||0);
function gauss(){return Math.sqrt(-2*Math.log(Math.random()||1e-9))*Math.cos(2*Math.PI*Math.random())}
function persona(k){const b=STYLES[k];if(!NOISE)return b;return{w:b.w.map(v=>v?v*Math.exp(gauss()*.5*NOISE):0),tb:b.tb?Math.min(.9,b.tb*Math.exp(gauss()*.4*NOISE)):0,slots:b.slots,react:b.react,wait:b.wait,burst:1+Math.floor(Math.random()*4*NOISE),evo:Math.random()<.3*NOISE?1.5:1}}
const BOTS={};for(const k in STYLES)BOTS[k]=(s,p,st)=>{st.P=st.P||persona(k);bot(s,p,st,st.P)};
function play(a,b,opts={}){const maxT=opts.maxT||1200;H.newGame('net');const G=H.G;
 const st=[{},{}],names=[a,b];let next=[0,.25];
 let samp=0,adv=[0,0],bdmg=[0,0],lastHp=[G.P[0].base.hp,G.P[1].base.hp];
 while(G.ph==='play'&&G.t<maxT){H.step();for(let s=0;s<2;s++){if(G.t>=next[s]){next[s]=G.t+.4+Math.random()*.3;BOTS[names[s]](s,G.P[s],st[s])}if(!st[s].evo1&&G.P[s].stage>0)st[s].evo1=G.t}
  if(G.tick%300===0){const w=[0,1].map(s=>G.P[s].money+G.U.filter(u=>u.s===s&&!u.dying).reduce((a,u)=>a+(u.S.rew||0),0)+G.P[s].base.tur.filter(Boolean).reduce((a,t)=>{const[g,n]=t.k.split('_');return a+H.TPRICE[g][n-1]},0)+G.P[s].stage*1e9*0);
   const L=Math.log((w[0]+50)/(w[1]+50))+1.5*(G.P[0].stage-G.P[1].stage)+2*(G.P[0].base.hp/G.P[0].base.max-G.P[1].base.hp/G.P[1].base.max);
   if(!st.sn)st.sn={lc:0,sg:0,l3:null};const sg=L>.3?1:L<-.3?-1:0;if(sg&&sg!==st.sn.sg){if(st.sn.sg)st.sn.lc++;st.sn.sg=sg}if(st.sn.l3===null&&G.t>=180)st.sn.l3=L}
  if(G.tick%30===0){samp++;for(let s=0;s<2;s++){if(ownFront(s)>1066)adv[s]++;const h=G.P[1-s].base.hp;if(h<lastHp[1-s])bdmg[s]+=lastHp[1-s]-h;lastHp[1-s]=h}}}
 const wl=G.P.map((p,s)=>p.money+G.U.filter(u=>u.s===s&&!u.dying).reduce((a,u)=>a+(u.S.rew||0),0)+p.base.tur.filter(Boolean).reduce((a,t)=>{const[g,n]=t.k.split('_');return a+H.TPRICE[g][n-1]},0));
 const evo=st.map(x=>x.evo1||G.t);
 return{sn:st.sn||{lc:0,l3:null},wl,evo,stat:G.stat,fr:{cross:G.fr?G.fr.cross:0,mid:G.fr?G.fr.mid/Math.max(1,G.fr.n):0},ex:G.P.map(p=>p.exp),win:G.ph==='end'?G.win:-1,t:G.t,stage:G.P.map(p=>p.stage),hp:G.P.map(p=>p.base.hp/p.base.max),adv:adv.map(a=>a/Math.max(1,samp))}}
module.exports={BOTS,play,H,STYLES};
