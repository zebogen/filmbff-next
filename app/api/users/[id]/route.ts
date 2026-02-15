import { NextResponse } from 'next/server';

import { getUserProfile } from '@/lib/server';

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await context.params;
    const profile = await getUserProfile(id);

    if (!profile) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 });
    }

    return NextResponse.json({ profile });
  } catch (error) {
    return NextResponse.json({ error: 'Failed to load user profile', detail: String(error) }, { status: 500 });
  }
}
