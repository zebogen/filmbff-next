import { NextResponse } from 'next/server';

import { getGroupMatches } from '@/lib/server';

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as { userIds?: string[] };
    const userIds = body.userIds ?? [];

    if (userIds.length === 0) {
      return NextResponse.json({ error: 'At least one user is required' }, { status: 400 });
    }

    const matches = await getGroupMatches(userIds);
    return NextResponse.json({ matches });
  } catch (error) {
    return NextResponse.json({ error: 'Failed to generate group matches', detail: String(error) }, { status: 500 });
  }
}
