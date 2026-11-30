 "use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { TelegramLoginButton } from "@/components/telegram-login";
import { Chess, Square } from "chess.js";
import { findBestMove } from "@/lib/stockfish";
import {
  Activity, ArrowLeftRight, Award, Bot, ChevronRight, CircleHelp, Clock3,
  Crown, Gamepad2, History, Home, Menu, Search, Settings2, ShieldCheck,
  Swords, Trophy, UserRound, Users, X, Zap
} from "lucide-react";

type Tab = "home" | "play" | "leaderboard" | "friends" | "profile" | "training" | "history" | "admin";
const nav: { id: Tab; label: string; icon: typeof Home }[] = [
  { id: "home", label: "Bosh sahifa", icon: Home },
  { id: "play", label: "O'ynash", icon: Swords },
  { id: "leaderboard", label: "Reyting", icon: Trophy },
  { id: "friends", label: "Do'stlar", icon: Users },
  { id: "training", label: "Mashg'ulot", icon: Award },
  { id: "history", label: "O'yinlar tarixi", icon: History },
  { id: "profile", label: "Profil", icon: UserRound },
  { id: "admin", label: "Admin panel", icon: ShieldCheck },
];
const pieces: Record<string, string> = {
  wk:"♔", wq:"♕", wr:"♖", wb:"♗", wn:"♘", wp:"♙",
  bk:"♚", bq:"♛", br:"♜", bb:"♝", bn:"♞", bp:"♟",
};
const mockPlayers = [
  {name:"MagnusFan", rating:2486, country:"🇺🇿", wins:82},
  {name:"Samarqand_64", rating:2310, country:"🇺🇿", wins:76},
  {name:"KnightUZ", rating:2194, country:"🇺🇿", wins:71},
  {name:"TashkentChess", rating:2078, country:"🇺🇿", wins:68},
  {name:"QueenGambit", rating:1982, country:"🇺🇿", wins:64},
];

