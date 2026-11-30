import { createHmac, timingSafeEqual } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { createSession, sessionCookieName, sessionMaxAge } from "@/lib/session";

export const runtime = "nodejs";
const MAX_AUTH_AGE_SECONDS = 60 * 60 * 24;

function verifyTelegramInitData(initData: string, botToken: string) {
  const params = new URLSearchParams(initData);
  const receivedHash = params.get("hash");
  const authDate = Number(params.get("auth_date"));
  if (!receivedHash || !Number.isFinite(authDate)) return null;
  const now = Math.floor(Date.now() / 1000);
  if (authDate > now + 60 || now - authDate > MAX_AUTH_AGE_SECONDS) return null;
  params.delete("hash");
  const dataCheckString = [...params.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([key, value]) => `${key}=${value}`).join("\n");
  const secretKey = createHmac("sha256", "WebAppData").update(botToken).digest();
  const calculated = createHmac("sha256", secretKey).update(dataCheckString).digest();
  let supplied: Buffer;
  try { supplied = Buffer.from(receivedHash, "hex"); } catch { return null; }
  if (supplied.length !== calculated.length || !timingSafeEqual(supplied, calculated)) return null;
  try {
    const user = JSON.parse(params.get("user") ?? "null");
    if (!user || !Number.isSafeInteger(user.id)) return null;
    return user as { id: number; username?: string; first_name?: string; last_name?: string; photo_url?: string };
  } catch { return null; }
}

export async function POST(request: NextRequest) {
  const botToken = process.env.TELEGRAM_BOT_TOKEN;
  if (!botToken || !process.env.AUTH_SECRET) return NextResponse.json({ error: "Telegram auth is not configured" }, { status: 503 });
  let body: { initData?: string };
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Invalid JSON" }, { status: 400 }); }
  if (!body.initData || body.initData.length > 10_000) return NextResponse.json({ error: "Missing initData" }, { status: 400 });
  const telegramUser = verifyTelegramInitData(body.initData, botToken);
  if (!telegramUser) return NextResponse.json({ error: "Telegram verification failed" }, { status: 401 });

  const displayName = [telegramUser.first_name, telegramUser.last_name].filter(Boolean).join(" ").trim() || `Player ${telegramUser.id}`;
  const user = await prisma.user.upsert({
    where: { telegramId: String(telegramUser.id) },
    create: { telegramId: String(telegramUser.id), username: telegramUser.username ?? null, displayName, avatarUrl: telegramUser.photo_url ?? null },
    update: { username: telegramUser.username ?? null, displayName, avatarUrl: telegramUser.photo_url ?? null },
    select: { id: true, username: true, displayName: true, avatarUrl: true, role: true },
  });
  const response = NextResponse.json({ user });
  response.cookies.set(sessionCookieName, createSession(user.id), { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", maxAge: sessionMaxAge });
  return response;
}
