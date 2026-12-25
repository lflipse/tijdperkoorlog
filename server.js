// Tijdperkoorlog: lokale server zonder extra pakketten.
// Start met:  node server.js   (optioneel: PORT=9000 node server.js)
"use strict";
if (parseInt(process.versions.node) < 26) { console.error(`Node.js 26 of nieuwer is nodig, dit is ${process.version}. Download: https://nodejs.org (of: nvm install)`); process.exit(1); }
const http = require("http");
const fs = require("fs");
const path = require("path");
const os = require("os");
const { spawn } = require("child_process");

const PORT = Number(process.env.PORT) || 8000;
const ROOT = __dirname;
const ASSETS = path.join(ROOT, "assets");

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
  if (parts[0] === "assets") {
    const file = path.normalize(path.join(ASSETS, ...parts.slice(1)));
    if (!file.startsWith(ASSETS + path.sep)) { res.writeHead(403); return res.end(); }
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

server.listen(PORT, "0.0.0.0", () => {
  console.log("\nTijdperkoorlog draait!");
  console.log(`  Op deze computer:      http://localhost:${PORT}`);
  for (const ip of lanIPs()) console.log(`  Voor je huisgenoot:    http://${ip}:${PORT}   (zelfde wifi)`);
  console.log("\nStoppen: Ctrl+C\n");
  // open het spel meteen in de standaardbrowser
  const url = `http://localhost:${PORT}`;
  const cmd = process.platform === "darwin" ? ["open", [url]] : process.platform === "win32" ? ["cmd", ["/c", "start", "", url]] : ["xdg-open", [url]];
  try { spawn(cmd[0], cmd[1], { stdio: "ignore", detached: true }).unref(); } catch (e) {}
});
