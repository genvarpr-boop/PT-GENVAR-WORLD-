import { Router } from 'express';
import { GoogleGenAI } from '@google/genai';
import { and, desc, eq, sql } from 'drizzle-orm';
import { db } from '../db/index.ts';
import {
  genvarAgriMachineryProjects,
  genvarCourseCertificates,
  genvarElectronicsDesigns,
  genvarEnergyProjects,
  genvarEngineeringAssets,
  genvarEngineeringCollaborations,
  genvarEngineeringCourses,
  genvarEngineeringDocuments,
  genvarEngineeringMarketplace,
  genvarEngineeringProjects,
  genvarFutureTechnologyProjects,
  genvarInventions,
  genvarMachineCatalog,
  genvarMaterialCatalog,
  genvarMedicalTechnologyProjects,
  genvarRoboticsProjects,
  genvarSatelliteProjects,
  genvarSimulations,
  genvarSmartCityProjects,
  genvarSpacecraftProjects,
  genvarVehicleDesigns,
} from '../db/schema.ts';
import { logActivity } from '../db/users.ts';
import {
  type AuthRequest,
  OWNER_EMAILS,
  optionalAuth,
  requireAuth,
} from '../middleware/auth.ts';
import { ensureMasterStudioAndEngineeringBootstrap } from '../lib/master-studio-engine.ts';

export const engineeringRouter = Router();

const VALID_LIFECYCLE_STAGES = [
  'IDEA',
  'DESIGN',
  'SIMULATION',
  'PROTOTYPE',
  'TESTING',
  'PROFESSIONAL_REVIEW',
  'COMPLETED',
] as const;

