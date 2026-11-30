import { NextRequest, NextResponse } from 'next/server';
import { Chess } from 'chess.js';
import { prisma } from '@/lib/prisma';
import { currentUser } from '@/lib/current-user';
export const runtime = 'nodejs';
const expected = (a:number,b:number) => 1/(1+10**((b-a)/400));
export async function POST(req: NextRequest) {
 const me=await currentUser(); if(!me)return NextResponse.json({error:'Unauthorized'},{status:401});
 const body=await req.json().catch(()=>({})); if(typeof body.gameId!=='string'||typeof body.from!=='string'||typeof body.to!=='string')return NextResponse.json({error:'Invalid move'},{status:400});
 const game=await prisma.game.findUnique({where:{id:body.gameId}}); if(!game||game.status!=='ACTIVE'||(game.whiteId!==me.id&&game.blackId!==me.id))return NextResponse.json({error:'Game unavailable'},{status:404});
 const chess=new Chess(game.fen); if((chess.turn()==='w'&&game.whiteId!==me.id)||(chess.turn()==='b'&&game.blackId!==me.id))return NextResponse.json({error:'Not your turn'},{status:403});
 let san:string; try{san=chess.move({from:body.from,to:body.to,promotion:body.promotion||'q'}).san;}catch{return NextResponse.json({error:'Illegal move'},{status:422});}
 const history=Array.isArray(game.moves)?game.moves:[]; const moves=[...history,{san,fen:chess.fen(),at:new Date().toISOString()}]; const done=chess.isGameOver();
 const result=chess.isCheckmate()?(chess.turn()==='w'?'BLACK_WIN':'WHITE_WIN'):done?'DRAW':null;
 const updated=await prisma.$transaction(async tx=>{
  const guard=await tx.game.updateMany({where:{id:game.id,status:'ACTIVE',fen:game.fen},data:{fen:chess.fen(),pgn:chess.pgn(),moves,...(done?{status:'COMPLETED',result,endedAt:new Date()}:{})}});
  if(!guard.count)throw new Error('STALE_MOVE');
  if(done&&game.blackId){
   const category=game.timeControl; const [wr,br]=await Promise.all([
    tx.rating.upsert({where:{userId_category:{userId:game.whiteId,category}},create:{userId:game.whiteId,category},update:{}}),
    tx.rating.upsert({where:{userId_category:{userId:game.blackId,category}},create:{userId:game.blackId,category},update:{}})
   ]);
   const scoreW=result==='WHITE_WIN'?1:result==='DRAW' ? 0.5 : 0; const kW=wr.games<30?40:20, kB=br.games<30?40:20;
   await Promise.all([
    tx.rating.update({where:{id:wr.id},data:{value:Math.max(100,Math.round(wr.value+kW*(scoreW-expected(wr.value,br.value)))),games:{increment:1},wins:{increment:scoreW===1?1:0},draws:{increment:scoreW===.5?1:0},losses:{increment:scoreW===0?1:0}}}),
    tx.rating.update({where:{id:br.id},data:{value:Math.max(100,Math.round(br.value+kB*((1-scoreW)-expected(br.value,wr.value)))),games:{increment:1},wins:{increment:scoreW===0?1:0},draws:{increment:scoreW===.5?1:0},losses:{increment:scoreW===1?1:0}}})
   ]);
  }
  return tx.game.findUnique({where:{id:game.id}});
 });
 return NextResponse.json({game:updated,san,gameOver:done,result});
}
