/**
 * ============================================================================
 * E-RAPOR TERPADU SDIT ROBBANI — DASHBOARD TERPADU & PUSAT CETAK PAKET RAPOR
 * ============================================================================
 */

function parseMapelScopeFilterSet(user) {
  var mapelSet = null;
  var kelasSet = null;
  if (user && user.isGuruMapel) {
    if (Array.isArray(user.mapelAmpu) && user.mapelAmpu.length > 0) {
      mapelSet = {};
      for (var i = 0; i < user.mapelAmpu.length; i++) {
        mapelSet[String(user.mapelAmpu[i] || '').trim().toLowerCase()] = true;
      }
    }
    if (Array.isArray(user.kelasAmpu) && user.kelasAmpu.length > 0) {
      kelasSet = {};
      for (var j = 0; j < user.kelasAmpu.length; j++) {
        kelasSet[String(user.kelasAmpu[j] || '').trim()] = true;
      }
    }
  }
  return { mapelSet: mapelSet, kelasSet: kelasSet };
}

/**
 * Agregasi real-time seluruh 4 modul rapor untuk Dashboard Terpadu
 */
function getUnifiedDashboardData(payload) {
  try {
    ensureDatabaseReady();
    payload = payload || {};
    var auth = requireAuthSession(payload.sessionToken);
    if (!auth.ok) return { status: 'error', message: auth.message };

    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var snap = getCachedDatabaseSnapshot(false);
    var settings = getRaporSettings();
    var tahun = sanitizeInputText(payload.tahunAjaran, 20) || settings.tahunAjaran;
    var semester = sanitizeInputText(payload.semester, 20) || settings.semester;
    var semAll = (semester.toLowerCase() === 'semua');
    var semLow = semester.toLowerCase();
    var faseFilter = sanitizeInputText(payload.fase, 5).toUpperCase();
    var kelasFilter = sanitizeInputText(payload.idKelas, 40);

    var kelasMap = buildKelasMapInternal();
    if (auth.user.isWaliKelas && auth.user.idKelas) {
      kelasFilter = auth.user.idKelas;
      if (kelasMap[kelasFilter]) faseFilter = kelasMap[kelasFilter].fase;
    }

    var gmScope = parseMapelScopeFilterSet(auth.user);

    // 1. Kelas masuk cakupan
    var scopedKelasList = [];
    var scopedKelasSet = {};
    var kKeys = Object.keys(kelasMap);
    for (var k = 0; k < kKeys.length; k++) {
      var kObj = kelasMap[kKeys[k]];
      if (String(kObj.status || 'Aktif').toLowerCase() !== 'aktif') continue;
      if (gmScope.kelasSet && !gmScope.kelasSet[kObj.idKelas]) continue;
      if (kelasFilter && kObj.idKelas !== kelasFilter) continue;
      if (faseFilter && kObj.fase !== faseFilter) continue;
      scopedKelasSet[kObj.idKelas] = kObj;
      scopedKelasList.push(kObj);
    }
    scopedKelasList.sort(function (a, b) {
      return String(a.namaKelas || '').localeCompare(String(b.namaKelas || ''));
    });

    // 2. Siswa aktif masuk cakupan
    var sRows = snap.siswa || [];
    var siswaById = {};
    var siswaByKelas = {};
    var scopedStudents = [];
    for (var s = 0; s < sRows.length; s++) {
      var sr = sRows[s];
      if (String(sr[COL_SISWA.STATUS] || 'Aktif').trim().toLowerCase() !== 'aktif') continue;
      var kId = String(sr[COL_SISWA.ID_KELAS] || '').trim();
      var kInfo = scopedKelasSet[kId];
      if (!kInfo) continue;
      var stObj = {
        idSiswa: String(sr[COL_SISWA.ID] || '').trim(),
        namaSiswa: String(sr[COL_SISWA.NAMA] || '').trim(),
        nis: String(sr[COL_SISWA.NIS] || '').trim(),
        idKelas: kId,
        namaKelas: kInfo.namaKelas,
        jenjang: String(kInfo.jenjang || ''),
        fase: String(kInfo.fase || '')
      };
      siswaById[stObj.idSiswa] = stObj;
      if (!siswaByKelas[kId]) siswaByKelas[kId] = [];
      siswaByKelas[kId].push(stObj);
      scopedStudents.push(stObj);
    }

    // 3. Mapel aktif
    var mRows = snap.mapel || [];
    var activeMapels = [];
    var mapelById = {};
    var mapelStatsMap = {};
    for (var m = 0; m < mRows.length; m++) {
      var mr = mRows[m];
      if (String(mr[COL_MAPEL.STATUS] || 'Aktif').trim().toLowerCase() !== 'aktif') continue;
      var mId = String(mr[COL_MAPEL.ID] || '').trim();
      var mName = String(mr[COL_MAPEL.NAMA] || '').trim();
      if (gmScope.mapelSet && !gmScope.mapelSet[mName.toLowerCase()]) continue;
      var mObj = {
        idMapel: mId,
        urutan: parseInt(mr[COL_MAPEL.URUTAN], 10) || (m + 1),
        namaMapel: mName,
        jenjangBerlaku: String(mr[COL_MAPEL.JENJANG] || '1,2,3,4,5,6'),
        kkmDefault: Number(mr[COL_MAPEL.KKM]) || (settings.aturanNilai ? Number(settings.aturanNilai.defaultKkm) : 80) || 80
      };
      activeMapels.push(mObj);
      mapelById[mId] = mObj;
      mapelStatsMap[mId] = {
        idMapel: mId,
        namaMapel: mName,
        sumNilai: 0,
        filledCount: 0,
        remedialCount: 0,
        totalSiswa: 0,
        idKelasSample: scopedKelasList.length ? scopedKelasList[0].idKelas : ''
      };
    }

    // Hitung total slot akademik per mapel & per kelas
    var akTotalSlotByKelas = {};
    var akFilledSlotByKelas = {};
    var totalAkademikSlots = 0;
    for (var kc = 0; kc < scopedKelasList.length; kc++) {
      var kCur = scopedKelasList[kc];
      var stuInK = (siswaByKelas[kCur.idKelas] || []).length;
      var mapCountForK = 0;
      for (var mp = 0; mp < activeMapels.length; mp++) {
        if (activeMapels[mp].jenjangBerlaku.indexOf(kCur.jenjang) !== -1) {
          mapCountForK += 1;
          mapelStatsMap[activeMapels[mp].idMapel].totalSiswa += stuInK;
        }
      }
      akTotalSlotByKelas[kCur.idKelas] = stuInK * mapCountForK;
      akFilledSlotByKelas[kCur.idKelas] = 0;
      totalAkademikSlots += (stuInK * mapCountForK);
    }

    // 4. Baca NilaiAkademik (cached)
    var akRows = readSheetCachedFast(ss, SHEET_NAMES.NILAI_AKAD, DB_SCHEMA[SHEET_NAMES.NILAI_AKAD].length);
    var totalAkFilled = 0;
    var sumAkRapor = 0;
    var remedialList = [];
    var seenAkKey = {};

    for (var a = 0; a < akRows.length; a++) {
      var ar = akRows[a];
      if (String(ar[COL_NILAI_AKAD.TAHUN] || '').trim() !== tahun) continue;
      var aSem = String(ar[COL_NILAI_AKAD.SEMESTER] || '').trim().toLowerCase();
      if (!semAll && aSem !== semLow) continue;
      var aKelas = String(ar[COL_NILAI_AKAD.ID_KELAS] || '').trim();
      var aMapel = String(ar[COL_NILAI_AKAD.ID_MAPEL] || '').trim();
      var aSiswa = String(ar[COL_NILAI_AKAD.ID_SISWA] || '').trim();
      if (!scopedKelasSet[aKelas] || !siswaById[aSiswa] || !mapelById[aMapel]) continue;

      var uniqAk = aSem + '|' + aKelas + '|' + aMapel + '|' + aSiswa;
      if (seenAkKey[uniqAk]) continue;

      var rBulatRaw = ar[COL_NILAI_AKAD.RAPOR_BULAT];
      var sasAsliRaw = ar[COL_NILAI_AKAD.SAS_ASLI];
      var sasFinRaw = ar[COL_NILAI_AKAD.SAS_FINAL];
      var hasVal = (rBulatRaw !== '' && rBulatRaw !== null && rBulatRaw !== undefined && !isNaN(Number(rBulatRaw)));
      if (!hasVal) continue;

      seenAkKey[uniqAk] = true;
      var rNum = Number(rBulatRaw);
      totalAkFilled += 1;
      sumAkRapor += rNum;
      akFilledSlotByKelas[aKelas] = (akFilledSlotByKelas[aKelas] || 0) + 1;

      var ms = mapelStatsMap[aMapel];
      ms.sumNilai += rNum;
      ms.filledCount += 1;

      var kkm = mapelById[aMapel].kkmDefault || 80;
      var sasVal = (sasFinRaw !== '' && !isNaN(Number(sasFinRaw)))
        ? Number(sasFinRaw)
        : ((sasAsliRaw !== '' && !isNaN(Number(sasAsliRaw))) ? Number(sasAsliRaw) : rNum);
      if (rNum < kkm || sasVal < kkm) {
        ms.remedialCount += 1;
        if (remedialList.length < 40) {
          remedialList.push({
            idSiswa: aSiswa,
            namaSiswa: siswaById[aSiswa].namaSiswa,
            idKelas: aKelas,
            namaKelas: siswaById[aSiswa].namaKelas,
            idMapel: aMapel,
            namaMapel: mapelById[aMapel].namaMapel,
            sasAsli: sasAsliRaw,
            sasFinal: sasFinRaw,
            nilaiRaporBulat: rNum,
            kkm: kkm
          });
        }
      }
    }

    // 5. Baca Pengembangan Diri (cached)
    var pdRows = readSheetCachedFast(ss, SHEET_NAMES.DATA_PD, DB_SCHEMA[SHEET_NAMES.DATA_PD].length);
    var pdFilledSet = {};
    var pdFilledByKelas = {};
    for (var p = 0; p < pdRows.length; p++) {
      var pr = pdRows[p];
      if (String(pr[COL_PD.TAHUN] || '').trim() !== tahun) continue;
      var pSem = String(pr[COL_PD.SEMESTER] || '').trim().toLowerCase();
      if (!semAll && pSem !== semLow) continue;
      var pKelas = String(pr[COL_PD.ID_KELAS] || '').trim();
      var pSiswa = String(pr[COL_PD.ID_SISWA] || '').trim();
      if (!scopedKelasSet[pKelas] || !siswaById[pSiswa]) continue;
      var hasPd = Boolean(
        String(pr[COL_PD.ICB_NILAI] || '').trim() ||
        String(pr[COL_PD.LIT_NILAI] || '').trim() ||
        String(pr[COL_PD.PRAMUKA_NILAI] || '').trim() ||
        String(pr[COL_PD.SIKAP] || '').trim()
      );
      if (hasPd && !pdFilledSet[pSiswa]) {
        pdFilledSet[pSiswa] = true;
        pdFilledByKelas[pKelas] = (pdFilledByKelas[pKelas] || 0) + 1;
      }
    }

    // 6. Baca QA (cached) & agregasi 8 aspek
    var qaRows = readSheetCachedFast(ss, SHEET_NAMES.NILAI_QA, DB_SCHEMA[SHEET_NAMES.NILAI_QA].length);
    var aspekMeta = getQaAspekMetaDynamic(settings);
    var aspekAgg = {};
    for (var ax = 0; ax < aspekMeta.length; ax++) {
      aspekAgg[aspekMeta[ax].noAspek] = {
        noAspek: aspekMeta[ax].noAspek,
        kodeAspek: aspekMeta[ax].kodeAspek,
        namaAspek: aspekMeta[ax].namaAspek,
        ketPendek: aspekMeta[ax].ketPendek,
        color: aspekMeta[ax].color,
        sumIdx: 0,
        cnt: 0
      };
    }

    var qaFilledSet = {};
    var qaFilledByKelas = {};
    var qaSumIndeks = 0;
    var qaIndeksCnt = 0;
    var indMasterByJenjang = {};

    for (var q = 0; q < qaRows.length; q++) {
      var qr = qaRows[q];
      if (String(qr[COL_NILAI_QA.TAHUN] || '').trim() !== tahun) continue;
      var qSem = String(qr[COL_NILAI_QA.SEMESTER] || '').trim().toLowerCase();
      if (!semAll && qSem !== semLow) continue;
      var qKelas = String(qr[COL_NILAI_QA.ID_KELAS] || '').trim();
      var qSiswa = String(qr[COL_NILAI_QA.ID_SISWA] || '').trim();
      if (!scopedKelasSet[qKelas] || !siswaById[qSiswa]) continue;

      var skMap = parseJsonSafeServer(qr[COL_NILAI_QA.SKOR_JSON], {});
      if (!skMap || typeof skMap !== 'object' || Object.keys(skMap).length === 0) continue;

      if (!qaFilledSet[qSiswa]) {
        qaFilledSet[qSiswa] = true;
        qaFilledByKelas[qKelas] = (qaFilledByKelas[qKelas] || 0) + 1;
      }

      var kObjQ = scopedKelasSet[qKelas];
      var qFaseKey = kObjQ.fase || ((typeof normalizeQaFaseServer === 'function') ? normalizeQaFaseServer(kObjQ.jenjang) : kObjQ.jenjang);
      var mKey = tahun + '|' + qSem + '|' + qFaseKey;
      if (!indMasterByJenjang[mKey]) {
        var loadedQa = loadQaIndicatorsForContext(ss, tahun, (qSem === 'genap' ? 'Genap' : 'Ganjil'), qFaseKey);
        indMasterByJenjang[mKey] = (loadedQa && loadedQa.indicators) ? loadedQa.indicators : [];
      }
      var sumList = computeQaAspekSummaryServer(indMasterByJenjang[mKey], skMap, settings);
      for (var sl = 0; sl < sumList.length; sl++) {
        var sItem = sumList[sl];
        if (sItem.filledInd > 0) {
          qaSumIndeks += sItem.avgIndeks;
          qaIndeksCnt += 1;
          if (aspekAgg[sItem.noAspek]) {
            aspekAgg[sItem.noAspek].sumIdx += sItem.avgIndeks;
            aspekAgg[sItem.noAspek].cnt += 1;
          }
        }
      }
    }

    // 7. Outstanding Analytics (lewati jika Guru Mapel agar cepat & patuh hak akses)
    var dashOut = null;
    if (!auth.user.isGuruMapel) {
      dashOut = getDashboardAnalytics({
        sessionToken: payload.sessionToken,
        tahunAjaran: tahun,
        semester: semester,
        fase: faseFilter,
        idKelas: kelasFilter,
        namaProgram: payload.namaProgram || '',
        levelFilter: payload.levelFilter || '',
        search: payload.search || '',
        page: payload.page || 1,
        limit: payload.limit || 15
      });
    }

    var outPctByKelas = {};
    if (dashOut && dashOut.status === 'success' && Array.isArray(dashOut.kelasStats)) {
      for (var ok = 0; ok < dashOut.kelasStats.length; ok++) {
        outPctByKelas[dashOut.kelasStats[ok].idKelas] = dashOut.kelasStats[ok].persenLengkap || 0;
      }
    }

    var readinessMatrix = [];
    for (var rk = 0; rk < scopedKelasList.length; rk++) {
      var rkObj = scopedKelasList[rk];
      var rkStuCount = (siswaByKelas[rkObj.idKelas] || []).length;
      var rkAkTot = akTotalSlotByKelas[rkObj.idKelas] || 0;
      var rkAkFil = akFilledSlotByKelas[rkObj.idKelas] || 0;
      var rkPdFil = pdFilledByKelas[rkObj.idKelas] || 0;
      var rkQaFil = qaFilledByKelas[rkObj.idKelas] || 0;
      readinessMatrix.push({
        idKelas: rkObj.idKelas,
        namaKelas: rkObj.namaKelas,
        fase: rkObj.fase,
        namaWaliKelas: rkObj.namaWaliKelas || '-',
        totalSiswa: rkStuCount,
        sasPct: rkAkTot > 0 ? Math.min(100, Math.round((rkAkFil / rkAkTot) * 100)) : 0,
        pdPct: rkStuCount > 0 ? Math.min(100, Math.round((rkPdFil / rkStuCount) * 100)) : 0,
        qaPct: rkStuCount > 0 ? Math.min(100, Math.round((rkQaFil / rkStuCount) * 100)) : 0,
        outPct: outPctByKelas[rkObj.idKelas] || 0
      });
    }

    var mapelStats = [];
    for (var msIdx = 0; msIdx < activeMapels.length; msIdx++) {
      var mItem = mapelStatsMap[activeMapels[msIdx].idMapel];
      if (!mItem || (mItem.totalSiswa === 0 && mItem.filledCount === 0)) continue;
      mapelStats.push({
        idMapel: mItem.idMapel,
        namaMapel: mItem.namaMapel,
        avgNilai: mItem.filledCount > 0 ? Math.round((mItem.sumNilai / mItem.filledCount) * 10) / 10 : 0,
        remedialCount: mItem.remedialCount,
        filledCount: mItem.filledCount,
        totalSiswa: mItem.totalSiswa,
        idKelasSample: mItem.idKelasSample
      });
    }

    var qaAspekStats = aspekMeta.map(function (am) {
      var ag = aspekAgg[am.noAspek];
      var avgIdx = (ag && ag.cnt > 0) ? Math.round((ag.sumIdx / ag.cnt) * 100) / 100 : 0;
      return {
        noAspek: am.noAspek,
        kodeAspek: am.kodeAspek,
        namaAspek: am.namaAspek,
        ketPendek: am.ketPendek,
        color: am.color,
        avgIndeks: avgIdx,
        avgPersen: avgIdx > 0 ? Math.round((avgIdx / 2) * 100) : 0
      };
    });

    var totalStuCount = scopedStudents.length;
    var pdFilledTotal = Object.keys(pdFilledSet).length;
    var qaFilledTotal = Object.keys(qaFilledSet).length;

    return {
      status: 'success',
      cacheVersion: snap.ver,
      kpis: {
        akademik: {
          persen: totalAkademikSlots > 0 ? Math.min(100, Math.round((totalAkFilled / totalAkademikSlots) * 100)) : 0,
          filledCount: totalAkFilled,
          totalSlots: totalAkademikSlots,
          avgScore: totalAkFilled > 0 ? Math.round((sumAkRapor / totalAkFilled) * 10) / 10 : 0
        },
        pd: {
          persen: totalStuCount > 0 ? Math.min(100, Math.round((pdFilledTotal / totalStuCount) * 100)) : 0,
          filledCount: pdFilledTotal,
          totalSiswa: totalStuCount
        },
        qa: {
          persen: totalStuCount > 0 ? Math.min(100, Math.round((qaFilledTotal / totalStuCount) * 100)) : 0,
          filledCount: qaFilledTotal,
          totalSiswa: totalStuCount,
          avgIndeks: qaIndeksCnt > 0 ? Math.round((qaSumIndeks / qaIndeksCnt) * 100) / 100 : 0
        },
        outstanding: (dashOut && dashOut.status === 'success') ? dashOut.kpi : {
          totalSiswa: totalStuCount,
          siswaLengkap: 0,
          persenLengkap: 0,
          persenTuntas: 0,
          perluPendampingan: 0
        }
      },
      readinessMatrix: readinessMatrix,
      mapelStats: mapelStats,
      remedialList: remedialList,
      qaAspekStats: qaAspekStats,
      outstanding: (dashOut && dashOut.status === 'success') ? dashOut : null
    };
  } catch (err) {
    Logger.log('Error getUnifiedDashboardData: ' + err.toString());
    return { status: 'error', message: err.toString() };
  }
}

