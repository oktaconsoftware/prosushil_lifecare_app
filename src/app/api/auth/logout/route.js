
import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { createHash } from 'node:crypto';
import { eq } from 'drizzle-orm';

import { db } from '../../../../db/index';
import { sessions } from '../../../../db/schema';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

function hashValue(value) {
  return createHash('sha256').update(value).digest('hex');
}

export async function POST() {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get('mr_session')?.value;

    if (token) {
      const tokenHash = hashValue(token);

      await db
        .delete(sessions)
        .where(eq(sessions.tokenHash, tokenHash));
    }

    const response = NextResponse.json(
      { success: true, message: 'Logged out successfully' },
      { status: 200 }
    );

    response.cookies.set('mr_session', '', {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      path: '/',
      maxAge: 0,
      expires: new Date(0),
    });

    response.headers.set('Cache-Control', 'no-store');

    return response;
  } catch (error) {
    console.error('Logout error:', error);

    return NextResponse.json(
      { success: false, message: 'Logout failed' },
      { status: 500 }
    );
  }
}
