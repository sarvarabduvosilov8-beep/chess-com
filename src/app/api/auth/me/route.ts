import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { sessionCookieName, verifySession } from "@/lib/session";
export const runtime = "nodejs";
export async function GET(request: NextRequest) {
  const session = verifySession(request.cookies.get(sessionCookieName)?.value);
  if (!session) return NextResponse.json({ user: null }, { status: 401 });
  const user = await prisma.user.findUnique({ where: { id: session.sub }, select: { id: true, username: true, displayName: true, avatarUrl: true, role: true, createdAt: true } });
  if (!user) return NextResponse.json({ user: null }, { status: 401 });
  return NextResponse.json({ user });
}
