import { createHmac, timingSafeEqual, randomUUID } from 'node:crypto';
import { createServer } from 'node:http';
import { WebSocketServer } from 'ws';
import { Chess } from 'chess.js';

const port = Number(process.env.PORT || process.env.GAME_PORT || 8080);
const secret = process.env.AUTH_SECRET;
if (!secret || secret.length < 32) throw new Error('AUTH_SECRET (32+ chars) is required');
function userFromCookie(header = '') {
  const token = header.split(';').map(v => v.trim()).find(v => v.startsWith('chessuz_session='))?.split('=').slice(1).join('=');
  if (!token) return null;
  const [payload, signature] = token.split('.'); if (!payload || !signature) return null;
  const expected = createHmac('sha256', secret).update(payload).digest('base64url');
  const a = Buffer.from(signature), b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  try { const data = JSON.parse(Buffer.from(payload, 'base64url').toString()); return data.exp > Date.now()/1000 ? data.sub : null; } catch { return null; }
}
const http = createServer((req,res) => { if(req.url==='/health'){res.writeHead(200,{'content-type':'application/json'});res.end(JSON.stringify({ok:true,service:'chess-uz-game-server'}));return;} res.writeHead(404);res.end(); });
const wss = new WebSocketServer({ server:http, path:'/ws' });
const queue = []; const games = new Map(); const sockets = new Map();
const send = (ws, data) => { if(ws.readyState===1) ws.send(JSON.stringify(data)); };
function pair(a,b){ const game={id:randomUUID(), chess:new Chess(), white:a.userId, black:b.userId, players:[a,b], createdAt:Date.now()}; games.set(game.id,game); a.ws.gameId=b.ws.gameId=game.id; send(a.ws,{type:'matched',gameId:game.id,color:'w',fen:game.chess.fen()}); send(b.ws,{type:'matched',gameId:game.id,color:'b',fen:game.chess.fen()}); }
wss.on('connection',(ws,req)=>{
 const userId=userFromCookie(req.headers.cookie); if(!userId){ws.close(4401,'Unauthorized');return;} sockets.set(userId,ws);
 ws.on('message',raw=>{let msg;try{msg=JSON.parse(raw.toString())}catch{return send(ws,{type:'error',message:'Invalid JSON'})}
  if(msg.type==='queue'){if(queue.some(x=>x.userId===userId)||[...games.values()].some(g=>g.white===userId||g.black===userId))return send(ws,{type:'error',message:'Already queued or playing'});const other=queue.findIndex(x=>x.userId!==userId);if(other>=0){const opponent=queue.splice(other,1)[0];pair(opponent,{userId,ws});}else{queue.push({userId,ws});send(ws,{type:'queued'});}return;}
  if(msg.type==='move'){const g=games.get(ws.gameId);if(!g)return send(ws,{type:'error',message:'Game not found'});const color=userId===g.white?'w':userId===g.black?'b':null;if(!color||g.chess.turn()!==color)return send(ws,{type:'error',message:'Not your turn'});try{const move=g.chess.move({from:msg.from,to:msg.to,promotion:msg.promotion||'q'});const update={type:'move',gameId:g.id,move:move.san,fen:g.chess.fen(),pgn:g.chess.pgn(),gameOver:g.chess.isGameOver(),result:g.chess.isCheckmate()?(g.chess.turn()==='w'?'black':'white'):g.chess.isDraw()?'draw':null};for(const p of g.players)send(p.ws,update);if(update.gameOver)games.delete(g.id);}catch{send(ws,{type:'error',message:'Illegal move'});}return;}
  if(msg.type==='resign'){const g=games.get(ws.gameId);if(!g)return;for(const p of g.players)send(p.ws,{type:'finished',result:userId===g.white?'black':'white',reason:'resign'});games.delete(g.id);}
 });
 ws.on('close',()=>{sockets.delete(userId);const qi=queue.findIndex(x=>x.userId===userId);if(qi>=0)queue.splice(qi,1);const g=games.get(ws.gameId);if(g){for(const p of g.players)if(p.userId!==userId)send(p.ws,{type:'opponent_disconnected'});}});
});
http.listen(port,()=>console.log(`CHESS UZ multiplayer listening on ${port}`));
