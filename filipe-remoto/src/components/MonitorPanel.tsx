"use client";

import { useEffect, useState } from "react";

function pad(n: number) {
  return String(n).padStart(2, "0");
}
function fmt(d: Date) {
  return `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}

export default function MonitorPanel({
  status = "P2P ATIVO",
  statusTone = "ok",
  canal = "CANAL 07 · STREAM",
  lines,
}: {
  status?: string;
  statusTone?: "ok" | "warn" | "bad";
  canal?: string;
  lines?: { text: string; tone?: string }[];
}) {
  const [now, setNow] = useState<Date | null>(null);
  useEffect(() => {
    const tick = () => setNow(new Date());
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, []);

  const base = now ?? new Date();
  const logLines =
    lines ??
    [
      { text: "sessão iniciada · código pessoal verificado", tone: "text-zinc-400" },
      { text: "stream aberto · WebRTC DTLS-SRTP", tone: "text-sky-300" },
      { text: "rascunho salvo localmente", tone: "text-amber-300" },
      { text: "aguardando ligação do outro dispositivo…", tone: "text-sky-300" },
    ];

  const toneCls =
    statusTone === "ok"
      ? "border-emerald-400/40 text-emerald-300 bg-emerald-400/10"
      : statusTone === "warn"
        ? "border-amber-400/40 text-amber-300 bg-amber-400/10"
        : "border-red-400/40 text-red-300 bg-red-400/10";
  const dotCls =
    statusTone === "ok" ? "bg-emerald-400" : statusTone === "warn" ? "bg-amber-400" : "bg-red-400";

  return (
    <div className="panel-dark relative overflow-hidden rounded-2xl">
      <div className="grad-fire absolute inset-x-0 top-0 h-[2px] opacity-80" />
      <div className="flex items-center justify-between px-5 pt-4">
        <span className="font-mono text-[11px] tracking-[0.22em] text-zinc-400">
          MONITOR DA SESSÃO
        </span>
        <span
          className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 font-mono text-[10px] tracking-[0.14em] ${toneCls}`}
        >
          <span className={`pulse-dot h-1.5 w-1.5 rounded-full ${dotCls}`} />
          {status}
        </span>
      </div>

      <div className="relative mx-1 mt-3 border-y border-white/[0.07]">
        <div
          className="absolute inset-0 opacity-60"
          style={{
            backgroundImage:
              "linear-gradient(rgba(255,255,255,.05) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,.05) 1px, transparent 1px)",
            backgroundSize: "44px 28px",
          }}
        />
        <span className="absolute left-4 top-3 font-mono text-[10px] tracking-[0.2em] text-zinc-500">
          {canal}
        </span>
        <span className="absolute bottom-3 right-4 font-mono text-[10px] text-zinc-500">
          gru-1 · lume-2-prod
        </span>
        <svg viewBox="0 0 560 210" className="relative h-[190px] w-full" preserveAspectRatio="none" aria-hidden>
          <defs>
            <linearGradient id="waveGrad" x1="0" x2="1">
              <stop offset="0%" stopColor="#38bdf8" />
              <stop offset="55%" stopColor="#7dd3fc" />
              <stop offset="78%" stopColor="#fb7185" />
              <stop offset="100%" stopColor="#f87171" />
            </linearGradient>
          </defs>
          <path
            d="M0,118 C60,118 80,100 140,104 C210,109 240,124 310,112 C370,102 400,96 440,116 L560,116"
            fill="none"
            stroke="url(#waveGrad)"
            strokeWidth="2.5"
          />
          <path
            className="wave-anim"
            d="M440,116 L560,116"
            fill="none"
            stroke="#f87171"
            strokeWidth="2.5"
          />
          <circle cx="440" cy="116" r="16" fill="none" stroke="#f87171" strokeWidth="1.5" opacity="0.7" />
          <circle cx="440" cy="116" r="5" fill="#ff5a3c" />
          <line x1="440" y1="18" x2="440" y2="210" stroke="rgba(255,255,255,.14)" strokeDasharray="3 5" />
        </svg>
      </div>

      <div className="grid grid-cols-3 divide-x divide-white/[0.07] border-b border-white/[0.07]">
        <div className="px-5 py-3.5">
          <div className="font-mono text-lg text-zinc-100">—</div>
          <div className="mt-0.5 font-mono text-[10px] tracking-[0.18em] text-zinc-500">LATÊNCIA</div>
        </div>
        <div className="px-5 py-3.5">
          <div className="font-mono text-lg text-zinc-100">0 / 3</div>
          <div className="mt-0.5 font-mono text-[10px] tracking-[0.18em] text-zinc-500">TENTATIVAS</div>
        </div>
        <div className="px-5 py-3.5">
          <div className="font-mono text-lg text-zinc-100">{now ? fmt(base) : "--:--:--"}</div>
          <div className="mt-0.5 font-mono text-[10px] tracking-[0.18em] text-zinc-500">ÚLTIMA RESPOSTA</div>
        </div>
      </div>

      <div className="space-y-1.5 px-5 py-4 font-mono text-[12px] leading-relaxed">
        {logLines.map((l, i) => (
          <div key={i} className="flex gap-3">
            <span className="shrink-0 text-zinc-500">
              {fmt(new Date(base.getTime() - (logLines.length - i) * 1000))}
            </span>
            <span className={l.tone ?? "text-zinc-400"}>{l.text}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
