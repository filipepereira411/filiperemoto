/* ============================================================
   peer.js — sala pessoal com vários dispositivos
   ------------------------------------------------------------
   O código pessoal identifica uma sala. O primeiro dispositivo
   que gera/abre o código torna-se anfitrião (PeerJS id = sala)
   e reencaminha o tráfego entre todos os outros (estrela).
   Os dispositivos também falam diretamente entre si para
   chamadas (voz) e partilha de ecrã.
   ============================================================ */
(function (global) {
  "use strict";

  const ALPHABET = "0123456789abcdefghjkmnpqrstvwxyz"; // Crockford: sem i, l, o, u
  const PREFIX = "filipe-remoto-";
  const STORE = "filiperemoto.room.v1";
  const PREFIX_KEY = "filiperemoto.mydata.v1";

  /* ---------------- utilidades ---------------- */
  function rndCode() {
    const b = new Uint8Array(8);
    (global.crypto || global.msCrypto).getRandomValues(b);
    let out = "";
    for (let i = 0; i < 8; i++) out += ALPHABET[b[i] % ALPHABET.length];
    return out.slice(0, 4) + "-" + out.slice(4);
  }

  function cleanCode(raw) {
    const s = String(raw || "").toUpperCase().replace(/[^0-9A-Z]/g, "");
    return s.length === 8 ? s.slice(0, 4) + "-" + s.slice(4) : "";
  }

  const peerIdFor = (code) => PREFIX + code.replace("-", "").toLowerCase();

  function randomId(n) {
    const b = new Uint8Array(n || 6);
    (global.crypto || global.msCrypto).getRandomValues(b);
    return Array.from(b, (x) => x.toString(16).padStart(2, "0")).join("");
  }

  function readLocal(key, fallback) {
    try { const v = localStorage.getItem(key); return v == null ? fallback : v; } catch { return fallback; }
  }
  function writeLocal(key, value) {
    try { localStorage.setItem(key, value); } catch { /* modo privado */ }
  }

  function guessKind() {
    const ua = navigator.userAgent;
    if (/Android|iPhone|iPad|iPod|Mobile/i.test(ua)) return "Telemóvel";
    if (/Windows|Macintosh|Linux/i.test(ua)) return "Computador";
    return "Dispositivo";
  }

  /* ---------------- Room ---------------- */
  class Room {
    constructor() {
      this.peer = null;
      this.code = "";
      this.link = "";
      this.deviceId = readLocal(PREFIX_KEY + ".id", "") || randomId(6);
      writeLocal(PREFIX_KEY + ".id", this.deviceId);
      this.name = readLocal(PREFIX_KEY + ".name", "") || guessKind() + " " + this.deviceId.slice(0, 2).toUpperCase();
      this.kind = guessKind();

      this.isHost = false;
      this.state = "idle"; // idle | opening | online | offline
      this.conns = new Map();   // deviceId -> DataConnection (só no anfitrião) / [host] no cliente
      this.hostConn = null;     // cliente -> anfitrião
      this.devices = new Map(); // deviceId -> { id, name, kind, pid, joinedAt }
      this.handlers = new Map();
      this.calls = new Map();   // pid -> MediaConnection (voz)
      this.localScreen = null;
      this.screenCalls = new Map(); // pid -> MediaConnection (ecrã)
      this.sharedPids = new Set();  // pids que já receberam o ecrã
      this.stopping = false;

      this.devices.set(this.deviceId, {
        id: this.deviceId, name: this.name, kind: this.kind, pid: null, joinedAt: Date.now(),
      });
    }

    /* ---- eventos ---- */
    on(evt, fn) {
      if (!this.handlers.has(evt)) this.handlers.set(evt, new Set());
      this.handlers.get(evt).add(fn);
      return () => this.handlers.get(evt).delete(fn);
    }
    emit(evt, data) {
      const set = this.handlers.get(evt);
      if (set) set.forEach((fn) => { try { fn(data); } catch (e) { console.error(e); } });
    }
    log(m) { this.emit("log", m); }
    fail(m) { this.emit("error", m); }

    setState(s) {
      if (this.state === s) return;
      this.state = s;
      this.emit("state", { state: s, code: this.code, link: this.link, isHost: this.isHost });
    }

    setName(name) {
      this.name = String(name || "").trim() || this.name;
      writeLocal(PREFIX_KEY + ".name", this.name);
      const me = this.devices.get(this.deviceId);
      if (me) me.name = this.name;
      this._broadcastPresence();
    }

    buildLink(code) {
      const base = location.origin + location.pathname;
      return base + "#" + encodeURIComponent(code);
    }

    /* ---- criação / entrada ---- */
    create(code) {
      this._teardown();
      this.code = cleanCode(code) || rndCode();
      this.isHost = true;
      this.link = this.buildLink(this.code);
      writeLocal(STORE, JSON.stringify({ code: this.code, host: true }));
      this.setState("opening");
      this._openPeer(peerIdFor(this.code), true);
    }

    join(code) {
      const c = cleanCode(code);
      if (!c) { this.fail("Código inválido. Tem 8 caracteres, por exemplo 7K2M-9QXD."); return; }
      this._teardown();
      this.code = c;
      this.isHost = false;
      this.link = this.buildLink(c);
      writeLocal(STORE, JSON.stringify({ code: c, host: false }));
      this.setState("opening");
      this._openPeer(null, false);
    }

    resume() {
      let saved = null;
      try { saved = JSON.parse(readLocal(STORE, "null")); } catch { /* ignora */ }
      if (!saved || !saved.code) return false;
      if (saved.host) this.create(saved.code);
      else this.join(saved.code);
      return true;
    }

    leave() {
      this._teardown();
      try { localStorage.removeItem(STORE); } catch { /* ignora */ }
      this.code = ""; this.link = ""; this.isHost = false;
      this.setState("idle");
    }

    /* ---- interno ---- */
    _teardown() {
      try { this.conns.forEach((c) => c && c.close && c.close()); } catch { /* ignora */ }
      this.conns.clear();
      if (this.hostConn) { try { this.hostConn.close(); } catch { /* ignora */ } }
      this.hostConn = null;
      try { this.calls.forEach((c) => c && c.close && c.close()); } catch { /* ignora */ }
      this.calls.clear();
      try { this.screenCalls.forEach((c) => c && c.close && c.close()); } catch { /* ignora */ }
      this.screenCalls.clear();
      this.sharedPids.clear();
      if (this.localScreen) {
        this.localScreen.getTracks().forEach((t) => t.stop());
        this.localScreen = null;
      }
      if (this.peer) {
        try { this.peer.destroy(); } catch { /* ignora */ }
        this.peer = null;
      }
      this.devices = new Map([[this.deviceId, { id: this.deviceId, name: this.name, kind: this.kind, pid: null, joinedAt: Date.now() }]]);
    }

    _openPeer(id, host) {
      if (typeof global.Peer !== "function") {
        this.fail("Não foi possível carregar a biblioteca de ligação. Verifica a internet e recarrega.");
        this.setState("offline");
        return;
      }
      let peer;
      try {
        peer = new global.Peer(id, { debug: 1 });
      } catch (e) {
        this.fail("Falha ao iniciar a ligação: " + e.message);
        this.setState("offline");
        return;
      }
      this.peer = peer;

      peer.on("open", (pid) => {
        const me = this.devices.get(this.deviceId);
        if (me) me.pid = pid;
        if (host) {
          this.setState("online");
          this.log("sala criada: " + this.code);
          this.emit("code", { code: this.code, link: this.link, isHost: true });
          this._broadcastPresence();
        } else {
          this._connectToHost();
        }
      });

      peer.on("connection", (conn) => {
        if (host) this._acceptIncoming(conn);
        // um cliente pode receber ligações diretas de outros dispositivos (chamadas)
        else conn.on("open", () => this._wireConn(conn, null));
      });

      peer.on("call", (call) => this._onIncomingCall(call));

      peer.on("error", (err) => {
        const type = err && err.type;
        if (type === "unavailable-id") {
          // código já tem anfitrião: este dispositivo entra como cliente
          this.isHost = false;
          this.log("código já está em uso — a entrar como dispositivo");
          this._openPeer(null, false);
          return;
        }
        if (type === "peer-unavailable") {
          this.fail("Não há ninguém com esse código. Confirma e tenta outra vez.");
          this.setState("offline");
          return;
        }
        if (type === "network" || type === "server-error" || type === "socket-error") {
          this.fail("Servidor de sinalização indisponível. Tenta novamente.");
          this.setState("offline");
          return;
        }
        this.log("erro: " + (err && (err.type || err.message)));
      });

      peer.on("disconnected", () => {
        this.setState("offline");
        try { peer.reconnect(); } catch { /* ignora */ }
      });
    }

    _connectToHost() {
      const target = peerIdFor(this.code);
      this.log("a ligar ao código " + this.code);
      const conn = this.peer.connect(target, { reliable: true });
      this.hostConn = conn;

      conn.on("open", () => {
        this.setState("online");
        this._wireConn(conn, "host");
        conn.send({ t: "hello", id: this.deviceId, name: this.name, kind: this.kind, pid: this.peer.id });
        this.emit("code", { code: this.code, link: this.link, isHost: false });
      });
      conn.on("data", (d) => this._onData(d, conn, "host"));
      conn.on("close", () => this._onConnClosed("host"));
      conn.on("error", () => this._onConnClosed("host"));
    }

    _acceptIncoming(conn) {
      conn.on("open", () => this._wireConn(conn, null));
    }

    _wireConn(conn, role) {
      conn.on("data", (d) => this._onData(d, conn, role));
      conn.on("close", () => this._onConnClosed(conn));
      conn.on("error", () => this._onConnClosed(conn));
    }

    _onConnClosed(connOrRole) {
      if (connOrRole === "host") {
        this.hostConn = null;
        this.devices = new Map([[this.deviceId, this.devices.get(this.deviceId)]]);
        this._broadcastPresence();
        this.setState("offline");
        this.log("perdeste a ligação ao anfitrião");
        return;
      }
      for (const [id, c] of this.conns) {
        if (c === connOrRole) {
          this.conns.delete(id);
          this.devices.delete(id);
          this.emit("left", { id });
        }
      }
      this._broadcastPresence();
    }

    /* ---- presença ---- */
    _broadcastPresence() {
      const list = Array.from(this.devices.values());
      this.emit("devices", list);
      this._fanout({ t: "presence", devices: list });
      this._shareToNewPeers();
    }

    _fanout(obj, exceptId) {
      this.conns.forEach((conn, id) => {
        if (id === exceptId) return;
        if (conn && conn.open) { try { conn.send(obj); } catch { /* ignora */ } }
      });
    }

    /* ---- receção ---- */
    _onData(data, conn, role) {
      if (!data) return;

      // binário = ficheiro (associado ao último "file-start" deste canal)
      if (data instanceof ArrayBuffer || (data && data.byteLength && !data.t)) {
        const meta = (conn._frFile = conn._frFile || null);
        if (meta) {
          const blob = new Blob([data], { type: meta.type || "application/octet-stream" });
          this._storePhoto({ name: meta.name, url: URL.createObjectURL(blob), from: meta.from, ts: Date.now() });
          conn._frFile = null;
        }
        return;
      }
      if (typeof data !== "object") return;

      switch (data.t) {
        case "hello": {
          if (this.isHost) {
            const id = data.id || randomId(6);
            this.conns.set(id, conn);
            this.devices.set(id, { id, name: data.name || "Dispositivo", kind: data.kind || "", pid: data.pid || null, joinedAt: Date.now() });
            conn._deviceId = id;
            conn.send({ t: "welcome", id: this.deviceId, name: this.name, kind: this.kind, pid: this.peer.id, code: this.code });
            this._broadcastPresence();
            this.emit("joined", { id, name: data.name });
          }
          break;
        }
        case "welcome": {
          this.hostConn._deviceId = "host";
          if (data.pid) {
            this.devices.set("host-device", { id: "host-device", name: data.name || "Anfitrião", kind: data.kind || "", pid: data.pid, joinedAt: Date.now() });
          }
          this._broadcastPresence();
          break;
        }
        case "presence": {
          const merged = new Map();
          merged.set(this.deviceId, this.devices.get(this.deviceId));
          (data.devices || []).forEach((d) => { if (d && d.id && d.id !== this.deviceId) merged.set(d.id, d); });
          this.devices = merged;
          this.emit("devices", Array.from(merged.values()));
          this._shareToNewPeers();
          break;
        }
        case "bus": {
          if (this.isHost) {
            // reencaminha para os restantes
            const except = conn._deviceId;
            this._fanout(data, except);
            if (role === "host") { /* não acontece */ }
            this._deliverBus(data);
          } else {
            this._deliverBus(data);
          }
          break;
        }
        case "file-start": {
          conn._frFile = { name: data.name, type: data.type, from: data.from };
          break;
        }
        case "rtc-offer":
        case "rtc-answer":
        case "rtc-bye": {
          // reencaminhamento simples de sinalização entre dispositivos da sala
          const target = this.devices.get(data.to);
          if (this.isHost) {
            const c = this.conns.get(data.to);
            if (c && c.open) c.send(data);
            else if (target && target.pid) this.emit("relay", data);
          } else if (this.hostConn && this.hostConn.open) {
            this.hostConn.send(data);
          }
          this.emit("rtc", data);
          break;
        }
      }
    }

    _deliverBus(data) {
      switch (data.act) {
        case "msg":
          this.emit("message", data);
          break;
        case "file":
          this.emit("file", data);
          if (data.url) this.emit("photo", { name: data.name, url: data.url, from: data.fromName, mine: false, ts: data.ts });
          break;
        case "screen-start":
          this.emit("screen-start", data);
          break;
        case "screen-stop":
          this.emit("screen-stop", data);
          break;
        case "typing":
          this.emit("typing", data);
          break;
      }
      this.emit("bus", data);
    }

    _storePhoto(photo) {
      this.emit("photo", photo);
    }

    /* ---- envio ---- */
    broadcast(act, payload) {
      const data = Object.assign({ t: "bus", act, from: this.deviceId, fromName: this.name, ts: Date.now() }, payload || {});
      if (this.isHost) {
        this._fanout(data);
        this._deliverBus(data);
      } else if (this.hostConn && this.hostConn.open) {
        this.hostConn.send(data);
        this._deliverBus(data); // eco local
      } else {
        this.fail("Sem ligação. Gera um código ou liga-te a um.");
        return false;
      }
      return true;
    }

    sendMessage(text) {
      return this.broadcast("msg", { body: String(text || "") });
    }

    sendFile(file) {
      if (!this.countOthers()) { this.fail("Sem ligação para enviar o ficheiro."); return; }
      if (file.size > 8 * 1024 * 1024) { this.fail("Ficheiro demasiado grande (máx. 8 MB)."); return; }
      const reader = new FileReader();
      reader.onload = () => {
        // vai como data URL dentro do bus: assim o anfitrião reencaminha para todos
        this.broadcast("file", { name: file.name, size: file.size, type: file.type, url: reader.result });
        this.emit("photo", { name: file.name, url: reader.result, mine: true, ts: Date.now() });
      };
      reader.onerror = () => this.fail("Não foi possível ler o ficheiro.");
      reader.readAsDataURL(file);
    }

    _writableConns() {
      const open = (c) => c && c.open;
      if (this.isHost) return Array.from(this.conns.values()).filter(open);
      return open(this.hostConn) ? [this.hostConn] : [];
    }

    countOthers() {
      return Array.from(this.devices.keys()).filter((id) => id !== this.deviceId).length;
    }

    /* ---- chamadas e ecrã ---- */
    peersWithPid() {
      return Array.from(this.devices.values()).filter((d) => d.pid && d.id !== this.deviceId);
    }

    startCall(pid) {
      if (!this.peer) return;
      navigator.mediaDevices.getUserMedia({ audio: true, video: false })
        .then((stream) => {
          const call = this.peer.call(pid, stream, { metadata: { kind: "voice", from: this.name } });
          this.calls.set(pid, call);
          call.on("stream", (remote) => this.emit("call-stream", { stream: remote, pid }));
          call.on("close", () => this.emit("call-ended", { pid }));
          this.emit("call-started", { pid });
        })
        .catch(() => this.fail("Não foi possível aceder ao microfone."));
    }

    shareScreen(pids) {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getDisplayMedia) {
        this.fail("Este dispositivo não permite partilhar o ecrã.");
        return null;
      }
      return navigator.mediaDevices.getDisplayMedia({ video: { frameRate: 12 }, audio: false })
        .then((stream) => this.shareScreenStream(stream, pids))
        .catch(() => null); // utilizador cancelou
    }

    // Recebe um stream já obtido (getDisplayMedia tem de ser chamado num gesto do
    // utilizador; assim a página pode abrir a sala depois de escolher o ecrã).
    shareScreenStream(stream, pids) {
      if (!stream) return null;
      if (this.localScreen) {
        // já há uma partilha a decorrer: não troca a meio
        stream.getTracks().forEach((t) => t.stop());
        return this.localScreen;
      }
      this.localScreen = stream;
      this.sharedPids = new Set();
      const track = stream.getVideoTracks()[0];
      if (track) track.addEventListener("ended", () => this.stopScreen());

      (pids || []).forEach((pid) => this._shareTo(pid));
      this._shareToNewPeers();

      if (this.isHost || (this.hostConn && this.hostConn.open)) this.broadcast("screen-start", {});
      this.emit("screen-local", { stream });
      return stream;
    }

    _shareTo(pid) {
      if (!pid || !this.localScreen || !this.peer) return;
      if (this.sharedPids.has(pid)) return;
      this.sharedPids.add(pid);
      const call = this.peer.call(pid, this.localScreen, { metadata: { kind: "screen", from: this.name } });
      this.screenCalls.set(pid, call);
      const drop = () => { this.screenCalls.delete(pid); this.sharedPids.delete(pid); };
      call.on("close", drop);
      call.on("error", drop);
    }

    // Quem se liga depois do início da partilha também recebe o ecrã.
    _shareToNewPeers() {
      if (!this.localScreen || !this.peer) return;
      this.peersWithPid().forEach((d) => this._shareTo(d.pid));
    }

    stopScreen() {
      if (this.stopping) return; // o evento "ended" pode voltar a chamar aqui
      this.stopping = true;
      try {
        if (this.localScreen) {
          this.localScreen.getTracks().forEach((t) => t.stop());
          this.localScreen = null;
        }
        this.screenCalls.forEach((c) => { try { c.close(); } catch { /* ignora */ } });
        this.screenCalls.clear();
        this.sharedPids.clear();
        if (this.isHost || (this.hostConn && this.hostConn.open)) this.broadcast("screen-stop", {});
        this.emit("screen-local", { stream: null });
      } finally {
        this.stopping = false;
      }
    }

    _onIncomingCall(call) {
      const meta = call.metadata || {};
      if (meta.kind === "voice") {
        this.emit("incoming-call", { call, from: meta.from || "Dispositivo", pid: call.peer });
        return;
      }
      // ecrã partilhado: aceita automaticamente
      call.answer();
      call.on("stream", (stream) => this.emit("screen-remote", { stream, from: meta.from }));
    }

    answerCall(call) {
      navigator.mediaDevices.getUserMedia({ audio: true, video: false })
        .then((stream) => {
          call.answer(stream);
          call.on("stream", (remote) => this.emit("call-stream", { stream: remote, pid: call.peer }));
          call.on("close", () => this.emit("call-ended", {}));
          this.emit("call-started", { pid: call.peer });
        })
        .catch(() => this.fail("Microfone indisponível."));
    }

    rejectCall(call) {
      try { call.close(); } catch { /* ignora */ }
      this.emit("call-ended", {});
    }

    hangup() {
      this.calls.forEach((c) => { try { c.close(); } catch { /* ignora */ } });
      this.calls.clear();
      this.emit("call-ended", {});
    }
  }

  global.FRRoom = new Room();
  global.FRRoom.utils = { rndCode, cleanCode, guessKind };
})(window);
