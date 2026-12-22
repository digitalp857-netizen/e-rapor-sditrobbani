# RENCANA PENGEMBANGAN BERTAHAP: E-RAPOR TERPADU SDIT ROBBANI
> **Status Tahap 1:** **SELESAI** & tersinkronisasi ke `prd.md` (Revisi 23).
> **Status Tahap 2:** **SELESAI** & tersinkronisasi ke `prd.md` (Revisi 24) — Modul Guru Mapel & Wali Kelas: **Analisis Butir Soal SAS Custom & Daftar Nilai Rapor**.
> **Status Tahap 3:** **SELESAI** & tersinkronisasi ke `prd.md` (Revisi 25) — **Rapor Laporan Hasil Belajar & Rapor Pengembangan Diri, Kepribadian, Ketidakhadiran & Kesehatan** (Logo Kop Atas, Watermark, Kop Bawah seragam).
> **Status Tahap 4:** **SELESAI** & tersinkronisasi ke `prd.md` (Revisi 26) — **Rapor QA 1 (44 Indikator) & QA 2 (2 Grafik Batang Inline SVG)** + penilaian 5 bulanan siap integrasi Laporan Bulanan.

---

## RENCANA IMPLEMENTASI TAHAP 2: ANALISIS BUTIR SOAL SAS CUSTOM & DAFTAR NILAI RAPOR

### A. Hak Akses & Alur Kerja Pengguna
1. **Guru Mapel:** Bebas memilih `Tahun Ajaran`, `Semester`, `Kelas` (sesuai `kelasAmpu`, atau semua kelas aktif bila tidak dibatasi), dan `Mata Pelajaran` (sesuai `mapelAmpu`). Memiliki akses penuh menyusun struktur soal, input skor butir SAS, mengelola Lingkup Materi (LM), input nilai remedial manual, membuat deskripsi, serta mencetak/mengunduh PDF.
2. **Wali Kelas:** Terkunci ke kelas binaannya (`idKelas`), bebas memilih Mata Pelajaran apa saja pada kelas tersebut untuk mengisi Analisis Butir Soal SAS dan Daftar Nilai Rapor.
3. **Admin:** Memiliki akses pantau seluruh kelas & mata pelajaran, melihat rekap nilai & analisis guru, serta mencetak/mengunduh PDF laporan tanpa mengubah kepemilikan data guru.

---

### B. Desain Database Baru Non-Destruktif (`setup.gs`) — Anti-Bengkak Baris & Tanpa Underscore
Seluruh nama sheet bebas karakter underscore (`_`), diakses melalui konstanta `COL_*` berbasis indeks 0-based, dan menggunakan `Safe Migration` (tidak menghapus sheet/data lama):

1. **Sheet `KonfigurasiSas`** (1 baris per kombinasi `TahunAjaran + Semester + IDKelas + IDMapel`):
   - Kolom: `IDConfig`, `TahunAjaran`, `Semester`, `IDKelas`, `IDMapel`, `TanggalUjian`, `KKM`, `NamaGuru`, `StrukturSoalJson`, `LingkupMateriJson`, `UpdatedAt`, `UpdatedBy`.
2. **Sheet `SkorSas`** (1 baris per siswa per mapel per periode — skor seluruh nomor soal disimpan sebagai JSON ringkas agar ~30 baris/kelas, bukan ratusan/ribuan baris):
   - Kolom: `IDSkor`, `Timestamp`, `TahunAjaran`, `Semester`, `IDKelas`, `IDMapel`, `IDSiswa`, `SkorButirJson`, `JumlahSkor`, `NilaiAkhirSas`, `StatusTuntas`, `DiisiOleh`.
3. **Sheet `NilaiAkademik`** (1 baris per siswa per mapel per periode — **Single Source of Truth** untuk Daftar Nilai Guru Mapel sekaligus **Rapor Laporan Hasil Belajar Tahap 3**):
   - Kolom: `IDNilaiAkad`, `Timestamp`, `TahunAjaran`, `Semester`, `IDKelas`, `IDMapel`, `IDSiswa`, `NilaiLmJson`, `RataLm`, `NilaiSasAsli`, `NilaiSasFinal`, `NilaiRaporAsli`, `NilaiRaporBulat`, `Deskripsi1`, `Deskripsi2`, `DiisiOleh`.
4. **Strategi Performa (`CacheService` & On-Demand):**
   - Ketiga sheet dimuat **on-demand** per kunci `(TahunAjaran, Semester, IDKelas, IDMapel)` di `sas.gs` (tidak membebani `getCachedDatabaseSnapshot()` awal) dan di-cache di memori klien (`CLIENT_CACHE.sas`).

---

### C. Fitur Utama Sub-Tab 1 — Analisis Butir Soal SAS (100% Custom oleh Guru)
1. **Builder Struktur Soal Fleksibel (Mandiri Tanpa Admin):**
   - Bawaan awal siap pakai mengikuti contoh Excel: `PG` (10 soal, bobot 1), `Isian` (4 soal, bobot 2), `B/S` (3 soal, bobot 2), `Menjodohkan` (2 soal, bobot 4), `Uraian` (1 soal, bobot 5) → total 20 soal, skor maksimal 37.
   - Guru bebas menambah/menghapus/mengurutkan kelompok jenis soal, mengubah jumlah soal per jenis, mengubah bobot per jenis maupun **override bobot per nomor soal individual**, mengatur `KKM`, `Tanggal Ujian`, dan `Nama Guru`.
   - Tombol **"Salin Struktur Soal dari Kelas Lain"** agar guru yang mengampu banyak kelas (misal 1A, 1B, 1C) cukup menyusun format soal satu kali.
2. **Grid Input Skor Cepat Mirip Excel:**
   - Mendukung skor desimal (misal `1.5`, `0.5`) dengan validasi batas `0 .. bobot`.
   - Navigasi keyboard cepat: `Enter` turun ke siswa berikutnya, `Tab` geser ke nomor soal berikutnya.
   - Tombol bantu **Skor Penuh 1 Baris** (untuk siswa yang menjawab benar semua, lalu tinggal kurangi yang salah) dan **Tempel Matriks Skor dari Excel**.
3. **Kalkulasi Real-Time Akurat (Memperbaiki Bug Rumus Excel `0 / NaN`):**
   - **Per Siswa:** `Jumlah Skor`, `NA = (Jumlah / SkorMaks) * 100`, `KKM`, `Keterangan` (`Tuntas` / `Belum Tuntas`), dan `Remedial` (`Tidak Remedial` / `Remedial`).
   - **Per Butir Soal (Akurat di Seluruh Nomor Soal):** `Jumlah Skor`, `Jumlah Siswa × Bobot`, `Tingkat Kesukaran (TK)`, dan `Kriteria TK` (`0.00–0.30 = S [Sukar]`, `0.31–0.70 = SD [Sedang]`, `0.71–1.00 = M [Mudah]`).
   - **4 Kartu Metrik Grid:** `Rata-rata Kelas`, `Nilai Tertinggi`, `Nilai Terendah`, `Ketuntasan Klasikal (%)`.
4. **Cetak Browser & Unduh PDF Lembar Analisis Butir Soal SAS (Landscape):**
   - Tata letak mengikuti format Excel lengkap dengan judul asesmen, kelas, mapel, tabel skor per nomor soal, baris TK & Kriteria, keterangan S/SD/M, serta blok TTD Kepala Sekolah dan Guru Mata Pelajaran.

---

### D. Fitur Utama Sub-Tab 2 — Daftar Nilai Untuk Rapor & Deskripsi Otomatis
1. **Atur Lingkup Materi (LM) Fleksibel:**
   - Guru bebas menentukan jumlah kolom Sumatif Lingkup Materi (`LM 1` s.d. `LM 8`) lengkap dengan **judul/uraian materi tiap LM** (misal: `memahami materi rumah`, `memahami materi buah-buahan`, `memahami materi warna`) serta rasio bobot `LM : SAS` (bawaan `50% : 50%` sesuai Excel).
2. **Tarik Otomatis SAS + Input Manual Nilai Remedial:**
   - Siswa **Tuntas** (`NA SAS ≥ KKM`) otomatis memakai nilai asli SAS.
   - Siswa **Remedial** (`NA SAS < KKM`) diberi penanda visual lembut agar guru dapat mengisi **Nilai SAS Setelah Remedial secara manual** (disediakan tombol bantu *"Isi Nilai Remedial Masal"* misal `79` atau `80` untuk mempercepat).
   - Mapel yang belum memakai Analisis Butir Soal tetap dapat mengisi kolom nilai SAS secara langsung di tabel Daftar Nilai.
3. **Hitung Otomatis Nilai Rapor (Asli & Bulat):**
   - Menghitung `Rata-rata LM`, `Nilai Rapor Asli`, dan **`Nilai Rapor Bulat` (`Math.round`)** yang langsung dipakai oleh Rapor Laporan Hasil Belajar pada Tahap 3.
4. **Generator Otomatis `Deskripsi 1 (Tuntas)` & `Deskripsi 2 (Perlu Penguatan)`:**
   - Tombol **"Buat Deskripsi Otomatis"** membaca LM dengan nilai tertinggi → `"Ananda menunjukkan penguasaan yang baik dalam [materi LM tertinggi]."` dan LM dengan nilai terendah → `"Ananda perlu penguatan dalam [materi LM terendah]."` (guru tetap bebas menyunting deskripsi per siswa sebelum disimpan).
5. **Simpan ke `NilaiAkademik` & Cetak/PDF Daftar Nilai Untuk Rapor:**
   - Data tersimpan langsung siap ditarik ke Rapor Hasil Belajar, disertai fasilitas **Cetak Browser & Unduh PDF Daftar Nilai Untuk Rapor** (lengkap dengan baris `Max`, `Min`, `Rata-rata`, dan TTD Guru Pengajar).

---

### E. Daftar File Baru & Perubahan pada Tahap 2
1. **File Baru:**
   - `sas.gs` (API load/save konfigurasi SAS, skor butir, daftar nilai rapor, salin struktur antar kelas, dan PDF Analisis SAS / Daftar Nilai Rapor).
   - `view_sas.html` (antarmuka filter Tahun/Semester/Kelas/Mapel, 2 sub-tab Analisis SAS & Daftar Nilai Rapor, modal Builder Struktur Soal, modal Atur Lingkup Materi, dan modal Tempel Matriks Skor Excel).
   - `js_sas.html` (controller frontend, kalkulasi real-time, navigasi keyboard grid, generator deskripsi otomatis, dan preview/cetak browser).
2. **File Diubah (Surgical Edit):**
   - `setup.gs`: menambahkan 3 sheet (`KonfigurasiSas`, `SkorSas`, `NilaiAkademik`), konstanta `COL_*`, dan pengecekan `ensureDatabaseReady()`.
   - `index.html`: menambahkan `include('view_sas')` dan `include('js_sas')` serta mengaktifkan menu `Analisis SAS & Nilai` (menghapus badge `Tahap 2`).
   - `js_core.html`: routing tab `sas_analisis`, penambahan `CLIENT_CACHE.sas`, dan Safe Preview Mock untuk Analisis SAS & Daftar Nilai Rapor.
3. **Estimasi Dampak:**
   - Nol perubahan terhadap alur & cetak **Rapor Outstanding** yang sudah berjalan.

---

> **Seluruh Tahap 1 s.d. Tahap 4 E-Rapor Terpadu SDIT Robbani telah selesai diimplementasikan dan terverifikasi.** Aplikasi siap diuji menyeluruh dan disambungkan dengan project **Integrasi Laporan Bulanan** pada fase berikutnya.

---

## LOG RILIS STANDAR ENGINEERING (`/standar` Poin 1, 2, 3, 6, 7, 8, 9, 11)
**Tanggal Rilis:** 2026-12-04  
**Target:** Proyek Google Apps Script (`clasp push --force`, tanpa `clasp deploy`)  

### Ringkasan Perubahan Per Standar
1. **Poin 1 (Alur Kerja Anti-Regresi):** Audit silang `.gs` dan `.html` memastikan nol duplikasi ID DOM, nol handler inline hilang, dan edit bedah presisi per modul.
2. **Poin 2 (Audit Responsif 4 Zona Layar):** Penambahan aturan `@media screen` di `css.html` (`.grid select/input/textarea { min-width: 0; max-width: 100%; }`, `white-space: nowrap` untuk badge/tombol tabel, `.filter-label-wrap` `container-type: inline-size` + `clamp()`, dan pengaman `.popover-safe` untuk layar `< 640px`).
3. **Poin 3 (Optimasi Kecepatan Buka Awal & Anti-FOUC):** Suntikan data publik non-sensitif SSR (`getSsrPublicBootstrapJson()`, `#ssrPublicMeta`, dan `preload` logo/cover + `preconnect` `drive.google.com`) di `Kode.gs` + `index.html`, hidrasi awal instan di `js_core.html`, serta pembaruan versi cache server (`ROS_SH_V3_v`).
4. **Poin 6 (Pencarian Ternormalisasi, Strip Kontekstual & Toggle Minimalis):** Penambahan `normalizeSearchTextServer` / `matchesNormalizedSearchServer` & `normalizeSearchTextClient` / `matchesNormalizedSearchClient` (tahan apostrof/tanda baca/spasi ganda/kata tak berurutan), tombol hapus cepat (`×`), strip ringkasan kontekstual (`[data-contextual-strip="1"]` + tombol `Reset Filter`) di `view_dashboard.html` dan `view_siswa_wali.html`, serta toggle chevron minimalis `toggleCollapsibleCard()` untuk kartu tabel panjang di Dashboard.
5. **Poin 7 (Dokumen Resmi PDF & Excel):** Penguatan deteksi otomatis kolom teks (`nis`, `nisn`, `nik`, `hp`, `telp`, `wa`, `induk`, `kode`, angka diawali `0`, angka `>= 5` digit) dan class `.xl-text` dengan `mso-number-format:'\@'` di `downloadExcelWorkbookClient()` agar nol depan dan digit panjang (NIK 16 digit, No HP, NISN, NIS) tidak berubah menjadi notasi ilmiah (`E+`).
6. **Poin 8 (Pengaman UX & Anti-Race Condition):** Spinner anti-*double-submit* `.btn-spin-xs` di `setButtonLoading()`, token permintaan `createRequestToken()` / `isLatestRequestToken()` dan handler `.catch()` pembersih tabel lama pada `js_dashboard.html`, `js_master.html`, `js_sas.html`, `js_rapor_akademik.html`, `js_qa.html`, `js_pusat_cetak.html`, dan `js_rapor.html`.
7. **Poin 9 (RBAC, Anti-Leak, Konkurensi & Uji Otomatis):** Penambahan `LockService.getScriptLock()` pada `saveRaporSettings` di `master.gs`, verifikasi 0 kebocoran kredensial di `getSsrPublicBootstrapJson()` dan `getPublicUserList()`, serta lulus **18/18 pemeriksaan** pada skrip verifikasi otomatis `verify.js` (sintaks, skema, RBAC, pencarian, presisi Excel, anggaran CSS `29 KB < 300 KB`).
8. **Poin 11 (Disiplin Dokumentasi):** Pencatatan rilis di `revisi.md`.

