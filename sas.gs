/**
 * ============================================================================
 * E-RAPOR TERPADU SDIT ROBBANI
 * File: sas.gs (Analisis Butir Soal SAS Custom, Daftar Nilai Rapor & PDF)
 * ============================================================================
 */

function buildDefaultSasStructure(settings) {
  var defSoal = (settings && settings.aturanNilai && Number(settings.aturanNilai.defaultJumlahSoalSas) > 0)
    ? Math.max(1, Math.min(120, Number(settings.aturanNilai.defaultJumlahSoalSas)))
    : 20;
  return {
    sections: [
      { kode: 'SOAL', nama: 'Nomor Soal', jumlah: defSoal, bobot: 1 }
    ],
    itemWeights: []
  };
}

function buildDefaultLmConfig(settings) {
  var an = (settings && settings.aturanNilai) ? settings.aturanNilai : {};
  var defLmCount = Number(an.defaultJumlahLm) > 0 ? Math.max(1, Math.min(10, Number(an.defaultJumlahLm))) : 2;
  var defBobotLm = (an.defaultBobotLm !== undefined && !isNaN(Number(an.defaultBobotLm)))
    ? Math.max(0, Math.min(100, Number(an.defaultBobotLm)))
    : 50;
  var items = [];
  for (var i = 1; i <= defLmCount; i++) {
    items.push({ kode: 'LM ' + i, materi: 'memahami materi lingkup ' + i });
  }
  return {
    bobotLm: defBobotLm,
    bobotSas: 100 - defBobotLm,
    items: items
  };
}

function roundTwoDecimals(num) {
  var n = Number(num);
  if (isNaN(n)) return 0;
  return Math.round(n * 100) / 100;
}

function parseNumberOrBlank(val) {
  if (val === null || val === undefined || val === '') return '';
  var s = String(val).trim().replace(',', '.');
  if (!s) return '';
  var n = Number(s);
  return isNaN(n) ? '' : n;
}

function normalizeSasStructureServer(raw) {
  var def = buildDefaultSasStructure();
  var obj = raw;
  if (typeof raw === 'string') {
    try { obj = JSON.parse(raw); } catch (e) { obj = null; }
  }
  if (!obj || typeof obj !== 'object' || !Array.isArray(obj.sections) || obj.sections.length === 0) {
    obj = def;
  }

  var sections = [];
  for (var i = 0; i < obj.sections.length; i++) {
    var sec = obj.sections[i] || {};
    var jml = parseInt(sec.jumlah, 10);
    var bbt = parseNumberOrBlank(sec.bobot);
    if (isNaN(jml) || jml < 1) continue;
    if (jml > 120) jml = 120;
    if (bbt === '' || bbt <= 0) bbt = 1;
    sections.push({
      kode: sanitizeInputText(sec.kode || ('BAG' + (i + 1)), 12) || ('BAG' + (i + 1)),
      nama: sanitizeInputText(sec.nama || sec.kode || ('Bagian ' + (i + 1)), 40),
      jumlah: jml,
      bobot: roundTwoDecimals(bbt)
    });
  }
  if (sections.length === 0) sections = def.sections;

  var rawWeights = Array.isArray(obj.itemWeights) ? obj.itemWeights : [];
  var totalQ = 0;
  for (var s = 0; s < sections.length; s++) totalQ += sections[s].jumlah;

  var itemWeights = [];
  if (rawWeights.length === totalQ) {
    var hasCustom = false;
    for (var w = 0; w < rawWeights.length; w++) {
      var wn = parseNumberOrBlank(rawWeights[w]);
      itemWeights.push((wn !== '' && wn > 0) ? roundTwoDecimals(wn) : '');
      if (wn !== '' && wn > 0) hasCustom = true;
    }
    if (!hasCustom) itemWeights = [];
  }

  return { sections: sections, itemWeights: itemWeights };
}

function normalizeLmConfigServer(raw) {
  var def = buildDefaultLmConfig();
  var obj = raw;
  if (typeof raw === 'string') {
    try { obj = JSON.parse(raw); } catch (e) { obj = null; }
  }
  if (!obj || typeof obj !== 'object') obj = def;

  var bobotLm = parseInt(obj.bobotLm, 10);
  if (isNaN(bobotLm) || bobotLm < 0 || bobotLm > 100) {
    var defAt = (typeof getRaporSettings === 'function') ? (getRaporSettings().aturanNilai || {}) : {};
    bobotLm = (!isNaN(parseInt(defAt.defaultBobotLm, 10))) ? Math.max(0, Math.min(100, parseInt(defAt.defaultBobotLm, 10))) : 50;
  }
  var bobotSas = 100 - bobotLm;

  var items = [];
  var srcItems = Array.isArray(obj.items) ? obj.items : def.items;
  for (var i = 0; i < srcItems.length && items.length < 8; i++) {
    var it = srcItems[i] || {};
    items.push({
      kode: 'LM ' + (items.length + 1),
      materi: sanitizeInputText(it.materi || ('memahami materi lingkup ' + (items.length + 1)), 180) || ('memahami materi lingkup ' + (items.length + 1))
    });
  }
  if (items.length === 0) items = def.items;

  return { bobotLm: bobotLm, bobotSas: bobotSas, items: items };
}

function expandSasQuestionList(struktur) {
  var norm = normalizeSasStructureServer(struktur);
  var qList = [];
  var idx = 0;
  var skorMaks = 0;
  for (var s = 0; s < norm.sections.length; s++) {
    var sec = norm.sections[s];
    for (var j = 0; j < sec.jumlah; j++) {
      var customW = (norm.itemWeights && norm.itemWeights.length > idx) ? norm.itemWeights[idx] : '';
      var w = (customW !== '' && Number(customW) > 0) ? Number(customW) : Number(sec.bobot);
      qList.push({
        no: idx + 1,
        sectionIdx: s,
        kode: sec.kode,
        namaJenis: sec.nama,
        bobot: roundTwoDecimals(w)
      });
      skorMaks += w;
      idx += 1;
    }
  }
  return {
    questions: qList,
    totalSoal: qList.length,
    skorMaks: roundTwoDecimals(skorMaks),
    struktur: norm
  };
}

function resolveMapelObjInternal(idOrNamaMapel) {
  var snap = getCachedDatabaseSnapshot(false);
  var rows = snap.mapel || [];
  var key = String(idOrNamaMapel || '').trim().toLowerCase();
  for (var i = 0; i < rows.length; i++) {
    var r = rows[i];
    var idM = String(r[COL_MAPEL.ID] || '').trim();
    var namaM = String(r[COL_MAPEL.NAMA] || '').trim();
    if (!idM) continue;
    if (idM.toLowerCase() === key || namaM.toLowerCase() === key) {
      return {
        idMapel: idM,
        urutan: parseInt(r[COL_MAPEL.URUTAN], 10) || (i + 1),
        kelompok: String(r[COL_MAPEL.KELOMPOK] || 'Muatan Nasional').trim(),
        namaMapel: namaM,
        jenjangBerlaku: String(r[COL_MAPEL.JENJANG] || '1,2,3,4,5,6').trim(),
        kkmDefault: parseInt(r[COL_MAPEL.KKM], 10) || 80,
        status: String(r[COL_MAPEL.STATUS] || 'Aktif').trim()
      };
    }
  }
  return null;
}

function doesPenugasanMatchInternal(user, idKelas, mapelObj) {
  if (!user || !mapelObj) return false;
  var mLow = mapelObj.namaMapel.toLowerCase();
  var idLow = mapelObj.idMapel.toLowerCase();
  var penList = Array.isArray(user.penugasanMapel) ? user.penugasanMapel : [];

  if (penList.length > 0) {
    for (var i = 0; i < penList.length; i++) {
      var p = penList[i] || {};
      var pNm = String(p.namaMapel || '').trim().toLowerCase();
      var pId = String(p.idMapel || '').trim().toLowerCase();
      if (pNm === mLow || (pId && pId === idLow)) {
        var kArr = Array.isArray(p.kelasIds) ? p.kelasIds : [];
        if (kArr.length === 0 || kArr.indexOf(idKelas) !== -1) return true;
      }
    }
    return false;
  }

  // Fallback legacy bila hanya memakai mapelAmpu + kelasAmpu
  if (Array.isArray(user.kelasAmpu) && user.kelasAmpu.length > 0 && user.kelasAmpu.indexOf(idKelas) === -1) {
    return false;
  }
  if (Array.isArray(user.mapelAmpu) && user.mapelAmpu.length > 0) {
    for (var j = 0; j < user.mapelAmpu.length; j++) {
      var am = String(user.mapelAmpu[j] || '').trim().toLowerCase();
      if (am === mLow || am === idLow) return true;
    }
    return false;
  }
  return user.isGuruMapel ? true : false;
}

function resolveSasAccess(user, idKelas, mapelObj) {
  if (!user) return { allowed: false, canEdit: false, canEditWeights: false, message: 'Sesi tidak valid.' };
  if (user.isAdmin) return { allowed: true, canEdit: true, canEditWeights: true };
  if (user.isWaliKelas) {
    var hasCustomAsg = (Array.isArray(user.penugasanMapel) && user.penugasanMapel.length > 0) ||
      (Array.isArray(user.mapelAmpu) && user.mapelAmpu.length > 0);
    var matched = doesPenugasanMatchInternal(user, idKelas, mapelObj);
    if (user.idKelas && user.idKelas === idKelas) {
      if (!hasCustomAsg || matched) return { allowed: true, canEdit: true, canEditWeights: true };
      return { allowed: true, canEdit: false, canEditWeights: true, message: 'Mode Pantau Nilai Wali Kelas (dapat mengatur bobot soal).' };
    }
    if (matched) return { allowed: true, canEdit: true, canEditWeights: true };
    return { allowed: false, canEdit: false, canEditWeights: false, message: 'Akses ditolak: kelas & mata pelajaran ini tidak termasuk penugasan Anda.' };
  }
  if (user.isGuruMapel) {
    if (!doesPenugasanMatchInternal(user, idKelas, mapelObj)) {
      return { allowed: false, canEdit: false, canEditWeights: false, message: 'Akses ditolak: kelas & mata pelajaran ini tidak termasuk penugasan mengajar Anda.' };
    }
    return { allowed: true, canEdit: true, canEditWeights: true };
  }
  return { allowed: false, canEdit: false, canEditWeights: false, message: 'Peran tidak dikenali.' };
}

function computeSasRowMetrics(scoresArr, qList, skorMaks, kkm) {
  var total = 0;
  var hasAny = false;
  var cleanScores = [];
  for (var i = 0; i < qList.length; i++) {
    var raw = (Array.isArray(scoresArr) && i < scoresArr.length) ? parseNumberOrBlank(scoresArr[i]) : '';
    if (raw === '') {
      cleanScores.push('');
    } else {
      hasAny = true;
      var clamped = Math.max(0, Math.min(Number(qList[i].bobot), Number(raw)));
      clamped = roundTwoDecimals(clamped);
      cleanScores.push(clamped);
      total += clamped;
    }
  }
  total = roundTwoDecimals(total);
  var na = (hasAny && skorMaks > 0) ? roundTwoDecimals((total / skorMaks) * 100) : '';
  var tuntas = (na !== '') ? (na >= Number(kkm) ? 'Tuntas' : 'Belum Tuntas') : '';
  var remedial = (na !== '') ? (na >= Number(kkm) ? 'Tidak Remedial' : 'Remedial') : '';
  return {
    scores: cleanScores,
    hasAny: hasAny,
    jumlah: hasAny ? total : '',
    na: na,
    statusTuntas: tuntas,
    remedial: remedial
  };
}

function computeAkademikRowMetrics(lmArr, lmCount, sasFinalVal, bobotLm, bobotSas) {
  var sumLm = 0;
  var cntLm = 0;
  var cleanLm = [];
  for (var i = 0; i < lmCount; i++) {
    var v = (Array.isArray(lmArr) && i < lmArr.length) ? parseNumberOrBlank(lmArr[i]) : '';
    if (v === '') {
      cleanLm.push('');
    } else {
      var c = Math.max(0, Math.min(100, roundTwoDecimals(v)));
      cleanLm.push(c);
      sumLm += c;
      cntLm += 1;
    }
  }
  var rataLm = cntLm > 0 ? roundTwoDecimals(sumLm / cntLm) : '';
  var sasNum = parseNumberOrBlank(sasFinalVal);
  if (sasNum !== '') sasNum = Math.max(0, Math.min(100, roundTwoDecimals(sasNum)));

  var raporAsli = '';
  if (rataLm !== '' && sasNum !== '') {
    raporAsli = roundTwoDecimals(((rataLm * bobotLm) + (sasNum * bobotSas)) / 100);
  } else if (rataLm !== '') {
    raporAsli = rataLm;
  } else if (sasNum !== '') {
    raporAsli = sasNum;
  }
  var raporBulat = (raporAsli !== '') ? Math.round(raporAsli) : '';

  return {
    lmArr: cleanLm,
    rataLm: rataLm,
    sasFinal: sasNum,
    raporAsli: raporAsli,
    raporBulat: raporBulat
  };
}

