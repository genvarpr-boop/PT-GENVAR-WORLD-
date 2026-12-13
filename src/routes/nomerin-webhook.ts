import crypto from 'crypto';
import type { Request, Response } from 'express';
import { desc, eq } from 'drizzle-orm';
import { db } from '../db/index.ts';
import {
  connectInventory,
  connectNotifications,
  connectOrders,
  connectOtpRecords,
  connectPayments,
  nomerinWebhookEvents,
} from '../db/schema.ts';
import { logActivity } from '../db/users.ts';

export interface RequestWithRawBody extends Request {
  rawBody?: string;
}

export interface NomerinServiceInfo {
  id?: number;
  code?: string;
  name?: string;
}

export interface NomerinCountryInfo {
  id?: number;
  code?: string;
  name?: string;
}

export interface NomerinOrderPayload {
  id?: number | string;
  external_id?: string | null;
  status?: string | null;
  service?: NomerinServiceInfo | null;
  country?: NomerinCountryInfo | null;
  price?: number | null;
  number?: string | null;
  otp_code?: string | null;
  otp_codes?: string[] | null;
  otp_received_at?: string | null;
  created_at?: string | null;
  expires_at?: string | null;
  cancel_available_at?: string | null;
  refunded_at?: string | null;
  failure_reason?: string | null;
}

export interface NomerinWebhookBody {
  event?: string;
  created_at?: string;
  order?: NomerinOrderPayload | null;
}

export interface ParsedNomerinSignature {
  timestamp: string;
  v1: string;
}

/**
 * Parses `X-Nomerin-Signature` header formatted as `t=<timestamp>,v1=<hex_hmac_sha256>`.
 */
export function parseNomerinSignatureHeader(headerValue: string): ParsedNomerinSignature | null {
  if (!headerValue) return null;
  let timestamp = '';
  let v1 = '';
  for (const part of headerValue.split(',')) {
    const trimmed = part.trim();
    const eqIdx = trimmed.indexOf('=');
    if (eqIdx === -1) continue;
    const key = trimmed.slice(0, eqIdx).trim();
    const val = trimmed.slice(eqIdx + 1).trim();
    if (key === 't') timestamp = val;
    if (key === 'v1') v1 = val;
  }
  if (!timestamp || !v1) return null;
  return { timestamp, v1 };
}

/**
 * Computes official Nomerin HMAC-SHA256 signature over `"<timestamp>.<raw_request_body>"`.
 */
export function computeNomerinHmacHex(
  timestamp: string,
  rawBody: string,
  secret: string
): string {
  return crypto
    .createHmac('sha256', secret)
    .update(`${timestamp}.${rawBody}`, 'utf8')
    .digest('hex');
}

/**
 * Verifies Nomerin `X-Nomerin-Signature` using constant-time comparison.
 */
export function verifyNomerinSignature(
  signatureHeader: string,
  rawBody: string,
  secret: string
): { valid: boolean; timestamp: string; reason?: string } {
  if (!secret) {
    return { valid: false, timestamp: '', reason: 'NOMERIN_WEBHOOK_SECRET belum dikonfigurasi di server.' };
  }
  const parsed = parseNomerinSignatureHeader(signatureHeader);
  if (!parsed) {
    return { valid: false, timestamp: '', reason: 'Header X-Nomerin-Signature tidak valid atau kosong.' };
  }
  if (!/^[a-zA-Z0-9:._-]{6,40}$/.test(parsed.timestamp)) {
    return { valid: false, timestamp: parsed.timestamp, reason: 'Format timestamp X-Nomerin-Signature tidak valid.' };
  }
  if (!/^[a-fA-F0-9]{64}$/.test(parsed.v1)) {
    return { valid: false, timestamp: parsed.timestamp, reason: 'Format hex HMAC-SHA256 v1 tidak valid.' };
  }
  const expectedHex = computeNomerinHmacHex(parsed.timestamp, rawBody, secret);
  try {
    const a = Buffer.from(expectedHex, 'hex');
    const b = Buffer.from(parsed.v1, 'hex');
    if (a.length !== b.length) {
      return { valid: false, timestamp: parsed.timestamp, reason: 'Panjang tanda tangan tidak cocok.' };
    }
    const match = crypto.timingSafeEqual(a, b);
    return match
      ? { valid: true, timestamp: parsed.timestamp }
      : { valid: false, timestamp: parsed.timestamp, reason: 'Verifikasi HMAC-SHA256 tidak cocok.' };
  } catch {
    return { valid: false, timestamp: parsed.timestamp, reason: 'Gagal membandingkan tanda tangan HMAC.' };
  }
}

