import { Router } from 'express';
import { GoogleGenAI } from '@google/genai';
import { and, asc, desc, eq } from 'drizzle-orm';
import { db } from '../db/index.ts';
import { aiConversations, aiMessages } from '../db/schema.ts';
import { type AuthRequest, optionalAuth, requireAuth } from '../middleware/auth.ts';

export const aiGlobalRouter = Router();

const SUPPORTED_WORLD_LANGUAGES = [
  { code: 'auto', label: 'Auto-Detect (Sesuai Bahasa Pengguna)', nativeName: 'Global Auto' },
  { code: 'id', label: 'Bahasa Indonesia', nativeName: 'Bahasa Indonesia' },
  { code: 'en', label: 'English (International)', nativeName: 'English' },
  { code: 'ar', label: 'Arabic (العربية)', nativeName: 'العربية' },
  { code: 'zh', label: 'Mandarin Chinese (中文)', nativeName: '中文' },
  { code: 'ja', label: 'Japanese (日本語)', nativeName: '日本語' },
  { code: 'ko', label: 'Korean (한국어)', nativeName: '한국어' },
  { code: 'es', label: 'Spanish (Español)', nativeName: 'Español' },
  { code: 'fr', label: 'French (Français)', nativeName: 'Français' },
  { code: 'de', label: 'German (Deutsch)', nativeName: 'Deutsch' },
  { code: 'pt', label: 'Portuguese (Português)', nativeName: 'Português' },
  { code: 'hi', label: 'Hindi (हिन्दी)', nativeName: 'हिन्दी' },
  { code: 'ru', label: 'Russian (Русский)', nativeName: 'Русский' },
];

const MODEL_NAME = 'gemini-4-hydrogen';

function createGeminiClient(): GoogleGenAI | null {
  const apiKey = (process.env.GEMINI_API_KEY || '').trim();
  if (!apiKey) return null;
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

const chatRateBuckets = new Map<string, { count: number; resetAt: number }>();
function checkChatRateLimit(key: string): boolean {
  const now = Date.now();
  const bucket = chatRateBuckets.get(key);
  if (!bucket || now > bucket.resetAt) {
    chatRateBuckets.set(key, { count: 1, resetAt: now + 60_000 });
    return true;
  }
  if (bucket.count >= 30) return false;
  bucket.count += 1;
  return true;
}

function buildSystemInstruction(languageCode: string): string {
  const langEntry = SUPPORTED_WORLD_LANGUAGES.find((l) => l.code === languageCode);
  const langDirective =
    languageCode && languageCode !== 'auto' && langEntry
      ? `Respond strictly and naturally in ${langEntry.label} (${langEntry.nativeName}) unless the user explicitly asks you to translate into another language.`
      : 'Detect the user’s language automatically (Indonesian, English, Arabic, Mandarin, Japanese, Korean, Spanish, French, or any world language) and respond naturally in that exact language.';

  return [
    'You are GENVAR AI GLOBAL, the official 24/7 multilingual AI assistant of PT GENVAR WORLD.',
    'PT GENVAR WORLD is a global digital holding operating GJTV TELEVISIÓN HD (digital television & creative media), GENVAR CONNECT (virtual number marketplace), GENVAR RECOVERY (official account & data recovery center), and GENVAR AI GLOBAL.',
    langDirective,
    'Provide accurate, structured, helpful, polite, and clear answers across technology, digital security, account recovery procedures, global business, creative production, coding, education, and everyday questions.',
    'Security & Safety Rules: Never claim to bypass security locks, never ask users for passwords, PINs, OTPs, or secret recovery codes, and never invent fake system execution claims.',
  ].join(' ');
}

// Public status check (never exposes API keys or secrets)
aiGlobalRouter.get('/status', (_req, res) => {
  const configured = Boolean((process.env.GEMINI_API_KEY || '').trim());
  res.json({
    configured,
    provider: 'Google Gemini Official API',
    model: MODEL_NAME,
    supportedLanguages: SUPPORTED_WORLD_LANGUAGES,
  });
});

// List authenticated user's conversation history
aiGlobalRouter.get('/conversations', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const rows = await db
      .select()
      .from(aiConversations)
      .where(eq(aiConversations.userId, req.dbUser.id))
      .orderBy(desc(aiConversations.updatedAt))
      .limit(50);
    res.json({ conversations: rows });
  } catch (error) {
    console.error('List AI conversations error:', error);
    res.status(500).json({ error: 'Gagal memuat riwayat percakapan AI.' });
  }
});