### Daftar File Diubah
- Backend GAS: `Kode.gs`, `master.gs`, `rapor.gs`
- Frontend & Tampilan: `index.html`, `css.html`, `view_dashboard.html`, `view_siswa_wali.html`, `js_core.html`, `js_dashboard.html`, `js_master.html`, `js_sas.html`, `js_rapor_akademik.html`, `js_qa.html`, `js_pusat_cetak.html`, `js_rapor.html`
- Dokumentasi: `revisi.md`

---

## LOG RILIS HOSTING GITHUB & VERCEL
**Tanggal Rilis:** 2026-12-05  
**Repositori GitHub:** `https://github.com/digitalp857-netizen/e-rapor-sditrobbani` (`main`)  
**Domain Vercel Live:** `https://e-rapor-sditrobbani.vercel.app` (Proyek `e-rapor-sditrobbani` / Tim `Digital Pedia`)  
**Target Web App GAS (`<iframe>`):** `AKfycbyJ7Ae2peWLrgAygOnrmrSoKj-EzvWOU5aBMqrhFiZziDzkKbPRtBc9wkzMFCOsrF3nmg` (`@1`)

### Ringkasan Rilis
- Menambahkan wrapper hosting Vercel (`vercel.json`, `public/index.html`, `public/manifest.json`, `public/sw.js`) dengan splash screen ringan, `preconnect`, Open Graph metadata, dan `<iframe>` layar penuh ke Web App GAS.
- Menambahkan `.gitignore` (mengecualikan `.env`, `.clasprc.json`, `.vercel/`, `scratch/`, `node_modules/`) dan memperbarui `.claspignore` agar `public/`, `vercel.json`, `.gitignore`, dan `.vercel/` tidak terunggah ke Google Apps Script.
- Inisialisasi repositori Git lokal, commit awal (`abf9ce1`), push ke GitHub, pembuatan & deployment produksi di Vercel (`dpl_CVELyoJWZrayWCAV4iuhNHP7VoVb`, status `READY`).
- Hasil verifikasi URL live `https://e-rapor-sditrobbani.vercel.app`: HTTP `200`, judul `E-Rapor Terpadu` dan URL `/exec` `<iframe>` terkonfirmasi aktif tanpa pengalihan login Vercel.

### Pembaruan Ikon Web, PWA & Cover Preview WhatsApp (`2026-12-05`)
- Menambahkan paket ikon lokal 1:1 berbasis logo baru `E-RAPOR SDIT ROBBANI`: `public/favicon-32x32.png` (`32×32`, sudut transparan), `public/icon-192.png` (`192×192`), `public/icon-512.png` (`512×512`), dan `public/apple-touch-icon.png` (`180×180`, latar solid iOS).
- Menambahkan banner cover preview link WhatsApp/Open Graph `public/og-cover.jpg` (`1200×630`, ~98 KB) berpalet warna Robbani beserta meta tag `og:image` dan `twitter:card` (`summary_large_image`) di `public/index.html`, serta pembaruan `public/manifest.json` & `public/sw.js` (`v2`).

### Pembaruan Label "Hasil Belajar & Perkembangan Diri" & Auto-Release GAS `@3` (`2026-12-05`)
- Mengubah label singkat `Belajar & Diri` / `Hasil Belajar & Diri` menjadi **Hasil Belajar & Perkembangan Diri** (dan **Outstanding Student Profile** untuk chip 4) pada cover login (`index.html`), menu navigasi samping (`#navDesktopRaporAkademik`), akses cepat Dashboard (`view_dashboard.html`), pesan error (`js_rapor_akademik.html`), serta banner OG preview `public/og-cover.jpg` (`?v=3`, `101.907` byte) di `public/index.html`.
- Verifikasi penuh `verify.js`: **18/18 pemeriksaan lolos** (`css.html` 31 KB < 300 KB).
- Auto-release Google Apps Script ke versi **`@3`** pada deployment aktif `AKfycbyJ7Ae2peWLrgAygOnrmrSoKj-EzvWOU5aBMqrhFiZziDzkKbPRtBc9wkzMFCOsrF3nmg`.

### Audit Perbaikan Poin 1, 2, 4, 5, 6 & Auto-Release GAS `@4` (`2026-12-05`)
- **Poin 1 (Pre-compiled Tailwind CSS):** Mengompilasi Tailwind CSS v3.4.17 secara statis ke dalam `css.html` (`57.834` byte / `56 KB < 300 KB`) serta menghapus skrip runtime `cdn.tailwindcss.com` dari `index.html` agar bebas FOUC, hemat kuota, dan tampil konsisten meski koneksi lambat.
- **Poin 2 (Native `.xlsx` Export):** Memutakhirkan `downloadExcelWorkbookClient` di `js_core.html` untuk lazy-load `ExcelJS@4.4.0` dan menghasilkan file biner `.xlsx` asli (`buildAndDownloadNativeXlsx`) lengkap dengan format teks (`numFmt: '@'`) untuk NIS/NISN/NIK/No. HP, orientasi landscape (`pageSetup`), border grid, dan blok tanda tangan, sembari mempertahankan `downloadExcelHtmlFallback` sebagai cadangan offline.
- **Poin 4 (`callServer()` Aman):** Mencegah `UnhandledPromiseRejection` di `js_core.html` dengan me-resolve `{ status: 'error', message: msg, _networkError: true }` secara aman saat koneksi bermasalah, kecuali bila `opts.rejectOnError === true` (tetap aktif pada `getLoginBootstrap`).
- **Poin 5 (Unified Search UX pada 3 View Tambahan):** Menambahkan tombol bersihkan (`×`), live search debounce `300ms`, dan strip filter kontekstual dengan `Reset Filter` pada `#quickSearchInput` (`view_input.html`), `#rekapSearchInput` (`view_rekap.html`), `#masterSiswaSearch` (`view_pengaturan.html`), beserta pengontrolnya di `js_rapor.html` dan `js_master.html`.
- **Poin 6 (Mobile Pinch-to-Zoom):** Menghapus batasan `maximum-scale=1.0, user-scalable=no` pada `Kode.gs`, `index.html`, dan `public/index.html` agar pengguna ponsel dapat melakukan pinch-to-zoom demi aksesibilitas.
- **Berkas diperbarui:** `Kode.gs`, `css.html`, `index.html`, `js_core.html`, `js_master.html`, `js_rapor.html`, `public/index.html`, `view_input.html`, `view_pengaturan.html`, `view_rekap.html`, `revisi.md`.
- **Verifikasi penuh `verify.js`:** **20/20 pemeriksaan lolos** (`css.html` `56 KB < 300 KB`).
- **Auto-release Google Apps Script** ke versi **`@4`** pada deployment aktif `AKfycbyJ7Ae2peWLrgAygOnrmrSoKj-EzvWOU5aBMqrhFiZziDzkKbPRtBc9wkzMFCOsrF3nmg`.

---

## RENCANA REVISI BESAR TERPADU (TAHAP 1–6 — 17 POIN + MULTI-PERAN PIMPINAN)
- **Keputusan Desain Final:**
  1. **Multi-Peran Pimpinan (Kepala Sekolah / Waka Kurikulum):** Tidak ada peran Admin Sistem terpisah; semua Admin memiliki hak setara penuh, serta opsional dapat merangkap Wali Kelas (termasuk akses *Siswa Kelas Saya*) dan/atau Guru Mapel ampuan.
  2. **Alur & 2 Dashboard:** Sidebar desktop default terbuka; urutan menu dimulai dari `Dashboard Bulanan` (halaman awal setelah login), `Dashboard Rapor`, `Laporan Bulanan`, lalu kelompok `Rapor & Penilaian`, `Siswa Kelas Saya`, dan `Pengaturan & Master`.
  3. **Tab Seragam & UX Input:** Tiga tab seragam (`① Input`, `② Pratinjau`, `③ Print`), pengelompokan tombol SAS, tambah/hapus kolom Sumatif Lingkup Materi oleh guru pengampu mapel/Admin, serta tombol geser tabel kiri/kanan `◀ ▶`.
  4. **Pengaturan Bebas Kode & Kertas F4:** Hapus kolom *Judul Lembar Rapor* agar seluruh pengaturan berlaku global ke semua jenis rapor; penataan sub-tab Pengaturan mengikuti menu utama; dukungan penuh pratinjau & cetak F4 (`215 × 327.5 mm` pratinjau, `215 × 330 mm` cetak/PDF).
  5. **Data Dummy Kelas 1:** Generator dummy 20 siswa Kelas 1 + 10 guru mapel + nilai lengkap berawalan ID `DMY-` beserta tombol **Hapus Data Dummy**.
- **Status Tahapan:**
  - **Tahap 1** *(Navigasi, 2 Dashboard, Multi-Peran Pimpinan, Hapus Judul Rapor & Cetak Pusat Cetak)*: **SELESAI** (`@5`, `2026-12-06`)
  - **Tahap 2** *(Tab Seragam 3 Langkah, Kelompokkan Tombol SAS, +/- Kolom LM, Tombol Geser ◀ ▶)*: **SELESAI** (`@6`, `2026-12-06`)
  - **Tahap 3** *(Modul Laporan Bulanan Terintegrasi Rapor & Dashboard Bulanan Lengkap)*: **SELESAI** (`@6`, `2026-12-06`)
  - **Tahap 4** *(Dashboard Rapor Analitis Mutu Pendidikan + Heatmap & Early Warning)*: **SELESAI** (`@6`, `2026-12-06`)
  - **Tahap 5** *(Pengaturan Mengikuti Menu Utama & Parameter Bebas Kode/DB)*: **SELESAI** (`@6`, `2026-12-06`)
  - **Tahap 6** *(Data Dummy Kelas 1 + Tombol Hapus Data Dummy & Verifikasi Logo/F4)*: **SELESAI** (`@6`, `2026-12-06`)

### Rilis Tahap 1: Navigasi, 2 Dashboard, Multi-Peran Pimpinan, Hapus Judul Rapor & Cetak Pusat Cetak — Auto-Release GAS `@5` (`2026-12-06`)
- **Navigasi & Sidebar Terbuka Default (`index.html`, `js_core.html`):** Menata ulang urutan sidebar dengan `Dashboard Bulanan` di posisi pertama (otomatis dibuka saat login), diikuti `Dashboard Rapor`, kelompok `Laporan Bulanan`, `Rapor & Penilaian`, `Kelas Saya`, dan `Administrasi`. Sidebar desktop terbuka secara default (`ros_sidebar_collapsed_v2`).
- **2 Dashboard & Pengalih Sudut Pandang Pimpinan (`view_dashboard_bulanan.html`, `view_dashboard.html`, `js_dashboard.html`):** Menambahkan tampilan `Dashboard Laporan Bulanan` lengkap dengan filter Periode/Kelas/Bulan, 4 KPI bulanan, tabel perbandingan antarkelas, aksi cepat, serta sakelar sudut pandang `Seluruh Sekolah` / `Tugas Saya` bagi Admin yang merangkap tugas.
- **Dukungan Multi-Peran Pimpinan (`auth.gs`, `rapor.gs`, `modals.html`, `js_master.html`, `js_core.html`):** Semua akun `Admin (Kepsek / Wakakur)` memiliki hak setara penuh dan opsional dapat ditautkan ke Kelas Binaan (Wali Kelas) dan/atau Mapel Ampu (`hasWaliKelas`, `hasGuruMapel`, `canInputWali`) tanpa mengunci ruang lingkup Admin di endpoint backend.
- **Hapus Judul Lembar Rapor (`view_pengaturan.html`, `js_master.html`, `js_rapor.html`, `rapor.gs`):** Menghapus input `Judul Lembar Rapor` di Pengaturan sehingga pengaturan kop, logo, watermark, tanggal, dan kertas berlaku menyeluruh, sementara Rapor Outstanding memakai judul baku `OUTSTANDING STUDENT PROFILE`.
- **Cetak & Unduh Massal di Pusat Cetak (`dashboard_terpadu.gs`, `view_pusat_cetak.html`, `js_pusat_cetak.html`):** Menambahkan `buildPaketRaporDocumentServer`, `getPaketRaporPrintHtmlServer`, `generatePaketRaporKelasPDFServer`, tombol **Cetak** & **PDF** per siswa, serta **Cetak Semua** dan **Unduh Semua PDF** per kelas melalui hidden print iframe.
- **Verifikasi penuh `verify.js`:** **21/21 pemeriksaan lolos** (`css.html` `57 KB < 300 KB`).
- **Auto-release Google Apps Script** ke versi **`@5`** pada deployment aktif `AKfycbyJ7Ae2peWLrgAygOnrmrSoKj-EzvWOU5aBMqrhFiZziDzkKbPRtBc9wkzMFCOsrF3nmg`.

### Rilis Tahap 2–6: Tab 3 Langkah, Laporan Bulanan, Analitik Dashboard, Pengaturan 9 Tab & Data Dummy Kelas 1 — Auto-Release GAS `@6` (`2026-12-06`)
- **Tahap 2 — Tab Seragam 3 Langkah & Kenyamanan Input (`sas.gs`, `index.html`, `js_core.html`, `view_sas.html`, `js_sas.html`, `view_rapor_akademik.html`, `js_rapor_akademik.html`, `view_qa.html`, `js_qa.html`, `view_rekap.html`, `view_cetak.html`, `js_rapor.html`):**
  - Menyeragamkan seluruh modul penilaian/rapor menjadi 3 tab (`1. Input`, `2. Pratinjau`, `3. Print` tempat unduhan PDF & Excel).
  - Mengelompokkan toolbar SAS yang bertumpuk ke dalam menu dropdown terstruktur (`sasCfgDropdownMenu`, `sasImporDropdownMenu`, `dnCfgDropdownMenu`) melalui `toggleToolbarDropdown()`.
  - Menambahkan tombol inline `+ LM` (`addInlineLmColumn`) dan hapus kolom LM (`removeInlineLmColumn` via `showConfirmModal`) oleh guru pengampu mapel dan Admin (`resolveSasAccess`), serta panah geser tabel horizontal (`scrollTableWrapBy`, `attachHorizontalScrollWatcher`).
