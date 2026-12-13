import { db } from './index.ts';
import { activityLogs, users } from './schema.ts';
import { desc, eq } from 'drizzle-orm';

const OWNER_EMAIL = 'genvarpr@gmail.com';

export async function getOrCreateUser(
  uid: string,
  email: string,
  displayName = 'GJTV Member',
  photoUrl = ''
) {
  try {
    const isOwner = email.toLowerCase() === OWNER_EMAIL;
    const existing = await db.select().from(users).where(eq(users.uid, uid)).limit(1);
    if (existing.length > 0) {
      const updated = await db
        .update(users)
        .set({
          email: email || existing[0].email,
          displayName: displayName || existing[0].displayName,
          photoUrl: photoUrl || existing[0].photoUrl,
          role: isOwner ? 'super_admin' : existing[0].role,
          creatorTier: isOwner ? 'official_gjtv' : existing[0].creatorTier,
          updatedAt: new Date(),
        })
        .where(eq(users.uid, uid))
        .returning();
      return updated[0];
    }

    const inserted = await db
      .insert(users)
      .values({
        uid,
        email,
        displayName,
        photoUrl,
        role: isOwner ? 'super_admin' : 'user',
        creatorTier: isOwner ? 'official_gjtv' : 'none',
      })
      .onConflictDoUpdate({
        target: users.uid,
        set: {
          email,
          updatedAt: new Date(),
        },
      })
      .returning();

    return inserted[0];
  } catch (error) {
    console.error('Database error in getOrCreateUser:', error);
    throw new Error('Failed to synchronize user profile.', { cause: error });
  }
}

export async function listAllUsers() {
  try {
    return await db.select().from(users).orderBy(desc(users.createdAt));
  } catch (error) {
    console.error('Database error in listAllUsers:', error);
    throw new Error('Failed to retrieve user directory.', { cause: error });
  }
}

export async function logActivity(
  actorUid: string,
  actorEmail: string,
  action: string,
  targetModule: string,
  details = ''
) {
  try {
    await db.insert(activityLogs).values({
      actorUid,
      actorEmail,
      action,
      targetModule,
      details,
    });
  } catch (error) {
    console.error('Failed to write activity log:', error);
  }
}
