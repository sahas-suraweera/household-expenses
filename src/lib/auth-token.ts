// Signed session tokens. Shared by the proxy and server code; no database access here.
import { createHmac, timingSafeEqual } from "node:crypto";

export const SESSION_COOKIE = "fm_session";
export const SESSION_DAYS = 30;

function secret() {
  const s = process.env.AUTH_SECRET;
  if (!s || s.length < 32) throw new Error("AUTH_SECRET must be set (32+ characters).");
  return s;
}

function sign(payload: string) {
  return createHmac("sha256", secret()).update(payload).digest("base64url");
}

/** token = "<userId>.<expiresMs>.<signature>" */
export function makeToken(userId: number) {
  const payload = `${userId}.${Date.now() + SESSION_DAYS * 86400000}`;
  return `${payload}.${sign(payload)}`;
}

/** Returns the user id if the token is genuine and not expired. */
export function readToken(token: string | undefined): number | null {
  if (!token) return null;
  const parts = token.split(".");
  if (parts.length !== 3) return null;
  const [id, exp, sig] = parts;
  const expected = Buffer.from(sign(`${id}.${exp}`));
  const given = Buffer.from(sig);
  if (expected.length !== given.length || !timingSafeEqual(expected, given)) return null;
  if (Number(exp) < Date.now()) return null;
  return Number(id) || null;
}

// ---------- admin mode: a short-lived unlock, tied to the signed-in user

export const ADMIN_COOKIE = "fm_admin";
export const ADMIN_MINUTES = 30;

/** token = "<userId>.<expiresMs>.<signature>", signed under a separate "admin" label */
export function makeAdminToken(userId: number) {
  const payload = `${userId}.${Date.now() + ADMIN_MINUTES * 60000}`;
  return `${payload}.${sign(`admin.${payload}`)}`;
}

/** True if the admin token is genuine, unexpired and belongs to this user. */
export function readAdminToken(token: string | undefined, userId: number): boolean {
  if (!token) return false;
  const parts = token.split(".");
  if (parts.length !== 3) return false;
  const [id, exp, sig] = parts;
  const expected = Buffer.from(sign(`admin.${id}.${exp}`));
  const given = Buffer.from(sig);
  if (expected.length !== given.length || !timingSafeEqual(expected, given)) return false;
  return Number(exp) >= Date.now() && Number(id) === userId;
}