function findSasConfigRowInternal(ss, tahun, sem, idKelas, idMapel) {
  var sheet = ss.getSheetByName(SHEET_NAMES.KONFIG_SAS);
  if (!sheet || sheet.getLastRow() <= 1) return null;
  var rows = sheet.getRange(2, 1, sheet.getLastRow() - 1, DB_SCHEMA.KonfigurasiSas.length).getDisplayValues();
  var semLow = String(sem || '').trim().toLowerCase();
  for (var i = 0; i < rows.length; i++) {
    var r = rows[i];
    if (String(r[COL_KONFIG_SAS.TAHUN] || '').trim() === tahun &&
        String(r[COL_KONFIG_SAS.SEMESTER] || '').trim().toLowerCase() === semLow &&
        String(r[COL_KONFIG_SAS.ID_KELAS] || '').trim() === idKelas &&
        String(r[COL_KONFIG_SAS.ID_MAPEL] || '').trim() === idMapel) {
      return { rowNum: i + 2, row: r };
    }
  }
  return null;
}

function buildConfigObjectFromRow(row, mapelObj, fallbackGuruName) {
  var settings = (typeof getRaporSettings === 'function') ? getRaporSettings() : {};
  var defAt = settings.aturanNilai || {};
  var fallbackKkm = (mapelObj && mapelObj.kkmDefault) ? mapelObj.kkmDefault : (Number(defAt.defaultKkm) || 80);
  if (!row) {
    return {
      idConfig: '',
      tanggalUjian: '',
      kkm: fallbackKkm,
      namaGuru: fallbackGuruName || '',
      strukturSoal: buildDefaultSasStructure(settings),
      lingkupMateri: buildDefaultLmConfig(settings),
      isCustomSaved: false
    };
  }
  var kkmVal = parseInt(row[COL_KONFIG_SAS.KKM], 10);
  if (isNaN(kkmVal) || kkmVal < 1 || kkmVal > 100) kkmVal = fallbackKkm;
  return {
    idConfig: String(row[COL_KONFIG_SAS.ID] || '').trim(),
    tanggalUjian: String(row[COL_KONFIG_SAS.TANGGAL] || '').trim(),
    kkm: kkmVal,
    namaGuru: String(row[COL_KONFIG_SAS.NAMA_GURU] || '').trim() || fallbackGuruName || '',
    strukturSoal: normalizeSasStructureServer(row[COL_KONFIG_SAS.STRUKTUR_JSON]),
    lingkupMateri: normalizeLmConfigServer(row[COL_KONFIG_SAS.LM_JSON]),
    isCustomSaved: true
  };
}

/**
 * Mengambil Workspace Lengkap Analisis Butir Soal SAS & Daftar Nilai Rapor (On-Demand)
 */
function getSasWorkspace(payload) {
  try {
    payload = payload || {};
    var auth = requireAuthSession(payload.sessionToken);
    if (!auth.ok) return { status: 'error', message: auth.message };

    ensureDatabaseReady();
    var settings = getRaporSettings();
    var tahun = sanitizeInputText(payload.tahunAjaran, 20) || settings.tahunAjaran;
    var semester = sanitizeInputText(payload.semester, 20) || settings.semester;
    var idKelas = sanitizeInputText(payload.idKelas, 40) || (auth.user.isWaliKelas ? auth.user.idKelas : '');
    var idMapel = sanitizeInputText(payload.idMapel, 60);

    var kelasMap = buildKelasMapInternal();
    var kInfo = idKelas ? kelasMap[idKelas] : null;
    var mapelObj = resolveMapelObjInternal(idMapel);

    if (!kInfo || !mapelObj) {
      return { status: 'error', message: 'Pilih kelas dan mata pelajaran yang valid terlebih dahulu.' };
    }

    var access = resolveSasAccess(auth.user, idKelas, mapelObj);
    if (!access.allowed) return { status: 'error', message: access.message };

    var snap = getCachedDatabaseSnapshot(false);
    var ss = SpreadsheetApp.getActiveSpreadsheet();

    // 1. Konfigurasi SAS & sumber salin kelas lain
    var cfgRowObj = null;
    var availableCopySources = [];
    var semLow = semester.toLowerCase();
    var cfgRows = readSheetCachedFast(ss, SHEET_NAMES.KONFIG_SAS, DB_SCHEMA.KonfigurasiSas.length);
    if (cfgRows.length > 0) {
      for (var c = 0; c < cfgRows.length; c++) {
        var cr = cfgRows[c];
        if (String(cr[COL_KONFIG_SAS.TAHUN] || '').trim() !== tahun ||
            String(cr[COL_KONFIG_SAS.SEMESTER] || '').trim().toLowerCase() !== semLow ||
            String(cr[COL_KONFIG_SAS.ID_MAPEL] || '').trim() !== mapelObj.idMapel) {
          continue;
        }
        var cKelas = String(cr[COL_KONFIG_SAS.ID_KELAS] || '').trim();
        if (cKelas === idKelas) {
          cfgRowObj = cr;
        } else if (kelasMap[cKelas]) {
          var srcAccess = resolveSasAccess(auth.user, cKelas, mapelObj);
          if (srcAccess.allowed || auth.user.isAdmin || auth.user.isGuruMapel) {
            availableCopySources.push({
              idKelas: cKelas,
              namaKelas: kelasMap[cKelas].namaKelas
            });
          }
        }
      }
    }

    var fallbackGuru = auth.user.isGuruMapel ? auth.user.nama : (kInfo.namaWaliKelas || auth.user.nama || '');
    var config = buildConfigObjectFromRow(cfgRowObj, mapelObj, fallbackGuru);

    // 2. Siswa aktif di kelas terpilih
    var sRows = snap.siswa || [];
    var students = [];
    var studentIdSet = {};
    for (var s = 0; s < sRows.length; s++) {
      var sr = sRows[s];
      var st = String(sr[COL_SISWA.STATUS] || 'Aktif').trim().toLowerCase();
      var sk = String(sr[COL_SISWA.ID_KELAS] || '').trim();
      var sId = String(sr[COL_SISWA.ID] || '').trim();
      var sNama = formatNamaTitleCase(String(sr[COL_SISWA.NAMA] || '').trim());
      if (st === 'aktif' && sk === idKelas && sId && sNama) {
        students.push({
          idSiswa: sId,
          namaSiswa: sNama,
          nis: String(sr[COL_SISWA.NIS] || '').trim(),
          nisn: String(sr[COL_SISWA.NISN] || '').trim()
        });
        studentIdSet[sId] = true;
      }
    }
    students.sort(function (a, b) {
      return a.namaSiswa.localeCompare(b.namaSiswa, 'id', { sensitivity: 'base' });
    });

    // 3. SkorSas untuk scope ini
    var scoresBySiswa = {};
    var skRows = readSheetCachedFast(ss, SHEET_NAMES.SKOR_SAS, DB_SCHEMA.SkorSas.length);
    if (skRows.length > 0) {
      for (var k = 0; k < skRows.length; k++) {
        var skr = skRows[k];
        if (String(skr[COL_SKOR_SAS.TAHUN] || '').trim() !== tahun ||
            String(skr[COL_SKOR_SAS.SEMESTER] || '').trim().toLowerCase() !== semLow ||
            String(skr[COL_SKOR_SAS.ID_KELAS] || '').trim() !== idKelas ||
            String(skr[COL_SKOR_SAS.ID_MAPEL] || '').trim() !== mapelObj.idMapel) {
          continue;
        }
        var sid = String(skr[COL_SKOR_SAS.ID_SISWA] || '').trim();
        if (!studentIdSet[sid]) continue;
        var arr = [];
        try {
          var parsedArr = JSON.parse(String(skr[COL_SKOR_SAS.SKOR_JSON] || '[]'));
          if (Array.isArray(parsedArr)) arr = parsedArr;
        } catch (e) {}
        scoresBySiswa[sid] = {
          scores: arr,
          jumlah: parseNumberOrBlank(skr[COL_SKOR_SAS.JUMLAH]),
          na: parseNumberOrBlank(skr[COL_SKOR_SAS.NA_SAS]),
          statusTuntas: String(skr[COL_SKOR_SAS.STATUS_TUNTAS] || '').trim()
        };
      }
    }

    // 4. NilaiAkademik untuk scope ini
    var akademikBySiswa = {};
    var akRows = readSheetCachedFast(ss, SHEET_NAMES.NILAI_AKAD, DB_SCHEMA.NilaiAkademik.length);
    if (akRows.length > 0) {
      for (var a = 0; a < akRows.length; a++) {
        var ar = akRows[a];
        if (String(ar[COL_NILAI_AKAD.TAHUN] || '').trim() !== tahun ||
            String(ar[COL_NILAI_AKAD.SEMESTER] || '').trim().toLowerCase() !== semLow ||
            String(ar[COL_NILAI_AKAD.ID_KELAS] || '').trim() !== idKelas ||
            String(ar[COL_NILAI_AKAD.ID_MAPEL] || '').trim() !== mapelObj.idMapel) {
          continue;
        }
        var aSid = String(ar[COL_NILAI_AKAD.ID_SISWA] || '').trim();
        if (!studentIdSet[aSid]) continue;
        var lmArr = [];
        try {
          var parsedLm = JSON.parse(String(ar[COL_NILAI_AKAD.LM_JSON] || '[]'));
          if (Array.isArray(parsedLm)) lmArr = parsedLm;
        } catch (e2) {}
        akademikBySiswa[aSid] = {
          lm: lmArr,
          rataLm: parseNumberOrBlank(ar[COL_NILAI_AKAD.RATA_LM]),
          sasAsli: parseNumberOrBlank(ar[COL_NILAI_AKAD.SAS_ASLI]),
          sasFinal: parseNumberOrBlank(ar[COL_NILAI_AKAD.SAS_FINAL]),
          raporAsli: parseNumberOrBlank(ar[COL_NILAI_AKAD.RAPOR_ASLI]),
          raporBulat: parseNumberOrBlank(ar[COL_NILAI_AKAD.RAPOR_BULAT]),
          deskripsi1: String(ar[COL_NILAI_AKAD.DESK1] || '').trim(),
          deskripsi2: String(ar[COL_NILAI_AKAD.DESK2] || '').trim()
        };
      }
    }

    return {
      status: 'success',
      cacheVersion: snap.ver,
      canEdit: access.canEdit,
      canEditWeights: Boolean(access.canEditWeights),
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
      mapelInfo: mapelObj,
      settings: settings,
      config: config,
      students: students,
      scoresBySiswa: scoresBySiswa,
      akademikBySiswa: akademikBySiswa,
      availableCopySources: availableCopySources
    };
  } catch (err) {
    Logger.log('Error getSasWorkspace: ' + err.toString());
    return { status: 'error', message: err.toString() };
  }
}

/**
 * Helper internal menghitung ulang SkorSas & NilaiAkademik setelah struktur/bobot/KKM berubah
 */