/**
 * Daftar kesiapan 5 dokumen rapor per siswa untuk Pusat Cetak Paket Rapor
 */
function getPusatCetakReadiness(payload) {
  try {
    ensureDatabaseReady();
    payload = payload || {};
    var auth = requireAuthSession(payload.sessionToken);
    if (!auth.ok) return { status: 'error', message: auth.message };
    if (auth.user.isGuruMapel) {
      return { status: 'error', message: 'Pusat Cetak Rapor khusus untuk Admin dan Wali Kelas.' };
    }

    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var settings = getRaporSettings();
    var tahun = sanitizeInputText(payload.tahunAjaran, 20) || settings.tahunAjaran;
    var semester = sanitizeInputText(payload.semester, 20) || settings.semester;
    var semLow = semester.toLowerCase();
    var kelasMap = buildKelasMapInternal();

    var idKelas = sanitizeInputText(payload.idKelas, 40);
    if (auth.user.isWaliKelas && auth.user.idKelas) idKelas = auth.user.idKelas;
    if (!idKelas || !kelasMap[idKelas]) {
      var firstKeys = Object.keys(kelasMap);
      for (var fk = 0; fk < firstKeys.length; fk++) {
        if (String(kelasMap[firstKeys[fk]].status || 'Aktif').toLowerCase() === 'aktif') {
          idKelas = firstKeys[fk];
          break;
        }
      }
    }
    var kInfo = kelasMap[idKelas];
    if (!kInfo) return { status: 'error', message: 'Kelas tidak ditemukan.' };

    var snap = getCachedDatabaseSnapshot(false);
    var students = [];
    for (var s = 0; s < (snap.siswa || []).length; s++) {
      var sr = snap.siswa[s];
      if (String(sr[COL_SISWA.STATUS] || 'Aktif').trim().toLowerCase() !== 'aktif') continue;
      if (String(sr[COL_SISWA.ID_KELAS] || '').trim() !== idKelas) continue;
      students.push({
        idSiswa: String(sr[COL_SISWA.ID] || '').trim(),
        namaSiswa: String(sr[COL_SISWA.NAMA] || '').trim(),
        nis: String(sr[COL_SISWA.NIS] || '').trim(),
        nisn: String(sr[COL_SISWA.NISN] || '').trim(),
        namaKelas: kInfo.namaKelas
      });
    }
    students.sort(function (a, b) { return a.namaSiswa.localeCompare(b.namaSiswa); });

    // Hitung mapel aktif jenjang ini
    var jenjangMapelCount = 0;
    for (var m = 0; m < (snap.mapel || []).length; m++) {
      var mr = snap.mapel[m];
      if (String(mr[COL_MAPEL.STATUS] || 'Aktif').trim().toLowerCase() !== 'aktif') continue;
      if (String(mr[COL_MAPEL.JENJANG] || '1,2,3,4,5,6').indexOf(String(kInfo.jenjang || '1')) !== -1) {
        jenjangMapelCount += 1;
      }
    }

    // 1. Akademik
    var akRows = readSheetCachedFast(ss, SHEET_NAMES.NILAI_AKAD, DB_SCHEMA[SHEET_NAMES.NILAI_AKAD].length);
    var akCountBySiswa = {};
    for (var a = 0; a < akRows.length; a++) {
      var ar = akRows[a];
      if (String(ar[COL_NILAI_AKAD.TAHUN] || '').trim() !== tahun) continue;
      if (String(ar[COL_NILAI_AKAD.SEMESTER] || '').trim().toLowerCase() !== semLow) continue;
      if (String(ar[COL_NILAI_AKAD.ID_KELAS] || '').trim() !== idKelas) continue;
      if (ar[COL_NILAI_AKAD.RAPOR_BULAT] !== '' && ar[COL_NILAI_AKAD.RAPOR_BULAT] !== undefined) {
        var sidA = String(ar[COL_NILAI_AKAD.ID_SISWA] || '').trim();
        akCountBySiswa[sidA] = (akCountBySiswa[sidA] || 0) + 1;
      }
    }

    // 2. Pengembangan Diri
    var pdRows = readSheetCachedFast(ss, SHEET_NAMES.DATA_PD, DB_SCHEMA[SHEET_NAMES.DATA_PD].length);
    var pdReadyBySiswa = {};
    for (var p = 0; p < pdRows.length; p++) {
      var pr = pdRows[p];
      if (String(pr[COL_PD.TAHUN] || '').trim() !== tahun) continue;
      if (String(pr[COL_PD.SEMESTER] || '').trim().toLowerCase() !== semLow) continue;
      if (String(pr[COL_PD.ID_KELAS] || '').trim() !== idKelas) continue;
      if (String(pr[COL_PD.ICB_NILAI] || '').trim() || String(pr[COL_PD.SIKAP] || '').trim()) {
        pdReadyBySiswa[String(pr[COL_PD.ID_SISWA] || '').trim()] = true;
      }
    }

    // 3. QA
    var qaRows = readSheetCachedFast(ss, SHEET_NAMES.NILAI_QA, DB_SCHEMA[SHEET_NAMES.NILAI_QA].length);
    var qaReadyBySiswa = {};
    var qaBulanHeaders = getDefaultQaBulanHeaders(semester, settings);
    for (var q = 0; q < qaRows.length; q++) {
      var qr = qaRows[q];
      if (String(qr[COL_NILAI_QA.TAHUN] || '').trim() !== tahun) continue;
      if (String(qr[COL_NILAI_QA.SEMESTER] || '').trim().toLowerCase() !== semLow) continue;
      if (String(qr[COL_NILAI_QA.ID_KELAS] || '').trim() !== idKelas) continue;
      var skQ = parseJsonSafeServer(qr[COL_NILAI_QA.SKOR_JSON], {});
      if (skQ && Object.keys(skQ).length > 0) {
        qaReadyBySiswa[String(qr[COL_NILAI_QA.ID_SISWA] || '').trim()] = true;
      }
      var bhQ = parseJsonSafeServer(qr[COL_NILAI_QA.BULAN_JSON], null);
      if (Array.isArray(bhQ) && bhQ.length === 5) qaBulanHeaders = bhQ;
    }

    // 4. Outstanding
    var nRows = snap.nilai || [];
    var outCountBySiswa = {};
    for (var n = 0; n < nRows.length; n++) {
      var nr = nRows[n];
      if (String(nr[COL_NILAI.TAHUN] || '').trim() !== tahun) continue;
      if (String(nr[COL_NILAI.SEMESTER] || '').trim().toLowerCase() !== semLow) continue;
      if (['1', '2', '3', '4'].indexOf(String(nr[COL_NILAI.LEVEL] || '').trim()) !== -1) {
        var sidN = String(nr[COL_NILAI.ID_SISWA] || '').trim();
        outCountBySiswa[sidN] = (outCountBySiswa[sidN] || 0) + 1;
      }
    }

    var qaFilledCount = 0;
    var items = students.map(function (st) {
      var hasAk = (akCountBySiswa[st.idSiswa] || 0) >= Math.max(1, jenjangMapelCount);
      var hasAkPartial = (akCountBySiswa[st.idSiswa] || 0) > 0 && !hasAk;
      var hasPd = Boolean(pdReadyBySiswa[st.idSiswa]);
      var hasQa = Boolean(qaReadyBySiswa[st.idSiswa]);
      if (hasQa) qaFilledCount += 1;
      var hasOut = (outCountBySiswa[st.idSiswa] || 0) > 0;
      return {
        idSiswa: st.idSiswa,
        namaSiswa: st.namaSiswa,
        nis: st.nis,
        nisn: st.nisn,
        namaKelas: st.namaKelas,
        hasilBelajarReady: hasAk,
        hasilBelajarPartial: hasAkPartial,
        akademikMapelCount: akCountBySiswa[st.idSiswa] || 0,
        akademikMapelTotal: jenjangMapelCount,
        pdReady: hasPd,
        qa1Ready: hasQa,
        qa2Ready: hasQa,
        outstandingReady: hasOut
      };
    });

    return {
      status: 'success',
      kelasInfo: kInfo,
      tahunAjaran: tahun,
      semester: semester,
      students: items,
      monthlyPreview: {
        activeMonths: qaBulanHeaders,
        qaFilledStudents: qaFilledCount,
        totalStudents: items.length
      }
    };
  } catch (err) {
    Logger.log('Error getPusatCetakReadiness: ' + err.toString());
    return { status: 'error', message: err.toString() };
  }
}

