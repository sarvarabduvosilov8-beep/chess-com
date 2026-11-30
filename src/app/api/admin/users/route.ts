import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { currentUser } from '@/lib/current-user';
export const runtime = 'nodejs';
async function admin() { const user = await currentUser(); return user && (user.role === 'ADMIN' || user.role === 'MODERATOR') ? user : null; }
export async function GET(req: NextRequest) {
  const actor = await admin();
  if (!actor) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  const q = req.nextUrl.searchParams.get('q') || '';
  const users = await prisma.user.findMany({ where: q ? { OR: [{ username: { contains: q, mode: 'insensitive' } }, { displayName: { contains: q, mode: 'insensitive' } }] } : {}, select: { id: true, username: true, displayName: true, role: true, bannedAt: true, banReason: true, createdAt: true }, orderBy: { createdAt: 'desc' }, take: 100 });
  const reports = await prisma.report.findMany({ where: { status: 'OPEN' }, include: { reporter: { select: { displayName: true } }, target: { select: { displayName: true } } }, take: 50, orderBy: { createdAt: 'desc' } });
  return NextResponse.json({ users, reports });
}
export async function PATCH(req: NextRequest) {
  const actor = await admin();
  if (!actor || actor.role !== 'ADMIN') return NextResponse.json({ error: 'Admin only' }, { status: 403 });
  const body = await req.json().catch(() => ({}));
  if (typeof body.userId !== 'string' || !['ban','unban','role'].includes(body.action)) return NextResponse.json({ error: 'Invalid action' }, { status: 400 });
  if (body.userId === actor.id) return NextResponse.json({ error: 'Cannot modify own account' }, { status: 400 });
  const data = body.action === 'ban' ? { bannedAt: new Date(), banReason: String(body.reason || 'Admin action').slice(0, 300) } : body.action === 'unban' ? { bannedAt: null, banReason: null } : { role: ['USER','MODERATOR','ADMIN'].includes(body.role) ? body.role : 'USER' };
  const user = await prisma.user.update({ where: { id: body.userId }, data });
  await prisma.auditLog.create({ data: { actorId: actor.id, action: `USER_${String(body.action).toUpperCase()}`, targetId: user.id, metadata: { reason: body.reason || null, role: body.role || null } } });
  return NextResponse.json({ ok: true });
}
