/* ================= SCHERMEN, LADER EN HOOFDLUS ================= */
M.img_keys=Object.keys(M.img).map(k=>"i:"+k);M.img_idx={};M.img_keys.forEach((k,i)=>M.img_idx[k]=i);
const $=id=>document.getElementById(id),uiEl=$("ui");
let packReady=false,screen="start",diff=0,rules=(()=>{try{return localStorage.getItem("tpk_rules")||"bal"}catch(e){return"bal"}})(),ctf=(()=>{try{return localStorage.getItem("tpk_ctf")==="1"}catch(e){return false}})();
const esc=s=>String(s).replace(/[&<>"']/g,ch=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[ch]));
function overlay(html){uiEl.innerHTML=`<div class="panel">${html}</div>`;uiEl.classList.add("on")}
function hideOverlay(){uiEl.innerHTML="";uiEl.classList.remove("on")}
function viewState(){if(NET.role==="guest")return guestView();return G}
function playing(){if(NET.role==="guest")return!!GV.P&&GV.ph==="play";return!!G&&G.ph==="play"&&screen==="game"}

async function boot(){if(LOCAL){packReady=await serverHasPack();showStart();return}try{packReady=!!(await DB.get("ready"))}catch(e){packReady=false}showStart()}
function showStart(){screen="start";netLeave();G=null;
 if(!packReady&&LOCAL){overlay(`<h1>Tijdperkoorlog</h1><p>Eenmalig: de plaatjes worden klaargezet op de server. Daarna laadt iedereen ze direct, ook je huisgenoot.</p><div class="bar" id="pb"><i></i></div><p class="small" id="pmsg"></p>`);
  const pr=p=>{$("pb").firstChild.style.width=Math.round(p*100)+"%"};
  (async()=>{let idb=null;try{idb=await DB.get("ready")}catch(e){}
   if(idb){try{await uploadFromIDB(pr);return}catch(e){}}
   await loadZip({url:"/assets/"},pr)})().then(()=>{packReady=true;showMenu()}).catch(err=>{$("pmsg").textContent="Dat lukte niet: "+(err&&err.message||err)});return}
 if(!packReady){overlay(`<h1>Tijdperkoorlog</h1><p>Eenmalig: laad de plaatjes en geluiden uit de ZIP van de GitHub-repo. Ze worden alleen op dit apparaat bewaard.</p>
  <p>1. Open <a href="https://github.com/apiotrowski255/age-of-war" target="_blank" rel="noopener">github.com/apiotrowski255/age-of-war</a><br>2. Klik op <b>Code</b> en dan <b>Download ZIP</b><br>3. Kies dat bestand hieronder (niet uitpakken)</p>
  <p class="small">Heeft je computer de ZIP al uitgepakt tot een map? Kies dan die map.</p>
  <div class="row"><button class="btn main" id="pick">Kies ZIP-bestand</button><button class="btn main" id="pickdir">Kies uitgepakte map</button></div><div class="bar" id="pb" hidden><i></i></div><p class="small" id="pmsg"></p>
  <button class="btn" id="nopack">Speel zonder plaatjes</button>`);
  $("pick").onclick=()=>$("zipin").click();$("pickdir").onclick=()=>$("dirin").click();$("nopack").onclick=()=>{packReady="none";showMenu()};return}
 showMenu()}
async function runLoad(src,input){const pb=$("pb"),msg=$("pmsg");pb.hidden=false;$("pick").disabled=true;$("pickdir").disabled=true;msg.textContent="Bezig met inladen. Dit duurt een minuut of twee, laat dit tabblad open.";
 try{await loadZip(src,p=>{pb.firstChild.style.width=Math.round(p*100)+"%"});packReady=true;msg.textContent="Klaar!";setTimeout(showMenu,400)}
 catch(err){msg.textContent="Dat lukte niet: "+(err&&err.message||err);$("pick").disabled=false;$("pickdir").disabled=false}input.value=""}
$("zipin").addEventListener("change",e=>{const f=e.target.files[0];if(f)runLoad({zip:f},e.target)});
$("dirin").addEventListener("change",e=>{const fs=[...e.target.files];if(fs.length)runLoad({files:fs},e.target)});
function showMenu(){screen="menu";netLeave();G=null;AU.menuMusic();
 overlay(`<h1>Tijdperkoorlog</h1><p>Speel tegen de computer of 1v1 online tegen een vriend.</p>
 <div class="row" id="dif">${["Normal","Harder","Impossible"].map((n,i)=>`<button class="btn${i===diff?" sel":""}" data-d="${i}">${n}</button>`).join("")}</div>
 <div class="row" id="rul">${[["orig","Origineel"],["bal","1v1-balans"],["tech","1v1 + school"]].map(([k,n])=>`<button class="btn${k===rules?" sel":""}" data-r="${k}">${n}</button>`).join("")}</div>
 <button class="btn main" id="ai">Speel tegen de computer</button>
 <div class="row"><button class="btn main" id="host">Host online potje</button></div>
 <div class="row"><input type="text" id="code" maxlength="4" placeholder="CODE" aria-label="Code van de host"><button class="btn" id="join">Doe mee</button></div>
 <p class="small" id="nmsg">${ROOM?(LOCAL?"Je huisgenoot opent "+esc(location.origin.replace("localhost",HOSTIP||"localhost"))+" op hetzelfde wifi-netwerk.":""):"Online spelen werkt op de gedeelde pagina in Claude. Je vriend moet toegang tot deze pagina hebben."}</p>
 <div class="row"><button class="btn" id="mute">${AU.muted?"Geluid aan":"Geluid uit"}</button>${packReady===true&&!LOCAL?'<button class="btn" id="repack">Plaatjes opnieuw laden</button>':""}</div>`);
 $("dif").onclick=e=>{const b=e.target.closest("button");if(!b)return;diff=+b.dataset.d;[...$("dif").children].forEach(x=>x.classList.toggle("sel",x===b))};
 $("rul").onclick=e=>{const b=e.target.closest("button");if(!b)return;rules=b.dataset.r;try{localStorage.setItem("tpk_rules",rules)}catch(_){}[...$("rul").children].forEach(x=>x.classList.toggle("sel",x===b))};
 $("ai").onclick=()=>{AU.init();startGame("ai")};
 $("host").onclick=async()=>{AU.init();try{await netHost();showLobby()}catch(err){$("nmsg").textContent=err.message||String(err)}};
 $("join").onclick=async()=>{AU.init();const code=$("code").value.trim().toUpperCase();if(!/^[A-Z]{4}$/.test(code)){$("nmsg").textContent="Vul de code van 4 letters in.";return}
  try{$("nmsg").textContent="Verbinden...";await netJoin(code);showWaitHost()}catch(err){$("nmsg").textContent=err.message||String(err)}};
 $("mute").onclick=()=>{AU.setMuted(!AU.muted);showMenu()};
 const rp=$("repack");if(rp)rp.onclick=async()=>{await DB.clear();packReady=false;A.g={};A.failed={};showStart()};
 $("code").addEventListener("keydown",e=>{if(e.key==="Enter")$("join").click()})}
function showLobby(){screen="lobby";AU.menuMusic();overlay(`<h1>Online potje</h1><p>Geef deze code aan je tegenstander:</p><div class="code">${esc(NET.code)}</div><p class="small">Wachten tot je tegenstander meedoet...</p><button class="btn" id="back">Annuleren</button>`);$("back").onclick=showMenu}
function showWaitHost(){screen="lobby";overlay(`<h1>Verbonden</h1><p>Wachten op het spel van de host (code ${esc(NET.code)})...</p><button class="btn" id="back">Annuleren</button>`);$("back").onclick=showMenu;
 const t0=performance.now();const chk=setInterval(()=>{if(screen!=="lobby"){clearInterval(chk);return}if(NET.snap){clearInterval(chk);enterGuestGame()}else if(performance.now()-t0>15000){clearInterval(chk);$("back").insertAdjacentHTML("beforebegin",'<p class="small">Geen host gevonden met deze code. Controleer de code en of de host nog in de lobby staat.</p>')}},200)}
function onGuestJoined(){NET.gid++;startGame("net")}
function enterGuestGame(){me=1;screen="game";cam.x=576;UI.reset();VIS.fx=[];hideOverlay();preloadForGame();AU.startMusic()}
function onPeerLeft(){if(screen==="game"||screen==="end"){overlay(`<h1>Verbinding weg</h1><p>Je tegenstander heeft het spel verlaten.</p><button class="btn main" id="back">Naar het menu</button>`);$("back").onclick=showMenu;screen="left";if(G)G.ph="end"}}
function startGame(mode){me=0;newGame(mode,diff,rules,false);screen="game";cam.x=576;UI.reset();VIS.fx=[];hideOverlay();preloadForGame();AU.startMusic()}
function preloadForGame(){if(packReady!==true)return;A.preload(A.commonKeys());A.preload(A.unitKeys("cave"));for(const p of M.audio)AU.buffer(p)}
const agesLoaded=new Set(["cave"]);
function ensureAges(V){if(packReady!==true||!V)return;for(const p of V.P){const ag=AGES[p.stage];if(!agesLoaded.has(ag)){agesLoaded.add(ag);A.preload(A.unitKeys(ag))}}}
/* pauze- en uitgangsmenu (knop rechtsonder of Esc) */
function openPause(){if(screen!=="game")return;screen="paused";if(G&&NET.role!=="host"&&G.mode==="ai")G.paused=true;
 const online=NET.role==="host"||NET.role==="guest";
 overlay(`<h1>${online?"Menu":"Pauze"}</h1>${online?'<p class="small">Het spel loopt door zolang je online speelt.</p>':""}${G&&G.ai&&G.ai.bot?'<p class="small">Computer speelt: '+(AINAME[G.ai.style]||G.ai.style)+'</p>':""}
 <button class="btn main" id="resume">Verder spelen</button><div class="vol"><label>Gevecht <input type="range" id="vsfx" min="0" max="100" value="${Math.round(AU.sfxVol*100)}"></label><label>Muziek <input type="range" id="vmus" min="0" max="100" value="${Math.round(AU.musicVol*100)}"></label></div><button class="btn" id="pmute">${AU.muted?"Geluid aan":"Geluid uit"}</button>
 <button class="btn" id="quit">Naar hoofdmenu</button>${online?'<p class="small">Als je naar het hoofdmenu gaat, stopt het potje voor jullie allebei.</p>':""}`);
 $("resume").onclick=closePause;$("vsfx").oninput=e=>AU.setVol("sfx",e.target.value/100);$("vmus").oninput=e=>AU.setVol("mus",e.target.value/100);$("pmute").onclick=()=>{AU.setMuted(!AU.muted);$("pmute").textContent=AU.muted?"Geluid aan":"Geluid uit"};$("quit").onclick=()=>{AU.stopMusic();showMenu()}}
function closePause(){if(screen!=="paused")return;screen="game";if(G)G.paused=false;hideOverlay()}
addEventListener("keydown",e=>{if(e.key==="Escape"){if(screen==="game")openPause();else if(screen==="paused")closePause()}});
document.addEventListener("pointerdown",()=>{AU.init();if(screen==="menu"||screen==="lobby"||screen==="start")AU.menuMusic()},true);
function onGameEnd(w){screen="end";const won=w===me;AU.stopMusic();
 setTimeout(()=>{if(screen!=="end")return;
  const again=NET.role==="guest"?'<p class="small">De host kan een revanche starten.</p>':`<button class="btn main" id="again">${NET.role==="host"?"Revanche":"Play again?"}</button>`;
  overlay(`<h1>${won?"Victory!":"Defeat!"}</h1><p>${won?"Congratulations, you won the war and destroyed your ennemy.":"Maybe you didn't try hard enough?"}</p>${again}<button class="btn" id="menu">Menu</button>`);
  const a=$("again");if(a)a.onclick=()=>{if(NET.role==="host"){NET.gid++;startGame("net")}else startGame("ai")};$("menu").onclick=showMenu},600)}

/* gast: revanche van de host herkennen */
setInterval(()=>{if(NET.role==="guest"&&screen==="end"&&GV.ph==="play"){screen="game";hideOverlay();AU.startMusic()}
 if(NET.role==="guest"&&(screen==="game"||screen==="paused")&&NET.snapAt&&performance.now()-NET.snapAt>6000){overlay(`<h1>Verbinding weg</h1><p>Geen gegevens meer van de host.</p><button class="btn main" id="back">Naar het menu</button>`);$("back").onclick=showMenu;screen="left"}},500);

let last=performance.now(),acc=0;
function frame(now){const dt=Math.min(.1,(now-last)/1000);last=now;
 c.setTransform(DPR*SCL,0,0,DPR*SCL,0,0);c.fillStyle="#000";c.fillRect(0,0,VW,VH);
 if((screen==="game"||screen==="end"||screen==="left"||screen==="paused")&&(G||NET.role==="guest")){
  if(NET.role!=="guest"&&G){if(screen==="game"||(screen==="paused"&&!G.paused)){acc+=dt;let n=0;while(acc>=DT&&n<6){step();if(NET.role==="host")hostSend();acc-=DT;n++}if(n>=6)acc=0}else if(NET.role==="host")hostSend()}
  else guestFrame(dt);
  if(NET.role==="host"&&G&&G.ph==="play"&&(G.tick%30===0))AU.syncTo(G.t);
  if(NET.role==="guest"&&NET.hostTAt&&GV.ph==="play"&&((now/500|0)!==(NET._sy||0))){NET._sy=now/500|0;AU.syncTo(NET.hostT+(now-NET.hostTAt)/1000)}
  const V=viewState();if(V){ensureAges(V);uiFrame(dt,V);tickVisuals(dt);drawWorld(V);drawUI(V)}}
 else drawTitleBg(now);
 requestAnimationFrame(frame)}
function drawTitleBg(now){c.save();c.translate(-(Math.sin(now/9000)*300+500),44);for(const[x,y]of[[-1397,168],[1574,169]]){c.save();c.translate(x,y);c.scale(.5,.5);spr(c,"i:bg",0);c.restore()}c.restore()}
boot();requestAnimationFrame(frame);
