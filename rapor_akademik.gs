/**
 * ============================================================================
 * E-RAPOR TERPADU SDIT ROBBANI
 * File: rapor_akademik.gs (Rapor Laporan Hasil Belajar & Rapor Pengembangan Diri)
 * ============================================================================
 */

var DEFAULT_PRAMUKA_KETERAMPILAN = 'Sandi Kotak, Sandi Morse, Semaphore, Simpul, Pionering, Baris Berbaris.';

function buildDefaultIcbMateri() {
  return [
    'Aqidah (Allah Maha Melihat, Rasulullah teladanku, syaitan adalah musuh yang nyata)',
    'Akhlak (berbakti kepada orang tua, berpakaian Islami, dan berkata jujur)',
    'Fiqih (thaharah, sholat, dan memotong kuku sesuai sunnah)',
    'SKI (keteladanan Abu Bakar As-Shiddiq, Umar bin Khattab, Utsman bin Affan, dan Sayyidah Aisyah RA)',
    'Doa kesembuhan dan kesehatan',
    'Doa menghadapi kesedihan, kemalasan, banyak hutang dan penindasan, dan doa syukur',
    'Doa selamat dunia akhirat'
  ];
}

function buildDefaultEkskulMaster() {
  return [
    {
      nama: 'English club',
      keterampilan: 'Mempraktikkan pelafalan yang jelas, penguasaan kosakata yang luas, dan penyampaian yang percaya diri dalam kegiatan Show and Tell.'
    },
    {
      nama: 'Kriya',
      keterampilan: 'Mempraktikkan berbagai macam tusuk dasar menyulam, serta membuat macrame sederhana.'
    },
    {
      nama: 'Menggambar',
      keterampilan: 'Menggambar buah-buahan, bunga, kereta api dan pemandangan alam.'
    },
    {
      nama: 'Musik dan paduan suara',
      keterampilan: 'Pengenalan teknik vokal; pendalaman lagu Mars SIT Robbani dan Lagu Nasional; pengenalan solmisasi; belajar alat musik pianika dan gitar; latihan vibra; dan pembentukan vokal grup.'
    },
    {
      nama: 'Paskibra',
      keterampilan: 'Peraturan Baris Berbaris (PBB)'
    },
    {
      nama: 'PMR',
      keterampilan: 'Mempraktikkan prinsip dasar dan Tribakti PMR.'
    },
    {
      nama: 'Public Speaking',
      keterampilan: 'Praktik visual, vokal, dan verbal (ekspresi, intonasi, gestur, dan tata bahasa).'
    },
    {
      nama: 'Tari',
      keterampilan: 'Mempraktikkan gerakan tari Radap Rahayu dan Dara Manginang serta mengetahui tempo ringan tari dengan tepat.'
    }
  ];
}

function resolveRaporAkademikAccess(user, idKelas) {
  if (!user) return { allowed: false, canEdit: false, message: 'Sesi pengguna tidak valid.' };
  if (user.isGuruMapel) {
    return { allowed: false, canEdit: false, message: 'Menu Rapor Belajar & Diri khusus untuk Admin dan Wali Kelas.' };
  }
  if (user.isAdmin) {
    return { allowed: true, canEdit: false, message: 'Mode pantau & cetak Admin.' };
  }
  if (user.isWaliKelas) {
    if (String(idKelas || '') !== String(user.idKelas || '')) {
      return { allowed: false, canEdit: false, message: 'Akses ditolak: Wali Kelas hanya dapat mengelola kelas binaannya.' };
    }
    return { allowed: true, canEdit: true, message: '' };
  }
  return { allowed: false, canEdit: false, message: 'Peran tidak memiliki akses.' };
}

function resolveIcbMateriForJenjangServer(masterPd, jenjang) {
  var src = (masterPd && typeof masterPd === 'object') ? masterPd : {};
  var jKey = String(jenjang || '').replace(/[^1-6]/g, '').charAt(0);
  var byJ = (src.materiIcbByJenjang && typeof src.materiIcbByJenjang === 'object') ? src.materiIcbByJenjang : {};
  if (jKey && Array.isArray(byJ[jKey]) && byJ[jKey].length > 0) {
    return byJ[jKey].slice();
  }
  if (Array.isArray(src.materiIcb) && src.materiIcb.length > 0) {
    return src.materiIcb.slice();
  }
  return buildDefaultIcbMateri();
}

function resolveEkskulKetForFaseServer(ex, fase) {
  if (!ex || typeof ex !== 'object') return '';
  var f = (typeof normalizeQaFaseServer === 'function') ? normalizeQaFaseServer(fase) : String(fase || 'A').trim().toUpperCase();
  if (f === 'B' && String(ex.faseB || '').trim()) return String(ex.faseB).trim();
  if (f === 'C' && String(ex.faseC || '').trim()) return String(ex.faseC).trim();
  if (f === 'A' && String(ex.faseA || '').trim()) return String(ex.faseA).trim();
  return String(ex.keterampilan || ex.faseA || ex.faseB || ex.faseC || '').trim();
}

function normalizeKonfigPdServer(row, settingsOpt, kelasInfoOpt) {
  var set = settingsOpt || ((typeof getRaporSettings === 'function') ? getRaporSettings() : {});
  var masterPd = (set && set.masterPdDefault && typeof set.masterPdDefault === 'object') ? set.masterPdDefault : {};
  var jenjang = kelasInfoOpt ? String(kelasInfoOpt.jenjang || '').trim() : '';
  var fase = kelasInfoOpt ? ((typeof normalizeQaFaseServer === 'function') ? normalizeQaFaseServer(kelasInfoOpt.fase || kelasInfoOpt.jenjang) : String(kelasInfoOpt.fase || 'A').trim().toUpperCase()) : 'A';
  var defIcb = resolveIcbMateriForJenjangServer(masterPd, jenjang);
  var defPram = masterPd.keterampilanPramuka || DEFAULT_PRAMUKA_KETERAMPILAN;
  var rawDefEks = (Array.isArray(masterPd.daftarEkskul) && masterPd.daftarEkskul.length > 0) ? masterPd.daftarEkskul : buildDefaultEkskulMaster();
  var defEks = rawDefEks.map(function (item) {
    var kt = resolveEkskulKetForFaseServer(item, fase);
    return {
      nama: String((item && item.nama) || '').trim(),
      keterampilan: kt,
      faseA: String((item && item.faseA) || kt).trim(),
      faseB: String((item && item.faseB) || kt).trim(),
      faseC: String((item && item.faseC) || kt).trim()
    };
  }).filter(function (x) { return Boolean(x.nama); });

  if (!row) {
    return {
      idKonfigPd: '',
      materiIcb: defIcb,
      keterampilanPramukaDefault: defPram,
      daftarEkskul: defEks,
      isCustomSaved: false
    };
  }
  var icbArr = parseJsonArraySafe(row[COL_KONFIG_PD.MATERI_ICB_JSON]);
  var cleanIcb = [];
  for (var i = 0; i < icbArr.length; i++) {
    var txt = sanitizeInputText(String(icbArr[i] || ''), 280).replace(/^\d+\.\s*/, '');
    if (txt) cleanIcb.push(txt);
  }
  if (cleanIcb.length === 0) cleanIcb = defIcb;

  var eksArr = parseJsonArraySafe(row[COL_KONFIG_PD.EKSKUL_JSON]);
  var cleanEks = [];
  for (var j = 0; j < eksArr.length; j++) {
    var item = eksArr[j] || {};
    var nm = sanitizeInputText(item.nama || '', 100);
    var kt = sanitizeInputText(resolveEkskulKetForFaseServer(item, fase), 500);
    if (nm) {
      cleanEks.push({
        nama: nm,
        keterampilan: kt,
        faseA: sanitizeInputText(item.faseA || kt, 500),
        faseB: sanitizeInputText(item.faseB || kt, 500),
        faseC: sanitizeInputText(item.faseC || kt, 500)
      });
    }
  }
  if (cleanEks.length === 0) cleanEks = defEks;

  var pramDef = sanitizeInputText(row[COL_KONFIG_PD.PRAMUKA_DEFAULT] || '', 500) || defPram;
  return {
    idKonfigPd: String(row[COL_KONFIG_PD.ID] || '').trim(),
    materiIcb: cleanIcb,
    keterampilanPramukaDefault: pramDef,
    daftarEkskul: cleanEks,
    isCustomSaved: true
  };
}

