// Tijdperkoorlog: lokale server zonder extra pakketten.
// Start met:  node server.js   (optioneel: PORT=9000 node server.js)
"use strict";
const http = require("http");
const https = require("https");
const fs = require("fs");
const path = require("path");
const os = require("os");
const { spawnSync } = require("child_process");

const PORT = Number(process.env.PORT) || 8000;
const ROOT = __dirname;
const REPO_DIR = path.join(ROOT, "age-of-war");
const ASSETS = path.join(REPO_DIR, "age of war sprites");
const PACK = path.join(ROOT, "pack");
const REPO_GIT = "https://github.com/apiotrowski255/age-of-war.git";
const REPO_ZIP = "https://codeload.github.com/apiotrowski255/age-of-war/zip/refs/heads/main";

/* ---------- plaatjes en geluiden ophalen (eenmalig) ---------- */
function have(cmd, args) {
  try { return spawnSync(cmd, args, { stdio: "ignore", shell: process.platform === "win32" }).status === 0; }
  catch (e) { return false; }
}
function download(url, dest, redirects = 5) {
  return new Promise((resolve, reject) => {
    https.get(url, { headers: { "User-Agent": "tijdperkoorlog" } }, res => {
      if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location && redirects > 0) {
        res.resume();
        return resolve(download(new URL(res.headers.location, url).toString(), dest, redirects - 1));
      }
      if (res.statusCode !== 200) { res.resume(); return reject(new Error("Download mislukt: HTTP " + res.statusCode)); }
      const total = Number(res.headers["content-length"]) || 0;
      let got = 0, lastPct = -1;
      const out = fs.createWriteStream(dest);
      res.on("data", ch => {
        got += ch.length;
        const mb = (got / 1048576).toFixed(0);
        const pct = total ? Math.floor(got / total * 100) : -1;
        if (pct !== lastPct || !total) { lastPct = pct; process.stdout.write(`\r  gedownload: ${mb} MB${total ? " (" + pct + "%)" : ""}   `); }
      });
      res.pipe(out);
      out.on("finish", () => { process.stdout.write("\n"); out.close(resolve); });
      out.on("error", reject);
    }).on("error", reject);
  });
}
async function ensureAssets() {
  if (fs.existsSync(path.join(ASSETS, "ui", "coin.png"))) return;
  console.log("De plaatjes en geluiden staan er nog niet. Ze worden nu eenmalig opgehaald van GitHub (ongeveer 130 MB).");
  if (have("git", ["--version"])) {
    console.log("  via git clone...");
    const r = spawnSync("git", ["clone", "--depth", "1", REPO_GIT, REPO_DIR], { stdio: "inherit" });
    if (r.status === 0 && fs.existsSync(ASSETS)) return;
    console.log("  git clone lukte niet, ik probeer het als ZIP.");
  }
  const zip = path.join(ROOT, "age-of-war.zip");
  await download(REPO_ZIP, zip);
  console.log("  uitpakken...");
  const tmp = path.join(ROOT, "_uitpakken");
  fs.mkdirSync(tmp, { recursive: true });
  let ok = false;
  if (process.platform === "win32") {
    ok = spawnSync("tar", ["-xf", zip, "-C", tmp], { stdio: "inherit" }).status === 0
      || spawnSync("powershell", ["-NoProfile", "-Command", `Expand-Archive -Force -LiteralPath '${zip}' -DestinationPath '${tmp}'`], { stdio: "inherit" }).status === 0;
  } else {
    ok = (have("unzip", ["-v"]) && spawnSync("unzip", ["-q", "-o", zip, "-d", tmp], { stdio: "inherit" }).status === 0)
      || spawnSync("tar", ["-xf", zip, "-C", tmp], { stdio: "inherit" }).status === 0;
  }
  if (!ok) throw new Error("Uitpakken mislukt. Pak age-of-war.zip zelf uit en hernoem de map naar 'age-of-war' in deze map.");
  const inner = fs.readdirSync(tmp).map(n => path.join(tmp, n)).find(p => fs.existsSync(path.join(p, "age of war sprites")));
  if (!inner) throw new Error("In de ZIP staat geen map 'age of war sprites'.");
  fs.renameSync(inner, REPO_DIR);
  fs.rmSync(tmp, { recursive: true, force: true });
  fs.rmSync(zip, { force: true });
}

/* ---------- multiplayer-kamers (presence via POST, updates via Server-Sent Events) ---------- */
const rooms = new Map(); // naam -> Map(peerId -> {p, res})
function roomOf(name) { if (!rooms.has(name)) rooms.set(name, new Map()); return rooms.get(name); }
function broadcast(name) {
  const r = rooms.get(name); if (!r) return;
  const msg = "data: " + JSON.stringify([...r].map(([id, v]) => ({ id, p: v.p }))) + "\n\n";
  for (const v of r.values()) if (v.res) v.res.write(msg);
  if (r.size === 0) rooms.delete(name);
}
function validName(s) { return /^[a-z0-9][a-z0-9_.-]{0,47}$/.test(s); }
function validPeer(s) { return /^[a-z0-9]{1,16}$/.test(s); }

