import { createHmac, timingSafeEqual } from "node:crypto";

const COOKIE_NAME = "chessuz_session";
const TTL_SECONDS = 60 * 60 * 24 * 7;

type SessionPayload = { sub: string; exp: number };
function secret() {
  const value = process.env.AUTH_SECRET;
  if (!value || value.length < 32) throw new Error("AUTH_SECRET must contain at least 32 characters");
  return value;
}
function sign(value: string) {
  return createHmac("sha256", secret()).update(value).digest("base64url");
}
export function createSession(userId: string) {
  const payload: SessionPayload = { sub: userId, exp: Math.floor(Date.now() / 1000) + TTL_SECONDS };
  const encoded = Buffer.from(JSON.stringify(payload)).toString("base64url");
  return `${encoded}.${sign(encoded)}`;
}
export function verifySession(token?: string | null): SessionPayload | null {
  if (!token) return null;
  const [encoded, signature] = token.split(".");
  if (!encoded || !signature) return null;
  const expected = Buffer.from(sign(encoded));
  const actual = Buffer.from(signature);
  if (expected.length !== actual.length || !timingSafeEqual(expected, actual)) return null;
  try {
    const payload = JSON.parse(Buffer.from(encoded, "base64url").toString("utf8")) as SessionPayload;
    if (!payload.sub || payload.exp < Math.floor(Date.now() / 1000)) return null;
    return payload;
  } catch { return null; }
}
export const sessionCookieName = COOKIE_NAME;
export const sessionMaxAge = TTL_SECONDS;
