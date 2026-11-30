import { cookies } from 'next/headers';
import { prisma } from '@/lib/prisma';
import { sessionCookieName, verifySession } from '@/lib/session';

export async function currentUser() {
  const jar = await cookies();
  const payload = verifySession(jar.get(sessionCookieName)?.value);
  if (!payload) return null;
  return prisma.user.findUnique({ where: { id: payload.sub } });
}
