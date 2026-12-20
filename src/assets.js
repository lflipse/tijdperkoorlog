/* ================= ASSETS: opslag, ZIP-lader, runtime ================= */
const PACKV="aow-pack-v1";
const AGES=["cave","knight","medival","miltary","future"];
const UTYPES=["melee","range","tank","super_soldier"];
const SF=.5; // opslagschaal van plaatjes (sprites worden in Godot op 0.5 getekend)
function framePaths(spec){if(typeof spec[0]==="string"&&typeof spec[1]==="number"){const[p,s,n,pad]=spec,o=[];for(let i=0;i<n;i++)o.push(p+String(s+i).padStart(pad,"0")+".png");return o}return spec}

const DB={db:null,
 open(){return this.db?Promise.resolve(this.db):new Promise((res,rej)=>{let r;try{r=indexedDB.open(PACKV,1)}catch(e){rej(e);return}r.onupgradeneeded=()=>r.result.createObjectStore("kv");r.onsuccess=()=>{this.db=r.result;res(this.db)};r.onerror=()=>rej(r.error)})},
 async get(k){const db=await this.open();return new Promise((res,rej)=>{const t=db.transaction("kv").objectStore("kv").get(k);t.onsuccess=()=>res(t.result);t.onerror=()=>rej(t.error)})},
 async put(k,v){const db=await this.open();return new Promise((res,rej)=>{const tx=db.transaction("kv","readwrite");tx.objectStore("kv").put(v,k);tx.oncomplete=()=>res();tx.onerror=()=>rej(tx.error)})},
 async clear(){const db=await this.open();return new Promise((res)=>{const tx=db.transaction("kv","readwrite");tx.objectStore("kv").clear();tx.oncomplete=()=>res()})}};

/* lijst van alle groepen die de lader moet maken */
function packGroups(){const g=[];
 for(const[k,u]of Object.entries(M.units))for(const[a,s]of Object.entries(u.anims))g.push({key:`u:${k}:${a}`,paths:framePaths(s.f),age:k.split("_")[0]});
 for(const[k,t]of Object.entries(M.turrets))for(const[a,s]of Object.entries(t.anims))g.push({key:`t:${k}:${a}`,paths:framePaths(s.f)});
 for(const[k,f]of Object.entries(M.fx))for(const[a,s]of Object.entries(f.anims))g.push({key:`f:${k}`,paths:framePaths(s.f)});
 for(const[k,p]of Object.entries(M.img))g.push({key:`i:${k}`,paths:[p],img:1});
 return g}

/* bron: een ZIP-bestand of een lijst bestanden uit een gekozen map */
async function openSource(src){
 if(src.url){const probe=await fetch(src.url+"ui/coin.png",{method:"HEAD"}).catch(()=>null);if(!probe||!probe.ok)throw new Error("De server kan de plaatjes niet vinden. Start de server opnieuw met: node server.js");
  return p=>({async:async t=>{const r=await fetch(src.url+p.split("/").map(encodeURIComponent).join("/"));if(!r.ok)throw new Error("Niet gevonden: "+p);const b=await r.arrayBuffer();return t==="arraybuffer"?b:new Uint8Array(b)}})}
 if(src.zip){const zip=await JSZip.loadAsync(src.zip);let root=null;zip.forEach(p=>{if(root===null){const i=p.indexOf("age of war sprites/");if(i>=0)root=p.slice(0,i)}});
  if(root===null)throw new Error("In deze ZIP staat geen map 'age of war sprites'. Kies de ZIP van de GitHub-repo.");
  return p=>{const f=zip.file(root+"age of war sprites/"+p);return f?{async:t=>f.async(t)}:null}}
 const map=new Map();for(const f of src.files){const rp=(f.webkitRelativePath||f.name).replace(/\\/g,"/"),i=rp.indexOf("age of war sprites/");if(i>=0)map.set(rp.slice(i+19),f)}
 if(!map.size)throw new Error("In deze map staat geen map 'age of war sprites'. Kies de uitgepakte map van de GitHub-repo (age-of-war-main) of de map 'age of war sprites' zelf.");
 return p=>{const f=map.get(p);return f?{async:async t=>t==="arraybuffer"?f.arrayBuffer():new Uint8Array(await f.arrayBuffer())}:null}}