/* ---------- http ---------- */
const TYPES = { ".webp": "image/webp", ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".png": "image/png", ".mp3": "audio/mpeg", ".json": "application/json", ".ttf": "font/ttf" };
function lanIPs() {
  return Object.values(os.networkInterfaces()).flat().filter(i => i && i.family === "IPv4" && !i.internal).map(i => i.address);
}
function serveFile(res, file) {
  fs.stat(file, (err, st) => {
    if (err || !st.isFile()) { res.writeHead(404); return res.end("niet gevonden"); }
    res.writeHead(200, { "Content-Type": TYPES[path.extname(file).toLowerCase()] || "application/octet-stream", "Content-Length": st.size, "Cache-Control": file.endsWith(".html") ? "no-store" : "public, max-age=3600" });
    fs.createReadStream(file).pipe(res);
  });
}
const server = http.createServer((req, res) => {
  let url;
  try { url = new URL(req.url, "http://x"); } catch (e) { res.writeHead(400); return res.end(); }
  const parts = url.pathname.split("/").filter(Boolean).map(decodeURIComponent);

  if (url.pathname === "/" || url.pathname === "/index.html") return serveFile(res, path.join(ROOT, "index.html"));
  if (url.pathname === "/hostip.js") {
    res.writeHead(200, { "Content-Type": "text/javascript", "Cache-Control": "no-store" });
    return res.end("window.__HOSTIP=" + JSON.stringify(lanIPs()[0] || "") + ";");
  }
  if (url.pathname === "/music/theme.mp3") return serveFile(res, path.join(ROOT, "music", "theme.mp3"));
  // centrale cache met kant-en-klare plaatjes (wordt één keer door de eerste browser gemaakt)
  if (parts[0] === "pack" && parts.length === 2) {
    const m = /^(ready|[A-Za-z0-9_-]{1,300}\.(json|webp))$/.exec(parts[1]);
    if (!m) { res.writeHead(400); return res.end(); }
    const file = path.join(PACK, parts[1]);
    if (req.method === "GET" || req.method === "HEAD") {
      if (parts[1] === "ready") { res.writeHead(fs.existsSync(file) ? 200 : 404, { "Cache-Control": "no-store" }); return res.end(); }
      return serveFile(res, file);
    }
    if (req.method === "POST") {
      const chunks = []; let size = 0, tooBig = false;
      req.on("data", ch => { size += ch.length; if (size > 60 * 1048576) { tooBig = true; req.destroy(); } else chunks.push(ch); });
      req.on("end", () => {
        if (tooBig) return;
        fs.mkdirSync(PACK, { recursive: true });
        fs.writeFile(file, Buffer.concat(chunks), err => { res.writeHead(err ? 500 : 204); res.end(); });
      });
      return;
    }
  }
  if (parts[0] === "assets") {
    const file = path.normalize(path.join(ASSETS, ...parts.slice(1)));
    if (!file.startsWith(ASSETS + path.sep)) { res.writeHead(403); return res.end(); }
    if (req.method === "HEAD") { return fs.stat(file, (e, st) => { res.writeHead(e || !st.isFile() ? 404 : 200); res.end(); }); }
    return serveFile(res, file);
  }
  if (parts[0] === "room" && parts.length >= 3 && validName(parts[1]) && validPeer(parts[2])) {
    const name = parts[1], peer = parts[2], r = roomOf(name);
    if (parts[3] === "events" && req.method === "GET") {
      res.writeHead(200, { "Content-Type": "text/event-stream", "Cache-Control": "no-store", "Connection": "keep-alive" });
      res.write("retry: 1000\n\n");
      const v = r.get(peer) || { p: {} }; v.res = res; r.set(peer, v);
      broadcast(name);
      const ping = setInterval(() => res.write(": ping\n\n"), 15000);
      req.on("close", () => { clearInterval(ping); const cur = r.get(peer); if (cur && cur.res === res) { r.delete(peer); broadcast(name); } });
      return;
    }
    if (req.method === "POST") {
      let body = "", tooBig = false;
      req.on("data", ch => { body += ch; if (body.length > 16384) { tooBig = true; req.destroy(); } });
      req.on("end", () => {
        if (tooBig) return;
        let p; try { p = JSON.parse(body); } catch (e) { res.writeHead(400); return res.end(); }
        if (!p || typeof p !== "object" || Array.isArray(p)) { res.writeHead(400); return res.end(); }
        const v = r.get(peer) || { p: {} }; v.p = p; r.set(peer, v);
        res.writeHead(204); res.end();
        broadcast(name);
      });
      return;
    }
    if (req.method === "DELETE") { r.delete(peer); broadcast(name); res.writeHead(204); return res.end(); }
  }
  res.writeHead(404); res.end("niet gevonden");
});

ensureAssets().then(() => {
  server.listen(PORT, "0.0.0.0", () => {
    console.log("\nTijdperkoorlog draait!");
    console.log(`  Op deze computer:      http://localhost:${PORT}`);
    for (const ip of lanIPs()) console.log(`  Voor je huisgenoot:    http://${ip}:${PORT}   (zelfde wifi)`);
    console.log("\nStoppen: Ctrl+C\n");
    // open het spel meteen in de standaardbrowser
    const url = `http://localhost:${PORT}`;
    const cmd = process.platform === "darwin" ? ["open", [url]] : process.platform === "win32" ? ["cmd", ["/c", "start", "", url]] : ["xdg-open", [url]];
    try { require("child_process").spawn(cmd[0], cmd[1], { stdio: "ignore", detached: true }).unref(); } catch (e) {}
  });
}).catch(err => { console.error("\nFout: " + err.message); process.exit(1); });
