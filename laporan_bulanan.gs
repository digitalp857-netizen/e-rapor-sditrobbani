/**
 * ============================================================================
 * E-RAPOR TERPADU SDIT ROBBANI — MODUL LAPORAN BULANAN & DASHBOARD BULANAN
 * File: laporan_bulanan.gs
 * ============================================================================
 */

function lbGetActiveMonthsForSemester(semester, settings) {
  settings = settings || getRaporSettings();
  var semLow = String(semester || 'Ganjil').trim().toLowerCase();
  if (semLow === 'genap') {
    return (Array.isArray(settings.bulanGenap) && settings.bulanGenap.length > 0)
      ? settings.bulanGenap.slice(0, 5)
      : ['Jan', 'Feb', 'Mar', 'Apr', 'Mei'];
  }
  return (Array.isArray(settings.bulanGanjil) && settings.bulanGanjil.length > 0)
    ? settings.bulanGanjil.slice(0, 5)
    : ['Juli', 'Agt', 'Sept', 'Okt', 'Nov'];
}

function lbResolveMineClassSet(user) {
  var set = {};
  if (!user) return set;
  if (user.idKelas) set[String(user.idKelas).trim()] = true;
  if (Array.isArray(user.kelasAmpu)) {
    for (var i = 0; i < user.kelasAmpu.length; i++) {
      var k = String(user.kelasAmpu[i] || '').trim();
      if (k) set[k] = true;
    }
  }
  return set;
}

/**
 * Mengambil workspace Laporan Bulanan per kelas/bulan (menarik otomatis QA & LM)
 */
