import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { users } from "@/db/schema";
import {
  createSession,
  ensureSeed,
  setSessionCookie,
  verifyPassword,
  type Role,
} from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  try {
    await ensureSeed();
    const body = await req.json().catch(() => ({}));
    const email = String(body.email ?? "").trim().toLowerCase();
    const password = String(body.password ?? "");
    const role = body.role as Role;

    if (!email || !password) {
      return NextResponse.json(
        { error: "Preenche o e-mail e a palavra-passe." },
        { status: 400 },
      );
    }
    if (role !== "admin" && role !== "client") {
      return NextResponse.json(
        { error: "Perfil inválido. Escolhe Cliente ou Administrador." },
        { status: 400 },
      );
    }

    const [user] = await db
      .select()
      .from(users)
      .where(eq(users.email, email))
      .limit(1);

    if (!user) {
      return NextResponse.json(
        { error: "Não existe nenhuma conta com esse e-mail." },
        { status: 401 },
      );
    }

    // Portais separados: cada conta só entra pela sua própria porta.
    if (user.role !== role) {
      return NextResponse.json(
        {
          error:
            user.role === "admin"
              ? "Esta conta é de Administrador. Usa o portal Admin (/login/admin)."
              : "Esta conta é de Cliente. Usa o portal do Cliente (/login/cliente).",
          wrongRole: true,
        },
        { status: 403 },
      );
    }

    if (user.status === "blocked") {
      return NextResponse.json(
        { error: "Esta conta foi bloqueada por um administrador." },
        { status: 403 },
      );
    }

    if (!verifyPassword(password, user.salt, user.passwordHash)) {
      return NextResponse.json(
        { error: "Palavra-passe incorreta. Tenta novamente ou recupera o acesso." },
        { status: 401 },
      );
    }

    const token = await createSession(user.id, req);
    await setSessionCookie(token);
    return NextResponse.json({
      ok: true,
      user: { id: user.id, name: user.name, email: user.email, role: user.role },
      redirect: user.role === "admin" ? "/admin" : "/cliente",
    });
  } catch (e) {
    console.error(e);
    return NextResponse.json(
      { error: "Erro no servidor. Tenta novamente daqui a pouco." },
      { status: 500 },
    );
  }
}
