// p: {terr, baseGold, baseXp, cost:{'cave_tank':mult,...}, hp:{...}, tpr:{'knight_3':mult}}
module.exports={apply(H,p){
 if(p.rew)for(const u of Object.values(H.M.units))u.rew=Math.round(u.rew*p.rew);
 Object.assign(H.BAL,{terr:p.terr||0,baseGold:p.baseGold||0,baseXp:p.baseXp||0,defRew:p.defRew??1,atkRew:p.atkRew??1,spcd:p.spcd??1,siegeT:p.siegeT||0,siegeR:p.siegeR||120,war:p.war||0,wave:p.wave||0,sdT:p.sdT||0,sdRate:p.sdRate||0,var:p.var||0,crit:p.crit||0,inc:p.inc||0,bhp:p.bhp??1,train:p.train??1,spdmg:p.spdmg??1,m0:p.m0??175,ctr:p.ctr||null,combo:p.combo||0,comboR:p.comboR||220,spdm:p.spdm??1,spst:p.spst||[1,1,1,1,1],rewst:p.rewst||[1,1,1,1,1]});
 Object.assign(H.BAL,{bord:p.bord||0,bs:p.bs??1,fT:p.fT??2,fR:p.fR??250,tinc:p.tinc||0,spLand:p.spLand||0,spDeath:p.spDeath||0,turLand:p.turLand||0,tup:p.tup||0,locGold:p.locGold??1,bounty:p.bounty||0,rwPos:p.rwPos||0,tct:p.tct||[1,1,1],bdm:p.bdm||[1,1,1],spcd:p.spcd??1,spRes:p.spRes??1,spAct:p.spAct||0});
 for(const k of['schZone','schBuild','rgExtra','barb','barbT','barbN','barbDmg','barbSpd','rBt','schMax','schStep','rCostUp','tech','schCost','schRate','rCost','rBonus','rMax','supc','lastB','gmarg','gran','grInc','grDecay','akCost','akStep','akMax','trade','havCost','dual','fd0','g0','fBase','fUp','fuCost','fuMax','fCapD','gUp','guCost','guMax','fFull','farm','fCost','fInc','fMax','fStep','fDis','bk','bkCost','bkMax','killRew'])if(p[k]!==undefined)H.BAL[k]=p[k];
 if(p.xpn)for(let i=0;i<4;i++)H.XPN[i]=Math.round(H.XPN[i]*p.xpn);
 for(const[k,m]of Object.entries(p.cost||{})){const[ag,t]=k.split('_');const i=['melee','range','tank'].indexOf(t);H.UCOST[ag][i]=Math.round(H.UCOST[ag][i]*m);H.M.units[k].rew=Math.round(H.M.units[k].rew*m)}
 for(const[k,m]of Object.entries(p.hp||{})){H.M.units[k].hp=Math.round(H.M.units[k].hp*m)}
 for(const[k,m]of Object.entries(p.dmg||{})){H.M.units[k].dmg=Math.round(H.M.units[k].dmg*m)}
 if(p.tp)for(const ag in H.TPRICE)H.TPRICE[ag]=H.TPRICE[ag].map(v=>Math.round(v*p.tp));
 if(p.td)for(const t of Object.values(H.M.turrets))t.dmg=Math.max(1,Math.round(t.dmg*p.td));
 if(p.uhp)for(const u of Object.values(H.M.units))u.hp=Math.round(u.hp*p.uhp);
 for(const[k,m]of Object.entries(p.tpr||{})){const[ag,n]=k.split('_');H.TPRICE[ag][n-1]=Math.round(H.TPRICE[ag][n-1]*m)}
 for(const[k,m]of Object.entries(p.tdmg||{})){H.M.turrets[k].dmg=Math.round(H.M.turrets[k].dmg*m)}
}};
