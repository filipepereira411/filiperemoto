import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { users } from "@/db/schema";
import { getCurrentUser, hashPassword, verifyPassword } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Sessão expirada. Faz login." }, { status: 401 });
  }
  const body = await req.json().catch(() => ({}));
  const current = String(body.current ?? "");
  const next = String(body.next ?? "");
  if (!verifyPassword(current, user.salt, user.passwordHash)) {
    return NextResponse.json({ error: "A palavra-passe atual está incorreta." }, { status: 401 });
  }
  if (next.length < 6) {
    return NextResponse.json(
      { error: "A nova palavra-passe precisa de pelo menos 6 caracteres." },
      { status: 400 },
    );
  }
  const { salt, hash } = hashPassword(next);
  await db.update(users).set({ passwordHash: hash, salt }).where(eq(users.id, user.id));
  return NextResponse.json({ ok: true });
}
