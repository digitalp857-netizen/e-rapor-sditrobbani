/**
 * ============================================================================
 * RAPOR OUTSTANDING STUDENT PROFILE - SDIT ROBBANI
 * File: setup.gs (Skema Database, Index-Based Column Mapping & Safe Migration)
 * ============================================================================
 */

var SHEET_NAMES = {
  PENGGUNA: 'DataPengguna',
  KELAS: 'DataKelas',
  SISWA: 'DataSiswa',
  PROGRAM: 'MasterProgram',
  TEMPLATE: 'TemplateCatatan',
  NILAI: 'NilaiRapor',
  MAPEL: 'MasterMapel',
  KONFIG_SAS: 'KonfigurasiSas',
  SKOR_SAS: 'SkorSas',
  NILAI_AKAD: 'NilaiAkademik',
  KONFIG_PD: 'KonfigurasiPd',
  DATA_PD: 'DataPengembanganDiri',
  MASTER_QA: 'MasterIndikatorQa',
  NILAI_QA: 'NilaiQa',
  LAPORAN_BULANAN: 'LaporanBulanan',
  LAPBUL_PROGRAM: 'LaporanBulananProgram',
  ANEKDOT: 'CatatanAnekdot',
  SOAL_SAS: 'PengumpulanSoalSas'
};

var DB_SCHEMA = {
  DataPengguna: ['IDPengguna', 'NamaPengguna', 'Peran', 'IDKelas', 'HashKataSandi', 'Status', 'MapelAmpu', 'KelasAmpu', 'CatatanDaftar', 'PenugasanMapel', 'TahunAjaran'],
  DataKelas: ['IDKelas', 'NamaKelas', 'Jenjang', 'NamaWaliKelas', 'Status'],
  DataSiswa: ['IDSiswa', 'NamaSiswa', 'NIS', 'NISN', 'IDKelas', 'Status', 'JenisKelamin', 'CatatanMutasi'],
  MasterProgram: ['IDProgram', 'TahunAjaran', 'Semester', 'Fase', 'Urutan', 'NamaProgram', 'DeskripsiIndikator', 'Status'],
  TemplateCatatan: ['IDProgram', 'Level', 'TeksCatatan'],
  NilaiRapor: ['IDNilai', 'Timestamp', 'TahunAjaran', 'Semester', 'IDSiswa', 'IDProgram', 'Level', 'CatatanProses', 'DiisiOleh'],
  MasterMapel: ['IDMapel', 'Urutan', 'Kelompok', 'NamaMapel', 'JenjangBerlaku', 'KKMDefault', 'Status'],
  KonfigurasiSas: ['IDConfig', 'TahunAjaran', 'Semester', 'IDKelas', 'IDMapel', 'TanggalUjian', 'KKM', 'NamaGuru', 'StrukturSoalJson', 'LingkupMateriJson', 'UpdatedAt', 'UpdatedBy'],
  SkorSas: ['IDSkor', 'Timestamp', 'TahunAjaran', 'Semester', 'IDKelas', 'IDMapel', 'IDSiswa', 'SkorButirJson', 'JumlahSkor', 'NilaiAkhirSas', 'StatusTuntas', 'DiisiOleh'],
  NilaiAkademik: ['IDNilaiAkad', 'Timestamp', 'TahunAjaran', 'Semester', 'IDKelas', 'IDMapel', 'IDSiswa', 'NilaiLmJson', 'RataLm', 'NilaiSasAsli', 'NilaiSasFinal', 'NilaiRaporAsli', 'NilaiRaporBulat', 'Deskripsi1', 'Deskripsi2', 'DiisiOleh'],
  KonfigurasiPd: ['IDKonfigPd', 'TahunAjaran', 'Semester', 'IDKelas', 'MateriIcbJson', 'KeterampilanPramukaDefault', 'DaftarEkskulJson', 'UpdatedAt', 'UpdatedBy'],
  DataPengembanganDiri: ['IDPd', 'Timestamp', 'TahunAjaran', 'Semester', 'IDKelas', 'IDSiswa', 'IcbNilai', 'LiterasiNilai', 'LiterasiBukuJson', 'EkskulNilai', 'EkskulNama', 'EkskulKeterampilan', 'PramukaNilai', 'PramukaJabatan', 'PramukaKeterampilan', 'Sikap', 'Kedisiplinan', 'Kebersihan', 'Sakit', 'Izin', 'Alpha', 'TinggiBadan', 'BeratBadan', 'Pendengaran', 'Penglihatan', 'Gigi', 'KesehatanLainnya', 'CatatanGuru', 'DiisiOleh'],
  MasterIndikatorQa: ['IDIndikatorQa', 'TahunAjaran', 'Semester', 'Jenjang', 'NoAspek', 'KodeAspek', 'NamaAspek', 'KodeIndikator', 'TeksIndikator', 'Urutan', 'Status'],
  NilaiQa: ['IDNilaiQa', 'Timestamp', 'TahunAjaran', 'Semester', 'IDKelas', 'IDSiswa', 'BulanHeaderJson', 'SkorBulanJson', 'RingkasanAspekJson', 'DiisiOleh'],
  LaporanBulanan: ['IDLaporan', 'Timestamp', 'TahunAjaran', 'Semester', 'Bulan', 'IDKelas', 'IDSiswa', 'HariEfektif', 'Hadir', 'Sakit', 'Izin', 'Alpha', 'Sikap', 'Kedisiplinan', 'Kebersihan', 'TinggiBadan', 'BeratBadan', 'BukuLiterasi', 'EkskulCatatan', 'CatatanWali', 'DiisiOleh', 'Terlambat'],
  LaporanBulananProgram: ['IDLapbulProg', 'Timestamp', 'TahunAjaran', 'Semester', 'Bulan', 'IDKelas', 'JenisProgram', 'DataJson', 'EvaluasiRtl', 'DiisiOleh'],
  CatatanAnekdot: ['IDAnekdot', 'Timestamp', 'TahunAjaran', 'Semester', 'Bulan', 'IDKelas', 'IDSiswa', 'NamaSiswa', 'Tanggal', 'Kejadian', 'TindakLanjut', 'DiisiOleh'],
  PengumpulanSoalSas: ['IDPengumpulan', 'Timestamp', 'TahunAjaran', 'Semester', 'IDKelas', 'NamaKelas', 'IDMapel', 'NamaMapel', 'IDGuru', 'NamaGuru', 'NamaFile', 'MimeType', 'UkuranByte', 'DriveFileId', 'DriveFileUrl', 'CatatanGuru', 'StatusVerifikasi', 'CatatanAdmin', 'UpdatedAt']
};