function getLaporanBulananWorkspace(payload) {
  try {
    ensureDatabaseReady();
    payload = payload || {};
    var auth = requireAuthSession(payload.sessionToken);
    if (!auth.ok) return { status: 'error', message: auth.message };
    if (auth.user.isGuruMapel) {
      return { status: 'error', message: 'Modul Laporan Bulanan khusus Admin Pimpinan dan Wali Kelas.' };
    }

    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var snap = getCachedDatabaseSnapshot(false);
    var settings = getRaporSettings();
    var tahun = sanitizeInputText(payload.tahunAjaran, 20) || settings.tahunAjaran;
    var semester = sanitizeInputText(payload.semester, 20) === 'Genap' ? 'Genap' : 'Ganjil';
    var activeMonths = lbGetActiveMonthsForSemester(semester, settings);
    var bulan = sanitizeInputText(payload.bulan, 30);
    if (!bulan || activeMonths.indexOf(bulan) === -1) bulan = activeMonths[0] || 'Juli';
    var monthIdx = activeMonths.indexOf(bulan);

    var idKelas = sanitizeInputText(payload.idKelas, 40);
    if (auth.user.isWaliKelas && auth.user.idKelas) idKelas = auth.user.idKelas;

    var kelasMap = buildKelasMapInternal();
    var kelasInfo = kelasMap[idKelas] || null;
    if (!kelasInfo) {
      var keys = Object.keys(kelasMap);
      if (keys.length > 0) {
        kelasInfo = kelasMap[keys[0]];
        idKelas = kelasInfo.idKelas;
      }
    }
    if (!kelasInfo) return { status: 'error', message: 'Kelas belum tersedia.' };

    // 1. Siswa aktif kelas
    var students = [];
    var stuSet = {};
    var sRows = snap.siswa || [];
    for (var i = 0; i < sRows.length; i++) {
      var sr = sRows[i];
      if (String(sr[COL_SISWA.ID_KELAS] || '').trim() !== idKelas) continue;
      if (String(sr[COL_SISWA.STATUS] || 'Aktif').trim().toLowerCase() !== 'aktif') continue;
      var sid = String(sr[COL_SISWA.ID] || '').trim();
      var stObj = {
        idSiswa: sid,
        namaSiswa: formatNamaTitleCase(String(sr[COL_SISWA.NAMA] || '').trim()),
        nis: String(sr[COL_SISWA.NIS] || '').trim(),
        nisn: String(sr[COL_SISWA.NISN] || '').trim(),
        idKelas: idKelas,
        kelasFormal: formatKelasFormalRapor(kelasInfo.namaKelas, kelasInfo.jenjang),
        namaKelas: kelasInfo.namaKelas,
        fase: kelasInfo.fase,
        namaWaliKelas: kelasInfo.namaWaliKelas || '-'
      };
      students.push(stObj);
      stuSet[sid] = stObj;
    }
    students.sort(function (a, b) { return a.namaSiswa.localeCompare(b.namaSiswa); });

    // 2. Data LaporanBulanan untuk (tahun, semester, bulan, idKelas)
    var lbRows = readSheetValuesFast(ss, SHEET_NAMES.LAPORAN_BULANAN, DB_SCHEMA.LaporanBulanan.length);
    var recordsBySiswa = {};
    var defEfektif = (settings.aturanBulanan && Number(settings.aturanBulanan.hariEfektifDefault) > 0)
      ? Number(settings.aturanBulanan.hariEfektifDefault)
      : 20;

    for (var l = 0; l < lbRows.length; l++) {
      var lr = lbRows[l];
      if (String(lr[COL_LAPORAN_BULANAN.TAHUN] || '').trim() !== tahun) continue;
      if (String(lr[COL_LAPORAN_BULANAN.SEMESTER] || '').trim().toLowerCase() !== semester.toLowerCase()) continue;
      if (String(lr[COL_LAPORAN_BULANAN.BULAN] || '').trim().toLowerCase() !== bulan.toLowerCase()) continue;
      if (String(lr[COL_LAPORAN_BULANAN.ID_KELAS] || '').trim() !== idKelas) continue;
      var lSid = String(lr[COL_LAPORAN_BULANAN.ID_SISWA] || '').trim();
      if (!stuSet[lSid]) continue;

      var he = parseInt(lr[COL_LAPORAN_BULANAN.HARI_EFEKTIF], 10);
      if (isNaN(he) || he <= 0) he = defEfektif;
      var sVal = Math.max(0, parseInt(lr[COL_LAPORAN_BULANAN.SAKIT], 10) || 0);
      var iVal = Math.max(0, parseInt(lr[COL_LAPORAN_BULANAN.IZIN], 10) || 0);
      var aVal = Math.max(0, parseInt(lr[COL_LAPORAN_BULANAN.ALPHA], 10) || 0);
      var hdr = parseInt(lr[COL_LAPORAN_BULANAN.HADIR], 10);
      if (isNaN(hdr)) hdr = Math.max(0, he - sVal - iVal - aVal);

      recordsBySiswa[lSid] = {
        idLaporan: String(lr[COL_LAPORAN_BULANAN.ID] || '').trim(),
        hariEfektif: he,
        hadir: hdr,
        sakit: sVal,
        izin: iVal,
        alpha: aVal,
        sikap: String(lr[COL_LAPORAN_BULANAN.SIKAP] || '').trim(),
        kedisiplinan: String(lr[COL_LAPORAN_BULANAN.DISIPLIN] || '').trim(),
        kebersihan: String(lr[COL_LAPORAN_BULANAN.KEBERSIHAN] || '').trim(),
        tinggiBadan: String(lr[COL_LAPORAN_BULANAN.TINGGI] || '').trim(),
        beratBadan: String(lr[COL_LAPORAN_BULANAN.BERAT] || '').trim(),
        bukuLiterasi: String(lr[COL_LAPORAN_BULANAN.LITERASI] || '').trim(),
        ekskulCatatan: String(lr[COL_LAPORAN_BULANAN.EKSKUL] || '').trim(),
        catatanWali: String(lr[COL_LAPORAN_BULANAN.CATATAN] || '').trim()
      };
    }

    // 3. Tarik Skor QA bulan berjalan dari NilaiQa (normalisasi skala 0-8 / 0-10 untuk Infaq & Tahajud)
    var qaLoadedCls = (typeof loadQaIndicatorsForContext === 'function')
      ? loadQaIndicatorsForContext(ss, tahun, semester, kelasInfo ? kelasInfo.jenjang : '1')
      : { indicators: [] };
    var qaIndByCode = {};
    var qIndArr = (qaLoadedCls && qaLoadedCls.indicators) ? qaLoadedCls.indicators : [];
    for (var qi0 = 0; qi0 < qIndArr.length; qi0++) {
      qaIndByCode[qIndArr[qi0].kodeIndikator] = qIndArr[qi0];
    }
    var qaDefaultHdrs = (typeof getDefaultQaBulanHeaders === 'function') ? getDefaultQaBulanHeaders(semester, settings) : [];
    var qaRows = readSheetValuesFast(ss, SHEET_NAMES.NILAI_QA, DB_SCHEMA.NilaiQa.length);
    var qaBySiswa = {};
    for (var q = 0; q < qaRows.length; q++) {
      var qr = qaRows[q];
      if (String(qr[COL_NILAI_QA.TAHUN] || '').trim() !== tahun) continue;
      if (String(qr[COL_NILAI_QA.SEMESTER] || '').trim().toLowerCase() !== semester.toLowerCase()) continue;
      if (String(qr[COL_NILAI_QA.ID_KELAS] || '').trim() !== idKelas) continue;
      var qSid = String(qr[COL_NILAI_QA.ID_SISWA] || '').trim();
      if (!stuSet[qSid]) continue;
      var bHdrsStu = parseJsonSafeServer(qr[COL_NILAI_QA.BULAN_JSON], qaDefaultHdrs);
      var pekanArrStu = (typeof getQaBulanEffectiveWeeksServer === 'function')
        ? getQaBulanEffectiveWeeksServer(tahun, semester, (Array.isArray(bHdrsStu) && bHdrsStu.length === 5) ? bHdrsStu : qaDefaultHdrs)
        : null;
      var skMap = parseJsonSafeServer(qr[COL_NILAI_QA.SKOR_JSON], {});
      var indKeys = Object.keys(skMap || {});
      var sumM = 0, cntM = 0;
      for (var ik = 0; ik < indKeys.length; ik++) {
        var kCode = indKeys[ik];
        var arr = skMap[kCode];
        if (Array.isArray(arr) && monthIdx >= 0 && monthIdx < arr.length) {
          var v = arr[monthIdx];
          if (v !== '' && v !== null && v !== undefined && !isNaN(Number(v))) {
            var indObj = qaIndByCode[kCode] || null;
            var maxSk = (indObj && typeof getQaIndicatorMonthMaxServer === 'function')
              ? getQaIndicatorMonthMaxServer(indObj, monthIdx, pekanArrStu).maxSkor
              : 2;
            var clamped = Math.max(0, Math.min(maxSk, Number(v)));
            sumM += (maxSk > 0 ? ((clamped / maxSk) * 2) : 0);
            cntM += 1;
          }
        }
      }
      qaBySiswa[qSid] = {
        filledCount: cntM,
        avgIndeks: cntM > 0 ? Math.round((sumM / cntM) * 100) / 100 : '',
        persen: cntM > 0 ? Math.round(((sumM / cntM) / 2) * 100) : ''
      };
    }

    // 4. Tarik Progres Nilai Akademik & Rata LM dari NilaiAkademik
    var akRows = readSheetValuesFast(ss, SHEET_NAMES.NILAI_AKAD, DB_SCHEMA.NilaiAkademik.length);
    var akadBySiswa = {};
    for (var a = 0; a < akRows.length; a++) {
      var ar = akRows[a];
      if (String(ar[COL_NILAI_AKAD.TAHUN] || '').trim() !== tahun) continue;
      if (String(ar[COL_NILAI_AKAD.SEMESTER] || '').trim().toLowerCase() !== semester.toLowerCase()) continue;
      if (String(ar[COL_NILAI_AKAD.ID_KELAS] || '').trim() !== idKelas) continue;
      var aSid = String(ar[COL_NILAI_AKAD.ID_SISWA] || '').trim();
      if (!stuSet[aSid]) continue;
      if (!akadBySiswa[aSid]) akadBySiswa[aSid] = { mapelCount: 0, sumLm: 0, cntLm: 0, sumRapor: 0, cntRapor: 0 };
      var rLm = parseNumberOrBlank(ar[COL_NILAI_AKAD.RATA_LM]);
      var nRap = parseNumberOrBlank(ar[COL_NILAI_AKAD.RAPOR_BULAT]);
      if (rLm !== '' || nRap !== '') akadBySiswa[aSid].mapelCount += 1;
      if (rLm !== '') { akadBySiswa[aSid].sumLm += Number(rLm); akadBySiswa[aSid].cntLm += 1; }
      if (nRap !== '') { akadBySiswa[aSid].sumRapor += Number(nRap); akadBySiswa[aSid].cntRapor += 1; }
    }
    var akKeys = Object.keys(akadBySiswa);
    for (var akI = 0; akI < akKeys.length; akI++) {
      var obj = akadBySiswa[akKeys[akI]];
      obj.avgLm = obj.cntLm > 0 ? Math.round((obj.sumLm / obj.cntLm) * 10) / 10 : '';
      obj.avgRapor = obj.cntRapor > 0 ? Math.round((obj.sumRapor / obj.cntRapor) * 10) / 10 : '';
    }

    return {
      status: 'success',
      cacheVersion: snap.ver,
      tahunAjaran: tahun,
      semester: semester,
      bulan: bulan,
      activeMonths: activeMonths,
      kelasInfo: kelasInfo,
      students: students,
      recordsBySiswa: recordsBySiswa,
      qaBySiswa: qaBySiswa,
      akadBySiswa: akadBySiswa,
      settings: settings,
      canEdit: Boolean(auth.user.isAdmin || (auth.user.isWaliKelas && auth.user.idKelas === idKelas))
    };
  } catch (err) {
    Logger.log('Error getLaporanBulananWorkspace: ' + err.toString());
    return { status: 'error', message: err.toString() };
  }
}

/**
 * Simpan batch Laporan Bulanan + sinkronisasi otomatis akumulasi S/I/A & TB/BB ke DataPengembanganDiri
 */
