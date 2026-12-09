/* Verificação sem browser: referências do DOM, ficheiros do service worker
   e consistência entre separadores e painéis.  node tools/selftest.js  */
"use strict";

const fs = require("fs");
const path = require("path");

const root = path.join(__dirname, "..", "web");
const read = (p) => fs.readFileSync(path.join(root, p), "utf8");

let faults = 0;
const ok = (m) => console.log("  ok   " + m);
const bad = (m) => { faults++; console.log("  FALHA " + m); };

/* ---------- 1. ids usados no JS existem no HTML ---------- */
const html = read("index.html");
const ids = new Set([...html.matchAll(/\bid="([^"]+)"/g)].map((m) => m[1]));

for (const file of ["js/app.js", "js/peer.js"]) {
  const src = read(file);
  const used = new Set([...src.matchAll(/\$\("#([A-Za-z0-9_-]+)"\)/g)].map((m) => m[1]));
  for (const id of used) {
    if (ids.has(id)) ok(`${file}: #${id}`);
    else bad(`${file}: #${id} não existe no HTML`);
  }
}

/* ---------- 1b. página do agente (partilhar este ecrã) ---------- */
const agHtml = read("agente.html");
const agIds = new Set([...agHtml.matchAll(/\bid="([^"]+)"/g)].map((m) => m[1]));
const agSrc = read("js/agente.js");
for (const id of new Set([...agSrc.matchAll(/\$\("#([A-Za-z0-9_-]+)"\)/g)].map((m) => m[1]))) {
  if (agIds.has(id)) ok(`js/agente.js: #${id}`);
  else bad(`js/agente.js: #${id} não existe em agente.html`);
}
// símbolos do sprite usados pela página
for (const m of agHtml.matchAll(/(?:href)="(#[A-Za-z0-9_-]+)"/g)) {
  if (agIds.has(m[1].slice(1))) ok(`agente.html: símbolo ${m[1]}`);
  else bad(`agente.html: símbolo ${m[1]} não definido`);
}

/* ---------- 2. separadores <-> painéis ---------- */
const tabs = [...html.matchAll(/data-tab="([^"]+)"/g)].map((m) => m[1]);
for (const t of tabs) {
  if (ids.has("panel-" + t)) ok(`separador ${t} tem painel`);
  else bad(`separador ${t} sem painel #panel-${t}`);
}

/* ---------- 3. ficheiros em cache pelo service worker ---------- */
const sw = read("sw.js");
const shell = [...sw.matchAll(/"([^"]+)",?/g)]
  .map((m) => m[1])
  .filter((s) => /^(index\.html|css\/|js\/|vendor\/|icons\/|manifest)/.test(s));

for (const f of shell) {
  if (fs.existsSync(path.join(root, f))) ok("sw: " + f);
  else bad("sw: ficheiro em falta " + f);
}

/* ---------- 4. assets referenciados pelo HTML ---------- */
for (const [name, src] of [["index.html", html], ["agente.html", agHtml]]) {
  for (const m of src.matchAll(/(?:src|href)="([^"#:]+)"/g)) {
    const ref = m[1];
    if (ref === "./" || ref.startsWith("//")) continue;
    if (fs.existsSync(path.join(root, ref))) ok(`${name}: ${ref}`);
    else bad(`${name}: referência quebrada ${ref}`);
  }
}

/* ---------- 5. sintaxe dos scripts ---------- */
for (const f of ["js/app.js", "js/peer.js", "js/agente.js", "sw.js"]) {
  try {
    new Function(read(f).replace(/^\s*\(function \(global\)/, "(function (global)"));
    ok("sintaxe: " + f);
  } catch (e) {
    bad("sintaxe: " + f + " — " + e.message);
  }
}

console.log(faults ? `\n${faults} problema(s).` : "\nTudo em ordem.");
process.exit(faults ? 1 : 0);
