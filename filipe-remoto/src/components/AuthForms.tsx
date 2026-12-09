"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Copy,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  Mail,
  ShieldCheck,
  User,
  Zap,
} from "lucide-react";

type Role = "admin" | "client";

const PORTAL = {
  client: {
    login: "/login/cliente",
    forgot: "/esqueci-senha/cliente",
    label: "Cliente",
    demoEmail: "cliente@lume.pt",
    demoPassword: "cliente123",
  },
  admin: {
    login: "/login/admin",
    forgot: "/esqueci-senha/admin",
    label: "Administrador",
    demoEmail: "admin@lume.pt",
    demoPassword: "admin123",
  },
} as const;

function Field({
  label,
  icon,
  children,
}: {
  label: string;
  icon: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <label className="block">
      <span className="mb-1.5 block font-mono text-[11px] uppercase tracking-[0.16em] text-zinc-400">
        {label}
      </span>
      <span className="relative block">
        <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-zinc-500">
          {icon}
        </span>
        {children}
      </span>
    </label>
  );
}

function PasswordInput({
  value,
  onChange,
  placeholder,
  autoComplete = "current-password",
}: {
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  autoComplete?: string;
}) {
  const [show, setShow] = useState(false);
  return (
    <>
      <input
        type={show ? "text" : "password"}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder ?? "••••••••"}
        autoComplete={autoComplete}
        required
        className="input-lume pr-12"
      />
      <button
        type="button"
        onClick={() => setShow((s) => !s)}
        className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-500 transition hover:text-zinc-200"
        aria-label={show ? "Esconder palavra-passe" : "Mostrar palavra-passe"}
      >
        {show ? <EyeOff className="h-4.5 w-4.5" /> : <Eye className="h-4.5 w-4.5" />}
      </button>
    </>
  );
}

function ErrorBox({ error }: { error: string }) {
  if (!error) return null;
  return (
    <div className="flex items-start gap-2.5 rounded-xl border border-red-400/30 bg-red-500/10 px-4 py-3 text-sm text-red-200">
      <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-red-300" />
      <span>{error}</span>
    </div>
  );
}

export function LoginForm({
  role,
  justLoggedOut,
  justReset,
}: {
  role: Role;
  justLoggedOut?: boolean;
  justReset?: boolean;
}) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const portal = PORTAL[role];
  const other: Role = role === "admin" ? "client" : "admin";

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password, role }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error ?? "Não foi possível entrar.");
        setBusy(false);
        return;
      }
      router.push(data.redirect ?? (role === "admin" ? "/admin" : "/cliente"));
      router.refresh();
    } catch {
      setError("Erro de rede. Verifica a ligação e tenta outra vez.");
      setBusy(false);
    }
  }

  function fillDemo() {
    setEmail(portal.demoEmail);
    setPassword(portal.demoPassword);
    setError("");
  }

  return (
    <div className="fade-up">
      {justLoggedOut && (
        <div className="mb-4 flex items-start gap-2.5 rounded-xl border border-emerald-400/30 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-200">
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
          Sessão terminada. Até já — entra outra vez quando quiseres.
        </div>
      )}
      {justReset && (
        <div className="mb-4 flex items-start gap-2.5 rounded-xl border border-emerald-400/30 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-200">
          <KeyRound className="mt-0.5 h-4 w-4 shrink-0" />
          Palavra-passe atualizada. Já podes entrar com a nova.
        </div>
      )}

      <form onSubmit={submit} className="space-y-4">
        <Field label="E-mail" icon={<Mail className="h-4.5 w-4.5" />}>
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder={role === "admin" ? "admin@lume.pt" : "voce@exemplo.pt"}
            autoComplete="email"
            required
            className="input-lume"
          />
        </Field>

        <div>
          <Field label="Palavra-passe" icon={<Lock className="h-4.5 w-4.5" />}>
            <PasswordInput value={password} onChange={setPassword} />
          </Field>
          <div className="mt-2 text-right">
            <Link
              href={portal.forgot}
              className="text-sm text-zinc-400 underline-offset-4 transition hover:text-orange-300 hover:underline"
            >
              Esqueci a palavra-passe
            </Link>
          </div>
        </div>

        <ErrorBox error={error} />

        <button
          type="submit"
          disabled={busy}
          className="btn-fire flex w-full items-center justify-center gap-2 rounded-xl px-5 py-3.5 text-[15px] font-bold text-white"
        >
          {busy ? (
            "A entrar…"
          ) : (
            <>
              Entrar como {role === "admin" ? "Administrador" : "Cliente"}
              <ArrowRight className="h-4.5 w-4.5" />
            </>
          )}
        </button>
      </form>

      <button
        type="button"
        onClick={fillDemo}
        className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl border border-dashed border-white/20 px-4 py-2.5 font-mono text-[12px] text-zinc-300 transition hover:border-orange-400/50 hover:bg-orange-500/5 hover:text-orange-200"
      >
        <Zap className="h-3.5 w-3.5" />
        Preencher conta demo · {portal.demoEmail} / {portal.demoPassword}
      </button>

      <div className="mt-6 space-y-2.5 border-t border-white/[0.08] pt-5 text-sm">
        {role === "client" && (
          <p className="text-zinc-400">
            Ainda não tens conta?{" "}
            <Link href="/registo" className="font-semibold text-orange-300 hover:underline">
              Criar conta de cliente
            </Link>
          </p>
        )}
        <p className="text-zinc-400">
          {role === "admin" ? "És cliente?" : "És administrador?"}{" "}
          <Link
            href={PORTAL[other].login}
            className="font-semibold text-zinc-100 underline-offset-4 hover:text-orange-300 hover:underline"
          >
            Entrar no portal {other === "admin" ? "Admin" : "do Cliente"}
          </Link>
        </p>
      </div>
    </div>
  );
}