function saveLaporanBulananBatch(payload) {
  var lock = LockService.getScriptLock();
  lock.waitLock(25000);
  try {
    ensureDatabaseReady();
    if (!payload) return { status: 'error', message: 'Data simpan kosong.' };
    var auth = requireAuthSession(payload.sessionToken);
    if (!auth.ok) return { status: 'error', message: auth.message };
    if (auth.user.isGuruMapel) {
      return { status: 'error', message: 'Akses ditolak: penyimpanan Laporan Bulanan khusus Admin dan Wali Kelas.' };
    }

    var tahun = sanitizeInputText(payload.tahunAjaran, 20);
    var semester = sanitizeInputText(payload.semester, 20) === 'Genap' ? 'Genap' : 'Ganjil';
    var bulan = sanitizeInputText(payload.bulan, 30);
    var idKelas = sanitizeInputText(payload.idKelas, 40);
    if (auth.user.isWaliKelas && auth.user.idKelas) idKelas = auth.user.idKelas;
    if (!tahun || !bulan || !idKelas) {
      return { status: 'error', message: 'Periode, bulan, dan kelas wajib diisi.' };
    }
    if (isPeriodLockedForUser(auth.user, tahun, semester, 'bulanan')) {
      return { status: 'error', message: 'Input Laporan Bulanan atau periode ' + tahun + ' (' + semester + ') sedang dikunci oleh Admin.' };
    }

    var entries = Array.isArray(payload.entries) ? payload.entries : [];
    if (entries.length === 0) return { status: 'error', message: 'Tidak ada data siswa untuk disimpan.' };

    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var sheet = ss.getSheetByName(SHEET_NAMES.LAPORAN_BULANAN);
    if (!sheet) {
      setupDatabase();
      sheet = ss.getSheetByName(SHEET_NAMES.LAPORAN_BULANAN);
      if (!sheet) return { status: 'error', message: 'Sheet LaporanBulanan belum siap.' };
    }
    var numCols = DB_SCHEMA.LaporanBulanan.length;
    var existingRows = sheet.getLastRow() > 1
      ? sheet.getRange(2, 1, sheet.getLastRow() - 1, numCols).getDisplayValues()
      : [];

    var rowIndexByKey = {};
    for (var i = 0; i < existingRows.length; i++) {
      var r = existingRows[i];
      if (String(r[COL_LAPORAN_BULANAN.TAHUN] || '').trim() !== tahun) continue;
      if (String(r[COL_LAPORAN_BULANAN.SEMESTER] || '').trim().toLowerCase() !== semester.toLowerCase()) continue;
      if (String(r[COL_LAPORAN_BULANAN.BULAN] || '').trim().toLowerCase() !== bulan.toLowerCase()) continue;
      if (String(r[COL_LAPORAN_BULANAN.ID_KELAS] || '').trim() !== idKelas) continue;
      var sId = String(r[COL_LAPORAN_BULANAN.ID_SISWA] || '').trim();
      if (sId) rowIndexByKey[sId] = { rowNum: i + 2, id: String(r[COL_LAPORAN_BULANAN.ID] || '').trim() };
    }

    var ts = nowJakartaStr();
    var updates = {};
    var appends = [];
    var seqBase = existingRows.length;

    for (var e = 0; e < entries.length; e++) {
      var ent = entries[e] || {};
      var sid = sanitizeInputText(ent.idSiswa, 40);
      if (!sid) continue;

      var he = Math.max(1, Math.min(31, parseInt(ent.hariEfektif, 10) || 20));
      var sakit = Math.max(0, Math.min(he, parseInt(ent.sakit, 10) || 0));
      var izin = Math.max(0, Math.min(he - sakit, parseInt(ent.izin, 10) || 0));
      var alpha = Math.max(0, Math.min(he - sakit - izin, parseInt(ent.alpha, 10) || 0));
      var hadir = Math.max(0, he - sakit - izin - alpha);

      var sikap = sanitizeInputText(ent.sikap, 10);
      var disiplin = sanitizeInputText(ent.kedisiplinan, 10);
      var kebersihan = sanitizeInputText(ent.kebersihan, 10);
      var tb = sanitizeInputText(ent.tinggiBadan, 20);
      var bb = sanitizeInputText(ent.beratBadan, 20);
      var lit = sanitizeInputText(ent.bukuLiterasi, 250);
      var eks = sanitizeInputText(ent.ekskulCatatan, 200);
      var cat = sanitizeInputText(ent.catatanWali, 500);

      var ex = rowIndexByKey[sid];
      var idLap = ex ? ex.id : ('LB-' + String(++seqBase) + '-' + sid.slice(-4));
      var rowArr = [
        idLap, ts, tahun, semester, bulan, idKelas, sid,
        String(he), String(hadir), String(sakit), String(izin), String(alpha),
        sikap, disiplin, kebersihan, tb, bb, lit, eks, cat, auth.user.nama
      ];

      if (ex) updates[String(ex.rowNum)] = rowArr;
      else appends.push(rowArr);
    }

    if (Object.keys(updates).length > 0) batchUpdateSheetRowsFast(sheet, updates, numCols);
    if (appends.length > 0) {
      sheet.getRange(sheet.getLastRow() + 1, 1, appends.length, numCols).setValues(appends);
    }

    var syncedPd = 0;
    if (payload.syncToPd !== false) {
      syncedPd = syncLaporanBulananToPdInternal(ss, tahun, semester, idKelas, auth.user.nama);
    }

    SpreadsheetApp.flush();
    invalidateAppCaches();

    return {
      status: 'success',
      message: 'Laporan bulanan (' + bulan + ') tersimpan untuk ' + entries.length + ' siswa' + (syncedPd > 0 ? (' & ' + syncedPd + ' rekap absensi/TB/BB disinkronkan ke Pengembangan Diri.') : '.'),
      syncedPd: syncedPd
    };
  } catch (err) {
    Logger.log('Error saveLaporanBulananBatch: ' + err.toString());
    return { status: 'error', message: err.toString() };
  } finally {
    lock.releaseLock();
  }
}

