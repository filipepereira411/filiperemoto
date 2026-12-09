import { redirect } from "next/navigation";
import { desc, eq, or } from "drizzle-orm";
import { db } from "@/db";
import { connections, sessions, users } from "@/db/schema";
import { ensureSeed, getCurrentUser } from "@/lib/auth";
import { Logo, LogoutButton } from "@/components/chrome";

function initials(name: string) {
  return name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join("");
}
import ClientPanel from "@/components/ClientPanel";

export const dynamic = "force-dynamic";

function fmtDate(d: Date | null) {
  if (!d) return "—";
  return d.toLocaleString("pt-PT", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function shortAgent(ua: string | null) {
  if (!ua) return "Dispositivo desconhecido";
  if (/Edg\//.test(ua)) return "Edge (Windows)";
  if (/Chrome\//.test(ua) && !/Edg/.test(ua)) return /Android/.test(ua) ? "Chrome (Android)" : "Chrome";
  if (/Safari\//.test(ua)) return /iPhone|iPad/.test(ua) ? "Safari (iOS)" : "Safari";
  if (/Firefox\//.test(ua)) return "Firefox";
  return ua.slice(0, 42);
}

export default async function ClientePage() {
  await ensureSeed();
  const user = await getCurrentUser();
  if (!user) redirect("/login/cliente?loggedOut=0");
  if (user.role === "admin") redirect("/admin");

  const mySessionsRaw = await db
    .select()
    .from(sessions)
    .where(eq(sessions.userId, user.id))
    .orderBy(desc(sessions.createdAt));

  // Sessão atual = a mais recente deste utilizador (cookie httpOnly não é legível aqui por id)
  const currentSessionId = mySessionsRaw[0]?.id;

  const connsRaw = await db
    .select({
      id: connections.id,
      code: connections.code,
      createdAt: connections.createdAt,
      ownerId: connections.ownerId,
      guestId: connections.guestId,
      ownerName: users.name,
      ownerEmail: users.email,
    })
    .from(connections)
    .leftJoin(users, eq(users.id, connections.ownerId))
    .where(or(eq(connections.guestId, user.id), eq(connections.ownerId, user.id)))
    .orderBy(desc(connections.createdAt));

  const myConnections = connsRaw.map((c) => ({
    id: c.id,
    name:
      c.guestId === user.id
        ? (c.ownerName ?? "Utilizador")
        : "Alguém ligou-se a ti",
    code: c.code,
    date: fmtDate(c.createdAt),
    direction: c.guestId === user.id ? "tu → eles" : "eles → tu",
  }));

  return (
    <div className="relative min-h-screen">
      <div className="lume-grid pointer-events-none absolute inset-0" />
      <header className="sticky top-0 z-30 border-b border-white/[0.07] bg-[#07070d]/85 backdrop-blur">
        <div className="mx-auto flex w-full max-w-7xl flex-wrap items-center gap-3 px-4 py-3 sm:px-8">
          <Logo />
          <span className="rounded-full border border-orange-400/40 bg-orange-500/10 px-2.5 py-1 font-mono text-[10px] tracking-[0.16em] text-orange-200">
            CLIENTE
          </span>
          <div className="flex-1" />
          <div className="flex items-center gap-3">
            <div className="hidden text-right sm:block">
              <div className="text-sm font-semibold text-white">{user.name}</div>
              <div className="font-mono text-[11px] text-zinc-500">{user.email}</div>
            </div>
            <span className="grad-fire grid h-9 w-9 place-items-center rounded-full text-[13px] font-bold text-white">
              {initials(user.name)}
            </span>
            <LogoutButton role="client" />
          </div>
        </div>
      </header>

      <main className="relative z-10 mx-auto w-full max-w-7xl px-4 pb-20 pt-10 sm:px-8">
        <p className="font-mono text-[11px] tracking-[0.22em] text-orange-300">
          PAINEL DO CLIENTE · SESSÃO ATIVA
        </p>
        <h1 className="mt-3 text-[clamp(2.2rem,5vw,3.6rem)] font-extrabold leading-[1.05] tracking-[-0.03em] text-white">
          Olá, {user.name.split(" ")[0]}<span className="text-grad-fire">.</span>
        </h1>
        <p className="mt-3 max-w-2xl text-[16px] leading-relaxed text-zinc-400">
          Este é o teu espaço <strong className="text-white">Filipe Remoto</strong>: o teu
          código liga telemóvel, PC e tablet. Partilha-o só com quem queres na sala.
        </p>

        <div className="mt-8 grid grid-cols-3 gap-3 max-w-2xl">
          <div className="panel-dark rounded-2xl px-4 py-3.5">
            <div className="font-mono text-lg text-white">{mySessionsRaw.length}</div>
            <div className="font-mono text-[10px] tracking-[0.16em] text-zinc-500">SESSÕES ATIVAS</div>
          </div>
          <div className="panel-dark rounded-2xl px-4 py-3.5">
            <div className="font-mono text-lg text-white">{myConnections.length}</div>
            <div className="font-mono text-[10px] tracking-[0.16em] text-zinc-500">LIGAÇÕES</div>
          </div>
          <div className="panel-dark rounded-2xl px-4 py-3.5">
            <div className="font-mono text-lg text-white">
              {user.createdAt.toLocaleDateString("pt-PT", { day: "2-digit", month: "2-digit", year: "numeric" })}
            </div>
            <div className="font-mono text-[10px] tracking-[0.16em] text-zinc-500">CONTA CRIADA</div>
          </div>
        </div>

        <div className="mt-8">
          <ClientPanel
            initialCode={user.personalCode ?? ""}
            email={user.email}
            connections={myConnections}
            mySessions={mySessionsRaw.map((s) => ({
              id: s.id,
              date: fmtDate(s.createdAt),
              agent: shortAgent(s.userAgent),
              current: s.id === currentSessionId,
            }))}
          />
        </div>
      </main>
    </div>
  );
}
