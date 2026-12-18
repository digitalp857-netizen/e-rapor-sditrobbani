/**
 * ============================================================================
 * E-RAPOR TERPADU SDIT ROBBANI — MODUL LAPORAN BULANAN & DASHBOARD BULANAN
 * File: laporan_bulanan.gs
 * ============================================================================
 */

function lbMonthToNumServer(bulanStr) {
  var low = String(bulanStr || '').trim().toLowerCase();
  if (!low) return 0;
  if (low.indexOf('jul') !== -1) return 7;
  if (low.indexOf('agu') !== -1 || low.indexOf('agt') !== -1 || low.indexOf('aug') !== -1) return 8;
  if (low.indexOf('sep') !== -1) return 9;
  if (low.indexOf('okt') !== -1 || low.indexOf('oct') !== -1) return 10;
  if (low.indexOf('nov') !== -1) return 11;
  if (low.indexOf('des') !== -1 || low.indexOf('dec') !== -1) return 12;
  if (low.indexOf('jan') !== -1) return 1;
  if (low.indexOf('feb') !== -1) return 2;
  if (low.indexOf('mar') !== -1) return 3;
  if (low.indexOf('apr') !== -1) return 4;
  if (low.indexOf('mei') !== -1 || low.indexOf('may') !== -1) return 5;
  if (low.indexOf('jun') !== -1) return 6;
  return 0;
}

