'use client';

import { FormEvent, useEffect, useMemo, useState } from 'react';

import { ALL_ACTORS, ALL_DIRECTORS, ALL_GENRES } from '@/lib/movies';
import { GroupMatch, Movie, UserAccount } from '@/lib/types';

type UserLite = {
  id: string;
  name: string;
};

const toggleValue = (values: string[], value: string): string[] => {
  if (values.includes(value)) {
    return values.filter((item) => item !== value);
  }

  return [...values, value];
};

export default function Home() {
  const [users, setUsers] = useState<UserLite[]>([]);
  const [selectedUserId, setSelectedUserId] = useState<string>('');
  const [selectedUser, setSelectedUser] = useState<UserAccount | null>(null);
  const [newUserName, setNewUserName] = useState('');

  const [query, setQuery] = useState('');
  const [movies, setMovies] = useState<Movie[]>([]);

  const [selectedGroupIds, setSelectedGroupIds] = useState<string[]>([]);
  const [groupMatches, setGroupMatches] = useState<GroupMatch[]>([]);

  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');

  const refreshUsers = async () => {
    const res = await fetch('/api/users');
    const data = (await res.json()) as { users: UserLite[] };
    setUsers(data.users);

    if (!selectedUserId && data.users[0]) {
      setSelectedUserId(data.users[0].id);
      setSelectedGroupIds([data.users[0].id]);
    }
  };

  const refreshSelectedUser = async (userId: string) => {
    if (!userId) {
      setSelectedUser(null);
      return;
    }

    const res = await fetch(`/api/users/${userId}`);
    const data = (await res.json()) as { profile?: UserAccount };
    setSelectedUser(data.profile ?? null);
  };

  const search = async (currentQuery: string) => {
    const res = await fetch(`/api/movies/search?q=${encodeURIComponent(currentQuery)}`);
    const data = (await res.json()) as { movies: Movie[] };
    setMovies(data.movies);
  };

  useEffect(() => {
    void refreshUsers();
    void search('');
  }, []);

  useEffect(() => {
    void refreshSelectedUser(selectedUserId);
  }, [selectedUserId]);

  const inWatchlist = useMemo(() => {
    return new Set(selectedUser?.watchlist ?? []);
  }, [selectedUser]);

  const createAccount = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const name = newUserName.trim();

    if (!name) {
      return;
    }

    setLoading(true);
    setMessage('');

    const res = await fetch('/api/users', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name }),
    });

    setLoading(false);

    if (!res.ok) {
      setMessage('Could not create user. Try a unique name.');
      return;
    }

    const data = (await res.json()) as { user: UserLite };
    setNewUserName('');
    setSelectedUserId(data.user.id);
    setSelectedGroupIds((previous) => Array.from(new Set([...previous, data.user.id])));
    await refreshUsers();
    await refreshSelectedUser(data.user.id);
  };

  const toggleWatchlist = async (movie: Movie) => {
    if (!selectedUserId) {
      return;
    }

    await fetch(`/api/users/${selectedUserId}/watchlist`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ movieId: movie.id, movie }),
    });

    await refreshSelectedUser(selectedUserId);
  };

  const savePreferences = async () => {
    if (!selectedUserId || !selectedUser) {
      return;
    }

    setLoading(true);
    await fetch(`/api/users/${selectedUserId}/preferences`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(selectedUser.preferences),
    });

    setLoading(false);
    setMessage('Preferences saved to Postgres.');
    await refreshSelectedUser(selectedUserId);
  };

  const runGroupMatch = async () => {
    if (selectedGroupIds.length === 0) {
      return;
    }

    setLoading(true);
    const res = await fetch('/api/group-match', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userIds: selectedGroupIds }),
    });
    const data = (await res.json()) as { matches: GroupMatch[] };
    setGroupMatches(data.matches ?? []);
    setLoading(false);
  };

  return (
    <main className="page-shell">
      <section className="hero panel">
        <p className="eyebrow">FilmBFF</p>
        <h1>Plan movie nights with shared taste intelligence.</h1>
        <p>
          Search movies, build account watchlists, set genre/actor/director preferences, and generate group picks powered by your collective profile.
        </p>
      </section>

      <section className="panel">
        <h2>User accounts</h2>
        <form className="row" onSubmit={createAccount}>
          <input
            value={newUserName}
            onChange={(event) => setNewUserName(event.target.value)}
            placeholder="Create a user (e.g. Alex)"
          />
          <button disabled={loading} type="submit">
            Create account
          </button>
        </form>

        <div className="chip-list">
          {users.map((user) => (
            <button
              className={`chip ${selectedUserId === user.id ? 'chip-active' : ''}`}
              key={user.id}
              onClick={() => setSelectedUserId(user.id)}
              type="button"
            >
              {user.name}
            </button>
          ))}
        </div>
      </section>

      <section className="grid-two">
        <div className="panel">
          <h2>Movie search</h2>
          <div className="row">
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search by title, actor, director, or genre"
            />
            <button onClick={() => search(query)} type="button">
              Search
            </button>
          </div>

          <div className="movie-list">
            {movies.map((movie) => (
              <article className="movie-card" key={movie.id}>
                <div>
                  <h3>
                    {movie.title} <span>({movie.year})</span>
                  </h3>
                  <p>{movie.genres.join(' • ')}</p>
                  <p>
                    Dir. {movie.director} | {movie.runtime} min
                  </p>
                </div>
                <button
                  disabled={!selectedUserId}
                  onClick={() => toggleWatchlist(movie)}
                  type="button"
                >
                  {inWatchlist.has(movie.id) ? 'Remove' : 'Add to watchlist'}
                </button>
              </article>
            ))}
          </div>
        </div>

        <div className="panel">
          <h2>Preferences</h2>
          {!selectedUser && <p>Select or create a user to edit preferences.</p>}
          {selectedUser && (
            <>
              <p className="helper">Editing: {selectedUser.name}</p>
              <PreferenceSection
                label="Genres"
                options={ALL_GENRES}
                selected={selectedUser.preferences.genres}
                onToggle={(value) =>
                  setSelectedUser((previous) => {
                    if (!previous) return previous;
                    return {
                      ...previous,
                      preferences: {
                        ...previous.preferences,
                        genres: toggleValue(previous.preferences.genres, value),
                      },
                    };
                  })
                }
              />
              <PreferenceSection
                label="Actors"
                options={ALL_ACTORS}
                selected={selectedUser.preferences.actors}
                onToggle={(value) =>
                  setSelectedUser((previous) => {
                    if (!previous) return previous;
                    return {
                      ...previous,
                      preferences: {
                        ...previous.preferences,
                        actors: toggleValue(previous.preferences.actors, value),
                      },
                    };
                  })
                }
              />
              <PreferenceSection
                label="Directors"
                options={ALL_DIRECTORS}
                selected={selectedUser.preferences.directors}
                onToggle={(value) =>
                  setSelectedUser((previous) => {
                    if (!previous) return previous;
                    return {
                      ...previous,
                      preferences: {
                        ...previous.preferences,
                        directors: toggleValue(previous.preferences.directors, value),
                      },
                    };
                  })
                }
              />
              <button disabled={loading} onClick={savePreferences} type="button">
                Save preferences
              </button>
            </>
          )}
        </div>
      </section>

      <section className="panel">
        <h2>Coordinate movie night</h2>
        <p className="helper">Choose users and compute shared picks from watchlists + preferences.</p>
        <div className="check-grid">
          {users.map((user) => (
            <label key={user.id}>
              <input
                checked={selectedGroupIds.includes(user.id)}
                onChange={() => {
                  setSelectedGroupIds((previous) =>
                    previous.includes(user.id)
                      ? previous.filter((id) => id !== user.id)
                      : [...previous, user.id],
                  );
                }}
                type="checkbox"
              />
              {user.name}
            </label>
          ))}
        </div>

        <button disabled={loading || selectedGroupIds.length === 0} onClick={runGroupMatch} type="button">
          Find group matches
        </button>

        <div className="match-list">
          {groupMatches.map((match) => (
            <article className="match-card" key={match.movie.id}>
              <h3>
                {match.movie.title} <span>({match.movie.year})</span>
              </h3>
              <p>
                Score: <strong>{match.score}</strong> | Supporters: {match.supporters.join(', ') || 'None'}
              </p>
              <p>{match.reasons.join(' | ')}</p>
            </article>
          ))}
        </div>
      </section>

      {message && <p className="status">{message}</p>}
    </main>
  );
}

type PreferenceSectionProps = {
  label: string;
  options: string[];
  selected: string[];
  onToggle: (value: string) => void;
};

function PreferenceSection({ label, options, selected, onToggle }: PreferenceSectionProps) {
  return (
    <div className="pref-block">
      <h3>{label}</h3>
      <div className="chip-list">
        {options.map((option) => (
          <button
            className={`chip ${selected.includes(option) ? 'chip-active' : ''}`}
            key={option}
            onClick={() => onToggle(option)}
            type="button"
          >
            {option}
          </button>
        ))}
      </div>
    </div>
  );
}