function filterMapelForJenjangInternal(snap, jenjang) {
  var rows = (snap && snap.mapel) ? snap.mapel : [];
  var targetJenjang = String(jenjang || '').trim();
  var out = [];
  for (var i = 0; i < rows.length; i++) {
    var r = rows[i];
    if (String(r[COL_MAPEL.STATUS] || 'Aktif').trim().toLowerCase() !== 'aktif') continue;
    var jenStr = String(r[COL_MAPEL.JENJANG] || '1,2,3,4,5,6').trim();
    var parts = jenStr.split(',');
    var match = !targetJenjang;
    for (var p = 0; p < parts.length; p++) {
      if (String(parts[p] || '').trim() === targetJenjang) {
        match = true;
        break;
      }
    }
    if (!match) continue;
    out.push({
      idMapel: String(r[COL_MAPEL.ID] || '').trim(),
      urutan: parseInt(r[COL_MAPEL.URUTAN], 10) || (i + 1),
      kelompok: String(r[COL_MAPEL.KELOMPOK] || 'Muatan Nasional').trim(),
      namaMapel: String(r[COL_MAPEL.NAMA] || '').trim(),
      jenjangBerlaku: jenStr,
      kkmDefault: parseInt(r[COL_MAPEL.KKM], 10) || 80
    });
  }
  out.sort(function (a, b) {
    var ka = (a.kelompok.toLowerCase().indexOf('lokal') !== -1) ? 2 : 1;
    var kb = (b.kelompok.toLowerCase().indexOf('lokal') !== -1) ? 2 : 1;
    if (ka !== kb) return ka - kb;
    return a.urutan - b.urutan;
  });
  return out;
}

function normalizePdRowToObject(r, defaultPramukaKet) {
  var bukuArr = parseJsonArraySafe(r[COL_PD.LIT_BUKU_JSON]);
  var cleanBooks = [];
  for (var i = 0; i < 6; i++) {
    cleanBooks.push(sanitizeInputText(String(bukuArr[i] || ''), 200));
  }
  return {
    idPd: String(r[COL_PD.ID] || '').trim(),
    icbNilai: sanitizeInputText(r[COL_PD.ICB_NILAI], 10),
    literasiNilai: sanitizeInputText(r[COL_PD.LIT_NILAI], 10),
    literasiBuku: cleanBooks,
    ekskulNilai: sanitizeInputText(r[COL_PD.EKSKUL_NILAI], 10),
    ekskulNama: sanitizeInputText(r[COL_PD.EKSKUL_NAMA], 120),
    ekskulKeterampilan: sanitizeInputText(r[COL_PD.EKSKUL_KET], 600),
    pramukaNilai: sanitizeInputText(r[COL_PD.PRAMUKA_NILAI], 10),
    pramukaJabatan: sanitizeInputText(r[COL_PD.PRAMUKA_JAB], 80),
    pramukaKeterampilan: sanitizeInputText(r[COL_PD.PRAMUKA_KET], 600) || defaultPramukaKet || DEFAULT_PRAMUKA_KETERAMPILAN,
    sikap: sanitizeInputText(r[COL_PD.SIKAP], 10),
    kedisiplinan: sanitizeInputText(r[COL_PD.DISIPLIN], 10),
    kebersihan: sanitizeInputText(r[COL_PD.KEBERSIHAN], 10),
    sakit: sanitizeInputText(r[COL_PD.SAKIT], 10),
    izin: sanitizeInputText(r[COL_PD.IZIN], 10),
    alpha: sanitizeInputText(r[COL_PD.ALPHA], 10),
    tinggiBadan: sanitizeInputText(r[COL_PD.TINGGI], 20),
    beratBadan: sanitizeInputText(r[COL_PD.BERAT], 20),
    pendengaran: sanitizeInputText(r[COL_PD.PENDENGARAN], 60) || 'Normal',
    penglihatan: sanitizeInputText(r[COL_PD.PENGLIHATAN], 60) || 'Normal',
    gigi: sanitizeInputText(r[COL_PD.GIGI], 60) || 'Bersih',
    kesehatanLainnya: sanitizeInputText(r[COL_PD.LAINNYA], 100) || '-',
    catatanGuru: sanitizeInputText(r[COL_PD.CATATAN_GURU], 1000)
  };
}

/**
 * Mengambil seluruh workspace Rapor Laporan Hasil Belajar & Pengembangan Diri (On-Demand)
 */
function getRaporAkademikWorkspace(payload) {
  try {
    payload = payload || {};
    var auth = requireAuthSession(payload.sessionToken);
    if (!auth.ok) return { status: 'error', message: auth.message };

    ensureDatabaseReady();
    var settings = getRaporSettings();
    var tahun = sanitizeInputText(payload.tahunAjaran, 20) || settings.tahunAjaran;
    var semester = sanitizeInputText(payload.semester, 20) || settings.semester;
    var idKelas = sanitizeInputText(payload.idKelas, 40);
    if (auth.user.isWaliKelas) idKelas = auth.user.idKelas;

    var kelasMap = buildKelasMapInternal();
    var kInfo = idKelas ? kelasMap[idKelas] : null;
    if (!kInfo) {
      return { status: 'error', message: 'Pilih kelas yang valid terlebih dahulu.' };
    }

    var access = resolveRaporAkademikAccess(auth.user, idKelas);
    if (!access.allowed) return { status: 'error', message: access.message };

    var snap = getCachedDatabaseSnapshot(false);
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var semLow = semester.toLowerCase();

    // 1. Siswa aktif di kelas
    var sRows = snap.siswa || [];
    var students = [];
    for (var s = 0; s < sRows.length; s++) {
      var sr = sRows[s];
      if (String(sr[COL_SISWA.STATUS] || 'Aktif').trim().toLowerCase() !== 'aktif') continue;
      if (String(sr[COL_SISWA.ID_KELAS] || '').trim() !== idKelas) continue;
      var sId = String(sr[COL_SISWA.ID] || '').trim();
      var sNama = formatNamaTitleCase(String(sr[COL_SISWA.NAMA] || '').trim());
      if (sId && sNama) {
        students.push({
          idSiswa: sId,
          namaSiswa: sNama,
          nis: String(sr[COL_SISWA.NIS] || '').trim(),
          nisn: String(sr[COL_SISWA.NISN] || '').trim(),
          idKelas: idKelas,
          namaKelas: kInfo.namaKelas,
          jenjang: kInfo.jenjang,
          fase: kInfo.fase,
          kelasFormal: formatKelasFormalRapor(kInfo.namaKelas, kInfo.jenjang),
          namaWaliKelas: kInfo.namaWaliKelas
        });
      }
    }
    students.sort(function (a, b) {
      return a.namaSiswa.localeCompare(b.namaSiswa);
    });

    // 2. Mapel aktif sesuai jenjang kelas
    var mapelList = filterMapelForJenjangInternal(snap, kInfo.jenjang);

    // 3. NilaiAkademik (Single Source of Truth dari Tahap 2 / input langsung Wali Kelas)
    var nilaiAkademikBySiswa = {};
    var akRows = readSheetCachedFast(ss, SHEET_NAMES.NILAI_AKAD, DB_SCHEMA.NilaiAkademik.length);
    if (akRows.length > 0) {
      for (var a = 0; a < akRows.length; a++) {
        var ar = akRows[a];
        if (String(ar[COL_NILAI_AKAD.TAHUN] || '').trim() !== tahun ||
            String(ar[COL_NILAI_AKAD.SEMESTER] || '').trim().toLowerCase() !== semLow ||
            String(ar[COL_NILAI_AKAD.ID_KELAS] || '').trim() !== idKelas) {
          continue;
        }
        var akSid = String(ar[COL_NILAI_AKAD.ID_SISWA] || '').trim();
        var akMid = String(ar[COL_NILAI_AKAD.ID_MAPEL] || '').trim();
        if (!akSid || !akMid) continue;
        if (!nilaiAkademikBySiswa[akSid]) nilaiAkademikBySiswa[akSid] = {};
        var rBulatStr = String(ar[COL_NILAI_AKAD.RAPOR_BULAT] || '').trim();
        var rAsliStr = String(ar[COL_NILAI_AKAD.RAPOR_ASLI] || '').trim();
        var rBulat = rBulatStr !== '' && !isNaN(Number(rBulatStr)) ? Math.round(Number(rBulatStr)) : '';
        nilaiAkademikBySiswa[akSid][akMid] = {
          idNilaiAkad: String(ar[COL_NILAI_AKAD.ID] || '').trim(),
          nilaiRaporBulat: rBulat,
          nilaiRaporAsli: rAsliStr !== '' && !isNaN(Number(rAsliStr)) ? Number(rAsliStr) : '',
          deskripsi1: String(ar[COL_NILAI_AKAD.DESK1] || '').trim(),
          deskripsi2: String(ar[COL_NILAI_AKAD.DESK2] || '').trim(),
          diisiOleh: String(ar[COL_NILAI_AKAD.DIISI_OLEH] || '').trim()
        };
      }
    }

    // 4. KonfigurasiPd kelas + sumber salin kelas/periode lain
    var pdCfgRow = null;
    var availableCopySources = [];
    var cfgRows = readSheetCachedFast(ss, SHEET_NAMES.KONFIG_PD, DB_SCHEMA.KonfigurasiPd.length);
    if (cfgRows.length > 0) {
      for (var c = 0; c < cfgRows.length; c++) {
        var cr = cfgRows[c];
        var cTh = String(cr[COL_KONFIG_PD.TAHUN] || '').trim();
        var cSm = String(cr[COL_KONFIG_PD.SEMESTER] || '').trim();
        var cKls = String(cr[COL_KONFIG_PD.ID_KELAS] || '').trim();
        if (cTh === tahun && cSm.toLowerCase() === semLow && cKls === idKelas) {
          pdCfgRow = cr;
        } else if (kelasMap[cKls]) {
          var icbLen = parseJsonArraySafe(cr[COL_KONFIG_PD.MATERI_ICB_JSON]).length;
          availableCopySources.push({
            tahunAjaran: cTh,
            semester: cSm,
            idKelas: cKls,
            namaKelas: kelasMap[cKls].namaKelas,
            jumlahIcb: icbLen
          });
        }
      }
    }
    var pdConfig = normalizeKonfigPdServer(pdCfgRow, settings, kInfo);

    // 5. DataPengembanganDiri per siswa
    var pdBySiswa = {};
    var pdRows = readSheetCachedFast(ss, SHEET_NAMES.DATA_PD, DB_SCHEMA.DataPengembanganDiri.length);
    if (pdRows.length > 0) {
      for (var p = 0; p < pdRows.length; p++) {
        var pr = pdRows[p];
        if (String(pr[COL_PD.TAHUN] || '').trim() !== tahun ||
            String(pr[COL_PD.SEMESTER] || '').trim().toLowerCase() !== semLow ||
            String(pr[COL_PD.ID_KELAS] || '').trim() !== idKelas) {
          continue;
        }
        var pSid = String(pr[COL_PD.ID_SISWA] || '').trim();
        if (pSid) {
          pdBySiswa[pSid] = normalizePdRowToObject(pr, pdConfig.keterampilanPramukaDefault);
        }
      }
    }

    return {
      status: 'success',
      cacheVersion: snap.ver,
      canEdit: access.canEdit,
      tahunAjaran: tahun,
      semester: semester,
      kelasInfo: {
        idKelas: kInfo.idKelas,
        namaKelas: kInfo.namaKelas,
        jenjang: kInfo.jenjang,
        fase: kInfo.fase,
        kelasFormal: formatKelasFormalRapor(kInfo.namaKelas, kInfo.jenjang),
        namaWaliKelas: kInfo.namaWaliKelas
      },
      settings: settings,
      mapelList: mapelList,
      students: students,
      nilaiAkademikBySiswa: nilaiAkademikBySiswa,
      pdConfig: pdConfig,
      pdBySiswa: pdBySiswa,
      availableCopySources: availableCopySources
    };
  } catch (err) {
    Logger.log('Error getRaporAkademikWorkspace: ' + err.toString());
    return { status: 'error', message: err.toString() };
  }
}

