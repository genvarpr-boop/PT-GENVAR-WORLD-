import type { HealthLanguageCode } from '../../types/ecosystem.ts';

export interface HealthI18nBundle {
  brandTitle: string;
  companyName: string;
  tagline: string;
  backHome: string;
  medicalGuardrailBanner: string;
  privacyBadge: string;
  emergencyLabel: string;
  tabs: {
    overview: string;
    centers50: string;
    hospitals: string;
    professionals: string;
    medicines: string;
    digitalHospital: string;
    healthAi: string;
    bodyMeasure: string;
    healthMap: string;
    medicalRecords: string;
    adminCenter: string;
  };
  searchPlaceholder: string;
  verifySourceLabel: string;
  notIntegratedBadge: string;
  integratedBadge: string;
  consentRequiredNote: string;
}

const BASE_EN: HealthI18nBundle = {
  brandTitle: 'GENVAR HEALTH WORLD',
  companyName: 'POWERED BY PT GENVAR WORLD',
  tagline: 'ONE WORLD. ONE HEALTH. ONE FUTURE.',
  backHome: 'Ecosystem Home',
  medicalGuardrailBanner:
    'MEDICAL SAFETY NOTICE: GENVAR HEALTH WORLD provides healthcare education, verified facility directories, and private encrypted record tools. It is NOT a doctor, does NOT issue diagnoses or prescriptions, and in emergencies you must call local emergency services (112 / 119 / 911).',
  privacyBadge: 'AES-256-GCM Encrypted Private Vault • Consent & RBAC Protected',
  emergencyLabel: 'Emergency 112 / 119',
  tabs: {
    overview: 'Global Overview',
    centers50: '50 Health Centers',
    hospitals: 'Global Hospitals',
    professionals: 'Medical Professionals',
    medicines: 'Medicine Database',
    digitalHospital: 'Digital Hospital',
    healthAi: 'GENVAR Health AI',
    bodyMeasure: 'Body Measure',
    healthMap: 'Global Health Map',
    medicalRecords: 'Medical Vault & Consent',
    adminCenter: 'Health Admin',
  },
  searchPlaceholder: 'Search hospitals, clinics, medicines, specialists, or 50 centers...',
  verifySourceLabel: 'Source & Provenance',
  notIntegratedBadge: 'BELUM TERINTEGRASI',
  integratedBadge: 'TERINTEGRASI',
  consentRequiredNote: 'Explicit user consent required before storing private medical records.',
};

