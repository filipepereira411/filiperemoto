import { createHash, randomBytes, scryptSync, timingSafeEqual } from "crypto";
import { cookies } from "next/headers";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { sessions, users } from "@/db/schema";

export type Role = "admin" | "client";
export const SESSION_COOKIE = "lume_session";

export function hashPassword(password: string, salt?: string) {
  const s = salt ?? randomBytes(16).toString("hex");
  const hash = scryptSync(password, s, 64).toString("hex");
  return { salt: s, hash };
}

export function verifyPassword(password: string, salt: string, expected: string) {
  const { hash } = hashPassword(password, salt);
  const a = Buffer.from(hash, "hex");
  const b = Buffer.from(expected, "hex");
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

/** Código pessoal estilo Filipe Remoto: XXXX-XXXX (alfabeto sem confusões) */
export function generatePersonalCode() {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const bytes = randomBytes(8);
  let raw = "";
  for (let i = 0; i < 8; i++) raw += alphabet[bytes[i] % alphabet.length];
  return `${raw.slice(0, 4)}-${raw.slice(4)}`;
}

export function normalizeCode(input: string) {
  const clean = input.toUpperCase().replace(/[^A-Z0-9]/g, "");
  if (clean.length !== 8) return null;
  return `${clean.slice(0, 4)}-${clean.slice(4)}`;
}

function tokenHash(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

export async function createSession(userId: number, req?: Request) {
  const reqAny = req as (Request & { headers?: Headers }) | undefined;
  const ua = reqAny?.headers?.get?.("user-agent") ?? null;
  const ip =
    reqAny?.headers?.get?.("x-forwarded-for")?.split(",")[0]?.trim() ?? null;
  const token = randomBytes(32).toString("hex");
  const expiresAt = new Date(Date.now() + 1000 * 60 * 60 * 24 * 7);
  await db.insert(sessions).values({
    userId,
    token: tokenHash(token),
    userAgent: ua,
    ip,
    expiresAt,
  });
  await db
    .update(users)
    .set({ lastLoginAt: new Date() })
    .where(eq(users.id, userId));
  return token;
}

export async function setSessionCookie(token: string) {
  const jar = await cookies();
  jar.set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 7,
    secure: process.env.NODE_ENV === "production",
  });
}

export async function destroyCurrentSession() {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (token) {
    try {
      await db
        .delete(sessions)
        .where(eq(sessions.token, tokenHash(token)));
    } catch {
      /* sessão já inexistente */
    }
  }
  jar.delete(SESSION_COOKIE);
}

export type PublicUser = typeof users.$inferSelect;

export async function getCurrentUser(): Promise<PublicUser | null> {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (!token) return null;
  const [sess] = await db
    .select()
    .from(sessions)
    .where(eq(sessions.token, tokenHash(token)))
    .limit(1);
  if (!sess || sess.expiresAt.getTime() < Date.now()) return null;
  const [user] = await db
    .select()
    .from(users)
    .where(eq(users.id, sess.userId))
    .limit(1);
  if (!user || user.status === "blocked") return null;
  return user;
}

/** Contas de demonstração (criadas uma única vez). */
const SEED: {
  name: string;
  email: string;
  password: string;
  role: Role;
  code: string;
}[] = [
  {
    name: "Filipe Pereira",
    email: "admin@lume.pt",
    password: "admin123",
    role: "admin",
    code: "7K2M-9QXD",
  },
  {
    name: "Maria Santos",
    email: "cliente@lume.pt",
    password: "cliente123",
    role: "client",
    code: "4PL8-K2XD",
  },
  {
    name: "João Almeida",
    email: "joao@lume.pt",
    password: "cliente123",
    role: "client",
    code: "9QW3-M7RA",
  },
  {
    name: "Ana Beatriz",
    email: "ana@lume.pt",
    password: "cliente123",
    role: "client",
    code: "5HT6-2ZKJ",
  },
];

let seeded = false;
export async function ensureSeed() {
  if (seeded) return;
  seeded = true;
  const existing = await db.select({ id: users.id }).from(users).limit(1);
  if (existing.length > 0) return;
  for (const s of SEED) {
    const { salt, hash } = hashPassword(s.password);
    await db.insert(users).values({
      name: s.name,
      email: s.email,
      passwordHash: hash,
      salt,
      role: s.role,
      status: "active",
      personalCode: s.code,
    });
  }
}
