import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { currentUser } from '@/lib/current-user';
export const runtime = 'nodejs';
export async function POST(req: NextRequest) {
  const me = await currentUser();
  if (!me) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const body = await req.json().catch(() => ({}));
  const reason = typeof body.reason === 'string' ? body.reason.trim().slice(0, 120) : '';
  if (!reason) return NextResponse.json({ error: 'Reason required' }, { status: 400 });
  const report = await prisma.report.create({ data: { reporterId: me.id, targetId: typeof body.targetId === 'string' ? body.targetId : undefined, gameId: typeof body.gameId === 'string' ? body.gameId : undefined, reason, details: typeof body.details === 'string' ? body.details.slice(0, 2000) : undefined } });
  return NextResponse.json({ report }, { status: 201 });
}
