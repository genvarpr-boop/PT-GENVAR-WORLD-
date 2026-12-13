import { Router } from 'express';
import { GoogleGenAI } from '@google/genai';
import { and, asc, desc, eq, ilike, or } from 'drizzle-orm';
import { db } from '../db/index.ts';
import {
  healthAdminSettings,
  healthAiSessions,
  healthAppointments,
  healthAuditLogs,
  healthBodyMeasurements,
  healthCenters,
  healthDigitalHospitalRecords,
  healthHospitals,
  healthMedicalRecords,
  healthMedicines,
  healthProfessionals,
  healthUserConsents,
} from '../db/schema.ts';
import {
  type AuthRequest,
  hasMegaRole,
  isMegaAdminRole,
  optionalAuth,
  requireAuth,
  requireOwnerOrAdmin,
} from '../middleware/auth.ts';
import {
  HEALTH_API_INTEGRATIONS,
  HEALTH_COUNTRY_REGULATIONS,
  HEALTH_SUPPORTED_LANGUAGES,
  computeBmiAndCategory,
  decryptMedicalPayload,
  encryptMedicalPayload,
  ensureHealthWorldBootstrap,
  logHealthAudit,
  sanitizeExternalUrl,
  sanitizeSafeMediaOrUrl,
} from '../lib/health-world-engine.ts';

export const healthWorldRouter = Router();

const AI_MODEL = 'gemini-4-hydrogen';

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

const aiRateBuckets = new Map<string, { count: number; resetAt: number }>();
function checkHealthAiRate(key: string): boolean {
  const now = Date.now();
  const bucket = aiRateBuckets.get(key);
  if (!bucket || now > bucket.resetAt) {
    aiRateBuckets.set(key, { count: 1, resetAt: now + 60_000 });
    return true;
  }
  if (bucket.count >= 25) return false;
  bucket.count += 1;
  return true;
}

const HEALTH_AI_MODE_PROMPTS: Record<string, string> = {
  disease_education: 'Educate clearly on disease mechanisms, common symptoms, prevention, and red-flag warning signs that require urgent ER care.',
  medicine_explanation: 'Explain general pharmacological mechanism, common side effects, and general safety warnings of the medicine mentioned. NEVER prescribe or calculate personalized medication dosages.',
  medical_terms: 'Translate complex medical, radiology, and laboratory terminology into plain, patient-friendly language.',
  nutrition_education: 'Provide evidence-based balanced nutrition and hydration education.',
  consultation_prep: 'Help the user organize a clear list of symptoms, timeline, medication history, and smart questions to ask their doctor at an appointment.',
  first_aid: 'Provide clear, structured initial first-aid (P3K) steps while immediately highlighting emergency signs when to call 112/119/911.',
  facility_search: 'Explain how to choose the appropriate healthcare facility level (clinic, specialist, ER/IGD, blood bank, laboratory) and advise using the Global Health Map tab.',
  checkup_understanding: 'Help the user understand what standard medical checkup markers generally measure, without declaring a medical diagnosis.',
};

function buildHealthAiSystemInstruction(mode: string, langCode: string): string {
  const langMeta = HEALTH_SUPPORTED_LANGUAGES.find((l) => l.code === langCode) || HEALTH_SUPPORTED_LANGUAGES[0];
  const modePrompt = HEALTH_AI_MODE_PROMPTS[mode] || HEALTH_AI_MODE_PROMPTS.disease_education;
  return [
    'You are GENVAR HEALTH AI, the multilingual healthcare literacy assistant powered by PT GENVAR WORLD.',
    `Respond strictly in ${langMeta.nativeName} (${langMeta.englishName}).`,
    `Focus: ${modePrompt}`,
    'CRITICAL MEDICAL SAFETY & HONESTY GUARDRAILS:',
    '1. You are NOT a doctor and CANNOT establish a definitive medical diagnosis.',
    '2. NEVER generate personalized medical prescriptions, antibiotic orders, or specific individual mg/kg dosages.',
    '3. NEVER fabricate hospital addresses, phone numbers, doctor names, or STR registration numbers.',
    '4. Always advise confirming medical decisions with a licensed physician, midwife, pharmacist, or emergency department (112/119 in Indonesia, 911 US, 112 EU).',
    '5. End with a short, clear non-diagnostic medical disclaimer in the response language.',
  ].join('\n');
}

// ==========================================
// 1. PUBLIC BOOTSTRAP & CATALOG ENDPOINTS
// ==========================================

healthWorldRouter.get('/bootstrap', async (_req, res) => {
  try {
    await ensureHealthWorldBootstrap();
    const [centers, hospitals, professionals, medicines, settingsRows] = await Promise.all([
      db.select().from(healthCenters).orderBy(asc(healthCenters.sortOrder)),
      db.select().from(healthHospitals).orderBy(asc(healthHospitals.id)),
      db.select().from(healthProfessionals).orderBy(asc(healthProfessionals.id)),
      db.select().from(healthMedicines).orderBy(asc(healthMedicines.genericName)),
      db.select().from(healthAdminSettings).limit(1),
    ]);

    const settings = settingsRows[0];
    res.json({
      centers,
      hospitals,
      professionals,
      medicines,
      countryRegulations: HEALTH_COUNTRY_REGULATIONS,
      apiIntegrations: HEALTH_API_INTEGRATIONS,
      mapsConfigured: Boolean(
        (process.env.VITE_GOOGLE_MAPS_API_KEY || process.env.GOOGLE_MAPS_API_KEY || '').trim()
      ),
      geminiConfigured: Boolean((process.env.GEMINI_API_KEY || '').trim()),
      supportedLanguages: HEALTH_SUPPORTED_LANGUAGES,
      settings: {
        defaultLanguage: settings?.defaultLanguage || 'id',
        strictMedicalDisclaimer: settings?.strictMedicalDisclaimer ?? true,
        enforceCountryCompliance: settings?.enforceCountryCompliance ?? true,
      },
    });
  } catch (error) {
    console.error('Health World bootstrap error:', error);
    res.status(500).json({ error: 'Gagal memuat GENVAR HEALTH WORLD.' });
  }
});