// Pemetaan kolom berbasis indeks 0-based (kebal terhadap perubahan teks header di Sheets)
var COL_PENGGUNA   = { ID: 0, NAMA: 1, PERAN: 2, ID_KELAS: 3, HASH_SANDI: 4, STATUS: 5, MAPEL_AMPU: 6, KELAS_AMPU: 7, CATATAN_DAFTAR: 8, PENUGASAN_MAPEL: 9, TAHUN_AJARAN: 10 };
var COL_KELAS      = { ID: 0, NAMA: 1, JENJANG: 2, WALI_KELAS: 3, STATUS: 4 };
var COL_SISWA      = { ID: 0, NAMA: 1, NIS: 2, NISN: 3, ID_KELAS: 4, STATUS: 5, JENIS_KELAMIN: 6, CATATAN_MUTASI: 7 };
var COL_PROGRAM    = { ID: 0, TAHUN: 1, SEMESTER: 2, FASE: 3, URUTAN: 4, NAMA: 5, DESKRIPSI: 6, STATUS: 7 };
var COL_TEMPLATE   = { ID_PROGRAM: 0, LEVEL: 1, TEKS: 2 };
var COL_NILAI      = { ID: 0, TIMESTAMP: 1, TAHUN: 2, SEMESTER: 3, ID_SISWA: 4, ID_PROGRAM: 5, LEVEL: 6, CATATAN: 7, DIISI_OLEH: 8 };
var COL_MAPEL      = { ID: 0, URUTAN: 1, KELOMPOK: 2, NAMA: 3, JENJANG: 4, KKM: 5, STATUS: 6 };
var COL_KONFIG_SAS = { ID: 0, TAHUN: 1, SEMESTER: 2, ID_KELAS: 3, ID_MAPEL: 4, TANGGAL: 5, KKM: 6, NAMA_GURU: 7, STRUKTUR_JSON: 8, LM_JSON: 9, UPDATED_AT: 10, UPDATED_BY: 11 };
var COL_SKOR_SAS   = { ID: 0, TIMESTAMP: 1, TAHUN: 2, SEMESTER: 3, ID_KELAS: 4, ID_MAPEL: 5, ID_SISWA: 6, SKOR_JSON: 7, JUMLAH: 8, NA_SAS: 9, STATUS_TUNTAS: 10, DIISI_OLEH: 11 };
var COL_NILAI_AKAD = { ID: 0, TIMESTAMP: 1, TAHUN: 2, SEMESTER: 3, ID_KELAS: 4, ID_MAPEL: 5, ID_SISWA: 6, LM_JSON: 7, RATA_LM: 8, SAS_ASLI: 9, SAS_FINAL: 10, RAPOR_ASLI: 11, RAPOR_BULAT: 12, DESK1: 13, DESK2: 14, DIISI_OLEH: 15 };
var COL_KONFIG_PD  = { ID: 0, TAHUN: 1, SEMESTER: 2, ID_KELAS: 3, MATERI_ICB_JSON: 4, PRAMUKA_DEFAULT: 5, EKSKUL_JSON: 6, UPDATED_AT: 7, UPDATED_BY: 8 };
var COL_PD         = { ID: 0, TIMESTAMP: 1, TAHUN: 2, SEMESTER: 3, ID_KELAS: 4, ID_SISWA: 5, ICB_NILAI: 6, LIT_NILAI: 7, LIT_BUKU_JSON: 8, EKSKUL_NILAI: 9, EKSKUL_NAMA: 10, EKSKUL_KET: 11, PRAMUKA_NILAI: 12, PRAMUKA_JAB: 13, PRAMUKA_KET: 14, SIKAP: 15, DISIPLIN: 16, KEBERSIHAN: 17, SAKIT: 18, IZIN: 19, ALPHA: 20, TINGGI: 21, BERAT: 22, PENDENGARAN: 23, PENGLIHATAN: 24, GIGI: 25, LAINNYA: 26, CATATAN_GURU: 27, DIISI_OLEH: 28 };
var COL_MASTER_QA  = { ID: 0, TAHUN: 1, SEMESTER: 2, JENJANG: 3, NO_ASPEK: 4, KODE_ASPEK: 5, NAMA_ASPEK: 6, KODE_IND: 7, TEKS_IND: 8, URUTAN: 9, STATUS: 10 };
var COL_NILAI_QA   = { ID: 0, TIMESTAMP: 1, TAHUN: 2, SEMESTER: 3, ID_KELAS: 4, ID_SISWA: 5, BULAN_JSON: 6, SKOR_JSON: 7, RINGKASAN_JSON: 8, DIISI_OLEH: 9 };
var COL_LAPORAN_BULANAN = { ID: 0, TIMESTAMP: 1, TAHUN: 2, SEMESTER: 3, BULAN: 4, ID_KELAS: 5, ID_SISWA: 6, HARI_EFEKTIF: 7, HADIR: 8, SAKIT: 9, IZIN: 10, ALPHA: 11, SIKAP: 12, DISIPLIN: 13, KEBERSIHAN: 14, TINGGI: 15, BERAT: 16, LITERASI: 17, EKSKUL: 18, CATATAN: 19, DIISI_OLEH: 20, TERLAMBAT: 21 };
var COL_LAPBUL_PROG = { ID: 0, TIMESTAMP: 1, TAHUN: 2, SEMESTER: 3, BULAN: 4, ID_KELAS: 5, JENIS: 6, DATA_JSON: 7, EVALUASI: 8, DIISI_OLEH: 9 };
var COL_ANEKDOT    = { ID: 0, TIMESTAMP: 1, TAHUN: 2, SEMESTER: 3, BULAN: 4, ID_KELAS: 5, ID_SISWA: 6, NAMA_SISWA: 7, TANGGAL: 8, KEJADIAN: 9, TINDAK_LANJUT: 10, DIISI_OLEH: 11 };
var COL_SOAL_SAS   = { ID: 0, TIMESTAMP: 1, TAHUN: 2, SEMESTER: 3, ID_KELAS: 4, NAMA_KELAS: 5, ID_MAPEL: 6, NAMA_MAPEL: 7, ID_GURU: 8, NAMA_GURU: 9, NAMA_FILE: 10, MIME: 11, UKURAN: 12, DRIVE_ID: 13, DRIVE_URL: 14, CATATAN_GURU: 15, STATUS: 16, CATATAN_ADMIN: 17, UPDATED_AT: 18 };

