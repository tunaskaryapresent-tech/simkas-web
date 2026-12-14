# SIMKAS — Sistem Informasi Manajemen Kas (KPU Kabupaten Sukabumi)

Aplikasi web manajemen kas, anggaran DIPA/RKB, Ganti Uang Persediaan (GUP), Dana Hibah (SP2HL/SPHL), pembukuan, dan pelaporan keuangan satuan kerja berbasis **Next.js (App Router)**, **TypeScript**, **Tailwind CSS**, **Prisma ORM**, dan **PostgreSQL**.

Dimigrasi penuh dari Google Apps Script + Google Sheets ke arsitektur modern serverless yang siap dijalankan di **Vercel** dan **Neon / Vercel Postgres**.

## Fitur Utama

- **Dashboard Eksekutif**: Ringkasan pagu & realisasi **APBN** vs **Hibah**, pemisahan program PMK (**076.01.WA Dukungan Manajemen** & **076.01.CQ Penyelenggaraan Pemilu**), grafik Chart.js, saldo rekening, dan aktivitas transaksi terakhir.
- **Master Data**: Identitas Satker, Tahun Anggaran (termasuk konfigurasi *Batas Sekali GU*), Sumber Dana, Kegiatan & Program, Rekening Bank, Penyedia, Referensi PMK, dan Impor CSV.
- **Manajemen Anggaran (DIPA & RKB)**: CRUD pagu awal, revisi pagu dengan riwayat koreksi, monitoring sisa pagu & persentase per program/sumber dana, serta impor RKB dari tabel Excel/PDF.
- **Transaksi Kas & Validasi PMK**:
  - Pencatatan Kas Masuk & Kas Keluar dengan penomoran BKU otomatis.
  - Validasi aturan PMK (anti-duplikasi BKU, validasi periode tertutup, pemisahan rekening APBN vs Hibah, validasi akun & program WA/CQ pada DIPA, mekanisme UP/GUP vs LS/TUP vs SP2HL).
  - Kalkulasi pajak otomatis (PMK 59/PMK.03/2022: PPN 11%, PPh 21, PPh 22, PPh 23, PPh 4(2)).
  - Alur verifikasi berjenjang (Draft → Menunggu Verifikasi → Terverifikasi) dan upload dokumen bukti langsung ke PostgreSQL.
- **Ganti Uang Persediaan (GU)**: Pembuatan siklus GUP, pengelompokan transaksi APBN, pengesahan SAKTI & buka siklus berikutnya otomatis, serta ekspor CSV/Excel.
- **Penggunaan Dana Hibah (SP2HL / SPHL)**: Pencatatan belanja hibah, pengajuan batch SP2HL, pemantauan status pengesahan, dan saldo rekening hibah.
- **Manajemen Rekening & Rekonsiliasi**: Saldo real-time per rekening, catatan mutasi bank, rekonsiliasi, dan kunci/buka periode akuntansi oleh Administrator.
- **Pembukuan & Laporan Keuangan**: Buku Kas Umum (BKU), Buku Pembantu Pajak, Jurnal Umum, Buku Besar, LRA, Laporan per Program WA/CQ, Posisi Kas, ekspor CSV, dan cetak PDF.
- **Manajemen Pengguna & Audit Trail**: Autentikasi berbasis JWT HttpOnly Cookie + bcrypt, reset kata sandi OTP, RBAC (Administrator, Bendahara, Verifikator, Operator, Pimpinan), riwayat login, riwayat koreksi, dan audit log.

## Teknologi

- **Framework**: Next.js 15 (App Router, TypeScript)
- **Styling**: Tailwind CSS + Lucide Icons + Chart.js
- **Database**: PostgreSQL (Neon / Vercel Postgres / Supabase / PostgreSQL Lokal)
- **ORM**: Prisma 6
- **Auth**: `bcryptjs` + `jose` (JWT HttpOnly Cookie)

## Menjalankan Secara Lokal

1. **Clone repositori & instal dependensi**
   ```bash
   git clone https://github.com/<username>/simkas-web.git
   cd simkas-web
   npm install
   ```

2. **Konfigurasi Environment Variables**
   Salin `.env.example` menjadi `.env` dan isi kredensial PostgreSQL serta `JWT_SECRET`:
   ```bash
   cp .env.example .env
   ```

3. **Sinkronisasi skema database & seed awal (RKB TA 2027)**
   ```bash
   npm run db:push
   npm run db:seed
   ```

4. **Jalankan server pengembangan**
   ```bash
   npm run dev
   ```
   Buka `http://localhost:3000`.

### Akun Default Setelah Seed
- **Administrator**: `admin@kpu.sukabumi.go.id` / `admin123` *(segera ubah kata sandi setelah login pertama)*
- **Bendahara**: `bendahara@kpu.sukabumi.go.id` / `admin123`

## Deploy ke Vercel

1. Hubungkan repositori `simkas-web` ke dashboard Vercel.
2. Tambahkan integrasi database **Neon Postgres** (atau PostgreSQL lain) melalui Vercel Marketplace.
3. Pastikan Environment Variables berikut sudah terpasang di Vercel:
   - `DATABASE_URL`
   - `DIRECT_URL`
   - `JWT_SECRET`
4. Setelah deploy pertama, jalankan sinkronisasi skema database sekali (`npx prisma db push`), lalu database akan otomatis ter-seed saat aplikasi pertama kali diakses.

## Lisensi

Dirilis di bawah lisensi [MIT](./LICENSE).
