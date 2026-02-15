import { NextResponse } from 'next/server';

import { updatePreferences } from '@/lib/server';
import { UserPreferences } from '@/lib/types';

export async function PUT(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await context.params;
    const body = (await request.json()) as UserPreferences;

    const preferences: UserPreferences = {
      genres: body.genres ?? [],
      actors: body.actors ?? [],
      directors: body.directors ?? [],
    };

    const updated = await updatePreferences(id, preferences);
    return NextResponse.json({ preferences: updated });
  } catch (error) {
    return NextResponse.json({ error: 'Failed to update preferences', detail: String(error) }, { status: 500 });
  }
}