function getGeminiClient() {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return null;
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

function containsUnsafeOrUnphysicalPrompt(prompt: string): { blocked: boolean; reason?: string } {
  const lower = prompt.toLowerCase();
  if (
    /(perpetual motion|free energy|over-?unity|mesin gerak abadi|energi tak terbatas gratis|1000% efficiency)/i.test(
      lower
    )
  ) {
    return {
      blocked: true,
      reason:
        'Peringatan Fisika: Mesin gerak abadi (perpetual motion / over-unity) melanggar Hukum Pertama & Kedua Termodinamika. Sistem nyata selalu memiliki rugi energi dan efisiensi < 100%.',
    };
  }
  if (
    /(weapon|missile|warhead|bomb|explosive|senjata|rudal|peledak|icbm)/i.test(lower)
  ) {
    return {
      blocked: true,
      reason:
        'Pembatasan Keamanan: GENVAR ENGINEERING WORLD & GENVAR SPACECRAFT hanya mendukung rancangan sipil, ilmiah, pendidikan, dan eksplorasi damai.',
    };
  }
  return { blocked: false };
}

// 1. BOOTSTRAP CATALOGS FOR ENGINEERING WORLD + 5 FUTURE TECH CENTERS
engineeringRouter.get('/bootstrap', optionalAuth, async (req: AuthRequest, res) => {
  try {
    await ensureMasterStudioAndEngineeringBootstrap();
    const [
      vehicles,
      machines,
      electronics,
      robotics,
      materials,
      inventions,
      courses,
      marketplace,
      spacecraft,
      satellites,
      energy,
      smartCities,
      medicalTech,
      agriMachinery,
      futureProjects,
      projects,
      simulations,
      assets,
      documents,
      collaborations,
    ] = await Promise.all([
      db.select().from(genvarVehicleDesigns).orderBy(genvarVehicleDesigns.id),
      db.select().from(genvarMachineCatalog).orderBy(genvarMachineCatalog.id),
      db.select().from(genvarElectronicsDesigns).orderBy(genvarElectronicsDesigns.id),
      db.select().from(genvarRoboticsProjects).orderBy(genvarRoboticsProjects.id),
      db.select().from(genvarMaterialCatalog).orderBy(genvarMaterialCatalog.id),
      db.select().from(genvarInventions).orderBy(desc(genvarInventions.createdAt)),
      db.select().from(genvarEngineeringCourses).orderBy(genvarEngineeringCourses.id),
      db.select().from(genvarEngineeringMarketplace).orderBy(genvarEngineeringMarketplace.id),
      db.select().from(genvarSpacecraftProjects).orderBy(genvarSpacecraftProjects.id),
      db.select().from(genvarSatelliteProjects).orderBy(genvarSatelliteProjects.id),
      db.select().from(genvarEnergyProjects).orderBy(genvarEnergyProjects.id),
      db.select().from(genvarSmartCityProjects).orderBy(genvarSmartCityProjects.id),
      db.select().from(genvarMedicalTechnologyProjects).orderBy(genvarMedicalTechnologyProjects.id),
      db.select().from(genvarAgriMachineryProjects).orderBy(genvarAgriMachineryProjects.id),
      db.select().from(genvarFutureTechnologyProjects).orderBy(desc(genvarFutureTechnologyProjects.createdAt)),
      db.select().from(genvarEngineeringProjects).orderBy(desc(genvarEngineeringProjects.updatedAt)),
      db.select().from(genvarSimulations).orderBy(desc(genvarSimulations.createdAt)).limit(30),
      db.select().from(genvarEngineeringAssets).orderBy(desc(genvarEngineeringAssets.createdAt)).limit(30),
      db.select().from(genvarEngineeringDocuments).orderBy(desc(genvarEngineeringDocuments.createdAt)).limit(30),
      db.select().from(genvarEngineeringCollaborations).orderBy(desc(genvarEngineeringCollaborations.createdAt)).limit(30),
    ]);

    const myCertificates = req.dbUser
      ? await db
          .select()
          .from(genvarCourseCertificates)
          .where(eq(genvarCourseCertificates.userId, req.dbUser.id))
          .orderBy(desc(genvarCourseCertificates.issuedAt))
      : [];

    res.json({
      vehicles,
      machines,
      electronics,
      robotics,
      materials,
      inventions,
      courses,
      myCertificates,
      marketplace,
      spacecraft,
      satellites,
      energy,
      smartCities,
      medicalTech,
      agriMachinery,
      futureProjects,
      projects,
      simulations,
      assets,
      documents,
      collaborations,
      standards: {
        energyConservationNote:
          'Seluruh perhitungan energi & simulator tunduk pada Hukum Kekekalan Energi (output tidak dapat melebihi input).',
        simulationNote:
          'Seluruh kalkulator, grafik, dan model 3D berstatus Educational Digital Simulation — bukan sertifikasi fisik.',
      },
    });
  } catch (error) {
    console.error('Engineering bootstrap error:', error);
    res.status(500).json({ error: 'Gagal memuat pusat data GENVAR ENGINEERING WORLD.' });
  }
});

// 2. UNIFIED ENGINEERING & FUTURE TECH PROJECTS (7 Lifecycle Stages with Real Evidence Gating)
engineeringRouter.post('/projects', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const {
      centerSlug,
      category,
      title,
      summary,
      designSpecsJson,
      bomMaterialsJson,
      energyAnalysisJson,
      costEstimateIdr,
    } = req.body || {};

    if (!title || !summary) {
      return res.status(400).json({ error: 'Judul dan ringkasan konsep proyek wajib diisi.' });
    }

    const code = `ENG-${Date.now().toString(36).toUpperCase()}`;
    const inserted = await db
      .insert(genvarEngineeringProjects)
      .values({
        projectCode: code,
        centerSlug: String(centerSlug || 'engineering_world').slice(0, 60),
        category: String(category || 'Engineering').slice(0, 80),
        title: String(title).trim().slice(0, 160),
        summary: String(summary).trim().slice(0, 1200),
        lifecycleStage: 'IDEA',
        isSimulationOnly: true,
        safetyReviewed: false,
        designSpecsJson: (designSpecsJson as Record<string, unknown>) || {},
        bomMaterialsJson: Array.isArray(bomMaterialsJson) ? bomMaterialsJson : [],
        energyAnalysisJson: (energyAnalysisJson as Record<string, unknown>) || {},
        costEstimateIdr: Math.max(0, Number(costEstimateIdr) || 0),
        stageHistoryJson: [
          {
            stage: 'IDEA',
            at: new Date().toISOString(),
            actor: req.user?.email || 'user',
            note: 'Konsep awal dicatat sebagai IDEA (Digital Concept).',
          },
        ],
        ownerUserId: req.dbUser.id,
        ownerEmail: req.user?.email || '',
        ownerName: req.dbUser.displayName || req.user?.email || 'Engineer',
      })
      .returning();

    await logActivity(
      req.user!.uid,
      req.user?.email || '',
      'CREATE_ENG_PROJECT',
      'Genvar Engineering World',
      `Created ${code}: ${title}`
    );

    res.status(201).json({ project: inserted[0] });
  } catch (error) {
    console.error('Create engineering project error:', error);
    res.status(500).json({ error: 'Gagal menyimpan proyek rekayasa.' });
  }
});

