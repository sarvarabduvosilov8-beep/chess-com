import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
export const runtime = 'nodejs';
export async function GET(req: NextRequest) {
  const category = req.nextUrl.searchParams.get('category') || 'RAPID';
  if (!['BULLET','BLITZ','RAPID','CLASSICAL'].includes(category)) return NextResponse.json({ error: 'Invalid category' }, { status: 400 });
  const rows = await prisma.rating.findMany({ where: { category: category as never, user: { bannedAt: null } }, orderBy: [{ value: 'desc' }, { wins: 'desc' }], take: 100, select: { value: true, games: true, wins: true, user: { select: { id: true, username: true, displayName: true, avatarUrl: true, country: true } } } });
  return NextResponse.json({ leaderboard: rows });
}
