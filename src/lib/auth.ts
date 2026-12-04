import { createHmac, timingSafeEqual } from "node:crypto";
import type { AstroCookies } from "astro";
import { env } from "./env";

const COOKIE = "admin_session";
const MAX_AGE = 60 * 60 * 24 * 30; // 30 days

function secret(): string {
  const s = env("SESSION_SECRET") ?? env("ADMIN_PASSWORD");
  if (!s) throw new Error("Set ADMIN_PASSWORD (and ideally SESSION_SECRET) to use the admin.");
  return s;
}

const sign = (value: string) => createHmac("sha256", secret()).update(value).digest("base64url");

function safeEqual(a: string, b: string) {
  const ab = Buffer.from(a), bb = Buffer.from(b);
  return ab.length === bb.length && timingSafeEqual(ab, bb);
}

export function checkPassword(input: string): boolean {
  const pw = env("ADMIN_PASSWORD");
  return !!pw && safeEqual(sign(input), sign(pw));
}

export function startSession(cookies: AstroCookies, secure: boolean) {
  const exp = String(Math.floor(Date.now() / 1000) + MAX_AGE);
  cookies.set(COOKIE, `${exp}.${sign(exp)}`, {
    httpOnly: true, secure, sameSite: "strict", path: "/", maxAge: MAX_AGE,
  });
}

export function endSession(cookies: AstroCookies) {
  cookies.delete(COOKIE, { path: "/" });
}

export function isLoggedIn(cookies: AstroCookies): boolean {
  const raw = cookies.get(COOKIE)?.value;
  if (!raw || !env("ADMIN_PASSWORD")) return false;
  const [exp, sig] = raw.split(".");
  if (!exp || !sig || !safeEqual(sig, sign(exp))) return false;
  return Number(exp) > Date.now() / 1000;
}
