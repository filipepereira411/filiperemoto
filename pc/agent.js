/* ============================================================
   agent.js — agente LAN do Filipe Remoto (Windows)
   ------------------------------------------------------------
   Corre no PC a controlar e mostra:
     • a tua IP na rede (ex.: 192.168.1.88:8080)
     • os outros PCs da rede que têm o agente ligado
   Permite ver e controlar o ecrã de qualquer um deles — incluindo
   o teu próprio PC (192.168.1.1 … 192.168.1.254).

   Zero dependências: HTTP nativo + frames por SSE + worker.ps1
   (PowerShell) para capturar o ecrã e injetar rato/teclado.

   Uso:  node pc/agent.js [--open] [--port 8080] [--pin 1234]
   ============================================================ */
"use strict";

const http = require("http");
const os = require("os");
const fs = require("fs");
const path = require("path");
const { spawn, spawnSync, exec } = require("child_process");

const VERSION = "1.1.0";

/* ---------- ficheiros embutidos (versão .exe) ---------- */
const EMB = globalThis.__FR_EMBEDDED__ || null; // { files: {"/index.html": base64}, worker: base64 }

/* ---------- argumentos ---------- */
function argValue(name, fallback) {
  const i = process.argv.indexOf(name);
  return i >= 0 && process.argv[i + 1] ? process.argv[i + 1] : fallback;
}
const PORT = Number(argValue("--port", process.env.FR_PORT || 8080));
const PIN = String(argValue("--pin", process.env.FR_PIN || "")).trim();
const OPEN = process.argv.includes("--open");

/* ---------- IPs deste PC ---------- */
function isPrivate(ip) {
  if (/^10\./.test(ip)) return true;
  if (/^192\.168\./.test(ip)) return true;
  if (/^172\.(1[6-9]|2\d|3[01])\./.test(ip)) return true;
  return false;
}

// 26.x = Radmin VPN, 100.x = Tailscale, 10.x pode ser VPN — tudo serve para chegar ao PC.
function inventory() {
  const out = [];
  const nets = os.networkInterfaces();
  for (const [name, list] of Object.entries(nets)) {
    for (const net of list || []) {
      if (net.family !== "IPv4" || net.internal) continue;
      const vpn = /radmin|tailscale|zerotier|wireguard|vpn|tap|tun/i.test(name) || !isPrivate(net.address);
      out.push({ ip: net.address, adapter: name, kind: vpn ? "vpn" : "lan" });
    }
  }
  // LAN primeiro (para o varrimento), VPN depois
  out.sort((a, b) => (a.kind === b.kind ? 0 : a.kind === "lan" ? -1 : 1));
  return out;
}

const NET = inventory();
const MY_IPS = NET.map((n) => n.ip);
const PRIMARY_IP = (NET.find((n) => n.kind === "lan") || NET[0] || { ip: "127.0.0.1" }).ip;
const SUBNET = PRIMARY_IP.split(".").slice(0, 3).join(".");

/* ---------- motor: frctl.exe (rápido) ou worker.ps1 (recurso) ---------- */
const CACHE_DIR = path.join(process.env.LOCALAPPDATA || os.tmpdir(), "filiperemoto");

function cacheDir() {
  try { fs.mkdirSync(CACHE_DIR, { recursive: true }); } catch { /* ignora */ }
  return CACHE_DIR;
}

function workerPath() {
  if (!EMB) return path.join(__dirname, "worker.ps1");
  const p = path.join(cacheDir(), "worker.ps1");
  fs.writeFileSync(p, Buffer.from(EMB.worker, "base64"));
  return p;
}

/* Compila frctl.cs com o csc do .NET Framework (sem PowerShell, ~2 s, uma vez). */
function compileHelper() {
  const cs = path.join(__dirname, "frctl.cs");
  if (!EMB && !fs.existsSync(cs)) return null;
  const csc = [
    "C:\\Windows\\Microsoft.NET\\Framework64\\v4.0.30319\\csc.exe",
    "C:\\Windows\\Microsoft.NET\\Framework\\v4.0.30319\\csc.exe",
  ].find((p) => fs.existsSync(p));
  if (!csc) return null;

  const out = path.join(cacheDir(), "frctl.exe");
  const r = spawnSync(csc, ["/nologo", "/optimize+", "/r:System.Drawing.dll", "/out:" + out, cs], {
    windowsHide: true,
    encoding: "utf8",
  });
  if (r.status !== 0 || !fs.existsSync(out)) {
    if (process.env.FR_DEBUG) console.error("  [frctl] csc falhou: " + (r.stderr || r.error || "").slice(0, 200));
    return null;
  }
  return out;
}

