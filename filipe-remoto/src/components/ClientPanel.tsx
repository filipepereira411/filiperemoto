"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  Link2,
  MonitorSmartphone,
  PhoneCall,
  RefreshCw,
  ScreenShare,
  Send,
  ShieldX,
} from "lucide-react";
import CopyButton from "./CopyButton";

type Conn = { id: number; name: string; code: string; date: string; direction: string };
type Sess = { id: number; date: string; agent: string; current: boolean };

export default function ClientPanel({
  initialCode,
  email,
  connections,
  mySessions,
}: {
  initialCode: string;
  email: string;
  connections: Conn[];
  mySessions: Sess[];
}) {
  const router = useRouter();
  const [code, setCode] = useState(initialCode);
  const [joinCode, setJoinCode] = useState("");
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  const [curPw, setCurPw] = useState("");
  const [newPw, setNewPw] = useState("");
  const [pwMsg, setPwMsg] = useState("");
  const [pwErr, setPwErr] = useState("");

  const origin = typeof window !== "undefined" ? window.location.origin : "";
  const personalLink = `${origin}/#${code}`;

  async function newCode() {
    setErr("");
    setMsg("");
    setBusy(true);
    try {
      const res = await fetch("/api/client/personal-code", { method: "POST" });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setErr(data.error ?? "Não foi possível gerar um código novo.");
      } else {
        setCode(data.code);
        setMsg("Código novo gerado. Partilha este — o antigo deixou de funcionar.");
      }
    } catch {
      setErr("Erro de rede. Tenta outra vez.");
    }
    setBusy(false);
  }

  async function join(e: React.FormEvent) {
    e.preventDefault();
    setErr("");
    setMsg("");
    setBusy(true);
    try {
      const res = await fetch("/api/client/join", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code: joinCode }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setErr(data.error ?? "Não foi possível ligar.");
      } else {
        setMsg(`Ligado a ${data.owner?.name ?? "outro utilizador"}. Já estão na mesma sala.`);
        setJoinCode("");
        router.refresh();
      }
    } catch {
      setErr("Erro de rede. Tenta outra vez.");
    }
    setBusy(false);
  }

  async function changePw(e: React.FormEvent) {
    e.preventDefault();
    setPwErr("");
    setPwMsg("");
    try {
      const res = await fetch("/api/auth/change-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ current: curPw, next: newPw }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setPwErr(data.error ?? "Não foi possível mudar a palavra-passe.");
        return;
      }
      setPwMsg("Palavra-passe atualizada com sucesso.");
      setCurPw("");
      setNewPw("");
    } catch {
      setPwErr("Erro de rede. Tenta outra vez.");
    }
  }

  async function revoke(id: number) {
    await fetch("/api/sessions/revoke", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id }),
    }).catch(() => {});
    router.refresh();
  }

  const features = [
    { icon: Send, title: "Mensagens", text: "Diretas entre dispositivos, cifradas (WebRTC).", ready: connections.length > 0 },
    { icon: Camera, title: "Fotografias", text: "Do telemóvel para o PC na mesma sala.", ready: connections.length > 0 },
    { icon: PhoneCall, title: "Chamada de voz", text: "Áudio ponto a ponto, com microfone e HTTPS.", ready: connections.length > 0 },
    { icon: ScreenShare, title: "Ecrã partilhado", text: "Do PC para os outros; rato/teclado com o agente .exe.", ready: false },
  ];

  return (
    <div className="space-y-6">
      {/* Código pessoal */}
      <section className="panel-dark overflow-hidden rounded-2xl">
        <div className="grad-fire h-[3px] w-full opacity-80" />
        <div className="p-6 sm:p-7">
          <p className="font-mono text-[11px] tracking-[0.2em] text-zinc-500">O TEU CÓDIGO PESSOAL</p>
          <div className="mt-3 flex flex-wrap items-center gap-3">
            <output className="flex-1 min-w-[220px] rounded-xl border border-dashed border-orange-400/60 bg-orange-500/10 px-4 py-3 text-center font-mono text-[26px] font-bold tracking-[0.18em] text-orange-200 select-all">
              {code || "·········"}
            </output>
            <CopyButton text={code} label="copiar código" />
          </div>

          <p className="mt-5 font-mono text-[11px] tracking-[0.2em] text-zinc-500">O TEU LINK PESSOAL</p>
          <div className="mt-2 flex flex-wrap items-center gap-3">
            <output className="flex-1 min-w-[220px] truncate rounded-xl border border-white/10 bg-white/[0.04] px-4 py-3 font-mono text-[13px] text-zinc-300">
              {personalLink}
            </output>
            <CopyButton text={personalLink} label="copiar link" />
          </div>

          <p className="mt-3 flex items-center gap-2 text-sm text-zinc-400">
            <span className="pulse-dot h-1.5 w-1.5 rounded-full bg-emerald-400" />
            {connections.length > 0
              ? `Ligado a ${connections.length} ${connections.length === 1 ? "dispositivo/pessoa" : "dispositivos/pessoas"}.`
              : "À espera que alguém se ligue com o teu código…"}
          </p>

          {msg && (
            <div className="mt-4 flex items-start gap-2.5 rounded-xl border border-emerald-400/30 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-200">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" /> {msg}
            </div>
          )}
          {err && (
            <div className="mt-4 flex items-start gap-2.5 rounded-xl border border-red-400/30 bg-red-500/10 px-4 py-3 text-sm text-red-200">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" /> {err}
            </div>
          )}

          <button
            onClick={newCode}
            disabled={busy}
            className="btn-fire mt-5 inline-flex items-center gap-2 rounded-xl px-5 py-3 text-sm font-bold text-white"
          >
            <RefreshCw className="h-4 w-4" />
            {busy ? "A gerar…" : "Gerar um código novo"}
          </button>
          <p className="mt-2 text-[13px] text-zinc-500">
            Gerar um código novo desliga as ligações atuais. Trata o código como uma
            palavra-passe.
          </p>
        </div>
      </section>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Ligar a outro código */}
        <section className="panel-dark rounded-2xl p-6">
          <h2 className="flex items-center gap-2 text-lg font-bold text-white">
            <Link2 className="h-5 w-5 text-orange-300" /> Ligar-me a outro código
          </h2>
          <p className="mt-1.5 text-sm leading-relaxed text-zinc-400">
            Escreve o código de outra pessoa (XXXX-XXXX) para entrarem na mesma sala.
          </p>
          <form onSubmit={join} className="mt-4 flex gap-2">
            <input
              value={joinCode}
              onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
              placeholder="XXXX-XXXX"
              maxLength={12}
              className="input-lume !pl-4 text-center font-mono uppercase tracking-[0.2em]"
              style={{ paddingLeft: 16 }}
            />
            <button type="submit" disabled={busy} className="btn-fire shrink-0 rounded-xl px-5 text-sm font-bold text-white">
              Ligar
            </button>
          </form>

          <div className="mt-5 space-y-2">
            <p className="font-mono text-[11px] tracking-[0.18em] text-zinc-500">AS MINHAS LIGAÇÕES</p>
            {connections.length === 0 ? (
              <p className="rounded-xl border border-dashed border-white/12 px-4 py-4 text-sm text-zinc-500">
                Ainda sem ligações. Gera o teu código, partilha-o, ou liga-te ao código de
                outra pessoa acima.
              </p>
            ) : (
              connections.map((c) => (
                <div key={c.id} className="flex items-center justify-between gap-3 rounded-xl border border-white/[0.08] bg-white/[0.03] px-4 py-3">
                  <div className="min-w-0">
                    <div className="truncate text-sm font-medium text-zinc-100">{c.name}</div>
                    <div className="font-mono text-[11px] text-zinc-500">
                      {c.direction} · {c.code} · {c.date}
                    </div>
                  </div>
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/30 bg-emerald-500/10 px-2.5 py-1 font-mono text-[10px] text-emerald-300">
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" /> LIGADO
                  </span>
                </div>
              ))
            )}
          </div>
        </section>

        {/* Funcionalidades */}
        <section className="panel-dark rounded-2xl p-6">
          <h2 className="flex items-center gap-2 text-lg font-bold text-white">
            <MonitorSmartphone className="h-5 w-5 text-orange-300" /> Na mesma sala
          </h2>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            {features.map((f) => (
              <div key={f.title} className="rounded-xl border border-white/[0.08] bg-white/[0.02] p-4">
                <f.icon className="h-5 w-5 text-orange-300" />
                <div className="mt-2.5 text-sm font-semibold text-white">{f.title}</div>
                <p className="mt-1 text-[13px] leading-relaxed text-zinc-400">{f.text}</p>
                <span
                  className={`mt-2.5 inline-block rounded-full px-2 py-0.5 font-mono text-[10px] ${
                    f.ready ? "bg-emerald-500/15 text-emerald-300" : "bg-white/5 text-zinc-500"
                  }`}
                >
                  {f.ready ? "SALA ATIVA" : "AGUARDA LIGAÇÃO"}
                </span>
              </div>
            ))}
          </div>
          <p className="mt-4 text-[12.5px] leading-relaxed text-zinc-500">
            Baseado no projeto{" "}
            <a className="text-orange-300 hover:underline" href="https://github.com/filipepereira411/filiperemoto" target="_blank" rel="noreferrer">
              filiperemoto
            </a>{" "}
            (WebRTC/PeerJS). Para controlar o rato do PC usa o agente .exe ligado ao mesmo
            código.
          </p>
        </section>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Sessões */}
        <section className="panel-dark rounded-2xl p-6">
          <h2 className="text-lg font-bold text-white">Os meus acessos (sessões)</h2>
          <p className="mt-1 text-sm text-zinc-400">
            Conta de cliente: {email}. Termina sessões de dispositivos que já não usas.
          </p>
          <div className="mt-4 space-y-2">
            {mySessions.length === 0 && <p className="text-sm text-zinc-500">Nenhuma sessão registada.</p>}
            {mySessions.map((s) => (
              <div key={s.id} className="flex items-center justify-between gap-3 rounded-xl border border-white/[0.08] bg-white/[0.03] px-4 py-3">
                <div className="min-w-0">
                  <div className="truncate font-mono text-[12px] text-zinc-200">
                    {s.current ? "Este dispositivo · " : ""}
                    {s.agent || "Dispositivo"}
                  </div>
                  <div className="font-mono text-[11px] text-zinc-500">{s.date}</div>
                </div>
                {!s.current && (
                  <button
                    onClick={() => revoke(s.id)}
                    className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-red-400/30 px-2.5 py-1.5 text-[12px] text-red-200 transition hover:bg-red-500/10"
                  >
                    <ShieldX className="h-3.5 w-3.5" /> Terminar
                  </button>
                )}
              </div>
            ))}
          </div>
        </section>

        {/* Mudar palavra-passe */}
        <section className="panel-dark rounded-2xl p-6">
          <h2 className="text-lg font-bold text-white">Mudar palavra-passe</h2>
          <form onSubmit={changePw} className="mt-4 space-y-3">
            <input
              type="password"
              value={curPw}
              onChange={(e) => setCurPw(e.target.value)}
              placeholder="Palavra-passe atual"
              autoComplete="current-password"
              required
              className="input-lume !pl-4"
              style={{ paddingLeft: 16 }}
            />
            <input
              type="password"
              value={newPw}
              onChange={(e) => setNewPw(e.target.value)}
              placeholder="Nova palavra-passe (mín. 6 caracteres)"
              autoComplete="new-password"
              required
              className="input-lume !pl-4"
              style={{ paddingLeft: 16 }}
            />
            {pwErr && <p className="text-sm text-red-300">{pwErr}</p>}
            {pwMsg && <p className="text-sm text-emerald-300">{pwMsg}</p>}
            <button type="submit" className="rounded-xl border border-white/15 px-5 py-2.5 text-sm font-semibold text-zinc-100 transition hover:bg-white/10">
              Guardar nova palavra-passe
            </button>
            <p className="text-[12.5px] text-zinc-500">
              Esqueceste-a? Usa “Esqueci a palavra-passe” no portal do Cliente — a
              recuperação de admin é separada.
            </p>
          </form>
        </section>
      </div>
    </div>
  );
}
