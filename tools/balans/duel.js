// veldduels: gelijk goudbudget, geen torens, wie houdt de meeste waarde over?
const H=require('./harness.js');
const COMPS={M:[0],R:[1],T:[2],MR:[0,1],MT:[0,2],RT:[1,2],MRT:[0,1,2],MMR:[0,0,1]};
function duel(age,ca,cb,budget){H.newGame('net');const G=H.G;const rs=H.BAL.rewst;H.BAL.rewst=[0,0,0,0,0];
 for(let s=0;s<2;s++){const p=G.P[s];p.stage=age;p.money=budget;p.base.hp=p.base.max=1e9}
 const seq=[COMPS[ca],COMPS[cb]],idx=[0,0];let t0=0;
 while(G.t<150){H.step();
  for(let s=0;s<2;s++){const p=G.P[s];if(p.queue.length<5){const q=seq[s],ty=q[idx[s]%q.length];if(p.money>=H.UCOST[H.AGES[age]][ty]){if(H.CMD.unit(s,ty)===true)idx[s]++}else{/*kan niet: probeer goedkoopste in comp*/const ok=q.some(i=>p.money>=H.UCOST[H.AGES[age]][i]);if(!ok)p.done=1}}}
  const alive=[0,1].map(s=>G.U.filter(u=>u.s===s&&!u.dying));
  if(G.P[0].done&&G.P[1].done&&G.P[0].queue.length===0&&G.P[1].queue.length===0&&(alive[0].length===0||alive[1].length===0))break}
 const val=s=>G.U.filter(u=>u.s===s&&!u.dying).reduce((a,u)=>a+H.UCOST[H.AGES[age]][Math.min(2,u.ty)]*u.hp/u.max,0)+G.P[s].money;
 H.BAL.rewst=rs;return (val(0)-val(1))/budget}
function table(age,budget,comps=Object.keys(COMPS)){const out={};for(const a of comps){out[a]={};for(const b of comps){if(a===b){out[a][b]=0;continue}out[a][b]=+(((duel(age,a,b,budget)-duel(age,b,a,budget))/2).toFixed(2))}}return out}
module.exports={duel,table,COMPS};
if(require.main===module){const L=require('./levers.js');if(process.env.PARAMS)L.apply(H,JSON.parse(process.env.PARAMS));
 const age=+process.argv[2]||0,bud=+process.argv[3]||[600,3000,8000,40000,120000][age];const T=table(age,bud,(process.env.C||'M,R,T,MR,MT,MRT').split(','));
 const ks=Object.keys(T);console.log('age',age,'budget',bud);console.log('     '+ks.map(k=>k.padStart(6)).join(''));for(const a of ks)console.log(a.padEnd(5)+ks.map(b=>(T[a][b]*100).toFixed(0).padStart(6)).join(''))}
