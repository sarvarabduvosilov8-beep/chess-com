import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { currentUser } from '@/lib/current-user';
export const runtime = 'nodejs';
export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const me = await currentUser(); if (!me) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const { id } = await params;
  const game = await prisma.game.findFirst({ where: { id, OR: [{ whiteId: me.id }, { blackId: me.id }] }, include: { white: true, black: true } });
  if (!game) return NextResponse.json({ error: 'Game not found' }, { status: 404 });
  const pgn = game.pgn || '';
  return new NextResponse(pgn, { headers: { 'Content-Type': 'application/x-chess-pgn; charset=utf-8', 'Content-Disposition': `attachment; filename="chess-uz-${game.id}.pgn"` } });
}