/**
 * Menyimpan Konfigurasi Materi ICB, Default Pramuka & Master Preset Ekskul per Kelas
 */
function saveKonfigurasiPd(payload) {
  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    ensureDatabaseReady();
    if (!payload) return { status: 'error', message: 'Data pengaturan kosong.' };
    var auth = requireAuthSession(payload.sessionToken);
    if (!auth.ok) return { status: 'error', message: auth.message };

    var tahun = sanitizeInputText(payload.tahunAjaran, 20);
    var semester = sanitizeInputText(payload.semester, 20) === 'Genap' ? 'Genap' : 'Ganjil';
    var idKelas = auth.user.isWaliKelas ? auth.user.idKelas : sanitizeInputText(payload.idKelas, 40);
    if (!tahun || !idKelas) return { status: 'error', message: 'Periode dan kelas wajib diisi.' };

    var access = resolveRaporAkademikAccess(auth.user, idKelas);
    if (!access.allowed || !access.canEdit) {
      return { status: 'error', message: access.message || 'Akses simpan pengaturan ditolak.' };
    }

    var rawIcb = Array.isArray(payload.materiIcb) ? payload.materiIcb : [];
    var cleanIcb = [];
    for (var i = 0; i < rawIcb.length; i++) {
      var line = sanitizeInputText(String(rawIcb[i] || ''), 280).replace(/^\d+\.\s*/, '');
      if (line) cleanIcb.push(line);
    }
    if (cleanIcb.length === 0) cleanIcb = buildDefaultIcbMateri();

    var pramDef = sanitizeInputText(payload.keterampilanPramukaDefault || '', 500) || DEFAULT_PRAMUKA_KETERAMPILAN;

    var rawEks = Array.isArray(payload.daftarEkskul) ? payload.daftarEkskul : [];
    var cleanEks = [];
    for (var j = 0; j < rawEks.length; j++) {
      var ex = rawEks[j] || {};
      var nm = sanitizeInputText(ex.nama || '', 100);
      var kt = sanitizeInputText(ex.keterampilan || ex.faseA || ex.faseB || ex.faseC || '', 500);
      if (nm) {
        cleanEks.push({
          nama: nm,
          keterampilan: kt,
          faseA: sanitizeInputText(ex.faseA !== undefined ? ex.faseA : kt, 500),
          faseB: sanitizeInputText(ex.faseB !== undefined ? ex.faseB : kt, 500),
          faseC: sanitizeInputText(ex.faseC !== undefined ? ex.faseC : kt, 500)
        });
      }
    }
    if (cleanEks.length === 0) cleanEks = buildDefaultEkskulMaster();

    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var sheet = ss.getSheetByName(SHEET_NAMES.KONFIG_PD);
    var existingRowNum = -1;
    var existingId = '';
    var semLow = semester.toLowerCase();

    if (sheet.getLastRow() > 1) {
      var rows = sheet.getRange(2, 1, sheet.getLastRow() - 1, DB_SCHEMA.KonfigurasiPd.length).getDisplayValues();
      for (var r = 0; r < rows.length; r++) {
        if (String(rows[r][COL_KONFIG_PD.TAHUN] || '').trim() === tahun &&
            String(rows[r][COL_KONFIG_PD.SEMESTER] || '').trim().toLowerCase() === semLow &&
            String(rows[r][COL_KONFIG_PD.ID_KELAS] || '').trim() === idKelas) {
          existingRowNum = r + 2;
          existingId = String(rows[r][COL_KONFIG_PD.ID] || '').trim();
          break;
        }
      }
    }

    var idCfg = existingId || generateNextSeqId(sheet, COL_KONFIG_PD.ID, 'KPD');
    var record = [
      idCfg,
      tahun,
      semester,
      idKelas,
      JSON.stringify(cleanIcb),
      pramDef,
      JSON.stringify(cleanEks),
      nowJakartaStr(),
      auth.user.nama
    ];

    if (existingRowNum > 0) {
      sheet.getRange(existingRowNum, 1, 1, DB_SCHEMA.KonfigurasiPd.length).setValues([record]);
    } else {
      sheet.getRange(sheet.getLastRow() + 1, 1, 1, DB_SCHEMA.KonfigurasiPd.length).setValues([record]);
    }

    SpreadsheetApp.flush();
    invalidateAppCaches();
    return { status: 'success', message: 'Pengaturan ICB, Pramuka & Ekskul berhasil disimpan.' };
  } catch (err) {
    Logger.log('Error saveKonfigurasiPd: ' + err.toString());
    return { status: 'error', message: err.toString() };
  } finally {
    lock.releaseLock();
  }
}

/**
 * Menyalin KonfigurasiPd dari kelas/periode lain ke kelas tujuan
 */
function copyKonfigurasiPdFromSource(payload) {
  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    ensureDatabaseReady();
    if (!payload) return { status: 'error', message: 'Payload kosong.' };
    var auth = requireAuthSession(payload.sessionToken);
    if (!auth.ok) return { status: 'error', message: auth.message };

    var dstTahun = sanitizeInputText(payload.dstTahun, 20);
    var dstSemester = sanitizeInputText(payload.dstSemester, 20) === 'Genap' ? 'Genap' : 'Ganjil';
    var dstIdKelas = auth.user.isWaliKelas ? auth.user.idKelas : sanitizeInputText(payload.dstIdKelas, 40);

    var srcTahun = sanitizeInputText(payload.srcTahun, 20);
    var srcSemester = sanitizeInputText(payload.srcSemester, 20) === 'Genap' ? 'Genap' : 'Ganjil';
    var srcIdKelas = sanitizeInputText(payload.srcIdKelas, 40);

    var access = resolveRaporAkademikAccess(auth.user, dstIdKelas);
    if (!access.allowed || !access.canEdit) {
      return { status: 'error', message: access.message || 'Akses ditolak.' };
    }

    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var sheet = ss.getSheetByName(SHEET_NAMES.KONFIG_PD);
    if (!sheet || sheet.getLastRow() <= 1) {
      return { status: 'error', message: 'Belum ada konfigurasi sumber untuk disalin.' };
    }

    var rows = sheet.getRange(2, 1, sheet.getLastRow() - 1, DB_SCHEMA.KonfigurasiPd.length).getDisplayValues();
    var srcRow = null;
    var dstRowNum = -1;
    var dstId = '';

    for (var i = 0; i < rows.length; i++) {
      var r = rows[i];
      var rTh = String(r[COL_KONFIG_PD.TAHUN] || '').trim();
      var rSm = String(r[COL_KONFIG_PD.SEMESTER] || '').trim().toLowerCase();
      var rKl = String(r[COL_KONFIG_PD.ID_KELAS] || '').trim();
      if (rTh === srcTahun && rSm === srcSemester.toLowerCase() && rKl === srcIdKelas) {
        srcRow = r;
      }
      if (rTh === dstTahun && rSm === dstSemester.toLowerCase() && rKl === dstIdKelas) {
        dstRowNum = i + 2;
        dstId = String(r[COL_KONFIG_PD.ID] || '').trim();
      }
    }

    if (!srcRow) {
      return { status: 'error', message: 'Konfigurasi kelas sumber tidak ditemukan.' };
    }

    var newId = dstId || generateNextSeqId(sheet, COL_KONFIG_PD.ID, 'KPD');
    var record = [
      newId,
      dstTahun,
      dstSemester,
      dstIdKelas,
      srcRow[COL_KONFIG_PD.MATERI_ICB_JSON],
      srcRow[COL_KONFIG_PD.PRAMUKA_DEFAULT],
      srcRow[COL_KONFIG_PD.EKSKUL_JSON],
      nowJakartaStr(),
      auth.user.nama
    ];

    if (dstRowNum > 0) {
      sheet.getRange(dstRowNum, 1, 1, DB_SCHEMA.KonfigurasiPd.length).setValues([record]);
    } else {
      sheet.getRange(sheet.getLastRow() + 1, 1, 1, DB_SCHEMA.KonfigurasiPd.length).setValues([record]);
    }

    SpreadsheetApp.flush();
    invalidateAppCaches();
    return { status: 'success', message: 'Pengaturan ICB, Pramuka & Ekskul berhasil disalin.' };
  } catch (err) {
    Logger.log('Error copyKonfigurasiPdFromSource: ' + err.toString());
    return { status: 'error', message: err.toString() };
  } finally {
    lock.releaseLock();
  }
}

