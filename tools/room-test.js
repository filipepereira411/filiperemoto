/* Testa web/js/peer.js fora do browser, com PeerJS simulado.
   Verifica a partilha de ecrã, incluindo dispositivos que entram
   depois de a partilha começar.   node tools/room-test.js */
"use strict";

const fs = require("fs");
const path = require("path");
const vm = require("vm");

let faults = 0;
const ok = (m) => console.log("  ok   " + m);
const bad = (m) => { faults++; console.log("  FALHA " + m); };
const check = (cond, m) => (cond ? ok(m) : bad(m));

/* ---------- simulação mínima do browser ---------- */
function makeStream(label) {
  const track = {
    label,
    readyState: "live",
    stopped: false,
    _listeners: [],
    addEventListener(_evt, fn) { this._listeners.push(fn); },
    stop() {
      this.stopped = true;
      this.readyState = "ended";
      this._listeners.forEach((fn) => fn({}));
    },
  };
  return { label, getTracks: () => [track], getVideoTracks: () => [track] };
}

class FakeConn {
  constructor() {
    this.open = false;
    this.handlers = {};
    this.sent = [];
    this.closed = false;
  }
  on(evt, fn) { (this.handlers[evt] = this.handlers[evt] || []).push(fn); return this; }
  emit(evt, data) { (this.handlers[evt] || []).forEach((fn) => fn(data)); }
  send(obj) { this.sent.push(obj); }
  close() { this.closed = true; this.open = false; this.emit("close"); }
}

class FakeCall {
  constructor(pid, stream, opts) {
    this.peer = pid;
    this.stream = stream;
    this.metadata = (opts && opts.metadata) || {};
    this.closed = false;
    this.handlers = {};
  }
  on(evt, fn) { (this.handlers[evt] = this.handlers[evt] || []).push(fn); return this; }
  emit(evt, data) { (this.handlers[evt] || []).forEach((fn) => fn(data)); }
  answer() { this.answered = true; }
  close() { this.closed = true; this.emit("close"); }
}

class FakePeer {
  constructor(id) {
    this.id = id;
    this.handlers = {};
    this.calls = [];
    this.connections = [];
    FakePeer.last = this;
  }
  on(evt, fn) { (this.handlers[evt] = this.handlers[evt] || []).push(fn); return this; }
  emit(evt, data) { (this.handlers[evt] || []).forEach((fn) => fn(data)); }
  connect() { const c = new FakeConn(); this.connections.push(c); return c; }
  call(pid, stream, opts) { const c = new FakeCall(pid, stream, opts); this.calls.push(c); return c; }
  destroy() { this.destroyed = true; }
  reconnect() { this.reconnected = true; }
}

/* ---------- carregar peer.js num contexto isolado ---------- */
const store = new Map();
const sandbox = {
  console,
  Date, JSON, Math, Map, Set, ArrayBuffer, Uint8Array, Blob: class {}, Promise,
  setTimeout, clearTimeout,
  crypto: require("crypto").webcrypto,
  navigator: { userAgent: "Mozilla/5.0 (Windows NT 10.0)", mediaDevices: {} },
  localStorage: {
    getItem: (k) => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => store.set(k, String(v)),
    removeItem: (k) => store.delete(k),
  },
  location: { origin: "https://exemplo.test", pathname: "/" },
  URL: { createObjectURL: () => "blob:x" },
  Peer: FakePeer,
};
sandbox.window = sandbox;

vm.createContext(sandbox);
vm.runInContext(
  fs.readFileSync(path.join(__dirname, "..", "web", "js", "peer.js"), "utf8"),
  sandbox,
  { filename: "peer.js" }
);

const Room = sandbox.FRRoom;
const errors = [];
Room.on("error", (m) => errors.push(m));

/* ---------- 1. abrir a sala ---------- */
Room.create("7K2M-9QXD");
const peer = FakePeer.last;
check(peer && peer.id === "filipe-remoto-7k2m9qxd", "anfitrião abre com o id da sala");
peer.emit("open", peer.id);
check(Room.state === "online", "sala fica online");

/* ---------- 2. um dispositivo liga-se ---------- */
const connA = new FakeConn();
peer.emit("connection", connA);
connA.open = true;
connA.emit("open");
connA.emit("data", { t: "hello", id: "dev-a", name: "Telemóvel", kind: "Telemóvel", pid: "peer-a" });

const devices = Room.peersWithPid().map((d) => d.pid);
check(devices.includes("peer-a"), "dispositivo A aparece com pid");

/* ---------- 3. partilhar o ecrã ---------- */
const shot = makeStream("ecra");
Room.on("screen-local", () => {});
Room.shareScreenStream(shot, Room.peersWithPid().map((d) => d.pid));

const callsTo = (pid) => peer.calls.filter((c) => c.peer === pid && c.metadata.kind === "screen");
check(callsTo("peer-a").length === 1, "A recebe chamada de ecrã");
check(Room.localScreen === shot, "stream local guardado");
check(connA.sent.some((m) => m.t === "bus" && m.act === "screen-start"), "anunciado screen-start");

/* ---------- 4. quem entra depois também recebe ---------- */
const connB = new FakeConn();
peer.emit("connection", connB);
connB.open = true;
connB.emit("open");
connB.emit("data", { t: "hello", id: "dev-b", name: "Portátil", kind: "Computador", pid: "peer-b" });
check(callsTo("peer-b").length === 1, "B (entrou depois) recebe o ecrã");
check(callsTo("peer-a").length === 1, "A não recebe segunda chamada duplicada");

/* ---------- 5. presença repetida não duplica chamadas ---------- */
connB.emit("data", { t: "hello", id: "dev-b", name: "Portátil", kind: "Computador", pid: "peer-b" });
check(callsTo("peer-b").length === 1, "presença repetida não duplica chamadas");

/* ---------- 6. parar ---------- */
Room.stopScreen();
const track = shot.getVideoTracks()[0];
check(track.stopped, "a captura é terminada");
check(peer.calls.every((c) => c.closed), "chamadas de ecrã fechadas");
check(connA.sent.some((m) => m.t === "bus" && m.act === "screen-stop"), "anunciado screen-stop");
check(Room.localScreen === null, "sem stream local");

/* ---------- 7. não troca de ecrã a meio ---------- */
const s1 = makeStream("um");
const s2 = makeStream("dois");
Room.shareScreenStream(s1);
Room.shareScreenStream(s2);
check(Room.localScreen === s1, "mantém a partilha em curso");
check(s2.getVideoTracks()[0].stopped, "descarta o segundo ecrã pedido");

Room.stopScreen();
check(errors.length === 0, "sem erros de sala" + (errors.length ? ": " + errors.join(" | ") : ""));

console.log(faults ? `\n${faults} problema(s).` : "\nTudo em ordem.");
process.exit(faults ? 1 : 0);