function syncLaporanBulananToPdInternal(ss, tahun, semester, idKelas, actorName) {
  var settings = getRaporSettings();
  var activeMonths = lbGetActiveMonthsForSemester(semester, settings);
  var lbSheet = ss.getSheetByName(SHEET_NAMES.LAPORAN_BULANAN);
  if (!lbSheet || lbSheet.getLastRow() <= 1) return 0;

  var lbRows = lbSheet.getRange(2, 1, lbSheet.getLastRow() - 1, DB_SCHEMA.LaporanBulanan.length).getDisplayValues();
  var aggBySiswa = {};
  for (var i = 0; i < lbRows.length; i++) {
    var r = lbRows[i];
    if (String(r[COL_LAPORAN_BULANAN.TAHUN] || '').trim() !== tahun) continue;
    if (String(r[COL_LAPORAN_BULANAN.SEMESTER] || '').trim().toLowerCase() !== semester.toLowerCase()) continue;
    if (String(r[COL_LAPORAN_BULANAN.ID_KELAS] || '').trim() !== idKelas) continue;
    var sid = String(r[COL_LAPORAN_BULANAN.ID_SISWA] || '').trim();
    if (!sid) continue;
    if (!aggBySiswa[sid]) aggBySiswa[sid] = { s: 0, i: 0, a: 0, tb: '', bb: '', lastMIdx: -1 };
    aggBySiswa[sid].s += parseInt(r[COL_LAPORAN_BULANAN.SAKIT], 10) || 0;
    aggBySiswa[sid].i += parseInt(r[COL_LAPORAN_BULANAN.IZIN], 10) || 0;
    aggBySiswa[sid].a += parseInt(r[COL_LAPORAN_BULANAN.ALPHA], 10) || 0;
    var mIdx = activeMonths.indexOf(String(r[COL_LAPORAN_BULANAN.BULAN] || '').trim());
    if (mIdx >= aggBySiswa[sid].lastMIdx) {
      aggBySiswa[sid].lastMIdx = mIdx;
      var tb = String(r[COL_LAPORAN_BULANAN.TINGGI] || '').trim();
      var bb = String(r[COL_LAPORAN_BULANAN.BERAT] || '').trim();
      if (tb) aggBySiswa[sid].tb = tb;
      if (bb) aggBySiswa[sid].bb = bb;
    }
  }

  var pdSheet = ss.getSheetByName(SHEET_NAMES.DATA_PD);
  if (!pdSheet) return 0;
  var pdCols = DB_SCHEMA.DataPengembanganDiri.length;
  var pdRows = pdSheet.getLastRow() > 1 ? pdSheet.getRange(2, 1, pdSheet.getLastRow() - 1, pdCols).getDisplayValues() : [];
  var pdRowMap = {};
  for (var p = 0; p < pdRows.length; p++) {
    var pr = pdRows[p];
    if (String(pr[COL_PD.TAHUN] || '').trim() !== tahun) continue;
    if (String(pr[COL_PD.SEMESTER] || '').trim().toLowerCase() !== semester.toLowerCase()) continue;
    if (String(pr[COL_PD.ID_KELAS] || '').trim() !== idKelas) continue;
    var pSid = String(pr[COL_PD.ID_SISWA] || '').trim();
    if (pSid) pdRowMap[pSid] = { rowNum: p + 2, row: pr.slice() };
  }

  var updates = {};
  var appends = [];
  var sids = Object.keys(aggBySiswa);
  var ts = nowJakartaStr();
  for (var k = 0; k < sids.length; k++) {
    var sidK = sids[k];
    var ag = aggBySiswa[sidK];
    var existingPd = pdRowMap[sidK];
    if (existingPd) {
      var nr = existingPd.row;
      while (nr.length < pdCols) nr.push('');
      nr[COL_PD.TIMESTAMP] = ts;
      nr[COL_PD.SAKIT] = String(ag.s);
      nr[COL_PD.IZIN] = String(ag.i);
      nr[COL_PD.ALPHA] = String(ag.a);
      if (ag.tb) nr[COL_PD.TINGGI] = ag.tb;
      if (ag.bb) nr[COL_PD.BERAT] = ag.bb;
      updates[String(existingPd.rowNum)] = nr;
    } else {
      var blank = [];
      for (var c = 0; c < pdCols; c++) blank.push('');
      blank[COL_PD.ID] = 'PD-SYNC-' + sidK + '-' + semester.substring(0, 1);
      blank[COL_PD.TIMESTAMP] = ts;
      blank[COL_PD.TAHUN] = tahun;
      blank[COL_PD.SEMESTER] = semester;
      blank[COL_PD.ID_KELAS] = idKelas;
      blank[COL_PD.ID_SISWA] = sidK;
      blank[COL_PD.PRAMUKA_JAB] = 'Anggota';
      blank[COL_PD.SAKIT] = String(ag.s);
      blank[COL_PD.IZIN] = String(ag.i);
      blank[COL_PD.ALPHA] = String(ag.a);
      blank[COL_PD.TINGGI] = ag.tb;
      blank[COL_PD.BERAT] = ag.bb;
      blank[COL_PD.PENDENGARAN] = 'Normal';
      blank[COL_PD.PENGLIHATAN] = 'Normal';
      blank[COL_PD.GIGI] = 'Bersih';
      blank[COL_PD.DIISI_OLEH] = actorName;
      appends.push(blank);
    }
  }

  if (Object.keys(updates).length > 0) batchUpdateSheetRowsFast(pdSheet, updates, pdCols);
  if (appends.length > 0) pdSheet.getRange(pdSheet.getLastRow() + 1, 1, appends.length, pdCols).setValues(appends);
  return sids.length;
}

/**
 * Agregasi Dashboard Laporan Bulanan lintas kelas & bulan aktif
 */
