import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
export const runtime = 'nodejs';
export async function GET() {
  const count = await prisma.puzzle.count();
  if (!count) return NextResponse.json({ puzzle: null, message: 'Puzzle kutubxonasi hali to‘ldirilmagan.' });
  const skip = Math.floor(Math.random() * count);
  const puzzle = await prisma.puzzle.findFirst({ skip, select: { id: true, fen: true, rating: true, themes: true } });
  return NextResponse.json({ puzzle });
}
