# SPESIFIKASI PRODUK & MASTER CONTEXT (PRD)
## Rapor Outstanding Student Profile SDIT Robbani

================================================================================
ZONA ATAS: SPESIFIKASI KEBUTUHAN PRODUK (BLUEPRINT AWAL)
================================================================================

### 1. Nama Projek & Problem Statement
- **Nama Projek:** Rapor Out Standing (Outstanding Student Profile) SDIT Robbani
- **Problem Statement:** Rapor Outstanding saat ini belum punya sistem input. Program Outstanding, indikator, dan deskripsinya bisa berubah, sedangkan data siswa, wali kelas, tanggal, dan semester harus diisi ulang di setiap rapor. Aplikasi ini membuat semua itu terpusat: guru cukup memilih level capaian per indikator, lalu lembar rapor tercetak otomatis dengan format yang sama seperti contoh.
- **Referensi Format Cetak:** screenshot "OUTSTANDING STUDENT PROFILE" dari user (header siswa, tabel 4 level, catatan proses, blok tanda tangan).
- **Referensi Metode Pengisian:** aplikasi Web Monitoring Al-Qur'an SDIT Robbani 2 (filter Semester / Tahun Ajaran / Kelas, 3 sub-tab Input, Rekap, Cetak).

### 2. Peran Pengguna
| Peran | Hak Akses |
|---|---|
| **Admin** | Akses penuh: kelola pengguna, kelas, siswa, program dan indikator, pengaturan rapor. Input nilai semua kelas, rekap, cetak massal. |
| **Wali Kelas** | Hanya melihat dan mengisi siswa di kelasnya sendiri: input nilai, rekap, cetak rapor kelasnya. |

