import crypto from 'crypto';
import type { Request, Response, NextFunction } from 'express';

function getEncryptionKey(): Buffer {
  const raw =
    process.env.TOKEN_ENCRYPTION_KEY ||
    process.env.CONNECT_SESSION_SECRET ||
    process.env.DATABASE_URL ||
    'pt-genvar-world-gjtv-dev-encryption-seed';
  return crypto.createHash('sha256').update(raw).digest();
}

export function encryptSecret(plain: string): string {
  if (!plain) return '';
  const key = getEncryptionKey();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const encrypted = Buffer.concat([cipher.update(plain, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${iv.toString('hex')}:${tag.toString('hex')}:${encrypted.toString('hex')}`;
}

export function decryptSecret(cipherText: string): string {
  if (!cipherText || !cipherText.includes(':')) return '';
  try {
    const [ivHex, tagHex, dataHex] = cipherText.split(':');
    if (!ivHex || !tagHex || !dataHex) return '';
    const key = getEncryptionKey();
    const decipher = crypto.createDecipheriv(
      'aes-256-gcm',
      key,
      Buffer.from(ivHex, 'hex')
    );
    decipher.setAuthTag(Buffer.from(tagHex, 'hex'));
    const decrypted = Buffer.concat([
      decipher.update(Buffer.from(dataHex, 'hex')),
      decipher.final(),
    ]);
    return decrypted.toString('utf8');
  } catch {
    return '';
  }
}

export function signOAuthState(payload: {
  userId: number;
  platform: string;
  exp: number;
}): string {
  const body = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const sig = crypto
    .createHmac('sha256', getEncryptionKey())
    .update(body)
    .digest('base64url');
  return `${body}.${sig}`;
}

export function verifyOAuthState(
  state: string
): { userId: number; platform: string; exp: number } | null {
  try {
    const [body, sig] = state.split('.');
    if (!body || !sig) return null;
    const expected = crypto
      .createHmac('sha256', getEncryptionKey())
      .update(body)
      .digest('base64url');
    const a = Buffer.from(sig);
    const b = Buffer.from(expected);
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
    const parsed = JSON.parse(Buffer.from(body, 'base64url').toString('utf8'));
    if (!parsed || typeof parsed.userId !== 'number' || Date.now() > parsed.exp) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

const MAX_MEDIA_BYTES = 12 * 1024 * 1024; // ~12MB base64 payload limit

export function sanitizeSvgContent(rawSvg: string): string {
  // Strip potentially dangerous scripting elements, event handlers, foreignObject, and javascript: URIs
  let cleaned = rawSvg
    .replace(/<script[\s\S]*?>[\s\S]*?<\/script>/gi, '')
    .replace(/<foreignObject[\s\S]*?>[\s\S]*?<\/foreignObject>/gi, '')
    .replace(/<iframe[\s\S]*?>[\s\S]*?<\/iframe>/gi, '')
    .replace(/\son[a-z]+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, '')
    .replace(/javascript\s*:/gi, 'blocked:');
  if (!cleaned.toLowerCase().includes('<svg')) {
    throw new Error('File SVG tidak valid.');
  }
  return cleaned;
}

export function validateAndSanitizeMediaUrl(
  rawUrl: string,
  allowedKinds: Array<'image' | 'video' | 'audio'> = ['image', 'video', 'audio']
): { url: string; mimeType: string; approxBytes: number } {
  const trimmed = String(rawUrl || '').trim();
  if (!trimmed) {
    return { url: '', mimeType: '', approxBytes: 0 };
  }

  if (trimmed.length > MAX_MEDIA_BYTES * 1.4) {
    throw new Error('Ukuran file media melebihi batas maksimum 12MB.');
  }

  // Allow relative local assets or HTTPS URLs
  if (trimmed.startsWith('/src/assets/') || trimmed.startsWith('https://')) {
    return {
      url: trimmed,
      mimeType: trimmed.endsWith('.mp4')
        ? 'video/mp4'
        : trimmed.endsWith('.webm')
        ? 'video/webm'
        : 'image/jpeg',
      approxBytes: 0,
    };
  }

  // Validate Data URL strictly
  const dataMatch = trimmed.match(/^data:([a-zA-Z0-9/+.-]+);base64,([A-Za-z0-9+/=\s]+)$/);
  if (!dataMatch) {
    throw new Error(
      'Format media tidak valid. Gunakan PNG, JPG, WebP, SVG aman, MP4/WebM, MP3/WAV, atau URL HTTPS.'
    );
  }

  const mime = dataMatch[1].toLowerCase();
  const base64Body = dataMatch[2].replace(/\s+/g, '');
  const approxBytes = Math.floor((base64Body.length * 3) / 4);

  if (approxBytes > MAX_MEDIA_BYTES) {
    throw new Error('Ukuran file melebihi batas maksimum 12MB.');
  }

  const allowedImageMimes = ['image/png', 'image/jpeg', 'image/jpg', 'image/webp', 'image/svg+xml', 'image/x-icon'];
  const allowedVideoMimes = ['video/mp4', 'video/webm', 'video/ogg'];
  const allowedAudioMimes = ['audio/mpeg', 'audio/mp3', 'audio/wav', 'audio/ogg', 'audio/webm'];

  const isImg = allowedImageMimes.includes(mime);
  const isVid = allowedVideoMimes.includes(mime);
  const isAud = allowedAudioMimes.includes(mime);

  if (
    (!allowedKinds.includes('image') && isImg) ||
    (!allowedKinds.includes('video') && isVid) ||
    (!allowedKinds.includes('audio') && isAud) ||
    (!isImg && !isVid && !isAud)
  ) {
    throw new Error(`Tipe MIME ${mime} tidak diizinkan untuk unggahan ini.`);
  }

  if (mime === 'image/svg+xml') {
    const decoded = Buffer.from(base64Body, 'base64').toString('utf8');
    const safeSvg = sanitizeSvgContent(decoded);
    const reEncoded = Buffer.from(safeSvg, 'utf8').toString('base64');
    return {
      url: `data:image/svg+xml;base64,${reEncoded}`,
      mimeType: 'image/svg+xml',
      approxBytes: Buffer.byteLength(safeSvg, 'utf8'),
    };
  }

  return {
    url: `data:${mime};base64,${base64Body}`,
    mimeType: mime,
    approxBytes,
  };
}

const rateBuckets = new Map<string, { count: number; resetAt: number }>();

export function createRateLimiter(maxHits: number, windowMs: number) {
  return (req: Request, res: Response, next: NextFunction) => {
    const key = `${req.ip || 'local'}:${req.path}`;
    const now = Date.now();
    const bucket = rateBuckets.get(key);
    if (!bucket || now > bucket.resetAt) {
      rateBuckets.set(key, { count: 1, resetAt: now + windowMs });
      return next();
    }
    if (bucket.count >= maxHits) {
      return res.status(429).json({
        error: 'Terlalu banyak permintaan. Mohon tunggu beberapa saat sebelum mencoba lagi.',
      });
    }
    bucket.count += 1;
    return next();
  };
}