/**
 * Menyimpan Batch Data Pengembangan Diri, Kepribadian, Ketidakhadiran & Kesehatan
 */
function savePengembanganDiriBatch(payload) {
  var lock = LockService.getScriptLock();
  lock.waitLock(25000);
  try {
    ensureDatabaseReady();
    if (!payload) return { status: 'error', message: 'Data kosong.' };
    var auth = requireAuthSession(payload.sessionToken);
    if (!auth.ok) return { status: 'error', message: auth.message };

    var tahun = sanitizeInputText(payload.tahunAjaran, 20);
    var semester = sanitizeInputText(payload.semester, 20) === 'Genap' ? 'Genap' : 'Ganjil';
    var idKelas = auth.user.isWaliKelas ? auth.user.idKelas : sanitizeInputText(payload.idKelas, 40);
    var entries = Array.isArray(payload.entries) ? payload.entries : [];

    var access = resolveRaporAkademikAccess(auth.user, idKelas);
    if (!access.allowed || !access.canEdit) {
      return { status: 'error', message: access.message || 'Akses simpan ditolak.' };
    }
    if (!tahun || !idKelas || entries.length === 0) {
      return { status: 'error', message: 'Tidak ada data siswa yang dikirim untuk disimpan.' };
    }
    if (isPeriodLockedForUser(auth.user, tahun, semester, 'pd')) {
      return { status: 'error', message: 'Input Pengembangan Diri atau periode ' + tahun + ' Semester ' + semester + ' sedang dikunci oleh Admin.' };
    }

    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var sheet = ss.getSheetByName(SHEET_NAMES.DATA_PD);
    var existingMap = {};
    var lastRow = sheet.getLastRow();
    var semLow = semester.toLowerCase();

    if (lastRow > 1) {
      var rows = sheet.getRange(2, 1, lastRow - 1, DB_SCHEMA.DataPengembanganDiri.length).getDisplayValues();
      for (var i = 0; i < rows.length; i++) {
        var r = rows[i];
        if (String(r[COL_PD.TAHUN] || '').trim() === tahun &&
            String(r[COL_PD.SEMESTER] || '').trim().toLowerCase() === semLow &&
            String(r[COL_PD.ID_KELAS] || '').trim() === idKelas) {
          var sId = String(r[COL_PD.ID_SISWA] || '').trim();
          if (sId) existingMap[sId] = { rowNum: i + 2, idPd: String(r[COL_PD.ID] || '').trim() };
        }
      }
    }

    var allocId = createBatchIdAllocator(sheet, COL_PD.ID, 'PDR');
    var now = nowJakartaStr();
    var rowUpdates = {};
    var appendRows = [];

    for (var e = 0; e < entries.length; e++) {
      var ent = entries[e] || {};
      var idSiswa = sanitizeInputText(ent.idSiswa, 40);
      if (!idSiswa) continue;

      var books = [];
      var rawBooks = Array.isArray(ent.literasiBuku) ? ent.literasiBuku : [];
      for (var b = 0; b < 6; b++) {
        var bt = sanitizeInputText(String(rawBooks[b] || ''), 200);
        if (bt) books.push(bt);
      }

      var ex = existingMap[idSiswa];
      var idPd = ex ? ex.idPd : allocId();
      var record = [
        idPd,
        now,
        tahun,
        semester,
        idKelas,
        idSiswa,
        sanitizeInputText(ent.icbNilai, 10),
        sanitizeInputText(ent.literasiNilai, 10),
        JSON.stringify(books),
        sanitizeInputText(ent.ekskulNilai, 10),
        sanitizeInputText(ent.ekskulNama, 120),
        sanitizeInputText(ent.ekskulKeterampilan, 600),
        sanitizeInputText(ent.pramukaNilai, 10),
        sanitizeInputText(ent.pramukaJabatan, 80),
        sanitizeInputText(ent.pramukaKeterampilan, 600),
        sanitizeInputText(ent.sikap, 10),
        sanitizeInputText(ent.kedisiplinan, 10),
        sanitizeInputText(ent.kebersihan, 10),
        sanitizeInputText(ent.sakit, 10),
        sanitizeInputText(ent.izin, 10),
        sanitizeInputText(ent.alpha, 10),
        sanitizeInputText(ent.tinggiBadan, 20),
        sanitizeInputText(ent.beratBadan, 20),
        sanitizeInputText(ent.pendengaran, 60) || 'Normal',
        sanitizeInputText(ent.penglihatan, 60) || 'Normal',
        sanitizeInputText(ent.gigi, 60) || 'Bersih',
        sanitizeInputText(ent.kesehatanLainnya, 100) || '-',
        sanitizeInputText(ent.catatanGuru, 1000),
        auth.user.nama
      ];

      if (ex) {
        rowUpdates[String(ex.rowNum)] = record;
      } else {
        appendRows.push(record);
      }
    }

    batchUpdateSheetRowsFast(sheet, rowUpdates, DB_SCHEMA.DataPengembanganDiri.length);
    if (appendRows.length > 0) {
      sheet.getRange(sheet.getLastRow() + 1, 1, appendRows.length, DB_SCHEMA.DataPengembanganDiri.length).setValues(appendRows);
    }

    SpreadsheetApp.flush();
    invalidateAppCaches();
    return { status: 'success', message: entries.length + ' data Pengembangan Diri & Kesehatan berhasil disimpan.' };
  } catch (err) {
    Logger.log('Error savePengembanganDiriBatch: ' + err.toString());
    return { status: 'error', message: err.toString() };
  } finally {
    lock.releaseLock();
  }
}

/**
 * Menyimpan/Melengkapi Nilai Rapor & Deskripsi Langsung oleh Wali Kelas ke NilaiAkademik
 * tanpa menghapus data NilaiLmJson / SAS dari Tahap 2 bila sudah ada.
 */
