import { NextRequest, NextResponse } from 'next/server';
import { Chess } from 'chess.js';
import { prisma } from '@/lib/prisma';
import { currentUser } from '@/lib/current-user';
export const runtime = 'nodejs';
export async function GET() {
  const me = await currentUser();
  if (!me) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const games = await prisma.game.findMany({ where: { OR: [{ whiteId: me.id }, { blackId: me.id }] }, include: { white: { select: { displayName: true, username: true } }, black: { select: { displayName: true, username: true } } }, orderBy: { createdAt: 'desc' }, take: 50 });
  return NextResponse.json({ games });
}
export async function POST(req: NextRequest) {
  const me = await currentUser();
  if (!me) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  if (me.bannedAt) return NextResponse.json({ error: 'Account suspended' }, { status: 403 });
  const body = await req.json().catch(() => ({}));
  const control = ['BULLET','BLITZ','RAPID','CLASSICAL'].includes(body.timeControl) ? body.timeControl : 'RAPID';
  const initialTime = Number.isInteger(body.initialTime) ? Math.min(3600, Math.max(60, body.initialTime)) : 600;
  const game = await prisma.game.create({ data: { whiteId: me.id, status: 'ACTIVE', timeControl: control, initialTime, increment: Math.min(30, Math.max(0, Number(body.increment) || 0)), fen: new Chess().fen(), moves: [], startedAt: new Date() } });
  return NextResponse.json({ game }, { status: 201 });
}