export default function HomePage() {
  const [tab, setTab] = useState<Tab>("home");
  const [game, setGame] = useState(() => new Chess());
  const [selected, setSelected] = useState<Square | null>(null);
  const [mode, setMode] = useState<"local"|"computer"|"online">("local");
  const socketRef = useRef<WebSocket|null>(null);
  const [onlineColor,setOnlineColor] = useState<"w"|"b"|null>(null);
  const [difficulty, setDifficulty] = useState("O'rta");
  const [mobileNav, setMobileNav] = useState(false);
  const [notice, setNotice] = useState("Xush kelibsiz! Birinchi o'yiningizni boshlang.");
  const [search, setSearch] = useState("");
  const [aiThinking, setAiThinking] = useState(false);

  const board = useMemo(() => game.board(), [game]);
  const legalTargets = useMemo(() => selected ? game.moves({ square: selected, verbose: true }).map(m => m.to) : [], [game, selected]);
  const status = game.isCheckmate() ? `Shoxmot! ${game.turn()==="w" ? "Qora" : "Oq"} g'alaba qozondi.` :
    game.isDraw() ? "Durang." : game.isCheck() ? "Shox!" : `${game.turn()==="w" ? "Oq" : "Qora"} yuradi`;
  useEffect(() => {
    if (mode !== "online" || tab !== "play") return;
    const endpoint = process.env.NEXT_PUBLIC_GAME_SERVER_URL;
    if (!endpoint) { setNotice("Online server manzili sozlanmagan. Railway URL ni NEXT_PUBLIC_GAME_SERVER_URL ga kiriting."); return; }
    const ws = new WebSocket(`${endpoint.replace(/\/$/, "")}/ws`); socketRef.current=ws;
    ws.onopen=()=>{ws.send(JSON.stringify({type:"queue"}));setNotice("Raqib qidirilmoqda…")};
    ws.onmessage=(event)=>{try{const msg=JSON.parse(event.data);if(msg.type==="queued")setNotice("Navbatdasiz. Raqib kutilmoqda…");if(msg.type==="matched"){setOnlineColor(msg.color);setGame(new Chess(msg.fen));setNotice("Raqib topildi! O‘yin boshlandi.")}if(msg.type==="move"){setGame(new Chess(msg.fen));setNotice(msg.gameOver?"O‘yin yakunlandi.":`Raqib yurdi: ${msg.move}`)}if(msg.type==="error")setNotice(msg.message);if(msg.type==="opponent_disconnected")setNotice("Raqib aloqani uzdi.");}catch{setNotice("Server xabari o‘qilmadi.")}};
    ws.onerror=()=>setNotice("Online serverga ulanib bo‘lmadi.");
    return ()=>{ws.close();socketRef.current=null;setOnlineColor(null)};
  },[mode,tab]);
  const makeMove = (from: Square, to: Square) => {
    const next = new Chess(game.fen());
    try {
      next.move({ from, to, promotion: "q" });
      if (mode === "online") {
        if (!socketRef.current || socketRef.current.readyState !== WebSocket.OPEN) { setNotice("Online server ulanmagan."); return; }
        socketRef.current.send(JSON.stringify({type:"move",from,to,promotion:"q"}));
      }
      setGame(next); setSelected(null); setNotice(next.isGameOver() ? "O'yin yakunlandi." : "Yurish qabul qilindi.");
      if (mode === "computer" && !next.isGameOver() && next.turn() === "b") {
        setAiThinking(true);
        const skill = difficulty === "Oson" ? 3 : difficulty === "O'rta" ? 10 : 18;
        findBestMove(next.fen(), skill).then((uci) => {
          const ai = new Chess(next.fen());
          if (uci.length >= 4) ai.move({ from: uci.slice(0,2), to: uci.slice(2,4), promotion: uci[4] || "q" });
          setGame(ai); setNotice(ai.isGameOver() ? "O'yin yakunlandi." : "Stockfish yurish qildi.");
        }).catch((error: Error) => setNotice(error.message)).finally(() => setAiThinking(false));
      }
    } catch { setNotice("Bu yurish mumkin emas."); }
  };
  const clickSquare = (sq: Square) => {
    if (game.isGameOver()) return;
    const piece = game.get(sq);
    if (selected && legalTargets.includes(sq)) { makeMove(selected, sq); return; }
    if (piece && piece.color === game.turn() && !(mode === "computer" && game.turn() === "b") && !(mode === "online" && onlineColor !== game.turn())) setSelected(sq);
    else setSelected(null);
  };
  const startGame = (nextMode: "local"|"computer"|"online") => {
    setMode(nextMode); setGame(new Chess()); setSelected(null); setOnlineColor(null); setTab("play");
    setNotice(nextMode === "computer" ? "Stockfish bilan o‘yin boshlandi." : nextMode === "online" ? "Online serverga ulanmoqda…" : "Mahalliy doska tayyor.");
  };
  const reset = () => { setGame(new Chess()); setSelected(null); setNotice("Yangi o'yin boshlandi."); };

  return (
    <main className="app-shell">
      <aside className={`sidebar ${mobileNav ? "sidebar-open" : ""}`}>
        <div className="brand"><div className="brand-mark">♞</div><div><b>CHESS <span>UZ</span></b><small>PLAY · LEARN · COMPETE</small></div><button className="close-nav" onClick={()=>setMobileNav(false)}><X size={18}/></button></div>
        <div className="side-label">MENU</div>
        <nav>{nav.map(item => { const Icon=item.icon; return <button key={item.id} className={`nav-item ${tab===item.id?"active":""}`} onClick={()=>{setTab(item.id);setMobileNav(false);}}><Icon size={18}/><span>{item.label}</span>{item.id==="friends"&&<i className="nav-dot"/>}</button>; })}</nav>
        <div className="sidebar-bottom"><div className="mini-profile"><div className="avatar">S</div><div><b>Guest Player</b><small>1200 ELO · O'zbekiston</small></div><Settings2 size={17}/></div><div className="side-foot">CHESS UZ © 2026</div></div>
      </aside>

      <section className="main-area">
        <header className="topbar">
          <button className="mobile-menu icon-button" onClick={()=>setMobileNav(true)}><Menu/></button>
          <div className="breadcrumb">Chess Uz <ChevronRight size={14}/><span>{nav.find(n=>n.id===tab)?.label}</span></div>
          <div className="top-actions"><TelegramLoginButton/><div className="online-pill"><i/> <span>Platforma tayyorlanmoqda</span></div><button className="icon-button"><CircleHelp size={19}/></button><div className="avatar small">S</div></div>
        </header>

        <div className="content">
          {tab==="home" && <HomeView onPlay={startGame} onTab={setTab}/>}
          {tab==="play" && <PlayView game={game} board={board} selected={selected} targets={legalTargets} status={status} notice={notice} mode={mode} difficulty={difficulty} setDifficulty={setDifficulty} aiThinking={aiThinking} onSquare={clickSquare} onReset={reset} onMode={startGame}/>}
          {tab==="leaderboard" && <Leaderboard search={search} setSearch={setSearch}/>}
          {tab==="friends" && <Friends/>}
          {tab==="profile" && <Profile/>}
          {tab==="training" && <Training onPlay={()=>startGame("computer")}/>}
          {tab==="history" && <HistoryView/>}
          {tab==="admin" && <AdminPanel/>}
        </div>
        <footer className="footer"><span>© 2026 Chess Uz</span><span>O'zbek shaxmat hamjamiyati <span className="green-dot">●</span></span></footer>
      </section>
    </main>
  );
}

