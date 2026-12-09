import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { users } from "@/db/schema";
import {
  createSession,
  ensureSeed,
  generatePersonalCode,
  hashPassword,
  setSessionCookie,
} from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  try {
    await ensureSeed();
    const body = await req.json().catch(() => ({}));
    const name = String(body.name ?? "").trim();
    const email = String(body.email ?? "").trim().toLowerCase();
    const password = String(body.password ?? "");

    if (name.length < 2) {
      return NextResponse.json({ error: "Escreve o teu nome completo." }, { status: 400 });
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return NextResponse.json({ error: "Esse e-mail não parece válido." }, { status: 400 });
    }
    if (password.length < 6) {
      return NextResponse.json(
        { error: "A palavra-passe precisa de pelo menos 6 caracteres." },
        { status: 400 },
      );
    }

    const [existing] = await db
      .select({ id: users.id, role: users.role })
      .from(users)
      .where(eq(users.email, email))
      .limit(1);
    if (existing) {
      return NextResponse.json(
        {
          error:
            existing.role === "admin"
              ? "Esse e-mail já é uma conta de Administrador. Entra pelo portal Admin."
              : "Já existe uma conta de cliente com esse e-mail. Faz login.",
        },
        { status: 409 },
      );
    }

    const { salt, hash } = hashPassword(password);
    let code = generatePersonalCode();
    // Garante código pessoal único (colisão é raríssima, mas tentamos 5x)
    for (let i = 0; i < 5; i++) {
      const [dup] = await db
        .select({ id: users.id })
        .from(users)
        .where(eq(users.personalCode, code))
        .limit(1);
      if (!dup) break;
      code = generatePersonalCode();
    }

    const [user] = await db
      .insert(users)
      .values({
        name,
        email,
        passwordHash: hash,
        salt,
        role: "client",
        status: "active",
        personalCode: code,
      })
      .returning({ id: users.id });

    const token = await createSession(user.id, req);
    await setSessionCookie(token);
    return NextResponse.json({ ok: true, redirect: "/cliente" });
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: "Erro no servidor. Tenta novamente." }, { status: 500 });
  }
}