function saveNilaiAkademikDirectWali(payload) {
  var lock = LockService.getScriptLock();
  lock.waitLock(25000);
  try {
    ensureDatabaseReady();
    if (!payload) return { status: 'error', message: 'Data nilai kosong.' };
    var auth = requireAuthSession(payload.sessionToken);
    if (!auth.ok) return { status: 'error', message: auth.message };

    var tahun = sanitizeInputText(payload.tahunAjaran, 20);
    var semester = sanitizeInputText(payload.semester, 20) === 'Genap' ? 'Genap' : 'Ganjil';
    var idKelas = auth.user.isWaliKelas ? auth.user.idKelas : sanitizeInputText(payload.idKelas, 40);
    var idSiswa = sanitizeInputText(payload.idSiswa, 40);
    var items = Array.isArray(payload.items) ? payload.items : [];

    var access = resolveRaporAkademikAccess(auth.user, idKelas);
    if (!access.allowed || !access.canEdit) {
      return { status: 'error', message: access.message || 'Akses ubah nilai ditolak.' };
    }
    if (!tahun || !idKelas || !idSiswa || items.length === 0) {
      return { status: 'error', message: 'Data siswa dan daftar nilai mapel wajib lengkap.' };
    }
    if (isPeriodLockedForUser(auth.user, tahun, semester, 'pd')) {
      return { status: 'error', message: 'Input Pengembangan Diri atau periode ' + tahun + ' Semester ' + semester + ' sedang dikunci oleh Admin.' };
    }

    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var sheet = ss.getSheetByName(SHEET_NAMES.NILAI_AKAD);
    var existingByMapel = {};
    var semLow = semester.toLowerCase();

    if (sheet.getLastRow() > 1) {
      var rows = sheet.getRange(2, 1, sheet.getLastRow() - 1, DB_SCHEMA.NilaiAkademik.length).getDisplayValues();
      for (var i = 0; i < rows.length; i++) {
        var r = rows[i];
        if (String(r[COL_NILAI_AKAD.TAHUN] || '').trim() === tahun &&
            String(r[COL_NILAI_AKAD.SEMESTER] || '').trim().toLowerCase() === semLow &&
            String(r[COL_NILAI_AKAD.ID_KELAS] || '').trim() === idKelas &&
            String(r[COL_NILAI_AKAD.ID_SISWA] || '').trim() === idSiswa) {
          var mId = String(r[COL_NILAI_AKAD.ID_MAPEL] || '').trim();
          if (mId) existingByMapel[mId] = { rowNum: i + 2, row: r };
        }
      }
    }

    var allocId = createBatchIdAllocator(sheet, COL_NILAI_AKAD.ID, 'NAK');
    var now = nowJakartaStr();
    var rowUpdates = {};
    var appendRows = [];

    for (var j = 0; j < items.length; j++) {
      var it = items[j] || {};
      var idMapel = sanitizeInputText(it.idMapel, 40);
      if (!idMapel) continue;

      var rawNilai = (it.nilaiRaporBulat !== '' && it.nilaiRaporBulat !== null && it.nilaiRaporBulat !== undefined)
        ? Number(it.nilaiRaporBulat) : '';
      var bulatVal = (rawNilai !== '' && !isNaN(rawNilai)) ? Math.round(Math.max(0, Math.min(100, rawNilai))) : '';
      var desk1 = sanitizeInputText(it.deskripsi1, 600);
      var desk2 = sanitizeInputText(it.deskripsi2, 600);

      var ex = existingByMapel[idMapel];
      if (ex) {
        var oldR = ex.row;
        var updatedRow = [
          String(oldR[COL_NILAI_AKAD.ID] || '').trim() || allocId(),
          now,
          tahun,
          semester,
          idKelas,
          idMapel,
          idSiswa,
          oldR[COL_NILAI_AKAD.LM_JSON] || '[]',
          oldR[COL_NILAI_AKAD.RATA_LM],
          oldR[COL_NILAI_AKAD.SAS_ASLI],
          oldR[COL_NILAI_AKAD.SAS_FINAL],
          (oldR[COL_NILAI_AKAD.RAPOR_ASLI] !== '' ? oldR[COL_NILAI_AKAD.RAPOR_ASLI] : bulatVal),
          bulatVal,
          desk1,
          desk2,
          auth.user.nama
        ];
        rowUpdates[String(ex.rowNum)] = updatedRow;
      } else {
        if (bulatVal === '' && !desk1 && !desk2) continue;
        appendRows.push([
          allocId(),
          now,
          tahun,
          semester,
          idKelas,
          idMapel,
          idSiswa,
          '[]',
          '',
          '',
          '',
          bulatVal,
          bulatVal,
          desk1,
          desk2,
          auth.user.nama
        ]);
      }
    }

    batchUpdateSheetRowsFast(sheet, rowUpdates, DB_SCHEMA.NilaiAkademik.length);
    if (appendRows.length > 0) {
      sheet.getRange(sheet.getLastRow() + 1, 1, appendRows.length, DB_SCHEMA.NilaiAkademik.length).setValues(appendRows);
    }

    SpreadsheetApp.flush();
    invalidateAppCaches();
    return { status: 'success', message: 'Nilai hasil belajar & deskripsi berhasil disimpan.' };
  } catch (err) {
    Logger.log('Error saveNilaiAkademikDirectWali: ' + err.toString());
    return { status: 'error', message: err.toString() };
  } finally {
    lock.releaseLock();
  }
}

// ============================================================================
// HELPER HTML & PDF RAPOR HASIL BELAJAR + PENGEMBANGAN DIRI (NO DRIVEAPP)
// ============================================================================
function formatIndoDecimalServer(val, unit) {
  var s = String(val === null || val === undefined ? '' : val).trim();
  if (!s || s === '-') return '-';
  return escapeHtmlServer(s.replace('.', ',')) + (unit ? ' ' + unit : '');
}

function formatAbsenValServer(val) {
  var s = String(val === null || val === undefined ? '' : val).trim();
  if (!s || s === '0' || s === '-') return '-';
  return escapeHtmlServer(s);
}

function buildIdentityHeaderBlockServer(student, set, tahunAjaran, semester) {
  var namaSiswa = escapeHtmlServer(formatNamaTitleCase(student.namaSiswa || '-'));
  var nis = escapeHtmlServer(student.nis || '-');
  var nisn = escapeHtmlServer(student.nisn || '-');
  var namaSekolah = escapeHtmlServer((typeof getNamaSekolahRaporServer === 'function') ? getNamaSekolahRaporServer(set) : (set.namaSekolah || 'SDIT Robbani'));
  var alamatSekolah = escapeHtmlServer(set.alamatSekolah || '');
  var kelasFormal = escapeHtmlServer(student.kelasFormal || '-');
  var fase = escapeHtmlServer(student.fase || 'A');

  return '<table style="width:100%;border-collapse:collapse;margin-bottom:6px;font-size:10.5pt;line-height:1.22;font-family:\'Arial Narrow\',\'Archivo Narrow\',Arial,sans-serif;">' +
    '<tr>' +
      '<td style="width:118px;padding:1px 4px 1px 0;white-space:nowrap;">Nama Peserta Didik</td>' +
      '<td style="width:10px;padding:1px 2px;">:</td>' +
      '<td style="width:260px;padding:1px 10px 1px 2px;">' + namaSiswa + '</td>' +
      '<td style="width:82px;padding:1px 4px 1px 10px;white-space:nowrap;">Kelas</td>' +
      '<td style="width:10px;padding:1px 2px;">:</td>' +
      '<td style="padding:1px 0;">' + kelasFormal + '</td>' +
    '</tr>' +
    '<tr>' +
      '<td style="padding:1px 4px 1px 0;white-space:nowrap;">No. Induk</td>' +
      '<td style="padding:1px 2px;">:</td>' +
      '<td style="padding:1px 10px 1px 2px;">' + nis + '</td>' +
      '<td style="padding:1px 4px 1px 10px;white-space:nowrap;">Fase</td>' +
      '<td style="padding:1px 2px;">:</td>' +
      '<td style="padding:1px 0;">' + fase + '</td>' +
    '</tr>' +
    '<tr>' +
      '<td style="padding:1px 4px 1px 0;white-space:nowrap;">NISN</td>' +
      '<td style="padding:1px 2px;">:</td>' +
      '<td style="padding:1px 10px 1px 2px;">' + nisn + '</td>' +
      '<td style="padding:1px 4px 1px 10px;white-space:nowrap;">Semester</td>' +
      '<td style="padding:1px 2px;">:</td>' +
      '<td style="padding:1px 0;">' + escapeHtmlServer(semester) + '</td>' +
    '</tr>' +
    '<tr>' +
      '<td style="padding:1px 4px 1px 0;white-space:nowrap;">Sekolah</td>' +
      '<td style="padding:1px 2px;">:</td>' +
      '<td style="padding:1px 10px 1px 2px;">' + namaSekolah + '</td>' +
      '<td style="padding:1px 4px 1px 10px;white-space:nowrap;">Tahun Ajaran</td>' +
      '<td style="padding:1px 2px;">:</td>' +
      '<td style="padding:1px 0;">' + escapeHtmlServer(tahunAjaran) + '</td>' +
    '</tr>' +
    '<tr>' +
      '<td style="padding:1px 4px 1px 0;white-space:nowrap;">Alamat</td>' +
      '<td style="padding:1px 2px;">:</td>' +
      '<td colspan="4" style="padding:1px 0;">' + alamatSekolah + '</td>' +
    '</tr>' +
  '</table>';
}

function wrapUniformSheetHtmlServer(innerHtml, titleHtml, set, logoUri, wmUri, kopBawahUri, hasPageBreak) {
  var kopHtml = '';
  if (set.tampilkanLogoKop && logoUri) {
    kopHtml += '<div style="text-align:left;margin-bottom:5px;">' +
      '<img src="' + logoUri + '" style="height:50px;width:auto;max-width:250px;object-fit:contain;display:block;" alt="Logo">' +
    '</div>';
  }
  kopHtml += '<div style="text-align:center;font-size:12.5pt;font-weight:bold;margin:2px 0 8px 0;line-height:1.2;">' + titleHtml + '</div>';

  var wmHtml = '';
  if (set.tampilkanWatermark && wmUri) {
    wmHtml = '<div style="position:absolute;top:76mm;left:50%;width:140mm;margin-left:-62mm;z-index:0;text-align:center;pointer-events:none;">' +
      '<img src="' + wmUri + '" style="width:100%;height:auto;opacity:0.11;display:block;" alt="Watermark">' +
    '</div>';
  }

  var footerHtml = '';
  if (set.tampilkanLogoKopBawah && kopBawahUri) {
    footerHtml = '<div style="position:absolute;bottom:0;left:0;right:0;width:100%;z-index:2;margin:0;padding:0;">' +
      '<img src="' + kopBawahUri + '" style="width:100%;height:auto;display:block;" alt="Kop Bawah">' +
    '</div>';
  }

  var brkStyle = hasPageBreak ? 'page-break-after:always;break-after:page;' : '';
  return '<div class="ak-pdf-sheet" style="' + brkStyle + '">' +
    wmHtml +
    '<div style="position:relative;z-index:2;padding:7.5mm 12mm 23mm 12mm;box-sizing:border-box;">' +
      kopHtml +
      innerHtml +
    '</div>' +
    footerHtml +
  '</div>';
}