function helperExe() {
  // 1. versão .exe: binário já vem embutido
  if (EMB && EMB.helper) {
    const target = path.join(cacheDir(), "frctl.exe");
    const buf = Buffer.from(EMB.helper, "base64");
    let same = false;
    try { same = fs.existsSync(target) && fs.statSync(target).size === buf.length; } catch { /* ignora */ }
    if (!same) {
      try { fs.writeFileSync(target, buf); } catch { return null; }
    }
    return target;
  }
  // 2. em desenvolvimento: pc/frctl.exe já compilado (e mais recente que o .cs)
  const local = path.join(__dirname, "frctl.exe");
  const cs = path.join(__dirname, "frctl.cs");
  if (fs.existsSync(local)) {
    try {
      if (!fs.existsSync(cs) || fs.statSync(local).mtimeMs >= fs.statSync(cs).mtimeMs) return local;
    } catch { /* ignora */ }
  }
  // 3. compilar a partir do .cs (csc direto, sem PowerShell)
  return compileHelper();
}

let worker = null;
let workerPing = null;
let engine = "—";          // "frctl" ou "powershell"
let sys = null;            // { x, y, w, h }
let workerBuf = "";
let lastFrame = null;      // { x, y, w, h, b64 }
let captureMs = 0;
let inputMs = 0;
let pendingShot = false;
let lastShotAt = 0;
const streams = new Set(); // respostas SSE ativas
const heldKeys = new Set();

function startWorker() {
  const exe = os.platform() === "win32" ? helperExe() : null;

  if (exe) {
    engine = "frctl";
    worker = spawn(exe, [], { stdio: ["pipe", "pipe", "pipe"], windowsHide: true });
  } else {
    // Recurso: PowerShell. Arranca devagar em algumas máquinas (~20 s), mas funciona.
    engine = "powershell";
    worker = spawn("powershell.exe", [
      "-NoProfile", "-NonInteractive", "-ExecutionPolicy", "Bypass",
      "-File", workerPath(),
    ], { stdio: ["pipe", "pipe", "pipe"], windowsHide: true });
  }

  worker.stdout.setEncoding("utf8");
  if (process.env.FR_DEBUG) console.log("  [motor] " + engine + " pid " + worker.pid);

  worker.stdout.on("data", (chunk) => {
    workerBuf += chunk;
    let i;
    while ((i = workerBuf.indexOf("\n")) >= 0) {
      const line = workerBuf.slice(0, i).replace(/\r/g, "").trim();
      workerBuf = workerBuf.slice(i + 1);
      if (line) onWorkerLine(line);
    }
  });
  worker.stderr.on("data", (c) => {
    const t = String(c).trim();
    if (t) console.error("  [motor] " + t);
  });
  worker.on("error", (e) => {
    console.error("  [motor] não arrancou: " + e.message);
  });

  // ping periódico: mede a latência de entrada (inputMs) e deteta bloqueios
  if (workerPing) clearInterval(workerPing);
  workerPing = setInterval(() => { if (worker) wsend({ op: "ping", ts: Date.now() }); }, 20000);

  worker.on("exit", (code) => {
    console.error(`  [motor] terminou (${code}) — a reiniciar em 2 s`);
    worker = null;
    if (workerPing) { clearInterval(workerPing); workerPing = null; }
    setTimeout(startWorker, 2000);
  });
}

const wsend = (obj) => {
  try { worker && worker.stdin.write(JSON.stringify(obj) + "\n"); } catch { /* stdin fechado */ }
};

function onWorkerLine(line) {
  if (process.env.FR_DEBUG) console.log("  [motor ←] " + line.slice(0, 60));
  const p = line.split(" ");
  if (p[0] === "SIZE" && p.length === 5) {
    sys = { x: +p[1], y: +p[2], w: +p[3], h: +p[4] };
    broadcast("sys", `${sys.x} ${sys.y} ${sys.w} ${sys.h}`);
    console.log(`  ecrã: ${sys.w}×${sys.h} (origem ${sys.x},${sys.y})`);
    return;
  }
  if (p[0] === "FRAME" && p.length === 6) {
    pendingShot = false;
    captureMs = Date.now() - lastShotAt;
    lastFrame = { x: +p[1], y: +p[2], w: +p[3], h: +p[4], b64: p[5] };
    broadcast("frame", `${p[1]} ${p[2]} ${p[3]} ${p[4]} ${p[5]}`);
    return;
  }
  if (p[0] === "PONG" && p.length === 2) { inputMs = Date.now() - Number(p[1]); return; }
  if (p[0] === "ERR") console.error("  [motor] " + line.slice(4));
}