// Update per-center configuration (Admin / Partner / Authenticated configuration)
healthWorldRouter.put('/centers/:slug/config', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    if (!isMegaAdminRole(req)) {
      return res.status(403).json({ error: 'Hanya Admin/Owner ekosistem yang dapat mengubah konfigurasi pusat layanan global.' });
    }
    const slug = String(req.params.slug || '').trim();
    const existing = await db.select().from(healthCenters).where(eq(healthCenters.slug, slug)).limit(1);
    if (!existing.length) return res.status(404).json({ error: 'Pusat layanan tidak ditemukan.' });

    const { defaultLanguage, isEnabled, settingsJson } = req.body || {};
    const nextSettings =
      settingsJson && typeof settingsJson === 'object' && !Array.isArray(settingsJson)
        ? { ...existing[0].settingsJson, ...settingsJson }
        : existing[0].settingsJson;

    const updated = await db
      .update(healthCenters)
      .set({
        defaultLanguage:
          typeof defaultLanguage === 'string' && defaultLanguage.trim()
            ? defaultLanguage.trim().slice(0, 8)
            : existing[0].defaultLanguage,
        isEnabled: typeof isEnabled === 'boolean' ? isEnabled : existing[0].isEnabled,
        settingsJson: nextSettings,
        updatedDate: new Date().toISOString().slice(0, 10),
        updatedAt: new Date(),
      })
      .where(eq(healthCenters.slug, slug))
      .returning();

    await logHealthAudit({
      actorUserId: req.dbUser.id,
      actorEmail: req.dbUser.email,
      action: 'UPDATE_CENTER_CONFIG',
      resourceType: 'health_center',
      resourceId: slug,
      details: `Updated config for ${slug}`,
    });

    res.json({ center: updated[0] });
  } catch (error) {
    console.error('Update center config error:', error);
    res.status(500).json({ error: 'Gagal menyimpan pengaturan pusat kesehatan.' });
  }
});

// ==========================================
// 2. GLOBAL HOSPITAL NETWORK
// ==========================================

healthWorldRouter.get('/hospitals', async (req, res) => {
  try {
    await ensureHealthWorldBootstrap();
    const q = String(req.query.q || '').trim();
    const country = String(req.query.country || '').trim();
    const facilityType = String(req.query.facilityType || '').trim();

    const rows = await db
      .select()
      .from(healthHospitals)
      .orderBy(desc(healthHospitals.id));

    const filtered = rows.filter((r) => {
      if (country && country !== 'all' && !r.country.toLowerCase().includes(country.toLowerCase())) {
        return false;
      }
      if (facilityType && facilityType !== 'all' && r.facilityType.toLowerCase() !== facilityType.toLowerCase()) {
        return false;
      }
      if (q) {
        const hay = `${r.name} ${r.country} ${r.province} ${r.city} ${r.address} ${(r.specialtiesJson || []).join(' ')}`.toLowerCase();
        if (!hay.includes(q.toLowerCase())) return false;
      }
      return true;
    });

    res.json({ hospitals: filtered });
  } catch (error) {
    console.error('List hospitals error:', error);
    res.status(500).json({ error: 'Gagal memuat direktori rumah sakit.' });
  }
});

healthWorldRouter.post('/hospitals', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const body = req.body || {};
    const name = typeof body.name === 'string' ? body.name.trim() : '';
    const country = typeof body.country === 'string' ? body.country.trim() : '';
    const city = typeof body.city === 'string' ? body.city.trim() : '';
    const address = typeof body.address === 'string' ? body.address.trim() : '';
    if (!name || !country || !address) {
      return res.status(400).json({ error: 'Nama fasilitas, negara, dan alamat resmi wajib diisi.' });
    }

    const isAdmin = isMegaAdminRole(req);
    const slug = `${name.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 42)}-${Date.now().toString(36)}`;
    const lat = Number.isFinite(Number(body.latitude)) ? Number(body.latitude) : null;
    const lng = Number.isFinite(Number(body.longitude)) ? Number(body.longitude) : null;
    const specialties = Array.isArray(body.specialties)
      ? body.specialties.map((s: unknown) => String(s).trim()).filter(Boolean).slice(0, 20)
      : typeof body.specialtiesText === 'string'
      ? body.specialtiesText.split(',').map((s: string) => s.trim()).filter(Boolean)
      : [];

    const created = await db
      .insert(healthHospitals)
      .values({
        slug,
        name: name.slice(0, 180),
        facilityType: typeof body.facilityType === 'string' ? body.facilityType.trim().slice(0, 60) : 'Hospital',
        country: country.slice(0, 80),
        province: typeof body.province === 'string' ? body.province.trim().slice(0, 80) : '',
        city: city.slice(0, 80),
        address: address.slice(0, 320),
        phone: typeof body.phone === 'string' ? body.phone.trim().slice(0, 60) : '',
        website: sanitizeExternalUrl(body.website),
        email: typeof body.email === 'string' ? body.email.trim().slice(0, 120) : '',
        latitude: lat,
        longitude: lng,
        photoUrl: sanitizeSafeMediaOrUrl(body.photoUrl),
        specialtiesJson: specialties,
        serviceSchedule: typeof body.serviceSchedule === 'string' ? body.serviceSchedule.trim().slice(0, 200) : '',
        hasEmergencyIgd: Boolean(body.hasEmergencyIgd),
        igdInfo: typeof body.igdInfo === 'string' ? body.igdInfo.trim().slice(0, 220) : '',
        inpatientInfo: typeof body.inpatientInfo === 'string' ? body.inpatientInfo.trim().slice(0, 220) : '',
        outpatientInfo: typeof body.outpatientInfo === 'string' ? body.outpatientInfo.trim().slice(0, 220) : '',
        hasAmbulance: Boolean(body.hasAmbulance),
        ambulanceInfo: typeof body.ambulanceInfo === 'string' ? body.ambulanceInfo.trim().slice(0, 220) : '',
        sourceName:
          typeof body.sourceName === 'string' && body.sourceName.trim()
            ? body.sourceName.trim().slice(0, 140)
            : `Pengajuan Mitra (${req.dbUser.displayName})`,
        verificationStatus: isAdmin ? 'verified_partner' : 'pending',
        updatedDate: new Date().toISOString().slice(0, 10),
        countryOrigin: country.slice(0, 80),
        accuracyNote: isAdmin
          ? 'Terverifikasi Admin PT GENVAR WORLD.'
          : 'Menunggu verifikasi Admin sebelum berstatus Terverifikasi.',
        apiIntegrationStatus: 'BELUM TERINTEGRASI',
        submittedByUserId: req.dbUser.id,
        approvedByAdminEmail: isAdmin ? req.dbUser.email : '',
      })
      .returning();

    await logHealthAudit({
      actorUserId: req.dbUser.id,
      actorEmail: req.dbUser.email,
      action: 'SUBMIT_HOSPITAL',
      resourceType: 'health_hospital',
      resourceId: String(created[0].id),
      countryCompliance: country,
      details: `Submitted hospital: ${name} (${created[0].verificationStatus})`,
    });

    res.status(201).json({ hospital: created[0] });
  } catch (error) {
    console.error('Create hospital error:', error);
    res.status(500).json({ error: 'Gagal mengajukan data rumah sakit.' });
  }
});