function buildHasilBelajarPageHtmlServer(student, mapelList, nilaiMap, set, tahunAjaran, semester, logoUri, wmUri, kopBawahUri, hasPageBreak) {
  var nasList = [];
  var lokList = [];
  for (var i = 0; i < mapelList.length; i++) {
    if (String(mapelList[i].kelompok || '').toLowerCase().indexOf('lokal') !== -1) lokList.push(mapelList[i]);
    else nasList.push(mapelList[i]);
  }
  var totalMapel = nasList.length + lokList.length;
  var isA4 = String((set && set.ukuranKertas) || '').toUpperCase() === 'A4';
  var tblFs = isA4 ? '9pt' : '9.8pt';
  var descFs = isA4 ? '8.4pt' : '9pt';
  var rowPad = isA4 ? '3.2px 5px' : (totalMapel <= 10 ? '5.5px 6px' : '4.5px 6px');
  var grpPad = isA4 ? '3px 6px' : '4px 6px';
  var thPad = isA4 ? '4.5px 4px' : '6px 4px';

  function renderGroupRows(groupCode, groupTitle, list) {
    var html = '<tr>' +
      '<td style="border:1pt solid #000;padding:' + grpPad + ';text-align:center;font-weight:bold;">' + groupCode + '</td>' +
      '<td colspan="3" style="border:1pt solid #000;padding:' + grpPad + ';font-weight:bold;">' + groupTitle + '</td>' +
    '</tr>';
    for (var k = 0; k < list.length; k++) {
      var m = list[k];
      var nv = nilaiMap[m.idMapel] || {};
      var skorStr = (nv.nilaiRaporBulat !== '' && nv.nilaiRaporBulat !== undefined && nv.nilaiRaporBulat !== null)
        ? String(nv.nilaiRaporBulat) : '-';
      var d1 = escapeHtmlServer(nv.deskripsi1 || '');
      var d2 = escapeHtmlServer(nv.deskripsi2 || '');

      html += '<tr>' +
        '<td rowspan="2" style="border:1pt solid #000;padding:' + rowPad + ';text-align:center;vertical-align:middle;">' + (k + 1) + '</td>' +
        '<td rowspan="2" style="border:1pt solid #000;padding:' + rowPad + ';vertical-align:middle;">' + escapeHtmlServer(m.namaMapel) + '</td>' +
        '<td rowspan="2" style="border:1pt solid #000;padding:' + rowPad + ';text-align:center;vertical-align:middle;font-weight:bold;">' + escapeHtmlServer(skorStr) + '</td>' +
        '<td style="border:1pt solid #000;border-bottom:0.75pt solid #000;padding:' + rowPad + ';vertical-align:middle;line-height:1.25;font-size:' + descFs + ';">' + (d1 || '&nbsp;') + '</td>' +
      '</tr>' +
      '<tr>' +
        '<td style="border:1pt solid #000;border-top:0.75pt solid #000;padding:' + rowPad + ';vertical-align:middle;line-height:1.25;font-size:' + descFs + ';">' + (d2 || '&nbsp;') + '</td>' +
      '</tr>';
    }
    return html;
  }

  var bodyTable = buildIdentityHeaderBlockServer(student, set, tahunAjaran, semester) +
    '<table style="width:100%;border-collapse:collapse;font-size:' + tblFs + ';line-height:1.26;font-family:\'Arial Narrow\',\'Archivo Narrow\',Arial,sans-serif;">' +
      '<thead>' +
        '<tr style="background-color:#f8fafc;">' +
          '<th style="width:6%;border:1pt solid #000;padding:' + thPad + ';text-align:center;">No.</th>' +
          '<th style="width:24%;border:1pt solid #000;padding:' + thPad + ';text-align:center;">Mata Pelajaran</th>' +
          '<th style="width:10%;border:1pt solid #000;padding:' + thPad + ';text-align:center;">Nilai Akhir</th>' +
          '<th style="width:60%;border:1pt solid #000;padding:' + thPad + ';text-align:center;">Capaian Kompetensi</th>' +
        '</tr>' +
      '</thead>' +
      '<tbody>' +
        renderGroupRows('A.', 'Muatan Nasional', nasList) +
        renderGroupRows('B.', 'Muatan Lokal', lokList) +
      '</tbody>' +
    '</table>';

  return wrapUniformSheetHtmlServer(bodyTable, ((set.judulDokumen && set.judulDokumen.hasilBelajar) || 'LAPORAN HASIL BELAJAR'), set, logoUri, wmUri, kopBawahUri, hasPageBreak);
}