function getDashboardBulananData(payload) {
  try {
    ensureDatabaseReady();
    payload = payload || {};
    var auth = requireAuthSession(payload.sessionToken);
    if (!auth.ok) return { status: 'error', message: auth.message };

    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var snap = getCachedDatabaseSnapshot(false);
    var settings = getRaporSettings();
    var tahun = sanitizeInputText(payload.tahunAjaran, 20) || settings.tahunAjaran;
    var semester = sanitizeInputText(payload.semester, 20) === 'Genap' ? 'Genap' : 'Ganjil';
    var activeMonths = lbGetActiveMonthsForSemester(semester, settings);
    var bulan = sanitizeInputText(payload.bulan, 30);
    if (!bulan || activeMonths.indexOf(bulan) === -1) bulan = activeMonths[0] || 'Juli';
    var bulanIdx = activeMonths.indexOf(bulan);
    var kelasFilter = sanitizeInputText(payload.idKelas, 40);
    var scopeMode = sanitizeInputText(payload.scopeMode, 20) === 'mine' ? 'mine' : 'school';

    var kelasMap = buildKelasMapInternal();
    if (auth.user.isWaliKelas && auth.user.idKelas) kelasFilter = auth.user.idKelas;
    var gmScope = (typeof parseMapelScopeFilterSet === 'function') ? parseMapelScopeFilterSet(auth.user) : { kelasSet: null };
    var mineKelasSet = (auth.user.isAdmin && scopeMode === 'mine') ? lbResolveMineClassSet(auth.user) : {};
    var applyMineFilter = Object.keys(mineKelasSet).length > 0;

    var scopedKelasList = [];
    var scopedKelasSet = {};
    var kKeys = Object.keys(kelasMap);
    for (var k = 0; k < kKeys.length; k++) {
      var kObj = kelasMap[kKeys[k]];
      if (String(kObj.status || 'Aktif').toLowerCase() !== 'aktif') continue;
      if (gmScope.kelasSet && !gmScope.kelasSet[kObj.idKelas]) continue;
      if (applyMineFilter && !mineKelasSet[kObj.idKelas]) continue;
      if (kelasFilter && kObj.idKelas !== kelasFilter) continue;
      scopedKelasSet[kObj.idKelas] = kObj;
      scopedKelasList.push(kObj);
    }
    scopedKelasList.sort(function (a, b) { return String(a.namaKelas).localeCompare(String(b.namaKelas)); });

    // Siswa aktif
    var sRows = snap.siswa || [];
    var stuById = {};
    var stuByKelas = {};
    var totalStu = 0;
    for (var s = 0; s < sRows.length; s++) {
      var sr = sRows[s];
      if (String(sr[COL_SISWA.STATUS] || 'Aktif').trim().toLowerCase() !== 'aktif') continue;
      var kId = String(sr[COL_SISWA.ID_KELAS] || '').trim();
      var kInfo = scopedKelasSet[kId];
      if (!kInfo) continue;
      var sid = String(sr[COL_SISWA.ID] || '').trim();
      var stObj = {
        idSiswa: sid,
        namaSiswa: formatNamaTitleCase(String(sr[COL_SISWA.NAMA] || '').trim()),
        nis: String(sr[COL_SISWA.NIS] || '').trim(),
        idKelas: kId,
        namaKelas: kInfo.namaKelas,
        namaWaliKelas: kInfo.namaWaliKelas || '-'
      };
      stuById[sid] = stObj;
      if (!stuByKelas[kId]) stuByKelas[kId] = [];
      stuByKelas[kId].push(stObj);
      totalStu += 1;
    }

    var abCfg = settings.aturanBulanan || {};
    var batasKehadiran = Number(abCfg.batasKehadiranMin) > 0 ? Number(abCfg.batasKehadiranMin) : 90;
    var batasAlpha = Number(abCfg.batasAlphaMaks) > 0 ? Number(abCfg.batasAlphaMaks) : 3;

    var lbRows = readSheetValuesFast(ss, SHEET_NAMES.LAPORAN_BULANAN, DB_SCHEMA.LaporanBulanan.length);
    var trendMap = {};
    for (var m = 0; m < activeMonths.length; m++) {
      trendMap[activeMonths[m].toLowerCase()] = { bulan: activeMonths[m], eff: 0, hdr: 0, sakit: 0, izin: 0, alpha: 0, filled: 0 };
    }
    var curClassAgg = {};
    for (var c = 0; c < scopedKelasList.length; c++) {
      curClassAgg[scopedKelasList[c].idKelas] = { eff: 0, hdr: 0, sakit: 0, izin: 0, alpha: 0, filled: 0 };
    }

    var watchlistSiswa = [];
    for (var i = 0; i < lbRows.length; i++) {
      var lr = lbRows[i];
      if (String(lr[COL_LAPORAN_BULANAN.TAHUN] || '').trim() !== tahun) continue;
      if (String(lr[COL_LAPORAN_BULANAN.SEMESTER] || '').trim().toLowerCase() !== semester.toLowerCase()) continue;
      var kIdL = String(lr[COL_LAPORAN_BULANAN.ID_KELAS] || '').trim();
      var sidL = String(lr[COL_LAPORAN_BULANAN.ID_SISWA] || '').trim();
      if (!scopedKelasSet[kIdL] || !stuById[sidL]) continue;

      var blnLow = String(lr[COL_LAPORAN_BULANAN.BULAN] || '').trim().toLowerCase();
      var he = Math.max(1, parseInt(lr[COL_LAPORAN_BULANAN.HARI_EFEKTIF], 10) || 20);
      var skt = Math.max(0, parseInt(lr[COL_LAPORAN_BULANAN.SAKIT], 10) || 0);
      var izn = Math.max(0, parseInt(lr[COL_LAPORAN_BULANAN.IZIN], 10) || 0);
      var alp = Math.max(0, parseInt(lr[COL_LAPORAN_BULANAN.ALPHA], 10) || 0);
      var hdr = Math.max(0, parseInt(lr[COL_LAPORAN_BULANAN.HADIR], 10) || (he - skt - izn - alp));

      if (trendMap[blnLow]) {
        trendMap[blnLow].eff += he;
        trendMap[blnLow].hdr += hdr;
        trendMap[blnLow].sakit += skt;
        trendMap[blnLow].izin += izn;
        trendMap[blnLow].alpha += alp;
        trendMap[blnLow].filled += 1;
      }

      if (blnLow === bulan.toLowerCase()) {
        var ca = curClassAgg[kIdL];
        ca.eff += he; ca.hdr += hdr; ca.sakit += skt; ca.izin += izn; ca.alpha += alp; ca.filled += 1;
        var pctStu = Math.round((hdr / he) * 100);
        if (alp >= batasAlpha || pctStu < batasKehadiran) {
          watchlistSiswa.push({
            idSiswa: sidL,
            namaSiswa: stuById[sidL].namaSiswa,
            idKelas: kIdL,
            namaKelas: stuById[sidL].namaKelas,
            namaWaliKelas: stuById[sidL].namaWaliKelas,
            kehadiranPct: pctStu,
            sakit: skt,
            izin: izn,
            alpha: alp
          });
        }
      }
    }
    watchlistSiswa.sort(function (a, b) { return (b.alpha - a.alpha) || (a.kehadiranPct - b.kehadiranPct); });

    // QA & PD per kelas
    var qaRows = readSheetValuesFast(ss, SHEET_NAMES.NILAI_QA, DB_SCHEMA.NilaiQa.length);
    var pdRows = readSheetValuesFast(ss, SHEET_NAMES.DATA_PD, DB_SCHEMA.DataPengembanganDiri.length);
    var qaFilledByKelas = {};
    var qaIdxSumByKelas = {};
    var qaIdxCntByKelas = {};
    var pdFilledByKelas = {};
    var aspekAgg = {};
    var defAspek = (settings.qaAspekMeta && settings.qaAspekMeta.length === 8) ? settings.qaAspekMeta : DEFAULT_QA_ASPEK_META;
    for (var da = 0; da < defAspek.length; da++) {
      aspekAgg[defAspek[da].noAspek] = { noAspek: defAspek[da].noAspek, kodeAspek: defAspek[da].kodeAspek, namaAspek: defAspek[da].namaAspek, sum: 0, cnt: 0 };
    }
    var indByFase = {};

    for (var q = 0; q < qaRows.length; q++) {
      var qr = qaRows[q];
      if (String(qr[COL_NILAI_QA.TAHUN] || '').trim() !== tahun) continue;
      if (String(qr[COL_NILAI_QA.SEMESTER] || '').trim().toLowerCase() !== semester.toLowerCase()) continue;
      var qKls = String(qr[COL_NILAI_QA.ID_KELAS] || '').trim();
      var qSid = String(qr[COL_NILAI_QA.ID_SISWA] || '').trim();
      if (!scopedKelasSet[qKls] || !stuById[qSid]) continue;
      var skMap = parseJsonSafeServer(qr[COL_NILAI_QA.SKOR_JSON], {});
      if (!skMap || Object.keys(skMap).length === 0) continue;

      qaFilledByKelas[qKls] = (qaFilledByKelas[qKls] || 0) + 1;
      var jenKey = (typeof normalizeQaJenjangServer === 'function')
        ? normalizeQaJenjangServer(scopedKelasSet[qKls].jenjang || scopedKelasSet[qKls].fase)
        : String(scopedKelasSet[qKls].jenjang || '1');
      if (!indByFase[jenKey]) {
        var loadedQ = loadQaIndicatorsForContext(ss, tahun, semester, jenKey);
        indByFase[jenKey] = (loadedQ && loadedQ.indicators) ? loadedQ.indicators : [];
      }
      var bHdrLb = parseJsonSafeServer(qr[COL_NILAI_QA.BULAN_JSON], []);
      var pekanLb = (typeof getQaBulanEffectiveWeeksServer === 'function')
        ? getQaBulanEffectiveWeeksServer(tahun, semester, (Array.isArray(bHdrLb) && bHdrLb.length === 5) ? bHdrLb : null)
        : null;
      var sumList = computeQaAspekSummaryServer(indByFase[jenKey], skMap, settings, pekanLb);
      for (var sl = 0; sl < sumList.length; sl++) {
        if (sumList[sl].hasData) {
          var idxQa = Number(sumList[sl].indeks || 0);
          qaIdxSumByKelas[qKls] = (qaIdxSumByKelas[qKls] || 0) + idxQa;
          qaIdxCntByKelas[qKls] = (qaIdxCntByKelas[qKls] || 0) + 1;
          if (aspekAgg[sumList[sl].noAspek]) {
            aspekAgg[sumList[sl].noAspek].sum += idxQa;
            aspekAgg[sumList[sl].noAspek].cnt += 1;
          }
        }
      }
    }

    for (var p = 0; p < pdRows.length; p++) {
      var pr = pdRows[p];
      if (String(pr[COL_PD.TAHUN] || '').trim() !== tahun) continue;
      if (String(pr[COL_PD.SEMESTER] || '').trim().toLowerCase() !== semester.toLowerCase()) continue;
      var pKls = String(pr[COL_PD.ID_KELAS] || '').trim();
      var pSid = String(pr[COL_PD.ID_SISWA] || '').trim();
      if (!scopedKelasSet[pKls] || !stuById[pSid]) continue;
      if (pr[COL_PD.ICB_NILAI] || pr[COL_PD.SIKAP] || pr[COL_PD.SAKIT] || pr[COL_PD.ALPHA]) {
        pdFilledByKelas[pKls] = (pdFilledByKelas[pKls] || 0) + 1;
      }
    }

    var classComparison = [];
    var totEff = 0, totHdr = 0, totS = 0, totI = 0, totA = 0, totLapFilled = 0;
    var totQaFilled = 0, totQaSum = 0, totQaCnt = 0, patuhCount = 0;

    for (var rk = 0; rk < scopedKelasList.length; rk++) {
      var ko = scopedKelasList[rk];
      var sCount = (stuByKelas[ko.idKelas] || []).length;
      var caK = curClassAgg[ko.idKelas] || { eff: 0, hdr: 0, sakit: 0, izin: 0, alpha: 0, filled: 0 };
      var kehPct = caK.eff > 0 ? Math.round((caK.hdr / caK.eff) * 100) : 0;
      var lapPct = sCount > 0 ? Math.min(100, Math.round((caK.filled / sCount) * 100)) : 0;
      var qaFil = qaFilledByKelas[ko.idKelas] || 0;
      var qaPctK = sCount > 0 ? Math.min(100, Math.round((qaFil / sCount) * 100)) : 0;
      var qaAvgK = (qaIdxCntByKelas[ko.idKelas] > 0) ? Math.round((qaIdxSumByKelas[ko.idKelas] / qaIdxCntByKelas[ko.idKelas]) * 100) / 100 : 0;
      var pdPctK = sCount > 0 ? Math.min(100, Math.round(((pdFilledByKelas[ko.idKelas] || 0) / sCount) * 100)) : 0;

      if (sCount > 0 && lapPct >= 100) patuhCount += 1;
      totEff += caK.eff; totHdr += caK.hdr; totS += caK.sakit; totI += caK.izin; totA += caK.alpha;
      totLapFilled += caK.filled;
      totQaFilled += qaFil;
      totQaSum += (qaIdxSumByKelas[ko.idKelas] || 0);
      totQaCnt += (qaIdxCntByKelas[ko.idKelas] || 0);

      classComparison.push({
        idKelas: ko.idKelas,
        namaKelas: ko.namaKelas,
        fase: ko.fase,
        namaWaliKelas: ko.namaWaliKelas || '-',
        totalSiswa: sCount,
        kehadiranPct: kehPct,
        sakit: caK.sakit,
        izin: caK.izin,
        alpha: caK.alpha,
        qaPct: qaPctK,
        avgQaIndeks: qaAvgK,
        laporanPct: lapPct,
        pdPct: pdPctK
      });
    }

    var monthlyTrend = [];
    for (var tm = 0; tm < activeMonths.length; tm++) {
      var tObj = trendMap[activeMonths[tm].toLowerCase()];
      monthlyTrend.push({
        bulan: tObj.bulan,
        kehadiranPct: tObj.eff > 0 ? Math.round((tObj.hdr / tObj.eff) * 100) : 0,
        totalSakit: tObj.sakit,
        totalIzin: tObj.izin,
        totalAlpha: tObj.alpha,
        filledCount: tObj.filled,
        totalSiswa: totalStu
      });
    }

    var prevKeh = (bulanIdx > 0 && monthlyTrend[bulanIdx - 1]) ? monthlyTrend[bulanIdx - 1].kehadiranPct : null;

    var weakQaAspek = Object.keys(aspekAgg).map(function (key) {
      var it = aspekAgg[key];
      var avgIdx = it.cnt > 0 ? Math.round((it.sum / it.cnt) * 100) / 100 : 0;
      return {
        noAspek: it.noAspek,
        kodeAspek: it.kodeAspek || '',
        namaAspek: it.namaAspek,
        avgIndeks: avgIdx,
        avgPersen: avgIdx > 0 ? Math.round((avgIdx / 2) * 100) : 0,
        hasData: it.cnt > 0
      };
    }).filter(function (x) { return x.hasData; });
    weakQaAspek.sort(function (a, b) { return a.avgIndeks - b.avgIndeks; });

    return {
      status: 'success',
      cacheVersion: snap.ver,
      bulan: bulan,
      activeMonths: activeMonths,
      kpi: {
        kehadiranPct: totEff > 0 ? Math.round((totHdr / totEff) * 100) : 0,
        prevKehadiranPct: prevKeh,
        totalSakit: totS,
        totalIzin: totI,
        totalAlpha: totA,
        qaPct: totalStu > 0 ? Math.min(100, Math.round((totQaFilled / totalStu) * 100)) : 0,
        avgQaIndeks: totQaCnt > 0 ? Math.round((totQaSum / totQaCnt) * 100) / 100 : 0,
        siswaPerhatianCount: watchlistSiswa.length,
        kelasPatuhCount: patuhCount,
        totalKelas: scopedKelasList.length,
        laporanTerisiPct: totalStu > 0 ? Math.min(100, Math.round((totLapFilled / totalStu) * 100)) : 0,
        totalSiswa: totalStu,
        laporanFilledCount: totLapFilled
      },
      monthlyTrend: monthlyTrend,
      classComparison: classComparison,
      watchlistSiswa: watchlistSiswa.slice(0, 25),
      weakQaAspek: weakQaAspek.slice(0, 3)
    };
  } catch (err) {
    Logger.log('Error getDashboardBulananData: ' + err.toString());
    return { status: 'error', message: err.toString() };
  }
}