/**
 * Inisialisasi / Migrasi Database Non-Destruktif (Idempoten)
 */
function setupDatabase() {
  var lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var sheetKeys = Object.keys(DB_SCHEMA);
    var createdSheets = {};

    for (var i = 0; i < sheetKeys.length; i++) {
      var name = sheetKeys[i];
      var expectedHeaders = DB_SCHEMA[name];
      var sheet = ss.getSheetByName(name);
      var isFresh = false;

      if (!sheet) {
        sheet = ss.insertSheet(name);
        isFresh = true;
      }

      var lastRow = sheet.getLastRow();
      var lastCol = sheet.getLastColumn();

      if (lastRow === 0 || lastCol === 0) {
        sheet.getRange(1, 1, 1, expectedHeaders.length).setValues([expectedHeaders]);
        formatHeaderRowSafe(sheet, expectedHeaders.length);
        isFresh = true;
      } else if (lastCol < expectedHeaders.length) {
        // Tambahkan hanya kolom baru di sebelah kanan tanpa menggeser atau menghapus kolom lama
        var extraHeaders = expectedHeaders.slice(lastCol);
        sheet.getRange(1, lastCol + 1, 1, extraHeaders.length).setValues([extraHeaders]);
        formatHeaderRowSafe(sheet, expectedHeaders.length);
      }

      if (name === SHEET_NAMES.SISWA) {
        // Pastikan kolom NIS dan NISN berformat teks agar nol di depan tidak hilang
        sheet.getRange('C:D').setNumberFormat('@');
      } else if (name === SHEET_NAMES.PENGGUNA) {
        // Pastikan kolom kata sandi berformat teks agar angka 0 di depan tidak hilang
        sheet.getRange('E:E').setNumberFormat('@');
      }

      createdSheets[name] = isFresh || (sheet.getLastRow() <= 1);
    }

    seedDefaultSettingsIfEmpty();
    seedInitialDataConditional(ss, createdSheets);
    ensure24RombelClassesSafe(ss);
    normalizeAnandaTemplatesSafe(ss);

    SpreadsheetApp.flush();
    invalidateAppCaches();

    return {
      status: 'success',
      message: 'Skema database Rapor Outstanding siap dan tersinkronisasi aman.'
    };
  } catch (err) {
    Logger.log('Error setupDatabase: ' + err.toString());
    return { status: 'error', message: err.toString() };
  } finally {
    lock.releaseLock();
  }
}