/**
 * Menggabungkan dokumen rapor terpilih milik 1 siswa menjadi 1 PDF siap cetak
 */
function buildPaketRaporDocumentServer(payload, studentIdList) {
  var idKelas = sanitizeInputText(payload.idKelas, 40);
  var set = getRaporSettings();
  var tahun = sanitizeInputText(payload.tahunAjaran, 20) || set.tahunAjaran;
  var semester = sanitizeInputText(payload.semester, 20) || set.semester;

  var docs = payload.docs || {
    hasilBelajar: true,
    pd: true,
    qa1: true,
    qa2: true,
    outstanding: true
  };

  var logoUri = (set.tampilkanLogoKop && set.logoSekolahUrl)
    ? fetchImageDataUriCached(set.logoSekolahUrl, 'ROS_KOP_ATAS_' + String(set.logoSekolahUrl).replace(/[^a-zA-Z0-9]/g, '').slice(-16))
    : '';
  var wmUri = (set.tampilkanWatermark && set.watermarkRaporUrl)
    ? fetchImageDataUriCached(set.watermarkRaporUrl, 'ROS_WM_' + String(set.watermarkRaporUrl).replace(/[^a-zA-Z0-9]/g, '').slice(-16))
    : '';
  var kopBawahUri = (set.tampilkanLogoKopBawah && set.logoKopBawahUrl)
    ? fetchImageDataUriCached(set.logoKopBawahUrl, 'ROS_KOP_BAWAH_' + String(set.logoKopBawahUrl).replace(/[^a-zA-Z0-9]/g, '').slice(-16))
    : '';

  var raWs = (docs.hasilBelajar || docs.pd)
    ? getRaporAkademikWorkspace({ sessionToken: payload.sessionToken, tahunAjaran: tahun, semester: semester, idKelas: idKelas })
    : null;
  var qaWs = (docs.qa1 || docs.qa2)
    ? getQaWorkspace({ sessionToken: payload.sessionToken, tahunAjaran: tahun, semester: semester, idKelas: idKelas })
    : null;
  var outWs = docs.outstanding
    ? getRaporWorkspaceData({ sessionToken: payload.sessionToken, tahunAjaran: tahun, semester: semester, idKelas: idKelas, page: 1, limit: 200 })
    : null;

  var raById = {};
  if (raWs && raWs.status === 'success') {
    for (var i = 0; i < (raWs.students || []).length; i++) raById[raWs.students[i].idSiswa] = raWs.students[i];
  }
  var qaById = {};
  if (qaWs && qaWs.status === 'success') {
    for (var j = 0; j < (qaWs.students || []).length; j++) qaById[qaWs.students[j].idSiswa] = qaWs.students[j];
  }
  var outById = {};
  if (outWs && outWs.status === 'success') {
    for (var k = 0; k < (outWs.students || []).length; k++) outById[outWs.students[k].idSiswa] = outWs.students[k];
  }

  var segments = [];
  var firstStuName = 'Siswa';
  for (var s = 0; s < studentIdList.length; s++) {
    var sid = studentIdList[s];
    if (!sid) continue;
    var stRa = raById[sid] || null;
    if (stRa) {
      if (firstStuName === 'Siswa' && stRa.namaSiswa) firstStuName = stRa.namaSiswa;
      var nMap = (raWs.nilaiAkademikBySiswa && raWs.nilaiAkademikBySiswa[sid]) ? raWs.nilaiAkademikBySiswa[sid] : {};
      var pdData = (raWs.pdBySiswa && raWs.pdBySiswa[sid]) ? raWs.pdBySiswa[sid] : {};
      if (docs.hasilBelajar) {
        (function (stObj, mList, nObj) {
          segments.push(function (brk) { return buildHasilBelajarPageHtmlServer(stObj, mList, nObj, set, tahun, semester, logoUri, wmUri, kopBawahUri, brk); });
        })(stRa, raWs.mapelList || [], nMap);
      }
      if (docs.pd) {
        (function (stObj, pdCfg, pdObj) {
          segments.push(function (brk) { return buildPengembanganDiriPageHtmlServer(stObj, pdCfg, pdObj, set, tahun, semester, logoUri, wmUri, kopBawahUri, brk); });
        })(stRa, raWs.pdConfig, pdData);
      }
    }
    var stQa = qaById[sid] || null;
    if (stQa) {
      if (firstStuName === 'Siswa' && stQa.namaSiswa) firstStuName = stQa.namaSiswa;
      var skQa = (qaWs.scoresBySiswa && qaWs.scoresBySiswa[sid]) ? qaWs.scoresBySiswa[sid] : {};
      if (docs.qa1) {
        (function (stObj, inds, skObj) {
          segments.push(function (brk) { return buildQa1PageHtmlServer(stObj, inds, skObj, set, tahun, logoUri, wmUri, kopBawahUri, brk); });
        })(stQa, qaWs.indicators || [], skQa);
      }
      if (docs.qa2) {
        (function (stObj, inds, skObj) {
          segments.push(function (brk) { return buildQa2PageHtmlServer(stObj, inds, skObj, set, tahun, logoUri, wmUri, kopBawahUri, brk); });
        })(stQa, qaWs.indicators || [], skQa);
      }
    }
    var stOut = outById[sid] || null;
    if (stOut) {
      if (firstStuName === 'Siswa' && stOut.namaSiswa) firstStuName = stOut.namaSiswa;
      (function (stObj, progs) {
        segments.push(function (brk) { return buildSingleRaporPageHtml(stObj, progs, set, logoUri, wmUri, kopBawahUri, brk); });
      })(stOut, outWs.programs || []);
    }
  }

  if (segments.length === 0) {
    return { status: 'error', message: 'Pilih minimal satu komponen rapor yang tersedia untuk dicetak.' };
  }

  var bodyHtml = '';
  for (var sIdx = 0; sIdx < segments.length; sIdx++) {
    bodyHtml += segments[sIdx](sIdx < segments.length - 1);
  }

  var isA4 = String(set.ukuranKertas || '').toUpperCase() === 'A4';
  var pageSize = isA4 ? '210mm 297mm portrait' : '215mm 330mm portrait';
  var sheetH = isA4 ? '294.5mm' : '327.5mm';
  var kelasInfo = (raWs && raWs.kelasInfo) || (qaWs && qaWs.kelasInfo) || (outWs && outWs.kelasInfo) || {};

  var fullDoc = '<!DOCTYPE html><html><head><meta charset="utf-8">' +
    '<link href="https://fonts.googleapis.com/css2?family=Archivo+Narrow:ital,wght@0,400;0,700;1,400;1,700&display=swap" rel="stylesheet">' +
    '<style>' +
      '@page { size: ' + pageSize + '; margin: 0; }' +
      'html, body { color: #000; margin: 0; padding: 0; -webkit-print-color-adjust: exact; print-color-adjust: exact; }' +
      '.ak-pdf-sheet { position: relative; width: 100%; height: ' + sheetH + '; max-height: ' + sheetH + '; overflow: hidden; box-sizing: border-box; font-family: "Arial Narrow", "Archivo Narrow", Arial, sans-serif; }' +
      '.qa-pdf-sheet { position: relative; width: 100%; height: ' + sheetH + '; max-height: ' + sheetH + '; overflow: hidden; box-sizing: border-box; font-family: "Times New Roman", serif; }' +
      '.out-pdf-sheet { position: relative; width: 100%; height: ' + sheetH + '; max-height: ' + sheetH + '; overflow: hidden; box-sizing: border-box; font-family: "Arial Narrow", "Archivo Narrow", Arial, sans-serif; font-size: 12pt; line-height: 1.35; }' +
      '.sign-section { width: 100%; margin-top: 16px; page-break-inside: avoid; }' +
    '</style></head><body>' + bodyHtml + '</body></html>';

  return {
    status: 'success',
    fullDoc: fullDoc,
    ukuranKertas: set.ukuranKertas || 'F4',
    stuName: firstStuName,
    kelasName: kelasInfo.namaKelas || 'Kelas',
    tahun: tahun,
    semester: semester,
    pageCount: segments.length
  };
}

