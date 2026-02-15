export type Movie = {
  id: string;
  title: string;
  year: number;
  genres: string[];
  director: string;
  cast: string[];
  runtime: number;
};

export type UserPreferences = {
  genres: string[];
  actors: string[];
  directors: string[];
};

export type UserAccount = {
  id: string;
  name: string;
  watchlist: string[];
  preferences: UserPreferences;
};

export type GroupMatch = {
  movie: Movie;
  score: number;
  reasons: string[];
  supporters: string[];
};