export function ForgotForm({ role }: { role: Role }) {
  const router = useRouter();
  const portal = PORTAL[role];
  const [step, setStep] = useState<1 | 2>(1);
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [demoCode, setDemoCode] = useState("");
  const [pw1, setPw1] = useState("");
  const [pw2, setPw2] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);

  async function askCode(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      const res = await fetch("/api/auth/forgot", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, role }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error ?? "Não foi possível gerar o código.");
        setBusy(false);
        return;
      }
      setDemoCode(data.demoCode ?? "");
      setStep(2);
    } catch {
      setError("Erro de rede. Tenta outra vez.");
    }
    setBusy(false);
  }

  async function reset(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    if (pw1 !== pw2) {
      setError("As duas palavras-passe não coincidem.");
      return;
    }
    setBusy(true);
    try {
      const res = await fetch("/api/auth/reset", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, code, newPassword: pw1, role }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error ?? "Não foi possível repor a palavra-passe.");
        setBusy(false);
        return;
      }
      router.push(`${portal.login}?reset=1`);
      router.refresh();
    } catch {
      setError("Erro de rede. Tenta outra vez.");
      setBusy(false);
    }
  }

  return (
    <div className="fade-up">
      {/* Passos */}
      <div className="mb-6 flex items-center gap-2 font-mono text-[11px] tracking-[0.14em]">
        <span
          className={`rounded-full px-3 py-1.5 ${step === 1 ? "bg-orange-500/20 text-orange-200" : "bg-white/5 text-zinc-500"}`}
        >
          1 · E-MAIL
        </span>
        <span className="h-px flex-1 bg-white/10" />
        <span
          className={`rounded-full px-3 py-1.5 ${step === 2 ? "bg-orange-500/20 text-orange-200" : "bg-white/5 text-zinc-500"}`}
        >
          2 · CÓDIGO + NOVA PALAVRA-PASSE
        </span>
      </div>

      {step === 1 ? (
        <form onSubmit={askCode} className="space-y-4">
          <Field label="E-mail da conta" icon={<Mail className="h-4.5 w-4.5" />}>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder={role === "admin" ? "admin@lume.pt" : "cliente@lume.pt"}
              required
              className="input-lume"
            />
          </Field>
          <ErrorBox error={error} />
          <button
            type="submit"
            disabled={busy}
            className="btn-fire flex w-full items-center justify-center gap-2 rounded-xl px-5 py-3.5 text-[15px] font-bold text-white"
          >
            {busy ? "A gerar código…" : "Enviar código de recuperação"}
            <ArrowRight className="h-4.5 w-4.5" />
          </button>
          <p className="text-center font-mono text-[11px] leading-relaxed text-zinc-500">
            Recebes um código de 6 dígitos válido por 15 minutos.
            {role === "admin"
              ? " Por segurança, só contas de Administrador são recuperadas aqui."
              : " Só contas de cliente são recuperadas aqui."}
          </p>
        </form>
      ) : (
        <form onSubmit={reset} className="space-y-4">
          {demoCode && (
            <div className="rounded-xl border border-amber-400/30 bg-amber-500/10 px-4 py-3 text-sm text-amber-200">
              <div className="flex items-center justify-between gap-3">
                <span>
                  <strong>Modo demo:</strong> em produção o código iria para{" "}
                  <span className="font-mono">{email}</span>. Usa:
                </span>
                <button
                  type="button"
                  onClick={async () => {
                    await navigator.clipboard.writeText(demoCode).catch(() => {});
                    setCopied(true);
                    setTimeout(() => setCopied(false), 1600);
                  }}
                  className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-amber-300/40 px-2.5 py-1.5 font-mono text-[12px] font-bold hover:bg-amber-400/10"
                >
                  <Copy className="h-3.5 w-3.5" />
                  {copied ? "copiado" : demoCode}
                </button>
              </div>
            </div>
          )}

          <Field label="Código de 6 dígitos" icon={<KeyRound className="h-4.5 w-4.5" />}>
            <input
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
              placeholder="000000"
              inputMode="numeric"
              autoComplete="one-time-code"
              required
              className="input-lume text-center font-mono text-lg tracking-[0.5em]"
            />
          </Field>
          <Field label="Nova palavra-passe" icon={<Lock className="h-4.5 w-4.5" />}>
            <PasswordInput value={pw1} onChange={setPw1} autoComplete="new-password" placeholder="Mín. 6 caracteres" />
          </Field>
          <Field label="Confirmar nova palavra-passe" icon={<ShieldCheck className="h-4.5 w-4.5" />}>
            <PasswordInput value={pw2} onChange={setPw2} autoComplete="new-password" placeholder="Repete a palavra-passe" />
          </Field>

          <ErrorBox error={error} />

          <button
            type="submit"
            disabled={busy}
            className="btn-fire flex w-full items-center justify-center gap-2 rounded-xl px-5 py-3.5 text-[15px] font-bold text-white"
          >
            {busy ? "A guardar…" : "Repor palavra-passe e entrar"}
          </button>
          <button
            type="button"
            onClick={() => {
              setStep(1);
              setCode("");
              setPw1("");
              setPw2("");
              setError("");
            }}
            className="flex w-full items-center justify-center gap-1.5 text-sm text-zinc-400 hover:text-zinc-100"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Pedir outro código para outro e-mail
          </button>
        </form>
      )}

      <div className="mt-6 border-t border-white/[0.08] pt-5 text-sm text-zinc-400">
        Lembrou-te da palavra-passe?{" "}
        <Link href={portal.login} className="font-semibold text-orange-300 hover:underline">
          Voltar ao login {role === "admin" ? "de Admin" : "do Cliente"}
        </Link>
      </div>
    </div>
  );
}

