import type { Request, Response, NextFunction } from 'express';
import type { DecodedIdToken } from 'firebase-admin/auth';
import { eq } from 'drizzle-orm';
import { adminAuth } from '../lib/firebase-admin.ts';
import { getOrCreateUser } from '../db/users.ts';
import { db } from '../db/index.ts';
import { users } from '../db/schema.ts';
import { verifyConnectSessionToken } from '../lib/connect-engine.ts';
import { verifyRecoverySessionToken } from '../lib/recovery-engine.ts';
import { verifyVanSessionToken } from '../lib/van-engine.ts';
import { verifyPortalSessionToken } from '../lib/auth-portal-engine.ts';
import { isSessionTokenRevoked } from '../lib/profile-center-engine.ts';

export interface AuthRequest extends Request {
  user?: Partial<DecodedIdToken> & { uid: string; email?: string };
  dbUser?: Awaited<ReturnType<typeof getOrCreateUser>>;
}

export const OWNER_EMAILS = ['genvarpr@gmail.com'];

export async function resolveAuthFromHeader(authHeader?: string) {
  if (!authHeader || !authHeader.startsWith('Bearer ')) return null;
  const token = authHeader.split('Bearer ')[1];
  if (!token) return null;

  // 1. Check GENVAR CONNECT, RECOVERY, VAR ALAM NUSANTARA, or PT GENVAR WORLD 3D Portal signed Bearer token
  if (
    token.startsWith('gc_sess_') ||
    token.startsWith('gr_sess_') ||
    token.startsWith('van_sess_') ||
    token.startsWith('pgw_sess_')
  ) {
    const payload = token.startsWith('gr_sess_')
      ? verifyRecoverySessionToken(token)
      : token.startsWith('van_sess_')
      ? verifyVanSessionToken(token)
      : token.startsWith('pgw_sess_')
      ? verifyPortalSessionToken(token)
      : verifyConnectSessionToken(token);
    if (!payload) return null;
    if (token.startsWith('pgw_sess_') && 'sid' in payload && typeof payload.sid === 'string' && payload.sid) {
      const revoked = await isSessionTokenRevoked(payload.sid);
      if (revoked) return null;
    }
    const found = await db
      .select()
      .from(users)
      .where(eq(users.id, payload.userId))
      .limit(1);
    if (!found.length) return null;
    return {
      decoded: { uid: found[0].uid, email: found[0].email },
      dbUser: found[0],
    };
  }

  // 2. Otherwise verify Firebase ID Token (PT GENVAR WORLD Google Auth)
  const decodedToken = await adminAuth.verifyIdToken(token);
  const dbUser = await getOrCreateUser(
    decodedToken.uid,
    decodedToken.email || '',
    decodedToken.name || 'GJTV Member',
    decodedToken.picture || ''
  );
  return { decoded: decodedToken, dbUser };
}

export const requireAuth = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
) => {
  try {
    const resolved = await resolveAuthFromHeader(req.headers.authorization);
    if (!resolved) {
      return res.status(401).json({ error: 'Unauthorized: Missing or invalid token' });
    }
    req.user = resolved.decoded;
    req.dbUser = resolved.dbUser;
    next();
  } catch (error) {
    console.error('Error verifying auth token:', error);
    return res.status(401).json({ error: 'Unauthorized: Invalid token' });
  }
};

export const optionalAuth = async (
  req: AuthRequest,
  _res: Response,
  next: NextFunction
) => {
  try {
    const resolved = await resolveAuthFromHeader(req.headers.authorization);
    if (resolved) {
      req.user = resolved.decoded;
      req.dbUser = resolved.dbUser;
    }
  } catch {
    // Ignore invalid optional token
  }
  next();
};

export const MEGA_ROLES = [
  'super_admin',
  'direktur',
  'admin_genvar_world',
  'admin_gjtv',
  'admin_modul',
  'manager',
  'staff',
  'partner',
  'mitra',
  'member',
  'moderator',
  'editor',
  'user',
  'pengunjung',
] as const;

export function isMegaAdminRole(req: AuthRequest): boolean {
  if (!req.user || !req.dbUser) return false;
  const email = (req.user.email || '').toLowerCase();
  if (OWNER_EMAILS.includes(email)) return true;
  return ['super_admin', 'direktur', 'admin_genvar_world', 'admin_gjtv', 'admin_modul'].includes(
    req.dbUser.role
  );
}

export function hasMegaRole(req: AuthRequest, allowedRoles: string[]): boolean {
  if (!req.user || !req.dbUser) return false;
  const email = (req.user.email || '').toLowerCase();
  if (OWNER_EMAILS.includes(email)) return true;
  if (['super_admin', 'direktur', 'admin_genvar_world', 'admin_gjtv'].includes(req.dbUser.role)) return true;
  return allowedRoles.includes(req.dbUser.role);
}

export const requireOwnerOrAdmin = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
) => {
  if (!req.user || !req.dbUser) {
    return res.status(401).json({ error: 'Unauthorized' });
  }
  const email = (req.user.email || '').toLowerCase();
  const isAuthorized =
    OWNER_EMAILS.includes(email) ||
    req.dbUser.role === 'super_admin' ||
    req.dbUser.role === 'direktur' ||
    req.dbUser.role === 'admin_genvar_world' ||
    req.dbUser.role === 'admin_gjtv';

  if (!isAuthorized) {
    return res.status(403).json({ error: 'Forbidden: Private owner access required' });
  }
  next();
};