- **Tahap 3 — Modul & Dashboard Laporan Bulanan Terintegrasi (`setup.gs`, `laporan_bulanan.gs`, `view_laporan_bulanan.html`, `js_laporan_bulanan.html`, `view_dashboard_bulanan.html`, `js_dashboard.html`):**
  - Menambahkan sheet `LaporanBulanan` (`DB_SCHEMA.LaporanBulanan`, `COL_LAPORAN_BULANAN`) beserta endpoint `getLaporanBulananWorkspace` (otomatis menarik capaian `NilaiQa` & `NilaiAkademik`), `saveLaporanBulananBatch` (sinkronisasi 2 arah S/I/A & TB/BB terbaru ke `DataPengembanganDiri` lewat `syncLaporanBulananToPdInternal`), dan cetak/PDF F4 (`getLaporanBulananPrintHtmlServer`, `generateLaporanBulananPdfServer`).
  - Memutakhirkan `Dashboard Bulanan` (`getDashboardBulananData`) dengan tren kehadiran 5 bulan, perbandingan antarkelas, watchlist siswa kehadiran rendah/Alpha tinggi, aspek QA terlemah, sakelar `Seluruh Sekolah` / `Kelas Saya`, serta ekspor Excel `.xlsx`.
- **Tahap 4 — Dashboard Rapor Analitis Mutu Pendidikan (`dashboard_terpadu.gs`, `view_dashboard.html`, `js_dashboard.html`):**
  - Menambahkan `ketuntasan` (persentase KKM & distribusi predikat A/B/C/D), matriks `heatmap` Kelas × Mapel, `earlyWarning` gabungan akademik < KKM + Alpha Laporan Bulanan, `topStudents` (Top 10), `soalTersulit` (10 butir SAS daya serap terendah), `selisihLmSas` (komparasi rata-rata LM vs SAS), sakelar cakupan pimpinan (`#dashRaporScopeWrap`), dan `exportDashboardMutuExcel()`.
- **Tahap 5 — Pengaturan Mengikuti Menu Utama & Bebas Hardcode (`master.gs`, `sas.gs`, `view_pengaturan.html`, `js_master.html`):**
  - Menata ulang sub-tab Pengaturan menjadi 9 tab sejajar menu utama (`rapor`, `bulanan`, `sas_cfg`, `pd_cfg`, `qa_master`, `outstanding_cfg`, `cetak_cfg`, `master_data`, `reset`) sambil mempertahankan alias rute lama.
  - Menambahkan parameter `aturanBulanan` (`hariEfektifDefault`, `batasKehadiranMin`, `batasAlphaMaks`, 6 toggle komponen laporan bulanan) serta memperluas `aturanNilai` (`defaultJumlahLm`, `defaultJumlahSoalSas`, `predikatA/B/C`) yang langsung dibaca oleh `sas.gs` (`buildDefaultSasStructure(settings)`, `buildDefaultLmConfig(settings)`).
- **Tahap 6 — Data Dummy Kelas 1 & Verifikasi Akhir (`master.gs`, `view_pengaturan.html`, `js_master.html`, `css.html`):**
  - Menambahkan generator batch `seedDummyKelas1DataServer` (20 siswa Kelas 1A, 10 guru mapel aktif, konfigurasi & skor SAS, nilai LM & rapor, PD, QA 5 bulan, Rapor Outstanding, serta Laporan Bulanan 5 bulan) dan `clearDummyDataServer` berprefiks `DMY-` dengan penjagaan `Admin` & `LockService`.
  - Kompilasi ulang Tailwind CSS statis ke dalam `css.html` (`58 KB < 300 KB`).
  - Memastikan konsistensi logo (`tampilkanLogoKop`, `tampilkanWatermark`, `tampilkanLogoKopBawah`) dan ukuran kertas F4 (`215mm × 327.5mm` pratinjau, `215mm 330mm` cetak/PDF) pada seluruh modul rapor.
- **Verifikasi penuh `verify.js`:** **26/26 pemeriksaan lolos** (`css.html` `58 KB < 300 KB`).
- **Auto-release Google Apps Script** ke versi **`@6`** pada deployment aktif `AKfycbyJ7Ae2peWLrgAygOnrmrSoKj-EzvWOU5aBMqrhFiZziDzkKbPRtBc9wkzMFCOsrF3nmg`.

### Hotfix `@7`: Tambah `parseJsonSafeServer` & Perbaikan `formatKelasFormalRapor` (`2026-12-06`)
- **`Kode.gs`:** Menambahkan helper `parseJsonSafeServer(raw, fallback)` yang dipanggil oleh `dashboard_terpadu.gs` dan `laporan_bulanan.gs` saat mem-parsing JSON skor QA dan konfigurasi SAS.
- **`laporan_bulanan.gs`:** Memperbaiki pemanggilan `formatFormalKelasName(kelasInfo.namaKelas)` menjadi `formatKelasFormalRapor(kelasInfo.namaKelas, kelasInfo.jenjang)`.
- **Verifikasi penuh `verify.js`:** **27/27 pemeriksaan lolos** (termasuk audit statis seluruh pemanggilan fungsi `.gs` dan endpoint `callServer()`).
- **Auto-release Google Apps Script** ke versi **`@7`** pada deployment aktif `AKfycbyJ7Ae2peWLrgAygOnrmrSoKj-EzvWOU5aBMqrhFiZziDzkKbPRtBc9wkzMFCOsrF3nmg`.

### Upgrade `@8`: Rombak & Generator Database Demo Lengkap Semua Peran (`2026-12-06`)
- **`master.gs` (`seedDummyKelas1DataServer`, `clearSheetForFullDemoRebuild`, `clearDummyDataInternal`):** Memperluas generator menjadi rombak & pengisian database demo lengkap lintas jenjang (6 kelas percontohan `1A–6A`, 50 siswa Fase A/B/C, 20 akun pengguna mencakup Admin Kepala Sekolah, Admin+Mapel Wakakur, Admin+Wali 2A, Wali Kelas 1A–6A, 11 Guru Mapel, dan 1 pendaftar `Menunggu`, serta program Outstanding, template catatan, Konfigurasi PD, SAS/Akademik 3 LM, QA 5 bulan, dan 250 baris Laporan Bulanan). Seluruh baris tetap berprefiks `DMY-` sehingga tombol **Hapus Semua Data Dummy** dapat membersihkan semuanya dengan aman.
- **`view_pengaturan.html`, `js_master.html`, `css.html`:** Menambahkan kotak centang `#chkDummyResetAll` (Rombak total sambil mempertahankan akun Admin aktif) serta tabel panduan akun demo untuk uji coba seluruh peran; mengompilasi ulang Tailwind CSS (`58 KB < 300 KB`).
- **Verifikasi penuh `verify.js`:** **27/27 pemeriksaan lolos**.
- **Auto-release Google Apps Script** ke versi **`@8`** pada deployment aktif `AKfycbyJ7Ae2peWLrgAygOnrmrSoKj-EzvWOU5aBMqrhFiZziDzkKbPRtBc9wkzMFCOsrF3nmg`.

### Audit Menyeluruh 11 Standar Engineering (`/audit`) & Perbaikan Presisi — `@9` (`2026-12-06`)
- **`js_qa.html`:** Mengganti pemanggilan `showConfirmDialog(...)` yang tidak terdefinisi pada `resetQaMasterToDefaultAction()` menjadi `showConfirmModal(...)`.
- **`js_master.html`:** Mengganti pemanggilan `loadBootstrap(true)` yang tidak ada pada `triggerSeedDummyKelas1()` & `triggerClearDummyData()` menjadi `bootstrapAuthenticatedWorkspace()` agar data/dropdown langsung segar setelah rombak/hapus data demo.
- **`js_sas.html`:** Memperbaiki target error fallback `#sasAnalisisTbody` pada `loadSasWorkspace()` menjadi `#sasMatrixTbody`.
- **`master.gs`:** Menyelaraskan nilai demo `sikap`/`kedisiplinan`/`kebersihan` ke kode kanonik `'A'/'B'/'C'` serta kesehatan (`pendengaran`/`penglihatan`/`gigi`) ke `'Normal'/'Normal'/'Bersih'` sesuai dropdown UI `view_rapor_akademik` & `view_laporan_bulanan`.
- **`view_sas.html`:** Menambahkan kelas `popover-safe max-w-[calc(100vw-2rem)]` pada `#sasCfgDropdownMenu`, `#sasImporDropdownMenu`, dan `#dnCfgDropdownMenu` (Standar 2 Responsif 4 Zona Layar).
- **`Kode.gs`:** Menaikkan versi cache server menjadi `ROS_SH_V4_v` dan `ROS_SNAP_V2_v` (Standar 3).
- **Verifikasi penuh `verify.js`:** **28/28 pemeriksaan lolos** (termasuk verifikasi seluruh referensi `getElementById`, nol dialog native, seluruh panggilan fungsi `.gs`, dan CSS `58 KB < 300 KB`).
- **Auto-release Google Apps Script** ke versi **`@9`** pada deployment aktif `AKfycbyJ7Ae2peWLrgAygOnrmrSoKj-EzvWOU5aBMqrhFiZziDzkKbPRtBc9wkzMFCOsrF3nmg`.

### Fix UI `@10`: Perbaikan Header Bertumpuk saat Sidebar Terbuka (`2026-12-06`)
- **`view_dashboard.html`:** Memisahkan header *Dashboard Rapor* menjadi 2 baris rapi (baris judul + tombol aksi dengan `min-w-0 flex-1`, lalu baris 4 sub-tab di bawahnya dengan `whitespace-nowrap`) agar teks judul & subjudul tidak terjepit vertikal saat sidebar terbuka di layar laptop/tablet landscape.
- **`view_dashboard_bulanan.html` & `view_pusat_cetak.html`:** Menyesuaikan breakpoint ke `xl:flex-row`, menambahkan `min-w-0 flex-1` pada blok judul, serta `whitespace-nowrap` pada seluruh tombol header.
- **`css.html`:** Kompilasi ulang Tailwind CSS (`58 KB < 300 KB`).
- **Verifikasi penuh `verify.js`:** **28/28 pemeriksaan lolos**.
- **Auto-release Google Apps Script** ke versi **`@10`** pada deployment aktif `AKfycbyJ7Ae2peWLrgAygOnrmrSoKj-EzvWOU5aBMqrhFiZziDzkKbPRtBc9wkzMFCOsrF3nmg`.

### Hotfix `@11`: Auto-Create Sheet `LaporanBulanan` & Penjaga Skema Dinamis (`2026-12-06`)
- **`setup.gs` (`ensureDatabaseReady`):** Mengganti pengecekan manual sebagian sheet menjadi iterasi otomatis seluruh `Object.keys(DB_SCHEMA)` (`15` sheet termasuk `LaporanBulanan` & `TemplateCatatan`), sehingga sheet yang baru ditambahkan pada pembaruan langsung dibuat non-destruktif tanpa menunggu eksekusi `setupDatabase()` manual.
- **`laporan_bulanan.gs` (`saveLaporanBulananBatch`):** Menambahkan penjaga defensif apabila `!sheet` agar memanggil `setupDatabase()` terlebih dahulu sebelum `getLastRow()`.
- **Verifikasi penuh `verify.js`:** **29/29 pemeriksaan lolos** (`css.html` `58 KB < 300 KB`).
- **Auto-release Google Apps Script** ke versi **`@11`** pada deployment aktif `AKfycbyJ7Ae2peWLrgAygOnrmrSoKj-EzvWOU5aBMqrhFiZziDzkKbPRtBc9wkzMFCOsrF3nmg`.

### UX `@12`: Pemisahan Mapel Diajar Sendiri vs Mapel Guru Lain (`2026-12-06`)
- **`js_sas.html` (`isSasMapelTaughtByMe`, `getSasAllowedMapelForClass`, `populateSasMapelDropdown`, `applySasWorkspace`):**
  - Memfilter daftar mata pelajaran di dropdown `#sasFilterMapel` berdasarkan `jenjangBerlaku` kelas terpilih (mis. IPAS tidak muncul pada Kelas 1–2) dan memastikan Admin multi-peran maupun Wali Kelas di kelas binaannya tetap dapat melihat seluruh mapel jenjang kelas tersebut.
  - Mengelompokkan pilihan mapel menjadi 2 `<optgroup>`: **★ Mapel Diajar Sendiri** (`★ <Mapel> (Diajar Sendiri)`) vs **Mapel Guru Lain** (`<Mapel> (Guru Lain)`), serta memprioritaskan pilihan awal ke mapel yang diajar sendiri.
  - Membedakan lencana status `#sasRoleBadge` secara visual (hijau untuk **★ Mapel Diajar Sendiri**, kuning-amber + nama pengajar untuk **Mapel Guru Lain**).
- **`css.html`:** Tailwind CSS terkompilasi ulang (`58 KB < 300 KB`).
- **Verifikasi penuh `verify.js`:** **30/30 pemeriksaan lolos**.
- **Auto-release Google Apps Script** ke versi **`@12`** pada deployment aktif `AKfycbyJ7Ae2peWLrgAygOnrmrSoKj-EzvWOU5aBMqrhFiZziDzkKbPRtBc9wkzMFCOsrF3nmg`.

### UX `@13`: Sinkronisasi Tombol `+ Tambah LM` & Keterangan *Mode Pantau* (`2026-12-06`)
- **`view_sas.html` & `js_sas.html`:**
  - Menambahkan tombol langsung `#btnDnInlineAddLm` (**`+ Tambah LM`**) tepat di sebelah petunjuk tabel Daftar Nilai saat `canEdit === true` (di samping tombol `+ LM` & `×` di header kolom).
  - Mengubah teks petunjuk `#dnLmHintText` secara dinamis menjadi pemberitahuan **`Mode Pantau (Mapel Guru Lain — [Nama Guru])`** ketika pengguna tidak memiliki hak edit pada mapel tersebut, sehingga tidak membingungkan.
- **`css.html`:** Tailwind CSS terkompilasi ulang (`58 KB < 300 KB`).
- **Verifikasi penuh `verify.js`:** **30/30 pemeriksaan lolos**.
- **Auto-release Google Apps Script** ke versi **`@13`** pada deployment aktif `AKfycbyJ7Ae2peWLrgAygOnrmrSoKj-EzvWOU5aBMqrhFiZziDzkKbPRtBc9wkzMFCOsrF3nmg`.

### UX `@14`: Format 2 Baris Deskripsi Terpisah Garis Horizontal per Mapel (`2026-12-06`)
- **`rapor_akademik.gs` (`buildHasilBelajarPageHtmlServer`) & `js_rapor_akademik.html` (`buildRaHasilBelajarSheetHtml`):**
  - Mengubah setiap baris mata pelajaran pada **Laporan Hasil Belajar** (Pratinjau Klien, Cetak Browser, dan PDF Server) menjadi **2 sub-baris (`rowspan="2"` pada `No.`, `Mata Pelajaran`, dan `Nilai Akhir`)**: sub-baris atas menampilkan **Deskripsi 1** dan sub-baris bawah menampilkan **Deskripsi 2** yang dipisahkan oleh garis horizontal penuh agar seragam untuk seluruh mapel (termasuk mapel tuntas di atas KKM).