// ==========================================
// 3. GLOBAL MEDICAL PROFESSIONAL NETWORK
// ==========================================

healthWorldRouter.get('/professionals', async (req, res) => {
  try {
    await ensureHealthWorldBootstrap();
    const q = String(req.query.q || '').trim().toLowerCase();
    const country = String(req.query.country || '').trim().toLowerCase();
    const professionType = String(req.query.professionType || '').trim().toLowerCase();

    const rows = await db
      .select()
      .from(healthProfessionals)
      .orderBy(desc(healthProfessionals.id));

    const filtered = rows.filter((p) => {
      if (country && country !== 'all' && !p.country.toLowerCase().includes(country)) return false;
      if (professionType && professionType !== 'all' && p.professionType.toLowerCase() !== professionType) return false;
      if (q) {
        const hay = `${p.fullName} ${p.title} ${p.specialty} ${p.facilityName} ${p.country} ${p.licenseAuthority}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    res.json({ professionals: filtered });
  } catch (error) {
    console.error('List professionals error:', error);
    res.status(500).json({ error: 'Gagal memuat direktori tenaga medis.' });
  }
});

healthWorldRouter.post('/professionals', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const body = req.body || {};
    const fullName = typeof body.fullName === 'string' ? body.fullName.trim() : '';
    const country = typeof body.country === 'string' ? body.country.trim() : '';
    const registrationNumber = typeof body.registrationNumber === 'string' ? body.registrationNumber.trim() : '';
    const licenseAuthority = typeof body.licenseAuthority === 'string' ? body.licenseAuthority.trim() : '';
    if (!fullName || !country || !registrationNumber || !licenseAuthority) {
      return res.status(400).json({
        error: 'Nama lengkap, negara, nomor registrasi/STR, dan otoritas penerbit lisensi wajib diisi.',
      });
    }

    const slug = `prof-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
    const created = await db
      .insert(healthProfessionals)
      .values({
        slug,
        fullName: fullName.slice(0, 160),
        photoUrl: sanitizeSafeMediaOrUrl(body.photoUrl),
        title: typeof body.title === 'string' ? body.title.trim().slice(0, 80) : '',
        specialty: typeof body.specialty === 'string' ? body.specialty.trim().slice(0, 120) : '',
        professionType: typeof body.professionType === 'string' ? body.professionType.trim().slice(0, 40) : 'doctor',
        country: country.slice(0, 80),
        facilityName: typeof body.facilityName === 'string' ? body.facilityName.trim().slice(0, 160) : '',
        practiceAddress: typeof body.practiceAddress === 'string' ? body.practiceAddress.trim().slice(0, 260) : '',
        scheduleText: typeof body.scheduleText === 'string' ? body.scheduleText.trim().slice(0, 180) : '',
        registrationNumber: registrationNumber.slice(0, 80),
        licenseAuthority: licenseAuthority.slice(0, 120),
        verificationStatus: 'pending',
        sourceName: `Pengajuan Tenaga Medis (${req.dbUser.email})`,
        updatedDate: new Date().toISOString().slice(0, 10),
        countryOrigin: country.slice(0, 80),
        accuracyNote: 'Menunggu verifikasi Admin & pencocokan nomor registrasi pada otoritas lisensi terkait.',
        apiIntegrationStatus: 'BELUM TERINTEGRASI',
        userId: req.dbUser.id,
      })
      .returning();

    await logHealthAudit({
      actorUserId: req.dbUser.id,
      actorEmail: req.dbUser.email,
      action: 'SUBMIT_PROFESSIONAL',
      resourceType: 'health_professional',
      resourceId: String(created[0].id),
      countryCompliance: country,
      details: `Submitted license ${licenseAuthority} for review`,
    });

    res.status(201).json({ professional: created[0] });
  } catch (error) {
    console.error('Submit professional error:', error);
    res.status(500).json({ error: 'Gagal mendaftarkan profil tenaga medis.' });
  }
});

// ==========================================
// 4. GLOBAL MEDICINE DATABASE
// ==========================================

healthWorldRouter.get('/medicines', async (req, res) => {
  try {
    await ensureHealthWorldBootstrap();
    const q = String(req.query.q || '').trim().toLowerCase();
    const rows = await db.select().from(healthMedicines).orderBy(asc(healthMedicines.genericName));
    const filtered = q
      ? rows.filter((m) =>
          `${m.genericName} ${m.brandNames} ${m.activeIngredient} ${m.usesSummary} ${m.regulatorRef}`
            .toLowerCase()
            .includes(q)
        )
      : rows;
    res.json({ medicines: filtered });
  } catch (error) {
    console.error('List medicines error:', error);
    res.status(500).json({ error: 'Gagal memuat basis data obat.' });
  }
});

healthWorldRouter.post('/medicines', requireAuth, requireOwnerOrAdmin, async (req: AuthRequest, res) => {
  try {
    const body = req.body || {};
    const genericName = typeof body.genericName === 'string' ? body.genericName.trim() : '';
    if (!genericName) return res.status(400).json({ error: 'Nama generik obat wajib diisi.' });
    const slug = `${genericName.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 42)}-${Date.now().toString(36)}`;
    const created = await db
      .insert(healthMedicines)
      .values({
        slug,
        genericName: genericName.slice(0, 160),
        brandNames: typeof body.brandNames === 'string' ? body.brandNames.trim().slice(0, 200) : '',
        activeIngredient: typeof body.activeIngredient === 'string' ? body.activeIngredient.trim().slice(0, 200) : '',
        usesSummary: typeof body.usesSummary === 'string' ? body.usesSummary.trim().slice(0, 400) : '',
        dosageForm: typeof body.dosageForm === 'string' ? body.dosageForm.trim().slice(0, 200) : '',
        sideEffects: typeof body.sideEffects === 'string' ? body.sideEffects.trim().slice(0, 400) : '',
        drugInteractions: typeof body.drugInteractions === 'string' ? body.drugInteractions.trim().slice(0, 400) : '',
        warnings: typeof body.warnings === 'string' ? body.warnings.trim().slice(0, 400) : '',
        contraindications: typeof body.contraindications === 'string' ? body.contraindications.trim().slice(0, 400) : '',
        storageInfo: typeof body.storageInfo === 'string' ? body.storageInfo.trim().slice(0, 240) : '',
        prescriptionStatus: typeof body.prescriptionStatus === 'string' ? body.prescriptionStatus.trim().slice(0, 160) : '',
        manufacturer: typeof body.manufacturer === 'string' ? body.manufacturer.trim().slice(0, 160) : '',
        regulatorRef: typeof body.regulatorRef === 'string' ? body.regulatorRef.trim().slice(0, 160) : 'BPOM / WHO / FDA',
        countryOrigin: typeof body.countryOrigin === 'string' ? body.countryOrigin.trim().slice(0, 80) : 'Global',
        sourceName: `Entri Admin (${req.dbUser?.email || 'Admin'})`,
        verificationStatus: 'verified_reference',
        updatedDate: new Date().toISOString().slice(0, 10),
        accuracyNote: 'Informasi edukatif obat; bukan resep individual.',
        apiIntegrationStatus: 'BELUM TERINTEGRASI',
      })
      .returning();

    await logHealthAudit({
      actorUserId: req.dbUser?.id,
      actorEmail: req.dbUser?.email,
      action: 'CREATE_MEDICINE_MONOGRAPH',
      resourceType: 'health_medicine',
      resourceId: String(created[0].id),
      details: `Created medicine monograph ${genericName}`,
    });

    res.status(201).json({ medicine: created[0] });
  } catch (error) {
    console.error('Create medicine error:', error);
    res.status(500).json({ error: 'Gagal menambahkan monografi obat.' });
  }
});

// ==========================================
// 5. GENVAR DIGITAL HOSPITAL (20 OPERATIONAL MODULES, STRICT AUTH)
// ==========================================

healthWorldRouter.get('/digital-hospital', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const isAdminOrStaff = hasMegaRole(req, ['partner', 'mitra', 'staff', 'manager']);
    const kind = String(req.query.kind || '').trim();

    const rows = isAdminOrStaff
      ? await db.select().from(healthDigitalHospitalRecords).orderBy(desc(healthDigitalHospitalRecords.id)).limit(200)
      : await db
          .select()
          .from(healthDigitalHospitalRecords)
          .where(eq(healthDigitalHospitalRecords.ownerUserId, req.dbUser.id))
          .orderBy(desc(healthDigitalHospitalRecords.id))
          .limit(200);

    const filtered = kind && kind !== 'all' ? rows.filter((r) => r.recordKind === kind) : rows;
    res.json({ records: filtered });
  } catch (error) {
    console.error('Digital hospital list error:', error);
    res.status(500).json({ error: 'Gagal memuat data GENVAR Digital Hospital.' });
  }
});

healthWorldRouter.post('/digital-hospital', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const body = req.body || {};
    const recordKind = typeof body.recordKind === 'string' ? body.recordKind.trim() : '';
    const title = typeof body.title === 'string' ? body.title.trim() : '';
    if (!recordKind || !title) {
      return res.status(400).json({ error: 'Jenis modul rumah sakit dan judul catatan wajib diisi.' });
    }

    const created = await db
      .insert(healthDigitalHospitalRecords)
      .values({
        hospitalId: Number.isFinite(Number(body.hospitalId)) ? Number(body.hospitalId) : null,
        hospitalName:
          typeof body.hospitalName === 'string' && body.hospitalName.trim()
            ? body.hospitalName.trim().slice(0, 140)
            : 'GENVAR Partner Digital Hospital',
        countryRegulationCode:
          typeof body.countryRegulationCode === 'string' && body.countryRegulationCode.trim()
            ? body.countryRegulationCode.trim().slice(0, 32)
            : 'ID-UU-PDP',
        recordKind: recordKind.slice(0, 60),
        title: title.slice(0, 180),
        department: typeof body.department === 'string' ? body.department.trim().slice(0, 100) : '',
        status: typeof body.status === 'string' ? body.status.trim().slice(0, 40) : 'active',
        detailsJson:
          body.detailsJson && typeof body.detailsJson === 'object' && !Array.isArray(body.detailsJson)
            ? body.detailsJson
            : { note: typeof body.note === 'string' ? body.note.trim().slice(0, 500) : '' },
        assignedStaff: typeof body.assignedStaff === 'string' ? body.assignedStaff.trim().slice(0, 140) : '',
        ownerUserId: req.dbUser.id,
      })
      .returning();

    await logHealthAudit({
      actorUserId: req.dbUser.id,
      actorEmail: req.dbUser.email,
      action: 'CREATE_DIGITAL_HOSPITAL_RECORD',
      resourceType: 'health_digital_hospital',
      resourceId: String(created[0].id),
      countryCompliance: created[0].countryRegulationCode,
      details: `${recordKind}: ${title}`,
    });

    res.status(201).json({ record: created[0] });
  } catch (error) {
    console.error('Create digital hospital record error:', error);
    res.status(500).json({ error: 'Gagal menyimpan entri Digital Hospital.' });
  }
});

