import { NextResponse } from 'next/server';
import { currentUser } from '@/lib/current-user';
import { prisma } from '@/lib/prisma';
export const runtime = 'nodejs';
export async function GET() {
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const [ratings, games, friends] = await Promise.all([
    prisma.rating.findMany({ where: { userId: user.id } }),
    prisma.game.count({ where: { OR: [{ whiteId: user.id }, { blackId: user.id }], status: 'COMPLETED' } }),
    prisma.friendship.count({ where: { status: 'ACCEPTED', OR: [{ userId: user.id }, { friendId: user.id }] } }),
  ]);
  return NextResponse.json({ user: { id: user.id, username: user.username, displayName: user.displayName, avatarUrl: user.avatarUrl, role: user.role, country: user.country }, ratings, stats: { games, friends } });
}