function recalculateSasAndAkademikAfterConfigInternal(ss, tahun, semester, idKelas, idMapel, strukturSoal, lingkupMateri, kkm) {
  var expanded = expandSasQuestionList(strukturSoal);
  var semLow = String(semester || '').trim().toLowerCase();
  var sheetSkor = ss.getSheetByName(SHEET_NAMES.SKOR_SAS);
  var updatedNaBySiswa = {};
  var skorUpdates = {};
  if (sheetSkor && sheetSkor.getLastRow() > 1) {
    var skRows = sheetSkor.getRange(2, 1, sheetSkor.getLastRow() - 1, DB_SCHEMA.SkorSas.length).getDisplayValues();
    for (var i = 0; i < skRows.length; i++) {
      var r = skRows[i];
      if (String(r[COL_SKOR_SAS.TAHUN] || '').trim() === tahun &&
          String(r[COL_SKOR_SAS.SEMESTER] || '').trim().toLowerCase() === semLow &&
          String(r[COL_SKOR_SAS.ID_KELAS] || '').trim() === idKelas &&
          String(r[COL_SKOR_SAS.ID_MAPEL] || '').trim() === idMapel) {
        var arr = [];
        try { arr = JSON.parse(String(r[COL_SKOR_SAS.SKOR_JSON] || '[]')); } catch (e) {}
        var m = computeSasRowMetrics(arr, expanded.questions, expanded.skorMaks, kkm);
        skorUpdates[String(i + 2)] = [
          JSON.stringify(m.scores),
          m.jumlah === '' ? '' : m.jumlah,
          m.na === '' ? '' : m.na,
          m.statusTuntas
        ];
        if (m.na !== '') {
          updatedNaBySiswa[String(r[COL_SKOR_SAS.ID_SISWA] || '').trim()] = m;
        }
      }
    }
    batchUpdateSheetRowsFast(sheetSkor, skorUpdates, 4, COL_SKOR_SAS.SKOR_JSON + 1);
  }

  var sheetAkad = ss.getSheetByName(SHEET_NAMES.NILAI_AKAD);
  var akadUpdates = {};
  if (sheetAkad && sheetAkad.getLastRow() > 1) {
    var akRows = sheetAkad.getRange(2, 1, sheetAkad.getLastRow() - 1, DB_SCHEMA.NilaiAkademik.length).getDisplayValues();
    for (var a = 0; a < akRows.length; a++) {
      var ar = akRows[a];
      if (String(ar[COL_NILAI_AKAD.TAHUN] || '').trim() === tahun &&
          String(ar[COL_NILAI_AKAD.SEMESTER] || '').trim().toLowerCase() === semLow &&
          String(ar[COL_NILAI_AKAD.ID_KELAS] || '').trim() === idKelas &&
          String(ar[COL_NILAI_AKAD.ID_MAPEL] || '').trim() === idMapel) {
        var aSid = String(ar[COL_NILAI_AKAD.ID_SISWA] || '').trim();
        var lmArr = [];
        try { lmArr = JSON.parse(String(ar[COL_NILAI_AKAD.LM_JSON] || '[]')); } catch (e2) {}
        var sasAsli = updatedNaBySiswa[aSid] ? updatedNaBySiswa[aSid].na : parseNumberOrBlank(ar[COL_NILAI_AKAD.SAS_ASLI]);
        var sasFinal = parseNumberOrBlank(ar[COL_NILAI_AKAD.SAS_FINAL]);
        if (updatedNaBySiswa[aSid] && (updatedNaBySiswa[aSid].statusTuntas === 'Tuntas' || sasFinal === '')) {
          sasFinal = updatedNaBySiswa[aSid].na;
        }
        var akM = computeAkademikRowMetrics(lmArr, lingkupMateri.items.length, sasFinal, lingkupMateri.bobotLm, lingkupMateri.bobotSas);
        akadUpdates[String(a + 2)] = [
          akM.rataLm === '' ? '' : akM.rataLm,
          sasAsli === '' ? '' : sasAsli,
          akM.sasFinal === '' ? '' : akM.sasFinal,
          akM.raporAsli === '' ? '' : akM.raporAsli,
          akM.raporBulat === '' ? '' : akM.raporBulat
        ];
      }
    }
    batchUpdateSheetRowsFast(sheetAkad, akadUpdates, 5, COL_NILAI_AKAD.RATA_LM + 1);
  }
}

/**
 * Menyimpan Struktur Soal SAS, KKM, Tanggal Ujian, Nama Guru, & Konfigurasi Lingkup Materi
 * Sekaligus menghitung ulang NA/Tuntas pada SkorSas dan Nilai Rapor pada NilaiAkademik
 */
function saveSasConfig(payload) {
  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    ensureDatabaseReady();
    if (!payload) return { status: 'error', message: 'Data konfigurasi kosong.' };
    var auth = requireAuthSession(payload.sessionToken);
    if (!auth.ok) return { status: 'error', message: auth.message };

    var tahun = sanitizeInputText(payload.tahunAjaran, 20);
    var semester = sanitizeInputText(payload.semester, 20) === 'Genap' ? 'Genap' : 'Ganjil';
    var idKelas = sanitizeInputText(payload.idKelas, 40) || (auth.user.isWaliKelas ? auth.user.idKelas : '');
    var mapelObj = resolveMapelObjInternal(payload.idMapel);
    if (!tahun || !idKelas || !mapelObj) {
      return { status: 'error', message: 'Periode, kelas, dan mata pelajaran wajib valid.' };
    }

    var access = resolveSasAccess(auth.user, idKelas, mapelObj);
    if (!access.allowed || (!access.canEdit && !access.canEditWeights)) {
      return { status: 'error', message: access.message || 'Akses ubah konfigurasi ditolak.' };
    }
    if (isPeriodLockedForUser(auth.user, tahun, semester, 'sas')) {
      return { status: 'error', message: 'Input SAS/Nilai atau periode ' + tahun + ' Semester ' + semester + ' sedang dikunci oleh Admin.' };
    }

    var tanggalUjian = sanitizeInputText(payload.tanggalUjian, 60);
    var kkm = parseInt(payload.kkm, 10);
    if (isNaN(kkm) || kkm < 1 || kkm > 100) kkm = mapelObj.kkmDefault || 80;
    var namaGuru = sanitizeInputText(payload.namaGuru, 120) || auth.user.nama;

    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var existing = findSasConfigRowInternal(ss, tahun, semester, idKelas, mapelObj.idMapel);
    var oldConfig = buildConfigObjectFromRow(existing ? existing.row : null, mapelObj, namaGuru);

    var strukturSoal = (payload.strukturSoal !== undefined)
      ? normalizeSasStructureServer(payload.strukturSoal)
      : oldConfig.strukturSoal;
    var lingkupMateri = (access.canEdit && payload.lingkupMateri !== undefined)
      ? normalizeLmConfigServer(payload.lingkupMateri)
      : oldConfig.lingkupMateri;

    var sheetCfg = ss.getSheetByName(SHEET_NAMES.KONFIG_SAS);
    var ts = nowJakartaStr();
    var cfgId = existing ? String(existing.row[COL_KONFIG_SAS.ID] || '').trim() : generateNextSeqId(sheetCfg, COL_KONFIG_SAS.ID, 'CFG');
    var rowValues = [
      cfgId,
      tahun,
      semester,
      idKelas,
      mapelObj.idMapel,
      tanggalUjian,
      kkm,
      namaGuru,
      JSON.stringify(strukturSoal),
      JSON.stringify(lingkupMateri),
      ts,
      auth.user.idPengguna
    ];

    if (existing) {
      sheetCfg.getRange(existing.rowNum, 1, 1, DB_SCHEMA.KonfigurasiSas.length).setValues([rowValues]);
    } else {
      sheetCfg.appendRow(rowValues);
    }

    recalculateSasAndAkademikAfterConfigInternal(ss, tahun, semester, idKelas, mapelObj.idMapel, strukturSoal, lingkupMateri, kkm);

    SpreadsheetApp.flush();
    invalidateAppCaches();

    return {
      status: 'success',
      message: 'Konfigurasi SAS & Lingkup Materi berhasil disimpan.',
      config: {
        idConfig: cfgId,
        tanggalUjian: tanggalUjian,
        kkm: kkm,
        namaGuru: namaGuru,
        strukturSoal: strukturSoal,
        lingkupMateri: lingkupMateri,
        isCustomSaved: true
      }
    };
  } catch (err) {
    Logger.log('Error saveSasConfig: ' + err.toString());
    return { status: 'error', message: err.toString() };
  } finally {
    lock.releaseLock();
  }
}

/**
 * Menyimpan perubahan bobot nilai per soal langsung dari Lembar Analisis (tersedia untuk semua role yang memiliki akses)
 */
function saveSasItemWeights(payload) {
  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    ensureDatabaseReady();
    if (!payload) return { status: 'error', message: 'Data bobot kosong.' };
    var auth = requireAuthSession(payload.sessionToken);
    if (!auth.ok) return { status: 'error', message: auth.message };

    var tahun = sanitizeInputText(payload.tahunAjaran, 20);
    var semester = sanitizeInputText(payload.semester, 20) === 'Genap' ? 'Genap' : 'Ganjil';
    var idKelas = sanitizeInputText(payload.idKelas, 40) || (auth.user.isWaliKelas ? auth.user.idKelas : '');
    var mapelObj = resolveMapelObjInternal(payload.idMapel);
    if (!tahun || !idKelas || !mapelObj) {
      return { status: 'error', message: 'Periode, kelas, dan mata pelajaran wajib valid.' };
    }

    var access = resolveSasAccess(auth.user, idKelas, mapelObj);
    if (!access.allowed || !access.canEditWeights) {
      return { status: 'error', message: access.message || 'Akses atur bobot soal ditolak.' };
    }
    if (isPeriodLockedForUser(auth.user, tahun, semester, 'sas')) {
      return { status: 'error', message: 'Input SAS/Nilai atau periode ' + tahun + ' Semester ' + semester + ' sedang dikunci oleh Admin.' };
    }

    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var kInfo = buildKelasMapInternal()[idKelas];
    var existing = findSasConfigRowInternal(ss, tahun, semester, idKelas, mapelObj.idMapel);
    var fallbackGuru = (kInfo && kInfo.namaWaliKelas) ? kInfo.namaWaliKelas : auth.user.nama;
    var baseConfig = buildConfigObjectFromRow(existing ? existing.row : null, mapelObj, fallbackGuru);

    var reqTotal = parseInt(payload.totalSoal, 10);
    var nextSections;
    if (!isNaN(reqTotal) && reqTotal >= 1 && reqTotal <= 120) {
      nextSections = [{ kode: 'SOAL', nama: 'Nomor Soal', jumlah: reqTotal, bobot: 1 }];
    } else if (Array.isArray(payload.sections) && payload.sections.length > 0) {
      nextSections = payload.sections;
    } else {
      nextSections = baseConfig.strukturSoal.sections;
    }
    var nextStruktur = normalizeSasStructureServer({
      sections: nextSections,
      itemWeights: Array.isArray(payload.itemWeights) ? payload.itemWeights : []
    });

    var sheetCfg = ss.getSheetByName(SHEET_NAMES.KONFIG_SAS);
    var ts = nowJakartaStr();
    var cfgId = existing ? String(existing.row[COL_KONFIG_SAS.ID] || '').trim() : generateNextSeqId(sheetCfg, COL_KONFIG_SAS.ID, 'CFG');
    var rowValues = [
      cfgId,
      tahun,
      semester,
      idKelas,
      mapelObj.idMapel,
      baseConfig.tanggalUjian,
      baseConfig.kkm,
      baseConfig.namaGuru,
      JSON.stringify(nextStruktur),
      JSON.stringify(baseConfig.lingkupMateri),
      ts,
      auth.user.idPengguna
    ];

    if (existing) {
      sheetCfg.getRange(existing.rowNum, 1, 1, DB_SCHEMA.KonfigurasiSas.length).setValues([rowValues]);
    } else {
      sheetCfg.appendRow(rowValues);
    }

    recalculateSasAndAkademikAfterConfigInternal(
      ss,
      tahun,
      semester,
      idKelas,
      mapelObj.idMapel,
      nextStruktur,
      baseConfig.lingkupMateri,
      baseConfig.kkm
    );

    SpreadsheetApp.flush();
    invalidateAppCaches();

    return {
      status: 'success',
      message: 'Bobot nilai per soal berhasil disimpan dan nilai siswa dihitung ulang.',
      strukturSoal: nextStruktur
    };
  } catch (err) {
    Logger.log('Error saveSasItemWeights: ' + err.toString());
    return { status: 'error', message: err.toString() };
  } finally {
    lock.releaseLock();
  }
}

/**
 * Menyalin struktur soal & Lingkup Materi dari kelas lain pada periode & mapel sama
 */
function copySasConfigFromClass(payload) {
  var lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    ensureDatabaseReady();
    if (!payload) return { status: 'error', message: 'Data salin kosong.' };
    var auth = requireAuthSession(payload.sessionToken);
    if (!auth.ok) return { status: 'error', message: auth.message };

    var tahun = sanitizeInputText(payload.tahunAjaran, 20);
    var semester = sanitizeInputText(payload.semester, 20) === 'Genap' ? 'Genap' : 'Ganjil';
    var srcKelas = sanitizeInputText(payload.srcIdKelas, 40);
    var dstKelas = sanitizeInputText(payload.dstIdKelas, 40) || (auth.user.isWaliKelas ? auth.user.idKelas : '');
    var mapelObj = resolveMapelObjInternal(payload.idMapel);

    if (!tahun || !srcKelas || !dstKelas || !mapelObj) {
      return { status: 'error', message: 'Parameter salin struktur tidak lengkap.' };
    }
    var access = resolveSasAccess(auth.user, dstKelas, mapelObj);
    if (!access.allowed || (!access.canEdit && !access.canEditWeights)) {
      return { status: 'error', message: access.message || 'Akses ditolak.' };
    }

    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var srcRow = findSasConfigRowInternal(ss, tahun, semester, srcKelas, mapelObj.idMapel);
    if (!srcRow) {
      return { status: 'error', message: 'Kelas sumber belum memiliki konfigurasi SAS yang tersimpan.' };
    }
    var srcCfg = buildConfigObjectFromRow(srcRow.row, mapelObj, auth.user.nama);
    var copyRes = saveSasConfig({
      sessionToken: payload.sessionToken,
      tahunAjaran: tahun,
      semester: semester,
      idKelas: dstKelas,
      idMapel: mapelObj.idMapel,
      tanggalUjian: srcCfg.tanggalUjian,
      kkm: srcCfg.kkm,
      namaGuru: auth.user.nama || srcCfg.namaGuru,
      strukturSoal: srcCfg.strukturSoal,
      lingkupMateri: srcCfg.lingkupMateri
    });
    if (copyRes && copyRes.status === 'success') invalidateAppCaches();
    return copyRes;
  } catch (err) {
    return { status: 'error', message: err.toString() };
  } finally {
    lock.releaseLock();
  }
}

/**
 * Simpan batch skor butir soal SAS & sinkron otomatis ke NilaiAkademik
 */