function formatHeaderRowSafe(sheet, colCount) {
  if (!sheet || colCount <= 0) return;
  var r = sheet.getRange(1, 1, 1, colCount);
  r.setBackground('#005a96')
    .setFontColor('#ffffff')
    .setFontWeight('bold')
    .setHorizontalAlignment('center')
    .setVerticalAlignment('middle');
  sheet.setFrozenRows(1);
}

function seedDefaultSettingsIfEmpty() {
  var props = PropertiesService.getScriptProperties();
  var existing = props.getProperty(APP_SETTINGS_PROP_KEY);
  if (!existing) {
    var defSettings = {
      namaSekolah: 'SDIT Robbani',
      alamatSekolah: 'Jl. Mentaos Raya, Komplek Buana Mentaos Asri, Kota Banjarbaru',
      namaKepalaSekolah: 'Zulkarnaen, S.Pd.',
      tempatTitimangsa: 'Banjarbaru',
      tanggalRapor: '23 Desember 2025',
      tahunAjaran: '2025/2026',
      semester: 'Ganjil',
      ukuranKertas: 'F4',
      judulRapor: 'OUTSTANDING STUDENT PROFILE',
      tampilkanLogoKop: false,
      logoSekolahUrl: 'https://lh3.googleusercontent.com/d/1ZY2OgrsZ82B1jaQOrlpyeY0qh9OFgLWz',
      logoHeaderUrl: 'https://lh3.googleusercontent.com/d/1ZY2OgrsZ82B1jaQOrlpyeY0qh9OFgLWz',
      logoSidebarUrl: 'https://lh3.googleusercontent.com/d/1tBfEmEKCQAHQCDUzjU1xdueGnqHXLpeQ'
    };
    props.setProperty(APP_SETTINGS_PROP_KEY, JSON.stringify(defSettings));
  }
}

