# Panduan Deployment Produksi PT GENVAR WORLD & GENVAR CONNECT (Supabase + HTTPS Permanen)

Dokumen ini mencakup arsitektur deployment menggunakan **Supabase PostgreSQL (`genvar-connect-db` / `zdhhhbfgmsjjkxrmyhme`, Singapore)** tanpa ketergantungan Cloud SQL.

---

## 1. Persiapan Database Supabase (`zdhhhbfgmsjjkxrmyhme`)
1. Buka Dashboard Supabase project **genvar-connect-db** (`https://supabase.com/dashboard/project/zdhhhbfgmsjjkxrmyhme`).
2. Masuk ke **SQL Editor**, salin seluruh isi file **`supabase/migrations/20261118_001_genvar_supabase_rls.sql`**, lalu klik **Run**.
   * Script bersifat idempoten & aman dijalankan ulang tanpa menghapus data.
   * Otomatis membuat/memperbarui 27 tabel ekosistem dan mengaktifkan **Row Level Security (RLS)** di semua tabel.
3. Klik tombol **Connect** di bagian atas Dashboard Supabase → tab **Session pooler** (port `5432`, kompatibel penuh IPv4 untuk Node.js/Cloud Run/Render/Railway):
   * Salin URI format: `postgresql://postgres.zdhhhbfgmsjjkxrmyhme:[PASSWORD_DB_ANDA]@aws-0-ap-southeast-1.pooler.supabase.com:5432/postgres`
   * Simpan hanya di Environment Variables / Secrets server (`DATABASE_URL`), **jangan pernah** di frontend.

---

## 2. Opsi Deployment HTTPS Permanen

### Opsi A — Google Cloud Run (Recommended untuk Webhook Real-time, 0 Cold-Sleep jika Min-Instances >= 1 atau cepat bangun)
* **Catatan Biaya:** Google Cloud Run memiliki kuota gratis bulanan (2 juta request/bulan), tetapi **memerlukan akun Google Cloud Billing aktif** untuk aktivasi.
* Jalankan `./deploy-cloudrun.sh` di Google Cloud Shell (region default `asia-southeast1` Singapore agar se-region dengan Supabase!).

### Opsi B — Alternatif Hosting Container (`Dockerfile` Sudah Siap Tanpa Cloud SQL)
Karena backend kini terhubung langsung ke Supabase via `DATABASE_URL` (`pg` + TLS), Anda dapat men-deploy `Dockerfile` yang sama ke platform lain:

1. **Koyeb / Fly.io (Free Tier / Hobby):**
   * Mendukung `Dockerfile` Node 22 (`PORT=3000`) dan terhubung keluar ke Supabase Session Pooler.
   * **Batasan Gratis:** Instance gratis dapat mengalami *sleep/scale-to-zero* atau batas RAM (256MB–512MB) yang memperlambat cold start webhook.
2. **Render Web Service (Free Tier):**
   * Hubungkan repo GitHub → pilih Environment **Docker** → isi Environment Variables (`NODE_ENV=production`, `DATABASE_URL`, `CONNECT_SESSION_SECRET`, `APP_URL`, `NOMERIN_API_KEY`, `NOMERIN_WEBHOOK_SECRET`).
   * **Batasan Gratis Penting:** Render Free Tier **otomatis tidur (spin down) setelah 15 menit tanpa trafik**, dan butuh **30–60 detik** untuk bangun. Pengiriman webhook Nomerin (`POST /webhook/nomerin`) atau SMS Forwarder bisa mengalami *timeout* saat server sedang tidur. Untuk produksi 24/7 stabil, gunakan paket berbayar (~$7/bulan) atau VPS.
3. **Railway / VPS (Docker):**
   * Tidak ada batasan tidur pada VPS atau Railway berbayar ($5 credit trial terbatas, setelah itu berbayar sesuai pemakaian).

---

## 3. Pengaturan Aplikasi Android SMS Forwarder
Setelah server produksi memiliki domain HTTPS permanen (`https://<domain-produksi-anda>`):
* **URL Endpoint:** `https://<domain-produksi-anda>/api/connect/webhook/otp-inbound`
* **Method:** `POST`
* **Format:** `application/json` (atau `application/x-www-form-urlencoded`)
* **Auth Token:** `token` di body JSON, atau header `x-genvar-otp-token`, atau `Authorization: Bearer <token>`
* **Contoh Body JSON:**
  ```json
  {
    "token": "<TOKEN_PRIBADI_DARI_MENU_BUAT_NOKOS_SENDIRI>",
    "phoneNumber": "<NOMOR_SIM_DI_HP_ANDA>",
    "sender": "<VARIABEL_PENGIRIM_SMS>",
    "message": "<VARIABEL_ISI_SMS>"
  }
  ```

---

## 4. Pengaturan Webhook Resmi Nomerin
Daftarkan salah satu URL berikut di Dashboard Nomerin setelah deployment produksi aktif:
* Utama: `https://<domain-produksi-anda>/webhook/nomerin`
* Alias: `https://<domain-produksi-anda>/api/connect/webhook/nomerin`