async function loadZip(src,progress){
 const F=await openSource(src);
 const groups=packGroups(),total=groups.reduce((a,g)=>a+g.paths.length,0)+M.audio.length+1;let done=0;
 const tmp=new OffscreenCanvas(8,8),tc=tmp.getContext("2d",{willReadFrequently:true});
 for(const g of groups){
  const frames=[];
  for(const p of g.paths){const f=F(p);if(!f){frames.push(null);done++;continue}
   let bm;try{bm=await createImageBitmap(new Blob([await f.async("uint8array")],{type:"image/png"}))}catch(e){frames.push(null);done++;continue}
   const small=bm.width<=64&&bm.height<=64&&g.img,sc=small?1:SF,W=Math.max(1,Math.round(bm.width*sc)),H=Math.max(1,Math.round(bm.height*sc));
   tmp.width=W;tmp.height=H;tc.clearRect(0,0,W,H);tc.imageSmoothingQuality="high";tc.drawImage(bm,0,0,W,H);bm.close();
   let x0=0,y0=0,x1=W,y1=H;
   if(!g.img){const d=tc.getImageData(0,0,W,H).data;x0=W;y0=H;x1=0;y1=0;for(let y=0;y<H;y++)for(let x=0;x<W;x++)if(d[(y*W+x)*4+3]>2){if(x<x0)x0=x;if(x>=x1)x1=x+1;if(y<y0)y0=y;if(y>=y1)y1=y+1}if(x1<=x0){x0=0;y0=0;x1=1;y1=1}}
   const cw=x1-x0,ch=y1-y0,cut=new OffscreenCanvas(cw,ch);cut.getContext("2d").drawImage(tmp,x0,y0,cw,ch,0,0,cw,ch);
   frames.push({c:cut,ox:x0,oy:y0,W,H,sc});done++;if(done%25===0)progress(done/total)}
  // pak frames in een atlas
  const MAXW=4096;let x=0,y=0,rowH=0,aw=1;const fr=[];
  for(const f of frames){if(!f){fr.push(null);continue}if(x+f.c.width>MAXW){x=0;y+=rowH+1;rowH=0}fr.push([x,y,f.c.width,f.c.height,f.ox,f.oy,f.W,f.H]);x+=f.c.width+1;rowH=Math.max(rowH,f.c.height);aw=Math.max(aw,x)}
  const ah=Math.max(1,y+rowH),atl=new OffscreenCanvas(Math.max(1,aw),ah),ac=atl.getContext("2d");
  frames.forEach((f,i)=>{if(f)ac.drawImage(f.c,fr[i][0],fr[i][1])});
  const blob=await atl.convertToBlob({type:"image/webp",quality:.92});
  const rec={blob,fr,sc:frames.find(Boolean)?.sc||SF};if(LOCAL)await uploadGroup(g.key,rec);else await DB.put(g.key,rec);
 }
 if(!LOCAL)for(const p of M.audio){const f=F(p);if(f){try{await DB.put("a:"+p,await f.async("arraybuffer"))}catch(e){}}done++;progress(done/total)}
 if(LOCAL)await fetch("/pack/ready",{method:"POST",body:"1"});else await DB.put("ready",{t:Date.now()});progress(1)}
/* centrale opslag op de lokale server: één keer klaarzetten, daarna laadt iedereen het kant-en-klaar */
function packId(key){return btoa(unescape(encodeURIComponent(key))).replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/,"")}
async function uploadGroup(key,rec){const id=packId(key);const r1=await fetch(`/pack/${id}.webp`,{method:"POST",body:rec.blob});const r2=await fetch(`/pack/${id}.json`,{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({fr:rec.fr,sc:rec.sc})});if(!r1.ok||!r2.ok)throw new Error("Opslaan op de server mislukt")}
async function serverHasPack(){try{const r=await fetch("/pack/ready",{cache:"no-store"});return r.ok}catch(e){return false}}
async function uploadFromIDB(progress){const gs=packGroups();let i=0;for(const g of gs){const rec=await DB.get(g.key);if(!rec)throw new Error("Lokale kopie onvolledig");await uploadGroup(g.key,rec);progress(++i/gs.length)}await fetch("/pack/ready",{method:"POST",body:"1"})}