### 3. Arsitektur & Lingkungan Kerja
- **Platform:** Google Apps Script Web App (aplikasi terpisah dari Web Monitoring Al-Qur'an, spreadsheet dan script baru).
- **Database:** Google Sheets.
- **Frontend:** SPA Vanilla HTML5 + Tailwind CSS, ikon SVG inline, `google.script.run`. Responsif HP dan PC.
- **Saran Arsitektur: MODULAR** (alasan: ada 5 modul dan pola yang sama dengan aplikasi Al-Qur'an).
  - Backend: `Kode.gs` (doGet, routing, helper umum), `auth.gs` (login, sesi), `setup.gs` (inisialisasi aman), `master.gs` (kelas, siswa, program, template catatan), `rapor.gs` (input nilai, rekap, data cetak, PDF).
  - Frontend: `index.html`, `css.html`, `js_core.html`, `js_master.html`, `js_rapor.html`, `view_input.html`, `view_rekap.html`, `view_cetak.html`, `view_pengaturan.html`, `modals.html`.
- **Referensi sementara:** salinan file aplikasi Al-Qur'an ada di `scratch/ref/` (hanya bacaan, bukan bagian aplikasi, dihapus setelah selesai).

### 4. Alur Kerja Aplikasi
1. Login (pilih nama pengguna, kata sandi). Admin masuk ke semua kelas, Wali Kelas langsung terkunci ke kelasnya.
2. **Filter** di atas: Semester, Tahun Ajaran, Kelas (Wali Kelas: otomatis terisi dan terkunci). Fase otomatis dari kelas.
3. **Tab 1: Input Nilai**
   - *Per Siswa:* pilih siswa (atau tombol Sebelumnya / Berikutnya). Tampil daftar program dan indikator sesuai Fase dan Semester. Per indikator pilih **1 dari 4 level**. Kolom catatan tiap program. Simpan.
   - *Isian Cepat (Quick Fill):* pilih satu program dan satu level, terapkan ke siswa terpilih atau semua siswa di kelas, lalu ubah yang berbeda satu per satu.
   - Tombol **Isi Catatan Otomatis** mengambil template catatan sesuai level yang dipilih. Template bisa diedit sebelum disimpan.
4. **Tab 2: Rekap Kelengkapan**
   - 4 kartu: Total Siswa, Rapor Lengkap, Sebagian Terisi, Belum Diisi.
   - Tabel status per siswa (per program: terisi atau kosong). Klik baris untuk lompat ke input siswa tersebut.
5. **Tab 3: Cetak Rapor**
   - Pratinjau lembar rapor per siswa (Sebelumnya / Berikutnya).
   - Cetak via Browser atau Unduh PDF, pilihan: siswa ini saja atau seluruh siswa satu kelas.
6. **Menu Pengaturan (Admin):** Pengaturan Rapor, Program dan Indikator, Template Catatan, Kelas, Siswa, Pengguna.

### 5. Desain Basis Data
Nama sheet tanpa underscore. Posisi kolom tetap (diakses lewat konstanta `COL` berbasis indeks). Kolom baru selalu ditambah di kanan.

**Sheet `DataPengguna`**
| Kol | Nama | Tipe | Contoh |
|---|---|---|---|
| A | IDPengguna | Teks | USR-001 |
| B | NamaPengguna | Teks | Multi Muljiah, S.Pd. |
| C | Peran | Teks | Admin / Wali Kelas |
| D | IDKelas | Teks | KLS-001 (kosong untuk Admin) |
| E | HashKataSandi | Teks (`@`) | 112233 (teks biasa, tetap kompatibel dengan format `salt$hash` lama) |
| F | Status | Teks | Aktif / Nonaktif |

**Sheet `DataKelas`**
| Kol | Nama | Tipe | Contoh |
|---|---|---|---|
| A | IDKelas | Teks | KLS-001 |
| B | NamaKelas | Teks | 1 A |
| C | Jenjang | Angka (1-6) | 1 |
| D | NamaWaliKelas | Teks | Multi Muljiah, S.Pd. |
| E | Status | Teks | Aktif |

Fase tidak disimpan, dihitung otomatis dari Jenjang (lihat aturan di bagian 6) agar tidak bisa salah ketik.

**Sheet `DataSiswa`**
| Kol | Nama | Tipe | Contoh |
|---|---|---|---|
| A | IDSiswa | Teks | SIS-202611-001 |
| B | NamaSiswa | Teks | Contoh Siswa Satu |
| C | NIS | Teks (format teks agar angka 0 depan aman) | 191222 |
| D | NISN | Teks | 0136505337 |
| E | IDKelas | Teks | KLS-001 |
| F | Status | Teks | Aktif / Lulus / Pindah |

**Sheet `MasterProgram`** (indikator bisa berubah, diatur per Tahun Ajaran, Fase, Semester)
| Kol | Nama | Tipe | Contoh |
|---|---|---|---|
| A | IDProgram | Teks | PRG-202611-001 |
| B | TahunAjaran | Teks | 2025/2026 |
| C | Semester | Teks | Ganjil |
| D | Fase | Teks | A |
| E | Urutan | Angka | 1 |
| F | NamaProgram | Teks | Muslim Lifestyle Certification |
| G | DeskripsiIndikator | Teks panjang | Ketaatan beribadah, akhlak, adab, dan konsistensi pembiasaan Islami |
| H | Status | Teks | Aktif / Nonaktif |

**Sheet `TemplateCatatan`**
| Kol | Nama | Tipe | Contoh |
|---|---|---|---|
| A | IDProgram | Teks | PRG-202611-001 |
| B | Level | Angka (1-4) | 4 |
| C | TeksCatatan | Teks | {nama} sangat berkembang dalam ... |

Placeholder `{nama}` diganti nama panggilan siswa saat dipakai.

**Sheet `NilaiRapor`**
| Kol | Nama | Tipe | Contoh |
|---|---|---|---|
| A | IDNilai | Teks | NIL-202611-001 |
| B | Timestamp | Teks (yyyy-MM-dd HH:mm:ss) | 2026-11-19 09:50:00 |
| C | TahunAjaran | Teks | 2025/2026 |
| D | Semester | Teks | Ganjil |
| E | IDSiswa | Teks | SIS-202611-001 |
| F | IDProgram | Teks | PRG-202611-001 |
| G | Level | Angka (1-4) | 3 |
| H | CatatanProses | Teks | ... |
| I | DiisiOleh | Teks | USR-001 |

Satu baris per kombinasi (TahunAjaran, Semester, IDSiswa, IDProgram). Saat simpan ulang, baris itu di-update, bukan digandakan.

**Pengaturan Rapor** (disimpan di Script Properties, key `RAPOR_OUTSTANDING_SETTINGS`)
`namaSekolah`, `alamatSekolah`, `namaKepalaSekolah`, `tempatTitimangsa`, `tanggalRapor`, `tahunAjaran`, `semester` (Ganjil / Genap), `ukuranKertas` (F4 / A4), `judulRapor`.

Contoh nilai awal dari rapor user: namaSekolah `SDIT Robbani`, alamat `Jl. Mentaos Raya, Komplek Buana Mentaos Asri, Kota Banjarbaru`, tempat `Banjarbaru`, tanggal `23 Desember 2025`, tahun `2025/2026`, semester `Ganjil`, kepala sekolah `Zulkarnaen, S.Pd.`.

**Level penilaian (konstanta tetap):**
| Nilai | Label |
|---|---|
| 1 | Mulai Berkembang |
| 2 | Sudah Berkembang |
| 3 | Berkembang Sesuai Harapan |
| 4 | Sangat Berkembang |

### 6. Aturan Validasi & Logika Khusus
- **Fase otomatis dari kelas:** Kelas 1-2 = Fase A, Kelas 3-4 = Fase B, Kelas 5-6 = Fase C.
- **Tampilan kelas formal:** `1` menjadi `I (Satu)`, `2` menjadi `II (Dua)`, dst. (sesuai contoh rapor: `I (Satu)`). Rombel (A, B) ditambahkan jika ada.
- **Satu level per indikator** (keputusan user). Pilihan bisa dikosongkan (belum dinilai).
- **Indikator bisa berubah:** dikelola di menu Program dan Indikator per Tahun Ajaran, Fase, Semester. Tersedia tombol **Salin dari semester / tahun sebelumnya** agar tidak input ulang.
- **Risiko yang disadari (jujur):** jika deskripsi indikator diedit setelah rapor semester itu terisi atau tercetak, cetak ulang akan memakai deskripsi baru. Karena itu perubahan indikator sebaiknya dibuat untuk semester berikutnya (lewat Salin lalu edit), bukan menimpa semester berjalan. Aplikasi menampilkan peringatan konfirmasi jika admin mengedit indikator yang sudah punya nilai.
- **Wali Kelas terkunci:** backend memeriksa peran dan IDKelas di setiap fungsi baca/tulis. Penguncian tidak hanya di tampilan.
- **Nomor otomatis:** format `PREFIX-YYYYMM-XXX` (USR, KLS, SIS, PRG, NIL). Dihitung MAX + 1 di backend dan dilindungi `LockService`.
- **NIS dan NISN** disimpan sebagai teks. Validasi: hanya angka, NISN 10 digit (peringatan jika tidak, bukan blokir).
- **Pencarian siswa, filter, dan pagination** dijalankan di backend (limit, offset), frontend memuat on-demand.
- **Baca data:** `getDisplayValues()`, akses kolom lewat indeks `COL`, bukan nama header.
- **Tulis data:** setiap tulis diakhiri `SpreadsheetApp.flush()`.
- **Waktu:** `Utilities.formatDate(new Date(), 'Asia/Jakarta', 'yyyy-MM-dd HH:mm:ss')`.
- **Kata sandi:** disimpan sebagai teks biasa (`@`) di kolom E `DataPengguna` sesuai kesepakatan dengan pengguna (kompatibel mundur dengan `salt$hash` lama) dan tidak pernah dikirim ke browser pada daftar pengguna. Tidak ada rahasia API di kode sumber.
- **Cache klien:** data tiap menu di-cache di memori browser. Cache diinvalidasi setelah simpan, plus tombol kecil Refresh Data.
- **Tanggal rapor:** disimpan dalam format teks Indonesia (`23 Desember 2025`). Input memakai pemilih tanggal, tampilan cetak diformat otomatis.
- **Batasan teknis (Technical Reality Check):** PDF dibuat dari HTML di server tanpa `DriveApp` (menghindari masalah izin Drive seperti yang pernah terjadi di aplikasi Al-Qur'an). Cetak via Browser tetap tersedia sebagai cadangan.

### 7. Rencana Antarmuka
- **Login:** pilih pengguna, kata sandi.
- **Bilah filter:** Semester, Tahun Ajaran, Kelas.
- **Tab Input Nilai:**
  - Mode Per Siswa: dropdown siswa, Sebelumnya / Berikutnya, kartu per program dengan 4 tombol level (mudah disentuh di HP), kotak catatan, tombol Isi Catatan Otomatis, tombol Simpan.
  - Mode Isian Cepat: pilih program, pilih level, terapkan ke terpilih / semua, tabel siswa × program, Simpan.
- **Tab Rekap:** 4 kartu metrik (grid 2 kolom di HP, 4 kolom di PC), tabel kelengkapan.
- **Tab Cetak:** pratinjau lembar rapor, Cetak via Browser, Unduh PDF (satu siswa / satu kelas).
- **Menu Pengaturan (Admin):**
  - Pengaturan Rapor (alamat sekolah, tanggal, tempat, tahun ajaran, semester, kepala sekolah, ukuran kertas).
  - Program dan Indikator (dropdown 8 program baku dengan tambah bertahap `+` dan urutan otomatis, edit, geser urutan naik/turun, nonaktifkan, salin dari periode sebelumnya).
  - Template Catatan (berawalan `Ananda {nama}`).
  - Kelas dan Wali Kelas (terpisah: form khusus Kelas, dan form khusus Wali Kelas yang memilih kelas dari dropdown sekaligus membuat/memperbarui akun login).
  - Siswa (tambah, edit, NIS / NISN, pindah kelas, impor tempel dari Excel).
  - Pengguna (nama, peran, kelas, atur ulang kata sandi).
- **Navigasi:** navbar dengan menu utama (Input, Rekap, Cetak) dan tombol "Lainnya" (drawer) untuk Pengaturan.
- **Lembar cetak:** tiruan format contoh: judul tebal miring `OUTSTANDING STUDENT PROFILE`, blok data siswa dua kolom (kiri: Nama Peserta Didik, No. Induk, NISN, Sekolah, Alamat; kanan: Kelas, Fase, Semester, Tahun Ajaran), tabel 5 kolom (Program Outstanding, 4 level, Catatan Proses) dengan nama program miring tebal lalu baris indikator, centang `✓` pada level terpilih, catatan proses menyatu per program, blok `Diberikan di / Tanggal`, tanda tangan Orang Tua / Wali Murid, Wali Kelas, dan Mengetahui Kepala Sekolah.
- **Tampilan:** gaya Anti-AI seperti aplikasi Al-Qur'an (Slate / Navy, ikon SVG, bayangan lembut), hover, focus ring, dan transisi 0.2 detik di semua elemen interaktif. Modal dan toast kustom (tanpa `alert()` / `confirm()` bawaan).

### 8. Kriteria Pengujian (Checklist User)
- [ ] Admin bisa login, menambah kelas, siswa (dengan NIS dan NISN), dan pengguna Wali Kelas.
- [ ] Wali Kelas hanya melihat kelasnya, dan tidak bisa membuka kelas lain.
- [ ] Mengubah kelas siswa dari 2 ke 3 otomatis mengubah Fase dari A ke B di rapor.
- [ ] Admin bisa mengubah tanggal, tahun ajaran, semester, alamat, dan nama kepala sekolah, dan semuanya langsung tampil di pratinjau cetak.
- [ ] Admin bisa menambah, mengedit, dan menyalin indikator ke semester berikutnya tanpa merusak rapor semester lama.
- [ ] Hanya satu level bisa dipilih per indikator.
- [ ] Isian Cepat mengisi semua siswa dengan benar, lalu bisa diubah per siswa.
- [ ] Rekap menunjukkan siswa mana yang belum selesai diisi.
- [ ] Lembar cetak (browser dan PDF) tampil mirip contoh, muat 1 lembar per siswa.
- [ ] Cetak massal satu kelas menghasilkan satu halaman per siswa.
- [ ] Menjalankan `setupDatabase()` berulang kali tidak menghapus data yang sudah ada.

### Hal yang Perlu Dikonfirmasi Sebelum Eksekusi
1. **Deskripsi indikator program ke-4 (Global Language Environment)** di contoh rapor identik dengan program ke-3 (SLC): "Percaya diri, komunikasi, refleksi diri, dan tanggung jawab belajar". Dugaan saya itu salin-tempel. Data awal akan diisi apa adanya, dan Anda ubah sendiri di menu Program dan Indikator.
2. **Nama sekolah di contoh rapor: "SDIT Robbani"** (bukan "SDIT Robbani 2"). Dipakai sesuai contoh.
3. **Ukuran kertas:** default F4 seperti rapor Al-Qur'an, bisa diganti A4 di pengaturan.

================================================================================
ZONA BAWAH: MASTER CONTEXT & LOGIKA SISTEM TERKINI (LIVING CONTEXT)
================================================================================

### Status Arsitektur Aktif
- **Status:** Rapor Outstanding selesai (Revisi 1–22), **Tahap 1 E-Rapor Terpadu (Revisi 23)** selesai, **Tahap 2 E-Rapor Terpadu (Revisi 24)** selesai, **Tahap 3 E-Rapor Terpadu (Revisi 25)** selesai, dan **Tahap 4 E-Rapor Terpadu (Revisi 26)** selesai (**8 file backend `.gs`** dan **19 file frontend `.html`**).
- **Arsitektur aktif:** Google Apps Script modular + Google Sheets, SPA responsif dengan 3 peran (`Admin`, `Wali Kelas`, `Guru Mapel`), Registrasi Mandiri + Approval Admin, Modul Analisis Butir Soal SAS & Daftar Nilai (`sas.gs`), Modul Rapor Hasil Belajar & Pengembangan Diri (`rapor_akademik.gs`), Modul Rapor Quality Assurance QA 1 & QA 2 Grafik Inline SVG (`qa.gs`), Safe Preview Mode, Server-Side `CacheService` chunked snapshot + single-trip `getInitialBundle`, auto-sync versi cache (`getServerCacheVersion`), dan Session Token backend.

### Skema Database Terkini
- Sheet aktif (dibuat idempoten oleh `setupDatabase()` di `setup.gs`, akses kolom melalui konstanta indeks `COL_*` tanpa underscore pada nama sheet):
  - `DataPengguna`: `IDPengguna`, `NamaPengguna`, `Peran` (`Admin` / `Wali Kelas` / `Guru Mapel`), `IDKelas`, `HashKataSandi`, `Status` (`Aktif` / `Menunggu` / `Ditolak` / `Nonaktif`), `MapelAmpu` (JSON), `KelasAmpu` (JSON), `CatatanDaftar`, `PenugasanMapel` (JSON `[{ idMapel, namaMapel, kelasIds }]`)
  - `DataKelas`: `IDKelas`, `NamaKelas`, `Jenjang`, `NamaWaliKelas`, `Status`
  - `DataSiswa`: `IDSiswa`, `NamaSiswa`, `NIS`, `NISN`, `IDKelas`, `Status`
  - `MasterProgram`: `IDProgram`, `TahunAjaran`, `Semester`, `Fase`, `Urutan`, `NamaProgram`, `DeskripsiIndikator`, `Status`
  - `TemplateCatatan`: `IDProgram`, `Level`, `TeksCatatan`
  - `NilaiRapor`: `IDNilai`, `Timestamp`, `TahunAjaran`, `Semester`, `IDSiswa`, `IDProgram`, `Level`, `CatatanProses`, `DiisiOleh`
  - `MasterMapel`: `IDMapel`, `Urutan`, `Kelompok` (`Muatan Nasional` / `Muatan Lokal`), `NamaMapel`, `JenjangBerlaku`, `KKMDefault`, `Status`
  - `KonfigurasiSas`: `IDConfig`, `TahunAjaran`, `Semester`, `IDKelas`, `IDMapel`, `TanggalUjian`, `KKM`, `NamaGuru`, `StrukturSoalJson`, `LingkupMateriJson`, `UpdatedAt`, `UpdatedBy`
  - `SkorSas`: `IDSkor`, `Timestamp`, `TahunAjaran`, `Semester`, `IDKelas`, `IDMapel`, `IDSiswa`, `SkorButirJson`, `JumlahSkor`, `NilaiAkhirSas`, `StatusTuntas`, `DiisiOleh`
  - `NilaiAkademik`: `IDNilaiAkad`, `Timestamp`, `TahunAjaran`, `Semester`, `IDKelas`, `IDMapel`, `IDSiswa`, `NilaiLmJson`, `RataLm`, `NilaiSasAsli`, `NilaiSasFinal`, `NilaiRaporAsli`, `NilaiRaporBulat`, `Deskripsi1`, `Deskripsi2`, `DiisiOleh`
  - `KonfigurasiPd`: `IDKonfigPd`, `TahunAjaran`, `Semester`, `IDKelas`, `MateriIcbJson`, `KeterampilanPramukaDefault`, `DaftarEkskulJson`, `UpdatedAt`, `UpdatedBy`
  - `DataPengembanganDiri`: `IDPd`, `Timestamp`, `TahunAjaran`, `Semester`, `IDKelas`, `IDSiswa`, `IcbNilai`, `LiterasiNilai`, `LiterasiBukuJson`, `EkskulNilai`, `EkskulNama`, `EkskulKeterampilan`, `PramukaNilai`, `PramukaJabatan`, `PramukaKeterampilan`, `Sikap`, `Kedisiplinan`, `Kebersihan`, `Sakit`, `Izin`, `Alpha`, `TinggiBadan`, `BeratBadan`, `Pendengaran`, `Penglihatan`, `Gigi`, `KesehatanLainnya`, `CatatanGuru`, `DiisiOleh`
  - `MasterIndikatorQa`: `IDIndikatorQa`, `TahunAjaran`, `Semester`, `Jenjang`, `NoAspek`, `KodeAspek`, `NamaAspek`, `KodeIndikator`, `TeksIndikator`, `Urutan`, `Status`
  - `NilaiQa`: `IDNilaiQa`, `Timestamp`, `TahunAjaran`, `Semester`, `IDKelas`, `IDSiswa`, `BulanHeaderJson`, `SkorBulanJson`, `RingkasanAspekJson`, `DiisiOleh`

### Logika Bisnis & Formula Berlaku
- Fase = f(Jenjang): 1-2 -> A, 3-4 -> B, 5-6 -> C.
- Level penilaian 1-4, satu level per indikator (dapat dikosongkan).
- Indikator per `TahunAjaran` + `Semester` + `Fase`, dapat disalin antar periode.
- PDF Server dibuat tanpa `DriveApp` (memakai `Utilities.newBlob(...).getAs('application/pdf')`).

### Log Pembaruan Resmi
- **2026-11-28 (Revisi 27 - Pendaftaran Akun, Database 24 Rombel & Penugasan Mapel-Rombel Resolved):** Menyesuaikan alur pendaftaran guru & penugasan mengajar berbasis database rombel lengkap: (1) seed & migrasi aman **24 rombel (`1A–1D` s.d. `6A–6D`)** di sheet `DataKelas` (`setup.gs`) tanpa hardcode di UI; (2) perluasan non-destruktif kolom `PenugasanMapel` pada `DataPengguna` + picker interaktif **Mapel → Rombel** per jenjang di modal Daftar Akun (`modals.html`, `js_core.html`) dan modal Pengaturan Pengguna Admin (`js_master.html`) untuk **Wali Kelas maupun Guru Mapel** (Wali Kelas otomatis terikat kelas binaannya dan tetap dapat memantau analisis Guru Mapel lain di kelasnya via `resolveSasAccess` di `sas.gs` & `js_sas.html`); (3) penambahan ikon lihat/sembunyikan kata sandi pada kedua input sandi pendaftaran, penghapusan field `Keterangan Tambahan`, serta penghapusan teks/pilihan Fase dari halaman login & pendaftaran; dan (4) perbaikan argumen `colIndex` pada pemanggilan `generateNextSeqId`/`createBatchIdAllocator` di `rapor_akademik.gs` dan `qa.gs`.
- **2026-11-28 (Revisi 26 - Tahap 4 E-Rapor Terpadu Resolved):** Menuntaskan seluruh peta modul Rapor melalui implementasi **Rapor Quality Assurance (QA 1 & QA 2) + Penilaian 8 Aspek Jaminan Mutu Bulanan** tanpa mengubah modul sebelumnya: (1) perluasan skema non-destruktif `setup.gs` (`MasterIndikatorQa` & `NilaiQa` tanpa underscore, on-demand per kelas/jenjang, siap integrasi Laporan Bulanan); (2) backend `qa.gs` (`getQaWorkspace`, `saveMasterQaIndicators`, `copyMasterQaFromSource`, `saveNilaiQaBatch`, predikat QA 1 `Sangat Baik`/`Baik`/`Cukup Baik` per 44 indikator, grafik batang vektor Inline SVG QA 2 Indeks `0.00–2.00` & Persen `0%–100%`, serta ekspor PDF 1 siswa & massal 1 kelas tanpa `DriveApp`); dan (3) antarmuka `view_qa.html` & `js_qa.html` terintegrasi di `index.html` & `js_core.html` (input klik cepat skala `0/1/2` 5 bulan Mode Per Siswa & Isian Cepat 1 Kelas, pengatur nama 5 bulan & isi cepat per bulan/aspek, Master 44 Indikator fleksibel per jenjang untuk Admin, pratinjau/cetak/PDF QA 1 & QA 2 dengan Logo Kop Atas, Watermark, dan Kop Bawah seragam, serta Safe Preview Mock).
- **2026-11-28 (Revisi 25 - Tahap 3 E-Rapor Terpadu Resolved):** Mengimplementasikan modul **Rapor Hasil Belajar & Rapor Pengembangan Diri, Kepribadian, Ketidakhadiran, dan Kesehatan** untuk Wali Kelas & Admin (pantau/cetak) tanpa mengubah Rapor Outstanding maupun Tahap 2: (1) perluasan skema non-destruktif `setup.gs` (`KonfigurasiPd` & `DataPengembanganDiri` tanpa underscore, on-demand per kelas); (2) backend `rapor_akademik.gs` (`getRaporAkademikWorkspace`, `saveKonfigurasiPd`, `copyKonfigurasiPdFromSource`, `savePengembanganDiriBatch`, `saveNilaiAkademikDirectWali` yang menjaga data SAS Tahap 2 tetap utuh, serta ekspor PDF 1 siswa & massal 1 kelas tanpa `DriveApp`); dan (3) antarmuka `view_rapor_akademik.html` & `js_rapor_akademik.html` terintegrasi ke `index.html` & `js_core.html` (leger nilai mapel dari `NilaiAkademik` + modal edit nilai langsung, input Pengembangan Diri mode Per Siswa & Isian Cepat 1 Kelas lengkap dengan preset 8 ekskul SDIT Robbani & 7 materi ICB, template catatan guru, serta pratinjau/cetak/PDF Rapor 2 & Rapor 3 dengan Logo Kop Atas, Watermark, dan Kop Bawah seragam).
- **2026-11-28 (Revisi 24 - Tahap 2 E-Rapor Terpadu Resolved):** Mengimplementasikan modul **Analisis Butir Soal SAS Custom & Daftar Nilai Rapor** untuk Guru Mapel, Wali Kelas, dan Admin (pantau/cetak) tanpa mengubah Rapor Outstanding: (1) perluasan skema non-destruktif `setup.gs` (`KonfigurasiSas`, `SkorSas`, `NilaiAkademik` tanpa underscore, on-demand per kelas & mapel agar cache global tetap ringan); (2) backend `sas.gs` (`getSasWorkspace`, `saveSasConfig`, `copySasConfigFromClass`, `saveSasScoresBatch` yang otomatis menyinkronkan nilai asli ke `NilaiAkademik`, `saveNilaiAkademikBatch`, serta PDF landscape/portrait tanpa `DriveApp`); dan (3) antarmuka `view_sas.html` & `js_sas.html` terintegrasi di `index.html` & `js_core.html` (builder struktur jenis soal fleksibel + bobot per butir, grid input desimal dengan navigasi keyboard & skor penuh 1 baris, tempel matriks Excel, kalkulasi akurat `TK` & kriteria `S`/`SD`/`M` per nomor soal, pengaturan LM 1–8 beserta materi & rasio bobot, input nilai remedial manual + isi masal, `NilaiRaporBulat` via `Math.round`, generator otomatis `Deskripsi 1 & 2`, cetak browser & unduh PDF, serta Safe Preview Mock).
- **2026-11-28 (Revisi 23 - Tahap 1 E-Rapor Terpadu Resolved):** Membangun fondasi E-Rapor Terpadu SDIT Robbani dengan tetap menjaga 100% keutuhan Rapor Outstanding: (1) perluasan skema non-destruktif `DataPengguna` (kolom kanan `MapelAmpu`, `KelasAmpu`, `CatatanDaftar`) dan sheet baru `MasterMapel` (11 mapel awal Muatan Nasional & Lokal) di `setup.gs` & `Kode.gs`; (2) dukungan penuh 3 peran (`Admin`, `Wali Kelas`, `Guru Mapel`), pendaftaran akun mandiri di halaman login (`registerPublicAccount`), serta panel persetujuan Admin (`approveOrRejectUser`) dengan badge notifikasi di `auth.gs`, `index.html`, `modals.html`, `view_pengaturan.html`, `js_core.html`, `js_master.html`; (3) halaman khusus **Siswa Kelas Saya** (`view_siswa_wali.html`) agar Wali Kelas dapat menambah, mengedit, mengimpor Excel, dan menghapus siswa kelas binaannya secara terkunci di backend (`master.gs`); dan (4) penataan sidebar E-Rapor Terpadu + CRUD Master Mapel di Pengaturan Admin (`rapor.gs`, `js_dashboard.html`).
- **2026-11-20 (Revisi 22 - Resolved):** Menanam CSS cadangan komprehensif di dalam `@media screen` dengan selektor `:where(...)` (spesifisitas `0`) pada `css.html` serta menyinkronkan `window.tailwind.config` sebelum muat skrip di `index.html`, sehingga jika `cdn.tailwindcss.com` gagal/terblokir di HP atau iframe Vercel tampilan halaman Login & UI tetap rapi berwarna biru-hijau, sementara Tablet 11 inci, Laptop (saat CDN aktif), dan format cetak rapor `@media print`/PDF tetap 100% tidak berubah (`css.html`, `index.html`).
- **2026-11-20 (Revisi 21 - Resolved):** Mengamankan pemuatan awal via Vercel (`e-rapor-sditr2.vercel.app`) dan browser baru tanpa menyentuh `@media print` maupun fitur cetak/rapor: (1) menambahkan CSS pengaman khusus `@media screen` (`.hidden`, ukuran baku ikon SVG `.w-4`/`.h-4`/`.w-5`/`.h-5`, breakpoint `.lg:block`/`.lg:hidden`/`.md:hidden`) di `css.html` + `window._loadTailwindFallback` & guard konfigurasi Tailwind aman di `index.html` agar halaman tidak berantakan bila `cdn.tailwindcss.com` telat/gagal; dan (2) mengirim `loginCoverDataUri` versi ringan (`=w960` / thumbnail, tersimpan di `CacheService` server + `ros_branding_cache`) lewat `getLoginBootstrap()` di `auth.gs` serta *auto-retry* ke `drive.google.com/thumbnail` (`handleLoginCoverError` di `js_core.html`) sehingga gambar cover login langsung muncul cepat di browser baru dan di dalam iframe Vercel (`auth.gs`, `css.html`, `index.html`, `js_core.html`).
- **2026-11-20 (Revisi 20 - Resolved):** Menghapus parameter `=w360` pada `headerLogo` & `sidebarLogo` di `js_core.html` agar gambar PNG transparan pada logo Header & Sidebar tetap bening tanpa latar kotak hitam; mengubah navigasi HP (`< 768px`) memakai `#appSidebar` yang sama persis dengan laptop sebagai *slide-out drawer* di sisi kiri layar (tertutup penuh 100% `-translate-x-[120%]` tanpa sisa strip ikon saat default, meluncur keluar saat tombol `☰` diklik, otomatis menutup saat memilih menu/klik backdrop), menghapus menu bar bawah HP (`#mobileBottomNav`) dan drawer bawah (`#mobileDrawerMenu`), serta menjaga tampilan Tablet & Laptop `>= 768px` tetap utuh 100% (`index.html`, `css.html`, `js_core.html`).
- **2026-11-19 (Revisi 19 - Resolved):** Membungkus area teks & form login desktop ke dalam kartu efek kaca (*glassmorphism* `lg:bg-white/60 lg:backdrop-blur-md lg:border-white/80`) dengan lapisan kabut kanan tipis (`0.52`) agar latar belakang sekolah & tiang bendera tetap tampak tembus sekaligus jelas dibaca; mengoptimalkan responsif HP & Tablet (kunci `overflow-x: clip` anti scroll samping pada `html, body`, `#appShell`, `#mainViewport`, penyesuaian `#rekapSearchInput`, `#masterSiswaSearch`, `#tplSelProgram`, serta banner tablet/HP tanpa mengubah tampilan laptop); dan mempercepat muat awal di HP secara signifikan lewat CDN `=w800` khusus mobile / `=w1600` desktop (`=w360` logo), preconnect `lh3.googleusercontent.com`, `fetchpriority="high"`, pembatasan unduhan hanya gambar viewport aktif, serta bundling 1 kali request `getLoginBootstrap()` + cache lokal `ros_public_users_cache` (`auth.gs`, `css.html`, `index.html`, `view_rekap.html`, `view_pengaturan.html`, `js_core.html`).
- **2026-11-19 (Revisi 18 - Resolved):** Mengubah overlay kanan halaman awal login (`#loginCoverFadeDesktop` di `index.html`) menjadi putih semi-transparan lembut (`rgba(255,255,255,0.72)`–`0.78`) mulai dari `50%` hingga `100%` sehingga seluruh gambar cover kanan (gedung kedua dan tiang bendera) tetap terlihat penuh namun kontras gambar di belakang form login teredam halus dan teks/input (`bg-white/95`) tetap terbaca jelas.
- **2026-11-19 (Revisi 17 - Resolved):** Menghapus opsi Tahun Ajaran `2024/2025` di kelima dropdown pilihan tahun ajaran (`#setTahunAjaran`, `#progFilterTahun`, `#resetTahunSelect` di `view_pengaturan.html`; `#filterTahunAjaran` di `index.html`; dan `#dashFilterTahun` di `view_dashboard.html`), sehingga pilihan tahun ajaran dimulai dari `2025/2026` ke atas secara seragam.
- **2026-11-19 (Revisi 16 - Resolved):** Memperbaiki stacking context layar login (`z-0` pada lapisan latar belakang desktop di `index.html` agar form login `z-10` di kolom kanan `lg:col-span-4` selalu tampil di depan & tidak pernah tertutup gradasi putih `z-20`), serta menjaga tampilan cover penuh yang bersih (`w-full h-full object-cover object-left`, fade mulus `54%–73%`) tanpa efek kotak blur atas-bawah dan tanpa mengganggu modul lain (`index.html`, `js_core.html`).
- **2026-11-19 (Revisi 15 - Resolved):** Memperbaiki bug layar login (`#loginGateSection`) yang tidak tersembunyi setelah login di desktop (bentrok kelas `lg:block` dengan `hidden`) dengan memindahkan layout ke pembungkus dalam `<div>` dan mengunci `lg:h-screen lg:overflow-hidden` agar bebas scroll; menyetel gradien cover login sesuai Opsi A (cover 16:9 penuh `1920x1080` dengan 60% objek utama di kiri tetap 100% jernih hingga 50% lalu memudar mulus `50%-69%` ke form putih kanan); mengurutkan daftar pengguna di dropdown Login & tabel Admin *Pengguna & Sandi* (Admin teratas lalu Wali Kelas dari kelas terendah `1A`, `1B`, `2A`, ..., `6B` via `compareUsersByRoleAndClass` di `auth.gs`); serta menambahkan tombol cepat `+ Sisipkan {nama}` pada tiap kotak Level 1–4 di *Template Catatan* (`index.html`, `auth.gs`, `view_pengaturan.html`, `js_master.html`).
- **2026-11-19 (Revisi 14 - Resolved):** Menggeser posisi horizontal watermark rapor agar lebih pas di tengah belakang blok *"Mengetahui, Kepala Sekolah"* (`margin-left: 16mm` pada `.raport-f4-watermark img` & `margin-left: -62mm` di PDF `rapor.gs`); menyempurnakan tampilan halaman awal login dengan cover penuh bebas terpotong (`object-cover object-left`) dan gradien putih menyatu mulus ke panel form kanan (serta banner 16:9 utuh pada tampilan mobile), menghapus logo/nama sekolah di atas `"Selamat Datang"`, dan mengganti footer login menjadi teks kredit samar (*"© 2026 Outstanding Student Profile — ... "* dan *"Developed by Muhammad Azmal Mushaffa, S.Pd., M.M."* tanpa garis pembatas); menyetel filter awal Dashboard otomatis mengikuti tahun ajaran & semester berjalan saat ini (`getCurrentAcademicPeriod` di `Kode.gs`, `rapor.gs`, & `js_dashboard.html`: `2026/2027` `Ganjil`); serta menambahkan sub-tab **Reset Data** selektif di Pengaturan Admin (`master.gs`, `view_pengaturan.html`, `modals.html`, `js_master.html`) dengan kategori per periode nilai, semua nilai, program/template per periode, siswa per kelas/semua, semua kelas, hingga reset total non-Admin dengan konfirmasi ketik `RESET`.
- **2026-11-19 (Revisi 13 - Resolved):** Mengubah layar awal sebelum login menjadi halaman split-screen penuh seperti referensi (gambar cover dapat diganti via Pengaturan Rapor `loginCoverUrl` tanpa teks overlay dobel) lengkap dengan fitur **Ingat sandi di browser ini** (`ros_saved_login_creds` di `localStorage`) serta tombol tampil/sembunyi sandi; menambahkan pengaturan **Watermark Rapor** (`watermarkRaporUrl` + `tampilkanWatermark`) dengan konversi link otomatis yang tampil transparan (`opacity: 0.11`) di tengah-bawah belakang teks pada Pratinjau, Cetak Browser, dan Unduhan PDF; membuat **Catatan Proses** langsung otomatis berganti mengikuti template level saat memilih level di Input Per Siswa maupun Quick Fill; serta mengubah KPI **Tuntas (Level 3 & 4)** menjadi perhitungan per siswa lengkap (`siswaTuntas` / `totalSiswa`, dengan teks *"X dari Y siswa tuntas"*) (`master.gs`, `rapor.gs`, `view_pengaturan.html`, `js_master.html`, `view_dashboard.html`, `js_dashboard.html`, `index.html`, `modals.html`, `css.html`, `js_core.html`, `js_rapor.html`).
- **2026-11-19 (Revisi 12 - Resolved):** Menetralkan `margin-top: 1rem` (`4.2mm`) dari kelas Tailwind `space-y-4` pada `#mainContent` dan `#authenticatedWorkspace` serta `min-height` pada `body`/`#appShell` saat `@media print` di `css.html`, sehingga lembar halaman pertama tidak lagi terdorong melewati batas `330mm` F4 (kop bawah tampil utuh di halaman 1 dan halaman 2 kosong hilang baik pada cetak satuan maupun cetak seluruh kelas).
- **2026-11-19 (Revisi 11 - Resolved):** Memperbaiki posisi nama Wali Kelas pada lembar rapor agar rata tengah simetris tepat di bawah kata *"Wali Kelas"* dan menggeser kolom TTD kanan agak ke kiri (`40% / 12% / 48%`) dengan auto-fit `formatSigneeNameHtml` mulai `> 18` karakter tanpa `width: 100%`; memperbaiki bentrok selektor CSS `#viewCetak > *` agar `#cetakToolbar` tidak lagi tercetak di halaman 1 pada print browser; menambah jarak bawah judul rapor (`margin-bottom: 24px`); menghapus angka awalan (`1.`, `2.`, `3.`) pada menu sidebar & mobile drawer untuk Admin maupun Guru; serta membuat panel filter Dashboard tetap melayang (*sticky*) saat scroll dengan tombol toggle *Tutup Filter / Buka Filter* (default terbuka) (`index.html`, `css.html`, `js_rapor.html`, `rapor.gs`, `view_dashboard.html`, `js_dashboard.html`).
- **2026-11-19 (Revisi 10 - Resolved):** Menyelaraskan CSS pratinjau & cetak browser menggunakan standar teruji Rapor Al-Qur'an (`.raport-f4-sheet` `327.5mm` / `.raport-a4-sheet` `294.5mm`, `.raport-f4-inner` `padding: 5mm 12mm 28mm 12mm`, `.raport-f4-footer` nempel penuh `bottom: 0; left: 0; right: 0; width: 100%`, serta `.bulk-print-page` terkalibrasi tanpa halaman 2 kosong); menerapkan pembungkus PDF standar `buildRaporPdfDocument` (`@page margin: 10mm 14mm 10mm 14mm`, `.print-page-f4`, `.sign-section`, tanpa kop bawah di PDF); serta menambahkan auto-fit font `formatSigneeNameHtml(name, refMaxLen)` untuk nama Wali Kelas & Kepala Sekolah (`css.html`, `js_rapor.html`, `rapor.gs`).
- **2026-11-19 (Revisi 9 - Resolved):** Menambah jarak antara judul rapor dan identitas siswa (`margin-bottom: 16px`), menurunkan serta melegakan ruang tanda tangan (`margin-top: 26px` & `height: 66px`), menghilangkan jarak sisa Tailwind `space-y-4` pada `#viewCetak` / `#bulkPrintContainer` di `@media print` agar cetak massal 1 kelas bebas dari halaman 2 kosong dan seragam margin kop bawahnya, serta menghapus kop bawah khusus pada unduhan PDF server (`rapor.gs`) dengan alur normal margin `@page 7mm 13mm 8mm 13mm` agar file PDF pasti muat 1 halaman penuh (`1 of 1`) (`css.html`, `js_rapor.html`, `rapor.gs`).
- **2026-11-19 (Revisi 8 - Resolved):** Mengunci tinggi lembar rapor per ukuran kertas (`296mm` A4 / `329mm` F4 di preview & PDF, `294mm` / `327mm` di cetak browser dengan `@media print` `#singlePrintWrapper` bebas padding/margin agar tidak menghasilkan lembar ke-2 kosong) dan menyematkan `.rapor-kop-bawah` secara absolut di `bottom: 0` untuk preview & PDF serta dengan ruang aman minimal `3.5mm` di cetak browser bagi printer non-borderless; menaikkan dan memperbesar logo SDIT atas (`padding-top: 5mm`, `height: 66px`); serta menurunkan dan melegakan ruang tanda tangan menjadi `height: 60px` (`css.html`, `js_rapor.html`, `rapor.gs`).
- **2026-11-19 (Revisi 7 - Resolved):** Memindahkan tombol ikon Masuk/Keluar sidebar tertutup ke posisi paling atas menu (di atas Dashboard) dengan gaya outline senada (`.sidebar-collapsed-only-auth`); membuat kop bawah rapor tampil full lebar tepi-ke-tepi halaman (`width: 100%; display: block;` di luar padding konten) pada Pratinjau, Cetak Browser, dan PDF; mengatur `@page { margin: 0; }` pada `@media print` & PDF agar tulisan header/footer browser hilang bersih serta seluruh isi + TTD + kop bawah muat 1 halaman penuh (`1 of 1`); menggabungkan sel judul program (`colspan="5"`, rata kiri, 1 baris tanpa garis kotak kosong level); serta menormalkan pembungkusan header kolom tabel level (`word-break: normal`) dan memuat font `Archivo Narrow` sebagai pendamping `'Arial Narrow'` agar tidak ada kata terpotong per huruf (`index.html`, `css.html`, `js_core.html`, `rapor.gs`, `js_rapor.html`).
- **2026-11-19 (Revisi 6 - Resolved):** Memindahkan kotak Cari Siswa Dashboard ke kartu *Rincian Capaian Siswa Terfilter* dengan fitur *auto-reset* cepat saat kolom dikosongkan (`onDashboardSearchInput`); mengurutkan daftar Rincian Capaian per Kelas lalu Abjad Nama (`1A` A–Z, `1B` A–Z, dst.); memperbaiki *stuck* filter Dashboard saat berganti peran Admin <-> Guru dengan `resetDashboardStateOnAuthChange`; menambahkan tombol ikon Masuk/Keluar saat sidebar tertutup (`.sidebar-collapsed-auth`); memisahkan pengaturan **Link Logo Kop Atas Rapor** (di atas judul sebelah kiri) dan **Link Logo Kop Bawah Rapor** (full-width di bagian bawah rapor) dengan konverter otomatis URL Google Drive + cache `data URI` PDF; serta menerapkan tipografi lembar rapor `'Arial Narrow'` ukuran `12pt`, judul `18pt` 1 baris, dan penyesuaian lebar 6 kolom tabel agar teks header tidak bertabrakan (`master.gs`, `rapor.gs`, `view_pengaturan.html`, `js_master.html`, `view_dashboard.html`, `js_dashboard.html`, `index.html`, `css.html`, `js_core.html`, `js_rapor.html`).
- **2026-11-19 (Revisi 5 - Resolved):** Menstandardisasi palet warna 4 level di seluruh UI, grafik Chart.js, pill input, dropdown Quick Fill (tebal + hitam untuk kosong), dan badge Rekap (L4 Biru Tua `#005a96`, L3 Hijau Robbani `#8EC63F`, L2 Kuning `#eab308`, L1 Merah `#dc2626`); memperbaiki kolom `No` agar tidak wrap (`.col-no-cell`) di Dashboard & Rekap; menghapus tombol `Terapkan` pada filter Dashboard (filter aktif otomatis); menjadikan sidebar desktop default tertutup (`.sidebar-collapsed`); memfokuskan panel *Prioritas Tindak Lanjut & Pendampingan* khusus siswa capaian Level 1 tanpa batasan 30 siswa serta mengubah KPI *Progres Pengisian* (`siswaLengkap / totalSiswa`) dan *Perlu Pendampingan* (`attentionList.length` jumlah siswa unik Level 1 + subteks jumlah indikator Level 1) (`rapor.gs`, `view_dashboard.html`, `js_dashboard.html`); mengganti kolom `Status` di Rekap dengan kolom & modal `Catatan` (`Edit Catatan` untuk Wali Kelas, `Lihat Catatan` read-only untuk Admin); membatasi Admin khusus mode pemantauan/pengaturan (menyembunyikan menu `1. Input Nilai`, tombol `Buka Input` / `Isi`, dan memblokir `saveRaporNilaiBatch` untuk Admin); mengganti tombol `Refresh Data` di header dengan tanggal hari ini berbahasa Indonesia (`#headerTodayDate`); serta mengoptimalkan kecepatan muat dan sinkronisasi otomatis lewat `getCachedDatabaseSnapshot`, `getInitialBundle`, dan `getServerCacheVersion`.
- **2026-11-19 (Revisi 4 - Resolved):** Menambahkan aturan panggilan kata ke-2 pada template catatan untuk nama awalan `Ahmad` / `Muhammad` (`getStudentShortName` di `js_rapor.html`); menerapkan Kapitalisasi Awal Kata (`formatNamaTitleCase` di `Kode.gs`, `master.gs`, `rapor.gs`, `js_core.html`, `js_rapor.html`, `js_master.html`, `js_dashboard.html`) di seluruh tampilan & cetak PDF; menambahkan pengaturan `logoHeaderUrl` & `logoSidebarUrl` dengan konverter otomatis URL Google Drive (`normalizeDriveImageUrl`); menambahkan tombol toggle sidebar mode ramping ikon-saja (`.sidebar-collapsed`), palet resmi Robbani (`#0077C5` & `#8EC63F`), dekorasi SVG gelombang hijau-biru di bawah sidebar, serta footer resmi `Developed by Muhammad Azmal Mushaffa, S.Pd., M.M.`.
- **2026-11-19 (Revisi 3 - Resolved):** Menambahkan tombol Hapus dengan konfirmasi & proteksi integritas data pada seluruh modul master (`deleteProgramItem`, `deleteKelasItem`, `deleteSiswaItem`, `deletePenggunaItem`), serta membangun menu **Dashboard** analitik untuk Admin dan Wali Kelas (`view_dashboard.html`, `js_dashboard.html`, `getDashboardAnalytics` di `rapor.gs`) dengan multi-filter lengkap dan grafik Chart.js.
- **2026-11-19 (Revisi 2 - Resolved):** Memisahkan modal Kelas dan Wali Kelas (penetapan Wali Kelas memilih kelas dari dropdown dan otomatis membuat/memperbarui akun login di `DataPengguna`); mengganti input Program Outstanding menjadi dropdown 8 program baku dengan tombol `+` dan urutan otomatis (plus geser urutan `↑`/`↓` di tabel); menambahkan kata `Ananda` sebelum `{nama}` pada template catatan bawaan, normalisasi di `setup.gs`, dan penerapan di `js_rapor.html`.
- **2026-11-19 (Revisi 1 - Resolved):** Mengubah autentikasi & penyimpanan kata sandi di `Kode.gs`, `auth.gs`, `setup.gs`, dan `view_pengaturan.html` menjadi pencocokan teks biasa sesuai isi kolom E (`HashKataSandi`) di Google Sheets (kompatibel mundur dengan format `salt$sha256` lama dan berformat Plain Text `@`).
- **2026-11-19:** Implementasi awal selesai (`Kode.gs`, `setup.gs`, `auth.gs`, `master.gs`, `rapor.gs`, `index.html`, `css.html`, `modals.html`, `view_input.html`, `view_rekap.html`, `view_cetak.html`, `view_pengaturan.html`, `js_core.html`, `js_rapor.html`, `js_master.html`).
