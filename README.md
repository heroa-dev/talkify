# Discussion (LAN)

LAN-first discussion platform (20–100 concurrent users) with:

- Username/password auth (no email)
- Admin approval for new signups, plus block/delete
- Posts with type badges (Discussion/Question/Lecture/…)
- Comments + emoji reactions
- Realtime notifications for new posts/comments
- Export all posts/comments to Excel and PDF

## Tech stack (baseline)

- Next.js (React) for UI + API
- Prisma ORM
- SQLite for local LAN deploy (swap to Postgres later)
- Socket.IO for realtime notifications

## Getting started

1. Install dependencies

```bash
npm install
```

2. Create database + run migrations

```bash
cd d:\Projects\Discussion\packages\db
npx prisma migrate dev --name init
```

3. Start dev server

```bash
npm run dev:server
```

4. Start web app

```bash
npm run dev:web
```

## First admin (required)

1. Sign up a user from the web UI.
2. Promote that user to admin:

```bash
cd d:\Projects\Discussion
npm run make-admin -w apps/server -- <username>
```

## Notes

- For LAN usage, set `WEB_ORIGIN` in `apps/server/.env` to your LAN URL (example: `http://192.168.1.10:3000`), and set `NEXT_PUBLIC_API_URL` in `apps/web/.env.local` to your server URL (example: `http://192.168.1.10:4000`).
- Server binds to `0.0.0.0` by default (`HOST=0.0.0.0`) so other devices can reach it.