/* runtime cache */
const A={g:{},pending:{},failed:{},
 get(key){const v=this.g[key];if(v)return v;if(!this.pending[key]&&!this.failed[key])this.load(key);return null},
 async load(key){this.pending[key]=1;try{if(LOCAL){const id=packId(key),[mr,ir]=await Promise.all([fetch(`/pack/${id}.json`),fetch(`/pack/${id}.webp`)]);if(!mr.ok||!ir.ok){this.failed[key]=1;return}const meta=await mr.json(),img=await createImageBitmap(await ir.blob());this.g[key]={img,fr:meta.fr,sc:meta.sc};return}
  const r=await DB.get(key);if(!r){this.failed[key]=1;return}const img=await createImageBitmap(r.blob);this.g[key]={img,fr:r.fr,sc:r.sc}}catch(e){this.failed[key]=1}finally{delete this.pending[key]}},
 async preload(keys){await Promise.all(keys.map(k=>this.g[k]?0:this.load(k)))},
 unitKeys(age){return Object.entries(M.units).filter(([k])=>k.startsWith(age+"_")).flatMap(([k,u])=>Object.keys(u.anims).map(a=>`u:${k}:${a}`))},
 commonKeys(){return[...Object.keys(M.img).map(k=>"i:"+k),...Object.entries(M.turrets).flatMap(([k,t])=>Object.keys(t.anims).map(a=>`t:${k}:${a}`)),...Object.keys(M.fx).map(k=>"f:"+k)]}};

/* tekent frame i gecentreerd zoals Godot (centered=true) in de lokale ruimte van de node (al vertaald/geschaald door de aanroeper) */
/* getinte kopie van een spritevel: "grey" voor barbaren, "mil" (sepia) voor militie; werkt ook in browsers zonder canvas-filter */
let SPRTINT=null;
function tintImg(a,mode){a.tint=a.tint||{};if(a.tint[mode]!==undefined)return a.tint[mode];a.tint[mode]=null;try{const w=a.img.naturalWidth||a.img.width,h=a.img.naturalHeight||a.img.height,cv=document.createElement("canvas");cv.width=w;cv.height=h;const x=cv.getContext("2d");x.drawImage(a.img,0,0);const im=x.getImageData(0,0,w,h),p=im.data;
 for(let i=0;i<p.length;i+=4){const r=p[i],g=p[i+1],b=p[i+2];if(mode==="grey"){const l=(r*.3+g*.59+b*.11)*.85;p[i]=p[i+1]=p[i+2]=l}else{p[i]=Math.min(255,r*.393+g*.769+b*.189);p[i+1]=Math.min(255,r*.349+g*.686+b*.168);p[i+2]=r*.272+g*.534+b*.131}}
 x.putImageData(im,0,0);a.tint[mode]=cv}catch(e){}return a.tint[mode]}
function spr(c,key,i,flip=false,offx=0,offy=0){const a=A.get(key);if(!a)return false;const f=a.fr[Math.max(0,Math.min(i,a.fr.length-1))];if(!f)return false;
 const k=1/a.sc,W=f[6]*k,H=f[7]*k,x=offx-W/2,y=offy-H/2,dx=x+f[4]*k,dy=y+f[5]*k,dw=f[2]*k,dh=f[3]*k;
 const img=SPRTINT&&tintImg(a,SPRTINT)||a.img;
 if(flip){c.save();c.translate(2*x+W,0);c.scale(-1,1);c.drawImage(img,f[0],f[1],f[2],f[3],dx,dy,dw,dh);c.restore()}else c.drawImage(img,f[0],f[1],f[2],f[3],dx,dy,dw,dh);return true}
function nFrames(key){const a=A.get(key);return a?a.fr.length:0}
function imgSize(key){const a=A.get(key);if(!a)return null;const f=a.fr[0];return f?[f[6]/a.sc,f[7]/a.sc]:null}

