import { redirect } from "next/navigation";
import { desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { sessions, users } from "@/db/schema";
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
import AdminPanel from "@/components/AdminPanel";

export const dynamic = "force-dynamic";

function fmtDate(d: Date | null) {
  if (!d) return "—";
  return d.toLocaleString("pt-PT", {
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function shortAgent(ua: string | null) {
  if (!ua) return "Dispositivo desconhecido";
  if (/Edg\//.test(ua)) return "Edge";
  if (/Chrome\//.test(ua)) return /Android/.test(ua) ? "Chrome Android" : "Chrome";
  if (/Safari\//.test(ua)) return /iPhone|iPad/.test(ua) ? "Safari iOS" : "Safari";
  if (/Firefox\//.test(ua)) return "Firefox";
  return ua.slice(0, 48);
}

export default async function AdminPage() {
  await ensureSeed();
  const user = await getCurrentUser();
  if (!user) redirect("/login/admin");
  if (user.role !== "admin") redirect("/cliente");

  const allUsersRaw = await db.select().from(users).orderBy(users.id);
  const allSessionsRaw = await db
    .select({
      id: sessions.id,
      userId: sessions.userId,
      userAgent: sessions.userAgent,
      createdAt: sessions.createdAt,
      email: users.email,
      name: users.name,
      role: users.role,
    })
    .from(sessions)
    .leftJoin(users, eq(users.id, sessions.userId))
    .orderBy(desc(sessions.createdAt))
    .limit(60);

  const stats = [
    { label: "UTILIZADORES", value: allUsersRaw.length },
    { label: "CLIENTES", value: allUsersRaw.filter((u) => u.role === "client").length },
    { label: "ADMINS", value: allUsersRaw.filter((u) => u.role === "admin").length },
    {
      label: "BLOQUEADOS",
      value: allUsersRaw.filter((u) => u.status === "blocked").length,
    },
    { label: "SESSÕES ATIVAS", value: allSessionsRaw.length },
  ];

  return (
    <div className="relative min-h-screen">
      <div className="lume-grid pointer-events-none absolute inset-0" />
      <header className="sticky top-0 z-30 border-b border-white/[0.07] bg-[#07070d]/85 backdrop-blur">
        <div className="mx-auto flex w-full max-w-7xl flex-wrap items-center gap-3 px-4 py-3 sm:px-8">
          <Logo />
          <span className="rounded-full border border-red-400/40 bg-red-500/10 px-2.5 py-1 font-mono text-[10px] tracking-[0.16em] text-red-200">
            ADMIN
          </span>
          <div className="flex-1" />
          <div className="flex items-center gap-3">
            <div className="hidden text-right sm:block">
              <div className="text-sm font-semibold text-white">{user.name}</div>
              <div className="font-mono text-[11px] text-zinc-500">{user.email}</div>
            </div>
            <span className="grid h-9 w-9 place-items-center rounded-full bg-red-500/90 text-[13px] font-bold text-white">
              {initials(user.name)}
            </span>
            <LogoutButton role="admin" />
          </div>
        </div>
      </header>

      <main className="relative z-10 mx-auto w-full max-w-7xl px-4 pb-20 pt-10 sm:px-8">
        <p className="font-mono text-[11px] tracking-[0.22em] text-red-300">
          PAINEL DE ADMINISTRAÇÃO · ACESSO REGISTADO
        </p>
        <h1 className="mt-3 text-[clamp(2.2rem,5vw,3.6rem)] font-extrabold leading-[1.05] tracking-[-0.03em] text-white">
          Centro de controlo<span className="text-grad-fire">.</span>
        </h1>
        <p className="mt-3 max-w-2xl text-[16px] leading-relaxed text-zinc-400">
          Contas de cliente e de administrador vivem aqui, separadas. Bloquear termina as
          sessões da pessoa; repor gera um código de recuperação de 15 minutos.
        </p>

        <div className="mt-8 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
          {stats.map((s) => (
            <div key={s.label} className="panel-dark rounded-2xl px-4 py-4">
              <div className="font-mono text-2xl text-white">{s.value}</div>
              <div className="mt-1 font-mono text-[10px] tracking-[0.16em] text-zinc-500">{s.label}</div>
            </div>
          ))}
        </div>

        <div className="mt-8">
          <AdminPanel
            allUsers={allUsersRaw.map((u) => ({
              id: u.id,
              name: u.name,
              email: u.email,
              role: u.role,
              status: u.status,
              code: u.personalCode ?? "",
              created: fmtDate(u.createdAt),
              lastLogin: fmtDate(u.lastLoginAt),
              me: u.id === user.id,
            }))}
            allSessions={allSessionsRaw.map((s) => ({
              id: s.id,
              user: s.name ?? "—",
              email: s.email ?? "",
              date: fmtDate(s.createdAt),
              agent: shortAgent(s.userAgent),
            }))}
          />
        </div>
      </main>
    </div>
  );
}
