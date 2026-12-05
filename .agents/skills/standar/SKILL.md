---
name: standar
description: |-
  Standar engineering lintas proyek (Universal Web & App Standards) untuk membangun, mengaudit, meng-hosting (GAS + GitHub + Vercel), memaketkan PWA (Windows/iOS/Android), auto-build APK Android (GitHub Actions + Capacitor), serta menghasilkan laporan PDF & Excel resmi profesional secara cepat, responsif di 4 zona layar, aman, dan bebas regresi.

  MANDATORY ACTIVATION CONDITIONS:
    1. Pengguna memanggil perintah "/standar" atau alias "/webpro".
    2. Pengguna menyebut "pakai standar", "standar web", atau "universal-web-app-standards".
    3. Pengguna meminta setup proyek baru atau rilis penuh dengan standar GAS + GitHub + Vercel + PWA + APK + laporan PDF/Excel profesional.
---

# Universal Web & App Engineering Standards (`/standar`)

## Protokol Aktivasi (`/standar`)
- **Jika pengguna mengetik `/standar` saja:** Berikan konfirmasi singkat bahwa 11 standar engineering aktif (tanpa membuat file apa pun di workspace) dan tanyakan proyek baru, revisi, atau audit apa yang ingin dikerjakan.
- **Jika pengguna mengetik `/standar <perintah>`:** Langsung jalankan permintaan tersebut dengan mematuhi seluruh 11 standar di bawah ini.
- **Kompatibel dengan `/zettbot`:** Jika `ZettBOT.md` ada atau `/zettbot` juga dipanggil, jalankan `/standar` berdampingan sebagai standar teknis eksekusi tanpa mengubah persona, alur discovery, maupun aturan ZettBOT.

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
- **Versioned Server Cache:** Gunakan cache server berversi (mis. `_V2_`) dan **wajib naikkan versi cache key** setiap kali struktur field respon backend berubah. Simpan fallback klien di `localStorage` dalam blok `try/catch`.

## 4. Paket Web-to-App PWA (Windows, iOS, & Android — 1-Klik)
- **Aset Ikon 1:1 Standar:** Sediakan PNG rasio 1:1 berkualitas tinggi dari logo aplikasi:
  - `favicon-32x32.png` (`32×32`, sudut membulat transparan agar menyatu di tab gelap/terang).
  - `icon-192.png` (`192×192`) & `icon-512.png` (`512×512`, sudut transparan, syarat PWA Chrome/Edge/Android).
  - `apple-touch-icon.png` (`180×180`, latar solid tanpa transparan khusus iOS/iPadOS).
- **Manifest Valid (`manifest.json`):** `display: "standalone"`, `start_url: "/"`, `theme_color`, dan daftar ikon dengan query versi (`?v=2`) untuk memutus cache lama.
- **Service Worker Anti-Stale (`sw.js`):** Daftarkan setelah `window.load` (0 ms dampak ke loading awal), hanya cache ikon statis lokal, dan **jangan pernah men-cache HTML halaman utama maupun endpoint API dinamis** agar update baru langsung masuk tanpa macet.

## 5. Auto-Build APK Android Tanpa Watermark (GitHub Actions + Capacitor)
Untuk proyek baru yang membutuhkan file `.apk` Android + link download otomatis:
- **Wrapper Capacitor:** Bungkus URL web produksi dalam proyek Capacitor Android (WebView native asli, 100% tanpa watermark/branding pihak ketiga, ikon & splash screen kustom penuh).
- **Cloud Build via GitHub Actions:** Buat workflow `.github/workflows/build-apk.yml` untuk meng-compile `.apk` otomatis di cloud GitHub (tanpa perlu instal Android Studio di laptop lokal) dan mengunggah hasil build ke **GitHub Releases**.
- **Link Download Permanen:** Sediakan link unduhan langsung (`https://github.com/<user>/<repo>/releases/latest/download/<nama-app>.apk`) dan opsional tombol "Download APK Android" di halaman web.
- **Sinkronisasi Otomatis:** Update konten/UI web otomatis tampil di APK yang sudah terinstal tanpa perlu instal ulang APK (rebuild hanya saat mengganti ikon/nama/izin native Android).

