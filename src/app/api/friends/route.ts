import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { currentUser } from '@/lib/current-user';
export const runtime = 'nodejs';
export async function GET() {
  const me = await currentUser();
  if (!me) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const friendships = await prisma.friendship.findMany({ where: { OR: [{ userId: me.id }, { friendId: me.id }] }, include: { user: { select: { id: true, username: true, displayName: true, avatarUrl: true } }, friend: { select: { id: true, username: true, displayName: true, avatarUrl: true } } }, orderBy: { createdAt: 'desc' } });
  return NextResponse.json({ friendships: friendships.map(f => ({ id: f.id, status: f.status, direction: f.userId === me.id ? 'sent' : 'received', user: f.userId === me.id ? f.friend : f.user })) });
}
export async function POST(req: NextRequest) {
  const me = await currentUser();
  if (!me) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const body = await req.json().catch(() => ({}));
  const target = typeof body.username === 'string' ? body.username.trim().replace(/^@/, '') : '';
  if (!target || target.length > 32) return NextResponse.json({ error: 'Username required' }, { status: 400 });
  const other = await prisma.user.findFirst({ where: { username: { equals: target, mode: 'insensitive' } } });
  if (!other || other.id === me.id) return NextResponse.json({ error: 'User not found' }, { status: 404 });
  const existing = await prisma.friendship.findFirst({ where: { OR: [{ userId: me.id, friendId: other.id }, { userId: other.id, friendId: me.id }] } });
  if (existing) return NextResponse.json({ error: 'Friend request already exists' }, { status: 409 });
  const friendship = await prisma.friendship.create({ data: { userId: me.id, friendId: other.id } });
  return NextResponse.json({ friendship }, { status: 201 });
}
export async function PATCH(req: NextRequest) {
  const me = await currentUser();
  if (!me) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const body = await req.json().catch(() => ({}));
  if (typeof body.id !== 'string' || !['ACCEPTED','BLOCKED'].includes(body.status)) return NextResponse.json({ error: 'Invalid request' }, { status: 400 });
  const result = await prisma.friendship.updateMany({ where: { id: body.id, friendId: me.id, status: 'PENDING' }, data: { status: body.status } });
  return result.count ? NextResponse.json({ ok: true }) : NextResponse.json({ error: 'Request not found' }, { status: 404 });
}
