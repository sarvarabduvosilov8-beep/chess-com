# CHESS UZ

Web-first shaxmat platformasi. Next.js 15, React 19, TypeScript, chess.js, Prisma va PostgreSQL.

## Ushbu buildda mavjud
- Responsive glassmorphism dashboard va shaxmat doskasi.
- `chess.js` orqali yurishlarning qonuniyligini tekshirish.
- Telegram Mini App `initData` uchun server-side HMAC tekshiruvi (`/api/auth/telegram`).
- HttpOnly, imzolangan 7 kunlik session cookie; `/api/auth/me` va `/api/auth/logout`.
- Prisma modellari: foydalanuvchilar, rollar, reytinglar, o'yinlar, do'stlik, puzzle, achievement, report va audit log.
- Health endpoint: `/api/health`.

## Hali productionga ulanmagan qismlar
Online multiplayer/matchmaking va authoritative game server, haqiqiy Stockfish WASM worker, to'liq ELO transaction oqimi, do'stlar API/UI, admin boshqaruv API/UI, PGN saqlash/tahlil UI va Telegram bot sozlamalari bu arxivda yakunlanmagan. Dashboarddagi reytinglar demo ma'lumot. Bu qismlarni ishlaydi deb ko'rsatmaymiz.

## Talablar
- Node.js 20.9+
- PostgreSQL (Supabase PostgreSQL ishlatish mumkin)

## Local start
```bash
npm install
cp .env.example .env
# .env ichida DATABASE_URL, TELEGRAM_BOT_TOKEN, AUTH_SECRET ni sozlang
npx prisma generate
npx prisma db push
npm run dev
```
`http://localhost:3000/api/health` health check.

## Telegram auth
Telegram Mini App client `window.Telegram.WebApp.initData` qiymatini `POST /api/auth/telegram` ga `{ "initData": "..." }` ko'rinishida yuboradi. Server bot token bilan HMAC va `auth_date` ni tekshiradi, so'ng HttpOnly session cookie beradi. Frontend hech qachon bot tokenni olmaydi.

## Vercel deploy
1. GitHub'dagi `ches kom` repository'ga source'ni joylang.
2. Vercel'da repository'ni import qiling va bepul `*.vercel.app` domenini tanlang.
3. Vercel Environment Variables'ga `DATABASE_URL`, `TELEGRAM_BOT_TOKEN`, `AUTH_SECRET`, `NEXT_PUBLIC_APP_URL` qo'shing.
4. Prisma schema uchun deploy pipeline'da `npx prisma generate` va migration deploy jarayonini sozlang.
5. Telegram BotFather Mini App URL sifatida Vercel HTTPS URL'ni kiriting.

`TELEGRAM_BOT_TOKEN`, `AUTH_SECRET` va database parollarini GitHub'ga commit qilmang. `NEXT_PUBLIC_` prefiksi faqat brauzerga ochilishi mumkin bo'lgan qiymatlar uchun.

## Rejalashtirilgan production bosqichlari
1. Auth UI va session bilan foydalanuvchi oqimi.
2. Stockfish WASM worker va tahlil.
3. Railway'da persistent WebSocket game server, server-side move validation, clocks, matchmaking va reconnect.
4. Server-side ELO transaction va reyting jadvali.
5. Friends/invites/notifications API va UI.
6. Server-side RBAC admin panel, ban/report/audit.
7. PGN archive, replay va analysis.
8. E2E/load/security test, monitoring, backup va Telegram Mini App release.

## API endpoints added in this build
- `GET /api/me`: authenticated profile and aggregate stats.
- `GET /api/leaderboard?category=RAPID`: database-backed leaderboard.
- `GET/POST/PATCH /api/friends`: list, send and accept/block friend requests.
- `GET/POST /api/games`: authenticated game history and game creation.
- `POST /api/games/move`: server-side chess.js move legality validation, FEN/PGN persistence and game completion detection.
- `POST /api/report`: create a moderation report.
- `GET/PATCH /api/admin/users`: moderator/admin user and report view; ADMIN-only ban/unban/role changes with audit log.

These endpoints require a valid Telegram session and a configured PostgreSQL database. They are backend foundations, not a claim that real-time sockets, matchmaking, Stockfish WASM or full frontend screens are complete. The move endpoint is suitable for a turn-based API flow but must be wrapped in a persistent WebSocket game service for low-latency live play before public competitive launch.

## Multiplayer service (Railway)

Deploy `server/multiplayer.mjs` as a separate persistent Node service (Railway), set `AUTH_SECRET` to the same 32+ character secret used by the Next.js app, and expose `GAME_SERVER_URL` to the frontend. The service provides authenticated WebSocket matchmaking and server-validated legal moves. Current matchmaking state is in memory; use Redis/PostgreSQL and a reconnect strategy before running multiple instances or claiming durable competitive play.

## Stockfish AI

The computer opponent runs Stockfish 16 in a dedicated Web Worker via jsDelivr, keeping search off the UI thread. It requires internet access to load the engine. For a fully self-hosted/offline deployment, vendor the Stockfish JS/WASM distribution into `public/stockfish/` and point `src/lib/stockfish.ts` at that local asset.

## Important production setup

- Configure `DATABASE_URL`, `AUTH_SECRET` (32+ random characters), `TELEGRAM_BOT_TOKEN`, and the public Telegram/app settings in Vercel. Never expose service secrets with `NEXT_PUBLIC_`.
- Apply the Prisma schema with `npx prisma db push` and generate the client.
- Deploy the multiplayer service separately; Vercel serverless functions are not a persistent WebSocket host.
- Admin access must be granted manually to a trusted account in the database. Do not make a public registration endpoint that grants admin roles.

## Added in this build

- Stockfish 16 UCI computer opponent runs in a Web Worker (difficulty levels map to Stockfish skill settings).
- Online queue UI connects to the separate WebSocket service when `NEXT_PUBLIC_GAME_SERVER_URL` is configured.
- WebSocket service authenticates the existing signed session cookie, pairs players, and validates legal moves with chess.js.
- Friends UI now uses the friends API; game history lists saved games and exports PGN; admin UI uses the protected admin API.
- Completed database-backed games update both players' ELO ratings transactionally.
- Added puzzle fetch endpoint and report moderation endpoint.

## Verification status

`node --check server/multiplayer.mjs` passes. A full TypeScript/Next.js production build could not be run in this environment because npm dependencies could not be installed (network/package installation timed out). The multiplayer queue currently keeps active matches in process memory; use a shared Redis/PostgreSQL game store before scaling to multiple Railway instances. Seed the Puzzle table to populate tactics. Local practice games are not persisted; only games created through the authenticated games API are stored.