## 6. Desain Filter Kompleks, Pencarian Cepat & Toggle Minimalis
- **Toolbar Anti-Sesak:** Gabungkan filter banyak pilihan ke 1 tombol popover dengan badge angka jumlah aktif; lipat opsi sekunder ke dalam accordion agar tetap ringkas di HP/tablet.
- **Pencarian Cerdas Ternormalisasi:** Instan di memori klien dengan debounce ringan, menormalisasi huruf besar/kecil, apostrof/petik (`sya'bana` cocok dengan `syabana` maupun `sya bana`), tanda baca, spasi ganda, dan pencarian multi-kata tidak berurutan + tombol hapus cepat (`×`).
- **Pola Ringkasan Kontekstual (Opsi C):** Pertahankan kartu KPI utama tetap stabil mengikuti filter level atas (konsisten dengan ekspor PDF/Excel); tampilkan 1 strip ringkasan tipis menyatu di atas tabel hanya saat filter lokal/pencarian aktif beserta tombol `Reset Filter`.
- **Toggle Kartu Minimalis:** Untuk bagian tabel panjang bertumpuk, sediakan tombol toggle ikon chevron minimalis (tanpa teks berlebihan, default terbuka, rotasi 180°, `stopPropagation` anti *double-toggle*).

## 7. Standar Dokumen Resmi PDF (F4/A4) & Excel Profesional
Seluruh file keluaran **Excel (`.xlsx`)** maupun **PDF / Cetak Resmi** wajib rapi dan siap diserahkan/cetak:
- **Kop Identitas Resmi:** Setiap dokumen laporan PDF & Excel dilengkapi kop identitas sekolah/instansi (logo resmi, nama lembaga, alamat/subjudul, judul dokumen, dan informasi periode/filter aktif).
- **Garis Tabel Penuh & Rapi:** Seluruh sel header maupun isi tabel wajib memiliki **garis border penuh (grid)** yang konsisten, header tabel ditebalkan dengan warna latar lembut dan rata tengah/kiri proporsional, serta blok tanda tangan/footer rapi bila dokumen resmi.
- **Presisi Excel (`.xlsx`):** Atur lebar kolom proporsional agar tidak terpotong (`###`), rapikan `wrapText` untuk kolom teks panjang, dan simpan kolom kode identitas (NIS, NISN, NIK, No. HP) sebagai **teks** agar angka `0` di depan tidak hilang atau berubah menjadi notasi ilmiah (`1,23E+15`).
- **Presisi PDF & Cetak Browser (`@media print`):** Beri `print:hidden` pada toolbar, filter, pencarian, dan paginasi; pastikan ukuran kertas resmi (`F4: 215×330mm` atau `A4`) serta `page-break-after: always` untuk cetak massal.

## 8. Pengaman UX, Anti-Race Condition & Kompatibilitas Data Lama
- **Anti *Double-Submit*:** Kunci tombol simpan (`disabled` + spinner) selama proses kirim agar data tidak tersimpan ganda saat jaringan lambat.
- **Anti *Race Condition* (*Request Token*):** Gunakan token permintaan (`activeRequestToken`) pada pemuatan asinkron sehingga respon lama yang terlambat tidak menimpa pilihan terbaru pengguna.
- **Penanganan Galat Bersih:** Saat koneksi gagal atau data kosong, bersihkan state/tabel lama dan tampilkan notifikasi yang jelas agar data periode sebelumnya tidak nyangkut.
- **Kompatibilitas Data Lama (*Backward Compatibility*):** Setiap kali menambah kolom atau mengubah format teks penyimpanan, parser & tampilan wajib tetap aman membaca data historis dan menampilkan `'-'` untuk data kosong (bukan nilai default palsu).

