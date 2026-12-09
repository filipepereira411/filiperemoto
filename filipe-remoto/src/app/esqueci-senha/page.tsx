import Link from "next/link";
import { ArrowRight, KeyRound, ShieldCheck, UserRound } from "lucide-react";
import { PublicTopBar } from "@/components/chrome";
import MonitorPanel from "@/components/MonitorPanel";

export const dynamic = "force-dynamic";

export default function ForgotChooserPage() {
  return (
    <div className="relative min-h-screen overflow-hidden">
      <div className="lume-grid pointer-events-none absolute inset-0" />
      <PublicTopBar />
      <main className="relative z-10 mx-auto w-full max-w-7xl px-4 pb-20 pt-10 sm:px-8 lg:pt-14">
        <span className="inline-flex items-center gap-2 rounded-lg border border-red-400/35 bg-red-500/10 px-3 py-1.5 font-mono text-[11px] tracking-[0.16em] text-red-300">
          <span className="pulse-dot h-1.5 w-1.5 rounded-full bg-red-400" />
          RECUPERAÇÃO DE PALAVRA-PASSE
        </span>
        <h1 className="mt-6 text-[clamp(2.6rem,6vw,4.6rem)] font-extrabold leading-[1.02] tracking-[-0.03em] text-white">
          Esqueceste
          <br />a passe<span className="text-grad-fire">?</span>
        </h1>
        <p className="mt-5 max-w-xl text-[17px] leading-relaxed text-zinc-400">
          Escolhe o portal da tua conta: cada recuperação só funciona para{" "}
          <strong className="text-white">e-mails desse perfil</strong> e gera um código de 6
          dígitos válido por 15 minutos.
        </p>

        <div className="mt-10 grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_460px]">
          <div className="grid gap-5 sm:grid-cols-2">
            <Link href="/esqueci-senha/cliente" className="panel-dark group rounded-2xl p-7 transition hover:border-orange-400/40">
              <span className="grid h-12 w-12 place-items-center rounded-xl bg-orange-500/15 text-orange-300">
                <UserRound className="h-6 w-6" />
              </span>
              <h2 className="mt-5 text-xl font-bold text-white">Sou Cliente</h2>
              <p className="mt-2 text-[15px] leading-relaxed text-zinc-400">
                Recupera a palavra-passe da tua conta de cliente com um código por e-mail.
              </p>
              <span className="mt-5 inline-flex items-center gap-2 text-sm font-semibold text-orange-300">
                Recuperar como cliente <ArrowRight className="h-4 w-4 transition group-hover:translate-x-1" />
              </span>
              <span className="mt-4 block font-mono text-[11px] text-zinc-500">/esqueci-senha/cliente</span>
            </Link>

            <Link href="/esqueci-senha/admin" className="panel-dark group rounded-2xl p-7 transition hover:border-red-400/40">
              <span className="grid h-12 w-12 place-items-center rounded-xl bg-red-500/15 text-red-300">
                <ShieldCheck className="h-6 w-6" />
              </span>
              <h2 className="mt-5 text-xl font-bold text-white">Sou Administrador</h2>
              <p className="mt-2 text-[15px] leading-relaxed text-zinc-400">
                Recuperação reservada a contas de administrador, com o mesmo código de 6
                dígitos.
              </p>
              <span className="mt-5 inline-flex items-center gap-2 text-sm font-semibold text-red-300">
                Recuperar como admin <ArrowRight className="h-4 w-4 transition group-hover:translate-x-1" />
              </span>
              <span className="mt-4 block font-mono text-[11px] text-zinc-500">/esqueci-senha/admin</span>
            </Link>
          </div>

          <MonitorPanel
            status="CÓDIGO · 15 MIN"
            statusTone="warn"
            canal="CANAL 07 · STREAM"
            lines={[
              { text: "recuperação iniciada", tone: "text-zinc-400" },
              { text: "o código expira em 15 minutos", tone: "text-amber-300" },
              { text: "após repor, todas as sessões antigas terminam", tone: "text-sky-300" },
              { text: "aguardando ação do usuário…", tone: "text-sky-300" },
            ]}
          />
        </div>

        <p className="panel-dark mt-8 flex max-w-3xl items-start gap-3 rounded-2xl px-5 py-4 text-sm leading-relaxed text-zinc-400">
          <KeyRound className="mt-0.5 h-4 w-4 shrink-0 text-orange-300" />
          <span>
            <strong className="text-white">Nota de demo:</strong> o código é mostrado no ecrã
            (“Modo demo”) para poderes testar; em produção seria enviado apenas para o e-mail
            da conta.
          </span>
        </p>
      </main>
    </div>
  );
}
