import { Movie } from './types';

const TMDB_BASE_URL = 'https://api.themoviedb.org/3';

const tmdbApiKey = process.env.TMDB_API_KEY;

type TmdbSearchItem = {
  id: number;
  title: string;
};

type TmdbMovieDetail = {
  id: number;
  title: string;
  release_date?: string;
  genres: Array<{ id: number; name: string }>;
  runtime?: number;
  credits?: {
    cast?: Array<{ name: string }>;
    crew?: Array<{ name: string; job?: string; department?: string }>;
  };
};

const mapTmdbDetailToMovie = (detail: TmdbMovieDetail): Movie => {
  const director =
    detail.credits?.crew?.find(
      (member) => member.job === 'Director' || member.department === 'Directing',
    )?.name ?? 'Unknown';

  const cast = (detail.credits?.cast ?? []).slice(0, 6).map((member) => member.name);
  const year = detail.release_date ? Number(detail.release_date.slice(0, 4)) : 0;

  return {
    id: `tmdb-${detail.id}`,
    title: detail.title,
    year: Number.isFinite(year) ? year : 0,
    genres: detail.genres.map((genre) => genre.name),
    director,
    cast,
    runtime: detail.runtime ?? 0,
  };
};

const fetchJson = async <T>(url: string): Promise<T> => {
  const response = await fetch(url, {
    headers: { Accept: 'application/json' },
    next: { revalidate: 3600 },
  });

  if (!response.ok) {
    throw new Error(`TMDB request failed: ${response.status}`);
  }

  return (await response.json()) as T;
};

const fetchMovieDetails = async (id: number): Promise<Movie> => {
  if (!tmdbApiKey) {
    throw new Error('TMDB_API_KEY is not configured');
  }

  const detail = await fetchJson<TmdbMovieDetail>(
    `${TMDB_BASE_URL}/movie/${id}?api_key=${tmdbApiKey}&append_to_response=credits`,
  );

  return mapTmdbDetailToMovie(detail);
};

export const searchMoviesFromTmdb = async (query: string): Promise<Movie[]> => {
  if (!tmdbApiKey) {
    return [];
  }

  const trimmed = query.trim();

  const endpoint = trimmed
    ? `${TMDB_BASE_URL}/search/movie?api_key=${tmdbApiKey}&query=${encodeURIComponent(trimmed)}&include_adult=false`
    : `${TMDB_BASE_URL}/movie/popular?api_key=${tmdbApiKey}`;

  const payload = await fetchJson<{ results: TmdbSearchItem[] }>(endpoint);
  const topResults = (payload.results ?? []).slice(0, 10);

  const movies = await Promise.all(topResults.map((item) => fetchMovieDetails(item.id)));

  return movies;
};
