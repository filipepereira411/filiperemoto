/* ============================================================
   build-exe.js — gera dist/filiperemoto.exe (agente LAN, Windows)
   Embute pc/agent.js + pc/web/ + pc/worker.ps1 num único
   executável Node (SEA).  Requer: postject (npm i --no-save postject)
   ============================================================ */
"use strict";

const fs = require("fs");
const path = require("path");
const { spawnSync } = require("child_process");

const ROOT = path.join(__dirname, "..");
const PANEL = path.join(ROOT, "pc", "web");
const AGENT = path.join(ROOT, "pc", "agent.js");
const WORKER = path.join(ROOT, "pc", "worker.ps1");
const HELPER_CS = path.join(ROOT, "pc", "frctl.cs");
const HELPER_EXE = path.join(ROOT, "pc", "frctl.exe");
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

/* ---------- 1. compilar o motor de entrada (frctl.exe) ---------- */
step("compilar pc/frctl.exe (captura + entrada)");
if (!fs.existsSync(HELPER_CS)) die("pc/frctl.cs em falta");

const CSC = [
  "C:\\Windows\\Microsoft.NET\\Framework64\\v4.0.30319\\csc.exe",
  "C:\\Windows\\Microsoft.NET\\Framework\\v4.0.30319\\csc.exe",
].find((p) => fs.existsSync(p));
if (!CSC) die("csc.exe do .NET Framework não encontrado");

const csTime = fs.statSync(HELPER_CS).mtimeMs;
const needsBuild = !fs.existsSync(HELPER_EXE) || fs.statSync(HELPER_EXE).mtimeMs < csTime;
if (needsBuild) {
  const r = spawnSync(CSC, ["/nologo", "/optimize+", "/r:System.Drawing.dll", "/out:" + HELPER_EXE, HELPER_CS], {
    windowsHide: true,
    encoding: "utf8",
  });
  if (r.status !== 0) { console.error(r.stdout || "", r.stderr || ""); die("falhou a compilar frctl.cs"); }
  console.log("  compilado: " + (fs.statSync(HELPER_EXE).size / 1024).toFixed(0) + " KB");
} else {
  console.log("  já estava compilado");
}

/* ---------- 2. juntar painel + worker ---------- */
step("embutir pc/web, worker.ps1 e frctl.exe");
if (!fs.existsSync(AGENT)) die("pc/agent.js em falta");
if (!fs.existsSync(WORKER)) die("pc/worker.ps1 em falta");

const files = {};
(function walk(dir) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const abs = path.join(dir, e.name);
    if (e.isDirectory()) { walk(abs); continue; }
    const rel = "/" + path.relative(PANEL, abs).split(path.sep).join("/");
    files[rel] = fs.readFileSync(abs).toString("base64");
  }
})(PANEL);

const count = Object.keys(files).length;
if (!count) die("a pasta pc/web está vazia");
if (!files["/index.html"]) die("pc/web/index.html em falta");
console.log("  " + count + " ficheiro(s) do painel + worker.ps1");

/* ---------- 3. gerar o programa ---------- */
step("gerar build/app.js (agente + painel)");
fs.rmSync(BUILD, { recursive: true, force: true });
fs.mkdirSync(BUILD, { recursive: true });
fs.mkdirSync(DIST, { recursive: true });

const embedded = {
  files,
  worker: fs.readFileSync(WORKER).toString("base64"),
  helper: fs.readFileSync(HELPER_EXE).toString("base64"),
};

const program = `"use strict";
/* Filipe Remoto — agente LAN autónomo. Gerado por tools/build-exe.js */
globalThis.__FR_EMBEDDED__ = ${JSON.stringify(embedded)};
globalThis.__FR_EXE__ = true;
${fs.readFileSync(AGENT, "utf8")}
`;
fs.writeFileSync(path.join(BUILD, "app.js"), program, "utf8");

/* ---------- 4. blob SEA ---------- */
step("preparar o blob do Node (sea-config)");
fs.writeFileSync(path.join(BUILD, "sea-config.json"), JSON.stringify({
  main: path.join(BUILD, "app.js"),
  output: path.join(BUILD, "sea-prep.blob"),
  disableExperimentalSEAWarning: true,
}, null, 2));
run(process.execPath, ["--experimental-sea-config", path.join(BUILD, "sea-config.json")]);

/* ---------- 5. copiar node.exe ---------- */
step("copiar node.exe");
const exe = path.join(DIST, "filiperemoto.exe");
fs.copyFileSync(process.execPath, exe);

/* ---------- 6. injetar blob ---------- */
step("injetar o blob (postject)");
const postject = path.join(ROOT, "node_modules", "postject", "dist", "cli.js");
if (!fs.existsSync(postject)) die("postject em falta. Corre: npm.cmd install --no-save postject");

const FUSE = "NODE_SEA_FUSE_fce680ab2cc467b6e072b8b5df1996b2";
run(process.execPath, [postject, exe, "NODE_SEA_BLOB", path.join(BUILD, "sea-prep.blob"), "--sentinel-fuse", FUSE]);

const mb = (fs.statSync(exe).size / 1048576).toFixed(1);
console.log(`\n✓ EXE pronto: ${exe}  (${mb} MB)`);
console.log("  Correr:  .\\dist\\filiperemoto.exe --open");
console.log("  Opções:  --port 8080   --pin 1234");
console.log("  Nota: não está assinado — o Windows avisa na primeira execução.");
