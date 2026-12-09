import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { sessions } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";

export const dynamic = "force-dynamic";

/** Revoga uma sessão: dono da sessão ou um administrador. */
export async function POST(req: Request) {
  const me = await getCurrentUser();
  if (!me) return NextResponse.json({ error: "Sessão expirada." }, { status: 401 });
  const body = await req.json().catch(() => ({}));
  const id = Number(body.id);
  if (!id) return NextResponse.json({ error: "Sessão inválida." }, { status: 400 });
  const [sess] = await db.select().from(sessions).where(eq(sessions.id, id)).limit(1);
  if (!sess) return NextResponse.json({ error: "Sessão não encontrada." }, { status: 404 });
  if (sess.userId !== me.id && me.role !== "admin") {
    return NextResponse.json({ error: "Sem permissão." }, { status: 403 });
  }
  await db.delete(sessions).where(eq(sessions.id, id));
  return NextResponse.json({ ok: true });
}
