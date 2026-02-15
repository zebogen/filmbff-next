import { NextResponse } from 'next/server';

import { searchMovies } from '@/lib/server';

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const query = searchParams.get('q') ?? '';
    const movies = await searchMovies(query);

    return NextResponse.json({ movies });
  } catch (error) {
    return NextResponse.json({ error: 'Failed to search movies', detail: String(error) }, { status: 500 });
  }
}