- **`js_sas.html` (`renderSasPreviewTab` & `generateAutoDeskripsiAll`):**
  - Menambahkan kolom **`Deskripsi 2`** pada **Pratinjau Daftar Nilai Rapor**.
  - Memastikan **Buat Deskripsi Otomatis** membaca pengaturan `desk1Prefix` & `desk2Prefix`, menormalisasi awalan `Ananda ...`, serta selalu mengisi **Deskripsi 1** (materi LM tertinggi) dan **Deskripsi 2** (materi LM terendah/alternatif) tanpa membiarkannya kosong.
- **`master.gs` (`getDefaultAturanNilaiServer` & `seedDummyKelas1DataServer`):**
  - Menyesuaikan bawaan `desk1Prefix` (`Ananda menunjukkan penguasaan yang baik dalam`) dan `desk2Prefix` (`Ananda perlu penguatan dalam`), serta menghapus syarat `< KKM` pada generator demo agar seluruh siswa pada semua mapel memiliki `Deskripsi 1` dan `Deskripsi 2`.
- **Verifikasi penuh `verify.js`:** **31/31 pemeriksaan lolos** (`css.html` `58 KB < 300 KB`).
- **Auto-release Google Apps Script** ke versi **`@14`** pada deployment aktif `AKfycbyJ7Ae2peWLrgAygOnrmrSoKj-EzvWOU5aBMqrhFiZziDzkKbPRtBc9wkzMFCOsrF3nmg`.

### UX & Fix `@15`: Revisi 16 Poin Dashboard Bulanan, Dashboard Rapor, QA, Leger Admin & Freeze Nama SAS (`2026-12-07`)
- **Perbaikan Filter Tahun Ajaran & Auto-Realtime Tanpa Tombol Segarkan (`js_core.html`, `view_dashboard_bulanan.html`, `view_dashboard.html`, `js_dashboard.html`):**
  - Mendaftarkan `#dashBulFilterTahun` dan `#lbFilterTahun` ke `populateAllTahunAjaranSelects()` agar dropdown Tahun Ajaran terisi otomatis.
  - Menghapus tombol manual `Segarkan` / `Segarkan Data`, menginvalidasi cache dashboard otomatis setelah setiap aksi simpan/hapus/ubah (`callServer`), dan memperbarui data otomatis saat membuka tab/filter dashboard.
- **Perbaikan Tata Letak Header & Tabel Dashboard (`view_dashboard_bulanan.html`, `view_dashboard.html`, `js_dashboard.html`):**
  - Memisahkan header *Dashboard Laporan Bulanan* menjadi 2 baris rapi agar judul & subjudul tidak bertumpuk saat sidebar terbuka.
  - Menambahkan tombol lipat/buka (*default* terbuka) pada tabel **Perbandingan Antar Kelas Bulan Ini** (`#dashBulClassesBody`).
  - Memperbaiki kolom `No` pada **Top 10 Siswa Berprestasi Akademik** dan header `Rata LM / Rata SAS / Selisih` dengan `whitespace-nowrap`, serta menghapus pemotongan `..` pada header **Heatmap Kelas × Mapel** (`text-[9px] leading-tight`).
- **Perbaikan Agregasi QA 8 Aspek & Label Angka Grafik (`dashboard_terpadu.gs`, `laporan_bulanan.gs`, `js_dashboard.html`, `master.gs`):**
  - Memperbaiki pembacaan field `hasData` & `indeks` dari `computeQaAspekSummaryServer()` sehingga grafik batang 8 Aspek QA, kartu Rincian 8 Aspek QA (berlabel eksplisit *Indeks* & *Capaian %*), dan kartu *3 Aspek QA Perlu Penguatan* terisi akurat.
  - Menambahkan plugin label nilai langsung di atas/kanan batang grafik **Rata-rata Nilai Rapor per Mapel** dan **Capaian Rata-rata 8 Aspek QA**, serta mengganti singkatan `Rem:` menjadi `Remedial: X siswa` / `Tuntas Semua`.
  - Memperbarui generator demo `master.gs` agar **Absensi Kritis** (`Alpha >= 3` / kehadiran `< 90%`) dan variasi 8 Aspek QA tampil langsung pada bulan aktif pertama.
- **Profil Statistik Sekolah, Leger Nilai Admin & Bekukan Nama SAS (`dashboard_terpadu.gs`, `view_dashboard.html`, `js_dashboard.html`, `js_sas.html`):**
  - Menambahkan panel **Profil & Statistik Sekolah** (total siswa keseluruhan, per jenjang, per rombel, jumlah guru, serta daftar mapel Muatan Nasional & Muatan Lokal) pada *Dashboard Rapor -> Ringkasan & Kesiapan*.
  - Menambahkan tabel **Leger Nilai Semua Siswa** khusus Admin ketika memilih satu kelas pada filter `Kelas`.
  - Membekukan (`sticky left-0` & `sticky left-9`) kolom **`No`** dan **`Nama Murid`** pada tabel **Daftar Nilai** di menu **Nilai & SAS**.
- **`css.html`:** Kompilasi ulang Tailwind CSS (`59 KB < 300 KB`).
- **Verifikasi penuh `verify.js`:** **32/32 pemeriksaan lolos**.
- **Auto-release Google Apps Script** ke versi **`@15`** pada deployment aktif `AKfycbyJ7Ae2peWLrgAygOnrmrSoKj-EzvWOU5aBMqrhFiZziDzkKbPRtBc9wkzMFCOsrF3nmg`.

### Mega Upgrade `@16`: 17 Revisi UI/UX, Pengaturan R-1 Lengkap + 6 Fitur Fleksibel & Drop-Box Soal SAS Google Drive (`2026-12-07`)
- **Profil Sekolah Lintas Peran & Statistik Rombel (`dashboard_terpadu.gs`, `view_dashboard.html`, `js_dashboard.html`):**
  - Membuka kartu **Profil & Statistik Sekolah** untuk Admin dan seluruh guru (Wali Kelas / Guru Mapel); data global keseluruhan kelas (`Total Siswa`, `Jumlah Guru`, `Per Jenjang`) tampil khusus Admin, sedangkan kartu per-rombel menampilkan **jumlah siswa sekaligus jumlah guru yang mengajar di rombel tersebut** (`guruCount`) dan daftar Mapel Nasional/Lokal mengikuti cakupan filter.
- **Sticky Filter Bar, Bekukan Kolom Nama/Header, Navigasi Panah Grid & Anti-Lag UI (`index.html`, `css.html`, `js_core.html`, `view_*.html`, `js_*.html`):**
  - Membuat bilah filter `Dashboard Bulanan` & `Dashboard Rapor` menempel ramping (`sticky`) saat scroll ke bawah.
  - Membekukan kolom **`No`** dan **`Nama`** (`sticky left-0` / `sticky left-9`) beserta header kolom (`sticky top-0`) pada seluruh tabel utama (`Laporan Bulanan`, `Analisis SAS`, `Daftar Nilai`, `Leger Akademik`, `Rekap Outstanding`, `QA Massal`, `Pusat Cetak`, dan `Heatmap Kelas`).
  - Mengaktifkan navigasi papan ketik (**Arrow Left/Right/Up/Down/Enter**) pada seluruh input grid `[data-grid-nav="1"]` sekaligus menghapus seluruh tombol panah `← Kiri / Kanan →` dan tombol inline `+ LM / ×` di tabel Daftar Nilai.
  - Memperkecil `#floatingSaveBar` menjadi pil ringkas di pojok kanan bawah, menambahkan *debounce* anti-lag pada rekap bulanan, dan menyembunyikan *scrollbar* putih tebal pada sidebar kiri (`.no-scrollbar`).
- **Akses Admin QA & Editor Indikator QA Nyaman Mata (`qa.gs`, `view_pengaturan.html`, `js_master.html`):**
  - Mengaktifkan izin Admin untuk mengedit skor QA (`canEditScores: true` pada `resolveQaAccess`).
  - Mengubah Editor Master Indikator QA menjadi tampilan pil **8 Aspek (`admQaAspectPills`)** dengan nama aspek tampil satu kali di header dan kartu uraian lebar (`<textarea rows="2">`) yang nyaman di mata.
- **Percepatan Cetak/PDF Pusat Cetak & Pewarnaan Seragam (`dashboard_terpadu.gs`, `view_pusat_cetak.html`, `js_pusat_cetak.html`, `view_sas.html`):**
  - Mengoptimalkan `buildPaketRaporDocumentServer(payload, studentIdList, forBrowserPrint)` dengan pemuatan *snapshot* tunggal, penyaringan 1 siswa lebih awal, mode URL langsung saat cetak browser, dan *cache* klien `PC_STATE.printCache`.
  - Menghapus tombol `Unduh Excel Kesiapan` dan `Segarkan Status` (otomatis *real-time*), serta menyeragamkan tombol **Cetak Browser (Biru `bg-robbaniBlue`)** dan **Unduh PDF (Merah `bg-rose-600`)**.
- **Pengaturan R-1 Style + 6 Fitur Fleksibilitas (`view_pengaturan.html`, `js_master.html`, `master.gs`, `index.html`, `js_core.html`):**
  - Merombak `view_pengaturan.html` ke tata letak R-1 (*banner* biru eksekutif, rail navigasi kiri lengket, dan 11 modul terstruktur) lengkap dengan 6 slot kartu logo (*termasuk Logo Preloader*), `tanggalLaporanBulanan` terpisah, **Bank Template Catatan Wali Kelas**, **Judul Fleksibel 5 Dokumen Rapor**, **Alat Kenaikan Kelas Massal**, **Panel Kontrol Unduhan & Kunci Edit**, serta **Tools Audit & Anomali Data (4 KPI)**.
- **Sistem Drive Pengumpulan Soal SAS Tertutup (`setup.gs`, `sas.gs`, `view_sas.html`, `js_sas.html`):**
  - Menambahkan tab ④ **Kumpul Soal SAS** dan sheet 19-kolom `PengumpulanSoalSas`. Guru dapat mengunggah berkas soal ke folder privat Google Drive tanpa pernah menerima tautan atau akses melihat/mengunduh file (`driveFileUrl` dihapus untuk non-Admin), sementara Admin dapat meninjau, mengunduh, memverifikasi, dan menghapus soal.
- **`css.html`:** Kompilasi ulang Tailwind CSS (`64 KB < 300 KB`).
- **Verifikasi penuh `verify.js`:** **33/33 pemeriksaan lolos**.
- **Auto-release Google Apps Script** ke versi **`@16`** pada deployment aktif `AKfycbyJ7Ae2peWLrgAygOnrmrSoKj-EzvWOU5aBMqrhFiZziDzkKbPRtBc9wkzMFCOsrF3nmg`.

### Audit Hardening `@17`: Enforcement Kunci/Unduhan, 5 Judul Dokumen, Tanggal Bulanan & Tombol Seragam (`2026-12-07`)
- **Penegakan Nyata Kontrol Unduhan & Kunci Edit Modul (`Kode.gs`, `laporan_bulanan.gs`, `sas.gs`, `rapor_akademik.gs`, `qa.gs`, `rapor.gs`, `dashboard_terpadu.gs`, `js_core.html`):**
  - Memperluas `isPeriodLockedForUser(user, tahun, semester, moduleKey)` untuk membaca flag `kontrolUnduhan.kunciEditBulanan/Sas/Pd/Qa/Outstanding` ketika `masterAktif` menyala, serta menerapkannya di seluruh endpoint simpan termasuk `uploadSoalSasFileServer` (lengkap dengan guard `!sheet`).
  - Menambahkan `isDownloadActionAllowedServer(user, actionType)` dan menerapkannya pada seluruh 12 endpoint cetak/PDF di backend agar non-Admin tidak bisa memanggil PDF/cetak saat dinonaktifkan Admin.
  - Memperluas `applyDownloadControlSettingsClient()` di `js_core.html` untuk menyembunyikan tombol cetak/PDF/Excel di seluruh modul sekaligus mengunci tombol simpan modul saat `kunciEdit*` aktif untuk guru.
  - Menaikkan versi *cache* server ke `ROS_SH_V5_v` dan `ROS_SNAP_V3_v` sesuai Standar #3 `/audit`.
- **Kabel Penuh 5 Judul Dokumen Rapor & Tanggal Laporan Bulanan Terpisah (`rapor_akademik.gs`, `qa.gs`, `rapor.gs`, `laporan_bulanan.gs`, `js_rapor_akademik.html`, `js_qa.html`, `js_rapor.html`, `js_laporan_bulanan.html`):**
  - Menghubungkan `set.judulDokumen` (`hasilBelajar`, `pd`, `qa1`, `qa2`, `outstanding`) pada generator PDF server maupun pratinjau klien.
  - Menghubungkan `set.tanggalLaporanBulanan` (dengan *fallback* `set.tanggalRapor`) pada cetak PDF & pratinjau serta ekspor Excel `Laporan Bulanan`.
- **Seragam Warna Tombol Cetak (Biru) / PDF (Merah), Badge Admin QA & Responsif 4 Zona (`view_cetak.html`, `view_laporan_bulanan.html`, `view_qa.html`, `view_rapor_akademik.html`, `js_qa.html`, `view_sas.html`, `js_sas.html`):**
  - Menyeragamkan seluruh tombol Cetak menjadi biru (`bg-robbaniBlue`/`bg-sky-600`) dan Unduh PDF menjadi merah (`bg-rose-600`/`bg-rose-700`) di keempat view modul.
  - Memperbaiki teks badge `#qaRoleBadge` menjadi `Admin (Edit Skor & Master QA)` serta menambahkan `min-w-0` dan `whitespace-nowrap` pada form & tabel Drop-Box Soal SAS.
- **`css.html`:** Kompilasi ulang Tailwind CSS (`64 KB < 300 KB`).
- **Verifikasi penuh `verify.js`:** **34/34 pemeriksaan lolos**.
- **Auto-release Google Apps Script** ke versi **`@17`** pada deployment aktif `AKfycbyJ7Ae2peWLrgAygOnrmrSoKj-EzvWOU5aBMqrhFiZziDzkKbPRtBc9wkzMFCOsrF3nmg`.

### UI/UX, Performa & Tata Letak Cetak `@18`: 14 Revisi Pengaturan + Cetak/PDF 1 Kelas Penuh Merged Anti-Kapasitas (`2026-12-07`)
- **Pembenahan Pengaturan & Master Data 11 Poin (`view_pengaturan.html`, `js_master.html`):**
  - Membekukan banner biru Pengaturan di atas (`sticky top-[56px] sm:top-[60px]`), membekukan panel sub-menu kiri (`lg:sticky lg:top-[156px]`, mengganti induk ke `overflow-x-clip`), menghapus 2 tombol kanan pada banner (*Audit Data Sekolah*, *Kontrol Unduhan & Kunci*), serta menghapus kotak panggilan teks *Pusat Kontrol Admin R-1 Style*.
  - Mengubah input **Default Pengembangan Diri** (`7 Materi ICB Default` & `Daftar Ekskul Default`) dari textarea bertumpuk menjadi daftar baris input terstruktur (`#pdDefaultIcbRows` & `#pdDefaultEkskulRows`, nama & keterampilan terpisah).
  - Menambahkan `whitespace-nowrap` pada header `KKM`, badge `Muatan Nasional/Lokal`, badge peran (`Wali Kelas`, `Guru Mapel`), kolom `Tahun Ajaran`, serta menyatukan baris tombol `Data Siswa` dengan menu dropdown `Excel Siswa` (`Unduh Excel` + `Impor dari Excel`) dan merapikan baris header `Akun Pengguna`.
  - Menghapus duplikasi fungsi `populateBatchPromoteDropdowns()` pada `js_master.html`.
