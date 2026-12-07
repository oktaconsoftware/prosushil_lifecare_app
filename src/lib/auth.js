import { cookies } from 'next/headers';
import { createHash } from 'node:crypto';
import { and, eq, gt } from 'drizzle-orm';

import { db } from '../db/index';
import { users, sessions } from '../db/schema';

function hashValue(value) {
  return createHash('sha256').update(value).digest('hex');
}

export async function getCurrentUser() {
  const cookieStore = await cookies();
  const token = cookieStore.get('mr_session')?.value;

  if (!token) return null;

  const tokenHash = hashValue(token);
  const now = new Date();

  const result = await db
    .select({
      id: users.id,
      employeeId: users.employeeId,
      name: users.name,
      role: users.role,
      isActive: users.isActive,
      expiresAt: sessions.expiresAt,
    })
    .from(sessions)
    .innerJoin(users, eq(sessions.userId, users.id))
    .where(
      and(
        eq(sessions.tokenHash, tokenHash),
        gt(sessions.expiresAt, now),
        eq(users.isActive, true)
      )
    )
    .limit(1);

  if (!result.length) return null;

  return result[0];
}