healthWorldRouter.patch('/digital-hospital/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const id = Number(req.params.id);
    if (!Number.isFinite(id)) return res.status(400).json({ error: 'ID tidak valid.' });

    const existing = await db
      .select()
      .from(healthDigitalHospitalRecords)
      .where(eq(healthDigitalHospitalRecords.id, id))
      .limit(1);
    if (!existing.length) return res.status(404).json({ error: 'Data tidak ditemukan.' });

    if (existing[0].ownerUserId !== req.dbUser.id && !isMegaAdminRole(req)) {
      return res.status(403).json({ error: 'Tidak memiliki akses ke catatan RS ini.' });
    }

    const { status, assignedStaff, department } = req.body || {};
    const updated = await db
      .update(healthDigitalHospitalRecords)
      .set({
        status: typeof status === 'string' && status.trim() ? status.trim().slice(0, 40) : existing[0].status,
        assignedStaff:
          typeof assignedStaff === 'string' ? assignedStaff.trim().slice(0, 140) : existing[0].assignedStaff,
        department: typeof department === 'string' ? department.trim().slice(0, 100) : existing[0].department,
        updatedAt: new Date(),
      })
      .where(eq(healthDigitalHospitalRecords.id, id))
      .returning();

    res.json({ record: updated[0] });
  } catch (error) {
    console.error('Update digital hospital error:', error);
    res.status(500).json({ error: 'Gagal memperbarui status Digital Hospital.' });
  }
});

// ==========================================
// 6. APPOINTMENTS & PRIVATE MEDICAL RECORDS & CONSENT (STRICT OWNER-ONLY + AES-256-GCM)
// ==========================================