function buildPengembanganDiriPageHtmlServer(student, pdConfig, pdData, set, tahunAjaran, semester, logoUri, wmUri, kopBawahUri, hasPageBreak) {
  var pd = pdData || {};
  var icbList = (pdConfig && Array.isArray(pdConfig.materiIcb)) ? pdConfig.materiIcb : buildDefaultIcbMateri();
  var icbHtml = '';
  for (var i = 0; i < icbList.length; i++) {
    icbHtml += '<div>' + (i + 1) + '. ' + escapeHtmlServer(icbList[i]) + '</div>';
  }

  var books = Array.isArray(pd.literasiBuku) ? pd.literasiBuku : [];
  var nonEmptyBooks = [];
  for (var b = 0; b < books.length; b++) {
    var bt = String(books[b] || '').trim();
    if (bt) nonEmptyBooks.push(bt);
  }
  var litHtml = '<div style="font-weight:bold;">Judul buku yang telah dibaca:</div>';
  if (nonEmptyBooks.length === 0) {
    litHtml += '<div>-</div>';
  } else {
    for (var nb = 0; nb < nonEmptyBooks.length; nb++) {
      litHtml += '<div>' + (nb + 1) + '. ' + escapeHtmlServer(nonEmptyBooks[nb]) + '</div>';
    }
  }

  var eksNama = String(pd.ekskulNama || '').trim() || '-';
  var eksKet = String(pd.ekskulKeterampilan || '').trim() || '-';
  var eksHtml = '<div style="font-weight:bold;">Ekstrakurikuler yang diikuti:</div>' +
    '<div style="margin-bottom:2px;">' + escapeHtmlServer(eksNama) + '</div>' +
    '<div style="font-weight:bold;">Keterampilan yang dicapai:</div>' +
    '<div>' + escapeHtmlServer(eksKet) + '</div>';

  var pramJab = String(pd.pramukaJabatan || '').trim() || 'Anggota';
  var pramKet = String(pd.pramukaKeterampilan || '').trim() || (pdConfig && pdConfig.keterampilanPramukaDefault) || DEFAULT_PRAMUKA_KETERAMPILAN;
  var pramHtml = '<div style="font-weight:bold;">Jabatan di Pramuka sebagai:</div>' +
    '<div style="margin-bottom:2px;">' + escapeHtmlServer(pramJab) + '</div>' +
    '<div style="font-weight:bold;">Keterampilan yang dicapai:</div>' +
    '<div>' + escapeHtmlServer(pramKet) + '</div>';

  var titimangsa = escapeHtmlServer(set.tempatTitimangsa || 'Banjarbaru');
  var tglRapor = escapeHtmlServer(set.tanggalRapor || '');
  var rawWali = String(student.namaWaliKelas || '-').trim();
  var rawKepsek = String(set.namaKepalaSekolah || '-').trim();
  var maxLen = Math.max(rawWali.length, rawKepsek.length);
  var waliHtml = formatSigneeNameHtml(rawWali, maxLen);
  var kepsekHtml = formatSigneeNameHtml(rawKepsek, maxLen);

  var nipKepsek = String(set.nipKepalaSekolah || '').trim();
  var nipKepsekLine = nipKepsek ? '<div style="font-size:8.5pt;margin-top:2px;">NIP. ' + escapeHtmlServer(nipKepsek) + '</div>' : '';

  var bodyHtml = buildIdentityHeaderBlockServer(student, set, tahunAjaran, semester) +
    '<div style="font-weight:bold;font-size:9.5pt;margin-bottom:2px;">PENGEMBANGAN DIRI</div>' +
    '<table style="width:100%;border-collapse:collapse;font-size:8.5pt;line-height:1.18;margin-bottom:6px;">' +
      '<thead><tr>' +
        '<th style="width:5%;border:1pt solid #000;padding:2.5px;text-align:center;">No.</th>' +
        '<th style="width:27%;border:1pt solid #000;padding:2.5px 5px;text-align:center;">Keterangan<br>Pengembangan Diri</th>' +
        '<th style="width:8%;border:1pt solid #000;padding:2.5px;text-align:center;">Nilai</th>' +
        '<th style="width:60%;border:1pt solid #000;padding:2.5px 5px;text-align:center;">Materi yang Dipelajari</th>' +
      '</tr></thead>' +
      '<tbody>' +
        '<tr>' +
          '<td style="border:1pt solid #000;padding:2.5px;text-align:center;vertical-align:middle;">1</td>' +
          '<td style="border:1pt solid #000;padding:2.5px 5px;vertical-align:middle;">Islamic Character Building (ICB)</td>' +
          '<td style="border:1pt solid #000;padding:2.5px;text-align:center;vertical-align:middle;font-weight:bold;">' + escapeHtmlServer(pd.icbNilai || '-') + '</td>' +
          '<td style="border:1pt solid #000;padding:2.5px 5px;vertical-align:top;">' + icbHtml + '</td>' +
        '</tr>' +
        '<tr>' +
          '<td style="border:1pt solid #000;padding:2.5px;text-align:center;vertical-align:middle;">2</td>' +
          '<td style="border:1pt solid #000;padding:2.5px 5px;vertical-align:middle;">Literasi</td>' +
          '<td style="border:1pt solid #000;padding:2.5px;text-align:center;vertical-align:middle;font-weight:bold;">' + escapeHtmlServer(pd.literasiNilai || '-') + '</td>' +
          '<td style="border:1pt solid #000;padding:2.5px 5px;vertical-align:top;">' + litHtml + '</td>' +
        '</tr>' +
        '<tr>' +
          '<td style="border:1pt solid #000;padding:2.5px;text-align:center;vertical-align:middle;">3</td>' +
          '<td style="border:1pt solid #000;padding:2.5px 5px;vertical-align:middle;">Ekstrakurikuler</td>' +
          '<td style="border:1pt solid #000;padding:2.5px;text-align:center;vertical-align:middle;font-weight:bold;">' + escapeHtmlServer(pd.ekskulNilai || '-') + '</td>' +
          '<td style="border:1pt solid #000;padding:2.5px 5px;vertical-align:top;">' + eksHtml + '</td>' +
        '</tr>' +
        '<tr>' +
          '<td style="border:1pt solid #000;padding:2.5px;text-align:center;vertical-align:middle;">4</td>' +
          '<td style="border:1pt solid #000;padding:2.5px 5px;vertical-align:middle;">Pramuka SIT Robbani</td>' +
          '<td style="border:1pt solid #000;padding:2.5px;text-align:center;vertical-align:middle;font-weight:bold;">' + escapeHtmlServer(pd.pramukaNilai || '-') + '</td>' +
          '<td style="border:1pt solid #000;padding:2.5px 5px;vertical-align:top;">' + pramHtml + '</td>' +
        '</tr>' +
      '</tbody>' +
    '</table>' +

    '<div style="font-weight:bold;font-size:9.5pt;margin-bottom:2px;">KEPRIBADIAN DAN KETIDAKHADIRAN</div>' +
    '<table style="width:100%;border-collapse:collapse;margin-bottom:6px;"><tr>' +
      '<td style="width:48%;vertical-align:top;padding-right:10px;">' +
        '<div style="text-align:center;font-weight:bold;font-size:8.5pt;margin-bottom:1px;">Kepribadian</div>' +
        '<table style="width:100%;border-collapse:collapse;font-size:8.5pt;">' +
          '<tr><th style="width:12%;border:1pt solid #000;padding:2px;text-align:center;">No.</th><th style="width:68%;border:1pt solid #000;padding:2px 5px;text-align:center;">Keterangan</th><th style="width:20%;border:1pt solid #000;padding:2px;text-align:center;">Nilai</th></tr>' +
          '<tr><td style="border:1pt solid #000;padding:2px;text-align:center;">1</td><td style="border:1pt solid #000;padding:2px 5px;">Sikap</td><td style="border:1pt solid #000;padding:2px;text-align:center;font-weight:bold;">' + escapeHtmlServer(pd.sikap || '-') + '</td></tr>' +
          '<tr><td style="border:1pt solid #000;padding:2px;text-align:center;">2</td><td style="border:1pt solid #000;padding:2px 5px;">Kedisiplinan</td><td style="border:1pt solid #000;padding:2px;text-align:center;font-weight:bold;">' + escapeHtmlServer(pd.kedisiplinan || '-') + '</td></tr>' +
          '<tr><td style="border:1pt solid #000;padding:2px;text-align:center;">3</td><td style="border:1pt solid #000;padding:2px 5px;">Kebersihan dan Kerapian</td><td style="border:1pt solid #000;padding:2px;text-align:center;font-weight:bold;">' + escapeHtmlServer(pd.kebersihan || '-') + '</td></tr>' +
        '</table>' +
      '</td>' +
      '<td style="width:52%;vertical-align:top;padding-left:10px;">' +
        '<div style="text-align:center;font-weight:bold;font-size:8.5pt;margin-bottom:1px;">Ketidakhadiran</div>' +
        '<table style="width:100%;border-collapse:collapse;font-size:8.5pt;">' +
          '<tr><th style="width:12%;border:1pt solid #000;padding:2px;text-align:center;">No.</th><th style="width:58%;border:1pt solid #000;padding:2px 5px;text-align:center;">Keterangan</th><th style="width:30%;border:1pt solid #000;padding:2px;text-align:center;">Jumlah Hari</th></tr>' +
          '<tr><td style="border:1pt solid #000;padding:2px;text-align:center;">1</td><td style="border:1pt solid #000;padding:2px 5px;">Sakit</td><td style="border:1pt solid #000;padding:2px;text-align:center;">' + formatAbsenValServer(pd.sakit) + '</td></tr>' +
          '<tr><td style="border:1pt solid #000;padding:2px;text-align:center;">2</td><td style="border:1pt solid #000;padding:2px 5px;">Izin</td><td style="border:1pt solid #000;padding:2px;text-align:center;">' + formatAbsenValServer(pd.izin) + '</td></tr>' +
          '<tr><td style="border:1pt solid #000;padding:2px;text-align:center;">3</td><td style="border:1pt solid #000;padding:2px 5px;">Tanpa Keterangan</td><td style="border:1pt solid #000;padding:2px;text-align:center;">' + formatAbsenValServer(pd.alpha) + '</td></tr>' +
        '</table>' +
      '</td>' +
    '</tr></table>' +

    '<div style="font-weight:bold;font-size:9.5pt;margin-bottom:2px;">PERKEMBANGAN FISIK DAN KESEHATAN</div>' +
    '<table style="width:100%;border-collapse:collapse;font-size:8.5pt;margin-bottom:6px;">' +
      '<tr><td style="width:5%;border:1pt solid #000;padding:2px;text-align:center;font-weight:bold;">A</td><td colspan="2" style="border:1pt solid #000;padding:2px 5px;font-weight:bold;">Perkembangan Fisik :</td></tr>' +
      '<tr><td style="border:1pt solid #000;padding:2px;text-align:center;">1</td><td style="width:32%;border:1pt solid #000;padding:2px 5px;">Tinggi Badan</td><td style="border:1pt solid #000;padding:2px 6px;">' + formatIndoDecimalServer(pd.tinggiBadan, 'cm') + '</td></tr>' +
      '<tr><td style="border:1pt solid #000;padding:2px;text-align:center;">2</td><td style="border:1pt solid #000;padding:2px 5px;">Berat Badan</td><td style="border:1pt solid #000;padding:2px 6px;">' + formatIndoDecimalServer(pd.beratBadan, 'kg') + '</td></tr>' +
      '<tr><td style="border:1pt solid #000;padding:2px;text-align:center;font-weight:bold;">B</td><td colspan="2" style="border:1pt solid #000;padding:2px 5px;font-weight:bold;">Perkembangan Kesehatan :</td></tr>' +
      '<tr><td style="border:1pt solid #000;padding:2px;text-align:center;">1</td><td style="border:1pt solid #000;padding:2px 5px;">Pendengaran</td><td style="border:1pt solid #000;padding:2px 6px;">' + escapeHtmlServer(pd.pendengaran || 'Normal') + '</td></tr>' +
      '<tr><td style="border:1pt solid #000;padding:2px;text-align:center;">2</td><td style="border:1pt solid #000;padding:2px 5px;">Penglihatan</td><td style="border:1pt solid #000;padding:2px 6px;">' + escapeHtmlServer(pd.penglihatan || 'Normal') + '</td></tr>' +
      '<tr><td style="border:1pt solid #000;padding:2px;text-align:center;">3</td><td style="border:1pt solid #000;padding:2px 5px;">Gigi</td><td style="border:1pt solid #000;padding:2px 6px;">' + escapeHtmlServer(pd.gigi || 'Bersih') + '</td></tr>' +
      '<tr><td style="border:1pt solid #000;padding:2px;text-align:center;">4</td><td style="border:1pt solid #000;padding:2px 5px;">Lainnya &#8230;.</td><td style="border:1pt solid #000;padding:2px 6px;">' + escapeHtmlServer(pd.kesehatanLainnya || '-') + '</td></tr>' +
    '</table>' +

    '<div style="font-weight:bold;font-size:9pt;margin-bottom:2px;">CATATAN GURU DAN ORANG TUA / WALI MURID</div>' +
    '<table style="width:100%;border-collapse:collapse;font-size:8.5pt;margin-bottom:8px;">' +
      '<tr><td style="width:5%;border:1pt solid #000;padding:2.5px;text-align:center;vertical-align:top;">1</td><td style="border:1pt solid #000;padding:2.5px 6px;"><div style="font-weight:bold;">Catatan Guru :</div><div style="margin-top:2px;line-height:1.25;">' + (escapeHtmlServer(pd.catatanGuru || '').replace(/\n/g, '<br>') || '&nbsp;') + '</div></td></tr>' +
      '<tr><td style="border:1pt solid #000;padding:2.5px;text-align:center;vertical-align:top;">2</td><td style="border:1pt solid #000;padding:2.5px 6px;"><div style="font-weight:bold;">Catatan Orang Tua / Wali Murid :</div><div style="margin-top:4px;font-style:italic;font-size:8pt;">*Harap mengisi setelah menerima rapor</div></td></tr>' +
    '</table>' +

    '<div style="font-size:9.5pt;line-height:1.25;page-break-inside:avoid;">' +
      '<table style="width:100%;border-collapse:collapse;"><tr><td style="width:54%;"></td><td style="width:46%;padding-left:20px;">' +
        '<table style="border-collapse:collapse;font-size:9.5pt;">' +
          '<tr><td style="width:80px;padding:1px 4px 1px 0;">Diberikan di</td><td style="width:8px;">:</td><td>' + titimangsa + '</td></tr>' +
          '<tr><td style="padding:1px 4px 1px 0;">Tanggal</td><td>:</td><td>' + tglRapor + '</td></tr>' +
        '</table>' +
      '</td></tr></table>' +
      '<table style="width:100%;border-collapse:collapse;margin-top:5px;text-align:center;font-size:9.5pt;">' +
        '<tr>' +
          '<td style="width:40%;vertical-align:top;">Orang Tua / Wali Murid<div style="height:32px;"></div>(..........................................)</td>' +
          '<td style="width:12%;"></td>' +
          '<td style="width:48%;vertical-align:top;">Wali Kelas<div style="height:32px;"></div>' + waliHtml + '</td>' +
        '</tr>' +
      '</table>' +
      '<div style="text-align:center;margin-top:4px;font-size:9.5pt;">Mengetahui,<br>Kepala ' + escapeHtmlServer((typeof getNamaSekolahRaporServer === 'function') ? getNamaSekolahRaporServer(set) : (set.namaSekolah || 'SDIT Robbani')) + '<div style="height:32px;"></div>' + kepsekHtml + nipKepsekLine + '</div>' +
    '</div>';

  return wrapUniformSheetHtmlServer(bodyHtml, ((set.judulDokumen && set.judulDokumen.pd) || 'LAPORAN PENGEMBANGAN DIRI, KEPRIBADIAN, KETIDAKHADIRAN, DAN KESEHATAN'), set, logoUri, wmUri, kopBawahUri, hasPageBreak);
}

