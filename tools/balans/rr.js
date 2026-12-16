// round robin: node rr.js <N> <worker i> <workers W>  (paramfile optioneel via env PARAMS)
const {BOTS,play,H}=require('./bots.js');
if(process.env.PARAMS){require('./levers.js').apply(H,JSON.parse(process.env.PARAMS))}
const N=+process.argv[2]||10,wi=+process.argv[3]||0,W=+process.argv[4]||1;
function mb(a){return function(){a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
function hs(s){let h=2166136261;for(const c of s)h=Math.imul(h^c.charCodeAt(0),16777619);return h>>>0}
const names=(process.env.BOTSET||Object.keys(BOTS).join(',')).split(',');const res=[];let job=0;
for(const a of names)for(const b of names){if(a>b)continue;for(let i=0;i<N;i++){if((job++)%W!==wi)continue;const sw=i%2;if(!process.env.NOCRN)Math.random=mb(hs(a+'|'+b+'|'+i));const r=sw?play(b,a):play(a,b);
 let w=r.win;if(sw&&w>=0)w=1-w;const f=x=>sw?[x[1],x[0]]:x;res.push({a,b,w,t:r.t,st:f(r.stage),adv:f(r.adv),hp:f(r.hp),wl:f(r.wl),ex:f(r.ex),evo:f(r.evo),stat:f(r.stat),fr:r.fr,pt:{stall:r.pt.stall,maxSt:r.pt.maxSt},endSt:Math.max(...r.endSt),sn:sw?{lc:r.sn.lc,l3:r.sn.l3===null?null:-r.sn.l3}:r.sn})}}
process.stdout.write(JSON.stringify(res));