engineeringRouter.patch('/projects/:id/stage', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const id = Number(req.params.id);
    const {
      targetStage,
      prototypeNotes,
      testingNotes,
      professionalReviewNotes,
      safetyReviewed,
    } = req.body || {};

    if (!VALID_LIFECYCLE_STAGES.includes(targetStage)) {
      return res.status(400).json({ error: 'Tahap siklus hidup tidak valid.' });
    }

    const existingRows = await db
      .select()
      .from(genvarEngineeringProjects)
      .where(eq(genvarEngineeringProjects.id, id))
      .limit(1);
    if (!existingRows.length) {
      return res.status(404).json({ error: 'Proyek tidak ditemukan.' });
    }
    const proj = existingRows[0];
    const isAdmin =
      OWNER_EMAILS.includes((req.user?.email || '').toLowerCase()) ||
      ['super_admin', 'admin_gjtv'].includes(req.dbUser.role);
    if (proj.ownerUserId !== req.dbUser.id && !isAdmin) {
      return res.status(403).json({ error: 'Hanya pemilik proyek atau admin yang dapat memajukan tahap.' });
    }

    // Real evidence gating: cannot jump to PROTOTYPE/TESTING/REVIEW/COMPLETED without written technical notes
    const nextProto = String(prototypeNotes ?? proj.prototypeNotes).trim();
    const nextTest = String(testingNotes ?? proj.testingNotes).trim();
    const nextReview = String(professionalReviewNotes ?? proj.professionalReviewNotes).trim();
    const nextSafety = typeof safetyReviewed === 'boolean' ? safetyReviewed : proj.safetyReviewed;

    if (targetStage === 'PROTOTYPE' && nextProto.length < 10) {
      return res.status(400).json({
        error: 'Untuk masuk tahap PROTOTYPE, wajib mengisi catatan prototipe fisik/bangku minimal 10 karakter.',
      });
    }
    if (targetStage === 'TESTING' && nextTest.length < 10) {
      return res.status(400).json({
        error: 'Untuk masuk tahap TESTING, wajib melampirkan catatan hasil pengujian aktual.',
      });
    }
    if ((targetStage === 'PROFESSIONAL_REVIEW' || targetStage === 'COMPLETED') && (!nextSafety || nextReview.length < 10)) {
      return res.status(400).json({
        error:
          'Tahap PROFESSIONAL_REVIEW / COMPLETED memerlukan centang Tinjauan Keselamatan dan catatan peninjau profesional.',
      });
    }

    const history = Array.isArray(proj.stageHistoryJson) ? [...proj.stageHistoryJson] : [];
    history.push({
      stage: targetStage,
      at: new Date().toISOString(),
      actor: req.user?.email || 'engineer',
      note:
        targetStage === 'COMPLETED'
          ? `Selesai dengan tinjauan profesional: ${nextReview.slice(0, 120)}`
          : `Tahap diperbarui ke ${targetStage}`,
    });

    const updated = await db
      .update(genvarEngineeringProjects)
      .set({
        lifecycleStage: targetStage,
        isSimulationOnly: ['IDEA', 'DESIGN', 'SIMULATION'].includes(targetStage),
        safetyReviewed: nextSafety,
        prototypeNotes: nextProto,
        testingNotes: nextTest,
        professionalReviewNotes: nextReview,
        stageHistoryJson: history,
        updatedAt: new Date(),
      })
      .where(eq(genvarEngineeringProjects.id, id))
      .returning();

    res.json({ project: updated[0] });
  } catch (error) {
    console.error('Stage update error:', error);
    res.status(500).json({ error: 'Gagal memperbarui tahap proyek.' });
  }
});

