/* ============================================================
   server.js — servidor local do Filipe Remoto
   Node sem dependências. Serve a pasta web/ em http://localhost:3000
   Uso:  node server.js            (porta 3000)
         $env:PORT=8080; node server.js
         node server.js --open     (abre o browser)
   ============================================================ */
"use strict";

const http = require("http");
const fs = require("fs");
const path = require("path");
const os = require("os");
const { exec } = require("child_process");

const PORT = Number(process.env.PORT || 3000);
const ROOT = path.join(__dirname, "web");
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
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".ico": "image/x-icon",
  ".txt": "text/plain; charset=utf-8",
  ".woff2": "font/woff2",
  ".map": "application/json; charset=utf-8",
};

/* ---------- segurança ---------- */
// Bloqueia acesso a ficheiros sensíveis/ocultos e impede sair da pasta web/.
function resolveSafe(urlPath) {
  let p;
  try {
    p = decodeURIComponent(urlPath.split("?")[0].split("#")[0]);
  } catch {
    return null;
  }
  if (p.includes("\0")) return null;
  if (p === "/" || p === "") p = "/index.html";

  // sem ficheiros ocultos (/.git, /.env) nem travessias
  if (p.split("/").some((seg) => seg.startsWith("."))) return null;

  const abs = path.normalize(path.join(ROOT, p));
  const base = path.normalize(ROOT + path.sep);
  if (!abs.startsWith(base)) return null;
  return abs;
}

/* ---------- resposta ---------- */
function send(res, status, body, headers) {
  res.writeHead(status, Object.assign({
    "X-Content-Type-Options": "nosniff",
    "Referrer-Policy": "no-referrer",
    "Cache-Control": "no-cache",
  }, headers || {}));
  if (body) res.end(body);
  else res.end();
}

const server = http.createServer((req, res) => {
  const started = Date.now();

  if (req.method !== "GET" && req.method !== "HEAD") {
    send(res, 405, "Método não permitido", { "Allow": "GET, HEAD" });
    return log(405, req.url, started);
  }

  if (req.url === "/health") {
    send(res, 200, JSON.stringify({ ok: true, uptime: process.uptime() }), { "Content-Type": "application/json" });
    return log(200, req.url, started);
  }

  const file = resolveSafe(req.url);
  if (!file) {
    send(res, 403, "Acesso negado");
    return log(403, req.url, started);
  }

  fs.stat(file, (err, st) => {
    if (err || !st.isFile()) {
      // página única: qualquer caminho desconhecido devolve o index
      const index = path.join(ROOT, "index.html");
      fs.readFile(index, (e2, buf) => {
        if (e2) { send(res, 404, "Não encontrado"); return log(404, req.url, started); }
        send(res, 200, req.method === "HEAD" ? null : buf, {
          "Content-Type": MIME[".html"],
          "Content-Length": buf.length,
        });
        log(200, req.url, started);
      });
      return;
    }

    const type = MIME[path.extname(file).toLowerCase()] || "application/octet-stream";
    res.writeHead(200, {
      "Content-Type": type,
      "Content-Length": st.size,
      "Cache-Control": file.endsWith("sw.js") || file.includes(`${path.sep}js${path.sep}`) ? "no-cache" : "public, max-age=300",
      "X-Content-Type-Options": "nosniff",
      "Referrer-Policy": "no-referrer",
    });
    if (req.method === "HEAD") { res.end(); return log(200, req.url, started); }

    const stream = fs.createReadStream(file);
    stream.on("error", () => { if (!res.headersSent) send(res, 500, "Erro de leitura"); });
    stream.pipe(res);
    stream.on("end", () => log(200, req.url, started));
  });
});

/* ---------- registo ---------- */
function log(status, url, started) {
  const ms = Date.now() - started;
  console.log(`  ${status}  ${String(url).padEnd(38)} ${ms} ms`);
}

/* ---------- arranque ---------- */
function lanAddresses() {
  const out = [];
  for (const list of Object.values(os.networkInterfaces())) {
    for (const net of list || []) {
      if (net.family === "IPv4" && !net.internal) out.push(net.address);
    }
  }
  return out;
}

server.on("error", (err) => {
  if (err.code === "EADDRINUSE") {
    console.error(`\n✗ A porta ${PORT} já está a ser usada. Tenta: $env:PORT=8080; node server.js\n`);
    process.exit(1);
  }
  throw err;
});

server.listen(PORT, () => {
  console.log("\n  Filipe Remoto — servidor local");
  console.log("  ───────────────────────────────");
  console.log(`  Este PC   : http://localhost:${PORT}`);
  lanAddresses().forEach((ip) => console.log(`  Rede local: http://${ip}:${PORT}`));
  console.log("\n  Gera o teu código na página e partilha o link.");
  console.log("  Nota: em http:// de rede local o browser não deixa usar o microfone");
  console.log("        (só em localhost ou https). Usa a página publicada para chamadas.");
  console.log("\n  Ctrl+C para parar.\n");

  if (OPEN && process.platform === "win32") {
    exec(`start "" "http://localhost:${PORT}"`);
  }
});