function saveSasScoresBatch(payload) {
  var lock = LockService.getScriptLock();
  lock.waitLock(25000);
  try {
    ensureDatabaseReady();
    if (!payload) return { status: 'error', message: 'Data skor kosong.' };
    var auth = requireAuthSession(payload.sessionToken);
    if (!auth.ok) return { status: 'error', message: auth.message };

    var tahun = sanitizeInputText(payload.tahunAjaran, 20);
    var semester = sanitizeInputText(payload.semester, 20) === 'Genap' ? 'Genap' : 'Ganjil';
    var idKelas = sanitizeInputText(payload.idKelas, 40) || (auth.user.isWaliKelas ? auth.user.idKelas : '');
    var mapelObj = resolveMapelObjInternal(payload.idMapel);
    var entries = Array.isArray(payload.entries) ? payload.entries : [];

    if (!tahun || !idKelas || !mapelObj) {
      return { status: 'error', message: 'Periode, kelas, dan mata pelajaran wajib valid.' };
    }
    if (entries.length === 0) {
      return { status: 'error', message: 'Tidak ada data skor siswa untuk disimpan.' };
    }

    var access = resolveSasAccess(auth.user, idKelas, mapelObj);
    if (!access.allowed || !access.canEdit) {
      return { status: 'error', message: access.message || 'Hanya Guru Mapel atau Wali Kelas yang dapat menyimpan skor SAS.' };
    }
    if (isPeriodLockedForUser(auth.user, tahun, semester, 'sas')) {
      return { status: 'error', message: 'Input SAS/Nilai atau periode ' + tahun + ' Semester ' + semester + ' sedang dikunci oleh Admin.' };
    }

    // Validasi kelas siswa dari snapshot
    var snap = getCachedDatabaseSnapshot(false);
    var validSiswaSet = {};
    var sRows = snap.siswa || [];
    for (var s = 0; s < sRows.length; s++) {
      if (String(sRows[s][COL_SISWA.ID_KELAS] || '').trim() === idKelas) {
        validSiswaSet[String(sRows[s][COL_SISWA.ID] || '').trim()] = true;
      }
    }

    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var cfgFound = findSasConfigRowInternal(ss, tahun, semester, idKelas, mapelObj.idMapel);
    var config = buildConfigObjectFromRow(cfgFound ? cfgFound.row : null, mapelObj, auth.user.nama);
    var expanded = expandSasQuestionList(config.strukturSoal);
    var lmCfg = config.lingkupMateri;

    var sheetSkor = ss.getSheetByName(SHEET_NAMES.SKOR_SAS);
    var existingSkor = sheetSkor.getLastRow() > 1
      ? sheetSkor.getRange(2, 1, sheetSkor.getLastRow() - 1, DB_SCHEMA.SkorSas.length).getDisplayValues()
      : [];
    var semLow = semester.toLowerCase();
    var skorRowMap = {};
    for (var i = 0; i < existingSkor.length; i++) {
      var r = existingSkor[i];
      if (String(r[COL_SKOR_SAS.TAHUN] || '').trim() === tahun &&
          String(r[COL_SKOR_SAS.SEMESTER] || '').trim().toLowerCase() === semLow &&
          String(r[COL_SKOR_SAS.ID_KELAS] || '').trim() === idKelas &&
          String(r[COL_SKOR_SAS.ID_MAPEL] || '').trim() === mapelObj.idMapel) {
        skorRowMap[String(r[COL_SKOR_SAS.ID_SISWA] || '').trim()] = {
          rowNum: i + 2,
          idSkor: String(r[COL_SKOR_SAS.ID] || '').trim()
        };
      }
    }

    var sheetAkad = ss.getSheetByName(SHEET_NAMES.NILAI_AKAD);
    var existingAkad = sheetAkad.getLastRow() > 1
      ? sheetAkad.getRange(2, 1, sheetAkad.getLastRow() - 1, DB_SCHEMA.NilaiAkademik.length).getDisplayValues()
      : [];
    var akadRowMap = {};
    for (var a = 0; a < existingAkad.length; a++) {
      var ar = existingAkad[a];
      if (String(ar[COL_NILAI_AKAD.TAHUN] || '').trim() === tahun &&
          String(ar[COL_NILAI_AKAD.SEMESTER] || '').trim().toLowerCase() === semLow &&
          String(ar[COL_NILAI_AKAD.ID_KELAS] || '').trim() === idKelas &&
          String(ar[COL_NILAI_AKAD.ID_MAPEL] || '').trim() === mapelObj.idMapel) {
        akadRowMap[String(ar[COL_NILAI_AKAD.ID_SISWA] || '').trim()] = {
          rowNum: a + 2,
          row: ar
        };
      }
    }

    var allocSkorId = createBatchIdAllocator(sheetSkor, COL_SKOR_SAS.ID, 'SKR');
    var ts = nowJakartaStr();
    var skorRowUpdates = {};
    var akadRowUpdates = {};
    var toAppend = [];
    var savedCount = 0;

    for (var e = 0; e < entries.length; e++) {
      var ent = entries[e] || {};
      var idSiswa = sanitizeInputText(ent.idSiswa, 40);
      if (!idSiswa) continue;
      if (!validSiswaSet[idSiswa]) {
        return { status: 'error', message: 'Akses ditolak: ditemukan siswa yang bukan berasal dari kelas terpilih.' };
      }

      var metrics = computeSasRowMetrics(ent.scores, expanded.questions, expanded.skorMaks, config.kkm);
      var ex = skorRowMap[idSiswa];
      var rowPayload = [
        ex ? (ex.idSkor || allocSkorId()) : allocSkorId(),
        ts,
        tahun,
        semester,
        idKelas,
        mapelObj.idMapel,
        idSiswa,
        JSON.stringify(metrics.scores),
        metrics.jumlah === '' ? '' : metrics.jumlah,
        metrics.na === '' ? '' : metrics.na,
        metrics.statusTuntas,
        auth.user.idPengguna
      ];

      if (ex) {
        skorRowUpdates[String(ex.rowNum)] = rowPayload;
        savedCount += 1;
      } else if (metrics.hasAny) {
        toAppend.push(rowPayload);
        savedCount += 1;
      }

      // Sinkronkan NilaiSasAsli (dan NilaiSasFinal jika tuntas / belum ada override manual) ke NilaiAkademik
      if (metrics.na !== '' && akadRowMap[idSiswa]) {
        var akInfo = akadRowMap[idSiswa];
        var akRow = akInfo.row;
        var prevFinal = parseNumberOrBlank(akRow[COL_NILAI_AKAD.SAS_FINAL]);
        var nextFinal = (metrics.statusTuntas === 'Tuntas' || prevFinal === '') ? metrics.na : prevFinal;
        var lmArr = [];
        try { lmArr = JSON.parse(String(akRow[COL_NILAI_AKAD.LM_JSON] || '[]')); } catch (e3) {}
        var akM = computeAkademikRowMetrics(lmArr, lmCfg.items.length, nextFinal, lmCfg.bobotLm, lmCfg.bobotSas);
        akadRowUpdates[String(akInfo.rowNum)] = [
          akM.rataLm === '' ? '' : akM.rataLm,
          metrics.na,
          akM.sasFinal === '' ? '' : akM.sasFinal,
          akM.raporAsli === '' ? '' : akM.raporAsli,
          akM.raporBulat === '' ? '' : akM.raporBulat
        ];
      }
    }

    batchUpdateSheetRowsFast(sheetSkor, skorRowUpdates, DB_SCHEMA.SkorSas.length);
    batchUpdateSheetRowsFast(sheetAkad, akadRowUpdates, 5, COL_NILAI_AKAD.RATA_LM + 1);
    if (toAppend.length > 0) {
      sheetSkor.getRange(sheetSkor.getLastRow() + 1, 1, toAppend.length, DB_SCHEMA.SkorSas.length).setValues(toAppend);
    }

    SpreadsheetApp.flush();
    invalidateAppCaches();

    return {
      status: 'success',
      message: savedCount + ' data skor Analisis Butir Soal SAS berhasil disimpan.',
      savedCount: savedCount,
      timestamp: ts
    };
  } catch (err) {
    Logger.log('Error saveSasScoresBatch: ' + err.toString());
    return { status: 'error', message: err.toString() };
  } finally {
    lock.releaseLock();
  }
}

/**
 * Simpan batch Daftar Nilai Untuk Rapor & Deskripsi Capaian (Single Source of Truth ke Rapor Hasil Belajar)
 */
function saveNilaiAkademikBatch(payload) {
  var lock = LockService.getScriptLock();
  lock.waitLock(25000);
  try {
    ensureDatabaseReady();
    if (!payload) return { status: 'error', message: 'Data nilai akademik kosong.' };
    var auth = requireAuthSession(payload.sessionToken);
    if (!auth.ok) return { status: 'error', message: auth.message };

    var tahun = sanitizeInputText(payload.tahunAjaran, 20);
    var semester = sanitizeInputText(payload.semester, 20) === 'Genap' ? 'Genap' : 'Ganjil';
    var idKelas = sanitizeInputText(payload.idKelas, 40) || (auth.user.isWaliKelas ? auth.user.idKelas : '');
    var mapelObj = resolveMapelObjInternal(payload.idMapel);
    var entries = Array.isArray(payload.entries) ? payload.entries : [];

    if (!tahun || !idKelas || !mapelObj) {
      return { status: 'error', message: 'Periode, kelas, dan mata pelajaran wajib valid.' };
    }
    if (entries.length === 0) {
      return { status: 'error', message: 'Tidak ada data nilai rapor untuk disimpan.' };
    }

    var access = resolveSasAccess(auth.user, idKelas, mapelObj);
    if (!access.allowed || !access.canEdit) {
      return { status: 'error', message: access.message || 'Hanya Guru Mapel atau Wali Kelas yang dapat menyimpan daftar nilai.' };
    }
    if (isPeriodLockedForUser(auth.user, tahun, semester, 'sas')) {
      return { status: 'error', message: 'Input SAS/Nilai atau periode ' + tahun + ' Semester ' + semester + ' sedang dikunci oleh Admin.' };
    }

    var snap = getCachedDatabaseSnapshot(false);
    var validSiswaSet = {};
    var sRows = snap.siswa || [];
    for (var s = 0; s < sRows.length; s++) {
      if (String(sRows[s][COL_SISWA.ID_KELAS] || '').trim() === idKelas) {
        validSiswaSet[String(sRows[s][COL_SISWA.ID] || '').trim()] = true;
      }
    }

    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var cfgFound = findSasConfigRowInternal(ss, tahun, semester, idKelas, mapelObj.idMapel);
    var config = buildConfigObjectFromRow(cfgFound ? cfgFound.row : null, mapelObj, auth.user.nama);
    var lmCfg = config.lingkupMateri;

    var sheetAkad = ss.getSheetByName(SHEET_NAMES.NILAI_AKAD);
    var existingAkad = sheetAkad.getLastRow() > 1
      ? sheetAkad.getRange(2, 1, sheetAkad.getLastRow() - 1, DB_SCHEMA.NilaiAkademik.length).getDisplayValues()
      : [];
    var semLow = semester.toLowerCase();
    var akadRowMap = {};
    for (var i = 0; i < existingAkad.length; i++) {
      var r = existingAkad[i];
      if (String(r[COL_NILAI_AKAD.TAHUN] || '').trim() === tahun &&
          String(r[COL_NILAI_AKAD.SEMESTER] || '').trim().toLowerCase() === semLow &&
          String(r[COL_NILAI_AKAD.ID_KELAS] || '').trim() === idKelas &&
          String(r[COL_NILAI_AKAD.ID_MAPEL] || '').trim() === mapelObj.idMapel) {
        akadRowMap[String(r[COL_NILAI_AKAD.ID_SISWA] || '').trim()] = {
          rowNum: i + 2,
          idNilaiAkad: String(r[COL_NILAI_AKAD.ID] || '').trim()
        };
      }
    }

    var allocAkadId = createBatchIdAllocator(sheetAkad, COL_NILAI_AKAD.ID, 'NLA');
    var ts = nowJakartaStr();
    var akadUpdates = {};
    var toAppend = [];
    var savedCount = 0;

    for (var e = 0; e < entries.length; e++) {
      var ent = entries[e] || {};
      var idSiswa = sanitizeInputText(ent.idSiswa, 40);
      if (!idSiswa) continue;
      if (!validSiswaSet[idSiswa]) {
        return { status: 'error', message: 'Akses ditolak: ditemukan siswa di luar kelas yang dipilih.' };
      }

      var sasAsli = parseNumberOrBlank(ent.sasAsli);
      var akM = computeAkademikRowMetrics(ent.lm, lmCfg.items.length, ent.sasFinal, lmCfg.bobotLm, lmCfg.bobotSas);
      var desk1 = sanitizeInputText(ent.deskripsi1, 1000);
      var desk2 = sanitizeInputText(ent.deskripsi2, 1000);

      var hasContent = (akM.rataLm !== '' || akM.sasFinal !== '' || desk1 || desk2);
      var ex = akadRowMap[idSiswa];
      var rowPayload = [
        ex ? (ex.idNilaiAkad || allocAkadId()) : allocAkadId(),
        ts,
        tahun,
        semester,
        idKelas,
        mapelObj.idMapel,
        idSiswa,
        JSON.stringify(akM.lmArr),
        akM.rataLm === '' ? '' : akM.rataLm,
        sasAsli === '' ? '' : roundTwoDecimals(sasAsli),
        akM.sasFinal === '' ? '' : akM.sasFinal,
        akM.raporAsli === '' ? '' : akM.raporAsli,
        akM.raporBulat === '' ? '' : akM.raporBulat,
        desk1,
        desk2,
        auth.user.idPengguna
      ];

      if (ex) {
        akadUpdates[String(ex.rowNum)] = rowPayload;
        savedCount += 1;
      } else if (hasContent) {
        toAppend.push(rowPayload);
        savedCount += 1;
      }
    }

    batchUpdateSheetRowsFast(sheetAkad, akadUpdates, DB_SCHEMA.NilaiAkademik.length);
    if (toAppend.length > 0) {
      sheetAkad.getRange(sheetAkad.getLastRow() + 1, 1, toAppend.length, DB_SCHEMA.NilaiAkademik.length).setValues(toAppend);
    }

    SpreadsheetApp.flush();
    invalidateAppCaches();

    return {
      status: 'success',
      message: savedCount + ' nilai rapor mata pelajaran ' + mapelObj.namaMapel + ' berhasil disimpan.',
      savedCount: savedCount,
      timestamp: ts
    };
  } catch (err) {
    Logger.log('Error saveNilaiAkademikBatch: ' + err.toString());
    return { status: 'error', message: err.toString() };
  } finally {
    lock.releaseLock();
  }
}