healthWorldRouter.get('/consent', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const existing = await db
      .select()
      .from(healthUserConsents)
      .where(eq(healthUserConsents.userId, req.dbUser.id))
      .limit(1);

    if (!existing.length) {
      const inserted = await db
        .insert(healthUserConsents)
        .values({
          userId: req.dbUser.id,
          consentMedicalRecords: false,
          consentLocationMap: false,
          consentAiEducation: false,
          preferredLanguage: 'id',
          countryCode: 'ID',
        })
        .returning();
      return res.json({ consent: inserted[0] });
    }
    res.json({ consent: existing[0] });
  } catch (error) {
    console.error('Get consent error:', error);
    res.status(500).json({ error: 'Gagal memuat preferensi persetujuan.' });
  }
});

healthWorldRouter.put('/consent', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const body = req.body || {};
    const existing = await db
      .select()
      .from(healthUserConsents)
      .where(eq(healthUserConsents.userId, req.dbUser.id))
      .limit(1);

    const payload = {
      consentMedicalRecords:
        typeof body.consentMedicalRecords === 'boolean'
          ? body.consentMedicalRecords
          : existing[0]?.consentMedicalRecords ?? false,
      consentLocationMap:
        typeof body.consentLocationMap === 'boolean'
          ? body.consentLocationMap
          : existing[0]?.consentLocationMap ?? false,
      consentAiEducation:
        typeof body.consentAiEducation === 'boolean'
          ? body.consentAiEducation
          : existing[0]?.consentAiEducation ?? false,
      preferredLanguage:
        typeof body.preferredLanguage === 'string' && body.preferredLanguage.trim()
          ? body.preferredLanguage.trim().slice(0, 8)
          : existing[0]?.preferredLanguage ?? 'id',
      countryCode:
        typeof body.countryCode === 'string' && body.countryCode.trim()
          ? body.countryCode.trim().slice(0, 8)
          : existing[0]?.countryCode ?? 'ID',
      consentUpdatedAt: new Date(),
    };

    const updated = existing.length
      ? await db
          .update(healthUserConsents)
          .set(payload)
          .where(eq(healthUserConsents.userId, req.dbUser.id))
          .returning()
      : await db
          .insert(healthUserConsents)
          .values({ userId: req.dbUser.id, ...payload })
          .returning();

    await logHealthAudit({
      actorUserId: req.dbUser.id,
      actorEmail: req.dbUser.email,
      action: 'UPDATE_USER_CONSENT',
      resourceType: 'health_consent',
      resourceId: String(req.dbUser.id),
      countryCompliance: payload.countryCode,
      details: `Medical=${payload.consentMedicalRecords}, Map=${payload.consentLocationMap}, AI=${payload.consentAiEducation}`,
    });

    res.json({ consent: updated[0] });
  } catch (error) {
    console.error('Update consent error:', error);
    res.status(500).json({ error: 'Gagal menyimpan persetujuan privasi.' });
  }
});

healthWorldRouter.get('/medical-records', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    // Strict owner-only: NEVER return medical records of any other user, even to Admins.
    const rows = await db
      .select()
      .from(healthMedicalRecords)
      .where(eq(healthMedicalRecords.userId, req.dbUser.id))
      .orderBy(desc(healthMedicalRecords.createdAt))
      .limit(100);

    const records = rows.map((r) => ({
      id: r.id,
      userId: r.userId,
      recordType: r.recordType,
      title: r.title,
      facilityOrDoctor: r.facilityOrDoctor,
      recordDate: r.recordDate,
      decryptedNotes: decryptMedicalPayload(r.encryptedPayload),
      countryComplianceCode: r.countryComplianceCode,
      consentGranted: r.consentGranted,
      createdAt: r.createdAt,
    }));
    res.json({ records });
  } catch (error) {
    console.error('Get medical records error:', error);
    res.status(500).json({ error: 'Gagal memuat brankas rekam medis pribadi.' });
  }
});

healthWorldRouter.post('/medical-records', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const consentRow = await db
      .select()
      .from(healthUserConsents)
      .where(eq(healthUserConsents.userId, req.dbUser.id))
      .limit(1);
    if (!consentRow.length || !consentRow[0].consentMedicalRecords) {
      return res.status(403).json({
        error: 'Aktifkan persetujuan (consent) Rekam Medis Pribadi terlebih dahulu sebelum menyimpan catatan medis.',
      });
    }

    const body = req.body || {};
    const title = typeof body.title === 'string' ? body.title.trim() : '';
    const notes = typeof body.notes === 'string' ? body.notes.trim() : '';
    if (!title || !notes) {
      return res.status(400).json({ error: 'Judul dan isi catatan rekam medis wajib diisi.' });
    }

    const countryCode =
      typeof body.countryComplianceCode === 'string' && body.countryComplianceCode.trim()
        ? body.countryComplianceCode.trim().slice(0, 24)
        : 'ID-UU-PDP';

    const inserted = await db
      .insert(healthMedicalRecords)
      .values({
        userId: req.dbUser.id,
        recordType: typeof body.recordType === 'string' ? body.recordType.trim().slice(0, 40) : 'checkup',
        title: title.slice(0, 180),
        facilityOrDoctor: typeof body.facilityOrDoctor === 'string' ? body.facilityOrDoctor.trim().slice(0, 160) : '',
        recordDate:
          typeof body.recordDate === 'string' && body.recordDate.trim()
            ? body.recordDate.trim().slice(0, 24)
            : new Date().toISOString().slice(0, 10),
        encryptedPayload: encryptMedicalPayload(notes),
        countryComplianceCode: countryCode,
        consentGranted: true,
      })
      .returning();

    await logHealthAudit({
      actorUserId: req.dbUser.id,
      actorEmail: req.dbUser.email,
      action: 'CREATE_ENCRYPTED_MEDICAL_RECORD',
      resourceType: 'health_medical_record',
      resourceId: String(inserted[0].id),
      countryCompliance: countryCode,
      details: 'AES-256-GCM encrypted medical record stored by owner',
    });

    res.status(201).json({
      record: {
        id: inserted[0].id,
        userId: inserted[0].userId,
        recordType: inserted[0].recordType,
        title: inserted[0].title,
        facilityOrDoctor: inserted[0].facilityOrDoctor,
        recordDate: inserted[0].recordDate,
        decryptedNotes: notes,
        countryComplianceCode: inserted[0].countryComplianceCode,
        consentGranted: inserted[0].consentGranted,
        createdAt: inserted[0].createdAt,
      },
    });
  } catch (error) {
    console.error('Create medical record error:', error);
    res.status(500).json({ error: 'Gagal mengenkripsi dan menyimpan rekam medis.' });
  }
});

