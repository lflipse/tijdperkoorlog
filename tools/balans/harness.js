// Draait de echte spelregels (sim.js) zonder browser.
const fs=require('fs');
global.M=JSON.parse(fs.readFileSync(require('path').join(__dirname,'../../src/manifest.json'),'utf8'));
const pre=`const AGES=["cave","knight","medival","miltary","future"];const UTYPES=["melee","range","tank","super_soldier"];
function framePaths(spec){if(typeof spec[0]==="string"&&typeof spec[1]==="number"){const[p,s,n,pad]=spec,o=[];for(let i=0;i<n;i++)o.push(p+String(s+i).padStart(pad,"0")+".png");return o}return spec}
function applyEv(){}
`;
const src=pre+fs.readFileSync(require('path').join(__dirname,'../../src/sim.js'),'utf8')+`
module.exports={BAL,get G(){return G},set G(v){G=v},newGame,step,CMD,spawnUnit,placeTurret,AGES,UTYPES,UCOST,TPRICE,SLOTPRICE,XPN,BASEMAX,DT,unitCol,M,ownLand,MIRROR};`;
const m={exports:{}};new Function('module','require',src)(m,require);
module.exports=m.exports;
