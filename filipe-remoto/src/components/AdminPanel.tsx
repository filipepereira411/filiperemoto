"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Ban,
  CheckCircle2,
  KeyRound,
  MonitorSmartphone,
  Plus,
  Search,
  ShieldCheck,
  Trash2,
  Unlock,
  UserRound,
} from "lucide-react";

export type AdminUser = {
  id: number;
  name: string;
  email: string;
  role: string;
  status: string;
  code: string;
  created: string;
  lastLogin: string;
  me: boolean;
};
export type AdminSession = {
  id: number;
  user: string;
  email: string;
  date: string;
  agent: string;
};

export default function AdminPanel({
  allUsers,
  allSessions,
}: {
  allUsers: AdminUser[];
  allSessions: AdminSession[];
}) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<"all" | "admin" | "client" | "blocked">("all");
  const [notice, setNotice] = useState("");
  const [busyId, setBusyId] = useState<number | null>(null);

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState<"client" | "admin">("client");
  const [createErr, setCreateErr] = useState("");

  const filtered = useMemo(() => {
    return allUsers.filter((u) => {
      if (filter === "admin" && u.role !== "admin") return false;
      if (filter === "client" && u.role !== "client") return false;
      if (filter === "blocked" && u.status !== "blocked") return false;
      const q = query.trim().toLowerCase();
      if (!q) return true;
      return (
        u.name.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        u.code.toLowerCase().includes(q)
      );
    });
  }, [allUsers, query, filter]);

  async function act(id: number, action: string) {
    setBusyId(id);
    setNotice("");
    try {
      const res = await fetch("/api/admin/users", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, action }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setNotice(data.error ?? "Não foi possível concluir a ação.");
      } else if (action === "reset") {
        setNotice(
          `Código de recuperação para ${data.email}: ${data.code} (válido 15 min). Entrega-o ao utilizador por um canal seguro.`,
        );
      } else {
        setNotice("Feito.");
      }
      router.refresh();
    } catch {
      setNotice("Erro de rede. Tenta outra vez.");
    }
    setBusyId(null);
  }

  async function createUser(e: React.FormEvent) {
    e.preventDefault();
    setCreateErr("");
    try {
      const res = await fetch("/api/admin/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, email, password, role }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setCreateErr(data.error ?? "Não foi possível criar a conta.");
        return;
      }
      setName("");
      setEmail("");
      setPassword("");
      setNotice(`Conta criada: ${email} (${role === "admin" ? "Administrador" : "Cliente"}).`);
      router.refresh();
    } catch {
      setCreateErr("Erro de rede. Tenta outra vez.");
    }
  }

  async function revokeSession(id: number) {
    await fetch("/api/sessions/revoke", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id }),
    }).catch(() => {});
    router.refresh();
  }

  const chip = (active: boolean) =>
    `rounded-full px-3.5 py-1.5 text-[13px] font-medium transition ${
      active ? "bg-orange-500/20 text-orange-200 border border-orange-400/40" : "border border-white/12 text-zinc-400 hover:bg-white/5"
    }`;

  return (
    <div className="space-y-6">
      {notice && (
        <div className="flex items-start gap-2.5 rounded-xl border border-emerald-400/30 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-200">
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" /> {notice}
        </div>
      )}

      {/* Criar conta */}
      <section className="panel-dark rounded-2xl p-6">
        <h2 className="flex items-center gap-2 text-lg font-bold text-white">
          <Plus className="h-5 w-5 text-orange-300" /> Criar conta (cliente ou admin)
        </h2>
        <p className="mt-1 text-sm text-zinc-400">
          É aqui — e só aqui — que nascem contas de <strong className="text-zinc-200">administrador</strong>. O registo
          público só cria clientes.
        </p>
        <form onSubmit={createUser} className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Nome completo" required className="input-lume !pl-4" style={{ paddingLeft: 16 }} />
          <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="e-mail" required className="input-lume !pl-4" style={{ paddingLeft: 16 }} />
          <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Palavra-passe (6+)" required className="input-lume !pl-4" style={{ paddingLeft: 16 }} />
          <select
            value={role}
            onChange={(e) => setRole(e.target.value as "client" | "admin")}
            className="input-lume !pl-4 appearance-none [&>option]:bg-zinc-900"
            style={{ paddingLeft: 16 }}
          >
            <option value="client">Cliente</option>
            <option value="admin">Administrador</option>
          </select>
          <button type="submit" className="btn-fire rounded-xl px-4 text-sm font-bold text-white">
            Criar conta
          </button>
        </form>
        {createErr && <p className="mt-3 text-sm text-red-300">{createErr}</p>}
      </section>

      {/* Utilizadores */}
      <section className="panel-dark overflow-hidden rounded-2xl">
        <div className="flex flex-wrap items-center gap-3 border-b border-white/[0.08] px-6 py-4">
          <h2 className="text-lg font-bold text-white">Utilizadores</h2>
          <span className="font-mono text-[11px] text-zinc-500">{filtered.length} / {allUsers.length}</span>
          <div className="flex-1" />
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Pesquisar nome, e-mail, código…"
              className="h-10 w-64 rounded-full border border-white/12 bg-white/[0.04] pl-9 pr-4 text-sm text-zinc-100 outline-none focus:border-orange-400/60"
            />
          </div>
        </div>
        <div className="flex flex-wrap gap-2 px-6 py-3">
          <button className={chip(filter === "all")} onClick={() => setFilter("all")}>Todos</button>
          <button className={chip(filter === "client")} onClick={() => setFilter("client")}>Clientes</button>
          <button className={chip(filter === "admin")} onClick={() => setFilter("admin")}>Administradores</button>
          <button className={chip(filter === "blocked")} onClick={() => setFilter("blocked")}>Bloqueados</button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] text-left text-sm">
            <thead>
              <tr className="border-y border-white/[0.08] font-mono text-[10px] uppercase tracking-[0.16em] text-zinc-500">
                <th className="px-6 py-3 font-medium">Utilizador</th>
                <th className="px-4 py-3 font-medium">Perfil</th>
                <th className="px-4 py-3 font-medium">Código pessoal</th>
                <th className="px-4 py-3 font-medium">Estado</th>
                <th className="px-4 py-3 font-medium">Último login</th>
                <th className="px-6 py-3 text-right font-medium">Ações</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((u) => (
                <tr key={u.id} className="border-b border-white/[0.05] transition hover:bg-white/[0.02]">
                  <td className="px-6 py-3.5">
                    <div className="flex items-center gap-3">
                      <span className={`grid h-8 w-8 shrink-0 place-items-center rounded-full text-[11px] font-bold text-white ${u.role === "admin" ? "bg-red-500/80" : "grad-fire"}`}>
                        {u.name.split(" ").map((p) => p[0]).slice(0, 2).join("")}
                      </span>
                      <span className="min-w-0">
                        <span className="block truncate font-medium text-zinc-100">
                          {u.name} {u.me && <span className="ml-1 font-mono text-[10px] text-orange-300">(tu)</span>}
                        </span>
                        <span className="block truncate font-mono text-[11px] text-zinc-500">{u.email}</span>
                      </span>
                    </div>
                  </td>
                  <td className="px-4 py-3.5">
                    {u.role === "admin" ? (
                      <span className="inline-flex items-center gap-1.5 rounded-full border border-red-400/35 bg-red-500/10 px-2.5 py-1 font-mono text-[10px] text-red-200">
                        <ShieldCheck className="h-3 w-3" /> ADMIN
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1.5 rounded-full border border-orange-400/35 bg-orange-500/10 px-2.5 py-1 font-mono text-[10px] text-orange-200">
                        <UserRound className="h-3 w-3" /> CLIENTE
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-3.5 font-mono text-[12px] text-zinc-300">{u.code || "—"}</td>
                  <td className="px-4 py-3.5">
                    {u.status === "blocked" ? (
                      <span className="font-mono text-[11px] text-red-300">● BLOQUEADO</span>
                    ) : (
                      <span className="font-mono text-[11px] text-emerald-300">● ATIVO</span>
                    )}
                  </td>
                  <td className="px-4 py-3.5 font-mono text-[12px] text-zinc-400">{u.lastLogin}</td>
                  <td className="px-6 py-3.5">
                    <div className="flex items-center justify-end gap-1.5">
                      <button
                        title="Gerar código de recuperação de palavra-passe (15 min)"
                        disabled={busyId === u.id}
                        onClick={() => act(u.id, "reset")}
                        className="grid h-8 w-8 place-items-center rounded-lg border border-white/12 text-zinc-300 transition hover:border-amber-400/50 hover:bg-amber-500/10 hover:text-amber-200 disabled:opacity-40"
                      >
                        <KeyRound className="h-4 w-4" />
                      </button>
                      <button
                        title={u.status === "blocked" ? "Desbloquear" : "Bloquear (termina as sessões)"}
                        disabled={busyId === u.id || u.me}
                        onClick={() => act(u.id, u.status === "blocked" ? "unblock" : "block")}
                        className="grid h-8 w-8 place-items-center rounded-lg border border-white/12 text-zinc-300 transition hover:border-red-400/50 hover:bg-red-500/10 hover:text-red-200 disabled:opacity-30"
                      >
                        {u.status === "blocked" ? <Unlock className="h-4 w-4" /> : <Ban className="h-4 w-4" />}
                      </button>
                      <button
                        title="Apagar conta"
                        disabled={busyId === u.id || u.me}
                        onClick={() => {
                          if (window.confirm(`Apagar a conta de ${u.name} (${u.email})? Esta ação não se pode desfazer.`)) act(u.id, "delete");
                        }}
                        className="grid h-8 w-8 place-items-center rounded-lg border border-white/12 text-zinc-300 transition hover:border-red-400/50 hover:bg-red-500/15 hover:text-red-200 disabled:opacity-30"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-6 py-10 text-center text-zinc-500">
                    Nenhum utilizador corresponde ao filtro.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Sessões */}
      <section className="panel-dark rounded-2xl p-6">
        <h2 className="flex items-center gap-2 text-lg font-bold text-white">
          <MonitorSmartphone className="h-5 w-5 text-orange-300" /> Sessões ativas (todos os perfis)
        </h2>
        <div className="mt-4 space-y-2">
          {allSessions.length === 0 && <p className="text-sm text-zinc-500">Nenhuma sessão ativa de momento.</p>}
          {allSessions.map((s) => (
            <div key={s.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/[0.08] bg-white/[0.03] px-4 py-3">
              <div className="min-w-0">
                <div className="truncate text-sm text-zinc-100">
                  {s.user} <span className="font-mono text-[11px] text-zinc-500">{s.email}</span>
                </div>
                <div className="truncate font-mono text-[11px] text-zinc-500">
                  {s.agent} · {s.date}
                </div>
              </div>
              <button
                onClick={() => revokeSession(s.id)}
                className="shrink-0 rounded-lg border border-red-400/30 px-3 py-1.5 text-[12px] text-red-200 transition hover:bg-red-500/10"
              >
                Terminar sessão
              </button>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