healthWorldRouter.delete('/medical-records/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const id = Number(req.params.id);
    if (!Number.isFinite(id)) return res.status(400).json({ error: 'ID tidak valid.' });

    const deleted = await db
      .delete(healthMedicalRecords)
      .where(and(eq(healthMedicalRecords.id, id), eq(healthMedicalRecords.userId, req.dbUser.id)))
      .returning();
    if (!deleted.length) return res.status(404).json({ error: 'Rekam medis tidak ditemukan.' });

    await logHealthAudit({
      actorUserId: req.dbUser.id,
      actorEmail: req.dbUser.email,
      action: 'DELETE_MEDICAL_RECORD',
      resourceType: 'health_medical_record',
      resourceId: String(id),
      details: 'Owner erased single medical record',
    });

    res.json({ ok: true });
  } catch (error) {
    console.error('Delete medical record error:', error);
    res.status(500).json({ error: 'Gagal menghapus rekam medis.' });
  }
});

// Export all private health data (Owner-only GDPR/UU PDP Backup)
healthWorldRouter.get('/my-data/export', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const [records, measurements, appointments, consents, aiHistory] = await Promise.all([
      db.select().from(healthMedicalRecords).where(eq(healthMedicalRecords.userId, req.dbUser.id)),
      db.select().from(healthBodyMeasurements).where(eq(healthBodyMeasurements.userId, req.dbUser.id)),
      db.select().from(healthAppointments).where(eq(healthAppointments.userId, req.dbUser.id)),
      db.select().from(healthUserConsents).where(eq(healthUserConsents.userId, req.dbUser.id)),
      db.select().from(healthAiSessions).where(eq(healthAiSessions.userId, req.dbUser.id)),
    ]);

    await logHealthAudit({
      actorUserId: req.dbUser.id,
      actorEmail: req.dbUser.email,
      action: 'EXPORT_PERSONAL_HEALTH_DATA',
      resourceType: 'user_health_bundle',
      resourceId: String(req.dbUser.id),
      details: 'Exported encrypted vault backup JSON',
    });

    res.json({
      exportedAt: new Date().toISOString(),
      ownerEmail: req.dbUser.email,
      medicalRecords: records.map((r) => ({
        ...r,
        encryptedPayload: undefined,
        decryptedNotes: decryptMedicalPayload(r.encryptedPayload),
      })),
      bodyMeasurements: measurements,
      appointments,
      consent: consents[0] || null,
      aiHistory,
    });
  } catch (error) {
    console.error('Export health data error:', error);
    res.status(500).json({ error: 'Gagal mengekspor data kesehatan.' });
  }
});

// Right to erasure: delete all owner private health records, body measurements, AI history
healthWorldRouter.delete('/my-data/erase-all', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    await Promise.all([
      db.delete(healthMedicalRecords).where(eq(healthMedicalRecords.userId, req.dbUser.id)),
      db.delete(healthBodyMeasurements).where(eq(healthBodyMeasurements.userId, req.dbUser.id)),
      db.delete(healthAiSessions).where(eq(healthAiSessions.userId, req.dbUser.id)),
      db.delete(healthAppointments).where(eq(healthAppointments.userId, req.dbUser.id)),
    ]);

    await logHealthAudit({
      actorUserId: req.dbUser.id,
      actorEmail: req.dbUser.email,
      action: 'ERASE_ALL_PERSONAL_HEALTH_DATA',
      resourceType: 'user_health_bundle',
      resourceId: String(req.dbUser.id),
      details: 'Owner invoked right-to-erasure across medical records, body measurements, and AI history',
    });

    res.json({ ok: true });
  } catch (error) {
    console.error('Erase all health data error:', error);
    res.status(500).json({ error: 'Gagal menghapus seluruh data kesehatan pribadi.' });
  }
});

// Appointments (owner-only listing)
healthWorldRouter.get('/appointments', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const rows = isMegaAdminRole(req)
      ? await db.select().from(healthAppointments).orderBy(desc(healthAppointments.createdAt)).limit(100)
      : await db
          .select()
          .from(healthAppointments)
          .where(eq(healthAppointments.userId, req.dbUser.id))
          .orderBy(desc(healthAppointments.createdAt))
          .limit(100);
    res.json({ appointments: rows });
  } catch (error) {
    console.error('List appointments error:', error);
    res.status(500).json({ error: 'Gagal memuat jadwal konsultasi.' });
  }
});

healthWorldRouter.post('/appointments', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const body = req.body || {};
    const facilityLabel = typeof body.facilityLabel === 'string' ? body.facilityLabel.trim() : '';
    const preferredDate = typeof body.preferredDate === 'string' ? body.preferredDate.trim() : '';
    if (!facilityLabel || !preferredDate) {
      return res.status(400).json({ error: 'Nama fasilitas/tenaga medis dan tanggal pilihan wajib diisi.' });
    }

    const created = await db
      .insert(healthAppointments)
      .values({
        userId: req.dbUser.id,
        centerSlug: typeof body.centerSlug === 'string' ? body.centerSlug.trim().slice(0, 64) : 'hospital-center',
        hospitalId: Number.isFinite(Number(body.hospitalId)) ? Number(body.hospitalId) : null,
        professionalId: Number.isFinite(Number(body.professionalId)) ? Number(body.professionalId) : null,
        facilityLabel: facilityLabel.slice(0, 180),
        preferredDate: preferredDate.slice(0, 40),
        consultationType: typeof body.consultationType === 'string' ? body.consultationType.trim().slice(0, 40) : 'outpatient',
        notes: typeof body.notes === 'string' ? body.notes.trim().slice(0, 400) : '',
        status: 'requested',
      })
      .returning();

    res.status(201).json({ appointment: created[0] });
  } catch (error) {
    console.error('Create appointment error:', error);
    res.status(500).json({ error: 'Gagal membuat permintaan janji temu.' });
  }
});

// ==========================================
// 7. GENVAR BODY MEASURE (OWNER-ONLY)
// ==========================================

healthWorldRouter.get('/body-measure', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const rows = await db
      .select()
      .from(healthBodyMeasurements)
      .where(eq(healthBodyMeasurements.userId, req.dbUser.id))
      .orderBy(desc(healthBodyMeasurements.recordedAt))
      .limit(100);
    res.json({ measurements: rows });
  } catch (error) {
    console.error('List body measurements error:', error);
    res.status(500).json({ error: 'Gagal memuat riwayat pengukuran tubuh.' });
  }
});

