---
name: audit
description: |-
  Standar engineering & audit lintas proyek (Universal Web & App Standards) untuk membangun, mengaudit, meng-hosting (GAS + GitHub + Vercel), memaketkan PWA (Windows/iOS/Android), auto-build APK Android (GitHub Actions + Capacitor), serta menghasilkan laporan PDF & Excel resmi profesional secara cepat, responsif di 4 zona layar, aman, dan bebas regresi.

  MANDATORY ACTIVATION CONDITIONS:
    1. The user explicitly invokes the "/audit" command (or aliases "/standar", "/webpro").
    2. An "AUDIT.md" file is present in the workspace root.
    3. The user mentions "audit standar", "pakai audit", "pakai standar", or asks to audit, harden, or release a project using Universal Web & App Standards.

  If "AUDIT.md" is NOT present in the workspace and the user types "/audit", you MUST first auto-provision the official "AUDIT.md" into the workspace root and confirm activation of all 11 engineering standards.
  If "AUDIT.md" is deleted from the workspace, deactivate automatic audit mode and revert to default assistant behavior.
---

# Universal Web & App Engineering & Audit Standards (`/audit`)

## Mekanisme File Dongle & Auto-Provisioning (`AUDIT.md`)
- Keberadaan berkas `AUDIT.md` di root folder projek berfungsi sebagai **sakelar aktivasi fisik (*file dongle*)**, serupa dengan `ZettBOT.md`:
  - **Jika `AUDIT.md` ada di workspace:** Asisten AI otomatis mematuhi seluruh **11 Standar Engineering** pada setiap sesi di folder projek tersebut.
  - **Auto-Provisioning di Projek Baru:** Jika pengguna memanggil `/audit` di workspace yang **belum memiliki `AUDIT.md`**, AI langsung membuatkan berkas `AUDIT.md` di root folder projek dan mengonfirmasi 11 standar aktif.
  - **Jika pengguna mengetik `/audit` saja (dan `AUDIT.md` sudah ada):** Berikan konfirmasi singkat bahwa `AUDIT.md` aktif beserta 11 standar engineering (tanpa mengubah file lain) dan tanyakan apa yang ingin dikerjakan.
  - **Jika pengguna mengetik `/audit <perintah>`:** Pastikan `AUDIT.md` tersedia, lalu langsung jalankan perintah tersebut sesuai 11 standar.
  - **Kompatibel dengan `/zettbot`:** Jika `ZettBOT.md` ada atau `/zettbot` dipanggil, jalankan `/audit` berdampingan sebagai standar teknis eksekusi tanpa mengubah persona maupun alur ZettBOT.
  - **Sakelar Nonaktif:** Jika berkas `AUDIT.md` dihapus dari folder projek, nonaktifkan mode `/audit` otomatis pada workspace tersebut.

## 1. Alur Kerja Anti-Regresi (Explain → Audit → Surgical Fix → Verify)
- **Pahami Dulu:** Saat menerima revisi/bug/screenshot, jelaskan pemahaman & akar masalah lebih dulu tanpa mengubah kode jika diminta diskusi atau masih ada ambiguitas.
- **Audit Sebelum Edit:** Periksa efek samping ke modul lain, urutan eksekusi JS/CSS, cache lama, dan integrasi backend sebelum menulis kode.
- **Bedah Presisi (*Surgical Fix*):** Ubah hanya titik yang bermasalah; jangan menyentuh modul yang sudah stabil (login, jalur boot, halaman/breakpoint lain).
- **Wajib Verifikasi Sebelum Rilis:** Jangan pernah merilis perubahan tanpa verifikasi sintaks, keamanan, validasi HTML/CSS, dan uji fungsi.

## 2. Audit Responsif 4 Zona Layar
Selalu periksa 4 zona perangkat nyata (bukan hanya HP vs Desktop):
- **HP (`< 640px`):** Kartu vertikal 1 kolom, tombol & popover `w-full max-w-[calc(100vw-2rem)]`.
- **Tablet Portrait (`640–1023px`):** Zona paling rawan bertumpuk/terpotong — hindari memaksa tabel form lebar menjadi horizontal di `< 1024px`; gunakan kartu 2 kolom (`md:grid-cols-2`) atau tabel kompak dengan pengaman `overflow-x-auto lg:overflow-visible`.
- **Tablet Landscape & Laptop (`1024–1279px`, termasuk saat sidebar terbuka):** Pastikan label filter tidak patah 2 baris dengan `container-type: inline-size` + `clamp()` **khusus pada pembungkus label** (jangan taruh di induk popover agar tidak merusak `z-index`).
- **PC (`≥ 1280px`):** Tampilan penuh lega dan sejajar.
- **Aturan Wajib UI Anti-Pecah:**
  - Setiap popover/dropdown `position: absolute` wajib memiliki `top-full` eksplisit (terutama di dalam flex container `flex-col justify-end`) dan perataan kiri/kanan sesuai posisi kolom.
  - Setiap badge status & tombol aksi di dalam tabel wajib `inline-flex items-center justify-center whitespace-nowrap`.
  - Setiap `<select>`/`<input>` di dalam CSS Grid wajib memiliki `w-full min-w-0`.