function broadcast(event, data) {
  if (!streams.size) return;
  const payload = `event: ${event}\ndata: ${data}\n\n`;
  for (const res of streams) {
    try { res.write(payload); } catch { streams.delete(res); }
  }
}

/* ciclo de captura: só enquanto houver alguém a ver */
let fps = 6;
let quality = 55;

function frameLoop() {
  setTimeout(() => {
    if (streams.size && sys && !pendingShot) {
      pendingShot = true;
      lastShotAt = Date.now();
      wsend({ op: "shot", q: quality });
    }
    frameLoop();
  }, Math.round(1000 / fps));
}

/* ---------- teclado: event.code → Virtual-Key ---------- */
const VK = {};
for (let i = 0; i < 26; i++) VK["Key" + String.fromCharCode(65 + i)] = 0x41 + i;
for (let i = 0; i <= 9; i++) VK["Digit" + i] = 0x30 + i;
for (let i = 1; i <= 12; i++) VK["F" + i] = 0x70 + (i - 1);
for (let i = 0; i <= 9; i++) VK["Numpad" + i] = 0x60 + i;
Object.assign(VK, {
  Backspace: 0x08, Tab: 0x09, Enter: 0x0d, Pause: 0x13, CapsLock: 0x14, Escape: 0x1b, Space: 0x20,
  PageUp: 0x21, PageDown: 0x22, End: 0x23, Home: 0x24,
  ArrowLeft: 0x25, ArrowUp: 0x26, ArrowRight: 0x27, ArrowDown: 0x28,
  PrintScreen: 0x2c, Insert: 0x2d, Delete: 0x2e,
  MetaLeft: 0x5b, MetaRight: 0x5c, ContextMenu: 0x5d, NumLock: 0x90, ScrollLock: 0x91,
  ShiftLeft: 0xa0, ShiftRight: 0xa1, ControlLeft: 0xa2, ControlRight: 0xa3, AltLeft: 0xa4, AltRight: 0xa5,
  Semicolon: 0xba, Equal: 0xbb, Comma: 0xbc, Minus: 0xbd, Period: 0xbe, Slash: 0xbf,
  Backquote: 0xc0, BracketLeft: 0xdb, Backslash: 0xdc, BracketRight: 0xdd, Quote: 0xde,
  NumpadMultiply: 0x6a, NumpadAdd: 0x6b, NumpadSubtract: 0x6d, NumpadDecimal: 0x6e,
  NumpadDivide: 0x6f, NumpadEnter: 0x0d,
});
const EXT_KEYS = new Set([
  "PageUp", "PageDown", "End", "Home", "ArrowLeft", "ArrowUp", "ArrowRight", "ArrowDown",
  "Insert", "Delete", "PrintScreen", "NumLock", "NumpadDivide", "NumpadEnter", "NumpadDecimal",
]);

function handleInput(m) {
  switch (m.ev) {
    case "mousemove":
      if (!sys) return;
      wsend({ op: "move", x: Math.round(m.x + sys.x), y: Math.round(m.y + sys.y) });
      break;
    case "mousedown": wsend({ op: "down", b: m.b || "left" }); break;
    case "mouseup": wsend({ op: "up", b: m.b || "left" }); break;
    case "wheel": wsend({ op: "wheel", d: Math.sign(m.d || 1) }); break;
    case "keydown": {
      const vk = VK[m.code];
      if (m.ctrl || m.alt || m.meta) {
        if (vk != null) { wsend({ op: "kdown", vk, ext: EXT_KEYS.has(m.code) }); heldKeys.add(m.code); }
      } else if (typeof m.key === "string" && m.key.length === 1) {
        wsend({ op: "type", ch: m.key.codePointAt(0) });
      } else if (vk != null) {
        wsend({ op: "kdown", vk, ext: EXT_KEYS.has(m.code) });
        heldKeys.add(m.code);
      }
      break;
    }
    case "keyup":
      if (heldKeys.has(m.code) && VK[m.code] != null) {
        wsend({ op: "kup", vk: VK[m.code], ext: EXT_KEYS.has(m.code) });
        heldKeys.delete(m.code);
      }
      break;
    case "text": {
      const s = String(m.s || "");
      let i = 0;
      const tick = () => {
        if (i >= s.length) return;
        const cp = s.codePointAt(i);
        wsend({ op: "type", ch: cp });
        i += cp > 0xffff ? 2 : 1;
        setTimeout(tick, 12);
      };
      tick();
      break;
    }
  }
}