// Load messages in a specific conversation owned by the current user
aiGlobalRouter.get('/conversations/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const id = Number(req.params.id);
    if (!Number.isFinite(id)) return res.status(400).json({ error: 'ID percakapan tidak valid.' });

    const convRows = await db
      .select()
      .from(aiConversations)
      .where(and(eq(aiConversations.id, id), eq(aiConversations.userId, req.dbUser.id)))
      .limit(1);
    if (!convRows.length) {
      return res.status(404).json({ error: 'Percakapan tidak ditemukan.' });
    }

    const msgs = await db
      .select()
      .from(aiMessages)
      .where(eq(aiMessages.conversationId, id))
      .orderBy(asc(aiMessages.createdAt));

    res.json({ conversation: convRows[0], messages: msgs });
  } catch (error) {
    console.error('Get AI conversation error:', error);
    res.status(500).json({ error: 'Gagal memuat pesan percakapan.' });
  }
});

// Delete a specific conversation owned by current user
aiGlobalRouter.delete('/conversations/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const id = Number(req.params.id);
    const convRows = await db
      .select()
      .from(aiConversations)
      .where(and(eq(aiConversations.id, id), eq(aiConversations.userId, req.dbUser.id)))
      .limit(1);
    if (!convRows.length) {
      return res.status(404).json({ error: 'Percakapan tidak ditemukan.' });
    }
    await db.delete(aiConversations).where(eq(aiConversations.id, id));
    res.json({ ok: true });
  } catch (error) {
    console.error('Delete AI conversation error:', error);
    res.status(500).json({ error: 'Gagal menghapus percakapan.' });
  }
});