/**
 * Pengisian data awal HANYA jika masing-masing sheet dalam kondisi kosong
 */
function seedInitialDataConditional(ss, emptyFlags) {
  var ym = currentMonthKeyJakarta();
  var klsId1 = 'KLS-' + ym + '-001';
  var klsId2 = 'KLS-' + ym + '-002';
  var klsId3 = 'KLS-' + ym + '-003';

  if (emptyFlags[SHEET_NAMES.KELAS]) {
    var sheetKelas = ss.getSheetByName(SHEET_NAMES.KELAS);
    if (sheetKelas && sheetKelas.getLastRow() <= 1) {
      var defaultKelas = [];
      var rombels = ['A', 'B', 'C', 'D'];
      var seq = 1;
      for (var jen = 1; jen <= 6; jen++) {
        for (var rIdx = 0; rIdx < rombels.length; rIdx++) {
          var kode = ('000' + seq).slice(-3);
          var namaKls = String(jen) + rombels[rIdx];
          var waliDef = (seq === 1) ? 'Multi Muljiah, S.Pd.' : '';
          defaultKelas.push(['KLS-' + ym + '-' + kode, namaKls, String(jen), waliDef, 'Aktif']);
          seq++;
        }
      }
      sheetKelas.getRange(2, 1, defaultKelas.length, DB_SCHEMA.DataKelas.length).setValues(defaultKelas);
    }
  } else {
    // Ambil IDKelas pertama yang sudah ada untuk relasi pengguna/siswa jika diperlukan
    var existingKelasSheet = ss.getSheetByName(SHEET_NAMES.KELAS);
    if (existingKelasSheet && existingKelasSheet.getLastRow() > 1) {
      klsId1 = String(existingKelasSheet.getRange(2, 1).getDisplayValue() || klsId1).trim();
    }
  }

  if (emptyFlags[SHEET_NAMES.PENGGUNA]) {
    var sheetUser = ss.getSheetByName(SHEET_NAMES.PENGGUNA);
    if (sheetUser && sheetUser.getLastRow() <= 1) {
      var props = PropertiesService.getScriptProperties();
      var initAdminSecret = props.getProperty('INIT_ADMIN_PASS') || 'admin123';
      var initGuruSecret = props.getProperty('INIT_GURU_PASS') || 'guru123';
      var defaultUsers = [
        ['USR-' + ym + '-001', 'Admin Sekolah', 'Admin', '', initAdminSecret, 'Aktif', '', '', '', '', ''],
        ['USR-' + ym + '-002', 'Multi Muljiah, S.Pd.', 'Wali Kelas', klsId1, initGuruSecret, 'Aktif', '', '', '', '', '2025/2026']
      ];
      sheetUser.getRange('E:E').setNumberFormat('@');
      sheetUser.getRange(2, 1, defaultUsers.length, DB_SCHEMA.DataPengguna.length).setValues(defaultUsers);
    }
  }

  if (emptyFlags[SHEET_NAMES.SISWA]) {
    var sheetSiswa = ss.getSheetByName(SHEET_NAMES.SISWA);
    if (sheetSiswa && sheetSiswa.getLastRow() <= 1) {
      var defaultSiswa = [
        ['SIS-' + ym + '-001', 'Abelia Bilqis Avriananda', '191222', '0136505337', klsId1, 'Aktif', 'P', ''],
        ['SIS-' + ym + '-002', 'Contoh Siswa Dua', '191223', '0136505338', klsId1, 'Aktif', 'L', '']
      ];
      var sRange = sheetSiswa.getRange(2, 1, defaultSiswa.length, DB_SCHEMA.DataSiswa.length);
      sheetSiswa.getRange('C:D').setNumberFormat('@');
      sRange.setValues(defaultSiswa);
    }
  }

  var progIds = [
    'PRG-' + ym + '-001',
    'PRG-' + ym + '-002',
    'PRG-' + ym + '-003',
    'PRG-' + ym + '-004'
  ];

  if (emptyFlags[SHEET_NAMES.PROGRAM]) {
    var sheetProg = ss.getSheetByName(SHEET_NAMES.PROGRAM);
    if (sheetProg && sheetProg.getLastRow() <= 1) {
      var defaultPrograms = [
        [progIds[0], '2025/2026', 'Ganjil', 'A', 1, 'Muslim Lifestyle Certification', 'Ketaatan beribadah, akhlak, adab, dan konsistensi pembiasaan Islami', 'Aktif'],
        [progIds[1], '2025/2026', 'Ganjil', 'A', 2, 'The Gift of Giving', 'Empati, kepedulian sosial, keikhlasan, dan kemurahan hati', 'Aktif'],
        [progIds[2], '2025/2026', 'Ganjil', 'A', 3, 'Student Led Conference (SLC)', 'Percaya diri, komunikasi, refleksi diri, dan tanggung jawab belajar', 'Aktif'],
        [progIds[3], '2025/2026', 'Ganjil', 'A', 4, 'Global Language Environment', 'Percaya diri, komunikasi, refleksi diri, dan tanggung jawab belajar', 'Aktif']
      ];
      sheetProg.getRange(2, 1, defaultPrograms.length, DB_SCHEMA.MasterProgram.length).setValues(defaultPrograms);
    }
  }

  if (emptyFlags[SHEET_NAMES.TEMPLATE]) {
    var sheetTpl = ss.getSheetByName(SHEET_NAMES.TEMPLATE);
    if (sheetTpl && sheetTpl.getLastRow() <= 1) {
      var defaultTemplates = [
        [progIds[0], 1, 'Ananda {nama} mulai berproses membiasakan adab dan ibadah harian dengan pendampingan guru dan orang tua.'],
        [progIds[0], 2, 'Ananda {nama} sudah menunjukkan perkembangan dalam pembiasaan ibadah dan adab Islami di sekolah.'],
        [progIds[0], 3, 'Ananda {nama} konsisten menjalankan pembiasaan ibadah, akhlak, dan adab Islami sesuai harapan.'],
        [progIds[0], 4, 'Ananda {nama} sangat baik dan menjadi teladan dalam ketaatan beribadah serta adab Islami.'],
        [progIds[1], 1, 'Ananda {nama} mulai belajar berbagi dan peduli terhadap teman di lingkungan sekolah.'],
        [progIds[1], 2, 'Ananda {nama} sudah menunjukkan kepedulian sosial dan keikhlasan dalam kegiatan berbagi.'],
        [progIds[1], 3, 'Ananda {nama} aktif berbagi dengan tulus serta menunjukkan empati yang baik sesuai harapan.'],
        [progIds[1], 4, 'Ananda {nama} memiliki empati, keikhlasan, dan kemurahan hati yang sangat menonjol.'],
        [progIds[2], 1, 'Ananda {nama} mulai belajar berani menyampaikan pengalaman belajarnya dengan bimbingan.'],
        [progIds[2], 2, 'Ananda {nama} sudah mampu berkomunikasi dan merefleksikan proses belajarnya dengan cukup baik.'],
        [progIds[2], 3, 'Ananda {nama} percaya diri mempresentasikan capaian belajar serta bertanggung jawab sesuai harapan.'],
        [progIds[2], 4, 'Ananda {nama} tampil sangat percaya diri, komunikatif, reflektif, dan bertanggung jawab penuh atas belajarnya.'],
        [progIds[3], 1, 'Ananda {nama} mulai membiasakan diri menggunakan kosakata dasar dalam komunikasi sehari-hari.'],
        [progIds[3], 2, 'Ananda {nama} sudah berani mempraktikkan bahasa dalam aktivitas kelas dengan antusias.'],
        [progIds[3], 3, 'Ananda {nama} berkomunikasi aktif dan percaya diri dalam program bahasa sesuai harapan.'],
        [progIds[3], 4, 'Ananda {nama} sangat fasih, percaya diri, dan konsisten mempraktikkan komunikasi bahasa di sekolah.']
      ];
      sheetTpl.getRange(2, 1, defaultTemplates.length, DB_SCHEMA.TemplateCatatan.length).setValues(defaultTemplates);
    }
  }

  if (emptyFlags[SHEET_NAMES.MAPEL]) {
    var sheetMapel = ss.getSheetByName(SHEET_NAMES.MAPEL);
    if (sheetMapel && sheetMapel.getLastRow() <= 1) {
      var defaultMapel = getOfficialDefaultMapelRowsServer(ym);
      sheetMapel.getRange(2, 1, defaultMapel.length, DB_SCHEMA.MasterMapel.length).setValues(defaultMapel);
    }
  }
}

