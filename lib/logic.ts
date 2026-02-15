import { GroupMatch, Movie, UserAccount } from './types';

const intersectionCount = (base: string[], candidate: string[]): number => {
  const set = new Set(base.map((value) => value.toLowerCase()));
  return candidate.reduce((count, value) => {
    return set.has(value.toLowerCase()) ? count + 1 : count;
  }, 0);
};

export const buildGroupMatches = (users: UserAccount[], candidates: Movie[]): GroupMatch[] => {
  if (users.length === 0) {
    return [];
  }

  const matches = candidates
    .map((movie) => {
      let score = 0;
      const reasons: string[] = [];
      const supporters: string[] = [];

      users.forEach((user) => {
        let userScore = 0;

        if (user.watchlist.includes(movie.id)) {
          userScore += 5;
        }

        const genreHits = intersectionCount(user.preferences.genres, movie.genres);
        const actorHits = intersectionCount(user.preferences.actors, movie.cast);
        const directorHit = intersectionCount(user.preferences.directors, [movie.director]);

        userScore += genreHits * 2;
        userScore += actorHits * 3;
        userScore += directorHit * 4;

        if (userScore > 0) {
          supporters.push(user.name);
        }

        score += userScore;
      });

      const allGenres = users.flatMap((user) => user.preferences.genres);
      const allActors = users.flatMap((user) => user.preferences.actors);
      const allDirectors = users.flatMap((user) => user.preferences.directors);

      const sharedGenreHits = intersectionCount(allGenres, movie.genres);
      const sharedActorHits = intersectionCount(allActors, movie.cast);
      const sharedDirectorHits = intersectionCount(allDirectors, [movie.director]);

      if (sharedGenreHits > 0) {
        reasons.push(`Strong genre alignment (${sharedGenreHits} matches)`);
      }

      if (sharedActorHits > 0) {
        reasons.push(`Cast overlap with group favorites (${sharedActorHits})`);
      }

      if (sharedDirectorHits > 0) {
        reasons.push(`Director preference match (${sharedDirectorHits})`);
      }

      const watchlistSupport = users.filter((user) => user.watchlist.includes(movie.id)).length;
      reasons.push(`Saved by ${watchlistSupport}/${users.length} selected users`);

      return {
        movie,
        score,
        reasons,
        supporters,
      };
    })
    .sort((a, b) => b.score - a.score || a.movie.title.localeCompare(b.movie.title));

  return matches;
};
