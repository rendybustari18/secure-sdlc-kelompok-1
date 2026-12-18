# Triage SAST – Ditekel Mesi (18 Des 2026)

Tools: Semgrep 1.190.0 (semgrep-rules: javascript, typescript, generic/secrets + `.semgrep.yml`), `npm audit --omit=dev`, Supabase Security Advisor.

| ID | Tool / rule | Lokasi | Severity | Triage | Remediasi | Status setelah rescan |
| --- | --- | --- | --- | --- | --- | --- |
| SAST-01 | npm audit – postcss (GHSA-6g55-p6wh-862q, GHSA-r28c-9q8g-f849, dll.) | postcss 8.4.31 (dependensi next 15.5.31) | High | True positive (dependensi rentan; dipakai saat build untuk CSS milik sendiri) | `overrides.postcss = 8.5.35` di package.json | Fixed – audit 0 temuan |
| SAST-02 | npm audit – next (via postcss) | next 15.5.31 | Moderate | Turunan SAST-01 | Sama dengan SAST-01 | Fixed |
| SAST-03 | Semgrep `secret-in-log` (rule proyek) | lib/rpc.js:29 | Error | False positive: yang dicatat kode error Postgres (`error.code`, mis. 28000), bukan OTP/token | Rule diperketat agar hanya cocok `code`, `*secret*`, `*token*`, `*otp*`, `*sim_code*` | Tidak muncul lagi |
| SAST-04 | Semgrep `react-props-in-state` | components/Countdown.jsx:6 | Warning | True positive (kualitas kode) | Sisa waktu dihitung dari prop setiap render | Fixed |
| SAST-05 | Semgrep `react-href-var` | components/Denied.jsx:14 | Warning | False positive: href dari konstanta server `HOME[role]`, bukan input pengguna | – | Open (FP, direview) |
| SAST-06 | Semgrep `jsx-not-internationalized` ×82 | app/, components/ | Info | Tidak relevan keamanan; UI satu bahasa (NFR-13) | – | Accepted |
| SAST-07 | Semgrep `missing-template-string-indicator` ×4 | lib/format.js:47 | Info | False positive: string biasa yang memang berisi kurung kurawal | – | Accepted |
| SAST-08 | Supabase advisor `anon_security_definer_function_executable` ×11 | public.dt_* | Warn | By design: satu-satunya pintu ke data. Kontrol kompensasi: cek `APP_RPC_SECRET` (hanya di server), cek token sesi, role & kepemilikan di setiap fungsi | – | Accepted risk |
| SAST-09 | Supabase advisor `rls_enabled_no_policy` ×13 | dealertrack.* | Info | By design: RLS aktif tanpa policy = semua akses langsung ditolak | – | Accepted |

Ringkasan: scan awal 89 Semgrep + 2 npm audit; rescan 87 Semgrep (0 Error, 1 Warning FP, 86 Info) + 0 npm audit. Tidak ada Critical/High terbuka.