## 9. Keamanan RBAC, Anti-Leak, Konkurensi & Uji Otomatis Pra-Rilis
- **RBAC & Anti-Leak:** Pisahkan endpoint publik (0 data sensitif/password) dari endpoint terproteksi token sesi + validasi peran di server; jangan pernah meng-commit `.env`, API key, token, atau `.clasprc.json` ke Git (`.gitignore`).
- **Anti-XSS:** Selalu gunakan `escapeHtml` saat merender teks input pengguna ke `innerHTML`.
- **Proteksi Konkurensi:** Gunakan `LockService` / transaksi DB saat operasi tulis bersamaan agar data tidak saling timpa.
- **Checklist Uji Wajib Sebelum Deploy:**
  - Cek sintaks seluruh file backend & blok `<script>` frontend.
  - Cek `0` duplicate DOM ID dan `0` missing inline event handler.
  - Jalankan uji keamanan/RBAC & unit test logika inti yang diubah.
  - Pastikan ukuran bundle CSS/aset dalam batas aman dan seluruh class dinamis benar-benar terkompilasi.

## 10. Auto-Push GAS & Auto-Hosting GitHub + Vercel
### A. Setup Proyek Baru (Link Hosting Cantik + Open Graph + PWA):
- **Konfigurasi GAS (`clasp`):** Siapkan `.clasp.json` dan `.claspignore` (kecualikan `public/**`, `scratch/**`, `preview_*.html`, dan file dev agar hanya file produksi GAS yang terunggah).
- **Wrapper Hosting Vercel (`public/`):**
  - Buat `vercel.json` (`{ "outputDirectory": "public" }`).
  - Buat `public/index.html` berisi splash screen ringan, `preconnect` ke Google Apps Script & CDN gambar, metadata Open Graph (`og:title`, `og:description`, `og:image` untuk preview WhatsApp/Telegram), favicon 1:1 + `manifest.json` + `sw.js`, dan `<iframe>` layar penuh yang mengarah ke URL Web App GAS Primary (`/exec`).
- **Hubungkan GitHub → Vercel:** Push ke repository GitHub (`origin/main`) dan hubungkan ke Vercel agar setiap `git push origin main` otomatis memperbarui domain `*.vercel.app`.

### B. Alur Auto-Release Setiap Kali Revisi:
1. Kompilasi ulang CSS produksi (jika ada perubahan tampilan) & jalankan seluruh verifikasi wajib (Langkah 9).
2. **Push & Deploy GAS** (perintah terpisah, hanya jika ada perubahan kode GAS):
   - `clasp push -f` → `clasp version "<Ringkasan Tahap>"` → `clasp deploy -i <DEPLOYMENT_ID> -V <N>` ke seluruh deployment aktif.
3. **Update Dokumentasi Changelog** (`revisi.md` / `prd.md`).
4. **Push ke GitHub (`origin/main`):** `git status -s` → `git add` → `git commit` → `git push origin main` (otomatis memicu redeploy hosting Vercel untuk perubahan di `public/`).

## 11. Disiplin Dokumentasi & Pelacakan Versi
- Catat setiap rilis secara ringkas (tanggal, nomor versi GAS `@<N>`, commit hash Git, daftar file, dan hasil verifikasi aktual) di changelog proyek agar setiap perubahan mudah diaudit ulang atau di-rollback kapan saja.

---

## Catatan Khusus Proyek E-Rapor SDIT Robbani
- **Auto-Release GAS & GitHub:** Setelah verifikasi lolos untuk perubahan `.gs`/`.html`/`appsscript.json`, jalankan `clasp.cmd push --force` → `clasp.cmd version "<Ringkasan>"` → `clasp.cmd deploy -i AKfycbyJ7Ae2peWLrgAygOnrmrSoKj-EzvWOU5aBMqrhFiZziDzkKbPRtBc9wkzMFCOsrF3nmg -V <N> -d "<Ringkasan>"` agar `/exec` & `https://e-rapor-sditrobbani.vercel.app` langsung mutakhir, lalu commit & push ke `origin/main` (`https://github.com/digitalp857-netizen/e-rapor-sditrobbani`).
- **Dialog UI:** Dilarang keras memakai `alert()`, `confirm()`, atau `prompt()` bawaan browser; gunakan `showToast()` dan `showConfirmDialog()`.
- **Rujukan Changelog & Verifikasi:** Catat setiap perubahan di `revisi.md` dan verifikasi skrip uji otomatis proyek (`verify.js`) sebelum rilis.
