import { ensureDatabase } from './db';
import { buildGroupMatches } from './logic';
import { searchMoviesFromTmdb } from './tmdb';
import { Movie, UserAccount, UserPreferences } from './types';
import { sql } from './sql';

type UserRow = {
  id: string;
  name: string;
};

type MovieRow = {
  id: string;
  title: string;
  year: number;
  genres: string[];
  director: string;
  cast_members: string[];
  runtime: number;
};

const toMovie = (row: MovieRow): Movie => ({
  id: row.id,
  title: row.title,
  year: Number(row.year),
  genres: row.genres,
  director: row.director,
  cast: row.cast_members,
  runtime: Number(row.runtime),
});

const emptyPreferences = (): UserPreferences => ({
  genres: [],
  actors: [],
  directors: [],
});

const getUserPreferences = async (userId: string): Promise<UserPreferences> => {
  const rows = await sql<{ kind: 'genre' | 'actor' | 'director'; value: string }[]>`
    SELECT kind, value
    FROM filmbff_preferences
    WHERE user_id = ${userId}
    ORDER BY value ASC
  `;

  const preferences = emptyPreferences();

  rows.forEach((row) => {
    if (row.kind === 'genre') preferences.genres.push(row.value);
    if (row.kind === 'actor') preferences.actors.push(row.value);
    if (row.kind === 'director') preferences.directors.push(row.value);
  });

  return preferences;
};

const getUserWatchlist = async (userId: string): Promise<string[]> => {
  const rows = await sql<{ movie_id: string }[]>`
    SELECT movie_id
    FROM filmbff_watchlist_entries
    WHERE user_id = ${userId}
    ORDER BY created_at DESC
  `;

  return rows.map((row) => row.movie_id);
};

const upsertMovie = async (movie: Movie): Promise<void> => {
  await sql`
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
};

export const listUsers = async (): Promise<UserRow[]> => {
  await ensureDatabase();

  const rows = await sql<UserRow[]>`
    SELECT id, name
    FROM filmbff_users
    ORDER BY created_at ASC
  `;

  return rows;
};

export const createUser = async (name: string): Promise<UserRow> => {
  await ensureDatabase();

  const id = crypto.randomUUID();

  const rows = await sql<UserRow[]>`
    INSERT INTO filmbff_users (id, name)
    VALUES (${id}, ${name})
    RETURNING id, name
  `;

  return rows[0];
};

export const getUserProfile = async (userId: string): Promise<UserAccount | null> => {
  await ensureDatabase();

  const userRows = await sql<UserRow[]>`
    SELECT id, name
    FROM filmbff_users
    WHERE id = ${userId}
    LIMIT 1
  `;

  const user = userRows[0];
  if (!user) {
    return null;
  }

  const [watchlist, preferences] = await Promise.all([
    getUserWatchlist(userId),
    getUserPreferences(userId),
  ]);

  return {
    id: user.id,
    name: user.name,
    watchlist,
    preferences,
  };
};

export const searchMoviesFromDb = async (query: string): Promise<Movie[]> => {
  await ensureDatabase();

  if (!query.trim()) {
    const rows = await sql<MovieRow[]>`
      SELECT id, title, year, genres, director, cast_members, runtime
      FROM filmbff_movies
      ORDER BY year DESC, title ASC
      LIMIT 20
    `;

    return rows.map(toMovie);
  }

  const pattern = `%${query.trim()}%`;

  const rows = await sql<MovieRow[]>`
    SELECT id, title, year, genres, director, cast_members, runtime
    FROM filmbff_movies
    WHERE
      title ILIKE ${pattern}
      OR director ILIKE ${pattern}
      OR EXISTS (
        SELECT 1
        FROM UNNEST(genres) AS genre
        WHERE genre ILIKE ${pattern}
      )
      OR EXISTS (
        SELECT 1
        FROM UNNEST(cast_members) AS actor
        WHERE actor ILIKE ${pattern}
      )
    ORDER BY title ASC
    LIMIT 30
  `;

  return rows.map(toMovie);
};

export const searchMovies = async (query: string): Promise<Movie[]> => {
  await ensureDatabase();

  const tmdbMovies = await searchMoviesFromTmdb(query);
  if (tmdbMovies.length > 0) {
    await Promise.all(tmdbMovies.map((movie) => upsertMovie(movie)));
    return tmdbMovies;
  }

  return searchMoviesFromDb(query);
};

export const toggleWatchlist = async (
  userId: string,
  movieId: string,
  movie?: Movie,
): Promise<{ added: boolean }> => {
  await ensureDatabase();

  if (movie) {
    await upsertMovie(movie);
  }

  const existingRows = await sql<{ movie_id: string }[]>`
    SELECT movie_id
    FROM filmbff_watchlist_entries
    WHERE user_id = ${userId} AND movie_id = ${movieId}
    LIMIT 1
  `;

  if (existingRows[0]) {
    await sql`
      DELETE FROM filmbff_watchlist_entries
      WHERE user_id = ${userId} AND movie_id = ${movieId}
    `;

    return { added: false };
  }

  await sql`
    INSERT INTO filmbff_watchlist_entries (user_id, movie_id)
    VALUES (${userId}, ${movieId})
    ON CONFLICT DO NOTHING
  `;

  return { added: true };
};

export const updatePreferences = async (
  userId: string,
  preferences: UserPreferences,
): Promise<UserPreferences> => {
  await ensureDatabase();

  await sql`
    DELETE FROM filmbff_preferences
    WHERE user_id = ${userId}
  `;

  for (const genre of preferences.genres) {
    await sql`
      INSERT INTO filmbff_preferences (user_id, kind, value)
      VALUES (${userId}, 'genre', ${genre})
      ON CONFLICT DO NOTHING
    `;
  }

  for (const actor of preferences.actors) {
    await sql`
      INSERT INTO filmbff_preferences (user_id, kind, value)
      VALUES (${userId}, 'actor', ${actor})
      ON CONFLICT DO NOTHING
    `;
  }

  for (const director of preferences.directors) {
    await sql`
      INSERT INTO filmbff_preferences (user_id, kind, value)
      VALUES (${userId}, 'director', ${director})
      ON CONFLICT DO NOTHING
    `;
  }

  return getUserPreferences(userId);
};

export const getGroupMatches = async (userIds: string[]) => {
  await ensureDatabase();

  const profiles = await Promise.all(userIds.map((userId) => getUserProfile(userId)));
  const validProfiles = profiles.filter((profile): profile is UserAccount => Boolean(profile));
  const watchlistIds = Array.from(new Set(validProfiles.flatMap((profile) => profile.watchlist)));
  if (watchlistIds.length === 0) {
    return [];
  }

  const candidateRows = await sql<MovieRow[]>`
    SELECT id, title, year, genres, director, cast_members, runtime
    FROM filmbff_movies
    WHERE id IN ${sql(watchlistIds)}
  `;

  return buildGroupMatches(validProfiles, candidateRows.map(toMovie)).slice(0, 10);
};