function buildLaporanBulananPageHtmlServer(st, rec, qaInfo, akadInfo, set, tahun, semester, bulan, logoUri, wmUri, kopBawahUri, hasBreak) {
  rec = rec || {};
  qaInfo = qaInfo || {};
  akadInfo = akadInfo || {};
  var titimangsa = escapeHtmlServer(set.tempatTitimangsa || 'Banjarbaru');
  var tglRapor = escapeHtmlServer(set.tanggalLaporanBulanan || set.tanggalRapor || '');
  var rawWali = String(st.namaWaliKelas || '-').trim();
  var rawKepsek = String(set.namaKepalaSekolah || '-').trim();
  var maxLen = Math.max(rawWali.length, rawKepsek.length);
  var waliHtml = formatSigneeNameHtml(rawWali, maxLen);
  var kepsekHtml = formatSigneeNameHtml(rawKepsek, maxLen);
  var nipKepsek = String(set.nipKepalaSekolah || '').trim();
  var nipLine = nipKepsek ? '<div style="font-size:8.5pt;margin-top:2px;">NIP. ' + escapeHtmlServer(nipKepsek) + '</div>' : '';

  var he = Number(rec.hariEfektif) || 20;
  var hdr = (rec.hadir !== undefined && rec.hadir !== '') ? Number(rec.hadir) : Math.max(0, he - (Number(rec.sakit) || 0) - (Number(rec.izin) || 0) - (Number(rec.alpha) || 0));
  var kehPct = he > 0 ? Math.round((hdr / he) * 100) : 0;

  var bodyHtml = buildIdentityHeaderBlockServer(st, set, tahun, semester) +
    '<div style="font-weight:bold;font-size:9.5pt;margin:6px 0 3px 0;">A. REKAPITULASI KEHADIRAN BULAN ' + escapeHtmlServer(String(bulan || '').toUpperCase()) + '</div>' +
    '<table style="width:100%;border-collapse:collapse;font-size:8.8pt;margin-bottom:8px;">' +
      '<thead><tr style="background:#eef2ff;">' +
        '<th style="border:1pt solid #000;padding:4px;text-align:center;">Hari Efektif</th>' +
        '<th style="border:1pt solid #000;padding:4px;text-align:center;">Hadir</th>' +
        '<th style="border:1pt solid #000;padding:4px;text-align:center;">Sakit (S)</th>' +
        '<th style="border:1pt solid #000;padding:4px;text-align:center;">Izin (I)</th>' +
        '<th style="border:1pt solid #000;padding:4px;text-align:center;">Tanpa Ket. (A)</th>' +
        '<th style="border:1pt solid #000;padding:4px;text-align:center;">Persentase Hadir</th>' +
      '</tr></thead>' +
      '<tbody><tr>' +
        '<td style="border:1pt solid #000;padding:4px;text-align:center;">' + he + ' hari</td>' +
        '<td style="border:1pt solid #000;padding:4px;text-align:center;font-weight:bold;">' + hdr + ' hari</td>' +
        '<td style="border:1pt solid #000;padding:4px;text-align:center;">' + (rec.sakit || 0) + '</td>' +
        '<td style="border:1pt solid #000;padding:4px;text-align:center;">' + (rec.izin || 0) + '</td>' +
        '<td style="border:1pt solid #000;padding:4px;text-align:center;">' + (rec.alpha || 0) + '</td>' +
        '<td style="border:1pt solid #000;padding:4px;text-align:center;font-weight:bold;">' + kehPct + '%</td>' +
      '</tr></tbody>' +
    '</table>' +

    '<div style="font-weight:bold;font-size:9.5pt;margin:6px 0 3px 0;">B. CAPAIAN QUALITY ASSURANCE (QA) &amp; AKADEMIK BERJALAN</div>' +
    '<table style="width:100%;border-collapse:collapse;font-size:8.8pt;margin-bottom:8px;">' +
      '<tr>' +
        '<td style="width:45%;border:1pt solid #000;padding:4px 6px;font-weight:bold;">Capaian Jaminan Mutu (QA) Bulan ' + escapeHtmlServer(bulan) + '</td>' +
        '<td style="border:1pt solid #000;padding:4px 6px;">Indeks Rata-rata: <b>' + escapeHtmlServer(String(qaInfo.avgIndeks !== '' && qaInfo.avgIndeks !== undefined ? qaInfo.avgIndeks : '-')) + '</b> / 2,00 (' + escapeHtmlServer(String(qaInfo.persen !== '' && qaInfo.persen !== undefined ? qaInfo.persen + '%' : 'Belum dinilai')) + ') &bull; ' + (qaInfo.filledCount || 0) + ' indikator terisi</td>' +
      '</tr>' +
      '<tr>' +
        '<td style="border:1pt solid #000;padding:4px 6px;font-weight:bold;">Progres Sumatif Lingkup Materi (LM)</td>' +
        '<td style="border:1pt solid #000;padding:4px 6px;">Rata-rata LM Berjalan: <b>' + escapeHtmlServer(String(akadInfo.avgLm !== '' && akadInfo.avgLm !== undefined ? akadInfo.avgLm : '-')) + '</b> (' + (akadInfo.mapelCount || 0) + ' mata pelajaran tercatat)</td>' +
      '</tr>' +
    '</table>' +

    '<div style="font-weight:bold;font-size:9.5pt;margin:6px 0 3px 0;">C. KEPRIBADIAN, KESEHATAN, LITERASI &amp; EKSTRAKURIKULER</div>' +
    '<table style="width:100%;border-collapse:collapse;font-size:8.8pt;margin-bottom:8px;">' +
      '<tr>' +
        '<td style="width:28%;border:1pt solid #000;padding:4px 6px;font-weight:bold;">Sikap / Disiplin / Kebersihan</td>' +
        '<td style="border:1pt solid #000;padding:4px 6px;">Sikap: <b>' + escapeHtmlServer(rec.sikap || '-') + '</b> &nbsp;|&nbsp; Kedisiplinan: <b>' + escapeHtmlServer(rec.kedisiplinan || '-') + '</b> &nbsp;|&nbsp; Kebersihan: <b>' + escapeHtmlServer(rec.kebersihan || '-') + '</b></td>' +
      '</tr>' +
      '<tr>' +
        '<td style="border:1pt solid #000;padding:4px 6px;font-weight:bold;">Pertumbuhan Fisik</td>' +
        '<td style="border:1pt solid #000;padding:4px 6px;">Tinggi Badan: <b>' + escapeHtmlServer(rec.tinggiBadan || '-') + '</b> cm &nbsp;|&nbsp; Berat Badan: <b>' + escapeHtmlServer(rec.beratBadan || '-') + '</b> kg</td>' +
      '</tr>' +
      '<tr>' +
        '<td style="border:1pt solid #000;padding:4px 6px;font-weight:bold;">Literasi &amp; Ekstrakurikuler</td>' +
        '<td style="border:1pt solid #000;padding:4px 6px;"><b>Buku Dibaca:</b> ' + escapeHtmlServer(rec.bukuLiterasi || '-') + '<br><b>Kegiatan Ekskul:</b> ' + escapeHtmlServer(rec.ekskulCatatan || '-') + '</td>' +
      '</tr>' +
    '</table>' +

    '<div style="font-weight:bold;font-size:9.5pt;margin:6px 0 3px 0;">D. CATATAN WALI KELAS BULAN ' + escapeHtmlServer(String(bulan || '').toUpperCase()) + '</div>' +
    '<div style="border:1pt solid #000;padding:7px 9px;min-height:48px;font-size:9pt;line-height:1.35;margin-bottom:14px;">' +
      escapeHtmlServer(rec.catatanWali || 'Ananda mengikuti kegiatan pembelajaran dan pembiasaan dengan baik pada bulan ini.') +
    '</div>' +

    '<div class="sign-section" style="width:100%;margin-top:12px;font-size:9pt;">' +
      '<table style="width:100%;border-collapse:collapse;"><tr><td style="width:55%;"></td><td style="width:45%;">' +
        '<div>Diberikan di : ' + titimangsa + '</div>' +
        '<div>Tanggal &nbsp;&nbsp;&nbsp;&nbsp;&nbsp;: ' + tglRapor + '</div>' +
      '</td></tr></table>' +
      '<table style="width:100%;border-collapse:collapse;margin-top:14px;text-align:center;"><tr>' +
        '<td style="width:40%;vertical-align:top;">Orang Tua / Wali Murid<div style="height:56px;"></div>(..................................................)</td>' +
        '<td style="width:12%;"></td>' +
        '<td style="width:48%;vertical-align:top;">Wali Kelas<div style="height:56px;"></div>' + waliHtml + '</td>' +
      '</tr></table>' +
      '<div style="text-align:center;margin-top:12px;">Mengetahui,<br>Kepala Sekolah<div style="height:56px;"></div>' + kepsekHtml + nipLine + '</div>' +
    '</div>';

  return wrapUniformSheetHtmlServer(bodyHtml, 'LAPORAN PERKEMBANGAN BULANAN SISWA (' + escapeHtmlServer(String(bulan || '').toUpperCase()) + ')', set, logoUri, wmUri, kopBawahUri, hasBreak);
}

