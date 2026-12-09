import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { passwordResets, sessions, users } from "@/db/schema";
import {
  generatePersonalCode,
  getCurrentUser,
  hashPassword,
  type Role,
} from "@/lib/auth";

export const dynamic = "force-dynamic";

async function requireAdmin() {
  const me = await getCurrentUser();
  if (!me || me.role !== "admin") return null;
  return me;
}

/** Criar utilizador (cliente ou admin) a partir do painel. */
export async function POST(req: Request) {
  const me = await requireAdmin();
  if (!me) return NextResponse.json({ error: "Acesso reservado a administradores." }, { status: 403 });

  const body = await req.json().catch(() => ({}));
  const name = String(body.name ?? "").trim();
  const email = String(body.email ?? "").trim().toLowerCase();
  const password = String(body.password ?? "");
  const role: Role = body.role === "admin" ? "admin" : "client";

  if (name.length < 2 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || password.length < 6) {
    return NextResponse.json(
      { error: "Preenche nome, um e-mail válido e uma palavra-passe com 6+ caracteres." },
      { status: 400 },
    );
  }
  const [existing] = await db
    .select({ id: users.id })
    .from(users)
    .where(eq(users.email, email))
    .limit(1);
  if (existing) {
    return NextResponse.json({ error: "Já existe uma conta com esse e-mail." }, { status: 409 });
  }
  const { salt, hash } = hashPassword(password);
  await db.insert(users).values({
    name,
    email,
    passwordHash: hash,
    salt,
    role,
    status: "active",
    personalCode: generatePersonalCode(),
  });
  return NextResponse.json({ ok: true });
}

/** Ações: block | unblock | delete | reset (gera código de recuperação) */
export async function PATCH(req: Request) {
  const me = await requireAdmin();
  if (!me) return NextResponse.json({ error: "Acesso reservado a administradores." }, { status: 403 });

  const body = await req.json().catch(() => ({}));
  const id = Number(body.id);
  const action = String(body.action ?? "");
  if (!id) return NextResponse.json({ error: "Utilizador inválido." }, { status: 400 });

  const [target] = await db.select().from(users).where(eq(users.id, id)).limit(1);
  if (!target) return NextResponse.json({ error: "Utilizador não encontrado." }, { status: 404 });

  if (action === "block" || action === "unblock") {
    if (target.id === me.id) {
      return NextResponse.json({ error: "Não podes bloquear a tua própria conta." }, { status: 400 });
    }
    const status = action === "block" ? "blocked" : "active";
    await db.update(users).set({ status }).where(eq(users.id, id));
    if (status === "blocked") await db.delete(sessions).where(eq(sessions.userId, id));
    return NextResponse.json({ ok: true });
  }

  if (action === "delete") {
    if (target.id === me.id) {
      return NextResponse.json({ error: "Não podes apagar a tua própria conta." }, { status: 400 });
    }
    if (target.role === "admin") {
      const admins = await db
        .select({ id: users.id })
        .from(users)
        .where(eq(users.role, "admin"));
      if (admins.length <= 1) {
        return NextResponse.json({ error: "Tem de existir pelo menos um administrador." }, { status: 400 });
      }
    }
    await db.delete(users).where(eq(users.id, id));
    return NextResponse.json({ ok: true });
  }

  if (action === "reset") {
    await db
      .update(passwordResets)
      .set({ used: true })
      .where(eq(passwordResets.userId, id));
    const code = String(Math.floor(100000 + Math.random() * 900000));
    await db.insert(passwordResets).values({
      userId: id,
      code,
      expiresAt: new Date(Date.now() + 1000 * 60 * 15),
    });
    return NextResponse.json({ ok: true, code, email: target.email });
  }

  return NextResponse.json({ error: "Ação desconhecida." }, { status: 400 });
}
