import { randomBytes, scrypt as scryptCb, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { db } from "./db";
import { cache } from "react";
import { ADMIN_COOKIE, ADMIN_MINUTES, SESSION_COOKIE, SESSION_DAYS, makeAdminToken, makeToken, readAdminToken, readToken } from "./auth-token";
import type { Me } from "./perm";

const scrypt = promisify(scryptCb) as (pw: string, salt: Buffer, len: number) => Promise<Buffer>;

export async function hashPassword(password: string) {
  const salt = randomBytes(16);
  const key = await scrypt(password, salt, 64);
  return `scrypt:${salt.toString("base64")}:${key.toString("base64")}`;
}

export async function checkPassword(password: string, stored: string) {
  const [kind, salt, key] = stored.split(":");
  if (kind !== "scrypt" || !salt || !key) return false;
  const want = Buffer.from(key, "base64");
  const got = await scrypt(password, Buffer.from(salt, "base64"), want.length);
  return timingSafeEqual(want, got);
}

export async function startSession(userId: number) {
  (await cookies()).set(SESSION_COOKIE, makeToken(userId), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_DAYS * 86400,
  });
}

export async function endSession() {
  const jar = await cookies();
  jar.delete(SESSION_COOKIE);
  jar.delete(ADMIN_COOKIE);
}

/** The signed-in user (with their family member), or null. Cached for one request. */
export const currentUser = cache(async function currentUser() {
  const id = readToken((await cookies()).get(SESSION_COOKIE)?.value);
  if (!id) return null;
  return db.user.findUnique({ where: { id }, include: { member: true } });
});

/** For server actions and route handlers: stops anyone who isn't signed in. */
export async function requireUser() {
  const user = await currentUser();
  if (!user) redirect("/login");
  return user;
}

// ---------- admin mode

const ADMIN_KEY = "adminPassword";

/** Who is signed in and whether admin mode is unlocked. Redirects to the login page if nobody is. */
export const getMe = cache(async function getMe(): Promise<Me> {
  const user = await requireUser();
  const admin = readAdminToken((await cookies()).get(ADMIN_COOKIE)?.value, user.id);
  return { memberId: user.memberId, name: user.member.name, admin };
});

/** Like getMe, but null when nobody is signed in (for the layout). */
export async function getMeOrNull(): Promise<Me | null> {
  return (await currentUser()) ? getMe() : null;
}

export async function hasAdminPassword() {
  return !!(await db.setting.findUnique({ where: { key: ADMIN_KEY } }));
}

export async function setAdminPassword(password: string) {
  const value = await hashPassword(password);
  await db.setting.upsert({ where: { key: ADMIN_KEY }, create: { key: ADMIN_KEY, value }, update: { value } });
}

/** Checks the admin password and, if right, unlocks admin mode for a while. */
export async function unlockAdminMode(password: string): Promise<"ok" | "wrong" | "unset"> {
  const user = await requireUser();
  const row = await db.setting.findUnique({ where: { key: ADMIN_KEY } });
  if (!row) return "unset";
  if (!(await checkPassword(password, row.value))) return "wrong";
  (await cookies()).set(ADMIN_COOKIE, makeAdminToken(user.id), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: ADMIN_MINUTES * 60,
  });
  return "ok";
}

export async function lockAdminMode() {
  (await cookies()).delete(ADMIN_COOKIE);
}