healthWorldRouter.post('/body-measure', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const body = req.body || {};
    const heightCm = Number(body.heightCm);
    const weightKg = Number(body.weightKg);
    if (!Number.isFinite(heightCm) || heightCm < 30 || heightCm > 270) {
      return res.status(400).json({ error: 'Tinggi badan harus di antara 30 cm – 270 cm.' });
    }
    if (!Number.isFinite(weightKg) || weightKg < 1 || weightKg > 450) {
      return res.status(400).json({ error: 'Berat badan harus di antara 1 kg – 450 kg.' });
    }

    const sourceModeRaw = typeof body.sourceMode === 'string' ? body.sourceMode : 'manual';
    const sourceMode = ['manual', 'camera_estimate', 'smart_scale_ble'].includes(sourceModeRaw)
      ? sourceModeRaw
      : 'manual';
    const isEstimated = sourceMode === 'camera_estimate' || Boolean(body.isEstimated);
    const { bmiValue, bmiCategory } = computeBmiAndCategory(heightCm, weightKg);

    const targetWeightKg = Number.isFinite(Number(body.targetWeightKg))
      ? Number(body.targetWeightKg)
      : null;

    const inserted = await db
      .insert(healthBodyMeasurements)
      .values({
        userId: req.dbUser.id,
        heightCm,
        weightKg,
        bmiValue,
        bmiCategory,
        sourceMode,
        isEstimated,
        targetWeightKg,
        reminderNote: typeof body.reminderNote === 'string' ? body.reminderNote.trim().slice(0, 160) : '',
        reminderTime: typeof body.reminderTime === 'string' ? body.reminderTime.trim().slice(0, 20) : '',
      })
      .returning();

    res.status(201).json({ measurement: inserted[0] });
  } catch (error) {
    console.error('Save body measure error:', error);
    res.status(500).json({ error: 'Gagal menyimpan pengukuran tubuh.' });
  }
});

healthWorldRouter.delete('/body-measure/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const id = Number(req.params.id);
    if (!Number.isFinite(id)) return res.status(400).json({ error: 'ID tidak valid.' });
    const deleted = await db
      .delete(healthBodyMeasurements)
      .where(and(eq(healthBodyMeasurements.id, id), eq(healthBodyMeasurements.userId, req.dbUser.id)))
      .returning();
    if (!deleted.length) return res.status(404).json({ error: 'Catatan pengukuran tidak ditemukan.' });
    res.json({ ok: true });
  } catch (error) {
    console.error('Delete body measurement error:', error);
    res.status(500).json({ error: 'Gagal menghapus catatan pengukuran.' });
  }
});

// ==========================================
// 8. GENVAR HEALTH AI (SERVER-SIDE GEMINI PROXY)
// ==========================================

healthWorldRouter.get('/ai/history', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const rows = await db
      .select()
      .from(healthAiSessions)
      .where(eq(healthAiSessions.userId, req.dbUser.id))
      .orderBy(desc(healthAiSessions.createdAt))
      .limit(30);
    res.json({ sessions: rows });
  } catch (error) {
    console.error('Health AI history error:', error);
    res.status(500).json({ error: 'Gagal memuat riwayat GENVAR Health AI.' });
  }
});

healthWorldRouter.post('/ai/chat', optionalAuth, async (req: AuthRequest, res) => {
  try {
    const rateKey = req.dbUser ? `u:${req.dbUser.id}` : `ip:${req.ip || 'anon'}`;
    if (!checkHealthAiRate(rateKey)) {
      return res.status(429).json({ error: 'Terlalu banyak permintaan AI dalam 1 menit. Silakan tunggu sebentar.' });
    }

    const body = req.body || {};
    const message = typeof body.message === 'string' ? body.message.trim() : '';
    const mode = typeof body.mode === 'string' ? body.mode.trim() : 'disease_education';
    const language = typeof body.language === 'string' ? body.language.trim() : 'id';
    if (!message || message.length > 3000) {
      return res.status(400).json({ error: 'Pertanyaan kesehatan wajib diisi (maks 3.000 karakter).' });
    }

    const ai = createGeminiClient();
    if (!ai) {
      return res.status(503).json({
        error: 'Layanan Google Gemini belum dikonfigurasi pada server Secrets. Anda tetap dapat memakai seluruh direktori, BMI, peta, dan brankas kesehatan.',
      });
    }

    const result = await ai.models.generateContent({
      model: AI_MODEL,
      contents: message,
      config: {
        systemInstruction: buildHealthAiSystemInstruction(mode, language),
        temperature: 0.35,
      },
    });

    const aiResponse = (result.text || '').trim();
    if (req.dbUser) {
      await db.insert(healthAiSessions).values({
        userId: req.dbUser.id,
        mode,
        language,
        userMessage: message,
        aiResponse,
        modelUsed: AI_MODEL,
      });
    }

    res.json({
      reply: aiResponse,
      mode,
      language,
      modelUsed: AI_MODEL,
    });
  } catch (error) {
    console.error('Health AI chat error:', error);
    res.status(500).json({ error: 'Gagal memproses respons GENVAR Health AI.' });
  }
});

// ==========================================
// 9. HEALTH ADMINISTRATION CENTER (STRICT ADMIN RBAC)
// ==========================================

healthWorldRouter.get('/admin/overview', requireAuth, requireOwnerOrAdmin, async (_req: AuthRequest, res) => {
  try {
    await ensureHealthWorldBootstrap();
    const [
      centers,
      hospitals,
      professionals,
      medicines,
      digitalHospital,
      appointments,
      auditLogs,
      settingsRows,
    ] = await Promise.all([
      db.select().from(healthCenters).orderBy(asc(healthCenters.sortOrder)),
      db.select().from(healthHospitals).orderBy(desc(healthHospitals.id)),
      db.select().from(healthProfessionals).orderBy(desc(healthProfessionals.id)),
      db.select().from(healthMedicines).orderBy(asc(healthMedicines.genericName)),
      db.select().from(healthDigitalHospitalRecords).orderBy(desc(healthDigitalHospitalRecords.id)).limit(50),
      db.select().from(healthAppointments).orderBy(desc(healthAppointments.createdAt)).limit(50),
      db.select().from(healthAuditLogs).orderBy(desc(healthAuditLogs.createdAt)).limit(60),
      db.select().from(healthAdminSettings).limit(1),
    ]);

    res.json({
      stats: {
        totalCenters: centers.length,
        totalHospitals: hospitals.length,
        pendingHospitals: hospitals.filter((h) => h.verificationStatus === 'pending').length,
        totalProfessionals: professionals.length,
        pendingProfessionals: professionals.filter((p) => p.verificationStatus === 'pending').length,
        totalMedicines: medicines.length,
        totalDigitalHospitalRecords: digitalHospital.length,
        totalAppointments: appointments.length,
      },
      pendingHospitals: hospitals.filter((h) => h.verificationStatus === 'pending'),
      pendingProfessionals: professionals.filter((p) => p.verificationStatus === 'pending'),
      appointments,
      auditLogs,
      settings: settingsRows[0] || null,
    });
  } catch (error) {
    console.error('Health admin overview error:', error);
    res.status(500).json({ error: 'Gagal memuat konsol administrasi kesehatan.' });
  }
});

