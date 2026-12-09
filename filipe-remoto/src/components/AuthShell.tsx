import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { PublicTopBar } from "./chrome";
import MonitorPanel from "./MonitorPanel";

export default function AuthShell({
  pill,
  pill2,
  title,
  subtitle,
  watermark,
  children,
  monitorStatus = "SESSÃO SEGURA",
  monitorTone = "ok",
  monitorLines,
  backHref = "/",
  backLabel = "Voltar ao início",
}: {
  pill: string;
  pill2?: string;
  title: React.ReactNode;
  subtitle: React.ReactNode;
  watermark: string;
  children: React.ReactNode;
  monitorStatus?: string;
  monitorTone?: "ok" | "warn" | "bad";
  monitorLines?: { text: string; tone?: string }[];
  backHref?: string;
  backLabel?: string;
}) {
  return (
    <div className="relative min-h-screen overflow-hidden">
      <div className="lume-grid pointer-events-none absolute inset-0" />
      <PublicTopBar />
      <main className="relative z-10 mx-auto grid w-full max-w-7xl gap-10 px-4 pb-20 pt-10 sm:px-8 lg:grid-cols-[minmax(0,1fr)_460px] lg:gap-14 lg:pt-14">
        <section className="relative min-w-0">
          <span
            aria-hidden
            className="big-outline pointer-events-none absolute -top-6 right-0 hidden select-none font-black lowercase leading-none tracking-tighter xl:block"
            style={{ fontSize: "clamp(120px, 16vw, 230px)" }}
          >
            {watermark}
          </span>

          <div className="relative flex flex-wrap items-center gap-2.5">
            <span className="inline-flex items-center gap-2 rounded-lg border border-red-400/35 bg-red-500/10 px-3 py-1.5 font-mono text-[11px] tracking-[0.16em] text-red-300">
              <span className="pulse-dot h-1.5 w-1.5 rounded-full bg-red-400" />
              {pill}
            </span>
            {pill2 && (
              <span className="rounded-lg border border-white/12 bg-white/[0.04] px-3 py-1.5 font-mono text-[11px] tracking-[0.16em] text-zinc-400">
                {pill2}
              </span>
            )}
          </div>

          <h1 className="relative mt-6 max-w-[12ch] text-[clamp(2.6rem,6vw,4.6rem)] font-extrabold leading-[1.02] tracking-[-0.03em] text-white">
            {title}
            <span className="text-grad-fire">.</span>
          </h1>
          <p className="relative mt-5 max-w-xl text-[17px] leading-relaxed text-zinc-400">
            {subtitle}
          </p>

          <div className="panel-dark relative mt-8 w-full max-w-xl rounded-2xl p-6 sm:p-7">
            {children}
          </div>

          <Link
            href={backHref}
            className="relative mt-6 inline-flex items-center gap-1.5 text-sm text-zinc-400 transition hover:text-zinc-100"
          >
            <ArrowLeft className="h-4 w-4" /> {backLabel}
          </Link>
        </section>

        <aside className="hidden lg:block">
          <div className="sticky top-24 space-y-4">
            <MonitorPanel status={monitorStatus} statusTone={monitorTone} lines={monitorLines} />
            <p className="px-1 font-mono text-[11px] leading-relaxed text-zinc-500">
              LIGAÇÃO CIFRADA · WEBRTC DTLS-SRTP · O CONTEÚDO NUNCA PASSA PELO SERVIDOR DE
              SINALIZAÇÃO — VAI DIRETO ENTRE OS TEUS DISPOSITIVOS.
            </p>
          </div>
        </aside>
      </main>
    </div>
  );
}
