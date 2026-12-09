import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { users } from "@/db/schema";
import { generatePersonalCode, getCurrentUser } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function POST() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Sessão expirada. Faz login." }, { status: 401 });
  }
  let code = generatePersonalCode();
  for (let i = 0; i < 8; i++) {
    const [dup] = await db
      .select({ id: users.id })
      .from(users)
      .where(eq(users.personalCode, code))
      .limit(1);
    if (!dup) break;
    code = generatePersonalCode();
  }
  await db.update(users).set({ personalCode: code }).where(eq(users.id, user.id));
  return NextResponse.json({ ok: true, code });
}