function buildSasKopHeaderHtmlServer(set, logoUri, docTitle, docSub) {
  var schoolName = escapeHtmlServer(String((typeof getNamaSekolahRaporServer === 'function') ? getNamaSekolahRaporServer(set) : (set.namaSekolah || 'SDIT Robbani')).toUpperCase());
  var schoolAddr = escapeHtmlServer(set.alamatSekolah || '');
  var logoCell = logoUri
    ? '<td style="width:68px;vertical-align:middle;padding-right:10px;"><img src="' + logoUri + '" style="height:50px;width:auto;max-width:66px;object-fit:contain;display:block;" alt="Logo"></td>'
    : '';
  return '<table style="width:100%;border-collapse:collapse;border-bottom:2.5pt double #004578;padding-bottom:5px;margin-bottom:8px;">' +
    '<tr>' +
      logoCell +
      '<td style="text-align:center;vertical-align:middle;">' +
        '<div style="font-size:12pt;font-weight:bold;color:#004578;letter-spacing:0.3px;">' + schoolName + '</div>' +
        (schoolAddr ? ('<div style="font-size:8pt;color:#475569;margin-top:1px;">' + schoolAddr + '</div>') : '') +
        '<div style="font-size:10.5pt;font-weight:bold;color:#0f172a;margin-top:4px;">' + escapeHtmlServer(docTitle) + '</div>' +
        (docSub ? ('<div style="font-size:8.5pt;font-weight:bold;color:#334155;margin-top:1px;">' + escapeHtmlServer(docSub) + '</div>') : '') +
      '</td>' +
      (logoUri ? '<td style="width:68px;"></td>' : '') +
    '</tr>' +
  '</table>';
}

/**
 * Export PDF Analisis Butir Soal SAS (Landscape siap cetak + Kop, tanpa DriveApp)
 */
function generateSasAnalisisPDFServer(payload) {
  try {
    var authSas = requireAuthSession(payload && payload.sessionToken);
    if (!authSas.ok) return { status: 'error', message: authSas.message };
    if (!isDownloadActionAllowedServer(authSas.user, 'pdf')) {
      return { status: 'error', message: 'Akses unduh PDF untuk guru sedang dinonaktifkan oleh Admin pada Kontrol Unduhan.' };
    }
    var ws = getSasWorkspace(payload);
    if (!ws || ws.status !== 'success') {
      return { status: 'error', message: (ws && ws.message) ? ws.message : 'Gagal memuat data Analisis SAS.' };
    }

    var set = ws.settings || {};
    var cfg = ws.config;
    var exp = expandSasQuestionList(cfg.strukturSoal);
    var qList = exp.questions;
    var students = ws.students || [];
    var scoresBySiswa = ws.scoresBySiswa || {};
    var pageSize = (set.ukuranKertas === 'A4') ? '297mm 210mm' : '330mm 215mm';

    var showKop = (set.tampilkanKopAnalisis !== false);
    var rawLogo = set.logoSekolahUrl || set.logoHeaderUrl || '';
    var logoUri = (showKop && rawLogo)
      ? fetchImageDataUriCached(rawLogo, 'ROS_KOP_ATAS_' + String(rawLogo).replace(/[^a-zA-Z0-9]/g, '').slice(-16))
      : '';
    var wmUri = (showKop && set.tampilkanWatermark && set.watermarkRaporUrl)
      ? fetchImageDataUriCached(set.watermarkRaporUrl, 'ROS_WM_' + String(set.watermarkRaporUrl).replace(/[^a-zA-Z0-9]/g, '').slice(-16))
      : '';
    var kopBawahUri = ''; // Kop bawah hanya untuk file Rapor

    var noHeaderHtml = '';
    var bobotHeaderHtml = '';
    for (var q = 0; q < qList.length; q++) {
      noHeaderHtml += '<th>' + qList[q].no + '</th>';
      bobotHeaderHtml += '<th>' + qList[q].bobot + '</th>';
    }

    var colSums = [];
    for (var z = 0; z < qList.length; z++) colSums.push(0);
    var activeCount = 0;
    var naValues = [];
    var bodyRowsHtml = '';

    for (var i = 0; i < students.length; i++) {
      var st = students[i];
      var scObj = scoresBySiswa[st.idSiswa] || {};
      var m = computeSasRowMetrics(scObj.scores || [], qList, exp.skorMaks, cfg.kkm);
      if (m.hasAny) {
        activeCount += 1;
        if (m.na !== '') naValues.push(Number(m.na));
      }
      var tds = '';
      for (var j = 0; j < qList.length; j++) {
        var v = m.scores[j];
        if (v !== '' && m.hasAny) colSums[j] += Number(v);
        tds += '<td style="text-align:center;">' + (v === '' ? '' : escapeHtmlServer(String(v))) + '</td>';
      }
      bodyRowsHtml += '<tr>' +
        '<td style="text-align:center;">' + (i + 1) + '</td>' +
        '<td style="text-align:left;white-space:nowrap;">' + escapeHtmlServer(st.namaSiswa) + '</td>' +
        tds +
        '<td style="text-align:center;font-weight:bold;">' + (m.jumlah === '' ? '' : m.jumlah) + '</td>' +
        '<td style="text-align:center;font-weight:bold;">' + (m.na === '' ? '' : roundTwoDecimals(m.na)) + '</td>' +
        '<td style="text-align:center;">' + cfg.kkm + '</td>' +
        '<td style="text-align:center;">' + escapeHtmlServer(m.statusTuntas || '-') + '</td>' +
        '<td style="text-align:center;">' + escapeHtmlServer(m.remedial || '-') + '</td>' +
      '</tr>';
    }

    var atSet = (ws.settings && ws.settings.aturanNilai) ? ws.settings.aturanNilai : {};
    var tkSukar = Number(atSet.tkSukarMax) > 0 ? Number(atSet.tkSukarMax) : 0.30;
    var tkSedang = Number(atSet.tkSedangMax) > tkSukar ? Number(atSet.tkSedangMax) : 0.70;
    var sumRow = '';
    var maxRow = '';
    var tkRow = '';
    var critRow = '';
    for (var q2 = 0; q2 < qList.length; q2++) {
      var jmlSkor = roundTwoDecimals(colSums[q2]);
      var jmlMax = roundTwoDecimals(activeCount * Number(qList[q2].bobot));
      var tk = (jmlMax > 0) ? roundTwoDecimals(jmlSkor / jmlMax) : 0;
      var crit = '-';
      if (jmlMax > 0) {
        crit = tk <= tkSukar ? 'S' : (tk <= tkSedang ? 'SD' : 'M');
      }
      var critBg = '';
      if (crit === 'S') critBg = 'background:#ffe4e6;color:#9f1239;';
      else if (crit === 'SD') critBg = 'background:#fef3c7;color:#92400e;';
      else if (crit === 'M') critBg = 'background:#d1fae5;color:#065f46;';
      sumRow += '<td style="text-align:center;font-weight:bold;">' + (activeCount > 0 ? jmlSkor : '') + '</td>';
      maxRow += '<td style="text-align:center;">' + (activeCount > 0 ? jmlMax : '') + '</td>';
      tkRow += '<td style="text-align:center;">' + (activeCount > 0 ? tk.toFixed(2) : '') + '</td>';
      critRow += '<td style="text-align:center;font-weight:bold;' + critBg + '">' + crit + '</td>';
    }

    var avgNa = naValues.length ? roundTwoDecimals(naValues.reduce(function (a, b) { return a + b; }, 0) / naValues.length) : 0;
    var maxNa = naValues.length ? Math.max.apply(null, naValues) : 0;
    var minNa = naValues.length ? Math.min.apply(null, naValues) : 0;

    var kopHtml = showKop
      ? buildSasKopHeaderHtmlServer(set, logoUri, 'ANALISIS BUTIR SOAL ASESMEN SUMATIF AKHIR SEMESTER ' + String(ws.semester || '').toUpperCase(), 'TAHUN PELAJARAN ' + String(ws.tahunAjaran || ''))
      : ('<h2 style="margin:0;text-align:center;">ANALISIS BUTIR SOAL ASESMEN SUMATIF AKHIR SEMESTER ' + escapeHtmlServer(ws.semester.toUpperCase()) + '</h2>' +
         '<h3 style="margin:2px 0 6px 0;text-align:center;">' + escapeHtmlServer(String((typeof getNamaSekolahRaporServer === 'function') ? getNamaSekolahRaporServer(set) : (set.namaSekolah || 'SDIT ROBBANI')).toUpperCase()) + ' TAHUN PELAJARAN ' + escapeHtmlServer(ws.tahunAjaran) + '</h3>');

    var wmHtml = wmUri
      ? '<div style="position:fixed;top:35%;left:50%;width:120mm;margin-left:-60mm;z-index:0;opacity:0.08;pointer-events:none;text-align:center;"><img src="' + wmUri + '" style="width:100%;height:auto;" alt="Watermark"></div>'
      : '';
    var kopBawahHtml = ''; // Kop bawah hanya untuk file Rapor

    var html = '<!DOCTYPE html><html><head><meta charset="utf-8"><style>' +
      '@page { size: ' + pageSize + '; margin: 8mm 10mm; }' +
      'body { font-family: Arial, sans-serif; font-size: 8.5pt; color: #0f172a; margin: 0; -webkit-print-color-adjust: exact; print-color-adjust: exact; }' +
      'table.meta { width: 100%; border-collapse: collapse; margin-bottom: 6px; font-size: 8pt; background: #f8fafc; border: 1px solid #cbd5e1; }' +
      'table.meta td { padding: 3px 6px; }' +
      'table.grid { width: 100%; border-collapse: collapse; margin-top: 4px; font-size: 7.8pt; }' +
      'table.grid th, table.grid td { border: 1px solid #64748b; padding: 2.5px 3px; }' +
      'table.grid th { background: #004578; color: #ffffff; text-align: center; font-weight: bold; }' +
      'table.grid thead tr.subth th { background: #e0f2fe; color: #004578; }' +
      'table.grid tbody tr:nth-child(even) { background: #f8fafc; }' +
      '</style></head><body>' +
      wmHtml +
      '<div style="position:relative;z-index:2;">' +
      kopHtml +
      '<table class="meta">' +
        '<tr>' +
          '<td style="width:14%;">Mata Pelajaran</td><td style="width:36%;">: <b>' + escapeHtmlServer(ws.mapelInfo.namaMapel) + '</b></td>' +
          '<td style="width:14%;">Kelas / Fase</td><td style="width:36%;">: <b>' + escapeHtmlServer(ws.kelasInfo.namaKelas) + ' (Fase ' + escapeHtmlServer(ws.kelasInfo.fase || '-') + ')</b></td>' +
        '</tr>' +
        '<tr>' +
          '<td>Guru Pengajar</td><td>: <b>' + escapeHtmlServer(cfg.namaGuru || '-') + '</b></td>' +
          '<td>Tanggal Ujian / KKM</td><td>: ' + escapeHtmlServer(cfg.tanggalUjian || '-') + ' &nbsp;|&nbsp; KKM: <b>' + cfg.kkm + '</b> &nbsp;|&nbsp; Soal: <b>' + exp.totalSoal + ' (Maks ' + exp.skorMaks + ')</b></td>' +
        '</tr>' +
      '</table>' +
      '<table class="grid">' +
        '<thead>' +
          '<tr><th rowspan="2" style="width:24px;">No</th><th rowspan="2" style="min-width:145px;">Nama Peserta Didik</th><th colspan="' + qList.length + '">Nomor Soal</th><th rowspan="2">Jumlah</th><th rowspan="2">NA</th><th rowspan="2">KKM</th><th rowspan="2">Keterangan</th><th rowspan="2">Remedial</th></tr>' +
          '<tr class="subth">' + noHeaderHtml + '</tr>' +
          '<tr class="subth"><th colspan="2" style="text-align:right;">Bobot Soal</th>' + bobotHeaderHtml + '<th colspan="5">Skor Maks: ' + exp.skorMaks + '</th></tr>' +
        '</thead>' +
        '<tbody>' + bodyRowsHtml + '</tbody>' +
        '<tfoot>' +
          '<tr><td colspan="2" style="font-weight:bold;background:#f1f5f9;">Jumlah Skor</td>' + sumRow + '<td colspan="5" style="text-align:center;background:#f1f5f9;">Rata-rata: <b>' + avgNa + '</b></td></tr>' +
          '<tr><td colspan="2" style="background:#f8fafc;">Jumlah Siswa &times; Bobot</td>' + maxRow + '<td colspan="5" style="text-align:center;background:#f8fafc;">Nilai Maks: <b>' + maxNa + '</b></td></tr>' +
          '<tr><td colspan="2" style="background:#f8fafc;">Tingkat Kesukaran (TK)</td>' + tkRow + '<td colspan="5" style="text-align:center;background:#f8fafc;">Nilai Min: <b>' + minNa + '</b></td></tr>' +
          '<tr><td colspan="2" style="font-weight:bold;background:#f1f5f9;">Kriteria TK</td>' + critRow + '<td colspan="5" style="font-size:7pt;text-align:center;background:#f1f5f9;">S &le; ' + tkSukar.toFixed(2) + ' | SD &le; ' + tkSedang.toFixed(2) + ' | M &gt; ' + tkSedang.toFixed(2) + '</td></tr>' +
        '</tfoot>' +
      '</table>' +
      '<table style="width:100%;margin-top:12px;font-size:8.5pt;page-break-inside:avoid;">' +
        '<tr>' +
          '<td style="width:50%;text-align:center;">Mengetahui,<br>Kepala ' + escapeHtmlServer((typeof getNamaSekolahRaporServer === 'function') ? getNamaSekolahRaporServer(set) : (set.namaSekolah || 'SDIT Robbani')) + '<br><br><br><br><b><u>' + escapeHtmlServer(set.namaKepalaSekolah || '') + '</u></b>' + (set.nipKepalaSekolah ? '<br><span style="font-size:8pt;">NIP. ' + escapeHtmlServer(set.nipKepalaSekolah) + '</span>' : '') + '</td>' +
          '<td style="width:50%;text-align:center;">' + escapeHtmlServer(set.tempatTitimangsa || 'Banjarbaru') + ', ' + escapeHtmlServer(set.tanggalRapor || '') + '<br>Guru Mata Pelajaran<br><br><br><br><b><u>' + escapeHtmlServer(cfg.namaGuru || '') + '</u></b></td>' +
        '</tr>' +
      '</table>' +
      kopBawahHtml +
      '</div></body></html>';

    var blob = Utilities.newBlob(html, 'text/html', 'analisis_sas.html').getAs('application/pdf');
    var b64 = Utilities.base64Encode(blob.getBytes());
    var safeMapel = ws.mapelInfo.namaMapel.replace(/[^a-zA-Z0-9]/g, '_');
    var safeKls = ws.kelasInfo.namaKelas.replace(/[^a-zA-Z0-9]/g, '_');
    return {
      status: 'success',
      base64: b64,
      filename: 'Analisis_SAS_' + safeMapel + '_Kelas_' + safeKls + '.pdf'
    };
  } catch (err) {
    Logger.log('Error generateSasAnalisisPDFServer: ' + err.toString());
    return { status: 'error', message: err.toString() };
  }
}

