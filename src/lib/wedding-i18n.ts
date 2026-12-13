export interface WeddingTranslationBundle {
  code: string;
  label: string;
  rtl?: boolean;
  strings: {
    slogan: string;
    openInvitation: string;
    createInvitation: string;
    bookService: string;
    coupleTitle: string;
    akadNikah: string;
    reception: string;
    days: string;
    hours: string;
    minutes: string;
    seconds: string;
    rsvpNow: string;
    guestbook: string;
    digitalGift: string;
    viewLocation: string;
    musicPlaying: string;
    musicPaused: string;
    slideHint: string;
  };
}

export const BUILTIN_WEDDING_LANGUAGES: WeddingTranslationBundle[] = [
  {
    code: 'id',
    label: 'Indonesia (ID)',
    strings: {
      slogan: 'YOUR LOVE, YOUR STORY, YOUR FOREVER.',
      openInvitation: 'Buka Undangan',
      createInvitation: 'Buat Undangan Digital',
      bookService: 'Pesan Layanan WO',
      coupleTitle: 'Mempelai Berbahagia',
      akadNikah: 'Akad Nikah',
      reception: 'Resepsi Pernikahan',
      days: 'Hari',
      hours: 'Jam',
      minutes: 'Menit',
      seconds: 'Detik',
      rsvpNow: 'Konfirmasi Kehadiran (RSVP)',
      guestbook: 'Ucapan & Doa Restu',
      digitalGift: 'Amplop Digital',
      viewLocation: 'Lihat Lokasi Google Maps',
      musicPlaying: 'Musik Romantis Aktif',
      musicPaused: 'Putar Musik Romantis',
      slideHint: 'Geser Kanan / Kiri untuk Melihat Halaman',
    },
  },
  {
    code: 'en',
    label: 'English (EN)',
    strings: {
      slogan: 'YOUR LOVE, YOUR STORY, YOUR FOREVER.',
      openInvitation: 'Open Invitation',
      createInvitation: 'Create Invitation',
      bookService: 'Book Wedding Service',
      coupleTitle: 'The Happy Couple',
      akadNikah: 'Ceremony / Vows',
      reception: 'Wedding Reception',
      days: 'Days',
      hours: 'Hours',
      minutes: 'Mins',
      seconds: 'Secs',
      rsvpNow: 'Kindly RSVP',
      guestbook: 'Wishes & Prayers',
      digitalGift: 'Digital Gift',
      viewLocation: 'View Google Maps Location',
      musicPlaying: 'Romantic Music Playing',
      musicPaused: 'Play Romantic Music',
      slideHint: 'Swipe Left / Right to Browse Pages',
    },
  },
  {
    code: 'ar',
    label: 'العربية (AR)',
    rtl: true,
    strings: {
      slogan: 'حبكما، قصتكما، للأبد.',
      openInvitation: 'افتح الدعوة',
      createInvitation: 'إنشاء دعوة رقمية',
      bookService: 'حجز خدمات الزفاف',
      coupleTitle: 'العروسان السعيدان',
      akadNikah: 'عقد القران',
      reception: 'حفل الاستقبال',
      days: 'أيام',
      hours: 'ساعات',
      minutes: 'دقائق',
      seconds: 'ثوان',
      rsvpNow: 'تأكيد الحضور',
      guestbook: 'التهاني والدعوات',
      digitalGift: 'هدية رقمية',
      viewLocation: 'عرض الموقع على الخريطة',
      musicPlaying: 'الموسيقى الرومانسية قيد التشغيل',
      musicPaused: 'تشغيل الموسيقى',
      slideHint: 'اسحب يمينًا أو يسارًا للتصفح',
    },
  },
  {
    code: 'zh',
    label: '中文 (ZH)',
    strings: {
      slogan: '你们的爱，你们的故事，永恒相伴。',
      openInvitation: '打开请柬',
      createInvitation: '创建数字请柬',
      bookService: '预订婚礼服务',
      coupleTitle: '幸福新人',
      akadNikah: '证婚仪式',
      reception: '婚宴庆典',
      days: '天',
      hours: '时',
      minutes: '分',
      seconds: '秒',
      rsvpNow: '确认出席 (RSVP)',
      guestbook: '祝福留言簿',
      digitalGift: '数字礼金',
      viewLocation: '查看地图位置',
      musicPlaying: '浪漫音乐播放中',
      musicPaused: '播放浪漫音乐',
      slideHint: '左右滑动浏览请柬页面',
    },
  },
  {
    code: 'ja',
    label: '日本語 (JA)',
    strings: {
      slogan: 'ふたりの愛、ふたりの物語、永遠に。',
      openInvitation: '招待状を開く',
      createInvitation: '招待状を作成',
      bookService: 'ウェディング予約',
      coupleTitle: '新郎新婦',
      akadNikah: '挙式セレモニー',
      reception: '披露宴',
      days: '日',
      hours: '時間',
      minutes: '分',
      seconds: '秒',
      rsvpNow: 'ご出欠の回答 (RSVP)',
      guestbook: 'お祝いメッセージ',
      digitalGift: 'デジタルご祝儀',
      viewLocation: 'Googleマップで見る',
      musicPlaying: '音楽再生中',
      musicPaused: '音楽を再生',
      slideHint: '左右にスワイプしてページ切替',
    },
  },
  {
    code: 'ko',
    label: '한국어 (KO)',
    strings: {
      slogan: '우리의 사랑, 우리의 이야기, 영원히.',
      openInvitation: '청첩장 열기',
      createInvitation: '청첩장 만들기',
      bookService: '웨딩 서비스 예약',
      coupleTitle: '신랑 & 신부',
      akadNikah: '결혼 예식',
      reception: '피로연',
      days: '일',
      hours: '시간',
      minutes: '분',
      seconds: '초',
      rsvpNow: '참석 여부 알리기',
      guestbook: '축하 메시지',
      digitalGift: '디지털 축의금',
      viewLocation: '지도에서 위치 보기',
      musicPlaying: '로맨틱 음악 재생 중',
      musicPaused: '음악 재생',
      slideHint: '좌우로 슬라이드하여 보기',
    },
  },
  {
    code: 'fr',
    label: 'Français (FR)',
    strings: {
      slogan: 'VOTRE AMOUR, VOTRE HISTOIRE, POUR TOUJOURS.',
      openInvitation: 'Ouvrir l’Invitation',
      createInvitation: 'Créer une Invitation',
      bookService: 'Réserver un Prestataire',
      coupleTitle: 'Les Mariés',
      akadNikah: 'Cérémonie',
      reception: 'Réception',
      days: 'Jours',
      hours: 'Heures',
      minutes: 'Min',
      seconds: 'Sec',
      rsvpNow: 'Confirmer votre Présence',
      guestbook: 'Livre d’Or',
      digitalGift: 'Cadeau Digital',
      viewLocation: 'Voir sur Google Maps',
      musicPlaying: 'Musique Romantique Active',
      musicPaused: 'Jouer la Musique',
      slideHint: 'Glisser à gauche / droite pour naviguer',
    },
  },
  {
    code: 'es',
    label: 'Español (ES)',
    strings: {
      slogan: 'TU AMOR, TU HISTORIA, TU PARA SIEMPRE.',
      openInvitation: 'Abrir Invitación',
      createInvitation: 'Crear Invitación',
      bookService: 'Reservar Servicio',
      coupleTitle: 'Los Novios',
      akadNikah: 'Ceremonia',
      reception: 'Recepción',
      days: 'Días',
      hours: 'Horas',
      minutes: 'Min',
      seconds: 'Seg',
      rsvpNow: 'Confirmar Asistencia',
      guestbook: 'Libro de Deseos',
      digitalGift: 'Regalo Digital',
      viewLocation: 'Ver en Google Maps',
      musicPlaying: 'Música Romántica Activa',
      musicPaused: 'Reproducir Música',
      slideHint: 'Desliza izquierda / derecha',
    },
  },
  {
    code: 'de',
    label: 'Deutsch (DE)',
    strings: {
      slogan: 'EURE LIEBE, EURE GESCHICHTE, FÜR IMMER.',
      openInvitation: 'Einladung Öffnen',
      createInvitation: 'Einladung Erstellen',
      bookService: 'Service Buchen',
      coupleTitle: 'Das Brautpaar',
      akadNikah: 'Trauung',
      reception: 'Empfang',
      days: 'Tage',
      hours: 'Std',
      minutes: 'Min',
      seconds: 'Sek',
      rsvpNow: 'Zusage Bestätigen',
      guestbook: 'Gästebuch',
      digitalGift: 'Digitales Geschenk',
      viewLocation: 'Auf Google Maps ansehen',
      musicPlaying: 'Romantische Musik läuft',
      musicPaused: 'Musik Abspielen',
      slideHint: 'Nach links / rechts wischen',
    },
  },
];

