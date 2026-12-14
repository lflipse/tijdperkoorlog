// round robin: node rr.js <N> <worker i> <workers W>  (paramfile optioneel via env PARAMS)
const {BOTS,play,H}=require('./bots.js');
if(process.env.PARAMS){require('./levers.js').apply(H,JSON.parse(process.env.PARAMS))}
const N=+process.argv[2]||10,wi=+process.argv[3]||0,W=+process.argv[4]||1;
const names=(process.env.BOTSET||Object.keys(BOTS).join(',')).split(',');const res=[];let job=0;
for(const a of names)for(const b of names){if(a>b)continue;for(let i=0;i<N;i++){if((job++)%W!==wi)continue;const sw=i%2;const r=sw?play(b,a):play(a,b);
 let w=r.win;if(sw&&w>=0)w=1-w;const f=x=>sw?[x[1],x[0]]:x;res.push({a,b,w,t:r.t,st:f(r.stage),adv:f(r.adv),hp:f(r.hp),wl:f(r.wl),ex:f(r.ex),evo:f(r.evo),stat:f(r.stat),fr:r.fr,sn:sw?{lc:r.sn.lc,l3:r.sn.l3===null?null:-r.sn.l3}:r.sn})}}
process.stdout.write(JSON.stringify(res));