healthWorldRouter.patch(
  '/admin/verify-hospital/:id',
  requireAuth,
  requireOwnerOrAdmin,
  async (req: AuthRequest, res) => {
    try {
      const id = Number(req.params.id);
      if (!Number.isFinite(id)) return res.status(400).json({ error: 'ID tidak valid.' });
      const { status, accuracyNote } = req.body || {};
      const nextStatus = ['verified_partner', 'verified_official_portal', 'rejected', 'pending'].includes(status)
        ? status
        : 'verified_partner';

      const updated = await db
        .update(healthHospitals)
        .set({
          verificationStatus: nextStatus,
          accuracyNote:
            typeof accuracyNote === 'string' && accuracyNote.trim()
              ? accuracyNote.trim().slice(0, 240)
              : nextStatus === 'rejected'
              ? 'Ditolak oleh Admin Verifikasi.'
              : `Diverifikasi oleh Admin (${req.dbUser?.email || 'Admin'}) pada ${new Date().toISOString().slice(0, 10)}.`,
          approvedByAdminEmail: req.dbUser?.email || '',
          updatedDate: new Date().toISOString().slice(0, 10),
          updatedAt: new Date(),
        })
        .where(eq(healthHospitals.id, id))
        .returning();

      if (!updated.length) return res.status(404).json({ error: 'Rumah sakit tidak ditemukan.' });

      await logHealthAudit({
        actorUserId: req.dbUser?.id,
        actorEmail: req.dbUser?.email,
        action: 'VERIFY_HOSPITAL',
        resourceType: 'health_hospital',
        resourceId: String(id),
        countryCompliance: updated[0].country,
        details: `Set verification status -> ${nextStatus}`,
      });

      res.json({ hospital: updated[0] });
    } catch (error) {
      console.error('Verify hospital error:', error);
      res.status(500).json({ error: 'Gagal memverifikasi rumah sakit.' });
    }
  }
);

healthWorldRouter.patch(
  '/admin/verify-professional/:id',
  requireAuth,
  requireOwnerOrAdmin,
  async (req: AuthRequest, res) => {
    try {
      const id = Number(req.params.id);
      if (!Number.isFinite(id)) return res.status(400).json({ error: 'ID tidak valid.' });
      const { status, rejectionReason } = req.body || {};
      const nextStatus = ['verified_practitioner', 'rejected', 'pending'].includes(status)
        ? status
        : 'verified_practitioner';

      const updated = await db
        .update(healthProfessionals)
        .set({
          verificationStatus: nextStatus,
          rejectionReason:
            nextStatus === 'rejected' && typeof rejectionReason === 'string'
              ? rejectionReason.trim().slice(0, 240)
              : '',
          accuracyNote:
            nextStatus === 'verified_practitioner'
              ? `Terverifikasi Admin (${req.dbUser?.email || 'Admin'}).`
              : nextStatus === 'rejected'
              ? 'Verifikasi ditolak Admin.'
              : 'Menunggu verifikasi.',
          reviewedByEmail: req.dbUser?.email || '',
          updatedDate: new Date().toISOString().slice(0, 10),
          updatedAt: new Date(),
        })
        .where(eq(healthProfessionals.id, id))
        .returning();

      if (!updated.length) return res.status(404).json({ error: 'Tenaga medis tidak ditemukan.' });

      await logHealthAudit({
        actorUserId: req.dbUser?.id,
        actorEmail: req.dbUser?.email,
        action: 'VERIFY_PROFESSIONAL',
        resourceType: 'health_professional',
        resourceId: String(id),
        countryCompliance: updated[0].country,
        details: `Set license status -> ${nextStatus}`,
      });

      res.json({ professional: updated[0] });
    } catch (error) {
      console.error('Verify professional error:', error);
      res.status(500).json({ error: 'Gagal memverifikasi tenaga medis.' });
    }
  }
);

healthWorldRouter.put(
  '/admin/settings',
  requireAuth,
  requireOwnerOrAdmin,
  async (req: AuthRequest, res) => {
    try {
      const body = req.body || {};
      const existing = await db.select().from(healthAdminSettings).limit(1);
      if (!existing.length) {
        return res.status(404).json({ error: 'Pengaturan global belum diinisialisasi.' });
      }
      const updated = await db
        .update(healthAdminSettings)
        .set({
          defaultLanguage:
            typeof body.defaultLanguage === 'string' && body.defaultLanguage.trim()
              ? body.defaultLanguage.trim().slice(0, 8)
              : existing[0].defaultLanguage,
          strictMedicalDisclaimer:
            typeof body.strictMedicalDisclaimer === 'boolean'
              ? body.strictMedicalDisclaimer
              : existing[0].strictMedicalDisclaimer,
          enforceCountryCompliance:
            typeof body.enforceCountryCompliance === 'boolean'
              ? body.enforceCountryCompliance
              : existing[0].enforceCountryCompliance,
          updatedByEmail: req.dbUser?.email || 'Admin',
          updatedAt: new Date(),
        })
        .where(eq(healthAdminSettings.id, existing[0].id))
        .returning();

      await logHealthAudit({
        actorUserId: req.dbUser?.id,
        actorEmail: req.dbUser?.email,
        action: 'UPDATE_HEALTH_ADMIN_SETTINGS',
        resourceType: 'health_admin_settings',
        resourceId: String(updated[0].id),
        details: `DefaultLang=${updated[0].defaultLanguage}, StrictDisclaimer=${updated[0].strictMedicalDisclaimer}`,
      });

      res.json({ settings: updated[0] });
    } catch (error) {
      console.error('Update health admin settings error:', error);
      res.status(500).json({ error: 'Gagal menyimpan pengaturan global.' });
    }
  }
);
