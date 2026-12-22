/**
 * ============================================================================
 * E-RAPOR TERPADU SDIT ROBBANI — DASHBOARD TERPADU & PUSAT CETAK PAKET RAPOR
 * ============================================================================
 */

function parseMapelScopeFilterSet(user, scopeMode) {
  var mapelSet = null;
  var kelasSet = null;
  var applyMapelScope = Boolean(user && (user.isGuruMapel || (user.isAdmin && scopeMode === 'mine' && user.hasGuruMapel)));
  var applyWaliScope = Boolean(user && user.isAdmin && scopeMode === 'mine' && user.hasWaliKelas && user.idKelas);

  if (applyMapelScope) {
    if (Array.isArray(user.mapelAmpu) && user.mapelAmpu.length > 0 && !applyWaliScope) {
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
  if (applyWaliScope) {
    if (!kelasSet) kelasSet = {};
    kelasSet[String(user.idKelas || '').trim()] = true;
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

    var scopeMode = sanitizeInputText(payload.scopeMode, 20) || 'school';
    var gmScope = parseMapelScopeFilterSet(auth.user, scopeMode);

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
    var aturanNilai = (settings && settings.aturanNilai) ? settings.aturanNilai : {};
    var cutA = Number(aturanNilai.predikatA) || 90;
    var cutB = Number(aturanNilai.predikatB) || 80;
    var cutC = Number(aturanNilai.predikatC) || 70;
    var aturanBulanan = (settings && settings.aturanBulanan) ? settings.aturanBulanan : {};
    var batasKehadiranMin = Number(aturanBulanan.batasKehadiranMin) || 90;
    var batasAlphaMaks = Number(aturanBulanan.batasAlphaMaks) || 3;
    var ketuntasan = { totalDinilai: 0, totalTuntas: 0, persenTuntas: 0, totalRemedial: 0, distribusi: { A: 0, B: 0, C: 0, D: 0 } };
    var akMinScore = null;
    var akMaxScore = null;
    var hmCellAgg = {};
    var stuSumMap = {};
    var stuMapelScore = {};
    var lmSasAgg = {};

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
      var rataLmRaw = ar[COL_NILAI_AKAD.RATA_LM];
      var hasVal = (rBulatRaw !== '' && rBulatRaw !== null && rBulatRaw !== undefined && !isNaN(Number(rBulatRaw)));
      if (!hasVal) continue;

      seenAkKey[uniqAk] = true;
      var rNum = Number(rBulatRaw);
      totalAkFilled += 1;
      sumAkRapor += rNum;
      if (akMinScore === null || rNum < akMinScore) akMinScore = rNum;
      if (akMaxScore === null || rNum > akMaxScore) akMaxScore = rNum;
      akFilledSlotByKelas[aKelas] = (akFilledSlotByKelas[aKelas] || 0) + 1;

      var ms = mapelStatsMap[aMapel];
      ms.sumNilai += rNum;
      ms.filledCount += 1;

      var kkm = mapelById[aMapel].kkmDefault || 80;
      ketuntasan.totalDinilai += 1;
      if (rNum >= cutA) ketuntasan.distribusi.A += 1;
      else if (rNum >= cutB) ketuntasan.distribusi.B += 1;
      else if (rNum >= cutC) ketuntasan.distribusi.C += 1;
      else ketuntasan.distribusi.D += 1;

      var hmKey = aKelas + '|' + aMapel;
      if (!hmCellAgg[hmKey]) hmCellAgg[hmKey] = { sum: 0, cnt: 0, tuntasCnt: 0, remedialCnt: 0 };
      hmCellAgg[hmKey].sum += rNum;
      hmCellAgg[hmKey].cnt += 1;

      if (!stuSumMap[aSiswa]) stuSumMap[aSiswa] = { sum: 0, cnt: 0, remList: [] };
      stuSumMap[aSiswa].sum += rNum;
      stuSumMap[aSiswa].cnt += 1;
      stuMapelScore[aSiswa + '|' + aMapel] = rNum;

      if (rNum >= kkm) {
        ketuntasan.totalTuntas += 1;
        hmCellAgg[hmKey].tuntasCnt += 1;
      } else {
        hmCellAgg[hmKey].remedialCnt += 1;
        stuSumMap[aSiswa].remList.push(mapelById[aMapel].namaMapel + ' (' + rNum + ')');
      }

      if (!lmSasAgg[aMapel]) lmSasAgg[aMapel] = { sumLm: 0, cntLm: 0, sumSas: 0, cntSas: 0 };
      if (rataLmRaw !== '' && rataLmRaw !== null && !isNaN(Number(rataLmRaw))) {
        lmSasAgg[aMapel].sumLm += Number(rataLmRaw);
        lmSasAgg[aMapel].cntLm += 1;
      }

      var hasSasNumeric = (sasFinRaw !== '' && !isNaN(Number(sasFinRaw))) || (sasAsliRaw !== '' && !isNaN(Number(sasAsliRaw)));
      var sasVal = (sasFinRaw !== '' && !isNaN(Number(sasFinRaw)))
        ? Number(sasFinRaw)
        : ((sasAsliRaw !== '' && !isNaN(Number(sasAsliRaw))) ? Number(sasAsliRaw) : rNum);
      if (hasSasNumeric) {
        lmSasAgg[aMapel].sumSas += sasVal;
        lmSasAgg[aMapel].cntSas += 1;
      }
      if (rNum < kkm || sasVal < kkm) {
        ms.remedialCount += 1;
        ketuntasan.totalRemedial += 1;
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
    var pdAlphaBySiswa = {};
    for (var p = 0; p < pdRows.length; p++) {
      var pr = pdRows[p];
      if (String(pr[COL_PD.TAHUN] || '').trim() !== tahun) continue;
      var pSem = String(pr[COL_PD.SEMESTER] || '').trim().toLowerCase();
      if (!semAll && pSem !== semLow) continue;
      var pKelas = String(pr[COL_PD.ID_KELAS] || '').trim();
      var pSiswa = String(pr[COL_PD.ID_SISWA] || '').trim();
      if (!scopedKelasSet[pKelas] || !siswaById[pSiswa]) continue;
      var pAlphaNum = Number(pr[COL_PD.ALPHA]) || 0;
      if (pAlphaNum > (pdAlphaBySiswa[pSiswa] || 0)) pdAlphaBySiswa[pSiswa] = pAlphaNum;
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
      var qJenKey = (typeof normalizeQaJenjangServer === 'function') ? normalizeQaJenjangServer(kObjQ.jenjang || kObjQ.fase) : String(kObjQ.jenjang || '1');
      var mKey = tahun + '|' + qSem + '|' + qJenKey;
      if (!indMasterByJenjang[mKey]) {
        var loadedQa = loadQaIndicatorsForContext(ss, tahun, (qSem === 'genap' ? 'Genap' : 'Ganjil'), qJenKey);
        indMasterByJenjang[mKey] = (loadedQa && loadedQa.indicators) ? loadedQa.indicators : [];
      }
      var bHdrQ = parseJsonArraySafe(qr[COL_NILAI_QA.BULAN_JSON]);
      var qPekan = (typeof getQaBulanEffectiveWeeksServer === 'function')
        ? getQaBulanEffectiveWeeksServer(tahun, (qSem === 'genap' ? 'Genap' : 'Ganjil'), bHdrQ.length === 5 ? bHdrQ : null)
        : null;
      var sumList = computeQaAspekSummaryServer(indMasterByJenjang[mKey], skMap, settings, qPekan);
      for (var sl = 0; sl < sumList.length; sl++) {
        var sItem = sumList[sl];
        if (sItem.hasData) {
          var idxVal = Number(sItem.indeks || 0);
          qaSumIndeks += idxVal;
          qaIndeksCnt += 1;
          if (aspekAgg[sItem.noAspek]) {
            aspekAgg[sItem.noAspek].sumIdx += idxVal;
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

    ketuntasan.persenTuntas = ketuntasan.totalDinilai > 0
      ? Math.round((ketuntasan.totalTuntas / ketuntasan.totalDinilai) * 100)
      : 0;

    // 8. Heatmap Kelas x Mapel
    var hmMapels = activeMapels.map(function (am) {
      return { idMapel: am.idMapel, namaMapel: am.namaMapel, kkm: am.kkmDefault };
    });
    var hmRows = scopedKelasList.map(function (kl) {
      return {
        idKelas: kl.idKelas,
        namaKelas: kl.namaKelas,
        cells: hmMapels.map(function (hmM) {
          var ag = hmCellAgg[kl.idKelas + '|' + hmM.idMapel];
          if (!ag || ag.cnt <= 0) return { avg: 0, pctTuntas: 0, count: 0 };
          return {
            avg: Math.round((ag.sum / ag.cnt) * 10) / 10,
            pctTuntas: Math.round((ag.tuntasCnt / ag.cnt) * 100),
            count: ag.cnt
          };
        })
      };
    });

    // 9. Selisih LM vs SAS per Mapel
    var selisihLmSas = [];
    for (var lmIdx = 0; lmIdx < activeMapels.length; lmIdx++) {
      var amLm = activeMapels[lmIdx];
      var lAg = lmSasAgg[amLm.idMapel];
      if (!lAg || (lAg.cntLm === 0 && lAg.cntSas === 0)) continue;
      var avgLm = lAg.cntLm > 0 ? Math.round((lAg.sumLm / lAg.cntLm) * 10) / 10 : '';
      var avgSas = lAg.cntSas > 0 ? Math.round((lAg.sumSas / lAg.cntSas) * 10) / 10 : '';
      var diffVal = (avgLm !== '' && avgSas !== '') ? Math.round((avgSas - avgLm) * 10) / 10 : '';
      selisihLmSas.push({
        idMapel: amLm.idMapel,
        namaMapel: amLm.namaMapel,
        avgLm: avgLm,
        avgSas: avgSas,
        selisih: diffVal
      });
    }

    // 10. Top 10 Siswa Berprestasi & Early Warning System (Akademik + Kehadiran Bulanan)
    var activeMonths = (typeof lbGetActiveMonthsForSemester === 'function')
      ? lbGetActiveMonthsForSemester(semAll ? settings.semester : semester, settings)
      : ['Juli', 'Agt', 'Sept', 'Okt', 'Nov'];
    var bulanAktif = sanitizeInputText(payload.bulan, 30);
    if (!bulanAktif || activeMonths.indexOf(bulanAktif) === -1) {
      bulanAktif = activeMonths[activeMonths.length - 1] || activeMonths[0] || 'Juli';
    }
    var bulanLow = String(bulanAktif || '').toLowerCase();

    var lbRowsDash = readSheetCachedFast(ss, SHEET_NAMES.LAPORAN_BULANAN, DB_SCHEMA.LaporanBulanan.length);
    var lbStatsBySiswa = {};
    var lbCurMonthByKelas = {};
    var totBulEff = 0, totBulHdr = 0, totBulS = 0, totBulI = 0, totBulA = 0, totBulTel = 0;
    for (var lbI = 0; lbI < lbRowsDash.length; lbI++) {
      var lbr = lbRowsDash[lbI];
      if (String(lbr[COL_LAPORAN_BULANAN.TAHUN] || '').trim() !== tahun) continue;
      var lbSem = String(lbr[COL_LAPORAN_BULANAN.SEMESTER] || '').trim().toLowerCase();
      if (!semAll && lbSem !== semLow) continue;
      var lbSid = String(lbr[COL_LAPORAN_BULANAN.ID_SISWA] || '').trim();
      var lbKls = String(lbr[COL_LAPORAN_BULANAN.ID_KELAS] || '').trim();
      if (!siswaById[lbSid]) continue;
      var lEff = Number(lbr[COL_LAPORAN_BULANAN.HARI_EFEKTIF]) || 0;
      var lHdr = Number(lbr[COL_LAPORAN_BULANAN.HADIR]) || 0;
      var lS = Number(lbr[COL_LAPORAN_BULANAN.SAKIT]) || 0;
      var lI = Number(lbr[COL_LAPORAN_BULANAN.IZIN]) || 0;
      var lA = Number(lbr[COL_LAPORAN_BULANAN.ALPHA]) || 0;
      var lTel = Number(lbr[COL_LAPORAN_BULANAN.TERLAMBAT]) || 0;
      if (!lbStatsBySiswa[lbSid]) lbStatsBySiswa[lbSid] = { sumEf: 0, sumHd: 0, sumAl: 0, sumTel: 0 };
      lbStatsBySiswa[lbSid].sumEf += lEff;
      lbStatsBySiswa[lbSid].sumHd += lHdr;
      lbStatsBySiswa[lbSid].sumAl += lA;
      lbStatsBySiswa[lbSid].sumTel += lTel;

      var lbM = String(lbr[COL_LAPORAN_BULANAN.BULAN] || '').trim().toLowerCase();
      if (lbM === bulanLow) {
        if (!lbCurMonthByKelas[lbKls]) lbCurMonthByKelas[lbKls] = { eff: 0, hdr: 0, s: 0, i: 0, a: 0, tel: 0, filled: 0 };
        lbCurMonthByKelas[lbKls].eff += lEff;
        lbCurMonthByKelas[lbKls].hdr += lHdr;
        lbCurMonthByKelas[lbKls].s += lS;
        lbCurMonthByKelas[lbKls].i += lI;
        lbCurMonthByKelas[lbKls].a += lA;
        lbCurMonthByKelas[lbKls].tel += lTel;
        lbCurMonthByKelas[lbKls].filled += 1;
        totBulEff += lEff; totBulHdr += lHdr; totBulS += lS; totBulI += lI; totBulA += lA; totBulTel += lTel;
      }
    }

    var topStudents = [];
    var earlyWarning = [];
    for (var stIdx = 0; stIdx < scopedStudents.length; stIdx++) {
      var stItem = scopedStudents[stIdx];
      var sSum = stuSumMap[stItem.idSiswa];
      if (sSum && sSum.cnt > 0) {
        topStudents.push({
          idSiswa: stItem.idSiswa,
          namaSiswa: formatNamaTitleCase(stItem.namaSiswa),
          idKelas: stItem.idKelas,
          namaKelas: stItem.namaKelas,
          avgNilai: Math.round((sSum.sum / sSum.cnt) * 10) / 10
        });
      }
      var lAgg = lbStatsBySiswa[stItem.idSiswa];
      var totalAlpha = lAgg ? lAgg.sumAl : (pdAlphaBySiswa[stItem.idSiswa] || 0);
      var kehadiranPct = (lAgg && lAgg.sumEf > 0) ? Math.round((lAgg.sumHd / lAgg.sumEf) * 100) : null;
      var remArr = (sSum && Array.isArray(sSum.remList)) ? sSum.remList : [];
      var needsWarning = auth.user.isGuruMapel
        ? (remArr.length > 0)
        : (remArr.length > 0 || totalAlpha >= batasAlphaMaks || (kehadiranPct !== null && kehadiranPct < batasKehadiranMin));
      if (needsWarning) {
        earlyWarning.push({
          idSiswa: stItem.idSiswa,
          namaSiswa: formatNamaTitleCase(stItem.namaSiswa),
          idKelas: stItem.idKelas,
          namaKelas: stItem.namaKelas,
          belumTuntasCount: remArr.length,
          mapelBelumTuntas: remArr.length > 0 ? remArr.slice(0, 4).join(', ') + (remArr.length > 4 ? ' (+' + (remArr.length - 4) + ')' : '') : '',
          totalAlpha: totalAlpha,
          kehadiranPct: kehadiranPct,
          riskScore: (remArr.length * 3) + totalAlpha + (kehadiranPct !== null && kehadiranPct < batasKehadiranMin ? 2 : 0)
        });
      }
    }
    topStudents.sort(function (a, b) { return b.avgNilai - a.avgNilai; });
    topStudents = topStudents.slice(0, 10);
    earlyWarning.sort(function (a, b) { return b.riskScore - a.riskScore; });
    earlyWarning = earlyWarning.slice(0, 20);

    // 11. Top Soal SAS Tersulit (tingkat kesukaran terendah dari SkorSas)
    var konfRowsDash = readSheetCachedFast(ss, SHEET_NAMES.KONFIG_SAS, DB_SCHEMA.KonfigurasiSas.length);
    var konfExpByCtx = {};
    for (var kf = 0; kf < konfRowsDash.length; kf++) {
      var kfr = konfRowsDash[kf];
      if (String(kfr[COL_KONFIG_SAS.TAHUN] || '').trim() !== tahun) continue;
      var kfSem = String(kfr[COL_KONFIG_SAS.SEMESTER] || '').trim().toLowerCase();
      if (!semAll && kfSem !== semLow) continue;
      var kfKls = String(kfr[COL_KONFIG_SAS.ID_KELAS] || '').trim();
      var kfMpl = String(kfr[COL_KONFIG_SAS.ID_MAPEL] || '').trim();
      if (!scopedKelasSet[kfKls] || !mapelById[kfMpl]) continue;
      var ctxKey = kfSem + '|' + kfKls + '|' + kfMpl;
      if (typeof expandSasQuestionList === 'function') {
        konfExpByCtx[ctxKey] = expandSasQuestionList(parseJsonSafeServer(kfr[COL_KONFIG_SAS.STRUKTUR_JSON], null));
      }
    }
    var skorSasDash = readSheetCachedFast(ss, SHEET_NAMES.SKOR_SAS, DB_SCHEMA.SkorSas.length);
    var qAggMap = {};
    var sasAnalyzedCtxMap = {};
    for (var sk = 0; sk < skorSasDash.length; sk++) {
      var skr = skorSasDash[sk];
      if (String(skr[COL_SKOR_SAS.TAHUN] || '').trim() !== tahun) continue;
      var skSem = String(skr[COL_SKOR_SAS.SEMESTER] || '').trim().toLowerCase();
      if (!semAll && skSem !== semLow) continue;
      var skKls = String(skr[COL_SKOR_SAS.ID_KELAS] || '').trim();
      var skMpl = String(skr[COL_SKOR_SAS.ID_MAPEL] || '').trim();
      var skSid = String(skr[COL_SKOR_SAS.ID_SISWA] || '').trim();
      if (!scopedKelasSet[skKls] || !mapelById[skMpl] || !siswaById[skSid]) continue;
      var arrSk = parseJsonSafeServer(skr[COL_SKOR_SAS.SKOR_JSON], []);
      if (!Array.isArray(arrSk) || arrSk.length === 0) continue;
      sasAnalyzedCtxMap[skKls + '|' + skMpl] = true;
      var skCtx = skSem + '|' + skKls + '|' + skMpl;
      var expObj = konfExpByCtx[skCtx] || ((typeof expandSasQuestionList === 'function') ? expandSasQuestionList(null) : null);
      var qMeta = (expObj && Array.isArray(expObj.questions)) ? expObj.questions : [];
      for (var qi = 0; qi < arrSk.length; qi++) {
        if (arrSk[qi] === '' || arrSk[qi] === null || isNaN(Number(arrSk[qi]))) continue;
        var bbt = (qMeta[qi] && Number(qMeta[qi].bobot) > 0) ? Number(qMeta[qi].bobot) : 1;
        var qKey = skKls + '|' + skMpl + '|' + qi;
        if (!qAggMap[qKey]) {
          qAggMap[qKey] = {
            namaKelas: scopedKelasSet[skKls].namaKelas,
            namaMapel: mapelById[skMpl].namaMapel,
            noSoal: qi + 1,
            sumScore: 0,
            sumMax: 0,
            cnt: 0
          };
        }
        qAggMap[qKey].sumScore += Number(arrSk[qi]);
        qAggMap[qKey].sumMax += bbt;
        qAggMap[qKey].cnt += 1;
      }
    }
    var soalTersulit = [];
    var qKeys = Object.keys(qAggMap);
    for (var qk = 0; qk < qKeys.length; qk++) {
      var qaIt = qAggMap[qKeys[qk]];
      if (qaIt.cnt <= 0 || qaIt.sumMax <= 0) continue;
      var tkPct = Math.round((qaIt.sumScore / qaIt.sumMax) * 100);
      soalTersulit.push({
        namaKelas: qaIt.namaKelas,
        namaMapel: qaIt.namaMapel,
        noSoal: qaIt.noSoal,
        tkPct: tkPct,
        responden: qaIt.cnt
      });
    }
    soalTersulit.sort(function (a, b) { return a.tkPct - b.tkPct; });
    soalTersulit = soalTersulit.slice(0, 10);

    // 10. Profil & Statistik Sekolah (Point 1: Admin = global + filter; Guru/Walas = kelas & mapel terfilter)
    var usrRows = readSheetCachedFast(ss, SHEET_NAMES.PENGGUNA, DB_SCHEMA.DataPengguna.length);
    var totGuruAktif = 0, totWaliAktif = 0, totMapelAktif = 0, totAdminAktif = 0;
    var guruSetByKelas = {};
    var addGuruToKelasSet = function (kIdG, guruNameOrId) {
      var kk = String(kIdG || '').trim();
      var gg = String(guruNameOrId || '').trim().toLowerCase();
      if (!kk || !gg) return;
      if (!guruSetByKelas[kk]) guruSetByKelas[kk] = {};
      guruSetByKelas[kk][gg] = true;
    };

    var profKeys = Object.keys(kelasMap);
    var profKelasAll = [];
    var profKelasActiveSet = {};
    var profJenjangMap = {};
    var profRombelCountMap = {};
    for (var pk = 0; pk < profKeys.length; pk++) {
      var pko = kelasMap[profKeys[pk]];
      if (String(pko.status || 'Aktif').toLowerCase() !== 'aktif') continue;
      profKelasActiveSet[pko.idKelas] = pko;
      profKelasAll.push(pko);
      var pJn = String(pko.jenjang || '').trim() || '-';
      if (!profJenjangMap[pJn]) profJenjangMap[pJn] = { jenjang: pJn, label: 'Kelas ' + pJn, siswaCount: 0, rombelCount: 0 };
      profJenjangMap[pJn].rombelCount += 1;
      profRombelCountMap[pko.idKelas] = 0;
      if (pko.namaWaliKelas) addGuruToKelasSet(pko.idKelas, pko.namaWaliKelas);
    }

    var profGuruList = [];
    for (var pu = 0; pu < usrRows.length; pu++) {
      var ur = usrRows[pu];
      if (String(ur[COL_PENGGUNA.STATUS] || '').trim().toLowerCase() !== 'aktif') continue;
      var uNameG = String(ur[COL_PENGGUNA.NAMA] || ur[COL_PENGGUNA.ID] || '').trim();
      var uKid = String(ur[COL_PENGGUNA.ID_KELAS] || '').trim();
      var peranRaw = String(ur[COL_PENGGUNA.PERAN] || '').trim() || 'Guru';
      var rTxt = peranRaw.toLowerCase();
      var isAdmU = rTxt.indexOf('admin') !== -1;
      var isWaliU = rTxt.indexOf('wali') !== -1;
      var isGmU = rTxt.indexOf('mapel') !== -1;
      if (isAdmU) totAdminAktif += 1;
      if (isWaliU) totWaliAktif += 1;
      if (isGmU) totMapelAktif += 1;
      if (isAdmU || isWaliU || isGmU) totGuruAktif += 1;
      if (uKid) addGuruToKelasSet(uKid, uNameG);

      var kAmpuArr = parseJsonArraySafe(ur[COL_PENGGUNA.KELAS_AMPU]);
      for (var ka = 0; ka < kAmpuArr.length; ka++) {
        addGuruToKelasSet(kAmpuArr[ka], uNameG);
      }
      var penugasanArr = parseJsonArraySafe(ur[COL_PENGGUNA.PENUGASAN_MAPEL]);
      var guruMapelNames = parseJsonArraySafe(ur[COL_PENGGUNA.MAPEL_AMPU]);
      var guruKelasNames = [];
      for (var pn = 0; pn < penugasanArr.length; pn++) {
        var pnObj = penugasanArr[pn] || {};
        if (pnObj.namaMapel && guruMapelNames.indexOf(pnObj.namaMapel) === -1) guruMapelNames.push(pnObj.namaMapel);
        var pnKls = Array.isArray(pnObj.kelasIds) ? pnObj.kelasIds : [];
        if (pnKls.length > 0) {
          for (var pki = 0; pki < pnKls.length; pki++) {
            addGuruToKelasSet(pnKls[pki], uNameG);
            var pkRef = profKelasActiveSet[pnKls[pki]];
            if (pkRef && guruKelasNames.indexOf(pkRef.namaKelas) === -1) guruKelasNames.push(pkRef.namaKelas);
          }
        } else if (isGmU) {
          for (var akIdx = 0; akIdx < profKelasAll.length; akIdx++) addGuruToKelasSet(profKelasAll[akIdx].idKelas, uNameG);
        }
      }
      var kWaliRef = uKid ? (kelasMap[uKid] || null) : null;
      var kWaliNama = kWaliRef ? kWaliRef.namaKelas : '';
      var roleParts = [];
      roleParts.push(peranRaw);
      if (kWaliNama) roleParts.push('Wali Kelas ' + kWaliNama);
      if (guruMapelNames.length > 0) {
        roleParts.push('Mapel: ' + guruMapelNames.join(', ') + (guruKelasNames.length > 0 ? (' (Kls ' + guruKelasNames.slice(0, 6).join(', ') + (guruKelasNames.length > 6 ? ', +' + (guruKelasNames.length - 6) : '') + ')') : ''));
      }
      profGuruList.push({
        nama: uNameG,
        peran: peranRaw,
        namaKelas: kWaliNama,
        mapelAmpu: guruMapelNames,
        kelasAmpuNames: guruKelasNames,
        roleSummary: roleParts.join(' • '),
        sortRank: isAdmU ? 0 : (isWaliU ? 1 : 2)
      });
    }
    profGuruList.sort(function (a, b) {
      if (a.sortRank !== b.sortRank) return a.sortRank - b.sortRank;
      if (a.namaKelas !== b.namaKelas) return String(a.namaKelas || 'ZZ').localeCompare(String(b.namaKelas || 'ZZ'));
      return String(a.nama || '').localeCompare(String(b.nama || ''));
    });

    var profTotalSiswa = 0;
    for (var ps = 0; ps < sRows.length; ps++) {
      var psr = sRows[ps];
      if (String(psr[COL_SISWA.STATUS] || 'Aktif').trim().toLowerCase() !== 'aktif') continue;
      var pkId = String(psr[COL_SISWA.ID_KELAS] || '').trim();
      var pkInfo = profKelasActiveSet[pkId];
      if (!pkInfo) continue;
      profTotalSiswa += 1;
      profRombelCountMap[pkId] = (profRombelCountMap[pkId] || 0) + 1;
      var psJn = String(pkInfo.jenjang || '').trim() || '-';
      if (profJenjangMap[psJn]) profJenjangMap[psJn].siswaCount += 1;
    }
    var profPerJenjang = Object.keys(profJenjangMap).map(function (jk) { return profJenjangMap[jk]; });
    profPerJenjang.sort(function (a, b) { return (parseInt(a.jenjang, 10) || 99) - (parseInt(b.jenjang, 10) || 99); });
    profKelasAll.sort(function (a, b) { return String(a.namaKelas || '').localeCompare(String(b.namaKelas || '')); });
    var profPerRombel = profKelasAll.map(function (rkItem) {
      var gMapK = guruSetByKelas[rkItem.idKelas] || {};
      return {
        idKelas: rkItem.idKelas,
        namaKelas: rkItem.namaKelas,
        jenjang: rkItem.jenjang,
        namaWaliKelas: rkItem.namaWaliKelas || '-',
        siswaCount: profRombelCountMap[rkItem.idKelas] || 0,
        guruCount: Object.keys(gMapK).length
      };
    });

    var allSchoolMapels = [];
    for (var pm = 0; pm < mRows.length; pm++) {
      var pmr = mRows[pm];
      if (String(pmr[COL_MAPEL.STATUS] || 'Aktif').trim().toLowerCase() !== 'aktif') continue;
      allSchoolMapels.push({
        idMapel: String(pmr[COL_MAPEL.ID] || '').trim(),
        urutan: parseInt(pmr[COL_MAPEL.URUTAN], 10) || (pm + 1),
        kelompok: String(pmr[COL_MAPEL.KELOMPOK] || '').trim(),
        namaMapel: String(pmr[COL_MAPEL.NAMA] || '').trim(),
        jenjangBerlaku: String(pmr[COL_MAPEL.JENJANG] || '1,2,3,4,5,6').trim(),
        kkm: Number(pmr[COL_MAPEL.KKM]) || 80
      });
    }
    allSchoolMapels.sort(function (a, b) { return a.urutan - b.urutan; });

    // Hitung cakupan filter/user aktif untuk rombel, guru pengajar & mapel nasional/lokal
    var scopedJenjangSet = {};
    var scopedGuruUnion = {};
    var scopedRombels = scopedKelasList.map(function (skItem) {
      scopedJenjangSet[String(skItem.jenjang || '').trim()] = true;
      var gMapS = guruSetByKelas[skItem.idKelas] || {};
      Object.keys(gMapS).forEach(function (gk) { scopedGuruUnion[gk] = true; });
      return {
        idKelas: skItem.idKelas,
        namaKelas: skItem.namaKelas,
        jenjang: skItem.jenjang,
        namaWaliKelas: skItem.namaWaliKelas || '-',
        siswaCount: (siswaByKelas[skItem.idKelas] || []).length,
        guruCount: Object.keys(gMapS).length
      };
    });
    var scopedMapelsFiltered = allSchoolMapels.filter(function (mpItem) {
      var jKeys = Object.keys(scopedJenjangSet);
      if (jKeys.length === 0) return true;
      for (var ji = 0; ji < jKeys.length; ji++) {
        if (mpItem.jenjangBerlaku.indexOf(jKeys[ji]) !== -1) return true;
      }
      return false;
    });
    var scopedMapelNasional = scopedMapelsFiltered.filter(function (x) { return String(x.kelompok || '').toLowerCase().indexOf('lokal') === -1; });
    var scopedMapelLokal = scopedMapelsFiltered.filter(function (x) { return String(x.kelompok || '').toLowerCase().indexOf('lokal') !== -1; });
    var isGlobalAdminView = Boolean(auth.user.isAdmin && !kelasFilter && !faseFilter);

    var schoolProfile = {
      isAdmin: Boolean(auth.user.isAdmin),
      isGlobalAdmin: isGlobalAdminView,
      scopedTotalSiswa: scopedStudents.length,
      scopedTotalGuru: Object.keys(scopedGuruUnion).length,
      scopedTotalRombel: scopedRombels.length,
      scopedRombels: scopedRombels,
      mapelNasional: scopedMapelNasional,
      mapelLokal: scopedMapelLokal,
      totalSiswa: auth.user.isAdmin ? profTotalSiswa : 0,
      totalRombel: auth.user.isAdmin ? profKelasAll.length : 0,
      totalGuru: auth.user.isAdmin ? totGuruAktif : 0,
      totalWaliKelas: auth.user.isAdmin ? totWaliAktif : 0,
      totalGuruMapel: auth.user.isAdmin ? totMapelAktif : 0,
      totalAdmin: auth.user.isAdmin ? totAdminAktif : 0,
      perJenjang: auth.user.isAdmin ? profPerJenjang : [],
      perRombel: auth.user.isAdmin ? profPerRombel : [],
      guruList: auth.user.isAdmin ? profGuruList : []
    };

    // 11. Leger Nilai Semua Siswa Kelas Terpilih (khusus Admin ketika memilih 1 kelas)
    var classLedger = null;
    if (auth.user.isAdmin && kelasFilter && scopedKelasSet[kelasFilter]) {
      var kTarget = scopedKelasSet[kelasFilter];
      var ledgerMapels = allSchoolMapels.filter(function (amItem) {
        return amItem.jenjangBerlaku.indexOf(kTarget.jenjang) !== -1;
      });
      var rawLedgerStus = (siswaByKelas[kelasFilter] || []).slice();
      rawLedgerStus.sort(function (a, b) {
        return String(a.namaSiswa || '').localeCompare(String(b.namaSiswa || ''));
      });
      var ledgerStudents = rawLedgerStus.map(function (stItem) {
        var sumS = 0, cntS = 0, tuntasS = 0, remS = 0;
        var scoresArr = ledgerMapels.map(function (lmM) {
          var v = stuMapelScore[stItem.idSiswa + '|' + lmM.idMapel];
          if (v !== undefined && v !== null && !isNaN(Number(v))) {
            var nVal = Number(v);
            sumS += nVal;
            cntS += 1;
            if (nVal >= (lmM.kkm || 80)) tuntasS += 1;
            else remS += 1;
            return nVal;
          }
          return null;
        });
        return {
          idSiswa: stItem.idSiswa,
          namaSiswa: formatNamaTitleCase(stItem.namaSiswa),
          nis: stItem.nis,
          scores: scoresArr,
          avgNilai: cntS > 0 ? Math.round((sumS / cntS) * 10) / 10 : '',
          tuntasCount: tuntasS,
          remedialCount: remS,
          filledCount: cntS,
          totalMapel: ledgerMapels.length
        };
      });
      classLedger = {
        idKelas: kTarget.idKelas,
        namaKelas: kTarget.namaKelas,
        jenjang: kTarget.jenjang,
        namaWaliKelas: kTarget.namaWaliKelas || '-',
        mapels: ledgerMapels.map(function (mL) { return { idMapel: mL.idMapel, namaMapel: mL.namaMapel, kelompok: mL.kelompok || 'Muatan Nasional', kkm: mL.kkm }; }),
        students: ledgerStudents
      };
    }

    // 12. Ringkasan Laporan Bulanan, Checklist Tugas & Anekdot Terbaru untuk Dashboard Gabungan
    var progBulMap = (typeof lbReadProgramRecordsMapServer === 'function')
      ? lbReadProgramRecordsMapServer(ss, tahun, semAll ? settings.semester : semester, '')
      : {};
    var anekdotAllDash = (typeof lbReadAnekdotRowsServer === 'function')
      ? lbReadAnekdotRowsServer(ss, tahun, semAll ? settings.semester : semester, '')
      : [];
    var anekdotByKelasCnt = {};
    var recentAnekdot = [];
    for (var anI = anekdotAllDash.length - 1; anI >= 0; anI--) {
      var anObj = anekdotAllDash[anI];
      if (!scopedKelasSet[anObj.idKelas]) continue;
      anekdotByKelasCnt[anObj.idKelas] = (anekdotByKelasCnt[anObj.idKelas] || 0) + 1;
      if (recentAnekdot.length < 8) {
        recentAnekdot.push({
          idAnekdot: anObj.idAnekdot,
          namaKelas: scopedKelasSet[anObj.idKelas].namaKelas,
          namaSiswa: anObj.namaSiswa,
          tanggal: anObj.tanggal || anObj.bulan,
          kejadian: anObj.kejadian,
          tindakLanjut: anObj.tindakLanjut
        });
      }
    }

    var defEfektifDash = Number(aturanBulanan.hariEfektifDefault || aturanBulanan.hariEfektif || 20) || 20;
    var classBulananMap = {};
    for (var cb = 0; cb < scopedKelasList.length; cb++) {
      var koB = scopedKelasList[cb];
      var sInK = (siswaByKelas[koB.idKelas] || []).length;
      var lbK = lbCurMonthByKelas[koB.idKelas] || { eff: 0, hdr: 0, s: 0, i: 0, a: 0, tel: 0, filled: 0 };
      var krRecB = progBulMap[koB.idKelas + '|' + bulanLow + '|KEHADIRAN_RINGKAS'];
      var krD = (krRecB && krRecB.data && typeof krRecB.data === 'object') ? krRecB.data : null;
      var hasKrB = Boolean(krD && (Number(krD.hariEfektif) > 0 || krD.izin !== undefined || krD.sakit !== undefined || krD.alfa !== undefined || krD.terlambat !== undefined));
      var krEffB = 0, krHdrB = 0, krSB = 0, krIB = 0, krAB = 0, krTB = 0, krDisPctB = null;
      if (hasKrB) {
        var krHeB = Math.max(1, Number(krD.hariEfektif) || defEfektifDash);
        var krStuB = sInK > 0 ? sInK : (Number(krD.jumlahSiswa) || 1);
        krEffB = krHeB * krStuB;
        krIB = Math.max(0, Number(krD.izin) || 0);
        krSB = Math.max(0, Number(krD.sakit) || 0);
        krAB = Math.max(0, Number(krD.alfa) || 0);
        krTB = Math.max(0, Number(krD.terlambat) || 0);
        krHdrB = Math.max(0, krEffB - (krIB + krSB + krAB));
        krDisPctB = krEffB > 0 ? Math.round(((krEffB - krTB) / krEffB) * 1000) / 10 : null;
        if (lbK.filled === 0) {
          totBulEff += krEffB;
          totBulHdr += krHdrB;
          totBulS += krSB;
          totBulI += krIB;
          totBulA += krAB;
          totBulTel += krTB;
        }
      }
      var useEffB = hasKrB ? krEffB : lbK.eff;
      var useHdrB = hasKrB ? krHdrB : lbK.hdr;
      var hasKeh = Boolean(hasKrB || lbK.filled > 0);
      var hasQaB = Boolean(qaFilledByKelas[koB.idKelas] > 0 || progBulMap[koB.idKelas + '|' + bulanLow + '|QA_EVAL']);
      var hasAsikB = Boolean(progBulMap[koB.idKelas + '|' + bulanLow + '|ASIK']);
      var hasNumB = Boolean(progBulMap[koB.idKelas + '|' + bulanLow + '|NUMERASI']);
      var hasLitB = Boolean(progBulMap[koB.idKelas + '|' + bulanLow + '|LITERASI']);
      var hasAnkB = Boolean(anekdotByKelasCnt[koB.idKelas] > 0);
      var hasMpB = Boolean(progBulMap[koB.idKelas + '|semester|MY_PROJECT']);
      var kompDone = (hasKeh ? 1 : 0) + (hasQaB ? 1 : 0) + (hasAsikB ? 1 : 0) + (hasNumB ? 1 : 0) + (hasLitB ? 1 : 0) + (hasAnkB ? 1 : 0) + (hasMpB ? 1 : 0);
      classBulananMap[koB.idKelas] = {
        totalSiswa: sInK,
        filledKehadiran: hasKrB ? sInK : lbK.filled,
        hadirPct: useEffB > 0 ? Math.round((useHdrB / useEffB) * 100) : null,
        disiplinPct: hasKrB ? krDisPctB : (lbK.eff > 0 ? Math.round(((lbK.eff - (lbK.tel || 0)) / lbK.eff) * 1000) / 10 : null),
        sakit: hasKrB ? krSB : (lbK.s || 0),
        izin: hasKrB ? krIB : (lbK.i || 0),
        alfa: hasKrB ? krAB : (lbK.a || 0),
        terlambat: hasKrB ? krTB : (lbK.tel || 0),
        komponenTerisi: kompDone,
        komponenTotal: 7,
        detail: {
          kehadiran: hasKeh,
          qa: hasQaB,
          asik: hasAsikB,
          numerasi: hasNumB,
          literasi: hasLitB,
          anekdot: hasAnkB,
          myProject: hasMpB
        }
      };
    }

    var waliBulananRekap = null;
    if (!auth.user.isGuruMapel && scopedKelasList.length > 0) {
      var wkObj = scopedKelasList[0];
      var wkId = wkObj.idKelas;
      var wkStList = siswaByKelas[wkId] || [];
      var wkTotStu = wkStList.length;
      var wkCb = classBulananMap[wkId] || {};
      var semUseRekap = semAll ? settings.semester : semester;
      var qaMetaRekap = (Array.isArray(settings.qaAspekMeta) && settings.qaAspekMeta.length === 8)
        ? settings.qaAspekMeta
        : ((typeof getDefaultQaAspekMetaServer === 'function') ? getDefaultQaAspekMetaServer() : []);

      // 1. Laporan QA (QA_EVAL bulan terpilih)
      var qaRecW = progBulMap[wkId + '|' + bulanLow + '|QA_EVAL'];
      var qaAspW = (qaRecW && qaRecW.data && qaRecW.data.aspekPct && typeof qaRecW.data.aspekPct === 'object') ? qaRecW.data.aspekPct : {};
      var qaSumW = 0, qaCntW = 0, qaLowPct = null, qaLowLbl = '';
      for (var qwi = 1; qwi <= 8; qwi++) {
        var qwk = String(qwi);
        var qvRaw = qaAspW[qwk];
        if (qvRaw !== undefined && qvRaw !== '' && qvRaw !== null && !isNaN(Number(qvRaw))) {
          var qvNum = Number(qvRaw);
          qaSumW += qvNum;
          qaCntW += 1;
          if (qaLowPct === null || qvNum < qaLowPct) {
            qaLowPct = qvNum;
            var metaItem = qaMetaRekap[qwi - 1] || {};
            qaLowLbl = String(metaItem.judul || metaItem.nama || ('Aspek ' + qwi));
          }
        }
      }

      // 2. ASIK bulan terpilih
      var wkPekan = (typeof lbGetMonthEffectiveWeeksCountServer === 'function')
        ? lbGetMonthEffectiveWeeksCountServer(tahun, semUseRekap, activeMonths, bulanAktif)
        : 4;
      var asikRecW = progBulMap[wkId + '|' + bulanLow + '|ASIK'];
      var asikStuW = (asikRecW && asikRecW.data && asikRecW.data.students) ? asikRecW.data.students : {};
      var asikHasData = Object.keys(asikStuW).length > 0 && wkTotStu > 0;
      var asArbW = 0, asEngW = 0, asMaxW = wkTotStu * wkPekan;
      if (asikHasData) {
        for (var asi = 0; asi < wkStList.length; asi++) {
          var ase = asikStuW[wkStList[asi].idSiswa] || {};
          var aAr = Array.isArray(ase.arabic) ? ase.arabic : [];
          var aEn = Array.isArray(ase.english) ? ase.english : [];
          for (var awi = 0; awi < wkPekan; awi++) {
            asArbW += (Number(aAr[awi]) > 0 ? 1 : 0);
            asEngW += (Number(aEn[awi]) > 0 ? 1 : 0);
          }
        }
      }

      // 3 & 4. Target Jenjang Numerasi & Literasi
      var wkTarget = (typeof lbResolveTargetForJenjangServer === 'function')
        ? lbResolveTargetForJenjangServer(settings, wkObj.jenjang)
        : { numerasiMaxPerPekan: 20, literasiJumlah: 2 };
      var numRecW = progBulMap[wkId + '|' + bulanLow + '|NUMERASI'];
      var numStuW = (numRecW && numRecW.data && numRecW.data.students) ? numRecW.data.students : {};
      var numHasData = Object.keys(numStuW).length > 0 && wkTotStu > 0;
      var numSumW = 0, numMaxW = wkTotStu * wkPekan * (Number(wkTarget.numerasiMaxPerPekan) || 20);
      if (numHasData) {
        for (var nsiW = 0; nsiW < wkStList.length; nsiW++) {
          var nArrW = (numStuW[wkStList[nsiW].idSiswa] && Array.isArray(numStuW[wkStList[nsiW].idSiswa].weeks)) ? numStuW[wkStList[nsiW].idSiswa].weeks : [];
          for (var nwiW = 0; nwiW < wkPekan; nwiW++) {
            var nValW = Number(nArrW[nwiW]);
            if (!isNaN(nValW) && nValW > 0) numSumW += nValW;
          }
        }
      }

      var litRecW = progBulMap[wkId + '|' + bulanLow + '|LITERASI'];
      var litStuW = (litRecW && litRecW.data && litRecW.data.students) ? litRecW.data.students : {};
      var litHasData = Object.keys(litStuW).length > 0 && wkTotStu > 0;
      var litPctSumW = 0, litTuntasW = 0;
      if (litHasData) {
        for (var lsiW = 0; lsiW < wkStList.length; lsiW++) {
          var lEntW = litStuW[wkStList[lsiW].idSiswa] || {};
          var lTgtW = Number(lEntW.target) || Number(wkTarget.literasiJumlah) || 2;
          var lReadW = Number(lEntW.dibaca) || 0;
          litPctSumW += lTgtW > 0 ? Math.min(100, (lReadW / lTgtW) * 100) : 0;
          if (lReadW >= lTgtW) litTuntasW += 1;
        }
      }

      // 6. Catatan Anekdot kelas terpilih
      var wkAnkBulan = 0, wkAnkSem = 0, wkAnkRecent = [];
      for (var wai = anekdotAllDash.length - 1; wai >= 0; wai--) {
        var waItem = anekdotAllDash[wai];
        if (waItem.idKelas !== wkId) continue;
        wkAnkSem += 1;
        if (!waItem.bulan || String(waItem.bulan).toLowerCase() === bulanLow) wkAnkBulan += 1;
        if (wkAnkRecent.length < 2) {
          wkAnkRecent.push({
            namaSiswa: waItem.namaSiswa,
            tanggal: waItem.tanggal || waItem.bulan || '',
            kejadian: waItem.kejadian
          });
        }
      }

      // 7. My Project & SLC semester ini
      var mpRecW = progBulMap[wkId + '|semester|MY_PROJECT'];
      var mpStuW = (mpRecW && mpRecW.data && mpRecW.data.students) ? mpRecW.data.students : {};
      var mpCntW = 0, mpSlcSumW = 0, mpProjSumW = 0;
      for (var mwi = 0; mwi < wkStList.length; mwi++) {
        var mpEntW = mpStuW[wkStList[mwi].idSiswa];
        if (!mpEntW) continue;
        var slcAW = Array.isArray(mpEntW.slc) ? mpEntW.slc : [];
        var prjAW = Array.isArray(mpEntW.project) ? mpEntW.project : [];
        var sSW = 0, pSW = 0, anyW = false;
        for (var siW = 0; siW < 7; siW++) { var svW = Number(slcAW[siW]) || 0; if (svW > 0) anyW = true; sSW += svW; }
        for (var piW = 0; piW < 8; piW++) { var pvW = Number(prjAW[piW]) || 0; if (pvW > 0) anyW = true; pSW += pvW; }
        if (anyW) { mpCntW += 1; mpSlcSumW += sSW; mpProjSumW += pSW; }
      }

      waliBulananRekap = {
        idKelas: wkId,
        namaKelas: wkObj.namaKelas,
        bulanAktif: bulanAktif,
        totalSiswa: wkTotStu,
        qa: {
          filled: qaCntW > 0,
          filledCount: qaCntW,
          avgPct: qaCntW > 0 ? Math.round((qaSumW / qaCntW) * 10) / 10 : null,
          lowestAspekLabel: qaLowLbl,
          lowestPct: qaLowPct,
          evaluasiRtl: qaRecW ? (qaRecW.evaluasiRtl || '') : ''
        },
        asik: {
          filled: asikHasData,
          pekanCount: wkPekan,
          arabicPct: (asikHasData && asMaxW > 0) ? Math.round((asArbW / asMaxW) * 100) : null,
          englishPct: (asikHasData && asMaxW > 0) ? Math.round((asEngW / asMaxW) * 100) : null,
          rataPct: (asikHasData && asMaxW > 0) ? Math.round(((asArbW + asEngW) / (asMaxW * 2)) * 100) : null
        },
        numerasi: {
          filled: numHasData,
          avgSkor: numHasData ? Math.round((numSumW / wkTotStu) * 10) / 10 : null,
          persen: (numHasData && numMaxW > 0) ? Math.min(100, Math.round((numSumW / numMaxW) * 100)) : null,
          targetPerPekan: Number(wkTarget.numerasiMaxPerPekan) || 20
        },
        literasi: {
          filled: litHasData,
          persenBulanan: litHasData ? Math.round(litPctSumW / wkTotStu) : null,
          mencapaiCount: litHasData ? litTuntasW : 0,
          totalSiswa: wkTotStu,
          targetJumlah: Number(wkTarget.literasiJumlah) || 2
        },
        kehadiran: {
          filled: Boolean(wkCb.detail && wkCb.detail.kehadiran),
          persenHadir: wkCb.hadirPct !== undefined ? wkCb.hadirPct : null,
          persenDisiplin: wkCb.disiplinPct !== undefined ? wkCb.disiplinPct : null,
          sakit: wkCb.sakit || 0,
          izin: wkCb.izin || 0,
          alfa: wkCb.alfa || 0,
          terlambat: wkCb.terlambat || 0
        },
        anekdot: {
          countBulan: wkAnkBulan,
          countSemester: wkAnkSem,
          recent: wkAnkRecent
        },
        myProject: {
          filled: mpCntW > 0,
          dinilaiCount: mpCntW,
          totalSiswa: wkTotStu,
          avgTotal: mpCntW > 0 ? Math.round(((mpSlcSumW + mpProjSumW) / mpCntW) * 10) / 10 : null,
          avgSlc: mpCntW > 0 ? Math.round((mpSlcSumW / mpCntW) * 10) / 10 : null,
          avgProject: mpCntW > 0 ? Math.round((mpProjSumW / mpCntW) * 10) / 10 : null
        }
      };
    }

    // 13. Ringkasan Tugas Guru Mapel (kombinasi Kelas x Mapel yang diampu & status Analisis SAS)
    var gmAssignments = [];
    var gmSeenPair = {};
    var addGmPair = function (koGm, mpGm) {
      if (!koGm || !mpGm) return;
      var pk = koGm.idKelas + '|' + mpGm.idMapel;
      if (gmSeenPair[pk]) return;
      gmSeenPair[pk] = true;
      var stuCntGm = (siswaByKelas[koGm.idKelas] || []).length;
      var agGm = hmCellAgg[pk] || { sum: 0, cnt: 0, tuntasCnt: 0, remedialCnt: 0 };
      gmAssignments.push({
        idKelas: koGm.idKelas,
        namaKelas: koGm.namaKelas,
        idMapel: mpGm.idMapel,
        namaMapel: mpGm.namaMapel,
        kkm: mpGm.kkmDefault || 80,
        totalSiswa: stuCntGm,
        filledCount: agGm.cnt || 0,
        persenTerisi: stuCntGm > 0 ? Math.min(100, Math.round(((agGm.cnt || 0) / stuCntGm) * 100)) : 0,
        avgNilai: agGm.cnt > 0 ? Math.round((agGm.sum / agGm.cnt) * 10) / 10 : 0,
        tuntasCount: agGm.tuntasCnt || 0,
        remedialCount: agGm.remedialCnt || 0,
        hasAnalisisSas: Boolean(sasAnalyzedCtxMap[pk])
      });
    };
    var mapelByLowName = {};
    for (var mnl = 0; mnl < activeMapels.length; mnl++) {
      mapelByLowName[String(activeMapels[mnl].namaMapel || '').trim().toLowerCase()] = activeMapels[mnl];
    }
    var userPenugasan = (auth.user && Array.isArray(auth.user.penugasanMapel)) ? auth.user.penugasanMapel : [];
    if (userPenugasan.length > 0 && auth.user.isGuruMapel) {
      for (var upi = 0; upi < userPenugasan.length; upi++) {
        var upItem = userPenugasan[upi] || {};
        var upKlsObj = scopedKelasSet[String(upItem.idKelas || '').trim()];
        var upMplObj = mapelByLowName[String(upItem.namaMapel || '').trim().toLowerCase()];
        if (upKlsObj && upMplObj) addGmPair(upKlsObj, upMplObj);
      }
    }
    if (gmAssignments.length === 0) {
      for (var gki = 0; gki < scopedKelasList.length; gki++) {
        var gko = scopedKelasList[gki];
        for (var gmi = 0; gmi < activeMapels.length; gmi++) {
          var gmo = activeMapels[gmi];
          if (gmo.jenjangBerlaku.indexOf(gko.jenjang) !== -1) {
            addGmPair(gko, gmo);
          }
        }
      }
    }
    gmAssignments.sort(function (a, b) {
      var kc = String(a.namaKelas || '').localeCompare(String(b.namaKelas || ''));
      return kc !== 0 ? kc : String(a.namaMapel || '').localeCompare(String(b.namaMapel || ''));
    });
    var sasAnalyzedCnt = 0;
    for (var sai = 0; sai < gmAssignments.length; sai++) {
      if (gmAssignments[sai].hasAnalisisSas) sasAnalyzedCnt += 1;
    }
    var guruMapelSummary = {
      assignments: gmAssignments,
      totalAssignments: gmAssignments.length,
      sasAnalyzedCount: sasAnalyzedCnt,
      minScore: akMinScore,
      maxScore: akMaxScore
    };

    var todoItems = [];
    for (var td = 0; td < scopedKelasList.length && todoItems.length < 12; td++) {
      var kTd = scopedKelasList[td];
      var cbTd = classBulananMap[kTd.idKelas] || {};
      var rdTd = readinessMatrix[td] || {};
      if (!auth.user.isGuruMapel) {
        if (cbTd.totalSiswa > 0 && cbTd.filledKehadiran < cbTd.totalSiswa) {
          todoItems.push({
            label: 'Kehadiran Bulanan (' + bulanAktif + ') Kelas ' + kTd.namaKelas,
            detail: cbTd.filledKehadiran + ' / ' + cbTd.totalSiswa + ' siswa terisi',
            targetTab: 'laporan_bulanan'
          });
        }
        var progMissing = [];
        if (cbTd.detail && !cbTd.detail.asik) progMissing.push('ASIK');
        if (cbTd.detail && !cbTd.detail.numerasi) progMissing.push('Numerasi');
        if (cbTd.detail && !cbTd.detail.literasi) progMissing.push('Literasi');
        if (progMissing.length > 0 && cbTd.totalSiswa > 0) {
          todoItems.push({
            label: 'Program Bulanan (' + bulanAktif + ') Kelas ' + kTd.namaKelas,
            detail: 'Belum tersimpan: ' + progMissing.join(', '),
            targetTab: 'laporan_bulanan'
          });
        }
        if ((rdTd.qaPct || 0) < 100 && cbTd.totalSiswa > 0) {
          todoItems.push({
            label: 'Rapor QA Kelas ' + kTd.namaKelas,
            detail: 'Keterisian ' + (rdTd.qaPct || 0) + '%',
            targetTab: 'rapor_qa'
          });
        }
        if ((rdTd.pdPct || 0) < 100 && cbTd.totalSiswa > 0) {
          todoItems.push({
            label: 'Pengembangan Diri Kelas ' + kTd.namaKelas,
            detail: 'Keterisian ' + (rdTd.pdPct || 0) + '%',
            targetTab: 'rapor_akademik'
          });
        }
      }
      if ((rdTd.sasPct || 0) < 100 && cbTd.totalSiswa > 0) {
        todoItems.push({
          label: 'Analisis SAS & Nilai Rapor Kelas ' + kTd.namaKelas,
          detail: 'Kelengkapan nilai mapel ' + (rdTd.sasPct || 0) + '%',
          targetTab: 'sas_analisis'
        });
      }
    }

    var bulananOverview = {
      bulanAktif: bulanAktif,
      activeMonths: activeMonths,
      kehadiranPct: totBulEff > 0 ? Math.round((totBulHdr / totBulEff) * 100) : 0,
      totalSakit: totBulS,
      totalIzin: totBulI,
      totalAlfa: totBulA,
      totalTerlambat: totBulTel,
      classBulananMap: classBulananMap,
      waliBulananRekap: waliBulananRekap,
      recentAnekdot: recentAnekdot,
      todoItems: todoItems
    };

    var waliClassProfile = null;
    if (!auth.user.isGuruMapel && scopedKelasList.length > 0) {
      var wcObj = scopedKelasList[0];
      var wcId = wcObj.idKelas;
      var wcJnj = String(wcObj.jenjang || '').trim();
      var wcTotal = 0, wcL = 0, wcP = 0;
      for (var wcs = 0; wcs < sRows.length; wcs++) {
        var wcsr = sRows[wcs];
        if (String(wcsr[COL_SISWA.STATUS] || 'Aktif').trim().toLowerCase() !== 'aktif') continue;
        if (String(wcsr[COL_SISWA.ID_KELAS] || '').trim() !== wcId) continue;
        wcTotal += 1;
        var jkRaw = String(wcsr[COL_SISWA.JENIS_KELAMIN] || '').trim().toUpperCase();
        if (jkRaw === 'L' || jkRaw.indexOf('LAKI') === 0) wcL += 1;
        else if (jkRaw === 'P' || jkRaw.indexOf('PEREMPUAN') === 0) wcP += 1;
      }
      var wcGuruMap = {};
      var wcGuruList = [];
      for (var wgu = 0; wgu < usrRows.length; wgu++) {
        var wgr = usrRows[wgu];
        var wgSt = (typeof normalizeUserStatusCanonical === 'function')
          ? normalizeUserStatusCanonical(wgr[COL_PENGGUNA.STATUS])
          : String(wgr[COL_PENGGUNA.STATUS] || 'Aktif').trim();
        if (wgSt !== 'Aktif') continue;
        var wgId = String(wgr[COL_PENGGUNA.ID] || '').trim();
        var wgNama = String(wgr[COL_PENGGUNA.NAMA] || '').trim();
        var wgPeran = String(wgr[COL_PENGGUNA.PERAN] || '').trim();
        var wgKelasId = String(wgr[COL_PENGGUNA.ID_KELAS] || '').trim();
        var wgMapelAmpu = parseJsonArraySafe(wgr[COL_PENGGUNA.MAPEL_AMPU]);
        var wgKelasAmpu = parseJsonArraySafe(wgr[COL_PENGGUNA.KELAS_AMPU]);
        var wgPen = (typeof parsePenugasanMapelSafe === 'function')
          ? parsePenugasanMapelSafe(wgr[COL_PENGGUNA.PENUGASAN_MAPEL], wgMapelAmpu, wgKelasAmpu)
          : [];
        var taughtInClass = [];
        for (var wpi = 0; wpi < wgPen.length; wpi++) {
          var wp = wgPen[wpi];
          if (wp && wp.namaMapel && Array.isArray(wp.kelasIds) && wp.kelasIds.indexOf(wcId) !== -1) {
            if (taughtInClass.indexOf(wp.namaMapel) === -1) taughtInClass.push(wp.namaMapel);
          }
        }
        var isWaliHere = (wgKelasId === wcId);
        var inKelasAmpu = Array.isArray(wgKelasAmpu) && wgKelasAmpu.indexOf(wcId) !== -1;
        if (isWaliHere || inKelasAmpu || taughtInClass.length > 0) {
          if (!wcGuruMap[wgId]) {
            wcGuruMap[wgId] = true;
            wcGuruList.push({
              nama: wgNama || wgId,
              peran: wgPeran || 'Guru Mapel',
              isWali: isWaliHere,
              mapels: taughtInClass.length > 0 ? taughtInClass : (inKelasAmpu ? wgMapelAmpu : [])
            });
          }
        }
      }
      var wcMapelAll = allSchoolMapels.filter(function (mpIt) {
        return !wcJnj || String(mpIt.jenjangBerlaku || '').indexOf(wcJnj) !== -1;
      });
      var wcMapelNas = wcMapelAll.filter(function (x) { return String(x.kelompok || '').toLowerCase().indexOf('lokal') === -1; });
      var wcMapelLok = wcMapelAll.filter(function (x) { return String(x.kelompok || '').toLowerCase().indexOf('lokal') !== -1; });
      waliClassProfile = {
        idKelas: wcId,
        namaKelas: wcObj.namaKelas,
        jenjang: wcJnj,
        totalSiswa: wcTotal,
        jumlahL: wcL,
        jumlahP: wcP,
        totalGuruPengajar: wcGuruList.length,
        guruPengajar: wcGuruList,
        mapelNasional: wcMapelNas,
        mapelLokal: wcMapelLok
      };
    }

    return {
      status: 'success',
      cacheVersion: snap.ver,
      kpis: {
        akademik: {
          persen: totalAkademikSlots > 0 ? Math.min(100, Math.round((totalAkademikSlots > 0 ? (totalAkFilled / totalAkademikSlots) * 100 : 0))) : 0,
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
      schoolProfile: schoolProfile,
      waliClassProfile: waliClassProfile,
      classLedger: classLedger,
      ketuntasan: ketuntasan,
      heatmap: { mapels: hmMapels, rows: hmRows },
      earlyWarning: earlyWarning,
      topStudents: topStudents,
      soalTersulit: soalTersulit,
      selisihLmSas: selisihLmSas,
      readinessMatrix: readinessMatrix,
      bulananOverview: bulananOverview,
      guruMapelSummary: guruMapelSummary,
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
 * Menggabungkan dokumen rapor terpilih milik 1 atau semua siswa secara super cepat (single-pass snapshot)
 */
function buildPaketRaporDocumentServer(payload, studentIdList, forBrowserPrint) {
  var idKelas = sanitizeInputText(payload.idKelas, 40);
  var set = getRaporSettings();
  var tahun = sanitizeInputText(payload.tahunAjaran, 20) || set.tahunAjaran;
  var semester = sanitizeInputText(payload.semester, 20) || set.semester;
  var semLow = semester.toLowerCase();
  var isPrint = Boolean(forBrowserPrint);

  var docs = payload.docs || {
    hasilBelajar: true,
    pd: true,
    qa1: true,
    qa2: true,
    outstanding: true
  };

  var logoUri = '';
  var wmUri = '';
  var kopBawahUri = '';
  if (isPrint) {
    logoUri = (set.tampilkanLogoKop && set.logoSekolahUrl) ? String(set.logoSekolahUrl) : '';
    wmUri = (set.tampilkanWatermark && set.watermarkRaporUrl) ? String(set.watermarkRaporUrl) : '';
    kopBawahUri = (set.tampilkanLogoKopBawah && set.logoKopBawahUrl) ? String(set.logoKopBawahUrl) : '';
  } else {
    logoUri = (set.tampilkanLogoKop && set.logoSekolahUrl)
      ? fetchImageDataUriCached(set.logoSekolahUrl, 'ROS_KOP_ATAS_' + String(set.logoSekolahUrl).replace(/[^a-zA-Z0-9]/g, '').slice(-16))
      : '';
    wmUri = (set.tampilkanWatermark && set.watermarkRaporUrl)
      ? fetchImageDataUriCached(set.watermarkRaporUrl, 'ROS_WM_' + String(set.watermarkRaporUrl).replace(/[^a-zA-Z0-9]/g, '').slice(-16))
      : '';
    kopBawahUri = (set.tampilkanLogoKopBawah && set.logoKopBawahUrl)
      ? fetchImageDataUriCached(set.logoKopBawahUrl, 'ROS_KOP_BAWAH_' + String(set.logoKopBawahUrl).replace(/[^a-zA-Z0-9]/g, '').slice(-16))
      : '';
  }

  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var snap = getCachedDatabaseSnapshot(false);
  var kelasMap = buildKelasMapInternal();
  var kInfo = kelasMap[idKelas] || { idKelas: idKelas, namaKelas: 'Kelas', jenjang: '1', fase: 'A', namaWaliKelas: '-' };
  var kelasFormal = formatKelasFormalRapor(kInfo.namaKelas, kInfo.jenjang);

  var targetSidSet = {};
  for (var tidx = 0; tidx < studentIdList.length; tidx++) {
    if (studentIdList[tidx]) targetSidSet[studentIdList[tidx]] = true;
  }

  var stuById = {};
  var sRows = snap.siswa || [];
  for (var si = 0; si < sRows.length; si++) {
    var sr = sRows[si];
    var sId = String(sr[COL_SISWA.ID] || '').trim();
    if (!targetSidSet[sId]) continue;
    if (String(sr[COL_SISWA.ID_KELAS] || '').trim() !== idKelas) continue;
    stuById[sId] = {
      idSiswa: sId,
      namaSiswa: formatNamaTitleCase(String(sr[COL_SISWA.NAMA] || '').trim()),
      nis: String(sr[COL_SISWA.NIS] || '').trim(),
      nisn: String(sr[COL_SISWA.NISN] || '').trim(),
      idKelas: idKelas,
      namaKelas: kInfo.namaKelas,
      jenjang: kInfo.jenjang,
      fase: kInfo.fase,
      kelasFormal: kelasFormal,
      semester: semester,
      namaWaliKelas: kInfo.namaWaliKelas || '-'
    };
  }

  var mapelList = docs.hasilBelajar ? filterMapelForJenjangInternal(snap, kInfo.jenjang) : [];
  var nilaiAkadByStu = {};
  if (docs.hasilBelajar) {
    var akRows = readSheetCachedFast(ss, SHEET_NAMES.NILAI_AKAD, DB_SCHEMA.NilaiAkademik.length);
    for (var a = 0; a < akRows.length; a++) {
      var ar = akRows[a];
      var aSid = String(ar[COL_NILAI_AKAD.ID_SISWA] || '').trim();
      if (!targetSidSet[aSid]) continue;
      if (String(ar[COL_NILAI_AKAD.TAHUN] || '').trim() !== tahun ||
          String(ar[COL_NILAI_AKAD.SEMESTER] || '').trim().toLowerCase() !== semLow ||
          String(ar[COL_NILAI_AKAD.ID_KELAS] || '').trim() !== idKelas) continue;
      var aMid = String(ar[COL_NILAI_AKAD.ID_MAPEL] || '').trim();
      if (!aMid) continue;
      if (!nilaiAkadByStu[aSid]) nilaiAkadByStu[aSid] = {};
      var rBulatStr = String(ar[COL_NILAI_AKAD.RAPOR_BULAT] || '').trim();
      var rAsliStr = String(ar[COL_NILAI_AKAD.RAPOR_ASLI] || '').trim();
      nilaiAkadByStu[aSid][aMid] = {
        nilaiRaporBulat: (rBulatStr !== '' && !isNaN(Number(rBulatStr))) ? Math.round(Number(rBulatStr)) : '',
        nilaiRaporAsli: (rAsliStr !== '' && !isNaN(Number(rAsliStr))) ? Number(rAsliStr) : '',
        deskripsi1: String(ar[COL_NILAI_AKAD.DESK1] || '').trim(),
        deskripsi2: String(ar[COL_NILAI_AKAD.DESK2] || '').trim()
      };
    }
  }

  var pdConfig = null;
  var pdByStu = {};
  if (docs.pd) {
    var cfgRows = readSheetCachedFast(ss, SHEET_NAMES.KONFIG_PD, DB_SCHEMA.KonfigurasiPd.length);
    var pdCfgRow = null;
    for (var c = 0; c < cfgRows.length; c++) {
      var cr = cfgRows[c];
      if (String(cr[COL_KONFIG_PD.TAHUN] || '').trim() === tahun &&
          String(cr[COL_KONFIG_PD.SEMESTER] || '').trim().toLowerCase() === semLow &&
          String(cr[COL_KONFIG_PD.ID_KELAS] || '').trim() === idKelas) {
        pdCfgRow = cr;
        break;
      }
    }
    pdConfig = normalizeKonfigPdServer(pdCfgRow, set, kInfo);
    var pdRows = readSheetCachedFast(ss, SHEET_NAMES.DATA_PD, DB_SCHEMA.DataPengembanganDiri.length);
    for (var p = 0; p < pdRows.length; p++) {
      var pr = pdRows[p];
      var pSid = String(pr[COL_PD.ID_SISWA] || '').trim();
      if (!targetSidSet[pSid]) continue;
      if (String(pr[COL_PD.TAHUN] || '').trim() !== tahun ||
          String(pr[COL_PD.SEMESTER] || '').trim().toLowerCase() !== semLow ||
          String(pr[COL_PD.ID_KELAS] || '').trim() !== idKelas) continue;
      pdByStu[pSid] = normalizePdRowToObject(pr, pdConfig.keterampilanPramukaDefault);
    }
  }

  var qaInds = [];
  var qaSkorByStu = {};
  if (docs.qa1 || docs.qa2) {
    var loadedQa = loadQaIndicatorsForContext(ss, tahun, semester, kInfo.jenjang || kInfo.fase);
    qaInds = (loadedQa && loadedQa.indicators) ? loadedQa.indicators : [];
    var qaRows = readSheetCachedFast(ss, SHEET_NAMES.NILAI_QA, DB_SCHEMA.NilaiQa.length);
    for (var q = 0; q < qaRows.length; q++) {
      var qr = qaRows[q];
      var qSid = String(qr[COL_NILAI_QA.ID_SISWA] || '').trim();
      if (!targetSidSet[qSid]) continue;
      if (String(qr[COL_NILAI_QA.TAHUN] || '').trim() !== tahun ||
          String(qr[COL_NILAI_QA.SEMESTER] || '').trim().toLowerCase() !== semLow ||
          String(qr[COL_NILAI_QA.ID_KELAS] || '').trim() !== idKelas) continue;
      qaSkorByStu[qSid] = parseJsonSafeServer(qr[COL_NILAI_QA.SKOR_JSON], {});
    }
  }

  var outProgs = [];
  var outNilaiByStu = {};
  if (docs.outstanding) {
    var progRes = getProgramList({
      sessionToken: payload.sessionToken,
      tahunAjaran: tahun,
      semester: semester,
      fase: kInfo.fase,
      includeInactive: false
    });
    outProgs = (progRes && progRes.status === 'success') ? progRes.items : [];
    var nRowsOut = snap.nilai || [];
    for (var n = 0; n < nRowsOut.length; n++) {
      var nr = nRowsOut[n];
      var nSid = String(nr[COL_NILAI.ID_SISWA] || '').trim();
      if (!targetSidSet[nSid]) continue;
      if (String(nr[COL_NILAI.TAHUN] || '').trim() !== tahun ||
          String(nr[COL_NILAI.SEMESTER] || '').trim().toLowerCase() !== semLow) continue;
      var nPrg = String(nr[COL_NILAI.ID_PROGRAM] || '').trim();
      if (!nPrg) continue;
      if (!outNilaiByStu[nSid]) outNilaiByStu[nSid] = {};
      outNilaiByStu[nSid][nPrg] = {
        level: String(nr[COL_NILAI.LEVEL] || '').trim(),
        catatanProses: String(nr[COL_NILAI.CATATAN] || '').trim()
      };
    }
  }

  var segments = [];
  var firstStuName = 'Siswa';
  for (var s = 0; s < studentIdList.length; s++) {
    var sid = studentIdList[s];
    var stObjBase = stuById[sid];
    if (!sid || !stObjBase) continue;
    if (firstStuName === 'Siswa' && stObjBase.namaSiswa) firstStuName = stObjBase.namaSiswa;

    if (docs.hasilBelajar) {
      (function (stObj, mList, nObj) {
        segments.push(function (brk) { return buildHasilBelajarPageHtmlServer(stObj, mList, nObj, set, tahun, semester, logoUri, wmUri, kopBawahUri, brk); });
      })(stObjBase, mapelList, nilaiAkadByStu[sid] || {});
    }
    if (docs.pd) {
      (function (stObj, pdCfg, pdObj) {
        segments.push(function (brk) { return buildPengembanganDiriPageHtmlServer(stObj, pdCfg, pdObj, set, tahun, semester, logoUri, wmUri, kopBawahUri, brk); });
      })(stObjBase, pdConfig, pdByStu[sid] || {});
    }
    if (docs.qa1) {
      (function (stObj, inds, skObj) {
        segments.push(function (brk) { return buildQa1PageHtmlServer(stObj, inds, skObj, set, tahun, logoUri, wmUri, kopBawahUri, brk); });
      })(stObjBase, qaInds, qaSkorByStu[sid] || {});
    }
    if (docs.qa2) {
      (function (stObj, inds, skObj) {
        segments.push(function (brk) { return buildQa2PageHtmlServer(stObj, inds, skObj, set, tahun, logoUri, wmUri, kopBawahUri, brk); });
      })(stObjBase, qaInds, qaSkorByStu[sid] || {});
    }
    if (docs.outstanding) {
      var stOutObj = {
        idSiswa: stObjBase.idSiswa,
        namaSiswa: stObjBase.namaSiswa,
        nis: stObjBase.nis,
        nisn: stObjBase.nisn,
        idKelas: stObjBase.idKelas,
        namaKelas: stObjBase.namaKelas,
        kelasFormal: stObjBase.kelasFormal,
        fase: stObjBase.fase,
        namaWaliKelas: stObjBase.namaWaliKelas,
        nilaiMap: outNilaiByStu[sid] || {}
      };
      (function (stOutP, progsP) {
        segments.push(function (brk) { return buildSingleRaporPageHtml(stOutP, progsP, set, logoUri, wmUri, kopBawahUri, brk); });
      })(stOutObj, outProgs);
    }
  }

  if (segments.length === 0) {
    return { status: 'error', message: 'Pilih minimal satu komponen rapor yang tersedia untuk dicetak.' };
  }

  var bodyHtml = '';
  for (var sIdx = 0; sIdx < segments.length; sIdx++) {
    var hasBrk = (sIdx < segments.length - 1) || Boolean(payload && payload.hasMoreAfter);
    bodyHtml += segments[sIdx](hasBrk);
  }

  var isA4 = String(set.ukuranKertas || '').toUpperCase() === 'A4';
  var pageSize = isA4 ? '210mm 297mm portrait' : '215mm 330mm portrait';
  var sheetH = isA4 ? '294.5mm' : '327.5mm';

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
    bodyHtml: bodyHtml,
    ukuranKertas: set.ukuranKertas || 'F4',
    stuName: firstStuName,
    kelasName: kInfo.namaKelas || 'Kelas',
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
    if (!isDownloadActionAllowedServer(auth.user, 'pdf')) {
      return { status: 'error', message: 'Akses unduh PDF untuk guru sedang dinonaktifkan oleh Admin pada Kontrol Unduhan.' };
    }

    var idKelas = sanitizeInputText(payload.idKelas, 40);
    var idSiswa = sanitizeInputText(payload.idSiswa, 40);
    if (auth.user.isWaliKelas && auth.user.idKelas) idKelas = auth.user.idKelas;
    if (!idKelas || !idSiswa) return { status: 'error', message: 'Parameter siswa atau kelas tidak lengkap.' };

    payload.idKelas = idKelas;
    var docRes = buildPaketRaporDocumentServer(payload, [idSiswa], false);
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
    if (!isDownloadActionAllowedServer(auth.user, 'cetak')) {
      return { status: 'error', message: 'Akses cetak laporan untuk guru sedang dinonaktifkan oleh Admin pada Kontrol Unduhan.' };
    }

    var idKelas = sanitizeInputText(payload.idKelas, 40);
    var idSiswa = sanitizeInputText(payload.idSiswa, 40);
    if (auth.user.isWaliKelas && auth.user.idKelas) idKelas = auth.user.idKelas;
    if (!idKelas) return { status: 'error', message: 'Parameter kelas tidak lengkap.' };

    var idList = [];
    var allActiveIds = getClassActiveStudentIdsForPrint(idKelas);
    if (Array.isArray(payload.studentIds) && payload.studentIds.length > 0) {
      var activeLookup = {};
      for (var ai = 0; ai < allActiveIds.length; ai++) activeLookup[allActiveIds[ai]] = true;
      for (var ri = 0; ri < payload.studentIds.length; ri++) {
        var rSid = sanitizeInputText(payload.studentIds[ri], 40);
        if (rSid && activeLookup[rSid]) idList.push(rSid);
      }
    } else if (payload.mode === 'all' || !idSiswa) {
      idList = allActiveIds;
    } else {
      idList = [idSiswa];
    }
    if (idList.length === 0) return { status: 'error', message: 'Tidak ada siswa aktif di kelas ini.' };

    payload.idKelas = idKelas;
    var docRes = buildPaketRaporDocumentServer(payload, idList, true);
    if (docRes.status !== 'success') return docRes;

    if (payload.chunkOnly) {
      return {
        status: 'success',
        bodyHtml: docRes.bodyHtml,
        ukuranKertas: docRes.ukuranKertas,
        kelasName: docRes.kelasName,
        pageCount: docRes.pageCount
      };
    }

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
    if (!isDownloadActionAllowedServer(auth.user, 'pdf')) {
      return { status: 'error', message: 'Akses unduh PDF untuk guru sedang dinonaktifkan oleh Admin pada Kontrol Unduhan.' };
    }

    var idKelas = sanitizeInputText(payload.idKelas, 40);
    if (auth.user.isWaliKelas && auth.user.idKelas) idKelas = auth.user.idKelas;
    if (!idKelas) return { status: 'error', message: 'Parameter kelas tidak lengkap.' };

    var allActive = getClassActiveStudentIdsForPrint(idKelas);
    var idList = [];
    if (Array.isArray(payload.studentIds) && payload.studentIds.length > 0) {
      var activeLookup = {};
      for (var ai = 0; ai < allActive.length; ai++) activeLookup[allActive[ai]] = true;
      for (var ri = 0; ri < payload.studentIds.length; ri++) {
        var rSid = sanitizeInputText(payload.studentIds[ri], 40);
        if (rSid && activeLookup[rSid]) idList.push(rSid);
      }
    } else {
      idList = allActive;
    }
    if (idList.length === 0) return { status: 'error', message: 'Tidak ada siswa aktif di kelas ini.' };

    payload.idKelas = idKelas;
    var docRes = buildPaketRaporDocumentServer(payload, idList, false);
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
