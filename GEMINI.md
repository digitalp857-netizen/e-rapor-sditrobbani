# Aturan Engineering Proyek E-Rapor Terpadu SDIT Robbani

Panduan lengkap 11 standar tersedia di `.agents/skills/standar/SKILL.md` (panggil `/standar` bila perlu merujuk prosedur penuh). Aturan di bawah ini berlaku otomatis pada setiap sesi di proyek ini.

## 1. Alur Kerja Anti-Regresi
- Terapkan **Explain → Audit → Surgical Fix → Verify**: pahami akar masalah dan cek efek samping ke modul lain sebelum mengedit.
- Edit presisi hanya pada bagian yang perlu diperbaiki; jangan merusak modul stabil (alur login, boot SSR, atau modul rapor lain).

## 2. Responsif 4 Zona Layar (`css.html` & `view_*.html`)
- Selalu jaga tampilan di 4 zona: HP (`< 640px`), Tablet Portrait (`640–1023px`), Tablet Landscape/Laptop (`1024–1279px`), dan PC (`≥ 1280px`).
- Gunakan `w-full min-w-0` pada `<select>`/`<input>`/`<textarea>` di dalam CSS Grid, `inline-flex items-center justify-center whitespace-nowrap` untuk tombol/badge tabel, `top-full` + `.popover-safe` pada dropdown/popover, serta `overflow-x-auto` pada pembungkus tabel lebar.

## 3. Performa Buka Awal, SSR & Cache Berversi (`Kode.gs`, `index.html`, `js_core.html`)
- Pertahankan suntikan data publik non-sensitif SSR via `getSsrPublicBootstrapJson()` → `#ssrPublicMeta` (nol kredensial/password/token), `preconnect`, dan `preload` untuk logo & cover utama.
- Gunakan `ROS_SH_V3_v` di `readSheetCachedFast` dan **wajib naikkan versi cache key** setiap kali struktur field backend berubah. Bungkus akses `localStorage`/`sessionStorage` dalam `try/catch`.

## 4. Pencarian, Filter Kontekstual & UI Minimalis
- Gunakan normalisasi pencarian `matchesNormalizedSearchServer` (backend) dan `matchesNormalizedSearchClient` (frontend) agar tahan huruf besar/kecil, apostrof (`sya'bana` cocok `syabana`/`sya bana`), tanda baca, dan kata tak berurutan, dilengkapi tombol hapus cepat (`×`).
- Gunakan pola strip kontekstual (`[data-contextual-strip="1"]` + tombol `Reset Filter`) di atas tabel tanpa mengubah stabilitas KPI utama, serta `toggleCollapsibleCard()` untuk chevron lipat kartu tabel.
- Dilarang memakai `alert()`, `confirm()`, atau `prompt()` bawaan browser; selalu gunakan `showToast()` / `showConfirmDialog()`.

## 5. Standar Cetak, PDF (F4/A4) & Excel Profesional
- Cetak browser **wajib inline di tab yang sama** menggunakan `printHtmlInHiddenIframe()` (`js_core.html`); **dilarang menambah `window.open('', '_blank')`**.
- Seluruh lembar rapor (Hasil Belajar, Pengembangan Diri, QA 1, QA 2, Outstanding — satuan maupun paket 1-PDF) harus menjaga **Logo Atas + Watermark Tengah + Kop Bawah Full-Bleed** dengan `@page { margin: 0 }`.
- Ekspor Excel (`downloadExcelWorkbookClient`) wajib menyertakan kop judul, metadata periode, garis grid penuh, `<colgroup>`, blok tanda tangan, serta `mso-number-format:'\@'` / class `.xl-text` untuk kolom identitas (NIS, NISN, NIK, No. HP, kode) agar nol depan dan digit panjang tidak berubah menjadi notasi ilmiah (`E+`).

## 6. Pengaman UX, Keamanan & Konkurensi
- Pakai `setButtonLoading()` (spinner `.btn-spin-xs`) pada tombol simpan untuk mencegah *double-submit*, serta `createRequestToken()` / `isLatestRequestToken()` dan blok `.catch()` pembersih state/tabel pada pemuatan data asinkron.
- Pastikan seluruh endpoint mutasi memanggil `requireAuthSession()` + validasi peran (RBAC) dan dilindungi `LockService.getScriptLock()`, serta semua teks input pengguna di-render aman dengan `escapeHtmlClient()`.

## 7. Verifikasi, Dokumentasi, Auto-Deploy GAS & Push GitHub
- Sebelum rilis, verifikasi sintaks `.gs` & inline `<script>`, `0` duplicate DOM ID, `0` missing inline handler, uji RBAC/keamanan, dan anggaran ukuran `css.html < 300 KB`.
- Jika ada perubahan berkas produksi GAS (`.gs`/`.html`/`appsscript.json`), jalankan rilis penuh secara berurutan agar `/exec` dan `https://e-rapor-sditrobbani.vercel.app` langsung terbarui:
  1. `clasp.cmd push --force`
  2. `clasp.cmd version "<Ringkasan Revisi>"`
  3. `clasp.cmd deploy -i AKfycbyJ7Ae2peWLrgAygOnrmrSoKj-EzvWOU5aBMqrhFiZziDzkKbPRtBc9wkzMFCOsrF3nmg -V <N> -d "<Ringkasan Revisi>"`
- Catat tanggal, nomor versi GAS `@<N>`, ringkasan perubahan, dan hasil verifikasi aktual di `revisi.md`.
- Commit & push perubahan ke GitHub (`origin/main` → `https://github.com/digitalp857-netizen/e-rapor-sditrobbani`), yang sekaligus memicu redeploy Vercel otomatis (`https://e-rapor-sditrobbani.vercel.app`) bila ada perubahan di `public/` atau `vercel.json`.