/* ---------- painel (ficheiros) ---------- */
const PANEL_DIR = path.join(__dirname, "web");
const MIME = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".ico": "image/x-icon",
};

function panelFile(urlPath) {
  let p;
  try { p = decodeURIComponent(urlPath.split("?")[0]); } catch { return null; }
  if (p === "/" || p === "") p = "/index.html";
  if (p.split("/").some((s) => s.startsWith("."))) return null;
  if (EMB) {
    const b64 = EMB.files[p];
    return b64 ? Buffer.from(b64, "base64") : null;
  }
  const abs = path.join(PANEL_DIR, p);
  if (!abs.startsWith(PANEL_DIR)) return null;
  return fs.existsSync(abs) && fs.statSync(abs).isFile() ? fs.readFileSync(abs) : null;
}

/* ---------- CORS (painel de um PC a controlar outro) ---------- */
function cors(res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type, X-Pin");
  res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
}

function pinOk(req) {
  if (!PIN) return true;
  const sent = req.headers["x-pin"] || new URL(req.url, "http://x").searchParams.get("pin");
  return String(sent || "") === PIN;
}

/* ---------- informação deste PC ---------- */
function info() {
  return {
    app: "filiperemoto-agent",
    version: VERSION,
    name: os.hostname(),
    ip: PRIMARY_IP,
    ips: NET,
    port: PORT,
    pin: !!PIN,
    platform: os.platform(),
    os: `${os.type()} ${os.release()}`,
    cpus: os.cpus().length,
    mem: Math.round((os.totalmem() / 1024 ** 3) * 10) / 10,
    uptime: Math.round(os.uptime()),
    screen: sys ? `${sys.w}×${sys.h}` : null,
    engine,
    captureMs,
    inputMs,
  };
}

/* ---------- varrimento da rede (/24) ---------- */
function probe(ip) {
  return new Promise((resolve) => {
    const req = http.get({ host: ip, port: PORT, path: "/info", timeout: 400 }, (res) => {
      let body = "";
      res.setEncoding("utf8");
      res.on("data", (c) => { body += c; });
      res.on("end", () => {
        if (res.statusCode !== 200) return resolve(null);
        try {
          const j = JSON.parse(body);
          if (j.app !== "filiperemoto-agent") return resolve(null);
          resolve({ ip, name: j.name, os: j.os, screen: j.screen, version: j.version, pin: j.pin });
        } catch { resolve(null); }
      });
    });
    req.on("timeout", () => { req.destroy(); resolve(null); });
    req.on("error", () => resolve(null));
  });
}

async function scan(base) {
  const net = (base || SUBNET).split(".").slice(0, 3).join(".");
  const hosts = [];
  const CONCURRENCY = 40;
  let next = 1;

  async function workerLoop() {
    while (next <= 254) {
      const n = next++;
      const ip = `${net}.${n}`;
      if (ip === PRIMARY_IP) {
        hosts.push({ ip, name: os.hostname(), os: `${os.type()} ${os.release()}`, screen: sys ? `${sys.w}×${sys.h}` : null, version: VERSION, pin: !!PIN, self: true });
        continue;
      }
      const found = await probe(ip);
      if (found) hosts.push(Object.assign(found, { self: false }));
    }
  }

  await Promise.all(Array.from({ length: CONCURRENCY }, workerLoop));
  hosts.sort((a, b) => Number(a.ip.split(".")[3]) - Number(b.ip.split(".")[3]));
  return { subnet: net + ".0/24", scanned: 254, hosts, self: PRIMARY_IP };
}

