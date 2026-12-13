import React, { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Copy,
  Eye,
  EyeOff,
  FileSearch,
  KeyRound,
  Lock,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';

export const PhotoVideoRecoveryChecker: React.FC<{
  onCreateTicket: (summary: string) => void;
}> = ({ onCreateTicket }) => {
  const [deviceType, setDeviceType] = useState<'android' | 'iphone' | 'pc' | 'sdcard'>('android');
  const [storageCondition, setStorageCondition] = useState<'healthy' | 'slow' | 'damaged'>('healthy');
  const [hasBackup, setHasBackup] = useState<'cloud' | 'trash' | 'none'>('trash');
  const [overwritten, setOverwritten] = useState<'no' | 'minimal' | 'heavy'>('no');
  const [elapsed, setElapsed] = useState<'lt7d' | 'lt30d' | 'gt60d'>('lt7d');

  // Transparent feasibility evaluation based strictly on device physics, backup, and overwrite status
  let level: 'Tinggi' | 'Sedang' | 'Terbatas' = 'Sedang';
  let summary = '';
  const recommendations: string[] = [];

  if (hasBackup === 'cloud' || hasBackup === 'trash') {
    level = 'Tinggi';
    summary =
      hasBackup === 'trash'
        ? 'Folder Sampah / Baru Dihapus masih berpotensi menyimpan file sebelum masa retensi otomatis habis.'
        : 'Cadangan Cloud resmi (Google Photos / iCloud / OneDrive) memberikan jalur pemulihan paling aman tanpa risiko penimpaan.';
    recommendations.push(
      'Segera periksa folder Sampah / Recently Deleted di aplikasi Galeri, Google Photos, atau iCloud.',
      'Pulihkan langsung ke penyimpanan aman dan hindari menghapus ulang.'
    );
  } else if (storageCondition === 'damaged') {
    level = 'Terbatas';
    summary =
      'Kerusakan fisik pada chip memori atau perangkat tidak dapat dipulihkan secara perangkat lunak dan berisiko memperparah kehilangan data jika dipindai paksa.';
    recommendations.push(
      'Matikan atau lepaskan media penyimpanan yang bermasalah untuk mencegah kerusakan sektor lebih lanjut.',
      'Jangan memformat ulang atau mencoba aplikasi pemulihan tidak terpercaya.'
    );
  } else if (overwritten === 'heavy' || elapsed === 'gt60d') {
    level = 'Terbatas';
    summary =
      'Penggunaan perangkat yang intensif setelah penghapusan atau waktu yang lama meningkatkan kemungkinan sektor penyimpanan telah tertimpa data baru.';
    recommendations.push(
      'Periksa apakah sinkronisasi akun Google/Apple ID lama masih menyimpan salinan tersembunyi.',
      'Jika data sudah tertimpa (overwritten), pemulihan penuh umumnya tidak lagi memungkinkan.'
    );
  } else if (overwritten === 'no' && elapsed === 'lt7d') {
    level = 'Tinggi';
    summary =
      'Perangkat dalam kondisi baik dan belum banyak penulisan data baru. Hentikan aktivitas perekaman atau unduhan besar segera.';
    recommendations.push(
      'Aktifkan mode hemat penulisan data (hindari merekam video atau menginstal aplikasi baru).',
      deviceType === 'sdcard' || deviceType === 'pc'
        ? 'Lepas SD Card/flashdisk dengan aman dan lakukan pencadangan sektor hanya ke drive terpisah.'
        : 'Periksa arsip pesan (WhatsApp Media / Telegram) tempat foto/video mungkin pernah terkirim.'
    );
  } else {
    level = 'Sedang';
    summary =
      'Peluang pemulihan bergantung pada seberapa banyak sektor penyimpanan yang masih utuh dan riwayat sinkronisasi akun.';
    recommendations.push(
      'Cek riwayat cadangan Google Drive, Samsung/Xiaomi Cloud, iCloud, atau komputer yang pernah terhubung.',
      'Hentikan penghapusan/penambahan file sebelum pemeriksaan lebih lanjut.'
    );
  }

  return (
    <div className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-5 space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-800">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-blue-600/20 border border-blue-500/40 flex items-center justify-center shrink-0">
            <FileSearch className="w-5 h-5 text-blue-400" />
          </div>
          <div>
            <h3 className="text-base font-bold font-display text-white">
              Pemeriksa Peluang Pemulihan Foto, Video & File
            </h3>
            <p className="text-xs text-slate-300 mt-0.5">
              Evaluasi transparan berdasarkan kondisi perangkat, media penyimpanan, backup, dan status penimpaan data.
            </p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
        <label className="space-y-1.5">
          <span className="font-semibold text-slate-200 block">Perangkat / Media</span>
          <select
            value={deviceType}
            onChange={(e) => setDeviceType(e.target.value as typeof deviceType)}
            className="w-full rounded-xl border border-slate-700 bg-[#050B18] px-3 py-2.5 text-white focus:border-blue-500 focus:outline-none"
          >
            <option value="android">Smartphone Android</option>
            <option value="iphone">iPhone / iPad (iOS)</option>
            <option value="pc">Komputer / Laptop (Windows/Mac)</option>
            <option value="sdcard">Flashdisk / Kartu Memori SD</option>
          </select>
        </label>

        <label className="space-y-1.5">
          <span className="font-semibold text-slate-200 block">Ketersediaan Backup / Sampah</span>
          <select
            value={hasBackup}
            onChange={(e) => setHasBackup(e.target.value as typeof hasBackup)}
            className="w-full rounded-xl border border-slate-700 bg-[#050B18] px-3 py-2.5 text-white focus:border-blue-500 focus:outline-none"
          >
            <option value="trash">Masih ada di Folder Sampah / Baru Dihapus</option>
            <option value="cloud">Ada Backup Google Photos / iCloud / Drive</option>
            <option value="none">Tidak ada di Sampah maupun Backup</option>
          </select>
        </label>

        <label className="space-y-1.5">
          <span className="font-semibold text-slate-200 block">Kondisi Penyimpanan</span>
          <select
            value={storageCondition}
            onChange={(e) => setStorageCondition(e.target.value as typeof storageCondition)}
            className="w-full rounded-xl border border-slate-700 bg-[#050B18] px-3 py-2.5 text-white focus:border-blue-500 focus:outline-none"
          >
            <option value="healthy">Normal & Terbaca Baik</option>
            <option value="slow">Sering Penuh / Lambat</option>
            <option value="damaged">Rusak Fisik / Tidak Terdeteksi / Bootloop</option>
          </select>
        </label>

        <label className="space-y-1.5">
          <span className="font-semibold text-slate-200 block">Aktivitas Penulisan Data Baru</span>
          <select
            value={overwritten}
            onChange={(e) => setOverwritten(e.target.value as typeof overwritten)}
            className="w-full rounded-xl border border-slate-700 bg-[#050B18] px-3 py-2.5 text-white focus:border-blue-500 focus:outline-none"
          >
            <option value="no">Belum dipakai foto/video/unduh besar lagi</option>
            <option value="minimal">Pemakaian ringan (chat/browsing)</option>
            <option value="heavy">Sudah rekam video/isi file penuh/reset pabrik</option>
          </select>
        </label>

        <label className="space-y-1.5">
          <span className="font-semibold text-slate-200 block">Perkiraan Waktu Terhapus</span>
          <select
            value={elapsed}
            onChange={(e) => setElapsed(e.target.value as typeof elapsed)}
            className="w-full rounded-xl border border-slate-700 bg-[#050B18] px-3 py-2.5 text-white focus:border-blue-500 focus:outline-none"
          >
            <option value="lt7d">Kurang dari 7 hari</option>
            <option value="lt30d">7 – 30 hari</option>
            <option value="gt60d">Lebih dari 60 hari</option>
          </select>
        </label>
      </div>

      <div className="rounded-xl border border-slate-700 bg-[#050B18] p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-semibold text-slate-300">
            Indikasi Peluang Pemulihan:{' '}
            <strong
              className={
                level === 'Tinggi'
                  ? 'text-emerald-400'
                  : level === 'Sedang'
                  ? 'text-blue-400'
                  : 'text-amber-400'
              }
            >
              {level}
            </strong>
          </span>
          <button
            type="button"
            onClick={() =>
              onCreateTicket(
                `Evaluasi Pemulihan (${deviceType.toUpperCase()}): Peluang ${level} — Backup=${hasBackup}, Kondisi=${storageCondition}, Penimpaan=${overwritten}`
              )
            }
            className="rounded-lg bg-blue-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-500 transition-colors cursor-pointer whitespace-nowrap"
          >
            Ajukan Konsultasi Pemeriksaan
          </button>
        </div>
        <p className="text-xs text-slate-200 leading-relaxed">{summary}</p>
        <ul className="space-y-1.5 text-xs text-slate-300 list-disc list-inside">
          {recommendations.map((rec, i) => (
            <li key={i}>{rec}</li>
          ))}
        </ul>
        <p className="text-[11px] text-slate-400 pt-2 border-t border-slate-800">
          Catatan Transparansi: Peluang pemulihan file bergantung sepenuhnya pada kondisi fisik perangkat, teknologi penyimpanan (TRIM/enkripsi SSD/flash), ketersediaan backup, dan apakah blok data telah tertimpa oleh file baru.
        </p>
      </div>
    </div>
  );
};

export const PasswordStrengthWorkshop: React.FC = () => {
  const [length, setLength] = useState(16);
  const [includeSymbols, setIncludeSymbols] = useState(true);
  const [generated, setGenerated] = useState('');
  const [showPwd, setShowPwd] = useState(true);
  const [copied, setCopied] = useState(false);

  const generateLocalPassword = () => {
    const lower = 'abcdefghijkmnopqrstuvwxyz';
    const upper = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
    const digits = '23456789';
    const symbols = '!@#$%^&*()-_=+[]{}';
    const charset = lower + upper + digits + (includeSymbols ? symbols : '');

    const array = new Uint32Array(length);
    window.crypto.getRandomValues(array);
    let out = '';
    for (let i = 0; i < length; i++) {
      out += charset[array[i] % charset.length];
    }
    setGenerated(out);
    setCopied(false);
  };

  const handleCopy = async () => {
    if (!generated) return;
    await navigator.clipboard.writeText(generated);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-5 space-y-4">
      <div className="flex items-start gap-3 pb-3 border-b border-slate-800">
        <div className="w-10 h-10 rounded-xl bg-blue-600/20 border border-blue-500/40 flex items-center justify-center shrink-0">
          <KeyRound className="w-5 h-5 text-blue-400" />
        </div>
        <div>
          <h3 className="text-base font-bold font-display text-white">
            Generator Kata Sandi Kuat Lokal (Client-Side Cryptography)
          </h3>
          <p className="text-xs text-slate-300 mt-0.5">
            Dibuat langsung di peramban Anda menggunakan <span className="font-mono">crypto.getRandomValues</span> dan tidak pernah dikirim atau disimpan ke server GENVAR RECOVERY.
          </p>
        </div>
      </div>

      <div className="rounded-xl border border-amber-500/40 bg-amber-950/30 p-3.5 flex items-start gap-2.5 text-xs text-amber-200">
        <ShieldAlert className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
        <span>
          <strong>Aturan Keamanan Wajib:</strong> Jangan pernah memasukkan kata sandi lama, kata sandi aktif, kode OTP, atau recovery code akun Anda ke formulir mana pun di GENVAR RECOVERY.
        </span>
      </div>

      <div className="flex flex-wrap items-center gap-4 text-xs">
        <label className="flex items-center gap-2 text-slate-200">
          <span>Panjang Karakter:</span>
          <input
            type="range"
            min={12}
            max={32}
            value={length}
            onChange={(e) => setLength(Number(e.target.value))}
            className="accent-blue-500"
          />
          <span className="font-mono-tabular font-bold text-white w-6">{length}</span>
        </label>

        <label className="flex items-center gap-2 text-slate-200 cursor-pointer">
          <input
            type="checkbox"
            checked={includeSymbols}
            onChange={(e) => setIncludeSymbols(e.target.checked)}
            className="rounded accent-blue-500"
          />
          <span>Sertakan Simbol Keamanan</span>
        </label>

        <button
          type="button"
          onClick={generateLocalPassword}
          className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-500 transition-colors cursor-pointer whitespace-nowrap"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          Buat Sandi Kuat Baru
        </button>
      </div>

      {generated && (
        <div className="flex items-center gap-2 rounded-xl border border-slate-700 bg-[#050B18] p-3">
          <input
            type={showPwd ? 'text' : 'password'}
            readOnly
            value={generated}
            className="flex-1 bg-transparent font-mono-tabular text-sm text-white focus:outline-none"
          />
          <button
            type="button"
            onClick={() => setShowPwd((v) => !v)}
            className="p-2 rounded-lg text-slate-300 hover:text-white hover:bg-slate-800 cursor-pointer"
            aria-label="Tampilkan atau sembunyikan kata sandi"
          >
            {showPwd ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
          </button>
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-800 cursor-pointer whitespace-nowrap"
          >
            <Copy className="w-3.5 h-3.5" />
            {copied ? 'Disalin' : 'Salin'}
          </button>
        </div>
      )}
    </div>
  );
};

const SECURITY_CHECKLIST_ITEMS = [
  {
    id: '2fa_email',
    title: 'Verifikasi 2 Langkah (2FA) Aktif di Email Utama',
    desc: 'Gunakan Authenticator App atau Passkey selain SMS agar email tidak mudah diambil alih.',
  },
  {
    id: 'wa_pin',
    title: 'PIN Verifikasi Dua Langkah WhatsApp Aktif (6 Digit)',
    desc: 'Mencegah registrasi ulang nomor WhatsApp di perangkat lain meskipun OTP SMS bocor.',
  },
  {
    id: 'recovery_info',
    title: 'Nomor & Email Pemulihan Masih Aktif & Terupdate',
    desc: 'Pastikan nomor HP lama yang sudah hangus segera diganti di pengaturan akun Google/Microsoft.',
  },
  {
    id: 'unique_passwords',
    title: 'Kata Sandi Berbeda untuk Setiap Akun Penting',
    desc: 'Hindari memakai satu sandi yang sama untuk Gmail, WhatsApp Web, media sosial, dan perbankan.',
  },
  {
    id: 'device_lock',
    title: 'Kunci Layar Biometrik/PIN & Enkripsi Perangkat Aktif',
    desc: 'Lindungi HP dan laptop dengan PIN minimal 6 digit dan fitur Find My Device / Find My iPhone.',
  },
  {
    id: 'backup_cloud',
    title: 'Pencadangan Berkala Foto, Kontak & Chat Aktif',
    desc: 'Cadangkan foto ke Google Photos/iCloud dan chat WhatsApp secara berkala.',
  },
];

const PHISHING_EXAMPLES = [
  {
    id: 'ph1',
    channel: 'SMS / WhatsApp Palsu',
    sample: '"Akun WhatsApp Anda akan dinonaktifkan dalam 2 jam. Klik bit.ly/wa-verif-id dan kirim kode 6 digit SMS ke admin."',
    redFlags: [
      'Menggunakan tautan pemendek (bit.ly) bukan domain resmi whatsapp.com',
      'Menciptakan rasa panik dengan ancaman waktu 2 jam',
      'Meminta kode OTP 6 digit — WhatsApp resmi TIDAK PERNAH meminta kode Anda',
    ],
  },
  {
    id: 'ph2',
    channel: 'Email Palsu Mengaku Google',
    sample: 'Pengirim: security-alert@google-verify-support.com · "Login mencurigakan terdeteksi, verifikasi sandi lama Anda di sini."',
    redFlags: [
      'Domain pengirim bukan @google.com atau @accounts.google.com',
      'Meminta mengetikkan kata sandi lama di halaman pihak ketiga',
      'Periksa aktivitas resmi langsung melalui myaccount.google.com/security-checkup',
    ],
  },
];

export const DigitalSecurityWorkshop: React.FC = () => {
  const [checkedIds, setCheckedIds] = useState<string[]>(['device_lock']);

  const toggleItem = (id: string) => {
    setCheckedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  return (
    <div className="space-y-5">
      <div className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-800">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-blue-600/20 border border-blue-500/40 flex items-center justify-center shrink-0">
              <ShieldCheck className="w-5 h-5 text-blue-400" />
            </div>
            <div>
              <h3 className="text-base font-bold font-display text-white">
                Pemeriksaan Keamanan Dasar Mandiri
              </h3>
              <p className="text-xs text-slate-300 mt-0.5">
                Tandai perlindungan yang sudah aktif di akun dan perangkat Anda ({checkedIds.length}/{SECURITY_CHECKLIST_ITEMS.length} terpenuhi).
              </p>
            </div>
          </div>
          <span className="text-xs font-mono-tabular font-semibold text-blue-300">
            {checkedIds.length === SECURITY_CHECKLIST_ITEMS.length
              ? 'Semua Checklist Dasar Terpenuhi'
              : `${SECURITY_CHECKLIST_ITEMS.length - checkedIds.length} Langkah Disarankan`}
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {SECURITY_CHECKLIST_ITEMS.map((item) => {
            const checked = checkedIds.includes(item.id);
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => toggleItem(item.id)}
                className={`text-left rounded-xl border p-3.5 transition-colors cursor-pointer flex items-start gap-3 ${
                  checked
                    ? 'border-blue-500/60 bg-blue-950/30'
                    : 'border-slate-800 bg-[#050B18] hover:border-slate-700'
                }`}
              >
                <div
                  className={`w-5 h-5 rounded-md border flex items-center justify-center shrink-0 mt-0.5 ${
                    checked
                      ? 'bg-blue-600 border-blue-500 text-white'
                      : 'border-slate-600 text-transparent'
                  }`}
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                </div>
                <div>
                  <p className="text-xs font-semibold text-white">{item.title}</p>
                  <p className="text-[11px] text-slate-400 mt-1 leading-relaxed">{item.desc}</p>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      <div className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-5 space-y-4">
        <div className="flex items-center gap-2.5">
          <Lock className="w-5 h-5 text-blue-400" />
          <h3 className="text-base font-bold font-display text-white">
            Edukasi Mengenali Tanda Bahaya Phishing & Penipuan OTP
          </h3>
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {PHISHING_EXAMPLES.map((ex) => (
            <div
              key={ex.id}
              className="rounded-xl border border-slate-800 bg-[#050B18] p-4 space-y-2.5"
            >
              <p className="text-xs font-bold text-amber-300 flex items-center gap-1.5">
                <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                Contoh Modus: {ex.channel}
              </p>
              <p className="text-xs font-mono text-slate-200 bg-slate-900/90 rounded-lg p-2.5 border border-slate-800">
                {ex.sample}
              </p>
              <ul className="space-y-1 text-[11px] text-slate-300 list-disc list-inside">
                {ex.redFlags.map((rf, idx) => (
                  <li key={idx}>{rf}</li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