async function findMatchingConnectOrder(order: NomerinOrderPayload) {
  const nomerinId = order.id !== undefined && order.id !== null ? String(order.id).trim() : '';
  const externalId = order.external_id ? String(order.external_id).trim() : '';
  const phoneNumber = order.number ? String(order.number).trim() : '';

  if (nomerinId) {
    const byProvider = await db
      .select()
      .from(connectOrders)
      .where(eq(connectOrders.providerOrderId, nomerinId))
      .orderBy(desc(connectOrders.createdAt))
      .limit(1);
    if (byProvider.length) return byProvider[0];
  }

  if (externalId) {
    const byRef = await db
      .select()
      .from(connectOrders)
      .where(eq(connectOrders.referenceCode, externalId))
      .limit(1);
    if (byRef.length) return byRef[0];
  }

  if (phoneNumber) {
    const byNumber = await db
      .select()
      .from(connectOrders)
      .where(eq(connectOrders.fullNumber, phoneNumber))
      .orderBy(desc(connectOrders.createdAt))
      .limit(1);
    if (byNumber.length) return byNumber[0];
  }

  return null;
}

/**
 * Official Nomerin Webhook Handler — mounted at POST /webhook/nomerin
 */
export async function handleNomerinWebhook(req: RequestWithRawBody, res: Response) {
  try {
    const rawBody =
      typeof req.rawBody === 'string' ? req.rawBody : JSON.stringify(req.body || {});
    const signatureHeader = String(req.headers['x-nomerin-signature'] || '');
    const deliveryId = String(req.headers['x-nomerin-delivery'] || '').trim();
    const headerTimestamp = String(req.headers['x-nomerin-timestamp'] || '').trim();
    const headerEvent = String(req.headers['x-nomerin-event'] || '').trim();

    const body = (req.body || {}) as NomerinWebhookBody;
    const eventType = String(body.event || headerEvent || 'unknown').trim();
    const order = body.order ?? null;

    const secret = process.env.NOMERIN_WEBHOOK_SECRET || '';
    const sigCheck = verifyNomerinSignature(signatureHeader, rawBody, secret);

    if (!sigCheck.valid) {
      // Log rejected attempt safely (using unique rejection key so valid retries are never blocked)
      try {
        await db.insert(nomerinWebhookEvents).values({
          deliveryId,
          dedupKey: `rejected:${Date.now()}:${crypto.randomBytes(6).toString('hex')}`,
          eventType,
          nomerinOrderId: order?.id ? String(order.id) : '',
          externalId: order?.external_id ? String(order.external_id) : '',
          phoneNumber: order?.number ? String(order.number) : '',
          orderStatus: order?.status ? String(order.status) : '',
          otpCode: order?.otp_code ? String(order.otp_code) : '',
          otpCodesJson: Array.isArray(order?.otp_codes) ? order!.otp_codes!.map(String) : [],
          serviceCode: order?.service?.code ? String(order.service.code) : '',
          serviceName: order?.service?.name ? String(order.service.name) : '',
          countryCode: order?.country?.code ? String(order.country.code) : '',
          countryName: order?.country?.name ? String(order.country.name) : '',
          priceIdr: typeof order?.price === 'number' ? order.price : 0,
          failureReason: sigCheck.reason || 'Invalid X-Nomerin-Signature',
          signatureTimestamp: sigCheck.timestamp || headerTimestamp,
          signatureVerified: false,
          processingStatus: 'rejected_signature',
          payloadJson: (req.body || {}) as Record<string, unknown>,
        });
      } catch (logErr) {
        console.error('Failed logging rejected Nomerin signature:', logErr);
      }

      return res.status(401).json({
        error: sigCheck.reason || 'Invalid X-Nomerin-Signature',
      });
    }

    // Extract normalized fields from official Nomerin payload
    const nomerinOrderId = order?.id !== undefined && order?.id !== null ? String(order.id) : '';
    const externalId = order?.external_id ? String(order.external_id) : '';
    const phoneNumber = order?.number ? String(order.number) : '';
    const orderStatus = order?.status ? String(order.status) : '';
    const otpCodes = Array.isArray(order?.otp_codes) ? order!.otp_codes!.map(String) : [];
    const primaryOtp = String(
      order?.otp_code || (otpCodes.length > 0 ? otpCodes[otpCodes.length - 1] : '') || ''
    ).trim();
    const failureReason = order?.failure_reason ? String(order.failure_reason) : '';

    // Idempotency key combining delivery & Nomerin official deduplication fields (order.id + status + otp_code)
    if (deliveryId) {
      const seenByDelivery = await db
        .select({ id: nomerinWebhookEvents.id })
        .from(nomerinWebhookEvents)
        .where(eq(nomerinWebhookEvents.deliveryId, deliveryId))
        .limit(1);
      if (seenByDelivery.length > 0) {
        return res.status(200).json({
          ok: true,
          duplicate: true,
          reason: 'delivery_id_already_processed',
          event: eventType,
        });
      }
    }

    const dedupKey =
      eventType === 'webhook.test' || !nomerinOrderId
        ? deliveryId
          ? `nomerin:test:delivery:${deliveryId}`
          : `nomerin:test:${sigCheck.timestamp}:${crypto
              .createHash('sha256')
              .update(rawBody)
              .digest('hex')
              .slice(0, 16)}`
        : `nomerin:${eventType}:${nomerinOrderId}:${orderStatus}:${primaryOtp || otpCodes.join(',')}`;

    const outcome = await db.transaction(async (tx) => {
      // Attempt idempotent insert first using unique constraint on dedupKey
      const inserted = await tx
        .insert(nomerinWebhookEvents)
        .values({
          deliveryId,
          dedupKey,
          eventType,
          nomerinOrderId,
          externalId,
          phoneNumber,
          orderStatus,
          otpCode: primaryOtp,
          otpCodesJson: otpCodes,
          serviceCode: order?.service?.code ? String(order.service.code) : '',
          serviceName: order?.service?.name ? String(order.service.name) : '',
          countryCode: order?.country?.code ? String(order.country.code) : '',
          countryName: order?.country?.name ? String(order.country.name) : '',
          priceIdr: typeof order?.price === 'number' ? Math.round(order.price) : 0,
          failureReason,
          signatureTimestamp: sigCheck.timestamp || headerTimestamp,
          signatureVerified: true,
          processingStatus: 'processed',
          payloadJson: (req.body || {}) as Record<string, unknown>,
        })
        .onConflictDoNothing({ target: nomerinWebhookEvents.dedupKey })
        .returning();

      if (inserted.length === 0) {
        return { duplicate: true as const, eventId: null, matchedOrderId: null };
      }

      const eventRecord = inserted[0];
      let matchedOrderId: number | null = null;

      if (order && eventType !== 'webhook.test') {
        const matched = await findMatchingConnectOrder(order);
        if (matched) {
          matchedOrderId = matched.id;

          const rawOrderObj = (order as unknown as Record<string, unknown>) || {};
          const cancelAvailDate = order.cancel_available_at
            ? new Date(order.cancel_available_at)
            : matched.cancelAvailableAt;
          const expiresDate = order.expires_at ? new Date(order.expires_at) : matched.expiresAt;

          if (eventType === 'order.number' || orderStatus === 'waiting_otp') {
            await tx
              .update(connectOrders)
              .set({
                providerCode: 'nomerin',
                providerOrderId: nomerinOrderId || matched.providerOrderId,
                fullNumber: phoneNumber || matched.fullNumber,
                orderStatus: 'waiting_otp',
                activationCodeStatus: 'waiting_otp',
                cancelAvailableAt: cancelAvailDate,
                expiresAt: expiresDate,
                providerRawJson: rawOrderObj,
                updatedAt: new Date(),
              })
              .where(eq(connectOrders.id, matched.id));

            await tx
              .update(connectPayments)
              .set({
                paymentStatus: 'awaiting_confirmation',
                webhookVerified: true,
                webhookPayload: (req.body || {}) as Record<string, unknown>,
              })
              .where(eq(connectPayments.orderId, matched.id));

            await tx.insert(connectNotifications).values({
              userId: matched.userId,
              title: `Nomor Nomerin Keluar · ${phoneNumber || matched.fullNumber}`,
              message: `Nomor virtual ${phoneNumber || matched.fullNumber} (${
                order.service?.name || matched.serviceName
              }) aktif dan menunggu SMS OTP.`,
              type: 'info',
            });
          } else if (eventType === 'order.otp' || orderStatus === 'success') {
            const mergedOtpCodes =
              otpCodes.length > 0
                ? otpCodes
                : primaryOtp
                ? Array.from(new Set([...(matched.otpCodesJson || []), primaryOtp]))
                : matched.otpCodesJson || [];

            await tx
              .update(connectOrders)
              .set({
                providerCode: 'nomerin',
                providerOrderId: nomerinOrderId || matched.providerOrderId,
                fullNumber: phoneNumber || matched.fullNumber,
                orderStatus: 'success',
                lastActivationCode: primaryOtp || matched.lastActivationCode,
                otpCodesJson: mergedOtpCodes,
                activationCodeStatus: 'otp_received',
                cancelAvailableAt: cancelAvailDate,
                expiresAt: expiresDate,
                providerRawJson: rawOrderObj,
                updatedAt: new Date(),
              })
              .where(eq(connectOrders.id, matched.id));

            await tx
              .update(connectPayments)
              .set({
                paymentStatus: 'paid_verified',
                webhookVerified: true,
                webhookPayload: (req.body || {}) as Record<string, unknown>,
                paidAt: new Date(),
              })
              .where(eq(connectPayments.orderId, matched.id));

            await tx.insert(connectNotifications).values({
              userId: matched.userId,
              title: `SMS OTP Nomerin Masuk · ${primaryOtp}`,
              message: `Kode OTP ${primaryOtp} diterima untuk nomor ${
                phoneNumber || matched.fullNumber
              } (${order.service?.name || matched.serviceName}).`,
              type: 'success',
            });

            if (primaryOtp) {
              await tx.insert(connectOtpRecords).values({
                orderId: matched.id,
                userId: matched.userId,
                source: 'nomerin_webhook',
                sender: order.service?.name || matched.serviceName || 'Nomerin',
                phoneNumber: phoneNumber || matched.fullNumber,
                otpCode: primaryOtp,
                messageSnippet: `Nomerin webhook event ${eventType} (${order.service?.name || matched.serviceName})`,
                verified: true,
              });
            }
          } else if (eventType === 'order.refunded' || orderStatus === 'refunded') {
            await tx
              .update(connectOrders)
              .set({
                providerCode: 'nomerin',
                providerOrderId: nomerinOrderId || matched.providerOrderId,
                orderStatus: 'refunded',
                activationCodeStatus: 'refunded',
                failureReason: failureReason || matched.failureReason,
                providerRawJson: rawOrderObj,
                updatedAt: new Date(),
              })
              .where(eq(connectOrders.id, matched.id));

            if (matched.inventoryId) {
              await tx
                .update(connectInventory)
                .set({
                  stockStatus: 'expired',
                  lockedByUserId: null,
                  lockedUntil: null,
                  updatedAt: new Date(),
                })
                .where(eq(connectInventory.id, matched.inventoryId));
            }

            await tx
              .update(connectPayments)
              .set({
                paymentStatus: 'refunded',
                webhookVerified: true,
                webhookPayload: (req.body || {}) as Record<string, unknown>,
              })
              .where(eq(connectPayments.orderId, matched.id));

            await tx.insert(connectNotifications).values({
              userId: matched.userId,
              title: `Refund Nomerin · ${matched.referenceCode}`,
              message: `Order Nomerin #${nomerinOrderId} (${
                phoneNumber || matched.fullNumber
              }) berstatus refunded.`,
              type: 'warning',
            });
          } else if (eventType === 'order.failed' || orderStatus === 'failed') {
            await tx
              .update(connectOrders)
              .set({
                providerCode: 'nomerin',
                providerOrderId: nomerinOrderId || matched.providerOrderId,
                orderStatus: 'failed',
                activationCodeStatus: 'failed',
                failureReason: failureReason || 'Order gagal diproses oleh provider.',
                providerRawJson: rawOrderObj,
                updatedAt: new Date(),
              })
              .where(eq(connectOrders.id, matched.id));

            if (matched.inventoryId) {
              await tx
                .update(connectInventory)
                .set({
                  stockStatus: 'expired',
                  lockedByUserId: null,
                  lockedUntil: null,
                  updatedAt: new Date(),
                })
                .where(eq(connectInventory.id, matched.inventoryId));
            }

            await tx
              .update(connectPayments)
              .set({
                paymentStatus: 'failed',
                webhookVerified: true,
                webhookPayload: (req.body || {}) as Record<string, unknown>,
              })
              .where(eq(connectPayments.orderId, matched.id));

            await tx.insert(connectNotifications).values({
              userId: matched.userId,
              title: `Transaksi Nomerin Gagal · ${matched.referenceCode}`,
              message: `Order Nomerin #${nomerinOrderId} gagal${
                failureReason ? `: ${failureReason}` : '.'
              }`,
              type: 'error',
            });
          } else if (orderStatus === 'expired') {
            await tx
              .update(connectOrders)
              .set({
                providerCode: 'nomerin',
                providerOrderId: nomerinOrderId || matched.providerOrderId,
                orderStatus: 'expired',
                activationCodeStatus: 'expired',
                failureReason: failureReason || 'Masa tunggu OTP berakhir.',
                providerRawJson: rawOrderObj,
                updatedAt: new Date(),
              })
              .where(eq(connectOrders.id, matched.id));

            await tx
              .update(connectPayments)
              .set({
                paymentStatus: 'expired',
                webhookVerified: true,
                webhookPayload: (req.body || {}) as Record<string, unknown>,
              })
              .where(eq(connectPayments.orderId, matched.id));
          }

          await tx
            .update(nomerinWebhookEvents)
            .set({ matchedConnectOrderId: matched.id })
            .where(eq(nomerinWebhookEvents.id, eventRecord.id));
        }
      }

      return { duplicate: false as const, eventId: eventRecord.id, matchedOrderId };
    });

    if (outcome.duplicate) {
      return res.status(200).json({
        ok: true,
        duplicate: true,
        event: eventType,
        dedupKey,
      });
    }

    await logActivity(
      'nomerin_webhook',
      'webhook@nomerin.id',
      `NOMERIN_${eventType.toUpperCase()}`,
      'GENVAR CONNECT',
      `Event #${outcome.eventId} order=${nomerinOrderId || 'test'} number=${phoneNumber || '-'}`
    );

    return res.status(200).json({
      ok: true,
      verified: true,
      event: eventType,
      eventId: outcome.eventId,
      matchedOrderId: outcome.matchedOrderId,
    });
  } catch (error) {
    console.error('Nomerin webhook handler error:', error);
    return res.status(500).json({ error: 'Gagal memproses webhook Nomerin.' });
  }
}
