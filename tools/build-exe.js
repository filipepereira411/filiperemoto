/* ============================================================
   build-exe.js — gera dist/filiperemoto.exe (Windows)
   Empacota web/ dentro de um único executável Node (SEA).
   Requer: node >= 20 e o pacote `postject` (npm i --no-save postject)
   ============================================================ */
"use strict";

const fs = require("fs");
const path = require("path");
const { spawnSync } = require("child_process");

const ROOT = path.join(__dirname, "..");
const WEB = path.join(ROOT, "web");
const BUILD = path.join(ROOT, "build");
const DIST = path.join(ROOT, "dist");

const die = (m) => { console.error("\n✗ " + m); process.exit(1); };
const step = (m) => console.log("\n▶ " + m);

function run(cmd, args) {
  const q = (a) => (/\s|["'&|<>^()]/.test(a) ? '"' + a + '"' : a);
  const r = spawnSync(q(cmd) + " " + args.map(q).join(" "), { shell: true, encoding: "utf8", cwd: ROOT });
  if (r.status !== 0) {
    console.error(r.stdout || "", r.stderr || "");
    die("falhou: " + cmd + " " + args.join(" "));
  }
  return r;
}

/* ---------- 1. juntar a pasta web/ ---------- */
step("embutir web/ no executável");
const files = {};
(function walk(dir) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const abs = path.join(dir, e.name);
    if (e.isDirectory()) { walk(abs); continue; }
    const rel = "/" + path.relative(WEB, abs).split(path.sep).join("/");
    files[rel] = fs.readFileSync(abs).toString("base64");
  }
})(WEB);

const count = Object.keys(files).length;
if (!count) die("a pasta web/ está vazia");
console.log("  " + count + " ficheiros");

/* ---------- 2. escrever o programa ---------- */
step("gerar build/app.js");
fs.rmSync(BUILD, { recursive: true, force: true });
fs.mkdirSync(BUILD, { recursive: true });
fs.mkdirSync(DIST, { recursive: true });

const program = `"use strict";
/* Filipe Remoto — executável autónomo. Gerado por tools/build-exe.js */
const http = require("http");
const os = require("os");
const { exec } = require("child_process");

const FILES = ${JSON.stringify(files)};
const PORT = Number(process.env.PORT || 3000);
const OPEN = process.argv.includes("--open");

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".webmanifest": "application/manifest+json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".webp": "image/webp",
  ".ico": "image/x-icon",
  ".woff2": "font/woff2"
};

function fileFor(urlPath) {
  let p;
  try { p = decodeURIComponent(urlPath.split("?")[0].split("#")[0]); } catch { return null; }
  if (p === "/" || p === "") p = "/index.html";
  if (p.split("/").some((s) => s.startsWith("."))) return null;
  if (!Object.prototype.hasOwnProperty.call(FILES, p)) return "/index.html";
  return p;
}

const server = http.createServer((req, res) => {
  if (req.method !== "GET" && req.method !== "HEAD") {
    res.writeHead(405, { Allow: "GET, HEAD" }); res.end("Método não permitido"); return;
  }
  if (req.url === "/health") {
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ ok: true, uptime: process.uptime() }));
    return;
  }
  const key = fileFor(req.url);
  if (!key) { res.writeHead(403); res.end("Acesso negado"); return; }

  const body = Buffer.from(FILES[key], "base64");
  const ext = key.slice(key.lastIndexOf(".")).toLowerCase();
  res.writeHead(200, {
    "Content-Type": MIME[ext] || "application/octet-stream",
    "Content-Length": body.length,
    "Cache-Control": key.endsWith("sw.js") || key.startsWith("/js/") ? "no-cache" : "public, max-age=300",
    "X-Content-Type-Options": "nosniff",
    "Referrer-Policy": "no-referrer"
  });
  if (req.method === "HEAD") { res.end(); return; }
  res.end(body);
  console.log("  " + (req.method === "GET" ? 200 : 200) + "  " + req.url);
});

server.on("error", (e) => {
  if (e.code === "EADDRINUSE") {
    console.error("\\n✗ Porta " + PORT + " ocupada. Usa: set PORT=8080 & filiperemoto.exe\\n");
    process.exit(1);
  }
  throw e;
});

server.listen(PORT, () => {
  console.log("\\n  Filipe Remoto — Ligação ao Telefone (executável)");
  console.log("  ─────────────────────────────────────────────");
  console.log("  Este PC   : http://localhost:" + PORT);
  for (const list of Object.values(os.networkInterfaces())) {
    for (const net of list || []) {
      if (net.family === "IPv4" && !net.internal) console.log("  Rede local: http://" + net.address + ":" + PORT);
    }
  }
  console.log("\\n  Gera o teu código na página e partilha o link.");
  console.log("  Ctrl+C para parar.\\n");
  if (OPEN && process.platform === "win32") exec('start "" "http://localhost:' + PORT + '"');
});
`;
fs.writeFileSync(path.join(BUILD, "app.js"), program, "utf8");

/* ---------- 3. preparar o blob (SEA) ---------- */
step("preparar o blob do Node (sea-config)");
const seaConfig = {
  main: path.join(BUILD, "app.js"),
  output: path.join(BUILD, "sea-prep.blob"),
  disableExperimentalSEAWarning: true,
};
fs.writeFileSync(path.join(BUILD, "sea-config.json"), JSON.stringify(seaConfig, null, 2));
run(process.execPath, ["--experimental-sea-config", path.join(BUILD, "sea-config.json")]);

/* ---------- 4. copiar o node.exe ---------- */
step("copiar node.exe");
const exe = path.join(DIST, "filiperemoto.exe");
fs.copyFileSync(process.execPath, exe);

/* ---------- 5. injetar o blob ---------- */
step("injetar o blob (postject)");
const postject = path.join(ROOT, "node_modules", "postject", "dist", "cli.js");
if (!fs.existsSync(postject)) die("postject em falta. Corre: npm.cmd install --no-save postject");

const FUSE = "NODE_SEA_FUSE_fce680ab2cc467b6e072b8b5df1996b2";
run(process.execPath, [postject, exe, "NODE_SEA_BLOB", path.join(BUILD, "sea-prep.blob"), "--sentinel-fuse", FUSE]);

const mb = (fs.statSync(exe).size / 1048576).toFixed(1);
console.log(`\n✓ EXE pronto: ${exe}  (${mb} MB)`);
console.log("  Duplo clique, ou: .\\dist\\filiperemoto.exe --open");
console.log("  Nota: não está assinado — o Windows pode mostrar um aviso de segurança na primeira execução.");
