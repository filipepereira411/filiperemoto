/* Teste do agente sem browser:
   1. arranca pc/agent.js numa porta de teste
   2. espera pela geometria do ecrã (worker PowerShell)
   3. lê frames em SSE durante alguns segundos
   4. corre o varrimento da rede
   node tools/agent-test.js
*/
"use strict";

const { spawn } = require("child_process");
const path = require("path");

const PORT = 8199;
const BASE = `http://127.0.0.1:${PORT}`;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

let fails = 0;
const ok = (m) => console.log("  ok    " + m);
const bad = (m) => { fails++; console.log("  FALHA " + m); };

async function main() {
  const agent = spawn(process.execPath, [path.join(__dirname, "..", "pc", "agent.js"), "--port", String(PORT)], {
    stdio: ["ignore", "pipe", "pipe"],
  });
  agent.stdout.on("data", () => {});
  agent.stderr.on("data", (c) => process.stdout.write("  [agente] " + c));

  try {
    // 1. /info
    let info = null;
    for (let i = 0; i < 30; i++) {
      try {
        info = await (await fetch(BASE + "/info")).json();
        if (info && info.app === "filiperemoto-agent") break;
      } catch { /* ainda não arrancou */ }
      await sleep(300);
    }
    if (!info) { bad("agente não respondeu a /info"); return; }
    ok(`info: ${info.name} · ${info.ip}:${info.port}`);
    (info.ips || []).forEach((n) => ok(`ip: ${n.ip} (${n.adapter}, ${n.kind})`));

    // 2. painel
    const panel = await fetch(BASE + "/");
    panel.ok ? ok("painel servido") : bad("painel não serviu");

    // 3. ecrã (worker PowerShell)
    for (let i = 0; i < 40; i++) {
      info = await (await fetch(BASE + "/info")).json();
      if (info.screen) break;
      await sleep(500);
    }
    info.screen ? ok("ecrã: " + info.screen) : bad("worker não reportou o tamanho do ecrã");

    // 4. frames SSE
    const ac = new AbortController();
    const timer = setTimeout(() => ac.abort(), 6000);
    let bytes = 0, frames = 0, sys = 0;
    try {
      const res = await fetch(BASE + "/stream?fps=5&q=50", { signal: ac.signal });
      const reader = res.body.getReader();
      const dec = new TextDecoder();
      let buf = "";
      for (;;) {
        const { value, done } = await reader.read();
        if (done) break;
        bytes += value.length;
        buf += dec.decode(value, { stream: true });
        frames += (buf.match(/event: frame/g) || []).length;
        sys += (buf.match(/event: sys/g) || []).length;
        buf = buf.slice(-64);
      }
    } catch (e) {
      if (e.name !== "AbortError") bad("stream: " + e.message);
    } finally {
      clearTimeout(timer);
    }
    frames > 0 ? ok(`stream: ${frames} fotograma(s), ${(bytes / 1024).toFixed(0)} KB`) : bad("nenhum fotograma recebido");
    sys > 0 ? ok("geometria recebida pelo stream") : bad("sem evento de geometria");

    // 5. input (sem efeitos visíveis: mover o cursor para a posição atual)
    const r = await fetch(BASE + "/input", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ev: "mousemove", x: 10, y: 10 }),
    });
    r.status === 204 ? ok("input aceite") : bad("input recusado: HTTP " + r.status);

    // 6. varrimento
    const t0 = Date.now();
    const scan = await (await fetch(BASE + "/scan")).json();
    ok(`varredura ${scan.subnet}: ${scan.hosts.length} agente(s) em ${Date.now() - t0} ms`);
    scan.hosts.forEach((h) => console.log(`        ${h.ip}  ${h.name}${h.self ? "  (este PC)" : ""}`));
    if (!scan.hosts.length) bad("o próprio PC devia aparecer no varrimento");
  } finally {
    try { agent.kill(); } catch { /* ignora */ }
  }

  console.log(fails ? `\n${fails} problema(s).` : "\nAgente a funcionar.");
  process.exit(fails ? 1 : 0);
}

main().catch((e) => { console.error(e); process.exit(1); });