- **Cetak Semua & Unduh Semua PDF 1 Kelas Penuh Cepat Anti-Gagal Kapasitas (`dashboard_terpadu.gs`, `js_pusat_cetak.html`):**
  - Menambahkan mode chunked `studentIds` + `chunkOnly` (`bodyHtml`) pada `getPaketRaporPrintHtmlServer` dan `generatePaketRaporKelasPDFServer` di `dashboard_terpadu.gs`.
  - Mengubah `printPaketRaporKelas()` menjadi bertahap per 5 siswa lalu digabung otomatis menjadi **1 dialog cetak browser** (dengan cache lokal & indikator progres), dan `runDownloadPaketRaporKelasPdf()` menjadi bertahap per 4 siswa lalu digabung otomatis oleh `pdf-lib` menjadi **1 file PDF utuh 1 kelas**.
- **Tata Letak Rapor Full 1 Halaman & Margin Atas Lega (`rapor_akademik.gs`, `js_rapor_akademik.html`, `css.html`, `rapor.gs`, `qa.gs`, `js_qa.html`, `js_rapor.html`, `js_laporan_bulanan.html`):**
  - Menurunkan posisi logo, judul, dan isi halaman cetak dengan menaikkan padding atas lembar (`11mm` untuk Hasil Belajar/PD/Bulanan/Outstanding, `8mm` untuk QA) dan jarak logo kop atas ke judul (`8px` / `5px`).
  - Memperbesar proporsi **Laporan Hasil Belajar** (`9.8pt` tabel / `9pt` deskripsi, `line-height: 1.25–1.26`, padding adaptif `4.5px–5.5px` di F4) agar memenuhi 1 halaman penuh secara seimbang.
- **`css.html`:** Kompilasi ulang Tailwind CSS (`65 KB < 300 KB`).
- **Verifikasi penuh `verify.js`:** **35/35 pemeriksaan lolos**.
- **Auto-release Google Apps Script** ke versi **`@18`** pada deployment aktif `AKfycbyJ7Ae2peWLrgAygOnrmrSoKj-EzvWOU5aBMqrhFiZziDzkKbPRtBc9wkzMFCOsrF3nmg`.

### UI Modern Eksekutif, Pusat Cetak Adaptif, Kop Bawah Khusus Rapor & Spasi TTD `@19` (`2026-12-07`)
- **Kop Footer Khusus File Rapor (`sas.gs`, `js_sas.html`, `view_pengaturan.html`):**
  - Menghapus `kopBawah` dari keluaran Cetak/PDF **Analisis SAS** dan **Daftar Nilai** (`kopBawahUri = ''`, `kopBawahUrl = ''`) sehingga Kop Bawah hanya tampil pada 5 jenis Rapor dan Laporan Bulanan. Memperjelas label checkbox `#setTampilkanKopAnalisis` di Pengaturan.
- **Pusat Cetak Lebih Cepat & Tata Letak Baru (`view_pusat_cetak.html`, `js_pusat_cetak.html`):**
  - Menambahkan tombol preset cepat (`Pilih Semua (5)` & `Hanya Hasil Belajar`), kartu pil checkbox rapi dengan kalkulasi langsung `#pcSelectedSummaryBadge` (`Terpilih: X jenis × Y siswa = Z halaman`), serta tombol **Cetak 1 Kelas** (`#btnPcPrintAll`) & **Unduh PDF 1 Kelas** (`#btnPcPdfAll`).
  - Mengubah ukuran batch menjadi adaptif berdasarkan jumlah jenis rapor terpilih (`Math.floor(25 / docCount)` cetak, `Math.floor(22 / docCount)` PDF) + pemrosesan paralel 2 jalur (`CONCURRENCY = 2`), sehingga cetak/PDF 1 rapor untuk 1 kelas selesai dalam **1 panggilan cepat** tanpa gagal kapasitas.
- **Naikkan Logo Atas & Rapatkan Area Tanda Tangan Anti-Tabrak (`rapor_akademik.gs`, `js_rapor_akademik.html`, `rapor.gs`, `js_rapor.html`, `js_laporan_bulanan.html`, `css.html`):**
  - Menaikkan posisi logo atas (`padding: 7.5mm 12mm 23mm 12mm` untuk Akademik/PD/F4 & `8.5mm` untuk Outstanding) serta merapatkan tinggi kotak tanda tangan Pengembangan Diri (`32px`) agar nama Kepala Sekolah bebas dari Kop Bawah.