/* ================= GELUID ================= */
const AU={ctx:null,buf:{},muted:false,music:null,musicVol:.5,sfxVol:1,
 init(){if(!this.ctx){try{this.ctx=new (window.AudioContext||window.webkitAudioContext)();this.master=this.ctx.createGain();this.master.connect(this.ctx.destination);this.sfx=this.ctx.createGain();this.sfx.gain.value=this.sfxVol;this.sfx.connect(this.master);this.mus=this.ctx.createGain();this.mus.gain.value=this.musicVol;this.mus.connect(this.master)}catch(e){}}this.ctx&&this.ctx.resume()},
 bp:{},buffer(p){if(this.bp[p])return this.bp[p];this.buf[p]=null;this.bp[p]=(async()=>{try{const ab=LOCAL?await fetch("/assets/"+p.split("/").map(encodeURIComponent).join("/")).then(r=>r.ok?r.arrayBuffer():null):await DB.get("a:"+p);if(ab&&this.ctx)this.buf[p]=await this.ctx.decodeAudioData(ab.slice(0))}catch(e){}if(!this.buf[p]&&!this.ctx)delete this.bp[p];return this.buf[p]})();return this.bp[p]},
 dur(p){const b=this.buf[p];if(b===undefined)this.buffer(p);return b?b.duration:1},
 play(p,x,opt={}){if(!this.ctx||this.muted||!p)return null;const b=this.buf[p];if(b===undefined){this.buffer(p);return null}if(!b)return null;
  const s=this.ctx.createBufferSource();s.buffer=b;if(opt.pitch)s.playbackRate.value=opt.pitch;const g=this.ctx.createGain();let vol=opt.vol??1;
  if(x!==undefined&&x!==null){const d=Math.abs(x-listenerX());vol*=Math.max(0,1-d/2000);const pn=this.ctx.createStereoPanner?this.ctx.createStereoPanner():null;if(pn){pn.pan.value=Math.max(-1,Math.min(1,(x-listenerX())/1152));g.connect(pn);pn.connect(this.sfx)}else g.connect(this.sfx)}else g.connect(this.sfx);
  g.gain.value=vol;s.connect(g);s.start();return s},
 track:null,want:null,
 async playTrack(name,getBuf,at=0){this.want=name;if(!this.ctx||this.track===name)return;const b=await getBuf();if(!b||this.want!==name||this.track===name)return;this.stopMusic();this.want=name;this.startSrc(b,at);this.track=name},
 startSrc(b,at){const s=this.ctx.createBufferSource();s.buffer=b;s.loop=true;s.connect(this.mus);const off=((at%b.duration)+b.duration)%b.duration;s.start(0,off);this.music=s;this.t0=this.ctx.currentTime-off},
 musicPos(){if(!this.music||!this.ctx)return null;const d=this.music.buffer.duration;return((this.ctx.currentTime-this.t0)%d+d)%d},
 /* zet de spelmuziek gelijk met de speltijd van de host (online), zodat twee laptops synchroon klinken */
 syncTo(t){if(this.track!=="game"||!this.music||!this.ctx)return;const d=this.music.buffer.duration,want=((t%d)+d)%d,cur=this.musicPos();let diff=Math.abs(cur-want);diff=Math.min(diff,d-diff);
  if(diff>.08){const b=this.music.buffer;try{this.music.stop()}catch(e){}this.startSrc(b,want)}},
 startMusic(){return this.playTrack("game",()=>this.buffer("audio/music/Glorious Morning.mp3"))},
 menuMusic(){if(!LOCAL){this.stopMusic();return}return this.playTrack("menu",async()=>{if(this.buf.__theme!==undefined)return this.buf.__theme;this.buf.__theme=null;try{const r=await fetch("/music/theme.mp3");if(r.ok&&this.ctx)this.buf.__theme=await this.ctx.decodeAudioData(await r.arrayBuffer())}catch(e){}return this.buf.__theme})},
 stopMusic(){this.want=null;if(this.music){try{this.music.stop()}catch(e){}this.music=null}this.track=null},
 setVol(kind,v){v=Math.max(0,Math.min(1,v));if(kind==="sfx"){this.sfxVol=v;if(this.sfx)this.sfx.gain.value=v}else{this.musicVol=v;if(this.mus)this.mus.gain.value=v}try{localStorage.setItem("aow_vol",JSON.stringify([this.sfxVol,this.musicVol]))}catch(e){}},
 setMuted(m){this.muted=m;if(this.master)this.master.gain.value=m?0:1}};
try{const v=JSON.parse(localStorage.getItem("aow_vol")||"null");if(v){AU.sfxVol=v[0];AU.musicVol=v[1]}}catch(e){}
