/* ============================================================
   app.js — interface da sala pessoal (código + link)
   ============================================================ */
(function () {
  "use strict";

  const Room = window.FRRoom;
  const $ = (s) => document.querySelector(s);
  const $$ = (s) => Array.from(document.querySelectorAll(s));

  const APP = {
    tab: "messages",
    code: "",
    link: "",
    isHost: false,
    devices: [],
    messages: [],
    photos: [],
    incomingCall: null,
    remoteScreen: null,
    prefs: { dark: false, sound: true, autojoin: true },
  };

  /* ---------------- preferências ---------------- */
  const PREFS = "filiperemoto.prefs.v1";
  function loadPrefs() {
    try { Object.assign(APP.prefs, JSON.parse(localStorage.getItem(PREFS) || "{}")); } catch { /* ignora */ }
  }
  function savePrefs() {
    try { localStorage.setItem(PREFS, JSON.stringify(APP.prefs)); } catch { /* ignora */ }
  }
  function applyPrefs() {
    document.documentElement.dataset.theme = APP.prefs.dark ? "dark" : "light";
    $("#pref-dark").checked = APP.prefs.dark;
    $("#pref-sound").checked = APP.prefs.sound;
    $("#pref-autojoin").checked = APP.prefs.autojoin;
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.content = APP.prefs.dark ? "#1f1f1f" : "#0f6cbd";
  }

  /* ---------------- utilitários ---------------- */
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  const initials = (n) => {
    const p = String(n || "?").trim().split(/\s+/);
    return ((p[0] || "?")[0] + (p[1] ? p[1][0] : "")).toUpperCase();
  };

  const hhmm = (ts) => new Date(ts || Date.now()).toLocaleTimeString("pt-PT", { hour: "2-digit", minute: "2-digit" });

  function status(text) { $("#sb-left").textContent = text; }

  function err(msg) {
    const box = $("#home-error");
    if (!box) return;
    box.textContent = msg;
    box.hidden = false;
    status(msg);
  }
  function clearErr() { const b = $("#home-error"); if (b) b.hidden = true; }

  async function copy(text) {
    try {
      await navigator.clipboard.writeText(text);
      status("copiado");
      return true;
    } catch {
      const ta = document.createElement("textarea");
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      try { document.execCommand("copy"); status("copiado"); return true; } catch { return false; }
    } finally { /* limpeza abaixo */ }
  }

  function beep() {
    if (!APP.prefs.sound) return;
    try {
      const ac = new (window.AudioContext || window.webkitAudioContext)();
      const o = ac.createOscillator();
      const g = ac.createGain();
      o.frequency.value = 880;
      g.gain.value = 0.04;
      o.connect(g).connect(ac.destination);
      o.start();
      setTimeout(() => { o.stop(); ac.close(); }, 160);
    } catch { /* ignora */ }
  }

  /* ---------------- ecrãs ---------------- */
  function showHome() {
    $("#app").classList.add("hidden");
    $("#home").classList.remove("hidden");
  }
  function showApp() {
    $("#home").classList.add("hidden");
    $("#app").classList.remove("hidden");
    setTab(APP.tab);
  }

  /* ---------------- código + link ---------------- */
  function renderCode() {
    $("#my-code").textContent = APP.code || "·········";
    $("#my-link").textContent = APP.link || "—";
    $("#set-code").textContent = APP.code || "—";
    $("#set-link").textContent = APP.link || "—";
    $("#st-code").textContent = APP.code || "sem código";
    $("#step-generate").hidden = !!APP.code;
    $("#step-share").hidden = !APP.code;
  }

  function renderHostState() {
    const n = Room.countOthers();
    const el = $("#host-state");
    if (!APP.code) return;
    if (Room.state === "offline") el.textContent = "sem ligação ao serviço de sinalização — a tentar de novo…";
    else if (Room.state === "opening") el.textContent = "a abrir o teu código…";
    else el.textContent = n === 0
      ? (APP.isHost ? "à espera que alguém se ligue…" : "ligado ao código, à espera de mais dispositivos")
      : n + (n === 1 ? " dispositivo ligado" : " dispositivos ligados");
  }

  function renderDevices() {
    const others = APP.devices.filter((d) => d.id !== Room.deviceId);
    $("#st-peer").textContent = APP.code ? (others.length ? others.map((d) => d.name).join(", ") : "Só este dispositivo") : "Sem ligação";
    $("#st-detail").textContent = APP.code
      ? (Room.state === "online" ? (APP.isHost ? "anfitrião · " : "ligado · ") + APP.code : "a ligar…")
      : "à espera";
    $("#set-peer").textContent = others.length ? others.map((d) => d.name + " (" + (d.kind || "?") + ")").join(", ") : "—";
    renderHostState();
  }

  Room.on("state", ({ state, code, link, isHost }) => {
    APP.code = code || ""; APP.link = link || ""; APP.isHost = !!isHost;
    const dot = $("#st-dot");
    dot.className = "dot" + (state === "online" ? " on" : state === "opening" || state === "offline" ? " warn" : "");
    $("#set-state").textContent = { idle: "desligado", opening: "a ligar…", online: "ligado", offline: "sem resposta" }[state] || state;
    renderCode();
    renderDevices();
  });

  Room.on("code", () => { renderCode(); renderDevices(); showApp(); });

  Room.on("devices", (list) => { APP.devices = list || []; renderDevices(); });

  Room.on("joined", ({ name }) => { status(name + " ligou-se"); beep(); });

  /* ---------------- mensagens ---------------- */
  Room.on("message", (m) => {
    APP.messages.push({ mine: m.from === Room.deviceId, from: m.fromName || "Dispositivo", body: m.body, ts: m.ts || Date.now() });
    renderMessages();
    if (m.from !== Room.deviceId) beep();
  });

  function renderMessages() {
    const box = $("#bubbles");
    if (!APP.messages.length) {
      box.hidden = true;
      $("#thread-empty").hidden = false;
      $("#composer").hidden = APP.code ? false : true;
      $("#msg-info").textContent = "0 mensagens";
      return;
    }
    box.hidden = false;
    $("#thread-empty").hidden = true;
    $("#composer").hidden = false;
    $("#msg-info").textContent = APP.messages.length + (APP.messages.length === 1 ? " mensagem" : " mensagens");

    box.innerHTML = APP.messages.map((m) => `
      <div class="bubble${m.mine ? " me" : ""}">
        ${m.mine ? "" : `<span class="bubble-from">${esc(m.from)}</span>`}
        ${esc(m.body)}
        <time>${hhmm(m.ts)}</time>
      </div>`).join("");
    box.scrollTop = box.scrollHeight;
  }

  $("#composer").addEventListener("submit", (ev) => {
    ev.preventDefault();
    const text = $("#compose-text").value.trim();
    if (!text) return;
    $("#compose-text").value = "";
    if (Room.sendMessage(text)) status("enviado");
  });

  /* ---------------- ficheiros / fotografias ---------------- */
  Room.on("photo", ({ name, url }) => {
    APP.photos.unshift({ name, url, ts: Date.now() });
    renderPhotos();
    if (APP.tab !== "photos") status("fotografia recebida: " + name);
    beep();
  });

  Room.on("file", (f) => status("a receber " + (f.name || "ficheiro") + "…"));

  function renderPhotos() {
    $("#photo-count").textContent = APP.photos.length + (APP.photos.length === 1 ? " foto" : " fotos");
    $("#gallery").innerHTML = APP.photos.map((p) => `
      <figure class="photo" title="${esc(p.name)}">
        <img src="${esc(p.url)}" alt="${esc(p.name)}" loading="lazy">
        <span>${hhmm(p.ts)}</span>
      </figure>`).join("") || `<p class="muted">Ainda não há fotografias.</p>`;
  }

  function wireFileInput(sel) {
    const input = $(sel);
    if (!input) return;
    input.addEventListener("change", () => {
      const file = input.files && input.files[0];
      if (!file) return;
      Room.sendFile(file);
      if (file.type.startsWith("image/")) {
        APP.photos.unshift({ name: file.name, url: URL.createObjectURL(file), ts: Date.now() });
        renderPhotos();
      }
      input.value = "";
      status("enviado: " + file.name);
    });
  }
  wireFileInput("#file-input");
  wireFileInput("#file-input-2");

  /* ---------------- ecrã ---------------- */
  const video = $("#remote-screen");
  const overlay = $("#overlay");

  Room.on("screen-local", ({ stream }) => {
    if (stream) {
      video.srcObject = stream;
      overlay.classList.add("hide");
      status("a partilhar o teu ecrã");
      $("#btn-stop-screen").hidden = false;
    } else {
      video.srcObject = null;
      overlay.classList.remove("hide");
      $("#overlay-text").textContent = "Já não estás a partilhar o ecrã.";
    }
  });

  Room.on("screen-remote", ({ stream, from }) => {
    video.srcObject = stream;
    video.muted = true;
    overlay.classList.add("hide");
    status("ecrã de " + (from || "outro dispositivo"));
    setTab("screen");
  });

  Room.on("screen-stop", () => {
    if (!Room.localScreen) {
      video.srcObject = null;
      overlay.classList.remove("hide");
      $("#overlay-text").textContent = "Ninguém está a partilhar o ecrã.";
    }
  });

  $("#btn-share-screen").addEventListener("click", () => {
    const pids = Room.peersWithPid().map((d) => d.pid);
    if (!pids.length) { status("não há outros dispositivos ligados"); return; }
    Room.shareScreen(pids);
  });
  $("#btn-stop-screen").addEventListener("click", () => { Room.stopScreen(); $("#btn-stop-screen").hidden = true; });

  /* ---------------- chamadas ---------------- */
  const callState = $("#call-state");
  const audioEl = $("#remote-audio");

  Room.on("incoming-call", ({ call, from }) => {
    APP.incomingCall = call;
    $("#call-offer").hidden = false;
    $("#call-offer").querySelector("strong").textContent = "Chamada de " + from;
    beep();
  });

  Room.on("call-started", () => {
    callState.textContent = "Chamada a decorrer…";
    $("#btn-hangup").hidden = false;
    $("#call-offer").hidden = true;
    $("#btn-call").disabled = true;
  });

  Room.on("call-stream", ({ stream }) => {
    audioEl.srcObject = stream;
    audioEl.play().catch(() => {});
  });

  Room.on("call-ended", () => {
    callState.textContent = "Sem chamada ativa.";
    $("#btn-hangup").hidden = true;
    $("#btn-call").disabled = false;
    $("#call-offer").hidden = true;
    audioEl.srcObject = null;
    APP.incomingCall = null;
  });

  $("#btn-accept").addEventListener("click", () => {
    if (APP.incomingCall) Room.answerCall(APP.incomingCall);
  });
  $("#btn-reject").addEventListener("click", () => {
    if (APP.incomingCall) Room.rejectCall(APP.incomingCall);
    $("#call-offer").hidden = true;
    APP.incomingCall = null;
  });
  $("#btn-hangup").addEventListener("click", () => Room.hangup());

  $("#btn-call").addEventListener("click", () => {
    const peers = Room.peersWithPid();
    if (!peers.length) { status("não há outros dispositivos para chamar"); return; }
    const target = peers.length === 1 ? peers[0] : peers.find((p) => p.id !== "host-device") || peers[0];
    Room.startCall(target.pid);
    callState.textContent = "A chamar " + target.name + "…";
    $("#btn-hangup").hidden = false;
  });

  /* ---------------- separadores ---------------- */
  function setTab(tab) {
    APP.tab = tab;
    $$(".rail-btn").forEach((b) => b.classList.toggle("is-active", b.dataset.tab === tab));
    $$(".panel").forEach((p) => p.classList.toggle("is-active", p.id === "panel-" + tab));
  }
  $$(".rail-btn").forEach((b) => b.addEventListener("click", () => setTab(b.dataset.tab)));

  /* ---------------- ações do código ---------------- */
  function startOwnCode() {
    clearErr();
    Room.create();
    renderCode();
    status("a criar o teu código…");
  }

  $("#btn-generate").addEventListener("click", startOwnCode);

  $("#btn-join").addEventListener("click", () => {
    clearErr();
    const code = $("#in-code").value.trim();
    if (!code) { err("Escreve um código, por exemplo 7K2M-9QXD."); return; }
    Room.join(code);
    status("a ligar a " + code + "…");
  });

  $("#in-code").addEventListener("keydown", (ev) => {
    if (ev.key === "Enter") { ev.preventDefault(); $("#btn-join").click(); }
  });

  // formata enquanto escreve: 4 + 4
  $("#in-code").addEventListener("input", (ev) => {
    const raw = ev.target.value.toUpperCase().replace(/[^0-9A-Z]/g, "").slice(0, 8);
    ev.target.value = raw.length > 4 ? raw.slice(0, 4) + "-" + raw.slice(4) : raw;
  });

  $("#btn-copy-code").addEventListener("click", () => copy(APP.code));
  $("#btn-copy-link").addEventListener("click", () => copy(APP.link));
  $("#btn-copy-all").addEventListener("click", () => copy("Código: " + APP.code + "\nLink: " + APP.link));

  $("#btn-share-link").addEventListener("click", async () => {
    const data = { title: "Filipe Remoto", text: "Liga-te a mim com este código: " + APP.code, url: APP.link };
    if (navigator.share) {
      try { await navigator.share(data); return; } catch { /* cancelado */ }
    }
    copy(APP.link);
  });

  $("#btn-qr").addEventListener("click", () => {
    const wrap = $("#qr-wrap");
    wrap.hidden = !wrap.hidden;
    if (!wrap.hidden) {
      $("#qr-img").src = "https://api.qrserver.com/v1/create-qr-code/?size=240x240&data=" + encodeURIComponent(APP.link);
    }
  });

  $("#st-share").addEventListener("click", () => $("#btn-share-link").click());

  $("#btn-new-code").addEventListener("click", () => {
    if (!confirm("Gerar um código novo desliga os dispositivos ligados. Continuar?")) return;
    startOwnCode();
  });

  $("#btn-back").addEventListener("click", () => {
    Room.leave();
    APP.code = ""; APP.link = "";
    renderCode();
    showHome();
    const h = location.hash.replace("#", "");
    if (h) history.replaceState(null, "", location.pathname);
  });

  Room.on("log", (m) => status(m));
  Room.on("error", (m) => err(m));

  /* ---------------- arranque ---------------- */
  function boot() {
    loadPrefs();
    applyPrefs();
    renderMessages();
    renderPhotos();
    renderCode();

    $("#pref-dark").addEventListener("change", (e) => { APP.prefs.dark = e.target.checked; savePrefs(); applyPrefs(); });
    $("#pref-sound").addEventListener("change", (e) => { APP.prefs.sound = e.target.checked; savePrefs(); });
    $("#pref-autojoin").addEventListener("change", (e) => { APP.prefs.autojoin = e.target.checked; savePrefs(); });

    if (!localStorage.getItem(PREFS) && window.matchMedia("(prefers-color-scheme: dark)").matches) {
      APP.prefs.dark = true; savePrefs(); applyPrefs();
    }

    if ("serviceWorker" in navigator && location.protocol.startsWith("http")) {
      navigator.serviceWorker.register("sw.js").catch(() => {});
    }

    // 1) link pessoal (?/#CODIGO) tem prioridade
    const fromHash = Room.utils.cleanCode(location.hash.replace("#", ""));
    if (fromHash && APP.prefs.autojoin) {
      $("#in-code").value = fromHash;
      Room.join(fromHash);
      status("a ligar ao código partilhado…");
      return;
    }

    // 2) retomar a sala anterior
    if (APP.prefs.autojoin && Room.resume()) {
      status("a retomar o teu código…");
      return;
    }

    showHome();
  }

  document.addEventListener("DOMContentLoaded", boot);
})();
