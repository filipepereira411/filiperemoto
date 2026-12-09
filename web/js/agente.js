/* ============================================================
   agente.js — «partilhar este ecrã» (página web, sem instalar)
   ------------------------------------------------------------
   Esta página abre no PC que vai ser mostrado. Cria/reutiliza a
   sala pessoal (FRRoom) e transmite o ecrã a todos os
   dispositivos que abram o site com o mesmo código — incluindo
   os que se ligam depois de a partilha já ter começado.
   ============================================================ */
(function () {
  "use strict";

  const Room = window.FRRoom;
  const $ = (s) => document.querySelector(s);
  const PREFS = "filiperemoto.prefs.v1";
  const STORE = "filiperemoto.room.v1";

  const APP = {
    code: "",
    link: "",
    pending: null,   // stream escolhido antes de a sala estar aberta
    sharing: false,
  };

  /* ---------------- utilitários ---------------- */
  function siteLink(code) {
    // tem de abrir o site (index), não esta página
    return location.origin + "/#" + encodeURIComponent(code);
  }

  function savedOwnCode() {
    // só reutiliza códigos criados por nós (nunca o de outra pessoa)
    try {
      const s = JSON.parse(localStorage.getItem(STORE) || "null");
      if (!s || !s.host || !s.code) return "";
      return Room.utils.cleanCode(s.code);
    } catch { return ""; }
  }

  function showError(msg) {
    const box = $("#ag-error");
    box.textContent = msg;
    box.hidden = false;
  }
  function clearError() { $("#ag-error").hidden = true; }

  async function copy(text) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      const ta = document.createElement("textarea");
      ta.value = text;
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      let ok = false;
      try { ok = document.execCommand("copy"); } catch { ok = false; }
      ta.remove();
      return ok;
    }
  }

  /* ---------------- desenho ---------------- */
  function status() {
    const text = $("#ag-state-text");
    const dot = $("#ag-dot");
    let label = "pronto";
    let kind = "";

    if (Room.state === "offline") { label = "sem ligação"; kind = "warn"; }
    else if (Room.state === "opening") { label = "a abrir…"; kind = "warn"; }
    else if (APP.sharing) { label = "a partilhar"; kind = "on"; }
    else if (Room.state === "online") { label = "ligado"; kind = "on"; }

    text.textContent = label;
    dot.className = "dot" + (kind ? " " + kind : "");
  }

  function viewers() {
    const n = Room.peersWithPid().length;
    const el = $("#ag-viewers");
    if (APP.sharing) {
      el.textContent = n
        ? "A ver o teu ecrã: " + n + (n === 1 ? " dispositivo" : " dispositivos")
        : "Assim que alguém abrir o link, começa a ver o teu ecrã.";
    } else {
      el.textContent = n
        ? n + (n === 1 ? " dispositivo ligado" : " dispositivos ligados") + " à sala."
        : "Nenhum dispositivo ligado.";
    }
  }

  function render() {
    $("#ag-code").textContent = APP.code || "········";
    $("#ag-link").textContent = APP.link || "—";
    $("#ag-open-site").href = APP.link || "./";

    const label = $("#btn-share-label");
    const icon = $("#share-icon");
    if (APP.sharing) {
      label.textContent = "Parar de partilhar";
      icon.setAttribute("href", "#i-stop");
      $("#ag-overlay").classList.add("hide");
    } else {
      label.textContent = "Partilhar este ecrã";
      icon.setAttribute("href", "#i-screen-on");
      if (!Room.localScreen) $("#ag-overlay").classList.remove("hide");
    }
    $("#btn-stop").hidden = !APP.sharing;
  }

  function setCode(code) {
    APP.code = Room.utils.cleanCode(code) || Room.utils.rndCode();
    APP.link = siteLink(APP.code);
    render();
  }

  /* ---------------- partilha ---------------- */
  async function startShare() {
    clearError();

    if (!window.isSecureContext) {
      showError("O browser só deixa partilhar o ecrã em https:// (ou localhost). Abre https://filiperemoto.vercel.app/agente.html");
      return;
    }
    if (!navigator.mediaDevices || !navigator.mediaDevices.getDisplayMedia) {
      showError("Este browser não permite partilhar o ecrã. Usa Chrome, Edge ou Firefox num computador.");
      return;
    }

    let stream;
    try {
      stream = await navigator.mediaDevices.getDisplayMedia({ video: { frameRate: 12 }, audio: false });
    } catch (e) {
      if (e && (e.name === "NotAllowedError" || e.name === "AbortError")) return; // cancelou
      showError("Não foi possível partilhar: " + ((e && e.message) || e));
      return;
    }

    APP.pending = stream;
    $("#ag-video").srcObject = stream;
    $("#ag-overlay").classList.add("hide");

    if (Room.state === "online") attach();
    else {
      status();
      $("#btn-share").disabled = true;
      $("#ag-hint").textContent = "A abrir a sala…";
      Room.create(APP.code);
    }
  }

  function attach() {
    const stream = APP.pending;
    APP.pending = null;
    $("#btn-share").disabled = false;
    if (!stream) return;
    const track = stream.getVideoTracks()[0];
    if (!track || track.readyState === "ended") { return; } // parou entretanto
    Room.shareScreenStream(stream, []);
  }

  $("#btn-share").addEventListener("click", () => {
    if (APP.sharing) Room.stopScreen();
    else startShare();
  });

  $("#btn-stop").addEventListener("click", () => Room.stopScreen());

  $("#btn-new").addEventListener("click", () => {
    if (APP.sharing && !confirm("Gerar um código novo pára a partilha atual. Continuar?")) return;
    if (APP.sharing) Room.stopScreen();
    APP.pending = null;
    Room.leave();
    setCode(Room.utils.rndCode());
    $("#ag-hint").textContent = "Código novo. Partilha o link outra vez com os outros dispositivos.";
    status();
    viewers();
  });

  $("#btn-copy-code").addEventListener("click", () => copy(APP.code));
  $("#btn-copy-link").addEventListener("click", () => copy(APP.link));

  $("#btn-share-link").addEventListener("click", async () => {
    const data = {
      title: "Filipe Remoto",
      text: "Vê o meu ecrã com este código: " + APP.code,
      url: APP.link,
    };
    if (navigator.share) {
      try { await navigator.share(data); return; } catch { /* cancelado */ }
    }
    copy(APP.link);
  });

  /* ---------------- eventos da sala ---------------- */
  Room.on("state", () => status());

  Room.on("code", () => {
    status();
    if (APP.pending) attach();
  });

  Room.on("devices", () => { viewers(); status(); });

  Room.on("screen-local", ({ stream }) => {
    APP.sharing = !!stream;
    const video = $("#ag-video");

    if (stream) {
      if (video.srcObject !== stream) video.srcObject = stream;
      video.play().catch(() => {});
      $("#ag-overlay-text").textContent = "Estás a partilhar o ecrã.";
      $("#ag-hint").textContent = "A partilha continua enquanto este separador estiver aberto. Podes minimizar a janela.";
    } else {
      video.srcObject = null;
      $("#ag-overlay-text").textContent = "A partilha terminou.";
      $("#ag-hint").textContent = "Carrega em «Partilhar este ecrã» para começar outra vez.";
    }

    render();
    status();
    viewers();
  });

  Room.on("error", (m) => {
    $("#btn-share").disabled = false;
    showError(m);
  });

  Room.on("log", () => { /* a barra de estado desta página já mostra o essencial */ });

  /* ---------------- arranque ---------------- */
  function boot() {
    try {
      const prefs = JSON.parse(localStorage.getItem(PREFS) || "{}");
      const dark = prefs.dark != null ? prefs.dark : window.matchMedia("(prefers-color-scheme: dark)").matches;
      document.documentElement.dataset.theme = dark ? "dark" : "light";
      const meta = document.querySelector('meta[name="theme-color"]');
      if (meta) meta.content = dark ? "#1f1f1f" : "#0f6cbd";
    } catch { /* ignora */ }

    setCode(savedOwnCode() || Room.utils.rndCode());
    status();
    viewers();
  }

  document.addEventListener("DOMContentLoaded", boot);
})();