/**
 * Daftar Mata Pelajaran resmi per jenjang sesuai struktur kurikulum sekolah
 */
function getOfficialDefaultMapelRowsServer(ym) {
  var prefix = ym || Utilities.formatDate(new Date(), 'Asia/Makassar', 'yyyyMM');
  return [
    ['MPL-' + prefix + '-001', 1, 'Muatan Nasional', 'Pendidikan Agama Islam dan Budi Pekerti', '1,2,3,4,5,6', 80, 'Aktif'],
    ['MPL-' + prefix + '-002', 2, 'Muatan Nasional', 'Pendidikan Pancasila', '1,2,3,4,5,6', 80, 'Aktif'],
    ['MPL-' + prefix + '-003', 3, 'Muatan Nasional', 'Bahasa Indonesia', '1,2,3,4,5,6', 80, 'Aktif'],
    ['MPL-' + prefix + '-004', 4, 'Muatan Nasional', 'Matematika', '1,2,3,4,5,6', 80, 'Aktif'],
    ['MPL-' + prefix + '-005', 5, 'Muatan Nasional', 'Ilmu Pengetahuan Alam dan Sosial', '3,4,5,6', 80, 'Aktif'],
    ['MPL-' + prefix + '-006', 6, 'Muatan Nasional', 'Seni dan Budaya', '1,2,3,4,5,6', 80, 'Aktif'],
    ['MPL-' + prefix + '-007', 7, 'Muatan Nasional', 'Pendidikan Jasmani, Olahraga, dan Kesehatan', '1,2,3,4,5,6', 80, 'Aktif'],
    ['MPL-' + prefix + '-008', 8, 'Muatan Nasional', 'Bahasa Inggris', '3,4,5,6', 80, 'Aktif'],
    ['MPL-' + prefix + '-009', 9, 'Muatan Lokal', 'Bahasa Inggris', '1,2', 80, 'Aktif'],
    ['MPL-' + prefix + '-010', 10, 'Muatan Lokal', 'Bahasa Arab', '1,2,3,4,5,6', 80, 'Aktif'],
    ['MPL-' + prefix + '-011', 11, 'Muatan Lokal', 'Budaya dan Bahasa Banjar', '1,2,3,4,5,6', 80, 'Aktif'],
    ['MPL-' + prefix + '-012', 12, 'Muatan Lokal', 'Teknologi Informasi dan Komunikasi', '1,2,3,4', 80, 'Aktif'],
    ['MPL-' + prefix + '-013', 13, 'Muatan Lokal', 'Koding dan Kecerdasan Artifisial', '5', 80, 'Aktif'],
    ['MPL-' + prefix + '-014', 14, 'Muatan Lokal', 'Pendidikan Al Quran', '6', 80, 'Aktif']
  ];
}