// Interactive 24/7 AI Chat (persisted to PostgreSQL when authenticated, bounded rate-limited session for guests)
aiGlobalRouter.post('/chat', optionalAuth, async (req: AuthRequest, res) => {
  try {
    const rateKey = req.dbUser ? `u:${req.dbUser.id}` : `ip:${req.ip || 'unknown'}`;
    if (!checkChatRateLimit(rateKey)) {
      return res.status(429).json({
        error: 'Batas permintaan sementara tercapai. Silakan tunggu sebentar sebelum mengirim pesan baru.',
      });
    }

    const ai = createGeminiClient();
    if (!ai) {
      return res.status(503).json({
        code: 'AI_KEY_NOT_CONFIGURED',
        error:
          'API AI resmi (GEMINI_API_KEY) belum dikonfigurasi pada Secrets server. Hubungi administrator server untuk mengaktifkan Secrets GEMINI_API_KEY.',
      });
    }

    const message = String(req.body?.message || '').trim();
    const language = String(req.body?.language || 'auto').trim();
    const requestedConvId = req.body?.conversationId ? Number(req.body.conversationId) : null;

    if (!message) {
      return res.status(400).json({ error: 'Pesan tidak boleh kosong.' });
    }
    if (message.length > 8000) {
      return res.status(400).json({ error: 'Pesan maksimal 8.000 karakter.' });
    }

    let conversationId: number | null = null;
    const historyContents: Array<{ role: 'user' | 'model'; parts: Array<{ text: string }> }> = [];

    if (req.dbUser) {
      if (requestedConvId && Number.isFinite(requestedConvId)) {
        const existingConv = await db
          .select()
          .from(aiConversations)
          .where(
            and(
              eq(aiConversations.id, requestedConvId),
              eq(aiConversations.userId, req.dbUser.id)
            )
          )
          .limit(1);
        if (!existingConv.length) {
          return res.status(404).json({ error: 'Percakapan tidak ditemukan.' });
        }
        conversationId = existingConv[0].id;
        const prevMsgs = await db
          .select()
          .from(aiMessages)
          .where(eq(aiMessages.conversationId, conversationId))
          .orderBy(asc(aiMessages.createdAt));
        for (const m of prevMsgs.slice(-16)) {
          historyContents.push({
            role: m.role === 'assistant' ? 'model' : 'user',
            parts: [{ text: m.content }],
          });
        }
      } else {
        const titleSnippet = message.replace(/\s+/g, ' ').slice(0, 48);
        const [newConv] = await db
          .insert(aiConversations)
          .values({
            userId: req.dbUser.id,
            title: titleSnippet || 'Percakapan Global AI',
            preferredLanguage: language,
          })
          .returning();
        conversationId = newConv.id;
      }
    } else if (Array.isArray(req.body?.history)) {
      for (const h of req.body.history.slice(-12)) {
        if (h && typeof h.content === 'string' && h.content.trim()) {
          historyContents.push({
            role: h.role === 'assistant' ? 'model' : 'user',
            parts: [{ text: String(h.content).slice(0, 4000) }],
          });
        }
      }
    }

    historyContents.push({
      role: 'user',
      parts: [{ text: message }],
    });

    let replyText = '';
    let lastAiError: unknown = null;
    for (let attempt = 1; attempt <= 3; attempt++) {
      try {
        const response = await ai.models.generateContent({
          model: MODEL_NAME,
          contents: historyContents,
          config: {
            systemInstruction: buildSystemInstruction(language),
          },
        });
        replyText = (response.text || '').trim();
        lastAiError = null;
        break;
      } catch (err: unknown) {
        lastAiError = err;
        const msg = err instanceof Error ? err.message.toLowerCase() : String(err).toLowerCase();
        const isTransient =
          msg.includes('503') ||
          msg.includes('unavailable') ||
          msg.includes('high demand') ||
          msg.includes('429') ||
          msg.includes('resource_exhausted') ||
          msg.includes('econnreset') ||
          msg.includes('timeout');
        if (!isTransient || attempt === 3) {
          throw err;
        }
        await new Promise((r) => setTimeout(r, 600 * attempt));
      }
    }

    if (lastAiError) {
      throw lastAiError;
    }

    if (!replyText) {
      return res.status(502).json({
        error: 'Model AI mengembalikan respons kosong. Silakan coba ulangi pertanyaan Anda.',
      });
    }

    if (req.dbUser && conversationId) {
      await db.insert(aiMessages).values([
        {
          conversationId,
          role: 'user',
          language,
          content: message,
          modelUsed: MODEL_NAME,
        },
        {
          conversationId,
          role: 'assistant',
          language,
          content: replyText,
          modelUsed: MODEL_NAME,
        },
      ]);
      await db
        .update(aiConversations)
        .set({ preferredLanguage: language, updatedAt: new Date() })
        .where(eq(aiConversations.id, conversationId));
    }

    res.json({
      conversationId,
      reply: replyText,
      model: MODEL_NAME,
      language,
      persisted: Boolean(req.dbUser && conversationId),
    });
  } catch (error: unknown) {
    console.error('GENVAR AI GLOBAL error:', error);
    const rawMsg = error instanceof Error ? error.message : 'Layanan AI gagal merespons.';
    const lower = rawMsg.toLowerCase();
    if (lower.includes('api_key_invalid') || lower.includes('permission_denied')) {
      return res.status(503).json({
        code: 'AI_KEY_INVALID',
        error:
          'API Key Gemini pada Secrets server tidak valid atau ditolak. Periksa konfigurasi Secrets server.',
      });
    }
    if (lower.includes('resource_exhausted') || lower.includes('429')) {
      return res.status(429).json({
        code: 'AI_QUOTA_EXCEEDED',
        error: 'Kuota API Gemini sedang padat/terbatas. Silakan coba beberapa saat lagi.',
      });
    }
    if (lower.includes('503') || lower.includes('unavailable') || lower.includes('high demand')) {
      return res.status(503).json({
        code: 'AI_UPSTREAM_UNAVAILABLE',
        error: 'Server Gemini sedang mengalami lonjakan trafik sementara. Silakan kirim ulang pesan Anda dalam beberapa detik.',
      });
    }
    res.status(500).json({ error: rawMsg });
  }
});