export function RegisterForm() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [pw1, setPw1] = useState("");
  const [pw2, setPw2] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    if (pw1 !== pw2) {
      setError("As duas palavras-passe não coincidem.");
      return;
    }
    setBusy(true);
    try {
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, email, password: pw1 }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error ?? "Não foi possível criar a conta.");
        setBusy(false);
        return;
      }
      router.push("/cliente");
      router.refresh();
    } catch {
      setError("Erro de rede. Tenta outra vez.");
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="fade-up space-y-4">
      <Field label="Nome completo" icon={<User className="h-4.5 w-4.5" />}>
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="O teu nome"
          autoComplete="name"
          required
          className="input-lume"
        />
      </Field>
      <Field label="E-mail" icon={<Mail className="h-4.5 w-4.5" />}>
        <input
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="voce@exemplo.pt"
          autoComplete="email"
          required
          className="input-lume"
        />
      </Field>
      <Field label="Palavra-passe" icon={<Lock className="h-4.5 w-4.5" />}>
        <PasswordInput value={pw1} onChange={setPw1} autoComplete="new-password" placeholder="Mín. 6 caracteres" />
      </Field>
      <Field label="Confirmar palavra-passe" icon={<ShieldCheck className="h-4.5 w-4.5" />}>
        <PasswordInput value={pw2} onChange={setPw2} autoComplete="new-password" placeholder="Repete a palavra-passe" />
      </Field>
      <ErrorBox error={error} />
      <button
        type="submit"
        disabled={busy}
        className="btn-fire flex w-full items-center justify-center gap-2 rounded-xl px-5 py-3.5 text-[15px] font-bold text-white"
      >
        {busy ? "A criar a tua sala…" : "Criar conta de cliente"}
        <ArrowRight className="h-4.5 w-4.5" />
      </button>
      <p className="text-center font-mono text-[11px] leading-relaxed text-zinc-500">
        Ao criar a conta recebes logo o teu código pessoal (ex.: 7K2M-9QXD)
        para ligar telemóvel, PC e tablet. Contas de administrador só são
        criadas dentro do painel Admin.
      </p>
      <p className="text-center text-sm text-zinc-400">
        Já tens conta?{" "}
        <Link href="/login/cliente" className="font-semibold text-orange-300 hover:underline">
          Entrar como cliente
        </Link>
      </p>
    </form>
  );
}