/**
 * Export PDF Daftar Nilai Untuk Rapor (Landscape, tanpa DriveApp)
 */
function generateDaftarNilaiPDFServer(payload) {
  try {
    var authDn = requireAuthSession(payload && payload.sessionToken);
    if (!authDn.ok) return { status: 'error', message: authDn.message };
    if (!isDownloadActionAllowedServer(authDn.user, 'pdf')) {
      return { status: 'error', message: 'Akses unduh PDF untuk guru sedang dinonaktifkan oleh Admin pada Kontrol Unduhan.' };
    }
    var ws = getSasWorkspace(payload);
    if (!ws || ws.status !== 'success') {
      return { status: 'error', message: (ws && ws.message) ? ws.message : 'Gagal memuat Daftar Nilai.' };
    }

    var cfg = ws.config;
    var lmCfg = cfg.lingkupMateri;
    var lmItems = lmCfg.items || [];
    var students = ws.students || [];
    var scoresBySiswa = ws.scoresBySiswa || {};
    var akBySiswa = ws.akademikBySiswa || {};
    var pageSize = (ws.settings.ukuranKertas === 'A4') ? '297mm 210mm' : '330mm 215mm';

    var lmThHtml = '';
    for (var l = 0; l < lmItems.length; l++) {
      lmThHtml += '<th>' + escapeHtmlServer(lmItems[l].kode) + '</th>';
    }

    var bodyHtml = '';
    var raporVals = [];
    for (var i = 0; i < students.length; i++) {
      var st = students[i];
      var ak = akBySiswa[st.idSiswa] || {};
      var sc = scoresBySiswa[st.idSiswa] || {};
      var sasAsli = (ak.sasAsli !== undefined && ak.sasAsli !== '') ? ak.sasAsli : (sc.na !== undefined ? sc.na : '');
      var sasFinal = (ak.sasFinal !== undefined && ak.sasFinal !== '') ? ak.sasFinal : sasAsli;
      var m = computeAkademikRowMetrics(ak.lm || [], lmItems.length, sasFinal, lmCfg.bobotLm, lmCfg.bobotSas);
      if (m.raporBulat !== '') raporVals.push(Number(m.raporBulat));

      var lmTds = '';
      for (var l2 = 0; l2 < lmItems.length; l2++) {
        lmTds += '<td style="text-align:center;">' + (m.lmArr[l2] === '' ? '' : m.lmArr[l2]) + '</td>';
      }
      bodyHtml += '<tr>' +
        '<td style="text-align:center;">' + (i + 1) + '</td>' +
        '<td style="white-space:nowrap;">' + escapeHtmlServer(st.namaSiswa) + '</td>' +
        lmTds +
        '<td style="text-align:center;">' + (m.rataLm === '' ? '' : m.rataLm) + '</td>' +
        '<td style="text-align:center;">' + (m.sasFinal === '' ? '' : m.sasFinal) + '</td>' +
        '<td style="text-align:center;font-weight:bold;">' + (m.raporBulat === '' ? '' : m.raporBulat) + '</td>' +
        '<td style="font-size:7.5pt;">' + escapeHtmlServer(ak.deskripsi1 || '') + '</td>' +
        '<td style="font-size:7.5pt;">' + escapeHtmlServer(ak.deskripsi2 || '') + '</td>' +
      '</tr>';
    }

    var avgR = raporVals.length ? roundTwoDecimals(raporVals.reduce(function (a, b) { return a + b; }, 0) / raporVals.length) : 0;
    var maxR = raporVals.length ? Math.max.apply(null, raporVals) : 0;
    var minR = raporVals.length ? Math.min.apply(null, raporVals) : 0;

    var setDn = ws.settings || {};
    var showKopDn = (setDn.tampilkanKopAnalisis !== false);
    var rawLogoDn = setDn.logoSekolahUrl || setDn.logoHeaderUrl || '';
    var logoUriDn = (showKopDn && rawLogoDn)
      ? fetchImageDataUriCached(rawLogoDn, 'ROS_KOP_ATAS_' + String(rawLogoDn).replace(/[^a-zA-Z0-9]/g, '').slice(-16))
      : '';
    var wmUriDn = (showKopDn && setDn.tampilkanWatermark && setDn.watermarkRaporUrl)
      ? fetchImageDataUriCached(setDn.watermarkRaporUrl, 'ROS_WM_' + String(setDn.watermarkRaporUrl).replace(/[^a-zA-Z0-9]/g, '').slice(-16))
      : '';
    var kopBawahDn = ''; // Kop bawah hanya untuk file Rapor

    var kopHtmlDn = showKopDn
      ? buildSasKopHeaderHtmlServer(setDn, logoUriDn, 'DAFTAR NILAI UNTUK RAPOR & CAPAIAN KOMPETENSI', 'TAHUN PELAJARAN ' + String(ws.tahunAjaran || '') + ' (' + String(ws.semester || '').toUpperCase() + ')')
      : ('<div style="font-weight:bold;font-size:11pt;">DAFTAR NILAI UNTUK RAPOR</div>');
    var wmHtmlDn = wmUriDn
      ? '<div style="position:fixed;top:35%;left:50%;width:120mm;margin-left:-60mm;z-index:0;opacity:0.08;pointer-events:none;text-align:center;"><img src="' + wmUriDn + '" style="width:100%;height:auto;" alt="Watermark"></div>'
      : '';
    var kopBawahHtmlDn = ''; // Kop bawah hanya untuk file Rapor

    var html = '<!DOCTYPE html><html><head><meta charset="utf-8"><style>' +
      '@page { size: ' + pageSize + '; margin: 9mm 11mm; }' +
      'body { font-family: Arial, sans-serif; font-size: 8.5pt; color: #0f172a; margin: 0; -webkit-print-color-adjust: exact; print-color-adjust: exact; }' +
      'table.meta { width: 100%; border-collapse: collapse; margin-bottom: 6px; font-size: 8pt; background: #f8fafc; border: 1px solid #cbd5e1; }' +
      'table.meta td { padding: 3px 6px; }' +
      'table.grid { width: 100%; border-collapse: collapse; margin-top: 4px; font-size: 8pt; }' +
      'table.grid th, table.grid td { border: 1px solid #64748b; padding: 3px 4px; vertical-align: top; }' +
      'table.grid th { background: #004578; color: #ffffff; text-align: center; vertical-align: middle; font-weight: bold; }' +
      'table.grid thead tr.subth th { background: #e0f2fe; color: #004578; }' +
      'table.grid tbody tr:nth-child(even) { background: #f8fafc; }' +
      '</style></head><body>' +
      wmHtmlDn +
      '<div style="position:relative;z-index:2;">' +
      kopHtmlDn +
      '<table class="meta">' +
        '<tr>' +
          '<td style="width:14%;">Mata Pelajaran</td><td style="width:36%;">: <b>' + escapeHtmlServer(ws.mapelInfo.namaMapel) + '</b></td>' +
          '<td style="width:14%;">Kelas / Fase</td><td style="width:36%;">: <b>' + escapeHtmlServer(ws.kelasInfo.namaKelas) + ' (Fase ' + escapeHtmlServer(ws.kelasInfo.fase || '-') + ')</b></td>' +
        '</tr>' +
        '<tr>' +
          '<td>Guru Pengajar</td><td>: <b>' + escapeHtmlServer(cfg.namaGuru || '-') + '</b></td>' +
          '<td>Bobot Penilaian</td><td>: Rata LM (' + lmCfg.bobotLm + '%) + SAS (' + lmCfg.bobotSas + '%)</td>' +
        '</tr>' +
      '</table>' +
      '<table class="grid">' +
        '<thead>' +
          '<tr>' +
            '<th rowspan="2" style="width:24px;">No.</th>' +
            '<th rowspan="2" style="min-width:145px;">Nama Murid</th>' +
            '<th colspan="' + lmItems.length + '">Sumatif Lingkup Materi</th>' +
            '<th rowspan="2">Rata LM (' + lmCfg.bobotLm + '%)</th>' +
            '<th rowspan="2">SAS (' + lmCfg.bobotSas + '%)</th>' +
            '<th rowspan="2">Nilai Rapor</th>' +
            '<th rowspan="2">Deskripsi 1 (Tuntas)</th>' +
            '<th rowspan="2">Deskripsi 2 (Perlu Penguatan)</th>' +
          '</tr>' +
          '<tr class="subth">' + lmThHtml + '</tr>' +
        '</thead>' +
        '<tbody>' + bodyHtml + '</tbody>' +
        '<tfoot>' +
          '<tr><td colspan="' + (lmItems.length + 4) + '" style="text-align:right;font-weight:bold;background:#f1f5f9;">Max / Min / Rata-rata Nilai Rapor</td><td style="text-align:center;font-weight:bold;background:#f1f5f9;">' + maxR + ' / ' + minR + ' / ' + avgR + '</td><td colspan="2" style="background:#f1f5f9;"></td></tr>' +
        '</tfoot>' +
      '</table>' +
      '<table style="width:100%;margin-top:14px;font-size:8.5pt;page-break-inside:avoid;">' +
        '<tr>' +
          '<td style="width:50%;text-align:center;">Mengetahui,<br>Kepala ' + escapeHtmlServer((typeof getNamaSekolahRaporServer === 'function') ? getNamaSekolahRaporServer(setDn) : (setDn.namaSekolah || 'SDIT Robbani')) + '<br><br><br><br><b><u>' + escapeHtmlServer(setDn.namaKepalaSekolah || '') + '</u></b>' + (setDn.nipKepalaSekolah ? '<br><span style="font-size:8pt;">NIP. ' + escapeHtmlServer(setDn.nipKepalaSekolah) + '</span>' : '') + '</td>' +
          '<td style="width:50%;text-align:center;">' + escapeHtmlServer(setDn.tempatTitimangsa || 'Banjarbaru') + ', ' + escapeHtmlServer(setDn.tanggalRapor || '') + '<br>Guru Pengajar ' + escapeHtmlServer(ws.mapelInfo.namaMapel) + '<br><br><br><br><b><u>' + escapeHtmlServer(cfg.namaGuru || '') + '</u></b></td>' +
        '</tr>' +
      '</table>' +
      kopBawahHtmlDn +
      '</div></body></html>';

    var blob = Utilities.newBlob(html, 'text/html', 'daftar_nilai_rapor.html').getAs('application/pdf');
    var b64 = Utilities.base64Encode(blob.getBytes());
    var safeMapel = ws.mapelInfo.namaMapel.replace(/[^a-zA-Z0-9]/g, '_');
    var safeKls = ws.kelasInfo.namaKelas.replace(/[^a-zA-Z0-9]/g, '_');
    return {
      status: 'success',
      base64: b64,
      filename: 'Daftar_Nilai_Rapor_' + safeMapel + '_Kelas_' + safeKls + '.pdf'
    };
  } catch (err) {
    Logger.log('Error generateDaftarNilaiPDFServer: ' + err.toString());
    return { status: 'error', message: err.toString() };
  }
}