function HomeView({onPlay,onTab}:{onPlay:(m:"local"|"computer"|"online")=>void;onTab:(t:Tab)=>void}) {
  return <div className="page-stack">
    <div className="welcome-row"><div><div className="eyebrow"><span className="eyebrow-line"/> O'ZBEKISTON SHAXMAT MAYDONI</div><h1>Har bir yurish — <em>yangi imkoniyat.</em></h1><p className="muted">O'yna, mahoratingni oshir va Chess Uz reytingida yuqorila.</p></div><div className="welcome-badge"><Crown size={25}/><span>YOUR NEXT<br/>MOVE STARTS HERE</span></div></div>
    <div className="stats-grid"><Stat label="Sening reytinging" value="1200" sub="Boshlang'ich reyting" icon={<Trophy/>}/><Stat label="O'yinlar" value="0" sub="Hali o'yin o'tkazilmadi" icon={<Gamepad2/>}/><Stat label="G'alabalar" value="0%" sub="G'alaba foizi" icon={<Activity/>}/><Stat label="Do'stlar" value="0" sub="Hamjamiyatga qo'shil" icon={<Users/>}/></div>
    <div className="section-heading"><div><h2>O'yinni boshlash</h2><p>O'zingga mos rejimni tanla.</p></div><span className="section-tag">♟ CHESS ARENA</span></div>
    <div className="mode-grid">
      <button className="mode-card online-card" onClick={()=>onPlay("online")}><div className="mode-icon"><Swords/></div><div className="mode-copy"><span className="card-kicker">REAL PLAYERS</span><h3>Online o'ynash</h3><p>Butun O'zbekiston va dunyo shaxmatchilariga qarshi.</p><span className="mode-cta">Raqib topish <ChevronRight size={16}/></span></div><div className="chess-watermark">♞</div></button>
      <button className="mode-card bot-card" onClick={()=>onPlay("computer")}><div className="mode-icon"><Bot/></div><div className="mode-copy"><span className="card-kicker">AI CHALLENGE</span><h3>Kompyuterga qarshi</h3><p>Istalgan vaqtda mashq qil va o'z darajangni oshir.</p><span className="mode-cta">O'ynash <ChevronRight size={16}/></span></div><div className="chess-watermark">♛</div></button>
    </div>
    <div className="lower-grid"><div className="panel daily-panel"><div className="panel-head"><div><span className="card-kicker">BUGUNGI VAZIFA</span><h3>Har kuni o'zingni sinab ko'r</h3></div><div className="round-icon"><Zap/></div></div><p className="muted">Shaxmatdagi taktika va kombinatsiyalarni o'rgan. Daily puzzle bo'limi tez orada ishga tushadi.</p><button className="text-button" onClick={()=>onTab("training")}>Mashg'ulotlarga o'tish <ChevronRight size={15}/></button></div><div className="panel mini-board-panel"><div className="panel-head"><div><span className="card-kicker">CHESS TIP</span><h3>Markazni egalla</h3></div><span className="tip-piece">♟</span></div><p className="muted">e4, d4, e5 va d5 kataklari ustidan nazorat o'rnatish ko'plab strategiyalarning asosidir.</p></div></div>
    <div className="section-heading"><div><h2>Reyting yetakchilari</h2><p>Chess Uz'ning kuchli o'yinchilari.</p></div><button className="text-button" onClick={()=>onTab("leaderboard")}>Barchasi <ChevronRight size={15}/></button></div>
    <div className="panel leader-preview">{mockPlayers.slice(0,3).map((p,i)=><div className="leader-row" key={p.name}><b className={`rank rank-${i+1}`}>{i+1}</b><div className="avatar">{p.name[0]}</div><div className="leader-name"><b>{p.name}</b><small>{p.country} O'zbekiston</small></div><strong>{p.rating}</strong><span className="muted tiny">ELO</span></div>)}</div>
  </div>;
}
function Stat({label,value,sub,icon}:{label:string;value:string;sub:string;icon:React.ReactNode}) {return <div className="stat-card"><div className="stat-top"><span>{label}</span><div className="stat-icon">{icon}</div></div><strong>{value}</strong><small>{sub}</small></div>}

function PlayView({game,board,selected,targets,status,notice,mode,difficulty,setDifficulty,aiThinking,onSquare,onReset,onMode}:{game:Chess;board:ReturnType<Chess["board"]>;selected:Square|null;targets:Square[];status:string;notice:string;mode:"local"|"computer"|"online";difficulty:string;setDifficulty:(s:string)=>void;aiThinking:boolean;onSquare:(s:Square)=>void;onReset:()=>void;onMode:(m:"local"|"computer"|"online")=>void}) {
  return <div className="page-stack"><div className="page-title"><div><div className="eyebrow">CHESS ARENA</div><h1>O'yin maydoni</h1><p className="muted">Har bir yurishni o'ylab amalga oshir.</p></div><span className="live-tag"><i/> PRACTICE MODE</span></div>
    <div className="play-layout"><div className="board-panel panel"><div className="player-strip"><div className="avatar">AI</div><div><b>{mode==="computer"?"Chess Uz Engine":"Black Player"}</b><small>{mode==="computer"?`Daraja: ${difficulty}`:"1200 ELO"}</small></div><span className="player-clock">10:00</span></div>
      <div className="board-wrap"><div className="chess-board">{board.map((row,r)=>row.map((piece,c)=>{const sq=(("abcdefgh"[c])+(8-r)) as Square;const isLight=(r+c)%2===0;const isSelected=selected===sq;const target=targets.includes(sq);const color=piece?.color==="w"?"w":"b";return <button key={sq} aria-label={sq} onClick={()=>onSquare(sq)} className={`square ${isLight?"light":"dark"} ${isSelected?"selected":""} ${target?"target":""}`}>{c===0&&<span className="coord rank-coord">{8-r}</span>}{r===7&&<span className="coord file-coord">{"abcdefgh"[c]}</span>}{piece&&<span className={`piece ${color}`}>{pieces[color+piece.type]}</span>}</button>}))}</div></div>
      <div className="player-strip bottom-player"><div className="avatar you">S</div><div><b>Guest Player (You)</b><small>1200 ELO</small></div><span className="player-clock active-clock">10:00</span></div></div>
      <div className="game-side"><div className="panel game-info"><span className="card-kicker">GAME STATUS</span><h3>{aiThinking ? "Stockfish o‘ylayapti…" : status}</h3><p className="muted">{notice}</p><div className="divider"/><label className="field-label">O'YIN REJIMI</label><div className="segmented"><button className={mode==="online"?"chosen":""} onClick={()=>onMode("online")}>Online</button><button className={mode==="computer"?"chosen":""} onClick={()=>onMode("computer")}>Stockfish</button><button className={mode==="local"?"chosen":""} onClick={()=>onMode("local")}>2 o'yinchi</button></div><label className="field-label">AI QIYINLIGI</label><select value={difficulty} onChange={e=>setDifficulty(e.target.value)}><option>Oson</option><option>O'rta</option><option>Qiyin</option></select><button className="primary-button full" onClick={onReset}>Yangi o'yin</button></div><div className="panel moves-panel"><div className="panel-head"><h3>Yurishlar tarixi</h3><History size={17}/></div><div className="move-list">{game.history().length===0?<p className="muted empty">Hozircha yurishlar yo'q.</p>:game.history().map((m,i)=><span key={i}>{i+1}. {m}</span>)}</div><div className="move-actions"><button onClick={onReset}><ArrowLeftRight size={15}/> Qayta boshlash</button></div></div><div className="notice-card"><ShieldCheck size={17}/><span>Practice rejimida yurishlar brauzerda bajariladi. Online matchmaking server integratsiyasidan keyin yoqiladi.</span></div></div></div>
  </div>;
}
function Leaderboard({search,setSearch}:{search:string;setSearch:(s:string)=>void}) {const list=mockPlayers.filter(p=>p.name.toLowerCase().includes(search.toLowerCase()));return <div className="page-stack"><div className="page-title"><div><div className="eyebrow">CHESS UZ COMMUNITY</div><h1>Reyting jadvali</h1><p className="muted">Eng kuchli shaxmatchilar.</p></div><div className="round-icon"><Trophy/></div></div><div className="panel"><div className="table-toolbar"><div className="search-box"><Search size={16}/><input value={search} onChange={e=>setSearch(e.target.value)} placeholder="O'yinchi qidirish..."/></div><span className="section-tag">GLOBAL · DEMO</span></div>{list.map((p,i)=><div className="leader-row" key={p.name}><b className={`rank rank-${i+1}`}>{i+1}</b><div className="avatar">{p.name[0]}</div><div className="leader-name"><b>{p.name}</b><small>{p.country} O'zbekiston · {p.wins} g'alaba</small></div><strong>{p.rating}</strong><span className="muted tiny">ELO</span></div>)}</div></div>}
function Friends(){
 const [items,setItems]=useState<any[]>([]); const [username,setUsername]=useState(""); const [message,setMessage]=useState("Yuklanmoqda…");
 const load=()=>fetch('/api/friends').then(r=>r.json()).then(d=>{setItems(d.friendships||[]);setMessage(d.error||"")}).catch(()=>setMessage("Server bilan aloqa yo‘q"));
 useEffect(()=>{load()},[]);
 const invite=async()=>{const r=await fetch('/api/friends',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({username})});const d=await r.json();setMessage(r.ok?"Taklif yuborildi":d.error||"Xatolik");if(r.ok){setUsername("");load()}};
 const respond=async(id:string,status:string)=>{const r=await fetch('/api/friends',{method:'PATCH',headers:{'content-type':'application/json'},body:JSON.stringify({id,status})});setMessage(r.ok?"So‘rov yangilandi":"Amal bajarilmadi");load()};
 return <div className="page-stack"><div className="page-title"><div><div className="eyebrow">YOUR COMMUNITY</div><h1>Do'stlar</h1><p className="muted">Username orqali do‘st toping va taklif yuboring.</p></div><div className="round-icon"><Users/></div></div><div className="panel" style={{padding:22}}><div className="search-box"><input value={username} onChange={e=>setUsername(e.target.value)} placeholder="Chess Uz username"/><button className="primary-button" onClick={invite}>Taklif yuborish</button></div><p className="muted">{message}</p></div><div className="panel">{items.length===0?<div className="empty-state"><h3>Do‘stlar ro‘yxati bo‘sh</h3><p>Yuqoridan username kiritib taklif yuboring.</p></div>:items.map(x=><div className="leader-row" key={x.id}><div className="avatar">{(x.user?.displayName||"?")[0]}</div><div className="leader-name"><b>{x.user?.displayName}</b><small>@{x.user?.username||"user"} · {x.direction==='sent'?'Yuborilgan':'Kelgan'} so‘rov</small></div>{x.status==='PENDING'&&x.direction==='received'&&<button className="primary-button" onClick={()=>respond(x.id,'ACCEPTED')}>Qabul qilish</button>}<span className="muted tiny">{x.status}</span></div>)}</div></div>;
}
function Profile(){return <div className="page-stack"><div className="page-title"><div><div className="eyebrow">PLAYER PROFILE</div><h1>Profil</h1><p className="muted">Shaxsiy shaxmat statistikang.</p></div></div><div className="profile-hero panel"><div className="avatar profile-avatar">S</div><div><h2>Guest Player</h2><p className="muted">🇺🇿 O'zbekiston · Yangi o'yinchi</p><span className="coming-tag">GUEST ACCOUNT</span></div><div className="profile-rating"><small>RAPID RATING</small><strong>1200</strong><span>PROVISIONAL</span></div></div><div className="stats-grid"><Stat label="O'yinlar" value="0" sub="Jami" icon={<Gamepad2/>}/><Stat label="G'alabalar" value="0" sub="Yutuqlar" icon={<Trophy/>}/><Stat label="Duranglar" value="0" sub="Teng natija" icon={<ArrowLeftRight/>}/><Stat label="Mag'lubiyat" value="0" sub="Tajriba" icon={<Activity/>}/></div></div>}
function Training({onPlay}:{onPlay:()=>void}){return <div className="page-stack"><div className="page-title"><div><div className="eyebrow">IMPROVE YOUR GAME</div><h1>Mashg'ulot</h1><p className="muted">Har kuni ozgina mashq — katta natija.</p></div><div className="round-icon"><Award/></div></div><div className="mode-grid"><div className="panel training-card"><div className="round-icon"><Zap/></div><h3>Kunlik taktika</h3><p className="muted">Mat va kombinatsiyalarni topish. Puzzle kutubxonasi keyingi integratsiyada ulanadi.</p><span className="coming-tag">COMING SOON</span></div><div className="panel training-card"><div className="round-icon"><Bot/></div><h3>AI bilan mashq</h3><p className="muted">Kompyuterga qarshi amaliy o'yin boshlang.</p><button className="primary-button" onClick={onPlay}>Mashqni boshlash <ChevronRight size={16}/></button></div></div></div>}
function HistoryView(){
 const [games,setGames]=useState<any[]>([]); const [message,setMessage]=useState("Yuklanmoqda…");
 useEffect(()=>{fetch('/api/games').then(r=>r.json()).then(d=>{setGames(d.games||[]);setMessage(d.error||"")}).catch(()=>setMessage("Server bilan aloqa yo‘q"))},[]);
 return <div className="page-stack"><div className="page-title"><div><div className="eyebrow">YOUR PROGRESS</div><h1>O'yinlar tarixi</h1><p className="muted">Saqlangan partiyalar va PGN eksport.</p></div><div className="round-icon"><History/></div></div><div className="panel">{games.length===0?<div className="empty-state"><div className="empty-icon"><History/></div><h3>O'yinlar topilmadi</h3><p>{message||"Hisobingizda saqlangan o‘yinlar hozircha yo‘q."}</p></div>:games.map(g=><div className="leader-row" key={g.id}><div className="leader-name"><b>{g.white?.displayName||'White'} — {g.black?.displayName||'Raqib'}</b><small>{g.status} · {new Date(g.createdAt).toLocaleString()}</small></div><a className="text-button" href={`/api/games/${g.id}/pgn`}>PGN yuklash</a></div>)}</div></div>;
}
function AdminPanel(){
 const [data,setData]=useState<any>(null); const [error,setError]=useState("Yuklanmoqda…");
 const load=()=>fetch('/api/admin/users').then(async r=>{const d=await r.json();if(!r.ok)throw new Error(d.error||'Ruxsat yo‘q');setData(d);setError('')}).catch(e=>setError(e.message));
 useEffect(()=>{load()},[]);
 const action=async(userId:string,action:string)=>{const r=await fetch('/api/admin/users',{method:'PATCH',headers:{'content-type':'application/json'},body:JSON.stringify({userId,action})});if(!r.ok){setError('Amal bajarilmadi');return}load()};
 return <div className="page-stack"><div className="page-title"><div><div className="eyebrow">MODERATION & CONTROL</div><h1>Admin panel</h1><p className="muted">Foydalanuvchilar va moderatsiya.</p></div><div className="round-icon"><ShieldCheck/></div></div>{error&&<div className="panel" style={{padding:20}}>{error}</div>}{data&&<><div className="panel"><h3>Foydalanuvchilar ({data.users?.length||0})</h3>{data.users?.map((u:any)=><div className="leader-row" key={u.id}><div className="leader-name"><b>{u.displayName}</b><small>@{u.username||'username yo‘q'} · {u.role}</small></div>{u.bannedAt?<button className="text-button" onClick={()=>action(u.id,'unban')}>Unban</button>:<button className="text-button" onClick={()=>action(u.id,'ban')}>Ban</button>}</div>)}</div><div className="panel"><h3>Ochiq shikoyatlar ({data.reports?.length||0})</h3>{data.reports?.map((r:any)=><div className="leader-row" key={r.id}><div className="leader-name"><b>{r.reason}</b><small>{r.reporter?.displayName} → {r.target?.displayName||'umumiy'}</small></div></div>)}</div></>}</div>;
}
