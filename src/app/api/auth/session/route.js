
import { NextResponse } from 'next/server';
import { db } from '../../../../db/index';
import { users, sessions } from '../../../../db/schema';
import { and, eq, gt } from 'drizzle-orm';
import { createHash } from 'node:crypto';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

function hashValue(value) {
  return createHash('sha256').update(value).digest('hex');
}

export async function GET(request) {
  try {
    const sessionToken = request.cookies.get('mr_session')?.value;

    console.log('[SESSION RESTORE]', {
      cookiePresent: Boolean(sessionToken),
      timestamp: new Date().toISOString()
    });

    if (!sessionToken) {
      return NextResponse.json(
        { authenticated: false, reason: 'COOKIE_MISSING' },
        {
          status: 401,
          headers: { 'Cache-Control': 'no-store' }
        }
      );
    }

    const tokenHash = hashValue(sessionToken);
    const now = new Date();

    const result = await db
      .select({
        id: users.id,
        name: users.name,
        role: users.role,
        isActive: users.isActive,
        expiresAt: sessions.expiresAt
      })
      .from(sessions)
      .innerJoin(users, eq(sessions.userId, users.id))
      .where(
        and(
          eq(sessions.tokenHash, tokenHash),
          eq(users.isActive, true),
          gt(sessions.expiresAt, now)
        )
      )
      .limit(1);

    if (!result.length) {
      console.log('[SESSION RESTORE] Database session not found or expired');

      const response = NextResponse.json(
        { authenticated: false, reason: 'SESSION_INVALID' },
        { status: 401 }
      );

      response.cookies.set('mr_session', '', {
        httpOnly: true,
        secure: true,
        sameSite: 'lax',
        path: '/',
        maxAge: 0
      });

      response.headers.set('Cache-Control', 'no-store');

      return response;
    }

    const user = result[0];

    console.log('[SESSION RESTORE] Session restored:', user.id);

    return NextResponse.json(
      {
        authenticated: true,
        user: {
          id: user.id,
          name: user.name,
          role: user.role
        }
      },
      {
        headers: { 'Cache-Control': 'no-store' }
      }
    );

  } catch (error) {
    console.error('[SESSION RESTORE ERROR]', error);

    return NextResponse.json(
      { authenticated: false, reason: 'SERVER_ERROR' },
      {
        status: 500,
        headers: { 'Cache-Control': 'no-store' }
      }
    );
  }
}
