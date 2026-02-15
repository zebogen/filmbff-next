# FilmBFF

FilmBFF is a social movie app built with TypeScript and Next.js, with PostgreSQL persistence for user accounts, watchlists, and preferences.

## Features

- User accounts stored in Postgres
- Movie search via TMDB API (fallbacks to local DB results if TMDB is not configured)
- Watchlist add/remove per user account
- Preference tuning by genres, actors, and directors
- Group coordination mode that recommends movies using collective watchlists + preferences

## Stack

- TypeScript
- Next.js (App Router)
- PostgreSQL via `postgres` driver (works with local Postgres and Neon)
- Vercel for deployment

## Local setup

1. Install dependencies:

```bash
npm install
```

2. Create env file:

```bash
cp .env.example .env.local
```

3. Set `DATABASE_URL` in `.env.local`.
4. Set `TMDB_API_KEY` in `.env.local` for external movie search.

5. Run the app:

```bash
npm run dev
```

Open `http://localhost:3000`.

## Containerized local dev

Run FilmBFF and PostgreSQL together with Docker:

```bash
docker compose up --build
```

Then open `http://localhost:3000`.

Notes:
- The app container gets `DATABASE_URL=postgres://filmbff:filmbff@db:5432/filmbff`.
- The app forwards `TMDB_API_KEY` from your local shell into the `web` container.
- PostgreSQL data is persisted in the `postgres_data` Docker volume.
- Hot reload works via bind mount (`.:/app`).

Useful commands:

```bash
docker compose down
docker compose down -v
```

Use `down -v` only if you want to delete local DB data.

## Database notes

- The app auto-creates required tables on first request.
- The movie catalog is auto-seeded into Postgres from `lib/movies.ts`.

## Deploy to Vercel

1. Push this repo to GitHub.
2. Import the repo in Vercel.
3. Add Neon (or any Postgres provider) and set `DATABASE_URL`.
4. Set `TMDB_API_KEY` in Vercel Project Settings.
5. Deploy.
