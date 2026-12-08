"use strict";
/* Teste do executável: arranca dist/filiperemoto.exe e valida /info,
   painel, frames SSE e /input. */
const { spawn } = require("child_process");
const path = require("path");

const ROOT = path.join(__dirname, "..");
const EXE = path.join(ROOT, "dist", "filiperemoto.exe");
const PORT = 3099;
const BASE = `http://127.0.0.1:${PORT}`;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

let fails = 0;
const ok = (m) => console.log("  ok    " + m);
const bad = (m) => { fails++; console.log("  FALHA " + m); };

(async () => {
  const t0 = Date.now();
  const exe = spawn(EXE, ["--port", String(PORT)], { stdio: ["ignore", "pipe", "pipe"], windowsHide: true });
  exe.stdout.on("data", () => {});
  exe.stderr.on("data", (c) => process.stdout.write("  [exe] " + c));

  try {
    let info = null;
    for (let i = 0; i < 40; i++) {
      try {
        const r = await fetch(BASE + "/info");
        if (r.ok) { info = await r.json(); break; }
      } catch { /* a arrancar */ }
      await sleep(300);
    }
    if (!info) { bad("o exe não respondeu a /info"); return; }
    ok(`arrancou em ${Date.now() - t0} ms — ${info.name} · ${info.ip}:${info.port}`);

    for (let i = 0; i < 20 && !info.screen; i++) { await sleep(300); info = await (await fetch(BASE + "/info")).json(); }
    info.screen ? ok(`ecrã ${info.screen} (motor: ${info.engine})`) : bad("sem geometria do ecrã");

    const panel = await fetch(BASE + "/");
    panel.ok ? ok("painel servido") : bad("painel falhou");

    const ac = new AbortController();
    const timer = setTimeout(() => ac.abort(), 5000);
    let frames = 0, bytes = 0;
    try {
      const res = await fetch(BASE + "/stream?fps=6&q=50", { signal: ac.signal });
      const reader = res.body.getReader();
      for (;;) {
        const { value, done } = await reader.read();
        if (done) break;
        bytes += value.length;
        frames += (new TextDecoder().decode(value).match(/event: frame/g) || []).length;
      }
    } catch (e) {
      if (e.name !== "AbortError") bad("stream: " + e.message);
    } finally { clearTimeout(timer); }
    frames > 0 ? ok(`${frames} fotograma(s) em 5 s, ${(bytes / 1024).toFixed(0)} KB`) : bad("sem fotogramas");

    const r = await fetch(BASE + "/input", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ev: "mousemove", x: 20, y: 20 }),
    });
    r.status === 204 ? ok("input aceite") : bad("input recusado: " + r.status);

    const scan = await (await fetch(BASE + "/scan")).json();
    scan.hosts && scan.hosts.length ? ok(`varrimento: ${scan.hosts.length} agente(s)`) : bad("varrimento vazio");
  } finally {
    try { exe.kill(); } catch { /* ignora */ }
  }

  console.log(fails ? `\n${fails} problema(s).` : "\nEXE a funcionar.");
  process.exit(fails ? 1 : 0);
})();