function buildAkademikPdfDocumentServer(pagesHtml, ukuranKertas) {
  var isA4 = String(ukuranKertas || '').toUpperCase() === 'A4';
  var pageSize = isA4 ? '210mm 297mm portrait' : '215mm 330mm portrait';
  var sheetH = isA4 ? '296mm' : '329mm';
  return '<!DOCTYPE html><html><head><meta charset="utf-8">' +
    '<link href="https://fonts.googleapis.com/css2?family=Archivo+Narrow:ital,wght@0,400;0,700;1,400;1,700&display=swap" rel="stylesheet">' +
    '<style>' +
      '@page { size: ' + pageSize + '; margin: 0; }' +
      'html, body { font-family: "Arial Narrow", "Archivo Narrow", Arial, sans-serif; color: #000; margin: 0; padding: 0; -webkit-print-color-adjust: exact; print-color-adjust: exact; }' +
      '.ak-pdf-sheet { position: relative; width: 100%; height: ' + sheetH + '; max-height: ' + sheetH + '; overflow: hidden; box-sizing: border-box; }' +
    '</style></head><body>' + pagesHtml + '</body></html>';
}

function generateRaporAkademikPdfInternal(payload, isBulk) {
  ensureDatabaseReady();
  if (!payload) return { status: 'error', message: 'Payload kosong.' };
  var authAk = requireAuthSession(payload.sessionToken);
  if (!authAk.ok) return { status: 'error', message: authAk.message };
  if (!isDownloadActionAllowedServer(authAk.user, 'pdf')) {
    return { status: 'error', message: 'Akses unduh PDF untuk guru sedang dinonaktifkan oleh Admin pada Kontrol Unduhan.' };
  }
  var ws = getRaporAkademikWorkspace({
    sessionToken: payload.sessionToken,
    tahunAjaran: payload.tahunAjaran,
    semester: payload.semester,
    idKelas: payload.idKelas
  });
  if (!ws || ws.status !== 'success') {
    return { status: 'error', message: (ws && ws.message) ? ws.message : 'Gagal memuat data rapor.' };
  }

  var docType = sanitizeInputText(payload.docType, 30) || 'both';
  var targetStudents = [];
  if (isBulk) {
    targetStudents = ws.students || [];
  } else {
    for (var i = 0; i < ws.students.length; i++) {
      if (ws.students[i].idSiswa === payload.idSiswa) {
        targetStudents.push(ws.students[i]);
        break;
      }
    }
  }
  if (targetStudents.length === 0) {
    return { status: 'error', message: 'Siswa tidak ditemukan pada kelas ini.' };
  }

  var set = ws.settings || {};
  var logoUri = (set.tampilkanLogoKop && set.logoSekolahUrl)
    ? fetchImageDataUriCached(set.logoSekolahUrl, 'ROS_KOP_ATAS_' + String(set.logoSekolahUrl).replace(/[^a-zA-Z0-9]/g, '').slice(-16))
    : '';
  var wmUri = (set.tampilkanWatermark && set.watermarkRaporUrl)
    ? fetchImageDataUriCached(set.watermarkRaporUrl, 'ROS_WM_' + String(set.watermarkRaporUrl).replace(/[^a-zA-Z0-9]/g, '').slice(-16))
    : '';
  var kopBawahUri = (set.tampilkanLogoKopBawah && set.logoKopBawahUrl)
    ? fetchImageDataUriCached(set.logoKopBawahUrl, 'ROS_KOP_BAWAH_' + String(set.logoKopBawahUrl).replace(/[^a-zA-Z0-9]/g, '').slice(-16))
    : '';

  var pagesHtml = '';
  for (var s = 0; s < targetStudents.length; s++) {
    var st = targetStudents[s];
    var isLastStu = (s === targetStudents.length - 1);
    var nMap = (ws.nilaiAkademikBySiswa && ws.nilaiAkademikBySiswa[st.idSiswa]) ? ws.nilaiAkademikBySiswa[st.idSiswa] : {};
    var pdData = (ws.pdBySiswa && ws.pdBySiswa[st.idSiswa]) ? ws.pdBySiswa[st.idSiswa] : {};

    if (docType === 'hasil_belajar') {
      pagesHtml += buildHasilBelajarPageHtmlServer(st, ws.mapelList, nMap, set, ws.tahunAjaran, ws.semester, logoUri, wmUri, kopBawahUri, !isLastStu);
    } else if (docType === 'pengembangan_diri') {
      pagesHtml += buildPengembanganDiriPageHtmlServer(st, ws.pdConfig, pdData, set, ws.tahunAjaran, ws.semester, logoUri, wmUri, kopBawahUri, !isLastStu);
    } else {
      pagesHtml += buildHasilBelajarPageHtmlServer(st, ws.mapelList, nMap, set, ws.tahunAjaran, ws.semester, logoUri, wmUri, kopBawahUri, true);
      pagesHtml += buildPengembanganDiriPageHtmlServer(st, ws.pdConfig, pdData, set, ws.tahunAjaran, ws.semester, logoUri, wmUri, kopBawahUri, !isLastStu);
    }
  }

  var docHtml = buildAkademikPdfDocumentServer(pagesHtml, set.ukuranKertas);
  var blob = Utilities.newBlob(docHtml, 'text/html', 'rapor_akademik.html').getAs('application/pdf');
  var base64 = Utilities.base64Encode(blob.getBytes());

  var safeLabel = isBulk
    ? ('Kelas_' + String(ws.kelasInfo.namaKelas || '').replace(/[^a-zA-Z0-9]/g, '_'))
    : String(targetStudents[0].namaSiswa || 'Siswa').replace(/[^a-zA-Z0-9]/g, '_');

  return {
    status: 'success',
    base64: base64,
    filename: 'Rapor_' + docType + '_' + safeLabel + '.pdf'
  };
}

function generateRaporAkademikSinglePDFServer(payload) {
  try {
    return generateRaporAkademikPdfInternal(payload, false);
  } catch (err) {
    Logger.log('Error generateRaporAkademikSinglePDFServer: ' + err.toString());
    return { status: 'error', message: err.toString() };
  }
}

function generateRaporAkademikBulkPDFServer(payload) {
  try {
    return generateRaporAkademikPdfInternal(payload, true);
  } catch (err) {
    Logger.log('Error generateRaporAkademikBulkPDFServer: ' + err.toString());
    return { status: 'error', message: err.toString() };
  }
}