// 3. SAVE SIMULATION RUN TO DATABASE
engineeringRouter.post('/simulations', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const { simType, title, inputsJson, outputsJson, assumptions } = req.body || {};
    if (!simType || !title) {
      return res.status(400).json({ error: 'Jenis dan judul simulasi wajib diisi.' });
    }
    const simCode = `SIM-${Date.now().toString(36).toUpperCase()}`;
    const inserted = await db
      .insert(genvarSimulations)
      .values({
        simCode,
        simType: String(simType).slice(0, 80),
        title: String(title).slice(0, 160),
        inputsJson: (inputsJson as Record<string, unknown>) || {},
        outputsJson: (outputsJson as Record<string, unknown>) || {},
        assumptions: String(
          assumptions ||
            'Educational digital simulation under idealized physical bounds; not a certified physical test.'
        ).slice(0, 500),
        userId: req.dbUser.id,
        userEmail: req.user?.email || '',
      })
      .returning();
    res.status(201).json({ simulation: inserted[0] });
  } catch (error) {
    console.error('Save simulation error:', error);
    res.status(500).json({ error: 'Gagal menyimpan hasil simulasi.' });
  }
});

// 4. SAVE 3D ENGINEERING ASSET (FROM THREE.JS STUDIO)
engineeringRouter.post('/assets', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const { centerSlug, title, modelPreset, partsJson, materialConfigJson, thumbnailData } =
      req.body || {};
    if (!title) {
      return res.status(400).json({ error: 'Nama aset 3D wajib diisi.' });
    }
    const assetCode = `CAD3D-${Date.now().toString(36).toUpperCase()}`;
    const safeThumb =
      typeof thumbnailData === 'string' && thumbnailData.startsWith('data:image/')
        ? thumbnailData.slice(0, 2_000_000)
        : '';

    const inserted = await db
      .insert(genvarEngineeringAssets)
      .values({
        assetCode,
        centerSlug: String(centerSlug || '3d_design_studio').slice(0, 60),
        title: String(title).trim().slice(0, 140),
        modelPreset: String(modelPreset || 'car').slice(0, 40),
        partsJson: Array.isArray(partsJson) ? partsJson : [],
        materialConfigJson: (materialConfigJson as Record<string, unknown>) || {},
        thumbnailData: safeThumb,
        ownerUserId: req.dbUser.id,
        ownerEmail: req.user?.email || '',
      })
      .returning();

    res.status(201).json({ asset: inserted[0] });
  } catch (error) {
    console.error('Save 3D asset error:', error);
    res.status(500).json({ error: 'Gagal menyimpan model 3D CAD.' });
  }
});