## 3. Optimasi Kecepatan Buka Awal & Anti-FOUC
- **SSR untuk Data Awal:** Suntikkan data publik non-sensitif (branding, logo, background, daftar publik) langsung saat render awal server agar tampilan muncul instan tanpa menunggu round-trip tambahan.
- **Pre-compiled CSS / Ringan:** Hindari ketergantungan CDN runtime untuk styling utama; gunakan CSS terkompilasi & ter-minify (`< 300 KB`) dengan proteksi Anti-FOUC.
- **Resource Hints:** Gunakan `preconnect` ke domain API/CDN gambar serta `<link rel="preload" as="image" fetchpriority="high">` untuk logo & background utama.
- **Versioned Server Cache:** Gunakan cache server berversi (mis. `_V2_` / `_V3_`) dan **wajib naikkan versi cache key** setiap kali struktur field respon backend berubah. Simpan fallback klien di `localStorage` dalam blok `try/catch`.

## 4. Paket Web-to-App PWA (Windows, iOS, & Android — 1-Klik)
- **Aset Ikon 1:1 Standar:** Sediakan PNG rasio 1:1 berkualitas tinggi dari logo aplikasi (`favicon-32x32.png`, `icon-192.png`, `icon-512.png`, `apple-touch-icon.png`).
- **Manifest Valid (`manifest.json`):** `display: "standalone"`, `start_url: "/"`, `theme_color`, dan daftar ikon dengan query versi (`?v=2`).
- **Service Worker Anti-Stale (`sw.js`):** Daftarkan setelah `window.load`, hanya cache ikon statis lokal, dan jangan men-cache HTML halaman utama maupun endpoint API dinamis.

## 5. Auto-Build APK Android Tanpa Watermark (GitHub Actions + Capacitor)
- **Wrapper Capacitor + GitHub Actions:** Bungkus URL produksi ke proyek Capacitor Android, build via `.github/workflows/build-apk.yml`, dan publikasikan ke GitHub Releases.

## 6. Desain Filter Kompleks, Pencarian Cepat & Toggle Minimalis
- **Toolbar Anti-Sesak:** Gabungkan filter kompleks, sediakan pencarian cerdas ternormalisasi (`sya'bana` cocok `syabana`/`sya bana`) + tombol hapus cepat (`×`).
- **Pola Ringkasan Kontekstual (Opsi C) & Toggle Minimalis:** KPI utama stabil, strip kontekstual + `Reset Filter` di atas tabel, dan tombol chevron rotasi 180° (`stopPropagation`).

## 7. Standar Dokumen Resmi PDF (F4/A4) & Excel Profesional
- **Kop Identitas, Grid Penuh & Presisi Excel:** Kop sekolah, tabel grid penuh, tanda tangan resmi, `<colgroup>` lebar kolom, dan format teks `mso-number-format:'\@'` pada NIS/NISN/NIK/No. HP; `@media print` dengan `print:hidden` & ukuran kertas resmi.

## 8. Pengaman UX, Anti-Race Condition & Kompatibilitas Data Lama
- **Anti *Double-Submit*, Request Token & Galat Bersih:** Spinner tombol saat simpan, `createRequestToken()` / `isLatestRequestToken()`, pembersihan state/tabel saat galat, serta aman membaca data historis.

## 9. Keamanan RBAC, Anti-Leak, Konkurensi & Uji Otomatis Pra-Rilis
- **RBAC, Anti-XSS & `LockService`:** Validasi sesi & peran di server, `escapeHtml`, `LockService`, dan uji sintaks/duplikasi ID/RBAC sebelum deploy.

## 10. Auto-Push GAS & Auto-Hosting GitHub + Vercel
- Sinkronisasi GAS (`clasp push` → `version` → `deploy`), wrapper `public/` + `og-cover.jpg`, serta `git push origin main` untuk auto-deploy Vercel.

## 11. Disiplin Dokumentasi & Pelacakan Versi
- Catat tanggal, versi GAS `@<N>`, commit hash, daftar file, dan hasil verifikasi aktual di `revisi.md`.

---

## Catatan Khusus Proyek E-Rapor SDIT Robbani
- **Auto-Release GAS & GitHub:** Setelah verifikasi lolos untuk perubahan `.gs`/`.html`/`appsscript.json`, jalankan `clasp.cmd push --force` → `clasp.cmd version "<Ringkasan>"` → `clasp.cmd deploy -i AKfycbyJ7Ae2peWLrgAygOnrmrSoKj-EzvWOU5aBMqrhFiZziDzkKbPRtBc9wkzMFCOsrF3nmg -V <N> -d "<Ringkasan>"` agar `/exec` & `https://e-rapor-sditrobbani.vercel.app` langsung mutakhir, lalu commit & push ke `origin/main` (`https://github.com/digitalp857-netizen/e-rapor-sditrobbani`).
- **Dialog UI:** Dilarang keras memakai `alert()`, `confirm()`, atau `prompt()` bawaan browser; gunakan `showToast()` dan `showConfirmDialog()`.
- **Rujukan Changelog & Verifikasi:** Catat setiap perubahan di `revisi.md` dan verifikasi skrip uji otomatis proyek (`verify.js`) sebelum rilis.