export const WEDDING_MUSIC_TRACKS = [
  { key: 'romantic_piano_waltz', label: 'Champagne Piano Waltz (Romantis)', tempoMs: 650, notes: [523.25, 659.25, 783.99, 987.77, 783.99, 659.25] },
  { key: 'harp_garden_serenade', label: 'Pasundan Harp Serenade (Lembut)', tempoMs: 580, notes: [440, 554.37, 659.25, 880, 659.25, 554.37] },
  { key: 'islamic_nasheed_calm', label: 'Sakinah Mawaddah Strings (Sakral)', tempoMs: 720, notes: [392, 493.88, 587.33, 783.99, 659.25, 587.33] },
  { key: 'royal_gala_fanfare', label: 'Royal Ballroom Nocturne (Elegan)', tempoMs: 620, notes: [349.23, 440, 523.25, 698.46, 587.33, 523.25] },
] as const;

class RomanticMusicEngine {
  private ctx: AudioContext | null = null;
  private timer: number | null = null;
  private step = 0;
  private playing = false;
  private currentKey = 'romantic_piano_waltz';

  isPlaying() {
    return this.playing;
  }

  getTrackKey() {
    return this.currentKey;
  }

  start(trackKey?: string) {
    if (trackKey) this.currentKey = trackKey;
    if (this.playing) return;
    if (typeof window === 'undefined') return;
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    if (!this.ctx) this.ctx = new AudioCtx();
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    this.playing = true;
    const track = WEDDING_MUSIC_TRACKS.find((t) => t.key === this.currentKey) || WEDDING_MUSIC_TRACKS[0];

    const playNext = () => {
      if (!this.playing || !this.ctx) return;
      const now = this.ctx.currentTime;
      const freq = track.notes[this.step % track.notes.length];
      this.step += 1;

      const osc = this.ctx.createOscillator();
      const subOsc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      subOsc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now);
      subOsc.frequency.setValueAtTime(freq * 0.5, now);

      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(0.055, now + 0.08);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 1.35);

      osc.connect(gain);
      subOsc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      subOsc.start(now);
      osc.stop(now + 1.4);
      subOsc.stop(now + 1.4);
    };

    playNext();
    this.timer = window.setInterval(playNext, track.tempoMs);
  }

  stop() {
    this.playing = false;
    if (this.timer !== null) {
      window.clearInterval(this.timer);
      this.timer = null;
    }
  }

  toggle(trackKey?: string) {
    if (this.playing && (!trackKey || trackKey === this.currentKey)) {
      this.stop();
      return false;
    }
    this.stop();
    this.start(trackKey);
    return true;
  }
}

export const weddingMusicEngine = new RomanticMusicEngine();