// 5. INVENTIONS & COLLABORATION SUBMISSIONS
engineeringRouter.post('/inventions', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const { category, title, conceptSummary, workingPrinciple } = req.body || {};
    if (!title || !conceptSummary) {
      return res.status(400).json({ error: 'Judul dan ringkasan penemuan wajib diisi.' });
    }
    const check = containsUnsafeOrUnphysicalPrompt(`${title} ${conceptSummary} ${workingPrinciple || ''}`);
    if (check.blocked) {
      return res.status(400).json({ error: check.reason });
    }

    const slug = `inv-${Date.now().toString(36)}`;
    const inserted = await db
      .insert(genvarInventions)
      .values({
        slug,
        category: String(category || 'Penemuan Teknologi').slice(0, 80),
        title: String(title).trim().slice(0, 160),
        inventorName: req.dbUser.displayName || req.user?.email || 'Inventor',
        conceptSummary: String(conceptSummary).trim().slice(0, 1000),
        workingPrinciple: String(workingPrinciple || '').trim().slice(0, 1000),
        lifecycleStage: 'IDEA',
        experimentLogsJson: [
          { date: new Date().toISOString().slice(0, 10), note: 'Konsep didaftarkan ke Invention Lab.' },
        ],
        ownerUserId: req.dbUser.id,
      })
      .returning();

    res.status(201).json({ invention: inserted[0] });
  } catch (error) {
    console.error('Create invention error:', error);
    res.status(500).json({ error: 'Gagal menyimpan konsep penemuan.' });
  }
});

engineeringRouter.post('/inventions/:id/like', requireAuth, async (req: AuthRequest, res) => {
  try {
    const id = Number(req.params.id);
    const updated = await db
      .update(genvarInventions)
      .set({ likesCount: sql`${genvarInventions.likesCount} + 1` })
      .where(eq(genvarInventions.id, id))
      .returning();
    if (!updated.length) return res.status(404).json({ error: 'Penemuan tidak ditemukan.' });
    res.json({ invention: updated[0] });
  } catch (error) {
    console.error('Like invention error:', error);
    res.status(500).json({ error: 'Gagal menyukai penemuan.' });
  }
});

engineeringRouter.post('/collaborations', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const { topicTitle, centerSlug, collabType, description, neededSkills } = req.body || {};
    if (!topicTitle || !description) {
      return res.status(400).json({ error: 'Topik dan deskripsi kolaborasi wajib diisi.' });
    }
    const inserted = await db
      .insert(genvarEngineeringCollaborations)
      .values({
        topicTitle: String(topicTitle).trim().slice(0, 160),
        centerSlug: String(centerSlug || 'engineering_world').slice(0, 60),
        collabType: String(collabType || 'Open Engineering Collaboration').slice(0, 80),
        description: String(description).trim().slice(0, 800),
        neededSkills: String(neededSkills || '').trim().slice(0, 200),
        organizerName: req.dbUser.displayName || 'Engineer',
        organizerEmail: req.user?.email || '',
        ownerUserId: req.dbUser.id,
      })
      .returning();
    res.status(201).json({ collaboration: inserted[0] });
  } catch (error) {
    console.error('Create collab error:', error);
    res.status(500).json({ error: 'Gagal memposting ajakan kolaborasi.' });
  }
});

// 6. ACADEMY QUIZ SUBMISSION -> REAL QUIZ-GRADED CERTIFICATE ISSUANCE
engineeringRouter.post('/courses/:id/submit-quiz', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const courseId = Number(req.params.id);
    const { answers } = req.body || {};
    if (!Array.isArray(answers)) {
      return res.status(400).json({ error: 'Jawaban kuis wajib dikirim dalam array.' });
    }
    const rows = await db
      .select()
      .from(genvarEngineeringCourses)
      .where(eq(genvarEngineeringCourses.id, courseId))
      .limit(1);
    if (!rows.length) {
      return res.status(404).json({ error: 'Kursus tidak ditemukan.' });
    }
    const course = rows[0];
    const quiz = course.quizJson || [];
    if (!quiz.length) {
      return res.status(400).json({ error: 'Kursus ini belum memiliki bank soal kuis.' });
    }

    let correct = 0;
    quiz.forEach((item, idx) => {
      if (Number(answers[idx]) === Number(item.answerIndex)) {
        correct += 1;
      }
    });
    const score = Math.round((correct / quiz.length) * 100);
    const passed = score >= (course.passingScore || 70);

    if (!passed) {
      return res.json({
        passed: false,
        score,
        passingScore: course.passingScore || 70,
        certificate: null,
        message: `Skor Anda ${score}%. Minimum kelulusan adalah ${course.passingScore || 70}%. Silakan pelajari kembali materi dan coba lagi.`,
      });
    }

    const existingCert = await db
      .select()
      .from(genvarCourseCertificates)
      .where(
        and(
          eq(genvarCourseCertificates.courseId, course.id),
          eq(genvarCourseCertificates.userId, req.dbUser.id)
        )
      )
      .limit(1);

    if (existingCert.length) {
      return res.json({
        passed: true,
        score,
        certificate: existingCert[0],
        message: 'Selamat! Anda lulus dan sertifikat pelatihan resmi telah terverifikasi.',
      });
    }

    const certCode = `CERT-GENVAR-${course.id}-${req.dbUser.id}-${Date.now().toString(36).toUpperCase()}`;
    const inserted = await db
      .insert(genvarCourseCertificates)
      .values({
        certificateCode: certCode,
        courseId: course.id,
        courseTitle: course.title,
        userId: req.dbUser.id,
        recipientName: req.dbUser.displayName || req.user?.email || 'Peserta Akademi',
        quizScore: score,
      })
      .returning();

    res.status(201).json({
      passed: true,
      score,
      certificate: inserted[0],
      message: 'Selamat! Anda lulus kuis dan memperoleh sertifikat kelulusan kursus.',
    });
  } catch (error) {
    console.error('Submit quiz error:', error);
    res.status(500).json({ error: 'Gagal menilai kuis akademi.' });
  }
});