function buildLaporanBulananDocServer(payload, singleIdSiswa) {
  var ws = getLaporanBulananWorkspace(payload);
  if (!ws || ws.status !== 'success') return ws || { status: 'error', message: 'Gagal memuat data.' };

  var set = ws.settings || getRaporSettings();
  var logoUri = (set.tampilkanLogoKop && set.logoSekolahUrl)
    ? fetchImageDataUriCached(set.logoSekolahUrl, 'ROS_KOP_ATAS_' + String(set.logoSekolahUrl).replace(/[^a-zA-Z0-9]/g, '').slice(-16))
    : '';
  var wmUri = (set.tampilkanWatermark && set.watermarkRaporUrl)
    ? fetchImageDataUriCached(set.watermarkRaporUrl, 'ROS_WM_' + String(set.watermarkRaporUrl).replace(/[^a-zA-Z0-9]/g, '').slice(-16))
    : '';
  var kopBawahUri = (set.tampilkanLogoKopBawah && set.logoKopBawahUrl)
    ? fetchImageDataUriCached(set.logoKopBawahUrl, 'ROS_KOP_BAWAH_' + String(set.logoKopBawahUrl).replace(/[^a-zA-Z0-9]/g, '').slice(-16))
    : '';

  var list = ws.students || [];
  if (singleIdSiswa) {
    list = list.filter(function (s) { return s.idSiswa === singleIdSiswa; });
  }
  if (list.length === 0) return { status: 'error', message: 'Siswa tidak ditemukan di kelas ini.' };

  var body = '';
  for (var i = 0; i < list.length; i++) {
    var st = list[i];
    body += buildLaporanBulananPageHtmlServer(
      st,
      ws.recordsBySiswa[st.idSiswa] || {},
      ws.qaBySiswa[st.idSiswa] || {},
      ws.akadBySiswa[st.idSiswa] || {},
      set, ws.tahunAjaran, ws.semester, ws.bulan,
      logoUri, wmUri, kopBawahUri, (i < list.length - 1)
    );
  }

  var isA4 = String(set.ukuranKertas || '').toUpperCase() === 'A4';
  var pageSize = isA4 ? '210mm 297mm portrait' : '215mm 330mm portrait';
  var sheetH = isA4 ? '294.5mm' : '327.5mm';
  var html = '<!DOCTYPE html><html><head><meta charset="utf-8">' +
    '<link href="https://fonts.googleapis.com/css2?family=Archivo+Narrow:ital,wght@0,400;0,700;1,400;1,700&display=swap" rel="stylesheet">' +
    '<style>@page{size:' + pageSize + ';margin:0;}html,body{margin:0;padding:0;color:#000;-webkit-print-color-adjust:exact;print-color-adjust:exact;}.ak-pdf-sheet{position:relative;width:100%;height:' + sheetH + ';max-height:' + sheetH + ';overflow:hidden;box-sizing:border-box;font-family:"Arial Narrow","Archivo Narrow",Arial,sans-serif;}</style>' +
    '</head><body>' + body + '</body></html>';

  return {
    status: 'success',
    html: html,
    stuName: list[0].namaSiswa,
    kelasName: ws.kelasInfo.namaKelas,
    bulan: ws.bulan,
    tahun: ws.tahunAjaran,
    semester: ws.semester
  };
}

