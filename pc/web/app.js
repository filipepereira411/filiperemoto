/* app.js — painel do agente LAN */
(function () {
  "use strict";

  const $ = (s) => document.querySelector(s);
  const $$ = (s) => Array.from(document.querySelectorAll(s));

  const S = {
    info: null,
    sys: null,        // { x, y, w, h }
    target: null,     // "http://192.168.1.99:8080"
    es: null,
    pin: "",
    controlling: false,
    scanning: false,
    waitTimer: null,
    hintSet: false,
  };

  const setStatus = (t) => { $("#status").textContent = t; };
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  /* ---------------- este PC ---------------- */
  async function loadInfo() {
    try {
      const r = await fetch("/info", { cache: "no-store" });
      const j = await r.json();
      S.info = j;
      S.pin = j.pin ? (localStorage.getItem("fr.pin") || "") : "";
      renderInfo();
    } catch {
      setStatus("não foi possível ler a informação do agente");
    }
  }

  function renderInfo() {
    const j = S.info;
    if (!j) return;
    $("#me-name").textContent = j.name;
    $("#me-os").textContent = j.os + " · " + j.cpus + " núcleos · " + j.mem + " GB";
    $("#me-screen").textContent = j.screen || "a ler…";
    $("#me-subnet").textContent = (j.ip || "").split(".").slice(0, 3).join(".") + ".1 … .254";
    const sub = (j.ip || "").split(".").slice(0, 3).join(".");
    if (!S.hintSet && sub) {
      S.hintSet = true;
      $("#scan-hint").textContent = `Varre ${sub}.1 até ${sub}.254 à procura de agentes ligados.`;
    }
    $("#me-url").textContent = "http://" + j.ip + ":" + j.port;

    const list = (j.ips || []).filter((n) => n.ip !== j.ip);
    $("#me-ips").innerHTML = list.length
      ? "Também neste PC: " + list.map((n) =>
          `<span class="mono">${esc(n.ip)}</span> <span class="muted">(${esc(n.adapter)}${n.kind === "vpn" ? " · VPN" : ""})</span>`
        ).join(" · ")
      : "";
    $("#hdr-host").textContent = j.name + " · " + j.ip + ":" + j.port +
      (j.engine && j.engine !== "—" ? " · " + j.engine : "");
    $("#hdr-screen").textContent = j.screen || "a preparar…";
    const pin = $("#hdr-pin");
    pin.textContent = j.pin ? "PIN ativo" : "PIN desligado";
    pin.className = "chip mono" + (j.pin ? " on" : "");
  }

  $("#btn-copy").addEventListener("click", async () => {
    const url = $("#me-url").textContent;
    try { await navigator.clipboard.writeText(url); setStatus("endereço copiado"); }
    catch { setStatus(url); }
  });

  /* ---------------- varrimento ---------------- */
  $("#btn-scan").addEventListener("click", async () => {
    if (S.scanning) return;
    S.scanning = true;
    const btn = $("#btn-scan");
    btn.disabled = true;
    btn.textContent = "A procurar… (1-3 s)";
    $("#scan-hint").textContent = "A varrer a rede (1 a 254)…";
    setStatus("a varrer a rede");

    try {
      const r = await fetch("/scan", { cache: "no-store" });
      const j = await r.json();
      renderHosts(j.hosts || []);
      $("#scan-hint").textContent = `${(j.hosts || []).length} agente(s) encontrado(s) em ${j.subnet}`;
      setStatus("varrimento concluído");
    } catch (e) {
      $("#scan-hint").textContent = "Falhou o varrimento: " + e.message;
      setStatus("falhou o varrimento");
    } finally {
      S.scanning = false;
      btn.disabled = false;
      btn.textContent = "Procurar PCs";
    }
  });

  function renderHosts(hosts) {
    if (!hosts.length) {
      $("#hosts").innerHTML = `<li><span class="muted">Nenhum agente encontrado. Confirma que o outro PC tem o filiperemoto.exe aberto e que estão na mesma rede.</span></li>`;
      return;
    }
    $("#hosts").innerHTML = hosts.map((h, i) => `
      <li data-i="${i}">
        <span class="ip">${esc(h.ip)}</span>
        <span class="who">
          <strong>${esc(h.name)}${h.self ? ' <span class="badge me">este PC</span>' : ""}</strong>
          <small>${esc(h.os || "")}${h.screen ? " · " + esc(h.screen) : ""}${h.pin ? " · PIN" : ""}</small>
        </span>
        <span class="spacer"></span>
        <button class="btn primary" data-ip="${esc(h.ip)}">Controlar</button>
      </li>`).join("");

    $$("#hosts button[data-ip]").forEach((b) => {
      b.addEventListener("click", () => connect(b.dataset.ip));
    });
  }

  /* ---------------- visor ---------------- */
  const canvas = $("#screen");
  const ctx = canvas.getContext("2d", { alpha: false });
  const overlay = $("#overlay");

  function connect(ip) {
    const port = (S.info && S.info.port) || 8080;
    S.target = `http://${ip}:${port}`;
    $("#view-title").textContent = "Ecrã de " + ip;
    setStatus("a ligar a " + S.target);

    if (S.es) { S.es.close(); S.es = null; }
    if (S.info && S.info.pin && !S.pin) {
      S.pin = prompt("Este PC pede PIN:") || "";
      localStorage.setItem("fr.pin", S.pin);
    }

    const q = $("#q").value;
    const fps = $("#fps").value;
    const pin = S.pin ? "&pin=" + encodeURIComponent(S.pin) : "";

    const es = new EventSource(`${S.target}/stream?fps=${fps}&q=${q}${pin}`);
    S.es = es;

    /* espera pela primeira captura (com o motor frctl é ~1 s; com PowerShell
       pode chegar a dezenas de segundos) */
    let waited = 0;
    const waiting = () => {
      overlay.classList.remove("hide");
      $("#overlay-text").textContent = waited === 0
        ? `A ligar a ${ip}…`
        : `A ligar a ${ip}… ${waited} s. Se demorar, o agente ainda está a preparar a captura.`;
      waited++;
    };
    waiting();
    if (S.waitTimer) clearInterval(S.waitTimer);
    S.waitTimer = setInterval(() => {
      if (S.sys) { clearInterval(S.waitTimer); S.waitTimer = null; return; }
      waiting();
    }, 1000);

    const ready = () => {
      if (S.waitTimer) { clearInterval(S.waitTimer); S.waitTimer = null; }
    };

    es.addEventListener("sys", (ev) => {
      const [x, y, w, h] = ev.data.split(" ").map(Number);
      S.sys = { x, y, w, h };
      canvas.width = w;
      canvas.height = h;
      overlay.classList.add("hide");
      ready();
      $("#hdr-screen").textContent = `${w}×${h}`;
    });

    es.addEventListener("frame", (ev) => {
      const d = ev.data;
      // "x y w h <base64>" — só a cabeça é simples, o resto é a imagem
      let i = 0, parts = [];
      for (let k = 0; k < 4; k++) {
        const sp = d.indexOf(" ", i);
        parts.push(d.slice(i, sp));
        i = sp + 1;
      }
      parts.push(d.slice(i));

      const img = new Image();
      img.onload = () => {
        if (canvas.width !== img.width || canvas.height !== img.height) {
          canvas.width = img.width;
          canvas.height = img.height;
        }
        ctx.drawImage(img, 0, 0);
        overlay.classList.add("hide");
        ready();
      };
      img.src = "data:image/jpeg;base64," + parts[4];
      setStatus("a receber de " + S.target.replace("http://", ""));
    });

    es.onerror = () => {
      setStatus("ligação interrompida — a tentar de novo");
    };
  }

  $("#btn-stop").addEventListener("click", disconnect);

  function disconnect() {
    if (S.es) { S.es.close(); S.es = null; }
    if (S.waitTimer) { clearInterval(S.waitTimer); S.waitTimer = null; }
    S.sys = null;
    S.target = null;
    $("#view-title").textContent = "Ecrã remoto";
    overlay.classList.remove("hide");
    $("#overlay-text").textContent = "Escolhe um PC na lista acima — ou controla este mesmo.";
    setStatus("desligado");
  }

  $("#fps").addEventListener("change", () => { if (S.target) connect(S.target.replace("http://", "").split(":")[0]); });
  $("#q").addEventListener("change", () => { if (S.target) connect(S.target.replace("http://", "").split(":")[0]); });

  $("#btn-full").addEventListener("click", () => {
    const el = $("#screen-wrap");
    if (document.fullscreenElement) document.exitFullscreen();
    else if (el.requestFullscreen) el.requestFullscreen().catch(() => {});
  });

  /* ---------------- input ---------------- */
  function post(payload) {
    if (!S.target) return;
    payload.q = Number($("#q").value);
    payload.fps = Number($("#fps").value);
    fetch(S.target + "/input", {
      method: "POST",
      headers: Object.assign({ "Content-Type": "application/json" }, S.pin ? { "X-Pin": S.pin } : {}),
      body: JSON.stringify(payload),
      keepalive: true,
    }).catch(() => setStatus("falhou o envio de entrada"));
  }

  function mapPoint(ev) {
    const r = canvas.getBoundingClientRect();
    return {
      x: Math.round(((ev.clientX - r.left) / r.width) * canvas.width),
      y: Math.round(((ev.clientY - r.top) / r.height) * canvas.height),
    };
  }

  canvas.addEventListener("mousemove", (ev) => {
    if (!S.controlling) return;
    const p = mapPoint(ev);
    post({ ev: "mousemove", x: p.x, y: p.y });
  });

  canvas.addEventListener("mousedown", (ev) => {
    if (!S.controlling) return;
    canvas.focus();
    const p = mapPoint(ev);
    const b = ev.button === 2 ? "right" : ev.button === 1 ? "middle" : "left";
    post({ ev: "mousedown", x: p.x, y: p.y, b });
  });

  canvas.addEventListener("mouseup", (ev) => {
    if (!S.controlling) return;
    const b = ev.button === 2 ? "right" : ev.button === 1 ? "middle" : "left";
    post({ ev: "mouseup", b });
  });

  canvas.addEventListener("contextmenu", (ev) => { if (S.controlling) ev.preventDefault(); });

  canvas.addEventListener("wheel", (ev) => {
    if (!S.controlling) return;
    ev.preventDefault();
    post({ ev: "wheel", d: Math.sign(ev.deltaY) });
  }, { passive: false });

  window.addEventListener("keydown", (ev) => {
    if (!S.controlling || !S.target) return;
    if (/^(INPUT|TEXTAREA)$/.test(document.activeElement.tagName)) return;
    if (["F5", "F11", "F12"].includes(ev.key)) return;
    ev.preventDefault();
    post({
      ev: "keydown", key: ev.key, code: ev.code,
      ctrl: ev.ctrlKey, alt: ev.altKey, shift: ev.shiftKey, meta: ev.metaKey,
    });
  });

  window.addEventListener("keyup", (ev) => {
    if (!S.controlling || !S.target) return;
    if (/^(INPUT|TEXTAREA)$/.test(document.activeElement.tagName)) return;
    post({ ev: "keyup", code: ev.code });
  });

  $("#ctl").addEventListener("change", (e) => {
    S.controlling = e.target.checked;
    setStatus(S.controlling ? "controlo ativo — clica no ecrã" : "só a ver");
    if (S.controlling) canvas.focus();
  });

  $("#btn-text").addEventListener("click", () => {
    const t = $("#text").value;
    if (!t) return;
    post({ ev: "text", s: t });
    $("#text").value = "";
  });

  $("#text").addEventListener("keydown", (e) => {
    if (e.key === "Enter") { e.preventDefault(); $("#btn-text").click(); }
  });

  /* ---------------- ligar à mão ---------------- */
  function manualConnect() {
    let v = ($("#manual-ip").value || "").trim();
    if (!v) return;
    v = v.replace(/^https?:\/\//, "").replace(/\/+$/, "");
    const ip = v.split(":")[0];
    if (!/^\d{1,3}(\.\d{1,3}){3}$/.test(ip)) { setStatus("endereço inválido"); return; }
    connect(ip);
  }
  $("#btn-manual").addEventListener("click", manualConnect);
  $("#manual-ip").addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); manualConnect(); } });

  /* ---------------- tema ---------------- */
  const savedTheme = localStorage.getItem("fr.theme");
  if (savedTheme === "dark" || (!savedTheme && matchMedia("(prefers-color-scheme: dark)").matches)) {
    document.documentElement.dataset.theme = "dark";
  }

  /* ---------------- arranque ---------------- */
  loadInfo();
  setInterval(() => { if (!S.target) loadInfo(); }, 8000);
  setStatus("pronto — procura PCs ou abre este endereço noutro PC");
})();