const TRANSLATIONS: Record<HealthLanguageCode, HealthI18nBundle> = {
  id: {
    brandTitle: 'GENVAR HEALTH WORLD',
    companyName: 'POWERED BY PT GENVAR WORLD',
    tagline: 'ONE WORLD. ONE HEALTH. ONE FUTURE.',
    backHome: 'Beranda Ekosistem',
    medicalGuardrailBanner:
      'PERINGATAN KESELAMATAN MEDIS: GENVAR HEALTH WORLD menyediakan edukasi kesehatan, direktori fasilitas resmi, dan brankas catatan pribadi terenkripsi. Layanan ini BUKAN dokter, TIDAK menegakkan diagnosis atau resep obat, dan dalam kondisi darurat segera hubungi 112 / 119 atau datang ke IGD terdekat.',
    privacyBadge: 'Brankas Privat AES-256-GCM • Persetujuan Pengguna & RBAC Aktif',
    emergencyLabel: 'Darurat 112 / 119',
    tabs: {
      overview: 'Ringkasan Dunia',
      centers50: '50 Pusat Kesehatan',
      hospitals: 'Jaringan Rumah Sakit',
      professionals: 'Tenaga Medis Global',
      medicines: 'Basis Data Obat',
      digitalHospital: 'Digital Hospital',
      healthAi: 'GENVAR Health AI',
      bodyMeasure: 'Body Measure',
      healthMap: 'Peta Kesehatan Dunia',
      medicalRecords: 'Rekam Medis & Privasi',
      adminCenter: 'Administrasi Kesehatan',
    },
    searchPlaceholder: 'Cari rumah sakit, klinik, obat, dokter/bidan, atau 50 pusat layanan...',
    verifySourceLabel: 'Sumber & Provenance Data',
    notIntegratedBadge: 'BELUM TERINTEGRASI',
    integratedBadge: 'TERINTEGRASI',
    consentRequiredNote: 'Memerlukan persetujuan eksplisit pengguna sebelum menyimpan rekam medis.',
  },
  en: BASE_EN,
  ar: {
    ...BASE_EN,
    brandTitle: 'GENVAR HEALTH WORLD',
    companyName: 'مدعوم من PT GENVAR WORLD',
    tagline: 'عالم واحد. صحة واحدة. مستقبل واحد.',
    backHome: 'الرئيسية',
    medicalGuardrailBanner:
      'تنبيه السلامة الطبية: يوفر GENVAR HEALTH WORLD تثقيفاً صحياً وأدلة معتمدة وسجلات خاصة مشفرة. هذه المنصة ليست طبيباً ولا تصدر تشخيصاً أو وصفات طبية. في الطوارئ اتصل بخدمات الطوارئ فوراً.',
    privacyBadge: 'خزنة مشفرة AES-256-GCM • موافقة صريحة وتحكم بالصلاحيات',
    emergencyLabel: 'طوارئ 112 / 997',
    tabs: {
      overview: 'نظرة عامة عالمية',
      centers50: '50 مركزاً صحياً',
      hospitals: 'المستشفيات العالمية',
      professionals: 'الكوادر الطبية',
      medicines: 'قاعدة الأدوية',
      digitalHospital: 'المستشفى الرقمي',
      healthAi: 'الذكاء الصحي GENVAR',
      bodyMeasure: 'قياسات الجسم',
      healthMap: 'خريطة الصحة العالمية',
      medicalRecords: 'السجل الطبي والخصوصية',
      adminCenter: 'الإدارة الصحية',
    },
    searchPlaceholder: 'ابحث عن مستشفى، عيادة، دواء، طبيب أو مركز...',
  },
  zh: {
    ...BASE_EN,
    backHome: '返回生态主页',
    tagline: '同一世界，同一健康，同一未来。',
    medicalGuardrailBanner:
      '医疗安全提示：GENVAR HEALTH WORLD 仅提供健康科普、机构目录与加密个人健康档案工具，并非医生，不提供诊断或处方。如遇紧急情况，请立即拨打当地急救电话。',
    emergencyLabel: '急救 120 / 112',
    tabs: {
      overview: '全球健康概览',
      centers50: '50大健康中心',
      hospitals: '全球医院网络',
      professionals: '全球医护人员',
      medicines: '全球药物数据库',
      digitalHospital: '数字医院系统',
      healthAi: 'GENVAR 健康 AI',
      bodyMeasure: '体型与BMI测量',
      healthMap: '全球健康地图',
      medicalRecords: '加密病历与隐私',
      adminCenter: '健康管理后台',
    },
    searchPlaceholder: '搜索医院、诊所、药品、医生或50个健康中心...',
  },
  ja: {
    ...BASE_EN,
    backHome: 'エコシステムホーム',
    tagline: '一つの世界。一つの健康。一つの未来。',
    medicalGuardrailBanner:
      '医療安全に関する注意：本サービスは医療教育と認証済み医療ディレクトリを提供するものであり、医師の診察や診断・処方の代替ではありません。緊急時は直ちに119番へ連絡してください。',
    emergencyLabel: '緊急通報 119 / 112',
    tabs: {
      overview: 'グローバル概要',
      centers50: '50の健康センター',
      hospitals: '世界病院ネットワーク',
      professionals: '医療専門家',
      medicines: '医薬品データベース',
      digitalHospital: 'デジタル病院',
      healthAi: 'GENVAR 健康 AI',
      bodyMeasure: 'ボディ計測',
      healthMap: '世界ヘルス地図',
      medicalRecords: '暗号化カルテ・同意',
      adminCenter: '医療管理センター',
    },
    searchPlaceholder: '病院・クリニック・薬・専門医・50センターを検索...',
  },
  ko: {
    ...BASE_EN,
    backHome: '에코시스템 홈',
    tagline: '하나의 세계. 하나의 건강. 하나의 미래.',
    medicalGuardrailBanner:
      '의료 안전 안내: GENVAR HEALTH WORLD는 건강 교육 및 의료 기관 디렉토리를 제공하며 의사의 진단이나 처방을 대체하지 않습니다. 응급 상황 시 즉시 119에 연락하세요.',
    emergencyLabel: '응급 119 / 112',
    tabs: {
      overview: '글로벌 개요',
      centers50: '50개 건강 센터',
      hospitals: '글로벌 병원',
      professionals: '의료 전문가',
      medicines: '의약품 데이터베이스',
      digitalHospital: '디지털 병원',
      healthAi: 'GENVAR 헬스 AI',
      bodyMeasure: '신체 측정',
      healthMap: '글로벌 건강 지도',
      medicalRecords: '암호화 진료기록',
      adminCenter: '보건 행정 센터',
    },
  },
  es: {
    ...BASE_EN,
    backHome: 'Inicio del Ecosistema',
    tagline: 'UN MUNDO. UNA SALUD. UN FUTURO.',
    medicalGuardrailBanner:
      'AVISO DE SEGURIDAD MÉDICA: GENVAR HEALTH WORLD ofrece educación sanitaria, directorios oficiales y bóveda privada cifrada. NO es médico ni emite diagnósticos o recetas. En emergencias llame al 112 / 911.',
    emergencyLabel: 'Emergencias 112 / 911',
    tabs: {
      overview: 'Resumen Global',
      centers50: '50 Centros de Salud',
      hospitals: 'Red Hospitalaria',
      professionals: 'Profesionales Médicos',
      medicines: 'Base de Medicamentos',
      digitalHospital: 'Hospital Digital',
      healthAi: 'IA Salud GENVAR',
      bodyMeasure: 'Medición Corporal',
      healthMap: 'Mapa Global de Salud',
      medicalRecords: 'Historial y Privacidad',
      adminCenter: 'Administración',
    },
  },
  fr: {
    ...BASE_EN,
    backHome: 'Accueil Écosystème',
    tagline: 'UN MONDE. UNE SANTÉ. UN AVENIR.',
    medicalGuardrailBanner:
      'AVIS DE SÉCURITÉ MÉDICALE : GENVAR HEALTH WORLD fournit des informations de santé et un coffre privé chiffré. Ce service ne remplace pas un médecin et ne pose aucun diagnostic. En cas d’urgence, appelez le 112 / 15.',
    emergencyLabel: 'Urgence 112 / 15',
    tabs: {
      overview: 'Vue Globale',
      centers50: '50 Centres Santé',
      hospitals: 'Réseau Hospitalier',
      professionals: 'Professionnels',
      medicines: 'Base Médicaments',
      digitalHospital: 'Hôpital Numérique',
      healthAi: 'IA Santé GENVAR',
      bodyMeasure: 'Mesure Corporelle',
      healthMap: 'Carte Santé Mondiale',
      medicalRecords: 'Dossier & Vie Privée',
      adminCenter: 'Administration',
    },
  },
  de: {
    ...BASE_EN,
    backHome: 'Ökosystem-Startseite',
    tagline: 'EINE WELT. EINE GESUNDHEIT. EINE ZUKUNFT.',
    medicalGuardrailBanner:
      'MEDIZINISCHER SICHERHEITSHINWEIS: GENVAR HEALTH WORLD ersetzt keinen Arzt, stellt keine Diagnosen und verschreibt keine Medikamente. Im Notfall sofort 112 anrufen.',
    emergencyLabel: 'Notruf 112',
    tabs: {
      overview: 'Globale Übersicht',
      centers50: '50 Gesundheitszentren',
      hospitals: 'Krankenhausnetz',
      professionals: 'Fachpersonal',
      medicines: 'Arzneimitteldatenbank',
      digitalHospital: 'Digitales Krankenhaus',
      healthAi: 'GENVAR Gesundheits-KI',
      bodyMeasure: 'Körpermessung',
      healthMap: 'Welt-Gesundheitskarte',
      medicalRecords: 'Patientenakte',
      adminCenter: 'Verwaltung',
    },
  },
  pt: {
    ...BASE_EN,
    backHome: 'Início do Ecossistema',
    tagline: 'UM MUNDO. UMA SAÚDE. UM FUTURO.',
    medicalGuardrailBanner:
      'AVISO MÉDICO: O GENVAR HEALTH WORLD oferece educação em saúde e diretórios oficiais. Não substitui consulta médica nem gera prescrições. Em emergências, ligue para 192 / 112.',
    emergencyLabel: 'Emergência 192 / 112',
    tabs: {
      overview: 'Visão Global',
      centers50: '50 Centros de Saúde',
      hospitals: 'Hospitais Globais',
      professionals: 'Profissionais',
      medicines: 'Base de Medicamentos',
      digitalHospital: 'Hospital Digital',
      healthAi: 'GENVAR Saúde IA',
      bodyMeasure: 'Medição Corporal',
      healthMap: 'Mapa Global de Saúde',
      medicalRecords: 'Prontuário & Privacidade',
      adminCenter: 'Administração',
    },
  },
  hi: {
    ...BASE_EN,
    backHome: 'इकोसिस्टम होम',
    tagline: 'एक विश्व। एक स्वास्थ्य। एक भविष्य।',
    medicalGuardrailBanner:
      'चिकित्सा सुरक्षा सूचना: GENVAR HEALTH WORLD केवल स्वास्थ्य शिक्षा और एन्क्रिप्टेड रिकॉर्ड टूल प्रदान करता है। यह डॉक्टर नहीं है और न ही निदान या नुस्खा देता है। आपातकाल में 112 / 108 पर कॉल करें।',
    emergencyLabel: 'आपातकाल 112 / 108',
    tabs: {
      overview: 'वैश्विक अवलोकन',
      centers50: '50 स्वास्थ्य केंद्र',
      hospitals: 'अस्पताल नेटवर्क',
      professionals: 'चिकित्सा विशेषज्ञ',
      medicines: 'दवा डेटाबेस',
      digitalHospital: 'डिजिटल अस्पताल',
      healthAi: 'GENVAR हेल्थ AI',
      bodyMeasure: 'बॉडी मापन',
      healthMap: 'वैश्विक स्वास्थ्य मानचित्र',
      medicalRecords: 'मेडिकल रिकॉर्ड व गोपनीयता',
      adminCenter: 'स्वास्थ्य प्रशासन',
    },
  },
  bn: {
    ...BASE_EN,
    backHome: 'ইকোসিস্টেম হোম',
    tagline: 'এক বিশ্ব। এক স্বাস্থ্য। এক ভবিষ্যৎ।',
    medicalGuardrailBanner:
      'চিকিৎসা নিরাপত্তা সতর্কতা: GENVAR HEALTH WORLD শুধুমাত্র স্বাস্থ্য শিক্ষা ও এনক্রিপ্টেড ব্যক্তিগত রেকর্ড সুবিধা দেয়; এটি ডাক্তার বা রোগ নির্ণয়ের বিকল্প নয়। জরুরি অবস্থায় ৯৯৯/১১২ নম্বরে কল করুন।',
    emergencyLabel: 'জরুরি ৯৯৯ / ১১২',
    tabs: {
      overview: 'বৈশ্বিক সংক্ষিপ্তসার',
      centers50: '৫০টি স্বাস্থ্য কেন্দ্র',
      hospitals: 'বিশ্ব হাসপাতাল নেটওয়ার্ক',
      professionals: 'চিকিৎসক ও নার্স',
      medicines: 'ওষুধ ডাটাবেস',
      digitalHospital: 'ডিজিটাল হাসপাতাল',
      healthAi: 'GENVAR হেলথ AI',
      bodyMeasure: 'বডি পরিমাপ',
      healthMap: 'বিশ্ব স্বাস্থ্য মানচিত্র',
      medicalRecords: 'মেডিকেল রেকর্ড',
      adminCenter: 'স্বাস্থ্য প্রশাসন',
    },
  },
  ru: {
    ...BASE_EN,
    backHome: 'Главная экосистемы',
    tagline: 'ОДИН МИР. ОДНО ЗДОРОВЬЕ. ОДНО БУДУЩЕЕ.',
    medicalGuardrailBanner:
      'МЕДИЦИНСКОЕ ПРЕДУПРЕЖДЕНИЕ: GENVAR HEALTH WORLD предоставляет справочную информацию и зашифрованное хранилище. Сервис НЕ заменяет врача, не ставит диагнозы и не выписывает рецепты. В экстренных случаях звоните 112 / 103.',
    emergencyLabel: 'Экстренные 112 / 103',
    tabs: {
      overview: 'Мировой обзор',
      centers50: '50 центров здоровья',
      hospitals: 'Сеть больниц',
      professionals: 'Врачи и специалисты',
      medicines: 'База лекарств',
      digitalHospital: 'Цифровая больница',
      healthAi: 'GENVAR Health AI',
      bodyMeasure: 'Измерение тела',
      healthMap: 'Карта здоровья мира',
      medicalRecords: 'Медкарта и приватность',
      adminCenter: 'Администрирование',
    },
  },
};

export function getHealthI18n(code: HealthLanguageCode): HealthI18nBundle {
  return TRANSLATIONS[code] || TRANSLATIONS.id;
}