/**
 * Melengkapi 24 rombel (1A-6D) secara aman jika DataKelas baru berisi contoh awal (1, 2, 3)
 * Mempertahankan IDKelas yang sudah tertaut pada DataSiswa & DataPengguna.
 */
function ensure24RombelClassesSafe(ss) {
  var sheet = ss.getSheetByName(SHEET_NAMES.KELAS);
  if (!sheet || sheet.getLastRow() <= 1) return;
  var rows = sheet.getRange(2, 1, sheet.getLastRow() - 1, DB_SCHEMA.DataKelas.length).getDisplayValues();
  var existingNames = {};
  var hasLetterRombel = false;
  for (var i = 0; i < rows.length; i++) {
    var nm = String(rows[i][COL_KELAS.NAMA] || '').trim().toUpperCase();
    if (!nm) continue;
    existingNames[nm] = true;
    if (/^[1-6][A-Z]$/.test(nm)) hasLetterRombel = true;
  }
  if (hasLetterRombel) return;

  // Hanya migrasikan bila seluruh isi kelas masih bawaan awal ('1','2','3')
  var allLegacySeed = rows.length <= 3;
  for (var j = 0; j < rows.length; j++) {
    var rawNm = String(rows[j][COL_KELAS.NAMA] || '').trim();
    if (['1', '2', '3'].indexOf(rawNm) === -1) {
      allLegacySeed = false;
      break;
    }
  }
  if (!allLegacySeed) return;

  for (var u = 0; u < rows.length; u++) {
    var curNm = String(rows[u][COL_KELAS.NAMA] || '').trim();
    if (curNm === '1' || curNm === '2' || curNm === '3') {
      var upgraded = curNm + 'A';
      sheet.getRange(u + 2, COL_KELAS.NAMA + 1).setValue(upgraded);
      if (curNm !== '1' && String(rows[u][COL_KELAS.WALI_KELAS] || '').indexOf('Wali Kelas ') === 0) {
        sheet.getRange(u + 2, COL_KELAS.WALI_KELAS + 1).setValue('');
      }
      delete existingNames[curNm];
      existingNames[upgraded] = true;
    }
  }

  var allocId = createBatchIdAllocator(sheet, COL_KELAS.ID, 'KLS');
  var rombels = ['A', 'B', 'C', 'D'];
  var toAppend = [];
  for (var jen = 1; jen <= 6; jen++) {
    for (var rIdx = 0; rIdx < rombels.length; rIdx++) {
      var targetNm = String(jen) + rombels[rIdx];
      if (!existingNames[targetNm]) {
        toAppend.push([allocId(), targetNm, String(jen), '', 'Aktif']);
        existingNames[targetNm] = true;
      }
    }
  }
  if (toAppend.length > 0) {
    sheet.getRange(sheet.getLastRow() + 1, 1, toAppend.length, DB_SCHEMA.DataKelas.length).setValues(toAppend);
  }
}

