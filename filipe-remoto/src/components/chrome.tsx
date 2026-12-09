"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { LogOut, Sparkle } from "lucide-react";

export function Logo({ withPill = true }: { withPill?: boolean }) {
  return (
    <Link href="/" className="flex items-center gap-2.5">
      <span className="grad-fire grid h-9 w-9 place-items-center rounded-[10px] text-white shadow-[0_8px_20px_rgba(255,91,24,.4)]">
        <Sparkle className="h-4.5 w-4.5" fill="currentColor" />
      </span>
      <span className="text-[19px] font-bold lowercase tracking-tight text-white">lume</span>
      {withPill && (
        <span className="ml-1 hidden rounded-full border border-white/15 px-2.5 py-1 font-mono text-[10px] tracking-[0.18em] text-zinc-400 sm:inline">
          FILIPE REMOTO
        </span>
      )}
    </Link>
  );
}

export function LiveClock() {
  const [now, setNow] = useState("");
  useEffect(() => {
    const tick = () =>
      setNow(
        new Date().toLocaleTimeString("pt-PT", {
          hour: "2-digit",
          minute: "2-digit",
          second: "2-digit",
        }),
      );
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, []);
  return <span className="font-mono text-[13px] tabular-nums text-zinc-400">{now || "--:--:--"}</span>;
}

export function PublicTopBar({ right }: { right?: React.ReactNode }) {
  return (
    <header className="relative z-20 flex items-center gap-4 border-b border-white/[0.07] px-4 py-3.5 sm:px-8">
      <Logo />
      <div className="flex-1" />
      <LiveClock />
      {right ?? (
        <>
          <span className="hidden items-center gap-2 rounded-full border border-amber-400/35 bg-amber-400/10 px-3 py-1.5 text-[12px] font-medium text-amber-300 md:inline-flex">
            <span className="pulse-dot h-1.5 w-1.5 rounded-full bg-amber-400" />
            Sistema operacional
          </span>
          <Link
            href="/login/cliente"
            className="rounded-full border border-white/15 px-4 py-2 text-sm font-medium text-zinc-100 transition hover:bg-white/10"
          >
            Entrar
          </Link>
          <Link
            href="/registo"
            className="btn-fire hidden rounded-full px-4 py-2 text-sm font-semibold text-white sm:inline-flex"
          >
            Criar conta
          </Link>
        </>
      )}
    </header>
  );
}

export function LogoutButton({ role }: { role: "admin" | "client" }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  async function logout() {
    setBusy(true);
    try {
      await fetch("/api/auth/logout", { method: "POST" });
    } catch {
      /* continua para a página de login */
    }
    router.push(role === "admin" ? "/login/admin?loggedOut=1" : "/login/cliente?loggedOut=1");
    router.refresh();
  }
  return (
    <button
      onClick={logout}
      disabled={busy}
      className="inline-flex items-center gap-2 rounded-full border border-white/15 px-4 py-2 text-sm font-medium text-zinc-100 transition hover:border-red-400/50 hover:bg-red-500/10 hover:text-red-200 disabled:opacity-50"
    >
      <LogOut className="h-4 w-4" />
      {busy ? "A sair…" : "Sair (logout)"}
    </button>
  );
}

export function initials(name: string) {
  return name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join("");
}
