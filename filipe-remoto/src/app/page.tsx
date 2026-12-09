import Link from "next/link";
import {
  ArrowRight,
  Camera,
  Fingerprint,
  KeyRound,
  Link2,
  MessagesSquare,
  MonitorSmartphone,
  PhoneCall,
  Plus,
  RefreshCw,
  ScreenShare,
  ShieldCheck,
  UserRound,
} from "lucide-react";
import { PublicTopBar } from "@/components/chrome";
import MonitorPanel from "@/components/MonitorPanel";
import CopyButton from "@/components/CopyButton";

export const dynamic = "force-dynamic";

const FEATURES = [
  {
    icon: MessagesSquare,
    title: "Mensagens",
    text: "Texto direto entre dispositivos, sem servidor intermédio a ler nada.",
  },
  {
    icon: Camera,
    title: "Fotografias",
    text: "Envia fotos do telemóvel para o PC (e vice-versa) na mesma sala.",
  },
  {
    icon: PhoneCall,
    title: "Chamada de voz",
    text: "Áudio WebRTC cifrado ponto a ponto, em todos os dispositivos.",
  },
  {
    icon: ScreenShare,
    title: "Ecrã partilhado",
    text: "Partilha o ecrã do PC para o telemóvel e controla com o agente.",
  },
];

