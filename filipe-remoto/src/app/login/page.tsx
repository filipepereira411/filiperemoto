import Link from "next/link";
import { ArrowRight, ShieldCheck, UserRound } from "lucide-react";
import { PublicTopBar } from "@/components/chrome";
import MonitorPanel from "@/components/MonitorPanel";

export const dynamic = "force-dynamic";

export default function LoginChooserPage() {
  return (
    <div className="relative min-h-screen overflow-hidden">
      <div className="lume-grid pointer-events-none absolute inset-0" />
      <PublicTopBar />
      <main className="relative z-10 mx-auto w-full max-w-7xl px-4 pb-20 pt-10 sm:px-8 lg:pt-14">
        <span
          aria-hidden
          className="inline-flex items-center gap-2 rounded-lg border border-red-400/35 bg-red-500/10 px-3 py-1.5 font-mono text-[11px] tracking-[0.16em] text-red-300"
        >
          <span className="pulse-dot h-1.5 w-1.5 rounded-full bg-red-400" />
          ESCOLHE A TUA PORTA DE ENTRADA
        </span>
        <h1 className="mt-6 text-[clamp(2.6rem,6vw,4.6rem)] font-extrabold leading-[1.02] tracking-[-0.03em] text-white">
          Quem és tu<span className="text-grad-fire">?</span>
        </h1>
        <p className="mt-5 max-w-xl text-[17px] leading-relaxed text-zinc-400">
          Os portais são separados de propósito:{" "}
          <strong className="text-white">clientes</strong> entram com o código pessoal{" "}
          <strong className="text-white">Filipe Remoto</strong>;{" "}
          <strong className="text-white">administradores</strong> entram para gerir contas e
          sessões.
        </p>

        <div className="mt-10 grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_460px]">
          <div className="grid gap-5 sm:grid-cols-2">
            <Link
              href="/login/cliente"
              className="panel-dark group rounded-2xl p-7 transition hover:border-orange-400/40"
            >
              <span className="grid h-12 w-12 place-items-center rounded-xl bg-orange-500/15 text-orange-300">
                <UserRound className="h-6 w-6" />
              </span>
              <h2 className="mt-5 text-xl font-bold text-white">Sou Cliente</h2>
              <p className="mt-2 text-[15px] leading-relaxed text-zinc-400">
                O meu código pessoal, o meu link e as ligações com os meus dispositivos.
              </p>
              <span className="mt-5 inline-flex items-center gap-2 text-sm font-semibold text-orange-300">
                Entrar como cliente
                <ArrowRight className="h-4 w-4 transition group-hover:translate-x-1" />
              </span>
              <span className="mt-4 block font-mono text-[11px] text-zinc-500">
                /login/cliente · esqueci: /esqueci-senha/cliente
              </span>
            </Link>

            <Link
              href="/login/admin"
              className="panel-dark group rounded-2xl p-7 transition hover:border-red-400/40"
            >
              <span className="grid h-12 w-12 place-items-center rounded-xl bg-red-500/15 text-red-300">
                <ShieldCheck className="h-6 w-6" />
              </span>
              <h2 className="mt-5 text-xl font-bold text-white">Sou Administrador</h2>
              <p className="mt-2 text-[15px] leading-relaxed text-zinc-400">
                Gerir utilizadores, bloquear contas, repor palavras-passe e sessionar.
              </p>
              <span className="mt-5 inline-flex items-center gap-2 text-sm font-semibold text-red-300">
                Entrar no portal Admin
                <ArrowRight className="h-4 w-4 transition group-hover:translate-x-1" />
              </span>
              <span className="mt-4 block font-mono text-[11px] text-zinc-500">
                /login/admin · esqueci: /esqueci-senha/admin
              </span>
            </Link>
          </div>

          <MonitorPanel
            status="À ESPERA"
            statusTone="warn"
            canal="CANAL 07 · STREAM"
            lines={[
              { text: "sessão iniciada · a aguardar portal", tone: "text-zinc-400" },
              { text: "cliente → /login/cliente", tone: "text-orange-300" },
              { text: "admin → /login/admin", tone: "text-red-300" },
              { text: "aguardando ação do usuário…", tone: "text-sky-300" },
            ]}
          />
        </div>
      </main>
    </div>
  );
}
