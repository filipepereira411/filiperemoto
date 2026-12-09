import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { connections, users } from "@/db/schema";
import { getCurrentUser, normalizeCode } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Sessão expirada. Faz login." }, { status: 401 });
  }
  const body = await req.json().catch(() => ({}));
  const code = normalizeCode(String(body.code ?? ""));
  if (!code) {
    return NextResponse.json(
      { error: "Escreve um código válido no formato XXXX-XXXX." },
      { status: 400 },
    );
  }
  if (code === user.personalCode) {
    return NextResponse.json({ error: "Esse é o teu próprio código." }, { status: 400 });
  }
  const [owner] = await db
    .select()
    .from(users)
    .where(eq(users.personalCode, code))
    .limit(1);
  if (!owner) {
    return NextResponse.json(
      { error: "Nenhum utilizador encontrado com esse código." },
      { status: 404 },
    );
  }
  await db.insert(connections).values({ ownerId: owner.id, guestId: user.id, code });
  return NextResponse.json({
    ok: true,
    owner: { id: owner.id, name: owner.name, role: owner.role },
  });
}
