
import { NextResponse } from 'next/server';
import { db } from '../../../../db/index';
import { users, sessions } from '../../../../db/schema';
import { eq } from 'drizzle-orm';
import { createHash } from 'node:crypto';

export const runtime = 'nodejs';

function hashValue(value) {
  return createHash('sha256').update(value).digest('hex');
}

export async function GET(request) {
  try {
    const sessionToken = request.cookies.get('mr_session')?.value;

    if (!sessionToken) {
      return NextResponse.json(
        { authenticated: false },
        { status: 401 }
      );
    }

    const tokenHash = hashValue(sessionToken);

    const result = await db
      .select({
        id: users.id,
        name: users.name,
        role: users.role,
        isActive: users.isActive,
        expiresAt: sessions.expiresAt,
      })
      .from(sessions)
      .innerJoin(users, eq(sessions.userId, users.id))
      .where(eq(sessions.tokenHash, tokenHash))
      .limit(1);

    if (!result.length) {
      return NextResponse.json(
        { authenticated: false },
        { status: 401 }
      );
    }

    const user = result[0];

    if (
      !user.isActive ||
      new Date(user.expiresAt).getTime() <= Date.now()
    ) {
      const response = NextResponse.json(
        { authenticated: false },
        { status: 401 }
      );

      response.cookies.set('mr_session', '', {
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'lax',
        path: '/',
        maxAge: 0,
      });

      return response;
    }

    return NextResponse.json({
      authenticated: true,
      user: {
        id: user.id,
        name: user.name,
        role: user.role,
      },
    });

  } catch (error) {
    console.error('Session validation error:', error);

    return NextResponse.json(
      { authenticated: false, error: 'Session validation failed' },
      { status: 500 }
    );
  }
}
