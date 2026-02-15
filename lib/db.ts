import { MOVIES } from './movies';
import { sql } from './sql';

let initialized = false;
let initPromise: Promise<void> | null = null;

export const ensureDatabase = async (): Promise<void> => {
  if (initialized) {
    return;
  }

  if (!initPromise) {
    initPromise = (async () => {
      await sql.begin(async (tx) => {
        // Prevent concurrent schema bootstrapping across app instances.
        await tx`SELECT pg_advisory_xact_lock(hashtext('filmbff-schema-init'))`;

        await tx`
          CREATE TABLE IF NOT EXISTS filmbff_users (
            id TEXT PRIMARY KEY,
            name TEXT UNIQUE NOT NULL,
            created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
          )
        `;

        await tx`
          CREATE TABLE IF NOT EXISTS filmbff_movies (
            id TEXT PRIMARY KEY,
            title TEXT NOT NULL,
            year INT NOT NULL,
            genres TEXT[] NOT NULL,
            director TEXT NOT NULL,
            cast_members TEXT[] NOT NULL,
            runtime INT NOT NULL
          )
        `;

        await tx`
          CREATE TABLE IF NOT EXISTS filmbff_watchlist_entries (
            user_id TEXT NOT NULL REFERENCES filmbff_users(id) ON DELETE CASCADE,
            movie_id TEXT NOT NULL REFERENCES filmbff_movies(id) ON DELETE CASCADE,
            created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
            PRIMARY KEY (user_id, movie_id)
          )
        `;

        await tx`
          CREATE TABLE IF NOT EXISTS filmbff_preferences (
            user_id TEXT NOT NULL REFERENCES filmbff_users(id) ON DELETE CASCADE,
            kind TEXT NOT NULL CHECK (kind IN ('genre', 'actor', 'director')),
            value TEXT NOT NULL,
            PRIMARY KEY (user_id, kind, value)
          )
        `;

        for (const movie of MOVIES) {
          await tx`
            INSERT INTO filmbff_movies (id, title, year, genres, director, cast_members, runtime)
            VALUES (${movie.id}, ${movie.title}, ${movie.year}, ${movie.genres}, ${movie.director}, ${movie.cast}, ${movie.runtime})
            ON CONFLICT (id) DO UPDATE SET
              title = EXCLUDED.title,
              year = EXCLUDED.year,
              genres = EXCLUDED.genres,
              director = EXCLUDED.director,
              cast_members = EXCLUDED.cast_members,
              runtime = EXCLUDED.runtime
          `;
        }
      });

      initialized = true;
    })().finally(() => {
      initPromise = null;
    });
  }

  await initPromise;
};