- **Rombak Total UI Modern SaaS Berbasis Palet Robbani (`css.html`, `index.html`, `js_core.html`, `view_dashboard_bulanan.html`, `view_dashboard.html`, `js_dashboard.html`):**
  - **Sidebar Opsi A:** Gradien navy-biru Robbani dengan sudut cekung melengkung (*curved cutout* `.nav-item-active::before/::after`) menyatu ke kanvas `#f4f7fb` serta lencana ikon bulat berwarna `.nav-icon-circle` per modul (tetap rapi saat diperkecil/*collapsed*).
  - **Dashboard Bulanan & Dashboard Rapor Eksekutif:** Banner *Hero Welcome* gradien biru Robbani dengan ubin KPI *glassmorphism*, kartu metrik *progress bar*, badge status `● Live`, dan blok tombol **Aksi Cepat** penuh warna tanpa duplikasi DOM ID.
- **`css.html`:** Kompilasi ulang Tailwind CSS (`69 KB < 300 KB`).
- **Verifikasi penuh `verify.js`:** **36/36 pemeriksaan lolos**.
- **Auto-release Google Apps Script** ke versi **`@19`** pada deployment aktif `AKfycbyJ7Ae2peWLrgAygOnrmrSoKj-EzvWOU5aBMqrhFiZziDzkKbPRtBc9wkzMFCOsrF3nmg`.

### Rebranding `Raporin.id` & Executive Header Gaya A (4-Zona Responsif) `@20` (`2026-12-07`)
- **Pembaruan Nama Aplikasi ke `Raporin.id` (`index.html`, `Kode.gs`, `master.gs`, `view_pengaturan.html`, `js_master.html`, `js_core.html`, `public/index.html`, `public/manifest.json`):**
  - Mengubah merek default menjadi **`Raporin.id`** lengkap dengan normalisasi otomatis di `master.gs` (`getAppSettingsServer`) dan `Kode.gs` (`getSsrPublicBootstrapJson`) agar langsung muncul meski sebelumnya tersimpan nilai default lama `'E-Rapor Terpadu'`.
  - Memperbarui judul halaman, *preloader*, *splash screen* PWA, *Open Graph/Twitter meta*, serta `manifest.json` (`short_name: "Raporin.id"`).
  - Memulihkan pembukaan tag `<body class="bg-[#f4f7fb] ...">` pada `index.html`.
- **Header Gaya A Eksekutif & Anti-Terpotong 4 Zona (`index.html`, `css.html`, `js_core.html`):**
  - Menambahkan `.header-exec-bar` (latar putih-*frosted* ke biru langit tipis dengan siluet gelombang transparan di pojok kanan) serta garis aksen 3 warna Robbani `.header-accent-stripe` di tepi atas header (`overflow-hidden` hanya di lapisan dekoratif sehingga *popover* dropdown profil tidak pernah terpotong).
  - Menambahkan **Pil Modul Aktif** dinamis (`#headerActiveModulePill` pada tablet/PC dan `#headerMobileModuleText` ringkas di bawah judul pada HP), **Pil Status Periode** (`#headerStatusPeriodPill` menampilkan status *Aktif* hijau atau *Terkunci* kuning), **Pil Tanggal Adaptif** (penuh di desktop lebar, singkat di laptop), **Lonceng Notifikasi Persetujuan Akun** khusus Admin (`#btnHeaderPendingBell`), serta **Kapsul Avatar Profil Mini + Dropdown** (`#btnHeaderProfileMenu` / `#headerProfileDropdown`) berisi info lengkap pengguna, tanggal, tombol *Ganti Kata Sandi*, dan *Masuk/Keluar*.
- **`css.html`:** Kompilasi ulang Tailwind CSS (`70 KB < 300 KB`).
- **Verifikasi penuh `verify.js`:** **37/37 pemeriksaan lolos**.
- **Auto-release Google Apps Script** ke versi **`@21`** pada deployment aktif `AKfycbyJ7Ae2peWLrgAygOnrmrSoKj-EzvWOU5aBMqrhFiZziDzkKbPRtBc9wkzMFCOsrF3nmg`.

### Paket 1: Animasi Mikro Elegan & Profesional (GPU CSS) `@22` (`2026-12-07`)
- **Sistem Gerak Halus Non-Cetak (`css.html`, `js_core.html`):**
  - Menambahkan transisi masuk halaman (*fade + slide* 220ms `rosViewEnter` tanpa mengunci `transform` agar `sticky` tetap normal), efek memantul halus pada ikon bulat sidebar aktif (`rosIconSpring`), *hover lift* pada kartu interaktif & tombol cepat, efek tekan kenyal tombol, *zoom-fade* lembut pada Modal (`rosModalPop`) & Dropdown (`rosDropdownPop`), animasi mulus *progress bar* 4 rapor (`0.65s`), *slide-in* notifikasi *toast* (`.ros-toast-item` / `rosToastSlideIn`), kemunculan *Floating Save Bar* (`rosFloatUp`), serta goyangan lembut ikon lonceng Admin (`rosBellSway`) lengkap dengan dukungan `prefers-reduced-motion: reduce`.
- **`css.html`:** Ukuran tetap ramping (`< 75 KB < 300 KB`).
- **Verifikasi penuh `verify.js`:** **38/38 pemeriksaan lolos**.
- **Auto-release Google Apps Script** ke versi **`@22`** pada deployment aktif `AKfycbyJ7Ae2peWLrgAygOnrmrSoKj-EzvWOU5aBMqrhFiZziDzkKbPRtBc9wkzMFCOsrF3nmg`.

### Audit Berlapis 7 Lapisan, Perbaikan Sidebar/Header & Responsif 4 Zona `@24` (`2026-12-07`)
- **Sidebar & Header ([index.html](index.html), [css.html](css.html), [js_core.html](js_core.html)):**
  - Menghapus pil/notif menu aktif dari header (`#headerActiveModulePill` & `#headerMobileModuleText`) agar header bersih dan fokus.
  - Memulihkan seluruh atribut `data-accent` pada tombol sidebar serta menambahkan warna fallback solid pada `.nav-item-active .nav-icon-circle` agar ikon aktif selalu kontras jelas di mode terbuka maupun *collapsed*.
  - Menghapus padding kanan `#desktopNavMenu` (`pr-0` + `padding-right: 0 !important`) agar tab aktif membelah penuh ke tepi kanan sidebar.
  - Menambahkan `min-h-0 pb-6` pada daftar menu, merapatkan kartu sesi & gelombang bawah (`44px`), serta memberi batas latar solid pada footer sidebar agar menu terbawah tidak tertutupi teks copyright.
  - Menambahkan `nav-badges-wrap` pada pembungkus lencana Admin agar tersembunyi rapi saat sidebar diciutkan, serta `popover-safe max-w-[calc(100vw-1.5rem)]` pada dropdown profil header.
- **Audit Struktur DOM, Sticky Offset & Kebersihan CSS ([view_pengaturan.html](view_pengaturan.html), [view_dashboard.html](view_dashboard.html), [view_dashboard_bulanan.html](view_dashboard_bulanan.html), [view_input.html](view_input.html), [js_rapor.html](js_rapor.html), [css.html](css.html)):**
  - Menutup 1 tag `</div>` yang belum tertutup pada [view_pengaturan.html](view_pengaturan.html).
  - Menyelaraskan bilah *sticky* di atas `top-[58px] md:top-[76px] z-20` (dan rail kiri Pengaturan `lg:top-[174px]`) agar tidak terselip di bawah header desktop; menyesuaikan lebar grid filter Dashboard Rapor (`w-full xl:w-auto xl:flex-1 xl:min-w-[260px]`).
  - Menghapus blok CSS duplikat `Audit Responsif 4 Zona Layar` dan mengganti `shadow-2xs` menjadi `shadow-xs`.
- **`css.html`:** Kompilasi ulang Tailwind CSS (`< 80 KB < 300 KB`).
- **Verifikasi penuh `verify.js`:** **39/39 pemeriksaan lolos**.
- **Auto-release Google Apps Script** ke versi **`@24`** pada deployment aktif `AKfycbyJ7Ae2peWLrgAygOnrmrSoKj-EzvWOU5aBMqrhFiZziDzkKbPRtBc9wkzMFCOsrF3nmg`.

### Halaman Login Editorial Split-Screen Profesional `@25` (`2026-12-07`)
- **Desain Split-Screen Editorial ([index.html](index.html), [css.html](css.html), [js_core.html](js_core.html)):**
  - **Sisi Kiri (`.login-editorial-canvas`):** Kanvas Deep Navy Robbani tanpa pola kotak *diamond* maupun gelombang pojok, menampilkan *headline* rata-kiri, jendela pratinjau produk nyata (*Ringkasan Kesiapan Rapor* dengan *progress bar*), serta dukungan foto *cover* sekolah otomatis dengan *dark scrim* yang tetap kontras.
  - **Sisi Kanan (Putih Murni):** Kanvas form putih penuh tanpa efek kaca keruh, menampilkan logo resmi sekolah (`#loginFormLogo`) di atas form, label mikro di setiap input, hirarki tombol jelas (*Masuk* solid navy + pemisah `#loginRegisterDivider` + *Daftar* netral), dan tampilan ringkas di HP agar form langsung terlihat.
- **`css.html`:** Kompilasi ulang Tailwind CSS (`< 80 KB < 300 KB`).
- **Verifikasi penuh `verify.js`:** **40/40 pemeriksaan lolos**.
- **Auto-release Google Apps Script** ke versi **`@25`** pada deployment aktif `AKfycbyJ7Ae2peWLrgAygOnrmrSoKj-EzvWOU5aBMqrhFiZziDzkKbPRtBc9wkzMFCOsrF3nmg`.

### Real App Showcase Sisi Kiri, Logo Besar Tanpa Bingkai & Kredit `Etalase Banua` `@26` (`2026-12-07`)
- **Sisi Kiri Login Lebih Berdimensi ([index.html](index.html), [css.html](css.html)):**
  - Menambahkan kisi halus arsitektural (*hairline grid* `36px`) pada `.login-editorial-canvas` dan mengganti kartu pratinjau transparan menjadi **Miniatur Jendela Aplikasi Berlatar Putih Cerah** (mini sidebar Opsi A, strip metrik KKM 96%, mini grafik batang 5 bulan, daftar kesiapan rapor, dan kartu statistik mengambang *Paket PDF 1 Kelas*).
- **Logo Form Login Besar Tanpa Bingkai ([index.html](index.html)):**
  - Menghapus kotak bingkai biru tua di sekeliling `#loginFormLogo` dan memperbesar ukuran logo (`h-14 sm:h-16`) langsung di atas kanvas putih.
- **Pembaruan Kredit Pengembang (`Etalase Banua`):**
  - Mengubah seluruh kredit pengembang pada halaman login, footer sidebar, dan footer utama menjadi **Etalase Banua**.
- **`css.html`:** Kompilasi ulang Tailwind CSS (`< 80 KB < 300 KB`).
- **Verifikasi penuh `verify.js`:** **41/41 pemeriksaan lolos**.
- **Auto-release Google Apps Script** ke versi **`@26`** pada deployment aktif `AKfycbyJ7Ae2peWLrgAygOnrmrSoKj-EzvWOU5aBMqrhFiZziDzkKbPRtBc9wkzMFCOsrF3nmg`.

### Panel Kanan Login Berdimensi + Showcase Kiri Beranimasi 4 Slide `@27` (`2026-12-08`)
- **Panel Kanan Berdimensi & Terstruktur ([index.html](index.html), [css.html](css.html)):**
  - Mengubah latar kolom kanan dari putih polos menjadi kanvas `.login-form-canvas` (`#f4f7fb` + *dot pattern* tipis + pendar halus sudut kanan atas).
  - Menambahkan bilah status periode aktif (`#loginRightPeriodPill`) di atas kartu form, membingkai form dalam kartu putih bersih beraksen garis atas 3 warna Robbani, menyatukan logo besar tanpa bingkai + pemisah vertikal tipis + nama aplikasi, menyeragamkan ikon kalender di `Tahun Ajaran`, mempertegas gradien tombol **Masuk**, dan memisahkan footer rapi.
- **Showcase Kiri Beranimasi 4 Slide Interaktif ([index.html](index.html), [css.html](css.html), [js_core.html](js_core.html)):**
  - Menghidupkan jendela pratinjau dengan 4 slide bergantian otomatis tiap 4,2 detik (`Dashboard Eksekutif`, `Analisis SAS & Nilai`, `Quality Assurance & Karakter`, `Pusat Cetak Paket`) melalui `LOGIN_SHOWCASE_SLIDES` + animasi `rosSlideSwap` / `rosBarGrow` / `rosFloatGentle` — lengkap dengan 4 tombol mini sidebar yang bisa diklik langsung, posisi kartu mengambang bebas tabrak badge, serta otomatis berhenti saat pengguna sudah login (`stopLoginShowcaseCarousel`).
- **`css.html`:** Kompilasi ulang Tailwind CSS (`< 80 KB < 300 KB`).
- **Verifikasi penuh `verify.js`:** **42/42 pemeriksaan lolos**.
- **Auto-release Google Apps Script** ke versi **`@27`** pada deployment aktif `AKfycbyJ7Ae2peWLrgAygOnrmrSoKj-EzvWOU5aBMqrhFiZziDzkKbPRtBc9wkzMFCOsrF3nmg`.

### Panel Kanan Login Opsi B Terbuka Elegan + Pil Periode `@29` (`2026-12-08`)
- **Panel Kanan Kembali Terbuka & Lega ([index.html](index.html), [css.html](css.html)):**
  - Menghapus pembungkus kartu kotak, garis aksen 3px, *dot-grid*, strip kiri `Portal Terpadu Pendidik`, serta pemisah vertikal logo agar sisi kanan kembali lega seperti `@26`.
  - Menggunakan kanvas putih bersih `.login-form-canvas` (`#ffffff`) dengan 2 pendar gradien sangat lembut di sudut, mempertahankan **pil periode aktif** (`#loginRightPeriodPill`) di pojok kanan atas, **ikon kalender seragam** di `Tahun Ajaran`, tombol **Masuk** solid navy yang tegas, **logo besar tanpa bingkai**, kredit **Etalase Banua**, serta **showcase kiri beranimasi 4 slide** dari `@27`.
- **`css.html`:** Kompilasi ulang Tailwind CSS (`74.4 KB < 300 KB`).
- **Verifikasi penuh `verify.js`:** **43/43 pemeriksaan lolos**.
- **Auto-release Google Apps Script** ke versi **`@29`** pada deployment aktif `AKfycbyJ7Ae2peWLrgAygOnrmrSoKj-EzvWOU5aBMqrhFiZziDzkKbPRtBc9wkzMFCOsrF3nmg`.

### Pembaruan Paket Ikon `Raporin.id`, Cover Link `og-cover.jpg` & Cache Vercel (`2026-12-08`)
- **Pembaruan 4 Ikon Web & PWA (`public/`):**
  - Mengganti [public/favicon-32x32.png](public/favicon-32x32.png) (`32×32`), [public/icon-192.png](public/icon-192.png) (`192×192`), [public/icon-512.png](public/icon-512.png) (`512×512`, sudut transparan bersih), dan [public/apple-touch-icon.png](public/apple-touch-icon.png) (`180×180`, latar solid standar iOS) menggunakan logo baru **Raporin.id — SDIT ROBBANI**.
- **Desain Ulang Cover Preview Link (`public/og-cover.jpg`, `1200×630`):**
  - Mengganti [public/og-cover.jpg](public/og-cover.jpg) lama dengan komposisi editorial *Deep Navy* (`1200×630`, ~`125 KB`) yang diadaptasi dari referensi *showcase* login baru: logo baru `Raporin.id`, *headline* **"Satu ruang kerja untuk penilaian, laporan bulanan & rapor siswa."**, pil domain `e-rapor-sditrobbani.vercel.app`, serta miniatur jendela **Dashboard Eksekutif** (*Ketuntasan KKM 96%*, tren 5 bulan, dan *Paket PDF 1 Kelas*).
- **Cache Busting & Sinkronisasi Vercel (`public/`):**
  - Menaikkan versi aset di [public/index.html](public/index.html) (`?v=3` untuk ikon/manifest dan `og-cover.jpg?v=4`), [public/manifest.json](public/manifest.json) (`?v=3`), dan [public/sw.js](public/sw.js) (`CACHE_NAME = 'erapor-robbani-static-v3'`), lalu dirilis ke `origin/main` untuk pembaruan otomatis Vercel (tanpa mengubah skrip GAS `@29`).

### Paket 12 Revisi Akademik, PD, QA Per Jenjang & Pekan Efektif, Nama Sekolah Rapor, serta Filter Ceklis Leger `@31` (`2026-12-10`)
- **Akademik & Analisis SAS ([js_sas.html](js_sas.html)):**
  - *Tied materi deskripsi:* `joinMateriListId` dan `buildAutoDeskripsiForStudent` menampilkan **seluruh** materi yang meraih nilai tertinggi/terendah seri secara otomatis (pola `A dan B` / `A, B, dan C`).
  - *Auto-deskripsi live:* Perubahan nilai LM, nilai SAS akhir, atau nama materi LM langsung memperbarui deskripsi capaian & catatan siswa tanpa menunggu klik ulang tombol generate.
  - *Filter mapel Analisis SAS:* `getSasAllowedMapelForClass` membatasi pilihan mata pelajaran bagi akun non-Admin hanya pada mapel yang diajarkannya (`penugasanMapel`/`mapelAmpu`), sedangkan Admin tetap melihat seluruh mapel (*Mapel Diajar Sendiri* & *Mapel Guru Lain*).
- **Pengembangan Diri, Ekskul, ICB & Muatan Mapel ([master.gs](master.gs), [rapor_akademik.gs](rapor_akademik.gs), [view_pengaturan.html](view_pengaturan.html), [js_master.html](js_master.html), [view_rapor_akademik.html](view_rapor_akademik.html), [js_rapor_akademik.html](js_rapor_akademik.html)):**
  - *Isian cepat 1 kelas PD:* Bar tombol `#raPdMassalQuickBar` untuk mengisi nilai seluruh siswa sekaligus (`Semua A`, `Semua B`, predikat per kolom `A/B/C`, batch Ekskul, dan kebersihan gigi `Gigi: Bersih`).
  - *Deskripsi Ekskul 3 Fase:* Pengaturan master Ekskul mendukung `faseA` (Kls 1–2), `faseB` (Kls 3–4), dan `faseC` (Kls 5–6) dan diselesaikan otomatis per fase kelas via `resolveEkskulKetForFaseServer`/`resolveEkskulKetForFaseClient`.
  - *Materi ICB Per Jenjang:* Pengaturan `#pdIcbJenjangSel` + `#pdIcbCopyFromSel` menyimpan materi ICB per jenjang **Kelas 1–6** dan otomatis berlaku untuk seluruh rombel dalam jenjang yang sama (misal `1A`, `1B`, `1C`).
  - *Pengaturan Muatan Mapel:* Admin dapat memfilter, mengelompokkan, menambah cepat, dan mengalihkan 1-klik kelompok mapel antara **Muatan Nasional** dan **Muatan Lokal** (`quickSwitchMapelKelompok`).
- **Format Kelas & Nama Sekolah Cetak Rapor ([Kode.gs](Kode.gs), [master.gs](master.gs), [rapor.gs](rapor.gs), [sas.gs](sas.gs), [rapor_akademik.gs](rapor_akademik.gs), [laporan_bulanan.gs](laporan_bulanan.gs), [js_core.html](js_core.html), [js_rapor.html](js_rapor.html), [js_laporan_bulanan.html](js_laporan_bulanan.html)):**
  - `formatKelasFormalRapor(namaKelas, jenjang)` menampilkan tingkat kelas tanpa huruf rombel (misal `I (Satu)` .. `VI (Enam)`), dan kolom `Wali Kelas` pada laporan bulanan disesuaikan konsisten.
  - Penambahan kolom khusus **Nama Sekolah pada Cetak Rapor** (`#setNamaSekolahRapor`, `namaSekolahRapor`) di Pengaturan Sekolah yang digunakan pada seluruh Kop, judul rapor cetak/PDF, serta tanda tangan Kepala Sekolah (`getNamaSekolahRaporServer` / `getNamaSekolahRaporClient`).
- **Quality Assurance (QA) Per Jenjang & Pekan Efektif ([qa.gs](qa.gs), [dashboard_terpadu.gs](dashboard_terpadu.gs), [laporan_bulanan.gs](laporan_bulanan.gs), [view_qa.html](view_qa.html), [js_qa.html](js_qa.html)):**
  - Master indikator QA dikelola per **Kelas 1–6** (`normalizeQaJenjangServer`) dan dapat disalin antar jenjang/periode (`copyMasterQaFromSource`) tanpa memutus kompatibilitas fase lama.
  - Penambahan indikator `2.13 Melaksanakan Shalat Tahajud` (`0–8`) dan perhitungan otomatis pekan efektif per bulan (`countEffectiveWeeksInMonthServer` / `qaCountEffectiveWeeksClient`) untuk **Infaq** (`maxSkor = pekan × 2`, yakni `0–8` atau `0–10`) lengkap dengan normalisasi proporsional `(skor / maxSkor) * 2` ke indeks `0–2` dan `%`, serta dropdown skor `[data-qa-sel-cell]` di tabel input QA.
- **Filter Ceklis Rangking Leger ([view_rapor_akademik.html](view_rapor_akademik.html), [js_rapor_akademik.html](js_rapor_akademik.html), [view_dashboard.html](view_dashboard.html), [js_dashboard.html](js_dashboard.html)):**
  - Filter ceklis lengkap per mata pelajaran (`Semua`, `Nasional`, `Lokal`, `Kosongkan`, `Sembunyikan kolom tak dicentang`), opsi `Urutkan`, batas tampilan (`Top 3/5/10/Remedial`), serta kolom `Jumlah`, `Rata2`, dan `Rangking` di Leger Nilai Hasil Belajar maupun Leger Dashboard Admin (termasuk ekspor Excel & cetak).
- **`css.html`:** Kompilasi ulang Tailwind CSS (`74.84 KB < 300 KB`).
- **Verifikasi penuh `verify.js` & tag HTML:** `0` mismatch tag HTML pada 23 file & **44/44 pemeriksaan `verify.js` lolos**.
- **Auto-release Google Apps Script** ke versi **`@31`** pada deployment aktif `AKfycbyJ7Ae2peWLrgAygOnrmrSoKj-EzvWOU5aBMqrhFiZziDzkKbPRtBc9wkzMFCOsrF3nmg` dan sinkronisasi GitHub `origin/main` + Vercel.

### Paket 5 Revisi: Mapel Resmi Per Jenjang, Filter Leger Minimalis, Dashboard Gabungan 1 Pintu, Laporan Bulanan 7 Bagian & Rekap Seluruh Kelas `@32` (`2026-12-17`)
- **Daftar Mapel Resmi Per Jenjang & CRUD Lengkap ([setup.gs](setup.gs), [master.gs](master.gs), [view_pengaturan.html](view_pengaturan.html), [modals.html](modals.html), [js_master.html](js_master.html)):**
  - Memperbarui `getOfficialDefaultMapelRowsServer` (14 baris resmi: termasuk `Bahasa Inggris` **Muatan Lokal** Kelas `1,2`, `Bahasa Inggris` **Muatan Nasional** Kelas `3,4,5,6`, `IPAS` `3..6`, `TIK` `1,2,3,4`, `Koding dan Kecerdasan Artifisial` `5`, dan `Pendidikan Al Quran` `6`).
  - Menambahkan filter pil jenjang (`Semua`, `Kls 1–2`, `Kls 3–4`, `Kls 5`, `Kls 6`), kotak centang 6 jenjang pada modal Tambah/Edit Mapel (`#modalMapel`), serta tombol non-destruktif **Terapkan Mapel Resmi** (`syncOfficialMapelDefaultsServer` / `syncOfficialMapelDefaultsAction`) untuk sinkronisasi cepat tanpa merusak data nilai yang ada.
- **Filter Leger Minimalis ([view_rapor_akademik.html](view_rapor_akademik.html), [js_rapor_akademik.html](js_rapor_akademik.html), [view_dashboard.html](view_dashboard.html), [js_dashboard.html](js_dashboard.html)):**
  - Merapikan bilah filter Leger pada Rapor Hasil Belajar (`#raLegerFilterCard`) dan Leger Dashboard Admin (`#dashLedgerFilterWrap`) menjadi 1 baris ringkas (`Urutkan`, `Tampilkan`, tombol dropdown `Pilih Mapel (X/Y) ▾`), dengan panel ceklis (`#raLegerMapelCheckboxBox` & `#dashLedgerMapelBox`) disembunyikan secara default hingga diklik.
- **Dashboard Gabungan 1 Pintu & Sederhana ([index.html](index.html), [js_core.html](js_core.html), [view_dashboard.html](view_dashboard.html), [view_dashboard_bulanan.html](view_dashboard_bulanan.html), [js_dashboard.html](js_dashboard.html), [dashboard_terpadu.gs](dashboard_terpadu.gs)):**
  - Menggabungkan menu `Dashboard Bulanan` dan `Dashboard Rapor` menjadi 1 menu utama **`Dashboard`** dengan tampilan berbasis peran yang bersih: **Mode Guru / Wali Kelas** (4 kartu capaian/progres + daftar tugas yang perlu dilengkapi + daftar siswa perlu bimbingan) dan **Mode Admin / Pimpinan** (strip profil sekolah ringkas + 3 tab rapi: `1. Ringkasan Sekolah`, `2. Rekap Bulanan Seluruh Kelas`, `3. Analisis Nilai & Leger`).
- **Modul Laporan Bulanan Format FIX 7 Bagian + Opsi A Kehadiran ([setup.gs](setup.gs), [master.gs](master.gs), [laporan_bulanan.gs](laporan_bulanan.gs), [view_pengaturan.html](view_pengaturan.html), [js_master.html](js_master.html), [view_laporan_bulanan.html](view_laporan_bulanan.html), [js_laporan_bulanan.html](js_laporan_bulanan.html)):**
  - Menambahkan sheet `LaporanBulananProgram` & `CatatanAnekdot`, kolom `Terlambat` pada `LaporanBulanan`, serta pengaturan target Numerasi (`1..6`), Literasi (`1-2`, `3-4`, `5-6`), dan tema My Project pada Pengaturan > Laporan Bulanan (`targetProgram`).
  - Menghadirkan 7 sub-tab terintegrasi di dalam `① Input`: `1. Kehadiran & Pembiasaan` (dengan kartu rekap otomatis **Kehadiran LAPBUL Kelas** Opsi A + sinkron ke Pengembangan Diri), `2. Laporan QA` (tarik otomatis 8 aspek + Evaluasi/RTL), `3. ASIK` (toggle `0/1` mingguan Arabic/English + skor semester `/30`), `4. Numerasi` (vs target jenjang × pekan efektif), `5. Literasi` (target jenjang + `% Laporan ≤100%`), `6. Catatan Anekdot` (CRUD + modal konfirmasi), dan `7. My Project & SLC` (skala `1–4` → `/60`).
- **Rekap Laporan Bulanan Seluruh Kelas 1A–6D ([laporan_bulanan.gs](laporan_bulanan.gs), [view_dashboard.html](view_dashboard.html), [js_dashboard.html](js_dashboard.html)):**
  - Endpoint `getRekapLaporanBulananSekolahServer` mengagregasi rekap seluruh kelas (QA 8 aspek, ASIK, Numerasi, Literasi, Kehadiran & Kedisiplinan, Catatan Anekdot, dan My Project) dalam mode `Bulan Aktif` atau `Rekap Semester`, lengkap dengan ekspor Excel `.xlsx` (`exportRekapBulananSekolahExcel`).
- **`css.html`:** Kompilasi ulang Tailwind CSS (`75 KB < 300 KB`).
- **Verifikasi penuh `verify.js` & tag HTML:** `0` mismatch tag HTML pada seluruh file `.html` & **45/45 pemeriksaan `verify.js` lolos**.
- **Auto-release Google Apps Script** ke versi **`@32`** pada deployment aktif `AKfycbyJ7Ae2peWLrgAygOnrmrSoKj-EzvWOU5aBMqrhFiZziDzkKbPRtBc9wkzMFCOsrF3nmg` dan sinkronisasi GitHub `origin/main` + Vercel.

### Paket Penyempurnaan Laporan Bulanan, Literasi 1–6, My Project & Jabatan Lengkap `@33` (`2026-12-18`)
- **Urutan Tab Laporan Bulanan Sesuai Sheet Excel & 6 Bulan Penuh/Semester ([laporan_bulanan.gs](laporan_bulanan.gs), [view_laporan_bulanan.html](view_laporan_bulanan.html), [js_laporan_bulanan.html](js_laporan_bulanan.html)):**
  - Urutan 7 sub-tab di dalam `① Input` disamakan persis dengan workbook Excel resmi: `1. Laporan QA`, `2. ASIK`, `3. Numerasi`, `4. Literasi`, `5. Kehadiran`, `6. Catatan Anekdot`, dan `7. My Project & SLC`.
  - Pilihan bulan Laporan Bulanan dilengkapi 6 bulan penuh per semester: **Ganjil (`Juli`–`Desember`)** & **Genap (`Januari`–`Juni`)** tanpa mengubah bulan 5-kolom milik Rapor QA (`NilaiQa`).
- **Laporan QA & Kehadiran Khusus Bulan Terpilih & Input Langsung ([laporan_bulanan.gs](laporan_bulanan.gs), [view_laporan_bulanan.html](view_laporan_bulanan.html), [js_laporan_bulanan.html](js_laporan_bulanan.html)):**
  - **Laporan QA (`#lbPartQa`):** Hanya menampilkan 1 baris bulan terpilih dengan 8 kolom input langsung persentase QA bernama aspek lengkap + *Evaluasi & Tindak Lanjut pada Poin Paling Rendah* serta tombol **Tarik Otomatis dari Rapor QA** (`pullLbQaFromRaporAction`) tanpa memindahkan halaman.
  - **Kehadiran (`#lbPartKehadiran`):** Menampilkan tabel rekap 1 baris khusus bulan terpilih sesuai format LAPBUL Excel (`Hari Efektif`, `Izin`, `Sakit`, `Alfa`, `Terlambat` → otomatis `% Kehadiran` & `% Kedisiplinan` via `KEHADIRAN_RINGKAS`), sedangkan rincian per siswa tersedia di panel lipat opsional `#lbKehadiranSiswaBody`.
- **Pekan Kalender Otomatis untuk ASIK & Numerasi ([laporan_bulanan.gs](laporan_bulanan.gs), [js_laporan_bulanan.html](js_laporan_bulanan.html)):**
  - `lbGetMonthEffectiveWeeksCountServer` dan `lbMonthToNumServer` menghitung jumlah pekan efektif kalender (`4` atau `5` pekan) dari Tahun Ajaran + Bulan berjalan; kolom `P1..P4` atau `P1..P5` di ASIK & Numerasi menyesuaikan dinamis.
- **Target Buku Literasi Dipecah Per Jenjang 1–6 ([master.gs](master.gs), [view_pengaturan.html](view_pengaturan.html), [js_master.html](js_master.html), [view_laporan_bulanan.html](view_laporan_bulanan.html)):**
  - Target Literasi di Pengaturan > Laporan Bulanan kini dapat diatur terpisah untuk **Kelas 1 s.d. Kelas 6** (`#setLitTarget1`..`#setLitTarget6`) lengkap dengan tombol pintas Admin di tab Literasi.
- **Navigasi My Project & Tampilan Jabatan/Role Lengkap ([js_core.html](js_core.html), [dashboard_terpadu.gs](dashboard_terpadu.gs), [view_dashboard.html](view_dashboard.html), [js_dashboard.html](js_dashboard.html)):**
  - Menambahkan `data-grid-arrow-spin="1"` pada `#lbMyProjectTbody` agar panah `↑`/`↓` mengubah angka skala `1–4` sedangkan tombol `Enter` langsung turun ke siswa berikutnya di kolom yang sama.
  - Menambahkan `formatUserRoleDetailClient` di [js_core.html](js_core.html) (Sidebar, Header, Dropdown Profil & Login) serta daftar akun guru lengkap `guruList` (`#dashProfGuruList`) pada Rincian Kelas & Mapel Admin, plus strip ringkasan rata-rata Kelas 1–6 & Sekolah (`#dashRekapJenjangSummary`) di Tab 2 Rekap Bulanan Seluruh Kelas.
- **`css.html`:** Kompilasi ulang Tailwind CSS (`75 KB < 300 KB`).
- **Verifikasi penuh `verify.js` & tag HTML:** `0` mismatch tag HTML pada seluruh file `.html` & **46/46 pemeriksaan `verify.js` lolos**.
- **Auto-release Google Apps Script** ke versi **`@33`** pada deployment aktif `AKfycbyJ7Ae2peWLrgAygOnrmrSoKj-EzvWOU5aBMqrhFiZziDzkKbPRtBc9wkzMFCOsrF3nmg` dan sinkronisasi GitHub `origin/main` + Vercel.

### Paket Penyempurnaan Laporan Bulanan Tanpa Scroll, Toggle Reset, AI Anekdot Hybrid & Dropdown Multi-Mapel `@34`
- **Laporan QA Berdiri Sendiri & Kartu Grid 4×2 Tanpa Scroll ([view_laporan_bulanan.html](view_laporan_bulanan.html), [js_laporan_bulanan.html](js_laporan_bulanan.html)):**
  - Menghapus tombol **Tarik Otomatis dari Rapor QA** (`btnLbPullQaRapor` / `pullLbQaFromRaporAction`) dan auto-override `qaAutoBulanAktif` dari Laporan Bulanan QA agar data QA bulanan murni berdiri sendiri (arah tarik Rapor ← Laporan Bulanan akan dibahas pada tahap berikutnya).
  - Mengubah input 8 aspek QA dari tabel memanjang menjadi tata letak **4×2 kartu grid responsif** (`#lbQaCardsGrid`) lengkap dengan rata-rata bulan aktif (`#lbQaActiveAvgCell`) dan evaluasi poin terendah.
- **Kehadiran & Kedisiplinan 2-Panel Non-Scrolling ([view_laporan_bulanan.html](view_laporan_bulanan.html), [js_laporan_bulanan.html](js_laporan_bulanan.html)):**
  - Mengganti tabel horizontal Kehadiran dengan **2-panel tanpa scroll horizontal**: panel kiri berisi 5 input ringkas (`Hari Efektif`, `Izin`, `Sakit`, `Alfa`, `Terlambat`) + jumlah siswa, dan panel kanan berisi 2 kartu kalkulasi otomatis (`% Kehadiran` via `#lbLapPctHadir` & `% Kedisiplinan` via `#lbLapPctDisiplin` + `#lbLapTelatVal`).
- **Tombol Cepat Toggle `Semua ↔ Reset` di ASIK & My Project + SLC ([view_laporan_bulanan.html](view_laporan_bulanan.html), [js_laporan_bulanan.html](js_laporan_bulanan.html)):**
  - **ASIK (`#btnLbAsikQuickAll`):** otomatis berubah dari **Semua 1 (Pekan Efektif)** menjadi **Reset (Semua 0)** saat seluruh sel pekan efektif bernilai `1`, dan kembali ke **Semua 1 (Pekan Efektif)** setelah direset (`isLbAsikAllOne`, `updateLbAsikToggleBtnUI`, `fillLbAsikQuickAll`).
  - **My Project & SLC (`#btnLbMpAll3`, `#btnLbMpAll4`):** otomatis beralih menjadi **Reset `3`/`4` → `0`** saat seluruh skor kriteria berisi `3` atau `4`, dan kembali menjadi **Semua 3** / **Semua 4** setelah direset (`isLbMyProjectAllScore`, `updateLbMyProjectToggleBtnsUI`, `toggleLbMyProjectQuickAll`).
- **Penyempurnaan Catatan Anekdot dengan AI Hybrid ([laporan_bulanan.gs](laporan_bulanan.gs), [master.gs](master.gs), [view_pengaturan.html](view_pengaturan.html), [js_master.html](js_master.html), [view_laporan_bulanan.html](view_laporan_bulanan.html), [js_laporan_bulanan.html](js_laporan_bulanan.html)):**
  - Menambahkan tombol **✨ Sempurnakan dengan AI** (`#btnLbRefineAnekdotAi` → `refineLbAnekdotWithAiAction`) di Form Catatan Anekdot.
  - Menggunakan arsitektur Hybrid (`refineCatatanAnekdotAiServer`): memanggil Gemini 2.0 Flash via `UrlFetchApp.fetch` apabila `ROS_GEMINI_API_KEY` dikonfigurasi di Pengaturan > Laporan Bulanan (`#setGeminiApiKey`, `#setGeminiKeyStatus`, `#btnClearGeminiKey`), dan otomatis jatuh ke **penyusun narasi lokal** (`refineCatatanAnekdotLocalServer`) bila kunci AI belum diisi/offline. API Key disimpan privat di `PropertiesService.getScriptProperties()` (`geminiAiConfigured` boolean only, anti-leak).
- **Dropdown Profil & Multi-Mapel Anti-Sesak ([index.html](index.html), [js_core.html](js_core.html)):**
  - Jika guru mengampu lebih dari 2 mata pelajaran, tampilan ringkas Sidebar/Header/Login otomatis diringkas menjadi `N Mapel` (`formatUserRoleDetailClient`), sementara daftar lengkap seluruh mapel yang diampu ditampilkan rapi sebagai **pil/chip terbungkus** di dalam `#headerProfileDropdown` (`#headerDropdownMapelChips` via `renderHeaderDropdownRoleChips`).
- **`css.html`:** Kompilasi ulang Tailwind CSS (`75.45 KB < 300 KB`).
- **Verifikasi penuh `verify.js` & tag HTML:** `0` mismatch tag HTML pada seluruh file `.html` & **47/47 pemeriksaan `verify.js` lolos**.
- **Auto-release Google Apps Script** ke versi **`@34`** pada deployment aktif `AKfycbyJ7Ae2peWLrgAygOnrmrSoKj-EzvWOU5aBMqrhFiZziDzkKbPRtBc9wkzMFCOsrF3nmg` dan sinkronisasi GitHub `origin/main` + Vercel.

### Hotfix `@35`: Perbaikan `escapeHtmlClient` pada Dropdown Profil Multi-Mapel
- **Perbaikan `ReferenceError` pasca-login ([js_core.html](js_core.html#L1823)):**
  - Mengubah pemanggilan `escapeHtml(mp)` menjadi `escapeHtmlClient(mp)` di `renderHeaderDropdownRoleChips()` agar `applyAuthUIState()` tidak terhenti setelah login, sehingga tombol `Keluar`, daftar kelas, dan seluruh inputan Laporan Bulanan tampil normal.
- **Pencegahan regresi (`verify.js` Check #47):** Menambahkan pemeriksaan bahwa tidak ada pemanggilan `\bescapeHtml\(` di seluruh file `.html` dan menambahkan tes unit `renderHeaderDropdownRoleChips`.
- **Auto-release Google Apps Script** ke versi **`@35`** pada deployment aktif `AKfycbyJ7Ae2peWLrgAygOnrmrSoKj-EzvWOU5aBMqrhFiZziDzkKbPRtBc9wkzMFCOsrF3nmg` dan sinkronisasi GitHub `origin/main` + Vercel.

### Paket Dashboard Berbasis Peran Wali Kelas & Guru Mapel `@36`
- **Rekap 7 Bagian Laporan Bulanan di Dashboard Wali Kelas ([dashboard_terpadu.gs](dashboard_terpadu.gs), [view_dashboard.html](view_dashboard.html), [js_dashboard.html](js_dashboard.html)):**
  - `getUnifiedDashboardData()` kini menghitung `waliBulananRekap` (memprioritaskan input `KEHADIRAN_RINGKAS` dan rekap per komponen `QA_EVAL`, `ASIK`, `NUMERASI`, `LITERASI`, `KEHADIRAN_RINGKAS`/per-siswa, `CatatanAnekdot`, dan `MY_PROJECT`).
  - Menambahkan blok **Rekap Laporan Bulanan Kelas** (`#dashWaliBulananRekapCard` & `#dashWaliBulananRekapGrid`) tepat di bawah 4 KPI Wali Kelas dengan 7 kartu ringkasan interaktif yang langsung membuka tab Laporan Bulanan terkait saat diklik (`openLaporanBulananPartFromDash`).
- **Dashboard Khusus Guru Mapel 100% Fokus Analisis SAS & Nilai ([dashboard_terpadu.gs](dashboard_terpadu.gs), [view_dashboard.html](view_dashboard.html), [js_dashboard.html](js_dashboard.html)):**
  - Filter **Bulan** dan tombol/kartu Laporan Bulanan disembunyikan untuk Guru Mapel non-Admin; periode header disederhanakan menjadi Tahun Ajaran, Semester & Kelas.
  - Menampilkan 4 kartu KPI SAS simetris (`Progres Input Nilai`, `Rata-rata Mapel` + `Min/Maks`, `Ketuntasan KKM`, dan `Analisis Butir Soal SAS`), tabel **Progres Mapel & Kelas yang Saya Ajar** (`#tbodyDashMapelAssignments` dengan tombol pintas `Isi SAS →` ke konteks kelas-mapel via `openSasContextFromDash`), serta tabel **Siswa Perlu Remedial (Mapel Saya)** (`#tbodyDashMapelRemedial`) tanpa data absensi/alpha milik Wali Kelas (`earlyWarning` memfilter murni nilai di bawah KKM saat `isGuruMapel`).
- **`css.html`:** Kompilasi ulang Tailwind CSS (`75.85 KB < 300 KB`).
- **Verifikasi penuh `verify.js` & tag HTML:** `0` mismatch tag HTML pada seluruh file `.html` & **48/48 pemeriksaan `verify.js` lolos**.
- **Auto-release Google Apps Script** ke versi **`@36`** pada deployment aktif `AKfycbyJ7Ae2peWLrgAygOnrmrSoKj-EzvWOU5aBMqrhFiZziDzkKbPRtBc9wkzMFCOsrF3nmg` dan sinkronisasi GitHub `origin/main` + Vercel.

### Penyempurnaan Banner Sticky Dashboard Guru & Wali Kelas `@37`
- **Banner "Selamat Datang" Ikut Sticky Tanpa Tumpang Tindih ([view_dashboard.html](view_dashboard.html), [js_dashboard.html](js_dashboard.html)):**
  - Membungkus bar filter dan banner biru `#dashGuruHeroBanner` dalam `#dashStickyTopWrap` (`sticky top-[58px] md:top-[76px] z-20`) serta mengontrol visibilitasnya di `loadDashboardData()` sehingga banner tetap menempel rapi di atas saat halaman di-scroll.
- **Verifikasi & Auto-release** ke versi **`@37`** pada deployment aktif `AKfycbyJ7Ae2peWLrgAygOnrmrSoKj-EzvWOU5aBMqrhFiZziDzkKbPRtBc9wkzMFCOsrF3nmg` + GitHub `origin/main` + Vercel.

### Baris 4 Kartu KPI Sticky Dashboard Guru Mapel & Wali Kelas `@38`
- **4 Kartu KPI Ikut Mengambang Bersama Filter & Banner ([view_dashboard.html](view_dashboard.html), [js_dashboard.html](js_dashboard.html)):**
  - Memindahkan grid 4 kartu KPI Wali Kelas (`#dashWaliKpiStickyStrip`) dan Guru Mapel (`#dashMapelKpiStickyStrip`) ke dalam `#dashStickyTopWrap` (`sticky top-[58px] md:top-[76px] z-20`) dengan latar `bg-[#f4f7fb]/95 backdrop-blur-sm` agar kartu tetap menempel rapi di bawah banner biru saat daftar tugas/siswa di-scroll.
- **Verifikasi & Auto-release** ke versi **`@38`** pada deployment aktif `AKfycbyJ7Ae2peWLrgAygOnrmrSoKj-EzvWOU5aBMqrhFiZziDzkKbPRtBc9wkzMFCOsrF3nmg` + GitHub `origin/main` + Vercel.

### Paket 16 Revisi Brankas Soal Per Jenjang, Profil Kelas Walas, ASIK/Numerasi/Literasi/Kehadiran & Pengaturan Guru `@39`
- **Dashboard & Sidebar ([view_dashboard.html](view_dashboard.html), [js_dashboard.html](js_dashboard.html), [dashboard_terpadu.gs](dashboard_terpadu.gs), [js_core.html](js_core.html)):**
  - Menghapus tombol **Unduh Excel** di bar header Dashboard untuk semua role dan menghapus 2 tombol pintas di banner biru **Selamat Datang**.
  - Menambahkan kartu **Profil Kelas Saya** (`#dashWaliClassProfileCard`) di Dashboard Wali Kelas (jumlah siswa total, rincian `L` & `P`, jumlah & daftar guru pengajar beserta mapelnya, serta daftar mapel Muatan Nasional & Lokal).
  - Sidebar desktop kini selalu default **terbuka** setiap kali aplikasi pertama kali dibuka (`sbElBoot.classList.remove('sidebar-collapsed')`).
- **Brankas Soal SAS Per Jenjang, OAuth Drive & Verifikasi + Notifikasi Guru ([appsscript.json](appsscript.json), [sas.gs](sas.gs), [view_sas.html](view_sas.html), [js_sas.html](js_sas.html)):**
  - Menambahkan `oauthScopes` Drive eksplisit di `appsscript.json` serta fungsi 1× Run `otorisasiDriveSekali()` di `sas.gs` agar Admin dapat menyetujui izin Google Drive satu kali.
  - Folder soal di Google Drive diubah menjadi **per jenjang (`Jenjang Kelas 1`–`6`)** dengan 6 kartu filter folder di tampilan Admin (`#sasSoalJenjangGrid`) + tombol tautan langsung Buka Drive.
  - Menambahkan tombol **✓ Verifikasi** & **Revisi** untuk Admin serta **notifikasi guru** (`#sasGuruVerifNotif` & `#dashGuruNotifBanner` via `getGuruNotificationsServer`) saat soal diverifikasi atau pengajuan kelas/mapel diproses.
- **Analisis SAS Hanya Mapel Diampu Tanpa Bintang (`js_sas.html`):**
  - Seluruh role (Admin, Wali Kelas, maupun Guru Mapel) kini hanya melihat mata pelajaran yang benar-benar diampu pada kelas tersebut tanpa `<optgroup>` `Guru Lain` dan tanpa simbol bintang `★`.
- **Laporan Bulanan ([view_laporan_bulanan.html](view_laporan_bulanan.html), [js_laporan_bulanan.html](js_laporan_bulanan.html)):**
  - **ASIK:** urutan kolom dibalik menjadi **English (Biru)** di kiri dan **Arabic (Hijau)** di kanan.
  - **Numerasi:** navigasi panah `↑`/`↓` + `Enter` (`data-grid-arrow-spin="1"`), `max` mengikuti target jenjang, tombol **Isi Target** (`fillLbNumerasiTargetAll`), tombol **Reset** (`resetLbNumerasiAll`), serta pintasan Admin **Atur Target (1–6)**.
  - **Literasi:** tombol toggle **Semua 1 ↔ Reset (Semua 0)** (`toggleLbLiterasiFillOne`) dan dukungan arrow spin.
  - **Kehadiran:** **Hari Efektif** terisi otomatis `5 × jumlah pekan efektif kalender` (`20`/`25` hari) untuk bulan yang belum disimpan, namun tetap bisa diedit manual.
- **Menu Pengaturan Guru & Approval Admin ([auth.gs](auth.gs), [index.html](index.html), [view_pengaturan.html](view_pengaturan.html), [js_core.html](js_core.html), [js_master.html](js_master.html)):**
  - Menambahkan menu **Pengaturan Saya** (`#viewGuruSettings`) khusus Wali Kelas & Guru Mapel (3 tab: *Akun & Profil*, *Ajukan Perubahan Kelas & Mapel* dengan status menunggu approval Admin, serta *Tambah Siswa* khusus Wali Kelas).
  - Menambahkan panel **Pengajuan Perubahan Kelas & Mapel Guru** (`#adminProfileReqCard`) di **Pengaturan Admin → Pengguna & Sandi** dengan tombol **Setujui** / **Tolak**.
- **Verifikasi & Auto-release** ke versi **`@39`** pada deployment aktif `AKfycbyJ7Ae2peWLrgAygOnrmrSoKj-EzvWOU5aBMqrhFiZziDzkKbPRtBc9wkzMFCOsrF3nmg` + GitHub `origin/main` + Vercel.

### Audit Menyeluruh 11 Standar & Hardening `@40`
- **State Kosong Analisis SAS ([js_sas.html](js_sas.html)):** Menambahkan `renderSasEmptyNoMapelState()` sehingga saat pengguna (mis. Admin murni) tidak mengampu mapel pada kelas terpilih, tabel lama dibersihkan dan tombol edit disembunyikan.
- **Hardening Backend & Notifikasi Antrean Admin ([sas.gs](sas.gs), [auth.gs](auth.gs), [rapor.gs](rapor.gs)):**
  - `copySasConfigFromClass` kini memanggil `invalidateAppCaches()` secara eksplisit saat salin berhasil.
  - `updateOwnAccountNameServer` menambahkan penjaga eksplisit `if (!found)` bila akun tidak ditemukan di `DataPengguna`.
  - `getUsersForManagement` & `getInitialBundle` ikut menghitung pengajuan perubahan kelas/mapel berstatus `Menunggu` ke `pendingCount` / `pendingUserCount` agar lencana kuning sidebar Admin akurat.
- **Responsif 4 Zona HP (`< 768px`) ([view_dashboard.html](view_dashboard.html)):** Mengubah `#dashStickyTopWrap` menjadi `md:sticky top-[58px] md:top-[76px]` agar di tablet/desktop tetap mengambang penuh, sementara di layar HP kecil area scroll tidak tertutup blok filter + banner + 4 KPI.
- **Kelengkapan Mock Pratinjau Lokal ([js_core.html](js_core.html)):** Menambahkan mock fallback untuk 8 endpoint terbaru (`getGuruNotificationsServer`, `updateOwnAccountNameServer`, `submitProfileChangeRequestServer`, `getProfileChangeRequestsServer`, `reviewProfileChangeRequestAdminServer`, `refineCatatanAnekdotAiServer`, `getDaftarSoalSasServer`, `updateStatusSoalSasAdminServer`).
- **Verifikasi & Auto-release** ke versi **`@40`** pada deployment aktif `AKfycbyJ7Ae2peWLrgAygOnrmrSoKj-EzvWOU5aBMqrhFiZziDzkKbPRtBc9wkzMFCOsrF3nmg` + GitHub `origin/main` + Vercel.

### Audit Cleanup `@41`
- **Hapus fungsi yatim ([js_dashboard.html](js_dashboard.html)):** Menghapus `exportDashboardMutuExcel()` yang tombolnya sudah dihapus di `@39` (fungsi `exportDashboardReadinessExcel()` tetap dipertahankan).
- **Verifikasi & Auto-release** ke versi **`@41`** pada deployment aktif `AKfycbyJ7Ae2peWLrgAygOnrmrSoKj-EzvWOU5aBMqrhFiZziDzkKbPRtBc9wkzMFCOsrF3nmg` + GitHub `origin/main` + Vercel.

### Paket Revisi Lintas Jenjang, Rekap Admin, Tabel Pantau 7 Komponen Bulanan + Rapor `X/4` `@42`
- **Pilihan Kelas Lintas Jenjang (1A–6D) di Pengaturan Guru ([rapor.gs](rapor.gs), [js_core.html](js_core.html), [js_master.html](js_master.html)):**
  - `getInitialBundle()` kini menyertakan `allActiveKelas` (seluruh rombel aktif sekolah 1A–6D) agar Wali Kelas & Guru Mapel pada **Pengaturan Saya → Ubah Kelas & Mapel** bisa memilih kelas ajar di seluruh jenjang (Kelas 1 s.d. Kelas 6), lengkap dengan fallback `getLoginBootstrap`.
- **Menu Laporan Bulanan Admin = Rekap Seluruh Kelas ([view_laporan_bulanan.html](view_laporan_bulanan.html), [js_laporan_bulanan.html](js_laporan_bulanan.html), [js_dashboard.html](js_dashboard.html)):**
  - Admin murni langsung melihat **Rekap Laporan Bulanan Seluruh Kelas (1A–6D)** (`#lbAdminRekapPanel`) lengkap dengan 7 kategori, filter Bulan/Semester, ringkasan rata-rata Kelas 1–6 & Sekolah, serta tombol **Unduh Excel Rekap**.
  - Admin yang merangkap **Wali Kelas** memperoleh switcher `#lbAdminModeSwitcher` (*Rekap Seluruh Kelas* ↔ *Input Kelas Binaan*).
- **Tabel Pantau Dashboard Admin: 7 Komponen Laporan Bulanan Lengkap + Rapor `X/4` ([dashboard_terpadu.gs](dashboard_terpadu.gs), [view_dashboard.html](view_dashboard.html), [js_dashboard.html](js_dashboard.html)):**
  - Menyatukan kalkulasi 7 komponen bulanan per kelas di `computeClassBulananMetricsInternal`.
  - Kolom tabel diperbarui menjadi: `Kelas & Wali | Siswa | QA | ASIK | Num | Lit | Hadir | Anekdot | MyProj | Rapor (X/4) | Aksi`, serta Excel kesiapan disinkronkan.
- **Perbaikan Scoping `Tugas Saya` (Outstanding KPI) ([dashboard_terpadu.gs](dashboard_terpadu.gs)):**
  - Menambahkan `outKelasFilter` agar kartu Rapor Outstanding pada mode `Tugas Saya` milik Admin+Wali Kelas hanya menghitung siswa kelas binaannya (`6/6`, bukan `50/50`).
- **Verifikasi & Auto-release** ke versi **`@42`** pada deployment aktif `AKfycbyJ7Ae2peWLrgAygOnrmrSoKj-EzvWOU5aBMqrhFiZziDzkKbPRtBc9wkzMFCOsrF3nmg` + GitHub `origin/main` + Vercel.