// 7. ADD DOMAIN RECORDS TO 5 FUTURE TECH CENTERS (Spacecraft, Energy, Smart City, Medical, Agri)
engineeringRouter.post('/future-center/:centerKey', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const centerKey = String(req.params.centerKey || '');
    const body = req.body || {};
    const titleOrName = String(body.name || body.title || '').trim();
    if (!titleOrName) {
      return res.status(400).json({ error: 'Nama proyek wajib diisi.' });
    }
    const check = containsUnsafeOrUnphysicalPrompt(
      `${titleOrName} ${body.missionProfile || ''} ${body.intendedUse || ''} ${body.energySource || ''}`
    );
    if (check.blocked) {
      return res.status(400).json({ error: check.reason });
    }

    const slug = `${centerKey}-${Date.now().toString(36)}`;
    let record: unknown = null;

    if (centerKey === 'spacecraft') {
      const [row] = await db
        .insert(genvarSpacecraftProjects)
        .values({
          slug,
          craftType: String(body.craftType || 'Civilian Orbital Concept').slice(0, 100),
          name: titleOrName.slice(0, 140),
          missionProfile: String(body.missionProfile || 'Earth Observation & Science').slice(0, 200),
          propulsionType: String(body.propulsionType || 'Civilian Methalox Concept').slice(0, 120),
          payloadLeoKg: Math.max(1, Number(body.payloadLeoKg) || 500),
          deltaVMs: Math.max(100, Number(body.deltaVMs) || 9300),
          lifecycleStage: 'IDEA',
          safetyCompliance: 'Civilian / Peaceful Space Exploration Only',
          ownerUserId: req.dbUser.id,
        })
        .returning();
      record = row;
    } else if (centerKey === 'energy_lab') {
      const [row] = await db
        .insert(genvarEnergyProjects)
        .values({
          slug,
          energySource: String(body.energySource || 'Solar PV + LFP BESS').slice(0, 100),
          name: titleOrName.slice(0, 140),
          capacityKw: Math.max(1, Number(body.capacityKw) || 100),
          storageKwh: Math.max(0, Number(body.storageKwh) || 200),
          efficiencyPct: Math.min(98, Math.max(5, Number(body.efficiencyPct) || 21)),
          estCo2SavedTonsYr: Math.max(0, Number(body.estCo2SavedTonsYr) || 95),
          lifecycleStage: 'SIMULATION',
          ownerUserId: req.dbUser.id,
        })
        .returning();
      record = row;
    } else if (centerKey === 'smart_city') {
      const [row] = await db
        .insert(genvarSmartCityProjects)
        .values({
          slug,
          domainFocus: String(body.domainFocus || 'Urban Solar & Transit').slice(0, 100),
          name: titleOrName.slice(0, 140),
          districtAreaKm2: Math.max(0.5, Number(body.districtAreaKm2) || 5),
          targetPopulation: Math.max(500, Number(body.targetPopulation) || 25000),
          estPowerMw: Math.max(1, Number(body.estPowerMw) || 15),
          estWaterM3Day: Math.max(100, Number(body.estWaterM3Day) || 4000),
          lifecycleStage: 'SIMULATION',
          ownerUserId: req.dbUser.id,
        })
        .returning();
      record = row;
    } else if (centerKey === 'medical_tech') {
      const [row] = await db
        .insert(genvarMedicalTechnologyProjects)
        .values({
          slug,
          deviceCategory: String(body.deviceCategory || 'Non-Diagnostic Health Monitor Concept').slice(0, 100),
          name: titleOrName.slice(0, 140),
          intendedUse: String(body.intendedUse || 'Konsep edukatif & riset instrumen biomedis (Non-Diagnostik)').slice(0, 260),
          powerSpec: String(body.powerSpec || '5V DC Isolated').slice(0, 100),
          regulatoryNote: 'Konsep awal — TIDAK bersertifikat medis; wajib uji klinis & izin edar resmi.',
          lifecycleStage: 'IDEA',
          ownerUserId: req.dbUser.id,
        })
        .returning();
      record = row;
    } else if (centerKey === 'agri_machinery') {
      const [row] = await db
        .insert(genvarAgriMachineryProjects)
        .values({
          slug,
          machineType: String(body.machineType || 'Smart Agricultural Unit').slice(0, 100),
          name: titleOrName.slice(0, 140),
          fieldCapacityHaHr: Math.max(0.1, Number(body.fieldCapacityHaHr) || 1.2),
          powertrain: String(body.powertrain || 'Electric / Hybrid').slice(0, 120),
          workingWidthM: Math.max(0.5, Number(body.workingWidthM) || 2.0),
          lifecycleStage: 'IDEA',
          ownerUserId: req.dbUser.id,
        })
        .returning();
      record = row;
    } else {
      return res.status(400).json({ error: 'Center key tidak dikenali.' });
    }

    await db.insert(genvarFutureTechnologyProjects).values({
      slug: `fthub-${slug}`,
      centerKey,
      title: titleOrName.slice(0, 140),
      summary: String(body.summary || body.missionProfile || body.intendedUse || 'Konsep baru dari Control Center').slice(0, 300),
      lifecycleStage: 'IDEA',
      statusBadge: 'Concept / Digital Simulation',
      ownerUserId: req.dbUser.id,
    });

    res.status(201).json({ item: record });
  } catch (error) {
    console.error('Create future center project error:', error);
    res.status(500).json({ error: 'Gagal menyimpan proyek pusat teknologi masa depan.' });
  }
});