/**
 * ============================================================================
 * SISTEM DRIVE PENGUMPULAN SOAL SAS (BLIND UPLOAD GURU, AKSES PENUH ADMIN)
 * Guru hanya bisa mengirim file dan melihat bukti setor (tanpa akses isi/link Drive).
 * Admin memiliki akses penuh melihat, mengunduh, memverifikasi, & membuka Drive.
 * ============================================================================
 */
function extractDriveFolderIdServer(rawInput) {
  var s = String(rawInput || '').trim();
  if (!s) return '';
  var m = /\/folders\/([a-zA-Z0-9_-]{10,})/.exec(s);
  if (m) return m[1];
  var m2 = /[?&]id=([a-zA-Z0-9_-]{10,})/.exec(s);
  if (m2) return m2[1];
  if (/^[a-zA-Z0-9_-]{15,}$/.test(s)) return s;
  return '';
}

function getOrCreateSoalSasRootFolderInternal(settingsOpt) {
  var set = settingsOpt || getRaporSettings();
  var props = PropertiesService.getScriptProperties();
  var cfgId = extractDriveFolderIdServer(set.driveFolderSoalSasId || props.getProperty('ROS_SOAL_SAS_FOLDER_ID') || '');
  var folder = null;
  if (cfgId) {
    try {
      folder = DriveApp.getFolderById(cfgId);
      if (folder && folder.isTrashed && folder.isTrashed()) folder = null;
    } catch (e) {
      folder = null;
    }
  }
  if (!folder) {
    var folderTitle = 'Pengumpulan Soal SAS - ' + (set.namaSekolah || 'SDIT Robbani');
    folder = DriveApp.createFolder(folderTitle);
    try { folder.setSharing(DriveApp.Access.PRIVATE, DriveApp.Permission.NONE); } catch (eSh) {}
    props.setProperty('ROS_SOAL_SAS_FOLDER_ID', folder.getId());
  }
  return folder;
}

function getOrCreateSoalSasSubFolderInternal(parentFolder, name) {
  var safeName = sanitizeInputText(name, 80) || 'Umum';
  var it = parentFolder.getFoldersByName(safeName);
  if (it.hasNext()) {
    return it.next();
  }
  var sub = parentFolder.createFolder(safeName);
  try { sub.setSharing(DriveApp.Access.PRIVATE, DriveApp.Permission.NONE); } catch (eSub) {}
  return sub;
}

function otorisasiDriveSekali() {
  var rootName = DriveApp.getRootFolder().getName();
  var sasFolder = getOrCreateSoalSasRootFolderInternal();
  var msg = 'Otorisasi Google Drive BERHASIL. Drive root: ' + rootName + ' | Folder Soal SAS: ' + sasFolder.getName();
  Logger.log(msg);
  return msg;
}

function getSoalSasJenjangUrlsMapInternal() {
  try {
    var raw = PropertiesService.getScriptProperties().getProperty('ROS_SOAL_JENJANG_URLS_V1');
    var parsed = raw ? JSON.parse(raw) : {};
    return (parsed && typeof parsed === 'object') ? parsed : {};
  } catch (e) {
    return {};
  }
}

function saveSoalSasJenjangUrlInternal(tahun, semester, jenjang, url) {
  try {
    if (!url) return;
    var map = getSoalSasJenjangUrlsMapInternal();
    var k = String(tahun || '').trim() + '|' + String(semester || '').trim().toLowerCase() + '|' + String(jenjang || '').trim();
    map[k] = String(url);
    PropertiesService.getScriptProperties().setProperty('ROS_SOAL_JENJANG_URLS_V1', JSON.stringify(map));
  } catch (e) {}
}