function getClassActiveStudentIdsForPrint(idKelas) {
  var snap = getCachedDatabaseSnapshot(false);
  var sRows = snap.siswa || [];
  var list = [];
  for (var i = 0; i < sRows.length; i++) {
    var sr = sRows[i];
    if (String(sr[COL_SISWA.ID_KELAS] || '').trim() !== idKelas) continue;
    if (String(sr[COL_SISWA.STATUS] || 'Aktif').trim().toLowerCase() !== 'aktif') continue;
    list.push({ id: String(sr[COL_SISWA.ID] || '').trim(), nama: String(sr[COL_SISWA.NAMA] || '').trim() });
  }
  list.sort(function (a, b) { return a.nama.localeCompare(b.nama); });
  return list.map(function (x) { return x.id; });
}

function generatePaketRaporSiswaPDFServer(payload) {
  try {
    ensureDatabaseReady();
    payload = payload || {};
    var auth = requireAuthSession(payload.sessionToken);
    if (!auth.ok) return { status: 'error', message: auth.message };
    if (auth.user.isGuruMapel) {
      return { status: 'error', message: 'Cetak Paket Rapor khusus untuk Admin dan Wali Kelas.' };
    }

    var idKelas = sanitizeInputText(payload.idKelas, 40);
    var idSiswa = sanitizeInputText(payload.idSiswa, 40);
    if (auth.user.isWaliKelas && auth.user.idKelas) idKelas = auth.user.idKelas;
    if (!idKelas || !idSiswa) return { status: 'error', message: 'Parameter siswa atau kelas tidak lengkap.' };

    payload.idKelas = idKelas;
    var docRes = buildPaketRaporDocumentServer(payload, [idSiswa]);
    if (docRes.status !== 'success') return docRes;

    var blob = Utilities.newBlob(docRes.fullDoc, 'text/html', 'paket_rapor.html').getAs('application/pdf');
    var b64 = Utilities.base64Encode(blob.getBytes());
    var safeName = String(docRes.stuName || 'Siswa').replace(/[^a-zA-Z0-9]/g, '_');

    return {
      status: 'success',
      base64: b64,
      filename: 'Paket_Rapor_' + safeName + '_' + docRes.tahun.replace(/\//g, '-') + '_' + docRes.semester + '.pdf'
    };
  } catch (err) {
    Logger.log('Error generatePaketRaporSiswaPDFServer: ' + err.toString());
    return { status: 'error', message: err.toString() };
  }
}

function getPaketRaporPrintHtmlServer(payload) {
  try {
    ensureDatabaseReady();
    payload = payload || {};
    var auth = requireAuthSession(payload.sessionToken);
    if (!auth.ok) return { status: 'error', message: auth.message };
    if (auth.user.isGuruMapel) {
      return { status: 'error', message: 'Cetak Paket Rapor khusus untuk Admin dan Wali Kelas.' };
    }

    var idKelas = sanitizeInputText(payload.idKelas, 40);
    var idSiswa = sanitizeInputText(payload.idSiswa, 40);
    if (auth.user.isWaliKelas && auth.user.idKelas) idKelas = auth.user.idKelas;
    if (!idKelas) return { status: 'error', message: 'Parameter kelas tidak lengkap.' };

    var idList = (payload.mode === 'all' || !idSiswa)
      ? getClassActiveStudentIdsForPrint(idKelas)
      : [idSiswa];
    if (idList.length === 0) return { status: 'error', message: 'Tidak ada siswa aktif di kelas ini.' };

    payload.idKelas = idKelas;
    var docRes = buildPaketRaporDocumentServer(payload, idList);
    if (docRes.status !== 'success') return docRes;

    return {
      status: 'success',
      html: docRes.fullDoc,
      title: (idList.length > 1) ? ('Paket Rapor Kelas ' + docRes.kelasName) : ('Paket Rapor - ' + docRes.stuName),
      ukuranKertas: docRes.ukuranKertas,
      pageCount: docRes.pageCount
    };
  } catch (err) {
    Logger.log('Error getPaketRaporPrintHtmlServer: ' + err.toString());
    return { status: 'error', message: err.toString() };
  }
}

function generatePaketRaporKelasPDFServer(payload) {
  try {
    ensureDatabaseReady();
    payload = payload || {};
    var auth = requireAuthSession(payload.sessionToken);
    if (!auth.ok) return { status: 'error', message: auth.message };
    if (auth.user.isGuruMapel) {
      return { status: 'error', message: 'Unduh Paket Rapor Kelas khusus untuk Admin dan Wali Kelas.' };
    }

    var idKelas = sanitizeInputText(payload.idKelas, 40);
    if (auth.user.isWaliKelas && auth.user.idKelas) idKelas = auth.user.idKelas;
    if (!idKelas) return { status: 'error', message: 'Parameter kelas tidak lengkap.' };

    var idList = getClassActiveStudentIdsForPrint(idKelas);
    if (idList.length === 0) return { status: 'error', message: 'Tidak ada siswa aktif di kelas ini.' };

    payload.idKelas = idKelas;
    var docRes = buildPaketRaporDocumentServer(payload, idList);
    if (docRes.status !== 'success') return docRes;

    var blob = Utilities.newBlob(docRes.fullDoc, 'text/html', 'paket_rapor_kelas.html').getAs('application/pdf');
    var b64 = Utilities.base64Encode(blob.getBytes());
    var safeKelas = String(docRes.kelasName || 'Kelas').replace(/[^a-zA-Z0-9]/g, '_');

    return {
      status: 'success',
      base64: b64,
      filename: 'Paket_Rapor_Kelas_' + safeKelas + '_' + docRes.tahun.replace(/\//g, '-') + '_' + docRes.semester + '.pdf'
    };
  } catch (err) {
    Logger.log('Error generatePaketRaporKelasPDFServer: ' + err.toString());
    return { status: 'error', message: err.toString() };
  }
}