function getLaporanBulananPrintHtmlServer(payload) {
  try {
    ensureDatabaseReady();
    payload = payload || {};
    var auth = requireAuthSession(payload.sessionToken);
    if (!auth.ok) return { status: 'error', message: auth.message };
    if (!isDownloadActionAllowedServer(auth.user, 'cetak')) {
      return { status: 'error', message: 'Akses cetak laporan untuk guru sedang dinonaktifkan oleh Admin pada Kontrol Unduhan.' };
    }
    var singleId = (payload.mode === 'all') ? '' : sanitizeInputText(payload.idSiswa, 40);
    var res = buildLaporanBulananDocServer(payload, singleId);
    if (res.status !== 'success') return res;
    return { status: 'success', html: res.html };
  } catch (err) {
    return { status: 'error', message: err.toString() };
  }
}

function generateLaporanBulananPdfServer(payload) {
  try {
    ensureDatabaseReady();
    payload = payload || {};
    var auth = requireAuthSession(payload.sessionToken);
    if (!auth.ok) return { status: 'error', message: auth.message };
    if (!isDownloadActionAllowedServer(auth.user, 'pdf')) {
      return { status: 'error', message: 'Akses unduh PDF untuk guru sedang dinonaktifkan oleh Admin pada Kontrol Unduhan.' };
    }
    var singleId = (payload.mode === 'all') ? '' : sanitizeInputText(payload.idSiswa, 40);
    var res = buildLaporanBulananDocServer(payload, singleId);
    if (res.status !== 'success') return res;
    var blob = Utilities.newBlob(res.html, 'text/html', 'laporan_bulanan.html').getAs('application/pdf');
    var b64 = Utilities.base64Encode(blob.getBytes());
    var tag = singleId ? String(res.stuName || 'Siswa').replace(/[^a-zA-Z0-9]/g, '_') : ('Kelas_' + String(res.kelasName || 'Kls').replace(/[^a-zA-Z0-9]/g, '_'));
    return {
      status: 'success',
      base64: b64,
      filename: 'Laporan_Bulanan_' + String(res.bulan || '') + '_' + tag + '.pdf'
    };
  } catch (err) {
    Logger.log('Error generateLaporanBulananPdfServer: ' + err.toString());
    return { status: 'error', message: err.toString() };
  }
}