export default function HomePage() {
  return (
    <div className="relative min-h-screen overflow-hidden">
      <div className="lume-grid pointer-events-none absolute inset-0" />
      <PublicTopBar />

      {/* ---------- HERO (estilo Lume) ---------- */}
      <main className="relative z-10 mx-auto w-full max-w-7xl px-4 pb-16 pt-10 sm:px-8 lg:pt-14">
        <div className="grid items-start gap-10 lg:grid-cols-[minmax(0,1fr)_500px] lg:gap-14">
          <section className="relative">
            <span
              aria-hidden
              className="big-outline pointer-events-none absolute -top-8 right-0 hidden select-none font-black leading-none tracking-tighter xl:block"
              style={{ fontSize: "clamp(120px, 15vw, 210px)" }}
            >
              7K2M
            </span>

            <div className="relative flex flex-wrap items-center gap-2.5">
              <span className="inline-flex items-center gap-2 rounded-lg border border-red-400/35 bg-red-500/10 px-3 py-1.5 font-mono text-[11px] tracking-[0.16em] text-red-300">
                <span className="pulse-dot h-1.5 w-1.5 rounded-full bg-red-400" />
                WEBRTC · DIRETO ENTRE DISPOSITIVOS
              </span>
              <span className="rounded-lg border border-white/12 bg-white/[0.04] px-3 py-1.5 font-mono text-[11px] tracking-[0.16em] text-zinc-400">
                CÓDIGO PESSOAL ATIVO
              </span>
            </div>

            <h1 className="relative mt-6 text-[clamp(3rem,7vw,5.4rem)] font-extrabold leading-[1.02] tracking-[-0.035em] text-white">
              Os teus
              <br />
              dispositivos,
              <br />
              ligados<span className="text-grad-fire">.</span>
            </h1>

            <p className="relative mt-6 max-w-xl text-[17px] leading-relaxed text-zinc-400">
              Um código pessoal, um link pessoal — e telemóvel, PC e tablet ficam na mesma
              sala. A boa notícia:{" "}
              <strong className="font-semibold text-white">
                cada pessoa entra pela sua própria porta
              </strong>
              , Cliente ou Administrador, com login e recuperação de palavra-passe separados.
            </p>

            <div className="relative mt-8 flex flex-wrap items-center gap-3">
              <Link
                href="/login/cliente"
                className="btn-fire inline-flex items-center gap-2 rounded-xl px-6 py-3.5 text-[15px] font-bold text-white"
              >
                <Plus className="h-4.5 w-4.5" /> Entrar como Cliente
              </Link>
              <Link
                href="/login/admin"
                className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-white/[0.04] px-6 py-3.5 text-[15px] font-semibold text-zinc-100 transition hover:bg-white/10"
              >
                <ShieldCheck className="h-4.5 w-4.5 text-orange-300" /> Portal Admin
              </Link>
            </div>

            <div className="relative mt-4 flex flex-wrap gap-x-5 gap-y-1 text-sm text-zinc-400">
              <Link href="/registo" className="underline-offset-4 hover:text-orange-300 hover:underline">
                Criar conta de cliente →
              </Link>
              <Link href="/esqueci-senha" className="underline-offset-4 hover:text-orange-300 hover:underline">
                Esqueci a palavra-passe
              </Link>
              <Link href="/login" className="underline-offset-4 hover:text-orange-300 hover:underline">
                Escolher portal
              </Link>
            </div>

            {/* Tracking / código demo */}
            <div className="panel-dark relative mt-10 max-w-xl overflow-hidden rounded-2xl">
              <span className="grad-fire absolute inset-y-0 left-0 w-[3px]" />
              <div className="px-5 py-4">
                <div className="font-mono text-[10px] tracking-[0.22em] text-zinc-500">
                  O TEU CÓDIGO PESSOAL SERIA ALGO COMO
                </div>
                <div className="mt-2 flex flex-wrap items-center justify-between gap-3">
                  <span className="font-mono text-[15px] tracking-wider text-zinc-100">
                    7K2M-9QXD
                  </span>
                  <CopyButton text="7K2M-9QXD" label="copiar" />
                </div>
                <p className="mt-2 text-[13px] text-zinc-500">
                  O código é a chave da sala: quem o tiver entra. Gera um novo quando quiseres,
                  dentro do teu painel de cliente.
                </p>
              </div>
            </div>
          </section>

          <aside className="fade-up">
            <MonitorPanel
              status="P2P ATIVO"
              statusTone="ok"
              canal="CANAL 07 · STREAM"
              lines={[
                { text: "sessão iniciada · portal selecionado", tone: "text-zinc-400" },
                { text: "stream aberto · modelo lume-2-prod", tone: "text-sky-300" },
                { text: "código pessoal verificado", tone: "text-amber-300" },
                { text: "aguardando ação do usuário…", tone: "text-sky-300" },
              ]}
            />
          </aside>
        </div>

        {/* ---------- PORTAIS SEPARADOS ---------- */}
        <section className="mt-20">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="font-mono text-[11px] tracking-[0.22em] text-orange-300">
                DUAS PORTAS, DUAS SESSÕES
              </p>
              <h2 className="mt-2 text-3xl font-bold tracking-tight text-white sm:text-4xl">
                Login separado: Admin e Cliente<span className="text-grad-fire">.</span>
              </h2>
            </div>
            <p className="max-w-md text-sm leading-relaxed text-zinc-400">
              Cada conta só entra pela sua porta. Se tentares entrar com a conta errada, o
              site avisa e indica o portal certo — sem misturar sessões.
            </p>
          </div>

          <div className="mt-8 grid gap-5 md:grid-cols-2">
            {/* Cliente */}
            <article className="panel-dark group relative overflow-hidden rounded-2xl p-7">
              <div className="absolute -right-10 -top-10 h-36 w-36 rounded-full bg-orange-500/15 blur-3xl transition group-hover:bg-orange-500/25" />
              <div className="relative">
                <span className="grid h-12 w-12 place-items-center rounded-xl bg-orange-500/15 text-orange-300">
                  <UserRound className="h-6 w-6" />
                </span>
                <h3 className="mt-5 text-xl font-bold text-white">Portal do Cliente</h3>
                <p className="mt-2 text-[15px] leading-relaxed text-zinc-400">
                  O teu código pessoal, o teu link, as tuas ligações e os teus dispositivos.
                  Registo aberto: crias a conta, recebes o código e entras logo.
                </p>
                <ul className="mt-4 space-y-2 text-sm text-zinc-300">
                  <li className="flex gap-2"><Fingerprint className="mt-0.5 h-4 w-4 shrink-0 text-orange-300" /> Código e link pessoais (copiar/partilhar)</li>
                  <li className="flex gap-2"><Link2 className="mt-0.5 h-4 w-4 shrink-0 text-orange-300" /> Ligar-te ao código de outra pessoa</li>
                  <li className="flex gap-2"><KeyRound className="mt-0.5 h-4 w-4 shrink-0 text-orange-300" /> Recuperação de palavra-passe só do cliente</li>
                </ul>
                <div className="mt-6 flex flex-wrap gap-3">
                  <Link href="/login/cliente" className="btn-fire inline-flex items-center gap-2 rounded-xl px-5 py-3 text-sm font-bold text-white">
                    Entrar como cliente <ArrowRight className="h-4 w-4" />
                  </Link>
                  <Link href="/esqueci-senha/cliente" className="inline-flex items-center gap-2 rounded-xl border border-white/15 px-5 py-3 text-sm font-medium text-zinc-200 transition hover:bg-white/10">
                    <RefreshCw className="h-4 w-4" /> Esqueci a passe
                  </Link>
                </div>
              </div>
            </article>

            {/* Admin */}
            <article className="panel-dark group relative overflow-hidden rounded-2xl p-7">
              <div className="absolute -right-10 -top-10 h-36 w-36 rounded-full bg-red-500/15 blur-3xl transition group-hover:bg-red-500/25" />
              <div className="relative">
                <span className="grid h-12 w-12 place-items-center rounded-xl bg-red-500/15 text-red-300">
                  <ShieldCheck className="h-6 w-6" />
                </span>
                <h3 className="mt-5 text-xl font-bold text-white">Portal Admin</h3>
                <p className="mt-2 text-[15px] leading-relaxed text-zinc-400">
                  Acesso restrito para gerir contas: criar clientes e admins, bloquear,
                  repor palavras-passe e terminar sessões — tudo registado.
                </p>
                <ul className="mt-4 space-y-2 text-sm text-zinc-300">
                  <li className="flex gap-2"><ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-red-300" /> Sem registo público: só admins criam admins</li>
                  <li className="flex gap-2"><Fingerprint className="mt-0.5 h-4 w-4 shrink-0 text-red-300" /> Lista de sessões ativas e dispositivos</li>
                  <li className="flex gap-2"><KeyRound className="mt-0.5 h-4 w-4 shrink-0 text-red-300" /> Recuperação de palavra-passe só do admin</li>
                </ul>
                <div className="mt-6 flex flex-wrap gap-3">
                  <Link href="/login/admin" className="inline-flex items-center gap-2 rounded-xl border border-red-400/40 bg-red-500/10 px-5 py-3 text-sm font-bold text-red-100 transition hover:bg-red-500/20">
                    Entrar como admin <ArrowRight className="h-4 w-4" />
                  </Link>
                  <Link href="/esqueci-senha/admin" className="inline-flex items-center gap-2 rounded-xl border border-white/15 px-5 py-3 text-sm font-medium text-zinc-200 transition hover:bg-white/10">
                    <RefreshCw className="h-4 w-4" /> Esqueci a passe
                  </Link>
                </div>
              </div>
            </article>
          </div>
        </section>

        {/* ---------- COMO FUNCIONA (Filipe Remoto) ---------- */}
        <section className="mt-20">
          <p className="font-mono text-[11px] tracking-[0.22em] text-orange-300">
            BASEADO NO PROJETO FILIPE REMOTO
          </p>
          <h2 className="mt-2 text-3xl font-bold tracking-tight text-white sm:text-4xl">
            Como se usa<span className="text-grad-fire">.</span>
          </h2>
          <div className="mt-8 grid gap-5 sm:grid-cols-3">
            {[
              {
                n: "01",
                title: "Gera o teu código",
                text: "No teu painel de cliente, o código pessoal (ex.: 7K2M-9QXD) e o link já vêm prontos para copiar.",
              },
              {
                n: "02",
                title: "Partilha com o outro dispositivo",
                text: "Manda o código ou o link para o telemóvel, PC ou tablet da outra pessoa — um código = uma sala.",
              },
              {
                n: "03",
                title: "Fala, fotografa, partilha",
                text: "Mensagens, fotografias, chamada de voz e ecrã partilhado, diretos entre dispositivos via WebRTC.",
              },
            ].map((s) => (
              <article key={s.n} className="panel-dark rounded-2xl p-6">
                <span className="font-mono text-sm font-bold text-orange-300">{s.n}</span>
                <h3 className="mt-3 text-lg font-bold text-white">{s.title}</h3>
                <p className="mt-2 text-[15px] leading-relaxed text-zinc-400">{s.text}</p>
              </article>
            ))}
          </div>

          <div className="mt-5 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {FEATURES.map((f) => (
              <article key={f.title} className="rounded-2xl border border-white/[0.08] bg-white/[0.02] p-5">
                <f.icon className="h-5 w-5 text-orange-300" />
                <h3 className="mt-3 font-semibold text-white">{f.title}</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-zinc-400">{f.text}</p>
              </article>
            ))}
          </div>
        </section>

        {/* ---------- DEMO ---------- */}
        <section className="panel-dark mt-16 flex flex-col items-start justify-between gap-6 rounded-2xl p-7 sm:flex-row sm:items-center">
          <div>
            <p className="flex items-center gap-2 font-mono text-[11px] tracking-[0.2em] text-amber-300">
              <MonitorSmartphone className="h-4 w-4" /> CONTAS DE DEMONSTRAÇÃO
            </p>
            <p className="mt-3 font-mono text-sm leading-loose text-zinc-300">
              ADMIN · admin@lume.pt / admin123
              <br />
              CLIENTE · cliente@lume.pt / cliente123
            </p>
            <p className="mt-2 max-w-lg text-sm text-zinc-500">
              Nos formulários de login há um botão “Preencher conta demo” para entrares num
              clique. O logout termina a sessão na base de dados.
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link href="/login/admin" className="rounded-xl border border-white/15 px-5 py-3 text-sm font-semibold text-zinc-100 transition hover:bg-white/10">
              Testar Admin
            </Link>
            <Link href="/login/cliente" className="btn-fire rounded-xl px-5 py-3 text-sm font-bold text-white">
              Testar Cliente
            </Link>
          </div>
        </section>
      </main>

      <footer className="relative z-10 border-t border-white/[0.07] px-4 py-6 sm:px-8">
        <div className="mx-auto flex w-full max-w-7xl flex-wrap items-center justify-between gap-3 font-mono text-[11px] text-zinc-500">
          <span>LUME × FILIPE REMOTO — UM CÓDIGO, UMA SALA</span>
          <span>WEBRTC · P2P · SEM SERVIDORES NOSSOS PARA O CONTEÚDO</span>
        </div>
      </footer>
    </div>
  );
}
