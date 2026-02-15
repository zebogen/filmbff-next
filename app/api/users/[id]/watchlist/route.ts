import { NextResponse } from 'next/server';

import { toggleWatchlist } from '@/lib/server';
import { Movie } from '@/lib/types';

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await context.params;
    const body = (await request.json()) as { movieId?: string; movie?: Movie };

    if (!body.movieId) {
      return NextResponse.json({ error: 'movieId is required' }, { status: 400 });
    }

    const result = await toggleWatchlist(id, body.movieId, body.movie);
    return NextResponse.json(result);
  } catch (error) {
    return NextResponse.json({ error: 'Failed to update watchlist', detail: String(error) }, { status: 500 });
  }
}