function lbGetActiveMonthsForSemester(semester, settings) {
  var semLow = String(semester || 'Ganjil').trim().toLowerCase();
  if (semLow === 'genap') {
    return ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni'];
  }
  return ['Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
}

function lbFindQaMonthIndexServer(bulanStr, qaHeadersArr, semester) {
  var targetMo = lbMonthToNumServer(bulanStr);
  var hdrs = Array.isArray(qaHeadersArr) && qaHeadersArr.length > 0
    ? qaHeadersArr
    : (String(semester || '').toLowerCase() === 'genap' ? ['Jan', 'Feb', 'Mar', 'Apr', 'Mei'] : ['Juli', 'Agt', 'Sept', 'Okt', 'Nov']);
  for (var i = 0; i < hdrs.length; i++) {
    if (targetMo > 0 && lbMonthToNumServer(hdrs[i]) === targetMo) return i;
    if (String(hdrs[i] || '').trim().toLowerCase() === String(bulanStr || '').trim().toLowerCase()) return i;
  }
  return -1;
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
function lbResolveTargetForJenjangServer(settings, jenjang) {
  var ab = (settings && settings.aturanBulanan) ? settings.aturanBulanan : {};
  var tp = (ab.targetProgram && typeof ab.targetProgram === 'object') ? ab.targetProgram : {};
  var jStr = String(jenjang || '1').replace(/[^1-6]/g, '').charAt(0) || '1';
  var jNum = Number(jStr) || 1;
  var defNum = { '1': 10, '2': 15, '3': 20, '4': 30, '5': 30, '6': 30 };
  var numMap = (tp.numerasiMaxPerPekan && typeof tp.numerasiMaxPerPekan === 'object') ? tp.numerasiMaxPerPekan : defNum;
  var maxPekan = Number(numMap[jStr]) || defNum[jStr] || 20;
  var litGrp = jNum <= 2 ? '1-2' : (jNum <= 4 ? '3-4' : '5-6');
  var litMap = (tp.literasiTarget && typeof tp.literasiTarget === 'object') ? tp.literasiTarget : {};
  var defLitByJ = {
    '1': { jumlah: 4, keterangan: 'Membaca minimal 4 judul buku cerita sederhana bersama orang tua' },
    '2': { jumlah: 4, keterangan: 'Membaca minimal 4 judul buku cerita sederhana bersama orang tua' },
    '3': { jumlah: 1, keterangan: 'Membaca minimal 1 buku yang berhalaman minimal 40 halaman' },
    '4': { jumlah: 1, keterangan: 'Membaca minimal 1 buku yang berhalaman minimal 40 halaman' },
    '5': { jumlah: 1, keterangan: 'Membaca minimal 1 buku yang berhalaman minimal 50 halaman' },
    '6': { jumlah: 1, keterangan: 'Membaca minimal 1 buku yang berhalaman minimal 50 halaman' }
  };
  var litObj = litMap[jStr] || litMap[litGrp] || defLitByJ[jStr];
  return {
    jenjang: jStr,
    literasiGroup: litGrp,
    numerasiMaxPerPekan: maxPekan,
    literasiJumlah: Number(litObj.jumlah) || defLitByJ[jStr].jumlah,
    literasiKet: String(litObj.keterangan || defLitByJ[jStr].keterangan),
    myProjectTema: String(tp.myProjectTema || 'Green Today, Better Tomorrow')
  };
}

function lbGetMonthEffectiveWeeksCountServer(tahun, semester, activeMonths, bulan) {
  var mo = lbMonthToNumServer(bulan);
  if (!mo) {
    mo = (String(semester || '').toLowerCase() === 'genap') ? 1 : 7;
  }
  var m = String(tahun || '').match(/(\d{4})\s*\/\s*(\d{4})/);
  var yStart = m ? parseInt(m[1], 10) : 2025;
  var yEnd = m ? parseInt(m[2], 10) : (yStart + 1);
  var yr = (mo >= 7) ? yStart : yEnd;
  if (typeof countEffectiveWeeksInMonthServer === 'function') {
    return countEffectiveWeeksInMonthServer(yr, mo);
  }
  return 4;
}

function lbComputeClassKehadiranSummaryServer(students, recordsBySiswa, defEfektif) {
  var stuCount = (students || []).length;
  var totIzin = 0, totSakit = 0, totAlpha = 0, totTelat = 0, filled = 0;
  var sumEfektif = 0;
  for (var i = 0; i < stuCount; i++) {
    var st = students[i];
    var rec = recordsBySiswa ? recordsBySiswa[st.idSiswa] : null;
    if (rec) {
      filled += 1;
      sumEfektif += (Number(rec.hariEfektif) || defEfektif || 20);
      totIzin += (Number(rec.izin) || 0);
      totSakit += (Number(rec.sakit) || 0);
      totAlpha += (Number(rec.alpha) || 0);
      totTelat += (Number(rec.terlambat) || 0);
    }
  }
  var heKelas = filled > 0 ? Math.round(sumEfektif / filled) : (defEfektif || 20);
  var maxSlot = (stuCount > 0 ? stuCount : 1) * heKelas;
  var totKetidakhadiran = totIzin + totSakit + totAlpha;
  var totHadirSlot = Math.max(0, maxSlot - totKetidakhadiran);
  var totTepatWaktu = Math.max(0, maxSlot - totTelat);
  return {
    jumlahSiswa: stuCount,
    hariEfektif: heKelas,
    totalIzin: totIzin,
    totalSakit: totSakit,
    totalAlfa: totAlpha,
    totalKetidakhadiran: totKetidakhadiran,
    totalMaxHadir: maxSlot,
    totalHadir: totHadirSlot,
    persenHadir: maxSlot > 0 ? Math.round((totHadirSlot / maxSlot) * 100) : 0,
    totalTerlambat: totTelat,
    totalTepatWaktu: totTepatWaktu,
    persenDisiplin: maxSlot > 0 ? Math.round((totTepatWaktu / maxSlot) * 1000) / 10 : 0,
    filledCount: filled
  };
}

function lbComputeQaMonthlyTableForClassServer(qaIndArr, qaClassStudentRows, activeMonths, tahun, semester) {
  var indByCode = {};
  for (var i = 0; i < (qaIndArr || []).length; i++) {
    indByCode[qaIndArr[i].kodeIndikator] = qaIndArr[i];
  }
  var lbMonths = (Array.isArray(activeMonths) && activeMonths.length > 0) ? activeMonths : lbGetActiveMonthsForSemester(semester, null);
  var qaDefHdrs = (String(semester || '').toLowerCase() === 'genap') ? ['Jan', 'Feb', 'Mar', 'Apr', 'Mei'] : ['Juli', 'Agt', 'Sept', 'Okt', 'Nov'];
  var pekanDef = (typeof getQaBulanEffectiveWeeksServer === 'function')
    ? getQaBulanEffectiveWeeksServer(tahun, semester, qaDefHdrs)
    : [4, 4, 4, 4, 4];

  var out = [];
  for (var m = 0; m < lbMonths.length; m++) {
    var qaIdx = lbFindQaMonthIndexServer(lbMonths[m], qaDefHdrs, semester);
    var aspekAgg = {};
    for (var a = 1; a <= 8; a++) aspekAgg[a] = { sum: 0, cnt: 0 };
    if (qaIdx >= 0) {
      for (var r = 0; r < (qaClassStudentRows || []).length; r++) {
        var qRow = qaClassStudentRows[r];
        var skMap = qRow.skMap || {};
        var pekanRow = qRow.pekanArr || pekanDef;
        var rowHdrs = qRow.bHdrs || qaDefHdrs;
        var rIdx = lbFindQaMonthIndexServer(lbMonths[m], rowHdrs, semester);
        if (rIdx < 0) rIdx = qaIdx;
        var keys = Object.keys(skMap);
        for (var k = 0; k < keys.length; k++) {
          var ind = indByCode[keys[k]];
          if (!ind || !aspekAgg[ind.noAspek]) continue;
          var arr = skMap[keys[k]];
          if (!Array.isArray(arr) || rIdx >= arr.length) continue;
          var v = arr[rIdx];
          if (v === '' || v === null || v === undefined || isNaN(Number(v))) continue;
          var maxSk = (typeof getQaIndicatorMonthMaxServer === 'function')
            ? getQaIndicatorMonthMaxServer(ind, rIdx, pekanRow).maxSkor
            : 2;
          var norm = maxSk > 0 ? Math.max(0, Math.min(2, (Number(v) / maxSk) * 2)) : 0;
          aspekAgg[ind.noAspek].sum += norm;
          aspekAgg[ind.noAspek].cnt += 1;
        }
      }
    }
    var aspekPct = {};
    var totP = 0, cntP = 0;
    for (var aNo = 1; aNo <= 8; aNo++) {
      var ag = aspekAgg[aNo];
      if (ag.cnt > 0) {
        var pct = Math.round(((ag.sum / ag.cnt) / 2) * 100);
        aspekPct[String(aNo)] = pct;
        totP += pct;
        cntP += 1;
      } else {
        aspekPct[String(aNo)] = null;
      }
    }
    out.push({
      bulan: lbMonths[m],
      aspekPct: aspekPct,
      avgPersen: cntP > 0 ? Math.round((totP / cntP) * 10) / 10 : null,
      hasData: cntP > 0
    });
  }
  return out;
}

function lbGetDefaultProgramBucket(jenis, targetInfo, pekanCount) {
  return {
    jenis: jenis,
    evaluasiRtl: '',
    siswaMap: {},
    targetInfo: targetInfo || null,
    pekanEfektif: pekanCount || 4
  };
}

function lbReadProgramRecordsMapServer(ss, tahun, semester, idKelasOpt) {
  var rows = readSheetCachedFast(ss, SHEET_NAMES.LAPBUL_PROGRAM, DB_SCHEMA.LaporanBulananProgram.length);
  var byKey = {};
  for (var i = 0; i < rows.length; i++) {
    var r = rows[i];
    if (String(r[COL_LAPBUL_PROG.TAHUN] || '').trim() !== tahun) continue;
    if (String(r[COL_LAPBUL_PROG.SEMESTER] || '').trim().toLowerCase() !== semester.toLowerCase()) continue;
    var kId = String(r[COL_LAPBUL_PROG.ID_KELAS] || '').trim();
    if (idKelasOpt && kId !== idKelasOpt) continue;
    var bStr = String(r[COL_LAPBUL_PROG.BULAN] || '').trim().toLowerCase();
    var jenis = String(r[COL_LAPBUL_PROG.JENIS] || '').trim().toUpperCase();
    if (!kId || !jenis) continue;
    var key = kId + '|' + bStr + '|' + jenis;
    byKey[key] = {
      id: String(r[COL_LAPBUL_PROG.ID] || '').trim(),
      bulan: String(r[COL_LAPBUL_PROG.BULAN] || '').trim(),
      idKelas: kId,
      jenis: jenis,
      data: parseJsonSafeServer(r[COL_LAPBUL_PROG.DATA_JSON], {}),
      evaluasiRtl: String(r[COL_LAPBUL_PROG.EVALUASI] || '').trim()
    };
  }
  return byKey;
}

function lbReadAnekdotRowsServer(ss, tahun, semester, idKelasOpt) {
  var rows = readSheetCachedFast(ss, SHEET_NAMES.ANEKDOT, DB_SCHEMA.CatatanAnekdot.length);
  var list = [];
  for (var i = 0; i < rows.length; i++) {
    var r = rows[i];
    if (String(r[COL_ANEKDOT.TAHUN] || '').trim() !== tahun) continue;
    if (String(r[COL_ANEKDOT.SEMESTER] || '').trim().toLowerCase() !== semester.toLowerCase()) continue;
    var kId = String(r[COL_ANEKDOT.ID_KELAS] || '').trim();
    if (idKelasOpt && kId !== idKelasOpt) continue;
    list.push({
      idAnekdot: String(r[COL_ANEKDOT.ID] || '').trim(),
      timestamp: String(r[COL_ANEKDOT.TIMESTAMP] || '').trim(),
      tahunAjaran: tahun,
      semester: semester,
      bulan: String(r[COL_ANEKDOT.BULAN] || '').trim(),
      idKelas: kId,
      idSiswa: String(r[COL_ANEKDOT.ID_SISWA] || '').trim(),
      namaSiswa: String(r[COL_ANEKDOT.NAMA_SISWA] || '').trim(),
      tanggal: String(r[COL_ANEKDOT.TANGGAL] || '').trim(),
      kejadian: String(r[COL_ANEKDOT.KEJADIAN] || '').trim(),
      tindakLanjut: String(r[COL_ANEKDOT.TINDAK_LANJUT] || '').trim(),
      diisiOleh: String(r[COL_ANEKDOT.DIISI_OLEH] || '').trim()
    });
  }
  return list;
}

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
        terlambat: Math.max(0, parseInt(lr[COL_LAPORAN_BULANAN.TERLAMBAT], 10) || 0),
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
    var qaClassRowsForMonthly = [];
    for (var q = 0; q < qaRows.length; q++) {
      var qr = qaRows[q];
      if (String(qr[COL_NILAI_QA.TAHUN] || '').trim() !== tahun) continue;
      if (String(qr[COL_NILAI_QA.SEMESTER] || '').trim().toLowerCase() !== semester.toLowerCase()) continue;
      if (String(qr[COL_NILAI_QA.ID_KELAS] || '').trim() !== idKelas) continue;
      var qSid = String(qr[COL_NILAI_QA.ID_SISWA] || '').trim();
      if (!stuSet[qSid]) continue;
      var bHdrsStu = parseJsonSafeServer(qr[COL_NILAI_QA.BULAN_JSON], qaDefaultHdrs);
      var rowHdrsArr = (Array.isArray(bHdrsStu) && bHdrsStu.length > 0) ? bHdrsStu : qaDefaultHdrs;
      var pekanArrStu = (typeof getQaBulanEffectiveWeeksServer === 'function')
        ? getQaBulanEffectiveWeeksServer(tahun, semester, (Array.isArray(bHdrsStu) && bHdrsStu.length === 5) ? bHdrsStu : qaDefaultHdrs)
        : null;
      var skMap = parseJsonSafeServer(qr[COL_NILAI_QA.SKOR_JSON], {});
      qaClassRowsForMonthly.push({ idSiswa: qSid, skMap: skMap, pekanArr: pekanArrStu, bHdrs: rowHdrsArr });
      var stuMIdx = lbFindQaMonthIndexServer(bulan, rowHdrsArr, semester);
      var indKeys = Object.keys(skMap || {});
      var sumM = 0, cntM = 0;
      for (var ik = 0; ik < indKeys.length; ik++) {
        var kCode = indKeys[ik];
        var arr = skMap[kCode];
        if (Array.isArray(arr) && stuMIdx >= 0 && stuMIdx < arr.length) {
          var v = arr[stuMIdx];
          if (v !== '' && v !== null && v !== undefined && !isNaN(Number(v))) {
            var indObj = qaIndByCode[kCode] || null;
            var maxSk = (indObj && typeof getQaIndicatorMonthMaxServer === 'function')
              ? getQaIndicatorMonthMaxServer(indObj, stuMIdx, pekanArrStu).maxSkor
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

    var targetInfo = lbResolveTargetForJenjangServer(settings, kelasInfo ? kelasInfo.jenjang : '1');
    var pekanEfektifBulan = lbGetMonthEffectiveWeeksCountServer(tahun, semester, activeMonths, bulan);
    var kehadiranKelas = lbComputeClassKehadiranSummaryServer(students, recordsBySiswa, defEfektif);
    var progMap = lbReadProgramRecordsMapServer(ss, tahun, semester, idKelas);
    var bLow = String(bulan || '').trim().toLowerCase();

    var qaMonthlyRaw = lbComputeQaMonthlyTableForClassServer(qIndArr, qaClassRowsForMonthly, activeMonths, tahun, semester);
    var qaAutoBulanAktif = { aspekPct: {}, avgPersen: null, hasData: false };
    var qaEvalByMonth = {};
    for (var qm = 0; qm < qaMonthlyRaw.length; qm++) {
      var qmRow = qaMonthlyRaw[qm];
      if (String(qmRow.bulan || '').toLowerCase() === bLow) {
        qaAutoBulanAktif = {
          aspekPct: qmRow.aspekPct || {},
          avgPersen: qmRow.avgPersen,
          hasData: Boolean(qmRow.hasData)
        };
      }
      var qmRec = progMap[idKelas + '|' + String(qmRow.bulan).toLowerCase() + '|QA_EVAL'];
      qmRow.evaluasiRtl = qmRec ? qmRec.evaluasiRtl : '';
      qmRow.manualAspekPct = (qmRec && qmRec.data && qmRec.data.aspekPct) ? qmRec.data.aspekPct : null;
      qaEvalByMonth[qmRow.bulan] = qmRow.evaluasiRtl;
    }

    // Akumulasi skor ASIK 1 semester per siswa (maks 30)
    var asikSemBySiswa = {};
    for (var am = 0; am < activeMonths.length; am++) {
      var mRec = progMap[idKelas + '|' + String(activeMonths[am]).toLowerCase() + '|ASIK'];
      var mStu = (mRec && mRec.data && mRec.data.students) ? mRec.data.students : {};
      var pkAm = lbGetMonthEffectiveWeeksCountServer(tahun, semester, activeMonths, activeMonths[am]);
      for (var si = 0; si < students.length; si++) {
        var stId = students[si].idSiswa;
        var ent = mStu[stId] || {};
        var arbArr = Array.isArray(ent.arabic) ? ent.arabic : [];
        var engArr = Array.isArray(ent.english) ? ent.english : [];
        var sA = 0, sE = 0;
        for (var w = 0; w < pkAm; w++) { sA += (Number(arbArr[w]) > 0 ? 1 : 0); sE += (Number(engArr[w]) > 0 ? 1 : 0); }
        asikSemBySiswa[stId] = (asikSemBySiswa[stId] || 0) + sA + sE;
      }
    }

    var getProgSlice = function (bulanKey, jenisKey) {
      var found = progMap[idKelas + '|' + bulanKey + '|' + jenisKey];
      return found ? { data: found.data || {}, evaluasiRtl: found.evaluasiRtl || '' } : { data: {}, evaluasiRtl: '' };
    };
    var programData = {
      qaEval: getProgSlice(bLow, 'QA_EVAL'),
      kehadiranRingkas: getProgSlice(bLow, 'KEHADIRAN_RINGKAS'),
      asik: getProgSlice(bLow, 'ASIK'),
      asikSemBySiswa: asikSemBySiswa,
      numerasi: getProgSlice(bLow, 'NUMERASI'),
      literasi: getProgSlice(bLow, 'LITERASI'),
      myProject: getProgSlice('semester', 'MY_PROJECT')
    };
    var anekdotList = lbReadAnekdotRowsServer(ss, tahun, semester, idKelas);

    return {
      status: 'success',
      cacheVersion: snap.ver,
      tahunAjaran: tahun,
      semester: semester,
      bulan: bulan,
      activeMonths: activeMonths,
      pekanEfektifBulan: pekanEfektifBulan,
      targetProgram: targetInfo,
      kelasInfo: kelasInfo,
      students: students,
      recordsBySiswa: recordsBySiswa,
      kehadiranKelas: kehadiranKelas,
      qaAutoBulanAktif: qaAutoBulanAktif,
      qaBulananTable: qaMonthlyRaw,
      qaBySiswa: qaBySiswa,
      akadBySiswa: akadBySiswa,
      programData: programData,
      anekdotList: anekdotList,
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
      var terlambat = Math.max(0, Math.min(he, parseInt(ent.terlambat, 10) || 0));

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
        sikap, disiplin, kebersihan, tb, bb, lit, eks, cat, auth.user.nama, String(terlambat)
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

/**
 * Menyimpan data komponen program Laporan Bulanan (QA_EVAL, ASIK, NUMERASI, LITERASI, MY_PROJECT)
 */
function saveLaporanBulananProgramServer(payload) {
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
    var jenis = sanitizeInputText(payload.jenisProgram, 30).toUpperCase();
    var bulan = (jenis === 'MY_PROJECT') ? 'SEMESTER' : (sanitizeInputText(payload.bulan, 30) || '');
    var idKelas = sanitizeInputText(payload.idKelas, 40);
    if (auth.user.isWaliKelas && auth.user.idKelas) idKelas = auth.user.idKelas;
    if (!tahun || !bulan || !idKelas || !jenis) {
      return { status: 'error', message: 'Periode, bulan, kelas, dan jenis program wajib diisi.' };
    }
    if (['QA_EVAL', 'KEHADIRAN_RINGKAS', 'ASIK', 'NUMERASI', 'LITERASI', 'MY_PROJECT'].indexOf(jenis) === -1) {
      return { status: 'error', message: 'Jenis program Laporan Bulanan tidak dikenal.' };
    }
    if (isPeriodLockedForUser(auth.user, tahun, semester, 'bulanan')) {
      return { status: 'error', message: 'Input Laporan Bulanan atau periode ' + tahun + ' (' + semester + ') sedang dikunci oleh Admin.' };
    }

    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var sheet = ss.getSheetByName(SHEET_NAMES.LAPBUL_PROGRAM);
    if (!sheet) {
      setupDatabase();
      sheet = ss.getSheetByName(SHEET_NAMES.LAPBUL_PROGRAM);
      if (!sheet) return { status: 'error', message: 'Sheet LaporanBulananProgram belum siap.' };
    }

    var numCols = DB_SCHEMA.LaporanBulananProgram.length;
    var rows = sheet.getLastRow() > 1 ? sheet.getRange(2, 1, sheet.getLastRow() - 1, numCols).getDisplayValues() : [];
    var targetRowNum = -1;
    var targetId = '';
    for (var i = 0; i < rows.length; i++) {
      var r = rows[i];
      if (String(r[COL_LAPBUL_PROG.TAHUN] || '').trim() !== tahun) continue;
      if (String(r[COL_LAPBUL_PROG.SEMESTER] || '').trim().toLowerCase() !== semester.toLowerCase()) continue;
      if (String(r[COL_LAPBUL_PROG.BULAN] || '').trim().toLowerCase() !== bulan.toLowerCase()) continue;
      if (String(r[COL_LAPBUL_PROG.ID_KELAS] || '').trim() !== idKelas) continue;
      if (String(r[COL_LAPBUL_PROG.JENIS] || '').trim().toUpperCase() !== jenis) continue;
      targetRowNum = i + 2;
      targetId = String(r[COL_LAPBUL_PROG.ID] || '').trim();
      break;
    }

    var dataJson = JSON.stringify(payload.data || {});
    var evalTxt = sanitizeInputText(payload.evaluasiRtl, 1500);
    var ts = nowJakartaStr();
    if (!targetId) targetId = generateNextSeqId(sheet, COL_LAPBUL_PROG.ID, 'LBP');

    var rowArr = [targetId, ts, tahun, semester, bulan, idKelas, jenis, dataJson, evalTxt, auth.user.nama];
    if (targetRowNum > 0) {
      sheet.getRange(targetRowNum, 1, 1, numCols).setValues([rowArr]);
    } else {
      sheet.appendRow(rowArr);
    }

    SpreadsheetApp.flush();
    invalidateAppCaches();
    return { status: 'success', message: 'Data ' + jenis.replace('_', ' ') + ' berhasil disimpan.' };
  } catch (err) {
    Logger.log('Error saveLaporanBulananProgramServer: ' + err.toString());
    return { status: 'error', message: err.toString() };
  } finally {
    lock.releaseLock();
  }
}

/**
 * Menyimpan / memperbarui 1 Catatan Anekdot siswa
 */
function saveCatatanAnekdotServer(payload) {
  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    ensureDatabaseReady();
    if (!payload) return { status: 'error', message: 'Data anekdot kosong.' };
    var auth = requireAuthSession(payload.sessionToken);
    if (!auth.ok) return { status: 'error', message: auth.message };
    if (auth.user.isGuruMapel) {
      return { status: 'error', message: 'Akses ditolak: Catatan Anekdot khusus Admin dan Wali Kelas.' };
    }

    var tahun = sanitizeInputText(payload.tahunAjaran, 20);
    var semester = sanitizeInputText(payload.semester, 20) === 'Genap' ? 'Genap' : 'Ganjil';
    var bulan = sanitizeInputText(payload.bulan, 30);
    var idKelas = sanitizeInputText(payload.idKelas, 40);
    if (auth.user.isWaliKelas && auth.user.idKelas) idKelas = auth.user.idKelas;
    if (!tahun || !idKelas) return { status: 'error', message: 'Periode dan kelas wajib diisi.' };
    if (isPeriodLockedForUser(auth.user, tahun, semester, 'bulanan')) {
      return { status: 'error', message: 'Input Laporan Bulanan atau periode sedang dikunci Admin.' };
    }

    var idAnekdot = sanitizeInputText(payload.idAnekdot, 40);
    var idSiswa = sanitizeInputText(payload.idSiswa, 40);
    var namaSiswa = sanitizeInputText(payload.namaSiswa, 140);
    var tanggal = sanitizeInputText(payload.tanggal, 60);
    var kejadian = sanitizeInputText(payload.kejadian, 1000);
    var tindakLanjut = sanitizeInputText(payload.tindakLanjut, 1000);
    if (!namaSiswa || !kejadian) {
      return { status: 'error', message: 'Nama peserta didik dan uraian kejadian wajib diisi.' };
    }

    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var sheet = ss.getSheetByName(SHEET_NAMES.ANEKDOT);
    if (!sheet) {
      setupDatabase();
      sheet = ss.getSheetByName(SHEET_NAMES.ANEKDOT);
      if (!sheet) return { status: 'error', message: 'Sheet CatatanAnekdot belum siap.' };
    }

    var numCols = DB_SCHEMA.CatatanAnekdot.length;
    var rows = sheet.getLastRow() > 1 ? sheet.getRange(2, 1, sheet.getLastRow() - 1, numCols).getDisplayValues() : [];
    var targetRow = -1;
    if (idAnekdot) {
      for (var i = 0; i < rows.length; i++) {
        if (String(rows[i][COL_ANEKDOT.ID] || '').trim() === idAnekdot) {
          if (!auth.user.isAdmin && String(rows[i][COL_ANEKDOT.ID_KELAS] || '').trim() !== idKelas) {
            return { status: 'error', message: 'Akses ditolak untuk catatan anekdot kelas lain.' };
          }
          targetRow = i + 2;
          break;
        }
      }
    }

    var ts = nowJakartaStr();
    var recId = targetRow > 0 ? idAnekdot : generateNextSeqId(sheet, COL_ANEKDOT.ID, 'ANK');
    var rowArr = [recId, ts, tahun, semester, bulan, idKelas, idSiswa, namaSiswa, tanggal, kejadian, tindakLanjut, auth.user.nama];
    if (targetRow > 0) sheet.getRange(targetRow, 1, 1, numCols).setValues([rowArr]);
    else sheet.appendRow(rowArr);

    SpreadsheetApp.flush();
    invalidateAppCaches();
    return { status: 'success', message: 'Catatan anekdot berhasil disimpan.', idAnekdot: recId };
  } catch (err) {
    Logger.log('Error saveCatatanAnekdotServer: ' + err.toString());
    return { status: 'error', message: err.toString() };
  } finally {
    lock.releaseLock();
  }
}

function refineCatatanAnekdotLocalServer(namaSiswa, kejadianRaw, tindakLanjutRaw) {
  var studentLabel = String(namaSiswa || '').trim() || 'Ananda';
  var normalizeInformal = function (txt) {
    var s = String(txt || '').trim().replace(/\s+/g, ' ');
    if (!s) return '';
    var map = [
      [/\byg\b/gi, 'yang'],
      [/\bdgn\b/gi, 'dengan'],
      [/\bortu\b/gi, 'orang tua'],
      [/\bsdh\b/gi, 'sudah'],
      [/\bblm\b/gi, 'belum'],
      [/\bkrn\b/gi, 'karena'],
      [/\btp\b/gi, 'tetapi'],
      [/\butk\b/gi, 'untuk'],
      [/\bdlm\b/gi, 'dalam'],
      [/\bsgt\b/gi, 'sangat'],
      [/\bbgt\b/gi, 'sekali'],
      [/\btemen\b/gi, 'teman'],
      [/\btmn\b/gi, 'teman'],
      [/\btdk\b/gi, 'tidak'],
      [/\bgk\b/gi, 'tidak'],
      [/\bga\b/gi, 'tidak'],
      [/\bnggak\b/gi, 'tidak'],
      [/\bgak\b/gi, 'tidak'],
      [/\banak\b/gi, 'Ananda'],
      [/\bsiswa\b/gi, 'Ananda'],
      [/\bmurid\b/gi, 'Ananda'],
      [/\bnyembunyiin\b/gi, 'menyembunyikan'],
      [/\bngambil\b/gi, 'mengambil'],
      [/\bdikasih\b/gi, 'diberikan'],
      [/\bngomong\b/gi, 'berbicara'],
      [/\bberantem\b/gi, 'berselisih'],
      [/\bbkn\b/gi, 'bukan'],
      [/\bkpd\b/gi, 'kepada'],
      [/\bsdh\b/gi, 'sudah']
    ];
    for (var i = 0; i < map.length; i++) {
      s = s.replace(map[i][0], map[i][1]);
    }
    s = s.replace(/\s+([.,!?;:])/g, '$1').replace(/\s+/g, ' ').trim();
    if (s) s = s.charAt(0).toUpperCase() + s.slice(1);
    if (s && !/[.!?]$/.test(s)) s += '.';
    return s;
  };

  var kej = normalizeInformal(kejadianRaw);
  if (kej && studentLabel && kej.toLowerCase().indexOf(studentLabel.toLowerCase()) === -1 && !/^Ananda\b/i.test(kej)) {
    kej = 'Pada kegiatan pengamatan di kelas, ' + studentLabel + ' ' + kej.charAt(0).toLowerCase() + kej.slice(1);
  }
  var rtl = normalizeInformal(tindakLanjutRaw);
  if (!rtl) {
    rtl = 'Wali kelas memberikan pendampingan secara persuasif serta menanamkan pembiasaan adab yang baik, disertai komunikasi berkala bersama orang tua untuk pembinaan bersama.';
  } else if (!/^Wali kelas|^Guru|^Dilakukan/i.test(rtl)) {
    rtl = 'Wali kelas telah menindaklanjuti dengan ' + rtl.charAt(0).toLowerCase() + rtl.slice(1);
  }
  return { kejadian: kej, tindakLanjut: rtl };
}

function refineCatatanAnekdotAiServer(payload) {
  try {
    ensureDatabaseReady();
    payload = payload || {};
    var auth = requireAuthSession(payload.sessionToken);
    if (!auth.ok) return { status: 'error', message: auth.message };
    if (auth.user.isGuruMapel) {
      return { status: 'error', message: 'Akses ditolak: Catatan Anekdot khusus Admin dan Wali Kelas.' };
    }

    var namaSiswa = sanitizeInputText(payload.namaSiswa, 140) || 'Ananda';
    var kejadian = sanitizeInputText(payload.kejadian, 1000);
    var tindakLanjut = sanitizeInputText(payload.tindakLanjut, 1000);
    if (!kejadian || kejadian.length < 3) {
      return { status: 'error', message: 'Tuliskan uraian singkat kejadian terlebih dahulu (minimal 3 karakter).' };
    }

    var apiKey = String(PropertiesService.getScriptProperties().getProperty('ROS_GEMINI_API_KEY') || '').trim();
    if (apiKey) {
      try {
        var promptText = 'Anda adalah asisten penyusun Catatan Anekdot pendidikan SD Islam Terpadu (SDIT Robbani).\n' +
          'Rapikan catatan guru berikut menjadi bahasa laporan pendidik Indonesia yang santun, objektif, konstruktif, dan bebas singkatan informal.\n' +
          'Nama peserta didik: ' + namaSiswa + '\n' +
          'Draf kejadian: ' + kejadian + '\n' +
          'Draf tindak lanjut (boleh kosong): ' + (tindakLanjut || '(kosong — buatkan saran tindak lanjut pembinaan yang relevan dan hangat)') + '\n\n' +
          'Kembalikan HANYA JSON murni tanpa penjelasan lain dengan format tepat:\n' +
          '{"kejadian":"...","tindakLanjut":"..."}';

        var url = 'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=' + encodeURIComponent(apiKey);
        var resp = UrlFetchApp.fetch(url, {
          method: 'post',
          contentType: 'application/json',
          muteHttpExceptions: true,
          payload: JSON.stringify({
            contents: [{ parts: [{ text: promptText }] }],
            generationConfig: { temperature: 0.4, maxOutputTokens: 512 }
          })
        });
        if (resp && resp.getResponseCode() >= 200 && resp.getResponseCode() < 300) {
          var bodyObj = JSON.parse(resp.getContentText() || '{}');
          var rawText = (bodyObj.candidates && bodyObj.candidates[0] && bodyObj.candidates[0].content && bodyObj.candidates[0].content.parts && bodyObj.candidates[0].content.parts[0] && bodyObj.candidates[0].content.parts[0].text)
            ? String(bodyObj.candidates[0].content.parts[0].text) : '';
          var jsonClean = rawText.replace(/```json\s*/gi, '').replace(/```/g, '').trim();
          var mJson = jsonClean.match(/\{[\s\S]*\}/);
          if (mJson) jsonClean = mJson[0];
          var aiParsed = JSON.parse(jsonClean);
          if (aiParsed && String(aiParsed.kejadian || '').trim()) {
            return {
              status: 'success',
              mode: 'gemini',
              kejadian: sanitizeInputText(aiParsed.kejadian, 1000),
              tindakLanjut: sanitizeInputText(aiParsed.tindakLanjut || tindakLanjut, 1000)
            };
          }
        }
      } catch (aiErr) {
        Logger.log('Fallback lokal AI anekdot: ' + aiErr.toString());
      }
    }

    var localRes = refineCatatanAnekdotLocalServer(namaSiswa, kejadian, tindakLanjut);
    return {
      status: 'success',
      mode: 'lokal',
      kejadian: localRes.kejadian,
      tindakLanjut: localRes.tindakLanjut
    };
  } catch (err) {
    Logger.log('Error refineCatatanAnekdotAiServer: ' + err.toString());
    return { status: 'error', message: err.toString() };
  }
}

function deleteCatatanAnekdotServer(payload) {
  var lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    ensureDatabaseReady();
    if (!payload) return { status: 'error', message: 'Data kosong.' };
    var auth = requireAuthSession(payload.sessionToken);
    if (!auth.ok) return { status: 'error', message: auth.message };
    if (auth.user.isGuruMapel) return { status: 'error', message: 'Akses ditolak.' };

    var idAnekdot = sanitizeInputText(payload.idAnekdot, 40);
    if (!idAnekdot) return { status: 'error', message: 'ID catatan anekdot tidak valid.' };

    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var sheet = ss.getSheetByName(SHEET_NAMES.ANEKDOT);
    if (!sheet || sheet.getLastRow() <= 1) return { status: 'error', message: 'Data catatan anekdot kosong.' };

    var numCols = DB_SCHEMA.CatatanAnekdot.length;
    var rows = sheet.getRange(2, 1, sheet.getLastRow() - 1, numCols).getDisplayValues();
    for (var i = 0; i < rows.length; i++) {
      if (String(rows[i][COL_ANEKDOT.ID] || '').trim() === idAnekdot) {
        var rKls = String(rows[i][COL_ANEKDOT.ID_KELAS] || '').trim();
        var rThn = String(rows[i][COL_ANEKDOT.TAHUN] || '').trim();
        var rSem = String(rows[i][COL_ANEKDOT.SEMESTER] || '').trim();
        if (!auth.user.isAdmin && auth.user.idKelas !== rKls) {
          return { status: 'error', message: 'Anda tidak berwenang menghapus catatan kelas lain.' };
        }
        if (isPeriodLockedForUser(auth.user, rThn, rSem, 'bulanan')) {
          return { status: 'error', message: 'Periode/modul sedang dikunci Admin.' };
        }
        sheet.deleteRow(i + 2);
        SpreadsheetApp.flush();
        invalidateAppCaches();
        return { status: 'success', message: 'Catatan anekdot berhasil dihapus.' };
      }
    }
    return { status: 'error', message: 'Catatan anekdot tidak ditemukan.' };
  } catch (err) {
    return { status: 'error', message: err.toString() };
  } finally {
    lock.releaseLock();
  }
}

/**
 * Rekap sederhana seluruh kelas (1A-6D) untuk Dashboard Tab Rekap Bulanan Seluruh Kelas
 */
function getRekapLaporanBulananSekolahServer(payload) {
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
    var scopeMode = (sanitizeInputText(payload.scopeMode, 20) === 'semester') ? 'semester' : 'bulan';
    var filterMonths = (scopeMode === 'semester') ? activeMonths : [bulan];
    var filterMonthsLow = filterMonths.map(function (m) { return String(m || '').toLowerCase(); });

    var kelasMap = buildKelasMapInternal();
    var kelasList = [];
    Object.keys(kelasMap).forEach(function (kid) {
      var kObj = kelasMap[kid];
      if (String(kObj.status || 'Aktif').toLowerCase() !== 'aktif') return;
      if (auth.user.isWaliKelas && auth.user.idKelas && kObj.idKelas !== auth.user.idKelas) return;
      kelasList.push(kObj);
    });
    kelasList.sort(function (a, b) {
      var ja = parseInt(a.jenjang, 10) || 99;
      var jb = parseInt(b.jenjang, 10) || 99;
      if (ja !== jb) return ja - jb;
      return String(a.namaKelas || '').localeCompare(String(b.namaKelas || ''));
    });

    var stuByKelas = {};
    var sRows = snap.siswa || [];
    for (var s = 0; s < sRows.length; s++) {
      var sr = sRows[s];
      if (String(sr[COL_SISWA.STATUS] || 'Aktif').trim().toLowerCase() !== 'aktif') continue;
      var sk = String(sr[COL_SISWA.ID_KELAS] || '').trim();
      if (!stuByKelas[sk]) stuByKelas[sk] = [];
      stuByKelas[sk].push({ idSiswa: String(sr[COL_SISWA.ID] || '').trim() });
    }

    var defEfektif = (settings.aturanBulanan && Number(settings.aturanBulanan.hariEfektifDefault) > 0)
      ? Number(settings.aturanBulanan.hariEfektifDefault)
      : 20;
    var progMap = lbReadProgramRecordsMapServer(ss, tahun, semester, '');
    var lbRows = readSheetCachedFast(ss, SHEET_NAMES.LAPORAN_BULANAN, DB_SCHEMA.LaporanBulanan.length);

    // Index kehadiran LaporanBulanan per kelas + bulan
    var lbByKelasMonth = {};
    for (var l = 0; l < lbRows.length; l++) {
      var lr = lbRows[l];
      if (String(lr[COL_LAPORAN_BULANAN.TAHUN] || '').trim() !== tahun) continue;
      if (String(lr[COL_LAPORAN_BULANAN.SEMESTER] || '').trim().toLowerCase() !== semester.toLowerCase()) continue;
      var lM = String(lr[COL_LAPORAN_BULANAN.BULAN] || '').trim().toLowerCase();
      if (filterMonthsLow.indexOf(lM) === -1) continue;
      var lK = String(lr[COL_LAPORAN_BULANAN.ID_KELAS] || '').trim();
      var lSid = String(lr[COL_LAPORAN_BULANAN.ID_SISWA] || '').trim();
      if (!lK || !lSid) continue;
      if (!lbByKelasMonth[lK]) lbByKelasMonth[lK] = {};
      if (!lbByKelasMonth[lK][lM]) lbByKelasMonth[lK][lM] = {};
      var heVal = parseInt(lr[COL_LAPORAN_BULANAN.HARI_EFEKTIF], 10);
      if (isNaN(heVal) || heVal <= 0) heVal = defEfektif;
      lbByKelasMonth[lK][lM][lSid] = {
        hariEfektif: heVal,
        sakit: Math.max(0, parseInt(lr[COL_LAPORAN_BULANAN.SAKIT], 10) || 0),
        izin: Math.max(0, parseInt(lr[COL_LAPORAN_BULANAN.IZIN], 10) || 0),
        alpha: Math.max(0, parseInt(lr[COL_LAPORAN_BULANAN.ALPHA], 10) || 0),
        terlambat: Math.max(0, parseInt(lr[COL_LAPORAN_BULANAN.TERLAMBAT], 10) || 0)
      };
    }

    // Index QA NilaiQa per kelas
    var qaDefaultHdrs = (typeof getDefaultQaBulanHeaders === 'function') ? getDefaultQaBulanHeaders(semester, settings) : activeMonths;
    var qaRows = readSheetCachedFast(ss, SHEET_NAMES.NILAI_QA, DB_SCHEMA.NilaiQa.length);
    var qaByKelasRows = {};
    for (var q = 0; q < qaRows.length; q++) {
      var qr = qaRows[q];
      if (String(qr[COL_NILAI_QA.TAHUN] || '').trim() !== tahun) continue;
      if (String(qr[COL_NILAI_QA.SEMESTER] || '').trim().toLowerCase() !== semester.toLowerCase()) continue;
      var qK = String(qr[COL_NILAI_QA.ID_KELAS] || '').trim();
      if (!qK) continue;
      if (!qaByKelasRows[qK]) qaByKelasRows[qK] = [];
      var bh = parseJsonSafeServer(qr[COL_NILAI_QA.BULAN_JSON], qaDefaultHdrs);
      var rowHdrsArr2 = (Array.isArray(bh) && bh.length > 0) ? bh : qaDefaultHdrs;
      var pk = (typeof getQaBulanEffectiveWeeksServer === 'function')
        ? getQaBulanEffectiveWeeksServer(tahun, semester, (Array.isArray(bh) && bh.length === 5) ? bh : qaDefaultHdrs)
        : [4, 4, 4, 4, 4];
      qaByKelasRows[qK].push({ skMap: parseJsonSafeServer(qr[COL_NILAI_QA.SKOR_JSON], {}), pekanArr: pk, bHdrs: rowHdrsArr2 });
    }
    var qaIndCache = {};
    var qaAspekMeta = (Array.isArray(settings.qaAspekMeta) && settings.qaAspekMeta.length === 8) ? settings.qaAspekMeta : getDefaultQaAspekMetaServer();

    var qaOut = [], asikOut = [], numerasiOut = [], literasiOut = [], kehadiranOut = [], myProjectOut = [];

    for (var c = 0; c < kelasList.length; c++) {
      var ko = kelasList[c];
      var stList = stuByKelas[ko.idKelas] || [];
      var totalStu = stList.length;
      var targetInfo = lbResolveTargetForJenjangServer(settings, ko.jenjang);

      // 1. QA Rekap kelas (prioritaskan input manual di Laporan QA jika diisi, fallback ke NilaiQa)
      var jQa = (typeof normalizeQaJenjangServer === 'function') ? normalizeQaJenjangServer(ko.jenjang || ko.fase) : String(ko.jenjang || '1');
      if (!qaIndCache[jQa]) {
        var qLoaded = (typeof loadQaIndicatorsForContext === 'function') ? loadQaIndicatorsForContext(ss, tahun, semester, jQa) : { indicators: [] };
        qaIndCache[jQa] = (qLoaded && qLoaded.indicators) ? qLoaded.indicators : [];
      }
      var qaMonthly = lbComputeQaMonthlyTableForClassServer(qaIndCache[jQa], qaByKelasRows[ko.idKelas] || [], activeMonths, tahun, semester);
      var qaAspSum = { '1': 0, '2': 0, '3': 0, '4': 0, '5': 0, '6': 0, '7': 0, '8': 0 };
      var qaAspCnt = { '1': 0, '2': 0, '3': 0, '4': 0, '5': 0, '6': 0, '7': 0, '8': 0 };
      var evalArr = [];
      for (var qmi = 0; qmi < qaMonthly.length; qmi++) {
        var qmItem = qaMonthly[qmi];
        if (filterMonthsLow.indexOf(String(qmItem.bulan).toLowerCase()) === -1) continue;
        var evRec = progMap[ko.idKelas + '|' + String(qmItem.bulan).toLowerCase() + '|QA_EVAL'];
        if (evRec && evRec.evaluasiRtl) evalArr.push(evRec.evaluasiRtl);
        var manAsp = (evRec && evRec.data && evRec.data.aspekPct && typeof evRec.data.aspekPct === 'object') ? evRec.data.aspekPct : {};
        for (var aNo = 1; aNo <= 8; aNo++) {
          var akNo = String(aNo);
          var vMan = (manAsp[akNo] !== undefined && manAsp[akNo] !== '' && manAsp[akNo] !== null && !isNaN(Number(manAsp[akNo]))) ? Number(manAsp[akNo]) : null;
          var vAsp = (vMan !== null) ? vMan : qmItem.aspekPct[akNo];
          if (vAsp !== null && vAsp !== undefined) {
            qaAspSum[akNo] += Number(vAsp);
            qaAspCnt[akNo] += 1;
          }
        }
      }
      var aspPctMap = {};
      var qaTot = 0, qaCnt = 0;
      for (var aN = 1; aN <= 8; aN++) {
        var ak = String(aN);
        if (qaAspCnt[ak] > 0) {
          var avgA = Math.round(qaAspSum[ak] / qaAspCnt[ak]);
          aspPctMap[ak] = avgA;
          qaTot += avgA;
          qaCnt += 1;
        } else {
          aspPctMap[ak] = null;
        }
      }
      qaOut.push({
        idKelas: ko.idKelas,
        namaKelas: ko.namaKelas,
        jenjang: ko.jenjang,
        namaWaliKelas: ko.namaWaliKelas || '-',
        aspekPct: aspPctMap,
        avgPersen: qaCnt > 0 ? Math.round((qaTot / qaCnt) * 10) / 10 : null,
        evaluasiRtl: evalArr.length ? evalArr[evalArr.length - 1] : ''
      });

      // 2. ASIK Rekap kelas
      var asArb = 0, asEng = 0, asMaxSlots = 0, asEv = [];
      for (var mi = 0; mi < filterMonths.length; mi++) {
        var mName = filterMonths[mi];
        var mLow = String(mName).toLowerCase();
        var pkCount = lbGetMonthEffectiveWeeksCountServer(tahun, semester, activeMonths, mName);
        var aRec = progMap[ko.idKelas + '|' + mLow + '|ASIK'];
        if (aRec && aRec.evaluasiRtl) asEv.push(aRec.evaluasiRtl);
        var aStuMap = (aRec && aRec.data && aRec.data.students) ? aRec.data.students : {};
        var hasAsikEntry = Object.keys(aStuMap).length > 0;
        if (hasAsikEntry && totalStu > 0) {
          asMaxSlots += (totalStu * pkCount);
          for (var si = 0; si < stList.length; si++) {
            var se = aStuMap[stList[si].idSiswa] || {};
            var arb = Array.isArray(se.arabic) ? se.arabic : [];
            var eng = Array.isArray(se.english) ? se.english : [];
            for (var wk = 0; wk < pkCount; wk++) {
              asArb += (Number(arb[wk]) > 0 ? 1 : 0);
              asEng += (Number(eng[wk]) > 0 ? 1 : 0);
            }
          }
        }
      }
      asikOut.push({
        idKelas: ko.idKelas,
        namaKelas: ko.namaKelas,
        jenjang: ko.jenjang,
        totalSiswa: totalStu,
        arabicPct: asMaxSlots > 0 ? Math.round((asArb / asMaxSlots) * 100) : null,
        englishPct: asMaxSlots > 0 ? Math.round((asEng / asMaxSlots) * 100) : null,
        rataPct: asMaxSlots > 0 ? Math.round(((asArb + asEng) / (asMaxSlots * 2)) * 100) : null,
        evaluasiRtl: asEv.length ? asEv[asEv.length - 1] : ''
      });

      // 3. Numerasi Rekap kelas
      var numSum = 0, numMaxSum = 0, numFilledStu = 0, numEv = [];
      for (var nmi = 0; nmi < filterMonths.length; nmi++) {
        var nMonth = filterMonths[nmi];
        var nLow = String(nMonth).toLowerCase();
        var nPk = lbGetMonthEffectiveWeeksCountServer(tahun, semester, activeMonths, nMonth);
        var nRec = progMap[ko.idKelas + '|' + nLow + '|NUMERASI'];
        if (nRec && nRec.evaluasiRtl) numEv.push(nRec.evaluasiRtl);
        var nStuMap = (nRec && nRec.data && nRec.data.students) ? nRec.data.students : {};
        var nKeys = Object.keys(nStuMap);
        if (nKeys.length > 0 && totalStu > 0) {
          var monthMaxPerStu = nPk * targetInfo.numerasiMaxPerPekan;
          numMaxSum += (totalStu * monthMaxPerStu);
          numFilledStu += nKeys.length;
          for (var nsi = 0; nsi < stList.length; nsi++) {
            var nArr = (nStuMap[stList[nsi].idSiswa] && Array.isArray(nStuMap[stList[nsi].idSiswa].weeks)) ? nStuMap[stList[nsi].idSiswa].weeks : [];
            for (var nwk = 0; nwk < 5; nwk++) {
              var nv = Number(nArr[nwk]);
              if (!isNaN(nv) && nv > 0) numSum += nv;
            }
          }
        }
      }
      numerasiOut.push({
        idKelas: ko.idKelas,
        namaKelas: ko.namaKelas,
        jenjang: ko.jenjang,
        totalSiswa: totalStu,
        targetPerPekan: targetInfo.numerasiMaxPerPekan,
        avgSkor: numFilledStu > 0 ? Math.round((numSum / totalStu) * 10) / 10 : null,
        persen: numMaxSum > 0 ? Math.min(100, Math.round((numSum / numMaxSum) * 100)) : null,
        evaluasiRtl: numEv.length ? numEv[numEv.length - 1] : ''
      });

      // 4. Literasi Rekap kelas
      var litPctSum = 0, litMonthsWithData = 0, litTuntasSum = 0, litEv = [];
      for (var lmi = 0; lmi < filterMonths.length; lmi++) {
        var lLow = String(filterMonths[lmi]).toLowerCase();
        var lRec = progMap[ko.idKelas + '|' + lLow + '|LITERASI'];
        if (lRec && lRec.evaluasiRtl) litEv.push(lRec.evaluasiRtl);
        var lStuMap = (lRec && lRec.data && lRec.data.students) ? lRec.data.students : {};
        if (Object.keys(lStuMap).length > 0 && totalStu > 0) {
          litMonthsWithData += 1;
          var sumP = 0, tunC = 0;
          for (var lsi = 0; lsi < stList.length; lsi++) {
            var lEnt = lStuMap[stList[lsi].idSiswa] || {};
            var tgt = Number(lEnt.target) || targetInfo.literasiJumlah;
            var baca = Number(lEnt.dibaca) || 0;
            var pLaporan = tgt > 0 ? Math.min(100, (baca / tgt) * 100) : 0;
            sumP += pLaporan;
            if (baca >= tgt) tunC += 1;
          }
          litPctSum += Math.round(sumP / totalStu);
          litTuntasSum += tunC;
        }
      }
      literasiOut.push({
        idKelas: ko.idKelas,
        namaKelas: ko.namaKelas,
        jenjang: ko.jenjang,
        literasiGroup: targetInfo.literasiGroup,
        targetKeterangan: targetInfo.literasiKet,
        targetJumlah: targetInfo.literasiJumlah,
        totalSiswa: totalStu,
        mencapaiCount: litMonthsWithData > 0 ? Math.round(litTuntasSum / litMonthsWithData) : null,
        belumCount: litMonthsWithData > 0 ? Math.max(0, totalStu - Math.round(litTuntasSum / litMonthsWithData)) : null,
        persenBulanan: litMonthsWithData > 0 ? Math.round(litPctSum / litMonthsWithData) : null,
        evaluasiRtl: litEv.length ? litEv[litEv.length - 1] : ''
      });

      // 5. Kehadiran & Kedisiplinan Rekap kelas (prioritaskan input ringkas KEHADIRAN_RINGKAS jika diisi, fallback ke LaporanBulanan per siswa)
      var kSumS = 0, kSumI = 0, kSumA = 0, kSumTel = 0, kSumMax = 0, kSumHdr = 0, kFilledM = 0;
      for (var kmi = 0; kmi < filterMonthsLow.length; kmi++) {
        var krRec = progMap[ko.idKelas + '|' + filterMonthsLow[kmi] + '|KEHADIRAN_RINGKAS'];
        var krD = (krRec && krRec.data && typeof krRec.data === 'object') ? krRec.data : null;
        if (krD && (Number(krD.hariEfektif) > 0 || krD.izin !== undefined || krD.sakit !== undefined || krD.alfa !== undefined || krD.terlambat !== undefined)) {
          kFilledM += 1;
          var krHe = Math.max(1, Number(krD.hariEfektif) || defEfektif);
          var krStu = (totalStu > 0 ? totalStu : (Number(krD.jumlahSiswa) || 1));
          var krMax = krHe * krStu;
          var krI = Math.max(0, Number(krD.izin) || 0);
          var krS = Math.max(0, Number(krD.sakit) || 0);
          var krA = Math.max(0, Number(krD.alfa) || 0);
          var krT = Math.max(0, Number(krD.terlambat) || 0);
          kSumI += krI;
          kSumS += krS;
          kSumA += krA;
          kSumTel += krT;
          kSumMax += krMax;
          kSumHdr += Math.max(0, krMax - (krI + krS + krA));
          continue;
        }
        var kMapM = (lbByKelasMonth[ko.idKelas] && lbByKelasMonth[ko.idKelas][filterMonthsLow[kmi]]) ? lbByKelasMonth[ko.idKelas][filterMonthsLow[kmi]] : null;
        if (!kMapM) continue;
        var sumK = lbComputeClassKehadiranSummaryServer(stList, kMapM, defEfektif);
        if (sumK.filledCount > 0) {
          kFilledM += 1;
          kSumS += sumK.totalSakit;
          kSumI += sumK.totalIzin;
          kSumA += sumK.totalAlfa;
          kSumTel += sumK.totalTerlambat;
          kSumMax += sumK.totalMaxHadir;
          kSumHdr += sumK.totalHadir;
        }
      }
      kehadiranOut.push({
        idKelas: ko.idKelas,
        namaKelas: ko.namaKelas,
        namaWaliKelas: ko.namaWaliKelas || '-',
        totalSiswa: totalStu,
        sakit: kSumS,
        izin: kSumI,
        alfa: kSumA,
        terlambat: kSumTel,
        persenHadir: kSumMax > 0 ? Math.round((kSumHdr / kSumMax) * 100) : null,
        persenDisiplin: kSumMax > 0 ? Math.round(((kSumMax - kSumTel) / kSumMax) * 1000) / 10 : null,
        hasData: kFilledM > 0
      });

      // 6. My Project / SLC Rekap kelas
      var mpRec = progMap[ko.idKelas + '|semester|MY_PROJECT'];
      var mpStuMap = (mpRec && mpRec.data && mpRec.data.students) ? mpRec.data.students : {};
      var mpCnt = 0, mpSlcSum = 0, mpProjSum = 0;
      for (var msi = 0; msi < stList.length; msi++) {
        var mpEnt = mpStuMap[stList[msi].idSiswa];
        if (!mpEnt) continue;
        var slcArr = Array.isArray(mpEnt.slc) ? mpEnt.slc : [];
        var prjArr = Array.isArray(mpEnt.project) ? mpEnt.project : [];
        var sSum = 0, pSum = 0, anyV = false;
        for (var si2 = 0; si2 < 7; si2++) { var sv = Number(slcArr[si2]) || 0; if (sv > 0) anyV = true; sSum += sv; }
        for (var pi2 = 0; pi2 < 8; pi2++) { var pv = Number(prjArr[pi2]) || 0; if (pv > 0) anyV = true; pSum += pv; }
        if (anyV) { mpCnt += 1; mpSlcSum += sSum; mpProjSum += pSum; }
      }
      myProjectOut.push({
        idKelas: ko.idKelas,
        namaKelas: ko.namaKelas,
        totalSiswa: totalStu,
        dinilaiCount: mpCnt,
        avgSlc: mpCnt > 0 ? Math.round((mpSlcSum / mpCnt) * 10) / 10 : null,
        avgProject: mpCnt > 0 ? Math.round((mpProjSum / mpCnt) * 10) / 10 : null,
        avgTotal: mpCnt > 0 ? Math.round(((mpSlcSum + mpProjSum) / mpCnt) * 10) / 10 : null
      });
    }

    // 7. Catatan Anekdot Gabungan Seluruh Kelas
    var anekdotAll = lbReadAnekdotRowsServer(ss, tahun, semester, auth.user.isWaliKelas ? auth.user.idKelas : '');
    if (scopeMode === 'bulan') {
      var bTargetLow = String(bulan || '').toLowerCase();
      anekdotAll = anekdotAll.filter(function (a) {
        return !a.bulan || String(a.bulan).toLowerCase() === bTargetLow;
      });
    }
    anekdotAll = anekdotAll.map(function (a) {
      var kInfoA = kelasMap[a.idKelas];
      a.namaKelas = kInfoA ? kInfoA.namaKelas : (a.idKelas || '-');
      return a;
    });

    return {
      status: 'success',
      tahunAjaran: tahun,
      semester: semester,
      bulan: bulan,
      scopeMode: scopeMode,
      activeMonths: activeMonths,
      qaAspekMeta: qaAspekMeta,
      qa: qaOut,
      asik: asikOut,
      numerasi: numerasiOut,
      literasi: literasiOut,
      kehadiran: kehadiranOut,
      anekdot: anekdotAll,
      myProject: myProjectOut
    };
  } catch (err) {
    Logger.log('Error getRekapLaporanBulananSekolahServer: ' + err.toString());
    return { status: 'error', message: err.toString() };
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