function uploadSoalSasFileServer(payload) {
  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    ensureDatabaseReady();
    payload = payload || {};
    var auth = requireAuthSession(payload.sessionToken);
    if (!auth.ok) return { status: 'error', message: auth.message };

    var settings = getRaporSettings();
    var tahun = sanitizeInputText(payload.tahunAjaran, 20) || settings.tahunAjaran;
    var semester = sanitizeInputText(payload.semester, 20) === 'Genap' ? 'Genap' : 'Ganjil';
    var idKelas = sanitizeInputText(payload.idKelas, 40) || (auth.user.isWaliKelas ? auth.user.idKelas : '');
    var mapelObj = resolveMapelObjInternal(payload.idMapel);
    if (!idKelas || !mapelObj) {
      return { status: 'error', message: 'Pilih Kelas dan Mata Pelajaran yang valid terlebih dahulu.' };
    }

    var access = resolveSasAccess(auth.user, idKelas, mapelObj);
    if (!access.allowed || (!auth.user.isAdmin && !access.canEdit)) {
      return { status: 'error', message: access.message || 'Anda tidak memiliki hak mengumpulkan soal SAS untuk kelas/mapel ini.' };
    }
    if (isPeriodLockedForUser(auth.user, tahun, semester, 'sas')) {
      return { status: 'error', message: 'Input SAS atau periode ' + tahun + ' Semester ' + semester + ' sedang dikunci oleh Admin.' };
    }

    var fileName = sanitizeInputText(payload.fileName, 180);
    var mimeType = sanitizeInputText(payload.mimeType, 120) || 'application/octet-stream';
    var base64Data = String(payload.base64Data || '').trim();
    var catatanGuru = sanitizeInputText(payload.catatanGuru, 400);
    if (!fileName || !base64Data) {
      return { status: 'error', message: 'Pilih file soal SAS terlebih dahulu.' };
    }
    if (!/\.(pdf|doc|docx|xls|xlsx|ppt|pptx|jpg|jpeg|png)$/i.test(fileName)) {
      return { status: 'error', message: 'Format file tidak didukung. Gunakan PDF, Word, Excel, PowerPoint, atau gambar.' };
    }

    var bytes = Utilities.base64Decode(base64Data);
    if (!bytes || bytes.length === 0) {
      return { status: 'error', message: 'Berkas kosong atau gagal dibaca.' };
    }
    if (bytes.length > 15 * 1024 * 1024) {
      return { status: 'error', message: 'Ukuran maksimal file soal adalah 15 MB.' };
    }

    var kelasMap = buildKelasMapInternal();
    var kInfo = kelasMap[idKelas] || { namaKelas: idKelas, jenjang: '' };
    var jenjangStr = String(kInfo.jenjang || String(kInfo.namaKelas || '').replace(/[^0-9]/g, '') || '1').trim();
    var jenjangFolder;
    try {
      var rootFolder = getOrCreateSoalSasRootFolderInternal(settings);
      var periodFolder = getOrCreateSoalSasSubFolderInternal(rootFolder, tahun.replace(/\//g, '-') + ' - ' + semester);
      jenjangFolder = getOrCreateSoalSasSubFolderInternal(periodFolder, 'Jenjang Kelas ' + jenjangStr);
      saveSoalSasJenjangUrlInternal(tahun, semester, jenjangStr, jenjangFolder.getUrl());
    } catch (driveErr) {
      var errTxt = driveErr ? driveErr.toString() : 'Akses Google Drive ditolak';
      if (/izin|permission|auth\/drive|authoriz/i.test(errTxt)) {
        return {
          status: 'error',
          message: 'Izin Google Drive belum diaktifkan oleh Admin pemilik aplikasi. Silakan buka Google Apps Script Editor, pilih fungsi "otorisasiDriveSekali", klik Run, lalu klik Allow/Izinkan satu kali.'
        };
      }
      return { status: 'error', message: 'Gagal mengakses folder Google Drive: ' + errTxt };
    }

    var safePrefix = '[Kelas ' + String(kInfo.namaKelas || idKelas).replace(/[^a-zA-Z0-9 _-]/g, '') + '][' + mapelObj.namaMapel.replace(/[^a-zA-Z0-9 _-]/g, '') + '][' + auth.user.nama.replace(/[^a-zA-Z0-9 _-]/g, '') + '] ';
    var blob = Utilities.newBlob(bytes, mimeType, safePrefix + fileName);
    var driveFile = jenjangFolder.createFile(blob);
    try { driveFile.setSharing(DriveApp.Access.PRIVATE, DriveApp.Permission.NONE); } catch (eF) {}

    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var sheet = ss.getSheetByName(SHEET_NAMES.SOAL_SAS);
    if (!sheet) {
      setupDatabase();
      sheet = ss.getSheetByName(SHEET_NAMES.SOAL_SAS);
      if (!sheet) return { status: 'error', message: 'Sheet PengumpulanSoalSas belum siap.' };
    }
    var allocId = createBatchIdAllocator(sheet, COL_SOAL_SAS.ID, 'SASF');
    var newId = allocId();
    var ts = nowJakartaStr();
    var driveId = driveFile.getId();
    var driveUrl = driveFile.getUrl();

    sheet.appendRow([
      newId, ts, tahun, semester, idKelas, kInfo.namaKelas,
      mapelObj.idMapel, mapelObj.namaMapel, auth.user.idPengguna, auth.user.nama,
      fileName, mimeType, bytes.length, driveId, driveUrl,
      catatanGuru, 'Terkumpul', '', ts
    ]);
    SpreadsheetApp.flush();
    invalidateAppCaches();

    // KEAMANAN: untuk non-Admin jangan pernah kembalikan link/ID Drive!
    return {
      status: 'success',
      message: 'Soal SAS berhasil dikirim ke brankas Drive Admin.',
      receipt: {
        idPengumpulan: newId,
        timestamp: ts,
        tahunAjaran: tahun,
        semester: semester,
        namaKelas: kInfo.namaKelas,
        namaMapel: mapelObj.namaMapel,
        namaGuru: auth.user.nama,
        namaFile: fileName,
        ukuranByte: bytes.length,
        statusVerifikasi: 'Terkumpul'
      }
    };
  } catch (err) {
    Logger.log('Error uploadSoalSasFileServer: ' + err.toString());
    return { status: 'error', message: err.toString() };
  } finally {
    lock.releaseLock();
  }
}

function getDaftarSoalSasServer(payload) {
  try {
    ensureDatabaseReady();
    payload = payload || {};
    var auth = requireAuthSession(payload.sessionToken);
    if (!auth.ok) return { status: 'error', message: auth.message };

    var settings = getRaporSettings();
    var tahun = sanitizeInputText(payload.tahunAjaran, 20) || settings.tahunAjaran;
    var semester = sanitizeInputText(payload.semester, 20) === 'Genap' ? 'Genap' : 'Ganjil';
    var kelasFilter = sanitizeInputText(payload.idKelas, 40);
    var mapelFilter = sanitizeInputText(payload.idMapel, 40);
    var semLow = semester.toLowerCase();
    var isAdmin = Boolean(auth.user.isAdmin);

    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var kelasMapList = buildKelasMapInternal();
    var rows = readSheetValuesFast(ss, SHEET_NAMES.SOAL_SAS, DB_SCHEMA.PengumpulanSoalSas.length);
    var items = [];
    var jenjangCounts = {};
    for (var jj = 1; jj <= 6; jj++) {
      jenjangCounts[String(jj)] = { jenjang: String(jj), label: 'Kelas ' + jj, total: 0, verified: 0, pending: 0, revision: 0, folderUrl: '' };
    }
    for (var i = 0; i < rows.length; i++) {
      var r = rows[i];
      var rId = String(r[COL_SOAL_SAS.ID] || '').trim();
      if (!rId) continue;
      if (String(r[COL_SOAL_SAS.TAHUN] || '').trim() !== tahun) continue;
      if (String(r[COL_SOAL_SAS.SEMESTER] || '').trim().toLowerCase() !== semLow) continue;

      if (!isAdmin) {
        if (String(r[COL_SOAL_SAS.ID_GURU] || '').trim() !== String(auth.user.idPengguna || '').trim()) continue;
      } else {
        if (kelasFilter && String(r[COL_SOAL_SAS.ID_KELAS] || '').trim() !== kelasFilter) continue;
        if (mapelFilter && String(r[COL_SOAL_SAS.ID_MAPEL] || '').trim() !== mapelFilter) continue;
      }

      var rKelasId = String(r[COL_SOAL_SAS.ID_KELAS] || '').trim();
      var rNamaKls = String(r[COL_SOAL_SAS.NAMA_KELAS] || '').trim();
      var rJenjang = String((kelasMapList[rKelasId] && kelasMapList[rKelasId].jenjang) || rNamaKls.replace(/[^0-9]/g, '') || '1').trim();
      var rStatus = String(r[COL_SOAL_SAS.STATUS] || 'Terkumpul').trim();
      if (jenjangCounts[rJenjang]) {
        jenjangCounts[rJenjang].total += 1;
        if (rStatus === 'Terverifikasi') jenjangCounts[rJenjang].verified += 1;
        else if (rStatus === 'Perlu Revisi') jenjangCounts[rJenjang].revision += 1;
        else jenjangCounts[rJenjang].pending += 1;
      }

      items.push({
        idPengumpulan: rId,
        timestamp: String(r[COL_SOAL_SAS.TIMESTAMP] || '').trim(),
        tahunAjaran: String(r[COL_SOAL_SAS.TAHUN] || '').trim(),
        semester: String(r[COL_SOAL_SAS.SEMESTER] || '').trim(),
        idKelas: rKelasId,
        namaKelas: rNamaKls,
        jenjang: rJenjang,
        idMapel: String(r[COL_SOAL_SAS.ID_MAPEL] || '').trim(),
        namaMapel: String(r[COL_SOAL_SAS.NAMA_MAPEL] || '').trim(),
        idGuru: String(r[COL_SOAL_SAS.ID_GURU] || '').trim(),
        namaGuru: String(r[COL_SOAL_SAS.NAMA_GURU] || '').trim(),
        namaFile: String(r[COL_SOAL_SAS.NAMA_FILE] || '').trim(),
        ukuranByte: Number(r[COL_SOAL_SAS.UKURAN]) || 0,
        catatanGuru: String(r[COL_SOAL_SAS.CATATAN_GURU] || '').trim(),
        statusVerifikasi: rStatus,
        catatanAdmin: String(r[COL_SOAL_SAS.CATATAN_ADMIN] || '').trim(),
        updatedAt: String(r[COL_SOAL_SAS.UPDATED_AT] || '').trim(),
        driveFileId: isAdmin ? String(r[COL_SOAL_SAS.DRIVE_ID] || '').trim() : '',
        driveFileUrl: isAdmin ? String(r[COL_SOAL_SAS.DRIVE_URL] || '').trim() : ''
      });
    }
    items.reverse();

    var rootUrl = '';
    var jenjangSummary = [];
    if (isAdmin) {
      var fid = extractDriveFolderIdServer(settings.driveFolderSoalSasId || PropertiesService.getScriptProperties().getProperty('ROS_SOAL_SAS_FOLDER_ID') || '');
      if (fid) rootUrl = 'https://drive.google.com/drive/folders/' + fid;
      var jUrlMap = getSoalSasJenjangUrlsMapInternal();
      for (var js = 1; js <= 6; js++) {
        var jk = String(js);
        var jcObj = jenjangCounts[jk];
        jcObj.folderUrl = jUrlMap[tahun + '|' + semLow + '|' + jk] || '';
        jenjangSummary.push(jcObj);
      }
    }

    return {
      status: 'success',
      isAdmin: isAdmin,
      rootFolderUrl: rootUrl,
      jenjangSummary: jenjangSummary,
      items: items
    };
  } catch (err) {
    Logger.log('Error getDaftarSoalSasServer: ' + err.toString());
    return { status: 'error', message: err.toString() };
  }
}

function downloadSoalSasFileAdminServer(payload) {
  try {
    ensureDatabaseReady();
    payload = payload || {};
    var auth = requireAuthSession(payload.sessionToken, 'Admin');
    if (!auth.ok) return { status: 'error', message: 'Akses ditolak: hanya Admin yang dapat membuka atau mengunduh isi soal SAS.' };

    var idPeng = sanitizeInputText(payload.idPengumpulan, 40);
    if (!idPeng) return { status: 'error', message: 'ID pengumpulan tidak valid.' };

    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var sheet = ss.getSheetByName(SHEET_NAMES.SOAL_SAS);
    if (!sheet) {
      setupDatabase();
      sheet = ss.getSheetByName(SHEET_NAMES.SOAL_SAS);
      if (!sheet) return { status: 'error', message: 'Sheet PengumpulanSoalSas belum siap.' };
    }
    var rows = readSheetValuesFast(ss, SHEET_NAMES.SOAL_SAS, DB_SCHEMA.PengumpulanSoalSas.length);
    for (var i = 0; i < rows.length; i++) {
      if (String(rows[i][COL_SOAL_SAS.ID] || '').trim() === idPeng) {
        var driveId = String(rows[i][COL_SOAL_SAS.DRIVE_ID] || '').trim();
        var fileName = String(rows[i][COL_SOAL_SAS.NAMA_FILE] || 'Soal_SAS').trim();
        if (!driveId) return { status: 'error', message: 'ID file Google Drive tidak ditemukan.' };
        var blob = DriveApp.getFileById(driveId).getBlob();
        return {
          status: 'success',
          base64: Utilities.base64Encode(blob.getBytes()),
          filename: fileName,
          mimeType: blob.getContentType() || 'application/octet-stream'
        };
      }
    }
    return { status: 'error', message: 'Data pengumpulan soal tidak ditemukan.' };
  } catch (err) {
    Logger.log('Error downloadSoalSasFileAdminServer: ' + err.toString());
    return { status: 'error', message: err.toString() };
  }
}

function updateStatusSoalSasAdminServer(payload) {
  var lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    ensureDatabaseReady();
    payload = payload || {};
    var auth = requireAuthSession(payload.sessionToken, 'Admin');
    if (!auth.ok) return { status: 'error', message: auth.message };

    var idPeng = sanitizeInputText(payload.idPengumpulan, 40);
    var statusVer = sanitizeInputText(payload.statusVerifikasi, 40) || 'Terverifikasi';
    var catAdm = sanitizeInputText(payload.catatanAdmin, 300);
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var sheet = ss.getSheetByName(SHEET_NAMES.SOAL_SAS);
    if (!sheet) {
      setupDatabase();
      sheet = ss.getSheetByName(SHEET_NAMES.SOAL_SAS);
      if (!sheet) return { status: 'error', message: 'Sheet PengumpulanSoalSas belum siap.' };
    }
    if (!sheet || sheet.getLastRow() <= 1) return { status: 'error', message: 'Data belum tersedia.' };

    var rows = sheet.getRange(2, 1, sheet.getLastRow() - 1, DB_SCHEMA.PengumpulanSoalSas.length).getDisplayValues();
    for (var i = 0; i < rows.length; i++) {
      if (String(rows[i][COL_SOAL_SAS.ID] || '').trim() === idPeng) {
        var rowNum = i + 2;
        sheet.getRange(rowNum, COL_SOAL_SAS.STATUS + 1, 1, 3).setValues([[statusVer, catAdm, nowJakartaStr()]]);
        SpreadsheetApp.flush();
        invalidateAppCaches();
        return { status: 'success', message: 'Status verifikasi soal diperbarui.' };
      }
    }
    return { status: 'error', message: 'Data pengumpulan soal tidak ditemukan.' };
  } catch (err) {
    return { status: 'error', message: err.toString() };
  } finally {
    lock.releaseLock();
  }
}

function deleteSoalSasAdminServer(payload) {
  var lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    ensureDatabaseReady();
    payload = payload || {};
    var auth = requireAuthSession(payload.sessionToken, 'Admin');
    if (!auth.ok) return { status: 'error', message: auth.message };

    var idPeng = sanitizeInputText(payload.idPengumpulan, 40);
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var sheet = ss.getSheetByName(SHEET_NAMES.SOAL_SAS);
    if (!sheet) {
      setupDatabase();
      sheet = ss.getSheetByName(SHEET_NAMES.SOAL_SAS);
      if (!sheet) return { status: 'error', message: 'Sheet PengumpulanSoalSas belum siap.' };
    }
    if (!sheet || sheet.getLastRow() <= 1) return { status: 'error', message: 'Data belum tersedia.' };

    var rows = sheet.getRange(2, 1, sheet.getLastRow() - 1, DB_SCHEMA.PengumpulanSoalSas.length).getDisplayValues();
    for (var i = 0; i < rows.length; i++) {
      if (String(rows[i][COL_SOAL_SAS.ID] || '').trim() === idPeng) {
        var driveId = String(rows[i][COL_SOAL_SAS.DRIVE_ID] || '').trim();
        if (driveId) {
          try { DriveApp.getFileById(driveId).setTrashed(true); } catch (eTr) {}
        }
        sheet.deleteRow(i + 2);
        SpreadsheetApp.flush();
        invalidateAppCaches();
        return { status: 'success', message: 'Berkas pengumpulan soal dihapus.' };
      }
    }
    return { status: 'error', message: 'Data pengumpulan soal tidak ditemukan.' };
  } catch (err) {
    return { status: 'error', message: err.toString() };
  } finally {
    lock.releaseLock();
  }
}

function getGuruNotificationsServer(payload) {
  try {
    ensureDatabaseReady();
    payload = payload || {};
    var auth = requireAuthSession(payload.sessionToken);
    if (!auth.ok) return { status: 'error', message: auth.message };
    var settings = getRaporSettings();
    var tahun = sanitizeInputText(payload.tahunAjaran, 20) || settings.tahunAjaran;
    var semester = sanitizeInputText(payload.semester, 20) || settings.semester;
    var semLow = String(semester).toLowerCase();
    var myId = String(auth.user.idPengguna || '').trim();

    var soalNotifs = [];
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var rows = readSheetValuesFast(ss, SHEET_NAMES.SOAL_SAS, DB_SCHEMA.PengumpulanSoalSas.length);
    for (var i = rows.length - 1; i >= 0; i--) {
      var r = rows[i];
      var rId = String(r[COL_SOAL_SAS.ID] || '').trim();
      if (!rId) continue;
      if (String(r[COL_SOAL_SAS.ID_GURU] || '').trim() !== myId) continue;
      if (String(r[COL_SOAL_SAS.TAHUN] || '').trim() !== tahun) continue;
      if (String(r[COL_SOAL_SAS.SEMESTER] || '').trim().toLowerCase() !== semLow) continue;
      var st = String(r[COL_SOAL_SAS.STATUS] || '').trim();
      if (st === 'Terverifikasi' || st === 'Perlu Revisi') {
        soalNotifs.push({
          key: 'SOAL|' + rId + '|' + st + '|' + String(r[COL_SOAL_SAS.UPDATED_AT] || ''),
          idPengumpulan: rId,
          namaKelas: String(r[COL_SOAL_SAS.NAMA_KELAS] || '').trim(),
          namaMapel: String(r[COL_SOAL_SAS.NAMA_MAPEL] || '').trim(),
          namaFile: String(r[COL_SOAL_SAS.NAMA_FILE] || '').trim(),
          status: st,
          catatanAdmin: String(r[COL_SOAL_SAS.CATATAN_ADMIN] || '').trim(),
          updatedAt: String(r[COL_SOAL_SAS.UPDATED_AT] || '').trim()
        });
      }
    }

    var profileNotifs = [];
    try {
      var rawReq = PropertiesService.getScriptProperties().getProperty('ROS_PROFILE_CHANGE_REQ_V1');
      var allReqs = rawReq ? JSON.parse(rawReq) : [];
      if (Array.isArray(allReqs)) {
        for (var j = allReqs.length - 1; j >= 0; j--) {
          var rq = allReqs[j];
          if (!rq || String(rq.idPengguna || '') !== myId) continue;
          if (rq.status === 'Disetujui' || rq.status === 'Ditolak') {
            profileNotifs.push({
              key: 'PROF|' + rq.idRequest + '|' + rq.status + '|' + String(rq.reviewedAt || ''),
              idRequest: rq.idRequest,
              status: rq.status,
              catatanAdmin: rq.catatanAdmin || '',
              reviewedAt: rq.reviewedAt || ''
            });
          }
        }
      }
    } catch (eReq) {}

    return {
      status: 'success',
      soalNotifs: soalNotifs.slice(0, 12),
      profileNotifs: profileNotifs.slice(0, 5)
    };
  } catch (err) {
    return { status: 'error', message: err.toString() };
  }
}