/**
 * Menambahkan kata "Ananda " sebelum "{nama}" pada baris template lama yang belum memakainya
 */
function normalizeAnandaTemplatesSafe(ss) {
  var sheet = ss.getSheetByName(SHEET_NAMES.TEMPLATE);
  if (!sheet || sheet.getLastRow() <= 1) return;
  var rows = sheet.getRange(2, 1, sheet.getLastRow() - 1, DB_SCHEMA.TemplateCatatan.length).getDisplayValues();
  for (var i = 0; i < rows.length; i++) {
    var teks = String(rows[i][COL_TEMPLATE.TEKS] || '').trim();
    if (teks && /^\{nama\}/i.test(teks)) {
      sheet.getRange(i + 2, COL_TEMPLATE.TEKS + 1).setValue('Ananda ' + teks);
    }
  }
}

/**
 * Memastikan sheet sudah terinisialisasi sebelum operasi baca/tulis
 */
function ensureDatabaseReady() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var schemaNames = Object.keys(DB_SCHEMA);
  var needsSetup = false;
  for (var i = 0; i < schemaNames.length; i++) {
    if (!ss.getSheetByName(schemaNames[i])) {
      needsSetup = true;
      break;
    }
  }
  if (!needsSetup) {
    var shUser = ss.getSheetByName(SHEET_NAMES.PENGGUNA);
    var shSiswa = ss.getSheetByName(SHEET_NAMES.SISWA);
    var shLb = ss.getSheetByName(SHEET_NAMES.LAPORAN_BULANAN);
    if (!shUser || !shSiswa || !shLb ||
        shUser.getLastColumn() < DB_SCHEMA.DataPengguna.length ||
        shSiswa.getLastColumn() < DB_SCHEMA.DataSiswa.length ||
        shLb.getLastColumn() < DB_SCHEMA.LaporanBulanan.length) {
      needsSetup = true;
    }
  }
  if (needsSetup) {
    setupDatabase();
  }
}
