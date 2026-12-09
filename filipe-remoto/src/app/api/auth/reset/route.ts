import { NextResponse } from "next/server";
import { and, desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { passwordResets, sessions, users } from "@/db/schema";
import { hashPassword, type Role } from "@/lib/auth";

export const dynamic = "force-dynamic";

/** Passo 2: valida o código de 6 dígitos e grava a nova palavra-passe. */
export async function POST(req: Request) {
  try {
    const body = await req.json().catch(() => ({}));
    const email = String(body.email ?? "").trim().toLowerCase();
    const code = String(body.code ?? "").trim();
    const newPassword = String(body.newPassword ?? "");
    const role = body.role as Role;

    if (!/^\d{6}$/.test(code)) {
      return NextResponse.json({ error: "O código tem 6 dígitos." }, { status: 400 });
    }
    if (newPassword.length < 6) {
      return NextResponse.json(
        { error: "A nova palavra-passe precisa de pelo menos 6 caracteres." },
        { status: 400 },
      );
    }

    const [user] = await db
      .select()
      .from(users)
      .where(eq(users.email, email))
      .limit(1);
    if (!user || user.role !== role) {
      return NextResponse.json({ error: "Conta não encontrada neste portal." }, { status: 404 });
    }

    const [reset] = await db
      .select()
      .from(passwordResets)
      .where(
        and(
          eq(passwordResets.userId, user.id),
          eq(passwordResets.code, code),
          eq(passwordResets.used, false),
        ),
      )
      .orderBy(desc(passwordResets.createdAt))
      .limit(1);

    if (!reset) {
      return NextResponse.json(
        { error: "Código inválido. Pede um código novo e tenta outra vez." },
        { status: 400 },
      );
    }
    if (reset.expiresAt.getTime() < Date.now()) {
      return NextResponse.json(
        { error: "Este código expirou (15 min). Pede um código novo." },
        { status: 400 },
      );
    }

    const { salt, hash } = hashPassword(newPassword);
    await db
      .update(users)
      .set({ passwordHash: hash, salt })
      .where(eq(users.id, user.id));
    await db
      .update(passwordResets)
      .set({ used: true })
      .where(eq(passwordResets.id, reset.id));
    // Todas as sessões antigas são terminadas: é preciso entrar de novo.
    await db.delete(sessions).where(eq(sessions.userId, user.id));

    return NextResponse.json({ ok: true });
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: "Erro no servidor. Tenta novamente." }, { status: 500 });
  }
}
