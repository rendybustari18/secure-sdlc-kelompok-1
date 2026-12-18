# Ditekel Mesi – Pemesanan Dealer & Pelacakan Pengiriman

Aplikasi latihan **Secure SDLC & Secure Coding – Kelompok 2**. Dealer memesan produk simulasi, Admin Penjualan mengonfirmasi atau menolak, Petugas Gudang mengemas, mengirim dengan nomor resi, dan menandai diterima. Dealer melacak status & history order miliknya.

> Semua data fiktif. Login memakai nomor HP + OTP **simulasi** (tanpa SMS). Acuan: *Dokumen Kebutuhan & Business Flow* (Nanang) dan *Keamanan Aplikasi* (Agung).

## Stack
- **Next.js 15** (App Router, Server Components, Server Actions) – di-deploy ke **Vercel**
- **Supabase (PostgreSQL)** – tabel di schema privat `dealertrack`, logika bisnis & keamanan di fungsi `public.dt_*`

## Arsitektur keamanan singkat
| Lapisan | Kontrol |
| --- | --- |
| Browser → Next.js (TB1) | Server Actions (cek Origin/CSRF), cookie sesi `HttpOnly` + `SameSite=Lax` + `Secure`, security header (CSP, X-Frame-Options DENY, nosniff, Referrer-Policy, HSTS) |
| Next.js → Supabase (TB2) | Hanya memanggil RPC `dt_*`. Setiap RPC menolak bila `APP_RPC_SECRET` (hanya di server Vercel) salah. Tabel tidak bisa diakses langsung oleh `anon` (schema privat, RLS aktif, semua grant dicabut) |
| Batas role (TB3) | Layout per role + setiap RPC mengecek role & kepemilikan order dari sesi (anti-IDOR), aturan transisi status di database |
| Dev ↔ Prod (TB4) | Panel Simulasi OTP hanya aktif bila `APP_ENV=development` **dan** `OTP_SIMULATION=true` (+ saklar `otp_simulation` di database); selain itu `/simulasi-otp` = 404 |

OTP: 6 digit dari `gen_random_bytes`, disimpan sebagai HMAC, berlaku 3 menit, sekali pakai, maks 5 percobaan, jeda 60 detik, maks 3 OTP/nomor/15 menit, maks 10 OTP/IP/jam, kunci 15 menit setelah 3 OTP gagal. Audit log & history status append-only (trigger menolak UPDATE/DELETE).

## Akun demo (fiktif)
| Role | Nama | Nomor HP |
| --- | --- | --- |
| Dealer | Budi Dealer (CV Maju Jaya Fiktif) | 081100000101 |
| Dealer | Sari Dealer (UD Sentosa Fiktif) | 081100000102 |
| Admin Penjualan | Admin Satu / Admin Dua | 081100000201 / 081100000202 |
| Petugas Gudang | Gudang Satu / Gudang Dua | 081100000301 / 081100000302 |
| Dealer nonaktif (uji negatif) | Dealer Nonaktif | 081100000199 |

Cara login: masukkan nomor → **Kirim OTP** → buka **Panel Simulasi OTP** → masukkan kode.

## Menjalankan lokal
1. `npm install`
2. Terapkan migrasi di `supabase/migrations/` ke project Supabase (urut nama file).
3. Buat secret acak, simpan hash SHA-256-nya:
   `update dealertrack.config set value = '<sha256 hex dari secret>' where key = 'rpc_secret_hash';`
4. Salin `.env.example` → `.env.local`, isi `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, `APP_RPC_SECRET`, dan untuk latihan `APP_ENV=development`, `OTP_SIMULATION=true`.
5. `npm run dev` → http://localhost:3000

## Struktur
```
app/            halaman per role (dealer, admin, gudang), login, simulasi-otp, server actions
components/     UI (Shell, OrderTable, OrderDetail, Cart, Filters, ...)
lib/            rpc.js (satu-satunya akses DB), session.js, format.js (pesan MSG-xx)
supabase/       migrasi SQL: skema, fungsi keamanan, data demo
.semgrep.yml    rule SAST khusus proyek
```

## SAST
```
semgrep scan --config p/javascript --config p/nextjs --config p/secrets --config .semgrep.yml
npm audit --omit=dev
```
Hasil & triage dicatat di dokumen Keamanan Aplikasi bagian 7.
# secure-sdlc-kelompok-1