// 8. GENVAR AI ENGINEERING DESIGNER & AI MASTER ENGINEER
engineeringRouter.post('/ai-engineer', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.dbUser) return res.status(401).json({ error: 'Unauthorized' });
    const { domain, prompt, budgetIdr } = req.body || {};
    if (!prompt || String(prompt).trim().length < 5) {
      return res.status(400).json({ error: 'Jelaskan konsep atau kebutuhan teknik minimal 5 karakter.' });
    }
    const safetyCheck = containsUnsafeOrUnphysicalPrompt(String(prompt));
    if (safetyCheck.blocked) {
      return res.status(400).json({ error: safetyCheck.reason });
    }

    const ai = getGeminiClient();
    const budgetText = budgetIdr ? `Estimasi target anggaran: Rp ${Number(budgetIdr).toLocaleString('id-ID')}` : 'Anggaran fleksibel';

    let generatedText = '';
    let source = 'structured_fallback';

    if (ai) {
      try {
        const resp = await ai.models.generateContent({
          model: 'gemini-4-hydrogen',
          contents: `Domain Rekayasa: ${domain || 'General Engineering'}\n${budgetText}\nPermintaan Pengguna: ${String(prompt).slice(0, 800)}`,
          config: {
            systemInstruction: `Anda adalah GENVAR AI MASTER ENGINEER untuk PT GENVAR WORLD.
Susun rancangan konseptual terstruktur dengan bagian wajib:
1. KONSEP PRODUK & TUJUAN
2. SKEMA ARSITEKTUR & DAFTAR KOMPONEN (BOM)
3. PRINSIP KERJA & ANALISIS ENERGI (Wajib mematuhi hukum kekekalan energi, sebutkan rugi efisiensi realistis)
4. ESTIMASI BIAYA PROTOTIPE (Estimasi awal kasar)
5. RENCANA PROTOTIPE & PENGUJIAN
6. PERINGATAN KESELAMATAN & DISCLAIMER (Tegas menyatakan ini adalah konsep/simulasi digital, BUKAN produk jadi bersertifikat maupun diagnosis medis/senjata).
Gunakan Bahasa Indonesia profesional.`,
          },
        });
        generatedText = resp.text || '';
        source = 'gemini';
      } catch (err) {
        console.warn('[AI_ENGINEER] Gemini fallback triggered:', err);
      }
    }

    if (!generatedText) {
      generatedText = [
        `1. KONSEP PRODUK (${domain || 'Engineering Concept'})`,
        `Ringkasan: Rancangan konseptual untuk "${String(prompt).slice(0, 140)}".`,
        '',
        '2. DAFTAR KOMPONEN & MATERIAL UTAMA (BOM Awal)',
        '- Rangka struktural: Aluminium 6061-T6 / Baja AISI 4140 sesuai beban',
        '- Penggerak / Aktuator: Motor Brushless DC efisiensi ~88–92% dengan proteksi arus berlebih',
        '- Kendali & Telemetri: Mikrokontroler Industrial + Sensor Suhu, Arus & Tegangan + Tombol E-Stop',
        '',
        '3. PRINSIP KERJA & ANALISIS ENERGI',
        '- Sumber daya utama memasok driver melalui konverter DC-DC / inverter terproteksi.',
        '- Mematuhi Hukum Kekekalan Energi: efisiensi total sistem nyata berkisar 75%–90% akibat rugi panas & gesekan mekanis.',
        '',
        `4. ESTIMASI ANGGARAN AWAL: ${budgetText} (perkiraan konseptual sebelum kutipan vendor).`,
        '',
        '5. RENCANA PROTOTIPE: Buat model 3D di GENVAR 3D Design Studio -> Uji di Engineering Simulator -> Rakit benchtop bertegangan rendah -> Tinjauan Insinyur Profesional.',
        '',
        '6. PERINGATAN KESELAMATAN: Dokumen ini adalah KONSEP & SIMULASI EDUKATIF, bukan rancangan siap produksi massal atau tersertifikasi.',
      ].join('\n');
    }

    const savedDoc = await db
      .insert(genvarEngineeringDocuments)
      .values({
        docCode: `AI-DOC-${Date.now().toString(36).toUpperCase()}`,
        centerSlug: String(domain || 'engineering_world').slice(0, 60),
        title: `Konsep AI: ${String(prompt).trim().slice(0, 90)}`,
        docType: 'AI Engineering Concept',
        contentMd: generatedText,
        safetyDisclaimer:
          'KONSEP DIGITAL / SIMULASI: Tidak menggantikan pengujian fisik, sertifikasi SNI/ISO/Kemenkes, atau persetujuan insinyur berlisensi.',
        ownerUserId: req.dbUser.id,
      })
      .returning();

    res.json({
      source,
      conceptText: generatedText,
      document: savedDoc[0],
      disclaimer:
        'Rancangan ini merupakan konsep awal & simulasi digital (belum teruji secara fisik maupun bersertifikat).',
    });
  } catch (error) {
    console.error('AI Engineer error:', error);
    res.status(500).json({ error: 'Gagal menghasilkan konsep rekayasa AI.' });
  }
});
