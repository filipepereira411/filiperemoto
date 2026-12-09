import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { passwordResets, users } from "@/db/schema";
import { ensureSeed, type Role } from "@/lib/auth";

export const dynamic = "force-dynamic";

/**
 * Passo 1 da recuperação: gera um código de 6 dígitos (válido 15 min).
 * Em produção o código iria por e-mail; aqui devolvemos `demoCode`
 * para poderes testar o fluxo completo de ponta a ponta.
 */
export async function POST(req: Request) {
  try {
    await ensureSeed();
    const body = await req.json().catch(() => ({}));
    const email = String(body.email ?? "").trim().toLowerCase();
    const role = body.role as Role;

    if (!email) {
      return NextResponse.json({ error: "Escreve o e-mail da conta." }, { status: 400 });
    }
    if (role !== "admin" && role !== "client") {
      return NextResponse.json({ error: "Perfil inválido." }, { status: 400 });
    }

    const [user] = await db
      .select()
      .from(users)
      .where(eq(users.email, email))
      .limit(1);

    if (!user) {
      return NextResponse.json(
        { error: "Não existe nenhuma conta com esse e-mail." },
        { status: 404 },
      );
    }
    if (user.role !== role) {
      return NextResponse.json(
        {
          error:
            user.role === "admin"
              ? "Esta conta é de Administrador. Recupera a palavra-passe no portal Admin."
              : "Esta conta é de Cliente. Recupera a palavra-passe no portal do Cliente.",
          wrongRole: true,
        },
        { status: 403 },
      );
    }
    if (user.status === "blocked") {
      return NextResponse.json(
        { error: "Esta conta está bloqueada. Fala com um administrador." },
        { status: 403 },
      );
    }

    // Invalida códigos anteriores deste utilizador
    await db
      .update(passwordResets)
      .set({ used: true })
      .where(eq(passwordResets.userId, user.id));

    const code = String(Math.floor(100000 + Math.random() * 900000));
    const expiresAt = new Date(Date.now() + 1000 * 60 * 15);
    await db.insert(passwordResets).values({ userId: user.id, code, expiresAt });

    return NextResponse.json({
      ok: true,
      email: user.email,
      demoCode: code,
      expiresInMinutes: 15,
    });
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: "Erro no servidor. Tenta novamente." }, { status: 500 });
  }
}
