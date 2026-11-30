import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { currentUser } from '@/lib/current-user';
export const runtime = 'nodejs';
export async function PATCH(req: NextRequest) {
 const actor = await currentUser(); if (!actor || !['ADMIN','MODERATOR'].includes(actor.role)) return NextResponse.json({error:'Forbidden'},{status:403});
 const body = await req.json().catch(()=>({})); if(typeof body.id!=='string'||!['REVIEWED','RESOLVED','DISMISSED'].includes(body.status)) return NextResponse.json({error:'Invalid request'},{status:400});
 const report = await prisma.report.update({where:{id:body.id},data:{status:body.status}});
 await prisma.auditLog.create({data:{actorId:actor.id,action:'REPORT_'+body.status,targetId:report.targetId,metadata:{reportId:report.id}}});
 return NextResponse.json({ok:true});
}