/* ---------- servidor ---------- */
const server = http.createServer((req, res) => {
  cors(res);
  const u = new URL(req.url, `http://${req.headers.host || "localhost"}`);

  if (req.method === "OPTIONS") { res.writeHead(204); res.end(); return; }

  /* este PC */
  if (u.pathname === "/info") {
    res.writeHead(200, { "Content-Type": "application/json; charset=utf-8" });
    res.end(JSON.stringify(info()));
    return;
  }

  /* descoberta */
  if (u.pathname === "/scan") {
    if (!pinOk(req)) { res.writeHead(401, { "Content-Type": "application/json" }); res.end('{"error":"PIN inválido"}'); return; }
    scan(u.searchParams.get("base")).then((r) => {
      res.writeHead(200, { "Content-Type": "application/json; charset=utf-8" });
      res.end(JSON.stringify(r));
    }).catch((e) => {
      res.writeHead(500, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ error: e.message }));
    });
    return;
  }

  /* frames */
  if (u.pathname === "/stream") {
    if (!pinOk(req)) { res.writeHead(401); res.end("PIN inválido"); return; }
    if (u.searchParams.get("fps")) fps = Math.min(15, Math.max(1, Number(u.searchParams.get("fps")) || 6));
    if (u.searchParams.get("q")) quality = Math.min(90, Math.max(20, Number(u.searchParams.get("q")) || 55));

    res.writeHead(200, {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      "Connection": "keep-alive",
      "X-Accel-Buffering": "no",
    });
    res.write("retry: 1500\n\n");
    streams.add(res);

    if (sys) res.write(`event: sys\ndata: ${sys.x} ${sys.y} ${sys.w} ${sys.h}\n\n`);
    if (lastFrame) res.write(`event: frame\ndata: ${lastFrame.x} ${lastFrame.y} ${lastFrame.w} ${lastFrame.h} ${lastFrame.b64}\n\n`);

    const keepAlive = setInterval(() => {
      try { res.write(": ping\n\n"); } catch { /* ignora */ }
    }, 15000);

    req.on("close", () => { clearInterval(keepAlive); streams.delete(res); });
    return;
  }

  /* passos 4 e 5: input */
  if (u.pathname === "/input" && req.method === "POST") {
    if (!pinOk(req)) { res.writeHead(401); res.end(); return; }
    let body = "";
    req.setEncoding("utf8");
    req.on("data", (c) => {
      body += c;
      if (body.length > 65536) req.destroy();
    });
    req.on("end", () => {
      try {
        const m = JSON.parse(body || "{}");
        if (m.fps) fps = Math.min(15, Math.max(1, Number(m.fps) || 6));
        if (m.q) quality = Math.min(90, Math.max(20, Number(m.q) || 55));
        handleInput(m);
        res.writeHead(204);
        res.end();
      } catch {
        res.writeHead(400); res.end("JSON inválido");
      }
    });
    return;
  }

  /* painel */
  const file = panelFile(u.pathname);
  if (!file) {
    res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
    res.end("Não encontrado");
    return;
  }
  const ext = path.extname(u.pathname === "/" ? "/index.html" : u.pathname).toLowerCase();
  res.writeHead(200, {
    "Content-Type": MIME[ext] || "application/octet-stream",
    "Cache-Control": "no-cache",
  });
  res.end(file);
});

/* ---------- arranque ---------- */
function banner() {
  console.log("\n  Filipe Remoto — agente LAN");
  console.log("  ───────────────────────────────────────────");
  console.log(`  Este PC    : ${os.hostname()}`);
  for (const n of NET) {
    console.log(`  IP         : http://${n.ip}:${PORT}   (${n.adapter}${n.kind === "vpn" ? " · VPN" : ""})`);
  }
  console.log(`  Rede       : ${SUBNET}.1 … ${SUBNET}.254`);
  console.log(`  PIN        : ${PIN ? PIN : "desligado (qualquer PC da rede pode ligar-se)"}`);
  console.log("\n  No painel: «Procurar PCs na rede» lista todos os agentes ligados.");
  console.log("  Fora de casa (Radmin VPN/Tailscale): liga pelo IP da VPN, ex. 26.x.x.x:8080");
  console.log("  Ctrl+C para parar.\n");
}

function startAgent() {
  if (os.platform() !== "win32") {
    console.error("Este agente só funciona no Windows (captura de ecrã e input via PowerShell).");
    process.exit(1);
  }
  startWorker();
  frameLoop();

  server.on("error", (e) => {
    if (e.code === "EADDRINUSE") {
      console.error(`\n✗ A porta ${PORT} já está ocupada. Usa: filiperemoto.exe --port 8081\n`);
      process.exit(1);
    }
    throw e;
  });

  server.listen(PORT, "0.0.0.0", () => {
    banner();
    if (OPEN && process.platform === "win32") exec(`start "" "http://localhost:${PORT}"`);
  });

  process.on("SIGINT", () => {
    try { worker && worker.kill(); } catch { /* ignora */ }
    try { server.close(); } catch { /* ignora */ }
    process.exit(0);
  });
}

if (require.main === module || globalThis.__FR_EXE__) startAgent();

module.exports = { startAgent, scan };
