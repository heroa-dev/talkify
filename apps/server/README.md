# Server

This server uses Prisma + SQLite.

Important: Prisma resolves SQLite `file:` paths relative to the Prisma schema directory used to generate the client. In this repo the schema lives at `packages/db/prisma/schema.prisma`, so using:

`DATABASE_URL=file:./dev.db`

will correctly open `packages/db/prisma/dev.db` (even when the server runs from `apps/server`).

