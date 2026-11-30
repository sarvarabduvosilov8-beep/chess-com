import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { currentUser } from '@/lib/current-user';
export const runtime='nodejs';
export async function GET(){ const me=await currentUser(); if(!me)return NextResponse.json({error:'Unauthorized'},{status:401}); const ratings=await prisma.rating.findMany({where:{userId:me.id},orderBy:{category:'asc'}}); return NextResponse.json({ratings}); }
