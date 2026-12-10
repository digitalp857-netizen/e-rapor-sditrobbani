/**
 * ============================================================================
 * E-RAPOR TERPADU SDIT ROBBANI
 * File: qa.gs (Penilaian Jaminan Mutu Bulanan, Master Indikator, Rapor QA 1 & QA 2)
 * ============================================================================
 */

var QA_ASPEK_META = [
  { noAspek: 1, kodeAspek: 'AL',  namaAspek: 'Memiliki Aqidah yang Lurus',                ketPendek: 'Aqidah yang Lurus',                color: '#1e60a8' },
  { noAspek: 2, kodeAspek: 'BB',  namaAspek: 'Dapat Beribadah dengan Benar',              ketPendek: 'Beribadah dengan Benar',           color: '#b8322b' },
  { noAspek: 3, kodeAspek: 'AK',  namaAspek: 'Berkepribadian Matang dan Berakhlak Karimah', ketPendek: 'Akhlak Karimah',                 color: '#7da632' },
  { noAspek: 4, kodeAspek: 'SSD', namaAspek: 'Bersungguh-sungguh dan Disiplin',           ketPendek: 'Bersungguh-sungguh dan Disiplin',  color: '#6e479e' },
  { noAspek: 5, kodeAspek: 'IA',  namaAspek: 'Interaksi yang Kuat dengan Al Qur\'an',     ketPendek: 'Interaksi dengan Al Qur\'an',      color: '#1a8ca8' },
  { noAspek: 6, kodeAspek: 'KH',  namaAspek: 'Memiliki Keterampilan Hidup',               ketPendek: 'Keterampilan Hidup',               color: '#e67822' },
  { noAspek: 7, kodeAspek: 'WL',  namaAspek: 'Memiliki Wawasan yang Luas',                ketPendek: 'Wawasan yang Luas',                color: '#1b355c' },
  { noAspek: 8, kodeAspek: 'PTH', namaAspek: 'Memiliki Kepedulian terhadap Lingkungan',   ketPendek: 'Peduli terhadap Lingkungan',       color: '#6e211e' }
];

function getQaAspekMetaDynamic(settingsOpt) {
  var set = settingsOpt || ((typeof getRaporSettings === 'function') ? getRaporSettings() : {});
  if (set && Array.isArray(set.qaAspekMeta) && set.qaAspekMeta.length === 8) {
    return set.qaAspekMeta;
  }
  return QA_ASPEK_META;
}

function getDefaultQaBulanHeaders(semester, settingsOpt) {
  var set = settingsOpt || ((typeof getRaporSettings === 'function') ? getRaporSettings() : {});
  if (String(semester || '').trim().toLowerCase() === 'genap') {
    return (set && Array.isArray(set.bulanGenap) && set.bulanGenap.length === 5)
      ? set.bulanGenap.slice()
      : ['Jan', 'Feb', 'Mar', 'Apr', 'Mei'];
  }
  return (set && Array.isArray(set.bulanGanjil) && set.bulanGanjil.length === 5)
    ? set.bulanGanjil.slice()
    : ['Juli', 'Agt', 'Sept', 'Okt', 'Nov'];
}

function buildDefaultQaIndicatorsServer() {
  var raw = [
    [1, 'AL',  'Memiliki Aqidah yang Lurus',                 '1.1',  'Terbiasa mengucapkan kalimat thayyibah dalam kehidupan sehari-hari'],
    [1, 'AL',  'Memiliki Aqidah yang Lurus',                 '1.2',  'Berperilaku jujur'],
    [2, 'BB',  'Dapat Beribadah dengan Benar',               '2.1',  'Berwudhu dengan benar'],
    [2, 'BB',  'Dapat Beribadah dengan Benar',               '2.2',  'Melaksanakan Shalat Subuh'],
    [2, 'BB',  'Dapat Beribadah dengan Benar',               '2.3',  'Melaksanakan Shalat Dzuhur'],
    [2, 'BB',  'Dapat Beribadah dengan Benar',               '2.4',  'Melaksanakan Shalat Ashar'],
    [2, 'BB',  'Dapat Beribadah dengan Benar',               '2.5',  'Melaksanakan Shalat Maghrib'],
    [2, 'BB',  'Dapat Beribadah dengan Benar',               '2.6',  'Melaksanakan Shalat Isya'],
    [2, 'BB',  'Dapat Beribadah dengan Benar',               '2.7',  'Melaksanakan Shalat Dhuha'],
    [2, 'BB',  'Dapat Beribadah dengan Benar',               '2.8',  'Membiasakan Shalat Sunnah Rawatib'],
    [2, 'BB',  'Dapat Beribadah dengan Benar',               '2.9',  'Melaksanakan dzikir dan doa setelah shalat'],
    [2, 'BB',  'Dapat Beribadah dengan Benar',               '2.10', 'Menutup aurat ketika keluar rumah'],
    [2, 'BB',  'Dapat Beribadah dengan Benar',               '2.11', 'Berinfaq 2 kali dalam satu pekan'],
    [2, 'BB',  'Dapat Beribadah dengan Benar',               '2.12', 'Mengenal puasa sunnah'],
    [3, 'AK',  'Berkepribadian Matang dan Berakhlak Karimah', '3.1',  'Membiasakan 5S (Senyum, Salam, Salim, Sopan, Santun)'],
    [3, 'AK',  'Berkepribadian Matang dan Berakhlak Karimah', '3.2',  'Menghormati, menyayangi, dan menghargai orang lain'],
    [3, 'AK',  'Berkepribadian Matang dan Berakhlak Karimah', '3.3',  'Menjaga adab berbicara dan berperilaku, serta empati terhadap orang lain'],
    [3, 'AK',  'Berkepribadian Matang dan Berakhlak Karimah', '3.4',  'Menjaga fasilitas umum atau inventaris sekolah'],
    [4, 'SSD', 'Bersungguh-sungguh dan Disiplin',            '4.1',  'Datang tepat waktu di sekolah'],
    [4, 'SSD', 'Bersungguh-sungguh dan Disiplin',            '4.2',  'Mengenakan seragam lengkap'],
    [4, 'SSD', 'Bersungguh-sungguh dan Disiplin',            '4.3',  'Berpakaian rapi, bersih, dan sopan'],
    [4, 'SSD', 'Bersungguh-sungguh dan Disiplin',            '4.4',  'Bersungguh-sungguh dalam mengikuti pembelajaran'],
    [4, 'SSD', 'Bersungguh-sungguh dan Disiplin',            '4.5',  'Bertanggung jawab terhadap barang pribadi'],
    [4, 'SSD', 'Bersungguh-sungguh dan Disiplin',            '4.6',  'Tidur lebih awal dan bangun sebelum fajar'],
    [4, 'SSD', 'Bersungguh-sungguh dan Disiplin',            '4.7',  'Menjauhi tontonan dan permainan yang kurang bermanfaat'],
    [5, 'IA',  'Interaksi yang Kuat dengan Al Qur\'an',      '5.1',  'Membaca Wafa / Al Qur\'an dengan memperhatikan kaidah ilmu tajwid'],
    [5, 'IA',  'Interaksi yang Kuat dengan Al Qur\'an',      '5.2',  'Menghafal Al Qur\'an juz 29 dan 30'],
    [6, 'KH',  'Memiliki Keterampilan Hidup',                '6.1',  'Membiasakan diri makan dan minum sesuai sunnah'],
    [6, 'KH',  'Memiliki Keterampilan Hidup',                '6.2',  'Membiasakan diri membersihkan sisa makanan setelah makan'],
    [6, 'KH',  'Memiliki Keterampilan Hidup',                '6.3',  'Membiasakan diri mencuci peralatan makan dan minum setelah digunakan'],
    [6, 'KH',  'Memiliki Keterampilan Hidup',                '6.4',  'Membiasakan diri meletakkan dan merapikan barang-barang pribadi pada tempatnya (sepatu, tas, alat shalat, buku, dll)'],
    [6, 'KH',  'Memiliki Keterampilan Hidup',                '6.5',  'Membiasakan diri berolah raga secara teratur'],
    [6, 'KH',  'Memiliki Keterampilan Hidup',                '6.6',  'Bekerja sama dengan orang lain baik dalam kelompok kecil maupun besar'],
    [6, 'KH',  'Memiliki Keterampilan Hidup',                '6.7',  'Bersedia membantu orang lain yang sedang memerlukan bantuan'],
    [6, 'KH',  'Memiliki Keterampilan Hidup',                '6.8',  'Menyampaikan pendapat dengan santun dalam kegiatan sehari-hari'],
    [7, 'WL',  'Memiliki Wawasan yang Luas',                 '7.1',  'Mengunjungi perpustakaan minimal 1 kali sepekan'],
    [7, 'WL',  'Memiliki Wawasan yang Luas',                 '7.2',  'Menggunakan teknologi informasi secara bijak'],
    [7, 'WL',  'Memiliki Wawasan yang Luas',                 '7.3',  'Mengikuti / mendengarkan kajian islami'],
    [7, 'WL',  'Memiliki Wawasan yang Luas',                 '7.4',  'Mengenal ilmuan muslim'],
    [7, 'WL',  'Memiliki Wawasan yang Luas',                 '7.5',  'Mengenal tokoh pejuang muslim Indonesia'],
    [7, 'WL',  'Memiliki Wawasan yang Luas',                 '7.6',  'Mengenal fiqih ibadah, thaharah, sholat, dan puasa'],
    [8, 'PTH', 'Memiliki Kepedulian terhadap Lingkungan',    '8.1',  'Menjaga kebersihan lingkungan'],
    [8, 'PTH', 'Memiliki Kepedulian terhadap Lingkungan',    '8.2',  'Melaksanakan piket'],
    [8, 'PTH', 'Memiliki Kepedulian terhadap Lingkungan',    '8.3',  'Membuang sampah pada tempatnya'],
    [2, 'BB',  'Dapat Beribadah dengan Benar',               '2.13', 'Melaksanakan Shalat Tahajud']
  ];
  var out = [];
  for (var i = 0; i < raw.length; i++) {
    out.push({
      idIndikatorQa: 'DEF-' + (i + 1),
      noAspek: raw[i][0],
      kodeAspek: raw[i][1],
      namaAspek: raw[i][2],
      kodeIndikator: raw[i][3],
      teksIndikator: raw[i][4],
      urutan: i + 1,
      status: 'Aktif'
    });
  }
  return out;
}

function resolveQaAccess(user, idKelas) {
  if (!user) return { allowed: false, canEditScores: false, canEditMaster: false, message: 'Sesi pengguna tidak valid.' };
  if (user.isGuruMapel) {
    return { allowed: false, canEditScores: false, canEditMaster: false, message: 'Menu Rapor QA khusus untuk Admin dan Wali Kelas.' };
  }
  if (user.isAdmin) {
    return { allowed: true, canEditScores: true, canEditMaster: true, message: 'Akses penuh Admin & Master Indikator QA.' };
  }
  if (user.isWaliKelas) {
    if (String(idKelas || '') !== String(user.idKelas || '')) {
      return { allowed: false, canEditScores: false, canEditMaster: false, message: 'Akses ditolak: Wali Kelas hanya dapat mengelola kelas binaannya.' };
    }
    return { allowed: true, canEditScores: true, canEditMaster: false, message: '' };
  }
  return { allowed: false, canEditScores: false, canEditMaster: false, message: 'Peran tidak memiliki akses.' };
}

function parseQaBulanMonthNumServer(label, fallbackIdx, semester) {
  var s = String(label || '').trim().toLowerCase();
  if (/jan/.test(s)) return 1;
  if (/feb/.test(s)) return 2;
  if (/mar/.test(s)) return 3;
  if (/apr/.test(s)) return 4;
  if (/mei|may/.test(s)) return 5;
  if (/jun/.test(s)) return 6;
  if (/jul/.test(s)) return 7;
  if (/ag|aug/.test(s)) return 8;
  if (/sep/.test(s)) return 9;
  if (/okt|oct/.test(s)) return 10;
  if (/nov/.test(s)) return 11;
  if (/des|dec/.test(s)) return 12;
  var idx = Number(fallbackIdx) || 0;
  return String(semester || '').toLowerCase() === 'genap' ? (1 + idx) : (7 + idx);
}

function countEffectiveWeeksInMonthServer(year, month1To12) {
  var y = parseInt(year, 10) || 2025;
  var m = parseInt(month1To12, 10) || 7;
  var daysInMonth = new Date(y, m, 0).getDate();
  var weekDayCount = {};
  for (var d = 1; d <= daysInMonth; d++) {
    var dt = new Date(y, m - 1, d);
    var dow = dt.getDay();
    if (dow === 0 || dow === 6) continue; // Hitung hari sekolah Senin-Jumat
    var mondayDate = d - (dow - 1);
    var key = String(mondayDate);
    weekDayCount[key] = (weekDayCount[key] || 0) + 1;
  }
  var eff = 0;
  var ks = Object.keys(weekDayCount);
  for (var i = 0; i < ks.length; i++) {
    if (weekDayCount[ks[i]] >= 3) eff++;
  }
  return Math.max(4, Math.min(5, eff));
}

function getQaBulanEffectiveWeeksServer(tahunAjaran, semester, bulanHeaders) {
  var m = String(tahunAjaran || '').match(/(\d{4})\s*\/\s*(\d{4})/);
  var yStart = m ? parseInt(m[1], 10) : 2025;
  var yEnd = m ? parseInt(m[2], 10) : (yStart + 1);
  var hdrs = Array.isArray(bulanHeaders) && bulanHeaders.length === 5
    ? bulanHeaders
    : (String(semester || '').toLowerCase() === 'genap' ? ['Jan', 'Feb', 'Mar', 'Apr', 'Mei'] : ['Juli', 'Agt', 'Sept', 'Okt', 'Nov']);
  var out = [];
  for (var i = 0; i < 5; i++) {
    var mo = parseQaBulanMonthNumServer(hdrs[i], i, semester);
    var yr = (mo >= 7) ? yStart : yEnd;
    out.push(countEffectiveWeeksInMonthServer(yr, mo));
  }
  return out;
}

function getQaIndicatorMonthMaxServer(ind, monthIdx, pekanArr) {
  var teks = String((ind && ind.teksIndikator) || '').toLowerCase();
  if (/infaq/.test(teks)) {
    var pk = (Array.isArray(pekanArr) && pekanArr[monthIdx]) ? Number(pekanArr[monthIdx]) : 4;
    if (isNaN(pk) || pk < 4) pk = 4;
    return { maxSkor: pk * 2, mode: 'infaq', pekan: pk };
  }
  if (/tahajud/.test(teks)) {
    return { maxSkor: 8, mode: 'tahajud', pekan: 4 };
  }
  return { maxSkor: 2, mode: 'standard', pekan: 0 };
}

function computeQaIndicatorStatsServer(arr, settingsOpt, indOpt, pekanArrOpt) {
  var set = settingsOpt || ((typeof getRaporSettings === 'function') ? getRaporSettings() : {});
  var at = (set && set.aturanNilai) ? set.aturanNilai : {};
  var bTuntas = Number(at.qaBatasTuntas) > 0 ? Number(at.qaBatasTuntas) : 1.80;
  var bBaik = Number(at.qaBatasBaik) > 0 ? Number(at.qaBatasBaik) : 1.60;
  var list = Array.isArray(arr) ? arr : [];
  var sum = 0;
  var cnt = 0;
  for (var i = 0; i < list.length; i++) {
    var v = list[i];
    if (v !== '' && v !== null && v !== undefined && !isNaN(Number(v))) {
      var maxS = indOpt ? getQaIndicatorMonthMaxServer(indOpt, i, pekanArrOpt).maxSkor : 2;
      var clamped = Math.max(0, Math.min(maxS, Number(v)));
      var n = (maxS > 0) ? ((clamped / maxS) * 2) : 0;
      sum += n;
      cnt++;
    }
  }
  if (cnt === 0) return { na: '', persen: '', ketuntasan: '-', predikat: '-' };
  var na = Math.round((sum / cnt) * 100) / 100;
  var pct = Math.round((na / 2) * 100);
  var ket = na >= bTuntas ? 'Tuntas' : 'Belum Tuntas';
  var pred = na >= bTuntas ? 'Sangat Baik' : (na >= bBaik ? 'Baik' : 'Cukup Baik');
  return { na: na, persen: pct, ketuntasan: ket, predikat: pred };
}

function computeQaAspekSummaryServer(indicators, skorBulanMap, settingsOpt, pekanArrOpt) {
  var metaList = getQaAspekMetaDynamic(settingsOpt);
  var byAspek = {};
  var i;
  for (i = 0; i < metaList.length; i++) {
    byAspek[metaList[i].kodeAspek] = { sumNa: 0, cnt: 0 };
  }
  for (i = 0; i < indicators.length; i++) {
    var ind = indicators[i];
    if (String(ind.status || 'Aktif').toLowerCase() !== 'aktif') continue;
    var stats = computeQaIndicatorStatsServer(skorBulanMap[ind.kodeIndikator], settingsOpt, ind, pekanArrOpt);
    if (stats.na !== '' && byAspek[ind.kodeAspek]) {
      byAspek[ind.kodeAspek].sumNa += stats.na;
      byAspek[ind.kodeAspek].cnt++;
    }
  }
  var summary = [];
  for (i = 0; i < metaList.length; i++) {
    var meta = metaList[i];
    var b = byAspek[meta.kodeAspek];
    var indeks = b.cnt > 0 ? Math.round((b.sumNa / b.cnt) * 100) / 100 : 0;
    var persen = b.cnt > 0 ? Math.round((indeks / 2) * 100) : 0;
    summary.push({
      noAspek: meta.noAspek,
      kodeAspek: meta.kodeAspek,
      namaAspek: meta.namaAspek,
      ketPendek: meta.ketPendek,
      color: meta.color,
      indeks: indeks,
      persen: persen,
      hasData: b.cnt > 0
    });
  }
  return summary;
}

function normalizeQaFaseServer(val) {
  var s = String(val || '').trim().toUpperCase().replace(/^FASE\s*/, '');
  if (s === 'A' || s === '1' || s === '2') return 'A';
  if (s === 'B' || s === '3' || s === '4') return 'B';
  if (s === 'C' || s === '5' || s === '6') return 'C';
  return 'A';
}

function normalizeQaJenjangServer(val) {
  var s = String(val || '').trim().toUpperCase();
  var numMatch = s.match(/([1-6])/);
  if (numMatch) return numMatch[1];
  s = s.replace(/^FASE\s*/, '');
  if (s === 'A') return '1';
  if (s === 'B') return '3';
  if (s === 'C') return '5';
  return '1';
}

function loadQaIndicatorsForContext(ss, tahun, sem, jenjangOrFase) {
  var semLow = String(sem || '').trim().toLowerCase();
  var targetJenjang = normalizeQaJenjangServer(jenjangOrFase);
  var targetFase = normalizeQaFaseServer(targetJenjang);
  var jenjangRows = [];
  var faseFallbackRows = [];
  var copySourcesMap = {};

  var rows = readSheetCachedFast(ss, SHEET_NAMES.MASTER_QA, DB_SCHEMA.MasterIndikatorQa.length);
  if (rows.length > 0) {
    for (var i = 0; i < rows.length; i++) {
      var r = rows[i];
      var rTh = String(r[COL_MASTER_QA.TAHUN] || '').trim();
      var rSm = String(r[COL_MASTER_QA.SEMESTER] || '').trim();
      var rJnRaw = String(r[COL_MASTER_QA.JENJANG] || '').trim();
      var rJnNumMatch = rJnRaw.match(/^[1-6]$/);
      var rIsExplicitFase = /^(FASE\s*)?[ABC]$/i.test(rJnRaw);
      var rNormJen = rJnNumMatch ? rJnRaw : normalizeQaJenjangServer(rJnRaw);
      var rNormFase = normalizeQaFaseServer(rJnRaw);
      var rSt = String(r[COL_MASTER_QA.STATUS] || 'Aktif').trim();

      var matchExactJen = (rTh === tahun && rSm.toLowerCase() === semLow && rJnNumMatch && rJnRaw === targetJenjang);
      var matchLegacyFase = (rTh === tahun && rSm.toLowerCase() === semLow && rIsExplicitFase && rNormFase === targetFase);

      if (matchExactJen || matchLegacyFase) {
        if (rSt.toLowerCase() === 'aktif') {
          var itemObj = {
            idIndikatorQa: String(r[COL_MASTER_QA.ID] || '').trim(),
            noAspek: parseInt(r[COL_MASTER_QA.NO_ASPEK], 10) || 1,
            kodeAspek: String(r[COL_MASTER_QA.KODE_ASPEK] || '').trim(),
            namaAspek: String(r[COL_MASTER_QA.NAMA_ASPEK] || '').trim(),
            kodeIndikator: String(r[COL_MASTER_QA.KODE_IND] || '').trim(),
            teksIndikator: String(r[COL_MASTER_QA.TEKS_IND] || '').trim(),
            urutan: parseInt(r[COL_MASTER_QA.URUTAN], 10) || (i + 1),
            status: rSt
          };
          if (matchExactJen) jenjangRows.push(itemObj);
          else faseFallbackRows.push(itemObj);
        }
      } else if (rTh && rSm && rJnRaw) {
        var bucketKey = rTh + '|' + rSm + '|' + (rJnNumMatch ? rNormJen : ('FASE_' + rNormFase));
        if (!copySourcesMap[bucketKey]) {
          copySourcesMap[bucketKey] = {
            tahunAjaran: rTh,
            semester: rSm,
            jenjang: rJnNumMatch ? rNormJen : rNormFase,
            fase: rNormFase,
            label: rJnNumMatch ? ('Kelas ' + rNormJen) : ('Fase ' + rNormFase + ' (Lama)')
          };
        }
      }
    }
  }

  var customList = jenjangRows.length > 0 ? jenjangRows : faseFallbackRows;
  var isCustomSaved = customList.length > 0;
  var indicators = isCustomSaved ? customList : buildDefaultQaIndicatorsServer();
  indicators.sort(function (a, b) {
    if (a.noAspek !== b.noAspek) return a.noAspek - b.noAspek;
    return a.urutan - b.urutan;
  });

  var copySources = [];
  var ks = Object.keys(copySourcesMap);
  for (var k = 0; k < ks.length; k++) copySources.push(copySourcesMap[ks[k]]);

  return { indicators: indicators, isCustomSaved: isCustomSaved, copySources: copySources, jenjang: targetJenjang, fase: targetFase };
}

/**
 * Mengambil Workspace Lengkap Rapor Quality Assurance (QA 1 & QA 2) On-Demand
 */
function getQaWorkspace(payload) {
  try {
    payload = payload || {};
    var auth = requireAuthSession(payload.sessionToken);
    if (!auth.ok) return { status: 'error', message: auth.message };

    ensureDatabaseReady();
    var settings = getRaporSettings();
    var tahun = sanitizeInputText(payload.tahunAjaran, 20) || settings.tahunAjaran;
    var semester = sanitizeInputText(payload.semester, 20) === 'Genap' ? 'Genap' : 'Ganjil';
    var idKelas = sanitizeInputText(payload.idKelas, 40);
    if (auth.user.isWaliKelas) idKelas = auth.user.idKelas;

    var kelasMap = buildKelasMapInternal();
    var kInfo = idKelas ? kelasMap[idKelas] : null;
    if (!kInfo) {
      return { status: 'error', message: 'Pilih kelas yang valid terlebih dahulu.' };
    }

    var access = resolveQaAccess(auth.user, idKelas);
    if (!access.allowed) return { status: 'error', message: access.message };

    var snap = getCachedDatabaseSnapshot(false);
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var semLow = semester.toLowerCase();

    // 1. Siswa aktif kelas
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
    students.sort(function (a, b) { return a.namaSiswa.localeCompare(b.namaSiswa); });

    // 2. Master Indikator QA per Jenjang (Kelas 1 - 6)
    var kelasJenjang = normalizeQaJenjangServer(kInfo.jenjang || kInfo.fase);
    var masterJenjang = normalizeQaJenjangServer(payload.masterJenjang || payload.masterFase || kelasJenjang);
    var masterData = loadQaIndicatorsForContext(ss, tahun, semester, kelasJenjang);
    var adminMasterData = (masterJenjang === kelasJenjang)
      ? masterData
      : loadQaIndicatorsForContext(ss, tahun, semester, masterJenjang);

    // 3. NilaiQa per siswa kelas ini
    var bulanHeaders = getDefaultQaBulanHeaders(semester, settings);
    var scoresBySiswa = {};
    var nRows = readSheetCachedFast(ss, SHEET_NAMES.NILAI_QA, DB_SCHEMA.NilaiQa.length);
    if (nRows.length > 0) {
      for (var n = 0; n < nRows.length; n++) {
        var nr = nRows[n];
        if (String(nr[COL_NILAI_QA.TAHUN] || '').trim() !== tahun ||
            String(nr[COL_NILAI_QA.SEMESTER] || '').trim().toLowerCase() !== semLow ||
            String(nr[COL_NILAI_QA.ID_KELAS] || '').trim() !== idKelas) {
          continue;
        }
        var sid = String(nr[COL_NILAI_QA.ID_SISWA] || '').trim();
        if (!sid) continue;
        var bArr = parseJsonArraySafe(nr[COL_NILAI_QA.BULAN_JSON]);
        if (bArr.length === 5) bulanHeaders = bArr;
        var skObj = {};
        try {
          skObj = JSON.parse(String(nr[COL_NILAI_QA.SKOR_JSON] || '{}')) || {};
        } catch (e) {
          skObj = {};
        }
        scoresBySiswa[sid] = skObj;
      }
    }

    var bulanPekanEfektif = getQaBulanEffectiveWeeksServer(tahun, semester, bulanHeaders);

    return {
      status: 'success',
      cacheVersion: snap.ver,
      canEditScores: access.canEditScores,
      canEditMaster: access.canEditMaster,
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
      aspekMeta: getQaAspekMetaDynamic(settings),
      indicators: masterData.indicators,
      isCustomMaster: masterData.isCustomSaved,
      masterFase: masterJenjang,
      masterJenjang: masterJenjang,
      isCustomAdminMaster: adminMasterData.isCustomSaved,
      adminMasterIndicators: adminMasterData.indicators,
      availableMasterCopySources: adminMasterData.copySources,
      bulanHeaders: bulanHeaders,
      bulanPekanEfektif: bulanPekanEfektif,
      students: students,
      scoresBySiswa: scoresBySiswa
    };
  } catch (err) {
    Logger.log('Error getQaWorkspace: ' + err.toString());
    return { status: 'error', message: err.toString() };
  }
}

/**
 * Ambil Master Indikator QA per Jenjang (Kelas 1 - 6) untuk Pengaturan Admin
 */
function getMasterQaByFase(payload) {
  try {
    ensureDatabaseReady();
    payload = payload || {};
    var auth = requireAuthSession(payload.sessionToken);
    if (!auth.ok) return { status: 'error', message: auth.message };
    var settings = getRaporSettings();
    var tahun = sanitizeInputText(payload.tahunAjaran, 20) || settings.tahunAjaran;
    var semester = sanitizeInputText(payload.semester, 20) === 'Genap' ? 'Genap' : 'Ganjil';
    var jenjang = normalizeQaJenjangServer(payload.jenjang || payload.fase || '1');
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var loaded = loadQaIndicatorsForContext(ss, tahun, semester, jenjang);
    return {
      status: 'success',
      tahunAjaran: tahun,
      semester: semester,
      jenjang: jenjang,
      fase: jenjang,
      isCustom: loaded.isCustomSaved,
      indicators: loaded.indicators,
      aspekMeta: getQaAspekMetaDynamic(settings),
      availableCopySources: loaded.copySources
    };
  } catch (err) {
    Logger.log('Error getMasterQaByFase: ' + err.toString());
    return { status: 'error', message: err.toString() };
  }
}

/**
 * Mengembalikan Master Indikator QA ke indikator bawaan untuk Tahun + Semester + Jenjang tertentu (Admin)
 */
function resetMasterQaToDefault(payload) {
  var lock = LockService.getScriptLock();
  lock.waitLock(25000);
  try {
    ensureDatabaseReady();
    if (!payload) return { status: 'error', message: 'Data kosong.' };
    var auth = requireAuthSession(payload.sessionToken);
    if (!auth.ok) return { status: 'error', message: auth.message };
    if (!auth.user.isAdmin) return { status: 'error', message: 'Khusus Admin.' };

    var tahun = sanitizeInputText(payload.tahunAjaran, 20);
    var semester = sanitizeInputText(payload.semester, 20) === 'Genap' ? 'Genap' : 'Ganjil';
    var jenjang = normalizeQaJenjangServer(payload.jenjang || payload.fase || '1');
    var semLow = semester.toLowerCase();

    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var sheet = ss.getSheetByName(SHEET_NAMES.MASTER_QA);
    if (sheet && sheet.getLastRow() > 1) {
      var rows = sheet.getRange(2, 1, sheet.getLastRow() - 1, DB_SCHEMA.MasterIndikatorQa.length).getDisplayValues();
      var kept = [];
      for (var i = 0; i < rows.length; i++) {
        var r = rows[i];
        var rJnRaw = String(r[COL_MASTER_QA.JENJANG] || '').trim();
        if (String(r[COL_MASTER_QA.TAHUN] || '').trim() === tahun &&
            String(r[COL_MASTER_QA.SEMESTER] || '').trim().toLowerCase() === semLow &&
            rJnRaw === jenjang) {
          continue;
        }
        kept.push(r);
      }
      sheet.getRange(2, 1, sheet.getLastRow() - 1, DB_SCHEMA.MasterIndikatorQa.length).clearContent();
      if (kept.length > 0) {
        sheet.getRange(2, 1, kept.length, DB_SCHEMA.MasterIndikatorQa.length).setValues(kept);
      }
      SpreadsheetApp.flush();
      invalidateAppCaches();
    }
    return { status: 'success', message: 'Indikator QA Kelas ' + jenjang + ' dikembalikan ke indikator bawaan.' };
  } catch (err) {
    Logger.log('Error resetMasterQaToDefault: ' + err.toString());
    return { status: 'error', message: err.toString() };
  } finally {
    lock.releaseLock();
  }
}

/**
 * Menyimpan Master Indikator QA per Tahun + Semester + Jenjang Kelas 1 - 6 (Khusus Admin)
 */
function saveMasterQaIndicators(payload) {
  var lock = LockService.getScriptLock();
  lock.waitLock(25000);
  try {
    ensureDatabaseReady();
    if (!payload) return { status: 'error', message: 'Data kosong.' };
    var auth = requireAuthSession(payload.sessionToken);
    if (!auth.ok) return { status: 'error', message: auth.message };
    if (!auth.user.isAdmin) {
      return { status: 'error', message: 'Pengaturan Master Indikator QA hanya dapat dilakukan oleh Admin.' };
    }

    var tahun = sanitizeInputText(payload.tahunAjaran, 20);
    var semester = sanitizeInputText(payload.semester, 20) === 'Genap' ? 'Genap' : 'Ganjil';
    var jenjang = normalizeQaJenjangServer(payload.jenjang || payload.fase);
    var items = Array.isArray(payload.items) ? payload.items : [];
    if (!tahun || !jenjang || items.length === 0) {
      return { status: 'error', message: 'Tahun, jenjang kelas, dan minimal 1 indikator wajib diisi.' };
    }

    var dynMeta = getQaAspekMetaDynamic(getRaporSettings());
    var aspekMap = {};
    for (var m = 0; m < dynMeta.length; m++) {
      aspekMap[dynMeta[m].noAspek] = dynMeta[m];
    }

    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var sheet = ss.getSheetByName(SHEET_NAMES.MASTER_QA);
    var semLow = semester.toLowerCase();

    // Hapus baris lama untuk (tahun, semester, jenjang) ini saja agar jenjang lain dalam fase sama tidak tertimpa
    if (sheet.getLastRow() > 1) {
      var rows = sheet.getRange(2, 1, sheet.getLastRow() - 1, DB_SCHEMA.MasterIndikatorQa.length).getDisplayValues();
      var kept = [];
      for (var i = 0; i < rows.length; i++) {
        var r = rows[i];
        var rJnRaw = String(r[COL_MASTER_QA.JENJANG] || '').trim();
        if (String(r[COL_MASTER_QA.TAHUN] || '').trim() === tahun &&
            String(r[COL_MASTER_QA.SEMESTER] || '').trim().toLowerCase() === semLow &&
            rJnRaw === jenjang) {
          continue;
        }
        kept.push(r);
      }
      sheet.getRange(2, 1, sheet.getLastRow() - 1, DB_SCHEMA.MasterIndikatorQa.length).clearContent();
      if (kept.length > 0) {
        sheet.getRange(2, 1, kept.length, DB_SCHEMA.MasterIndikatorQa.length).setValues(kept);
      }
    }

    var allocId = createBatchIdAllocator(sheet, COL_MASTER_QA.ID, 'QMI');
    var newRows = [];
    for (var j = 0; j < items.length; j++) {
      var it = items[j] || {};
      var noAsp = parseInt(it.noAspek || it.aspekNo, 10) || 1;
      var meta = aspekMap[noAsp] || dynMeta[0] || QA_ASPEK_META[0];
      var kodeAsp = sanitizeInputText(it.kodeAspek || it.aspekKode || meta.kodeAspek, 15) || meta.kodeAspek;
      var namaAsp = sanitizeInputText(it.namaAspek || it.aspekNama || meta.namaAspek, 140) || meta.namaAspek;
      var kodeInd = sanitizeInputText(it.kodeIndikator || it.nomorIndikator, 20);
      var teksInd = sanitizeInputText(it.teksIndikator, 350);
      if (!kodeInd || !teksInd) continue;
      newRows.push([
        allocId(),
        tahun,
        semester,
        jenjang,
        noAsp,
        kodeAsp,
        namaAsp,
        kodeInd,
        teksInd,
        j + 1,
        'Aktif'
      ]);
    }

    if (newRows.length > 0) {
      var startRow = 2;
      var checkRows = sheet.getRange(1, 1, sheet.getMaxRows(), 1).getDisplayValues();
      for (var rIdx = 1; rIdx < checkRows.length; rIdx++) {
        if (String(checkRows[rIdx][0] || '').trim() !== '') startRow = rIdx + 2;
      }
      sheet.getRange(startRow, 1, newRows.length, DB_SCHEMA.MasterIndikatorQa.length).setValues(newRows);
    }

    SpreadsheetApp.flush();
    invalidateAppCaches();
    return { status: 'success', message: newRows.length + ' indikator QA untuk Kelas ' + jenjang + ' berhasil disimpan.' };
  } catch (err) {
    Logger.log('Error saveMasterQaIndicators: ' + err.toString());
    return { status: 'error', message: err.toString() };
  } finally {
    lock.releaseLock();
  }
}

/**
 * Menyalin Master Indikator QA dari Jenjang/Periode lain (Khusus Admin)
 */
function copyMasterQaFromSource(payload) {
  try {
    ensureDatabaseReady();
    if (!payload) return { status: 'error', message: 'Payload kosong.' };
    var auth = requireAuthSession(payload.sessionToken);
    if (!auth.ok) return { status: 'error', message: auth.message };
    if (!auth.user.isAdmin) return { status: 'error', message: 'Khusus Admin.' };

    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var src = loadQaIndicatorsForContext(
      ss,
      sanitizeInputText(payload.srcTahun, 20),
      sanitizeInputText(payload.srcSemester, 20),
      normalizeQaJenjangServer(payload.srcJenjang || payload.srcFase)
    );
    if (!src.indicators || src.indicators.length === 0) {
      return { status: 'error', message: 'Indikator sumber kosong.' };
    }
    return saveMasterQaIndicators({
      sessionToken: payload.sessionToken,
      tahunAjaran: payload.dstTahun,
      semester: payload.dstSemester,
      jenjang: normalizeQaJenjangServer(payload.dstJenjang || payload.dstFase),
      items: src.indicators
    });
  } catch (err) {
    Logger.log('Error copyMasterQaFromSource: ' + err.toString());
    return { status: 'error', message: err.toString() };
  }
}

/**
 * Menyimpan Batch Penilaian QA Bulanan ke Sheet NilaiQa (Siap Integrasi Laporan Bulanan)
 */
function saveNilaiQaBatch(payload) {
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

    var access = resolveQaAccess(auth.user, idKelas);
    if (!access.allowed || !access.canEditScores) {
      return { status: 'error', message: access.message || 'Akses simpan nilai QA ditolak.' };
    }
    if (!tahun || !idKelas || entries.length === 0) {
      return { status: 'error', message: 'Data siswa tidak boleh kosong.' };
    }
    if (isPeriodLockedForUser(auth.user, tahun, semester, 'qa')) {
      return { status: 'error', message: 'Input QA atau periode ' + tahun + ' Semester ' + semester + ' sedang dikunci oleh Admin.' };
    }

    var settingsNow = getRaporSettings();
    var bulanHeaders = Array.isArray(payload.bulanHeaders) && payload.bulanHeaders.length === 5
      ? payload.bulanHeaders.map(function (b) { return sanitizeInputText(b, 20) || '-'; })
      : getDefaultQaBulanHeaders(semester, settingsNow);

    var kelasMap = buildKelasMapInternal();
    var kInfo = kelasMap[idKelas];
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var indData = loadQaIndicatorsForContext(ss, tahun, semester, kInfo ? kInfo.jenjang : '1');
    var indicators = indData.indicators;
    var indByCode = {};
    for (var idxInd = 0; idxInd < indicators.length; idxInd++) {
      indByCode[indicators[idxInd].kodeIndikator] = indicators[idxInd];
    }
    var pekanArr = getQaBulanEffectiveWeeksServer(tahun, semester, bulanHeaders);

    var sheet = ss.getSheetByName(SHEET_NAMES.NILAI_QA);
    var existingMap = {};
    var semLow = semester.toLowerCase();
    if (sheet.getLastRow() > 1) {
      var rows = sheet.getRange(2, 1, sheet.getLastRow() - 1, DB_SCHEMA.NilaiQa.length).getDisplayValues();
      for (var i = 0; i < rows.length; i++) {
        var r = rows[i];
        if (String(r[COL_NILAI_QA.TAHUN] || '').trim() === tahun &&
            String(r[COL_NILAI_QA.SEMESTER] || '').trim().toLowerCase() === semLow &&
            String(r[COL_NILAI_QA.ID_KELAS] || '').trim() === idKelas) {
          var sid = String(r[COL_NILAI_QA.ID_SISWA] || '').trim();
          if (sid) existingMap[sid] = { rowNum: i + 2, idNilaiQa: String(r[COL_NILAI_QA.ID] || '').trim() };
        }
      }
    }

    var allocId = createBatchIdAllocator(sheet, COL_NILAI_QA.ID, 'NQA');
    var now = nowJakartaStr();
    var bulanJson = JSON.stringify(bulanHeaders);
    var rowUpdates = {};
    var appendRows = [];

    for (var e = 0; e < entries.length; e++) {
      var ent = entries[e] || {};
      var idSiswa = sanitizeInputText(ent.idSiswa, 40);
      if (!idSiswa) continue;

      var rawSkor = ent.skorBulan || {};
      var cleanSkor = {};
      var kKeys = Object.keys(rawSkor);
      for (var k = 0; k < kKeys.length; k++) {
        var kCode = sanitizeInputText(kKeys[k], 20);
        var arr = Array.isArray(rawSkor[kKeys[k]]) ? rawSkor[kKeys[k]] : [];
        var cArr = [];
        for (var m = 0; m < 5; m++) {
          var v = arr[m];
          if (v === '' || v === null || v === undefined || isNaN(Number(v))) {
            cArr.push('');
          } else {
            var indObj = indByCode[kCode] || null;
            var maxSk = indObj ? getQaIndicatorMonthMaxServer(indObj, m, pekanArr).maxSkor : 2;
            cArr.push(Math.max(0, Math.min(maxSk, Number(v))));
          }
        }
        cleanSkor[kCode] = cArr;
      }

      var summary = computeQaAspekSummaryServer(indicators, cleanSkor, settingsNow, pekanArr);
      var ex = existingMap[idSiswa];
      var record = [
        ex ? ex.idNilaiQa : allocId(),
        now,
        tahun,
        semester,
        idKelas,
        idSiswa,
        bulanJson,
        JSON.stringify(cleanSkor),
        JSON.stringify(summary),
        auth.user.nama
      ];

      if (ex) {
        rowUpdates[String(ex.rowNum)] = record;
      } else {
        appendRows.push(record);
      }
    }

    batchUpdateSheetRowsFast(sheet, rowUpdates, DB_SCHEMA.NilaiQa.length);
    if (appendRows.length > 0) {
      sheet.getRange(sheet.getLastRow() + 1, 1, appendRows.length, DB_SCHEMA.NilaiQa.length).setValues(appendRows);
    }

    SpreadsheetApp.flush();
    invalidateAppCaches();
    return { status: 'success', message: entries.length + ' data nilai QA bulanan berhasil disimpan.' };
  } catch (err) {
    Logger.log('Error saveNilaiQaBatch: ' + err.toString());
    return { status: 'error', message: err.toString() };
  } finally {
    lock.releaseLock();
  }
}

// ============================================================================
// BUILDER HTML & INLINE SVG CHART FOR RAPOR QA 1 & QA 2 (NO DRIVEAPP)
// ============================================================================
function buildQaSvgChartServer(titleLines, summaryList, isPercent) {
  var W = 330;
  var H = 205;
  var padL = 42;
  var padR = 12;
  var padT = 36;
  var padB = 42;
  var plotW = W - padL - padR;
  var plotH = H - padT - padB;

  var yMax = isPercent ? 100 : 2.0;
  var yMin = 0;
  if (isPercent) {
    var minPct = 100;
    for (var m = 0; m < summaryList.length; m++) {
      if (summaryList[m].hasData && summaryList[m].persen < minPct) minPct = summaryList[m].persen;
    }
    yMin = (minPct >= 50) ? 50 : 0;
  }

  var ticks = isPercent
    ? (yMin === 50 ? [50, 70, 90, 100] : [0, 25, 50, 75, 100])
    : [0, 0.5, 1.0, 1.5, 2.0];

  var svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + W + ' ' + H + '" style="width:100%;height:auto;display:block;font-family:\'Times New Roman\',serif;">';
  svg += '<rect x="0" y="0" width="' + W + '" height="' + H + '" fill="#ffffff" stroke="#8EC63F" stroke-width="2"/>';
  svg += '<text x="' + (W / 2) + '" y="14" text-anchor="middle" font-size="9" font-weight="bold" fill="#000">' + escapeHtmlServer(titleLines[0]) + '</text>';
  svg += '<text x="' + (W / 2) + '" y="25" text-anchor="middle" font-size="9" font-weight="bold" fill="#000">' + escapeHtmlServer(titleLines[1]) + '</text>';

  // Gridlines & Y labels
  for (var t = 0; t < ticks.length; t++) {
    var tv = ticks[t];
    var ratio = (tv - yMin) / (yMax - yMin);
    var py = padT + plotH - (ratio * plotH);
    var lbl = isPercent ? (tv + '%') : (tv === 0 ? '-' : tv.toFixed(2).replace('.', ','));
    svg += '<line x1="' + padL + '" y1="' + py.toFixed(1) + '" x2="' + (W - padR) + '" y2="' + py.toFixed(1) + '" stroke="#cbd5e1" stroke-width="0.7"/>';
    svg += '<text x="' + (padL - 4) + '" y="' + (py + 3).toFixed(1) + '" text-anchor="end" font-size="7.5" fill="#475569">' + lbl + '</text>';
  }

  // Axis Y title
  svg += '<text x="11" y="' + (padT + plotH / 2) + '" text-anchor="middle" font-size="7.5" fill="#1e293b" transform="rotate(-90 11 ' + (padT + plotH / 2) + ')">Indeks QA</text>';

  // Bars
  var nBars = summaryList.length || 8;
  var slotW = plotW / nBars;
  var barW = Math.min(24, slotW * 0.68);
  var legX = 36;
  for (var i = 0; i < nBars; i++) {
    var item = summaryList[i];
    var rawVal = isPercent ? item.persen : item.indeks;
    var clampedVal = Math.max(yMin, Math.min(yMax, rawVal));
    var bRatio = (clampedVal - yMin) / (yMax - yMin);
    var bH = item.hasData ? Math.max(2, bRatio * plotH) : 0;
    var bx = padL + (i * slotW) + ((slotW - barW) / 2);
    var by = padT + plotH - bH;

    if (bH > 0) {
      svg += '<rect x="' + bx.toFixed(1) + '" y="' + by.toFixed(1) + '" width="' + barW.toFixed(1) + '" height="' + bH.toFixed(1) + '" fill="' + item.color + '"/>';
    }
    var valTxt = !item.hasData ? '-' : (isPercent ? (rawVal + '%') : rawVal.toFixed(2).replace('.', ','));
    svg += '<text x="' + (bx + barW / 2).toFixed(1) + '" y="' + Math.max(padT + 8, by - 3).toFixed(1) + '" text-anchor="middle" font-size="7.2" font-weight="bold" fill="#1e293b">' + valTxt + '</text>';

    // Legend item bottom
    svg += '<rect x="' + legX + '" y="' + (H - 14) + '" width="6" height="6" fill="' + item.color + '"/>';
    svg += '<text x="' + (legX + 8) + '" y="' + (H - 8.5) + '" font-size="7" fill="#334155">' + escapeHtmlServer(item.kodeAspek) + '</text>';
    legX += (item.kodeAspek.length >= 3 ? 35 : 31);
  }

  svg += '<text x="' + (padL + plotW / 2) + '" y="' + (H - 23) + '" text-anchor="middle" font-size="7.5" fill="#1e293b">Lingkup Perkembangan</text>';
  svg += '</svg>';
  return svg;
}

function wrapQaSheetHtmlServer(innerHtml, set, tahunAjaran, logoUri, wmUri, kopBawahUri, hasPageBreak, customTitleOpt) {
  var kopAtas = '';
  if (set.tampilkanLogoKop && logoUri) {
    kopAtas = '<div style="text-align:left;margin-bottom:5px;">' +
      '<img src="' + logoUri + '" style="height:44px;width:auto;max-width:220px;object-fit:contain;display:block;" alt="Logo">' +
    '</div>';
  }
  var judulDoc = escapeHtmlServer(String(customTitleOpt || 'PENILAIAN QUALITY ASSURANCE').toUpperCase());
  var namaSekRapor = (typeof getNamaSekolahRaporServer === 'function') ? getNamaSekolahRaporServer(set) : (set.namaSekolah || 'SDIT ROBBANI');
  var titleBlock = '<div style="text-align:center;font-family:\'Times New Roman\',serif;font-size:10.5pt;font-weight:bold;line-height:1.18;margin:2px 0 6px 0;">' +
    judulDoc + '<br>' +
    escapeHtmlServer(String(namaSekRapor || 'SDIT ROBBANI').toUpperCase()) + '<br>' +
    'TAHUN AJARAN ' + escapeHtmlServer(tahunAjaran) +
  '</div>';

  var wmHtml = '';
  if (set.tampilkanWatermark && wmUri) {
    wmHtml = '<div style="position:absolute;top:74mm;left:50%;width:140mm;margin-left:-62mm;z-index:0;text-align:center;pointer-events:none;">' +
      '<img src="' + wmUri + '" style="width:100%;height:auto;opacity:0.11;display:block;" alt="Watermark">' +
    '</div>';
  }

  var footerHtml = '';
  if (set.tampilkanLogoKopBawah && kopBawahUri) {
    footerHtml = '<div style="position:absolute;bottom:0;left:0;right:0;width:100%;z-index:2;margin:0;padding:0;">' +
      '<img src="' + kopBawahUri + '" style="width:100%;height:auto;display:block;" alt="Kop Bawah">' +
    '</div>';
  }

  var brk = hasPageBreak ? 'page-break-after:always;break-after:page;' : '';
  return '<div class="qa-pdf-sheet" style="' + brk + '">' +
    wmHtml +
    '<div style="position:relative;z-index:2;padding:8mm 11mm 21mm 11mm;box-sizing:border-box;">' +
      kopAtas +
      titleBlock +
      innerHtml +
    '</div>' +
    footerHtml +
  '</div>';
}

function buildQa1PageHtmlServer(student, indicators, skorMap, set, tahunAjaran, logoUri, wmUri, kopBawahUri, hasPageBreak) {
  var semEff = (student && student.semester) || (set && set.semester) || 'Ganjil';
  var pekanArr = getQaBulanEffectiveWeeksServer(tahunAjaran, semEff, getDefaultQaBulanHeaders(semEff, set));
  var grouped = {};
  var i;
  for (i = 0; i < indicators.length; i++) {
    var ind = indicators[i];
    if (String(ind.status || 'Aktif').toLowerCase() !== 'aktif') continue;
    if (!grouped[ind.noAspek]) grouped[ind.noAspek] = { namaAspek: ind.namaAspek, items: [] };
    grouped[ind.noAspek].items.push(ind);
  }

  var tablesHtml = '<div style="font-family:\'Times New Roman\',serif;font-size:8.5pt;margin-bottom:4px;font-weight:bold;">' +
    'Nama Peserta Didik &nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp; : &nbsp; ' + escapeHtmlServer(formatNamaTitleCase(student.namaSiswa || '-')) +
  '</div>' +
  '<table style="width:100%;border-collapse:collapse;font-family:\'Times New Roman\',serif;font-size:6.8pt;line-height:1.12;border:1pt solid #000;">';

  var aspekNums = Object.keys(grouped).map(Number).sort(function (a, b) { return a - b; });
  for (var a = 0; a < aspekNums.length; a++) {
    var noAsp = aspekNums[a];
    var grp = grouped[noAsp];
    var items = grp.items || [];
    if (items.length === 0) continue;

    tablesHtml += '<tr style="background-color:#8eaadb;">' +
      '<th style="width:27%;border:0.75pt solid #000;padding:2px 4px;text-align:center;font-weight:bold;">KOMPETENSI DASAR</th>' +
      '<th colspan="2" style="width:57%;border:0.75pt solid #000;padding:2px 4px;text-align:center;font-weight:bold;">INDIKATOR PENGEMBANGAN</th>' +
      '<th style="width:16%;border:0.75pt solid #000;padding:2px 4px;text-align:center;font-weight:bold;">HASIL BELAJAR</th>' +
    '</tr>';

    for (var k = 0; k < items.length; k++) {
      var item = items[k];
      var st = computeQaIndicatorStatsServer(skorMap[item.kodeIndikator], set, item, pekanArr);
      tablesHtml += '<tr>';
      if (k === 0) {
        tablesHtml += '<td rowspan="' + items.length + '" style="border:0.75pt solid #000;padding:2px 4px;text-align:center;vertical-align:middle;font-weight:bold;">' +
          noAsp + '. ' + escapeHtmlServer(grp.namaAspek) +
        '</td>';
      }
      tablesHtml += '<td style="width:5.5%;border:0.75pt solid #000;padding:1.3px 2px;text-align:center;vertical-align:middle;">' + escapeHtmlServer(item.kodeIndikator) + '</td>' +
        '<td style="border:0.75pt solid #000;padding:1.3px 4px;vertical-align:middle;">' + escapeHtmlServer(item.teksIndikator) + '</td>' +
        '<td style="border:0.75pt solid #000;padding:1.3px 3px;text-align:center;vertical-align:middle;">' + escapeHtmlServer(st.predikat) + '</td>' +
      '</tr>';
    }
  }
  tablesHtml += '</table>';

  return wrapQaSheetHtmlServer(tablesHtml, set, tahunAjaran, logoUri, wmUri, kopBawahUri, hasPageBreak, (set.judulDokumen && set.judulDokumen.qa1) || 'PENILAIAN QUALITY ASSURANCE');
}

function buildQa2PageHtmlServer(student, indicators, skorMap, set, tahunAjaran, logoUri, wmUri, kopBawahUri, hasPageBreak) {
  var semEff = (student && student.semester) || (set && set.semester) || 'Ganjil';
  var pekanArr = getQaBulanEffectiveWeeksServer(tahunAjaran, semEff, getDefaultQaBulanHeaders(semEff, set));
  var summary = computeQaAspekSummaryServer(indicators, skorMap, set, pekanArr);
  var svgLeft = buildQaSvgChartServer(['GRAFIK INDEKS', 'QUALITY ASSURANCE'], summary, false);
  var svgRight = buildQaSvgChartServer(['GRAFIK INDEKS', 'QUALITY ASSURANCE DALAM PERSEN'], summary, true);

  var titimangsa = escapeHtmlServer(set.tempatTitimangsa || 'Banjarbaru');
  var tglRapor = escapeHtmlServer(set.tanggalRapor || '');
  var rawWali = String(student.namaWaliKelas || '-').trim();
  var rawKepsek = String(set.namaKepalaSekolah || '-').trim();
  var maxLen = Math.max(rawWali.length, rawKepsek.length);
  var waliHtml = formatSigneeNameHtml(rawWali, maxLen);
  var kepsekHtml = formatSigneeNameHtml(rawKepsek, maxLen);
  var nipKepsek = String(set.nipKepalaSekolah || '').trim();
  var nipKepsekLine = nipKepsek ? '<div style="font-size:8.5pt;margin-top:2px;">NIP. ' + escapeHtmlServer(nipKepsek) + '</div>' : '';

  var body = '<div style="font-family:\'Times New Roman\',serif;font-size:9pt;margin-bottom:8px;font-weight:bold;">' +
      'Nama Peserta Didik &nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp; : &nbsp; ' + escapeHtmlServer(formatNamaTitleCase(student.namaSiswa || '-')) +
    '</div>' +
    '<table style="width:100%;border-collapse:collapse;margin-bottom:10px;">' +
      '<tr>' +
        '<td style="width:49%;vertical-align:top;padding-right:4px;">' + svgLeft + '</td>' +
        '<td style="width:2%;"></td>' +
        '<td style="width:49%;vertical-align:top;padding-left:4px;">' + svgRight + '</td>' +
      '</tr>' +
    '</table>' +
    '<div style="border:1pt solid #000;padding:6px 10px;font-family:\'Times New Roman\',serif;font-size:8.5pt;line-height:1.5;margin-bottom:10px;">' +
      '<div style="font-weight:bold;margin-bottom:2px;">Keterangan :</div>' +
      '<table style="width:100%;border-collapse:collapse;font-size:8.5pt;">' +
        '<tr><td style="width:10%;">AL</td><td style="width:3%;">:</td><td style="width:37%;">Aqidah yang Lurus</td><td style="width:10%;">BB</td><td style="width:3%;">:</td><td style="width:37%;">Beribadah dengan Benar</td></tr>' +
        '<tr><td>AK</td><td>:</td><td>Akhlak Karimah</td><td>SSD</td><td>:</td><td>Bersungguh-sungguh dan Disiplin</td></tr>' +
        '<tr><td>IA</td><td>:</td><td>Interaksi dengan Al Qur\'an</td><td>KH</td><td>:</td><td>Keterampilan Hidup</td></tr>' +
        '<tr><td>WL</td><td>:</td><td>Wawasan yang Luas</td><td>PTH</td><td>:</td><td>Peduli terhadap Lingkungan</td></tr>' +
      '</table>' +
    '</div>' +
    '<div style="border-top:1pt solid #000;padding-top:10px;font-family:\'Times New Roman\',serif;font-size:9.5pt;line-height:1.25;">' +
      '<table style="width:100%;border-collapse:collapse;"><tr><td style="width:54%;"></td><td style="width:46%;padding-left:20px;">' +
        '<table style="border-collapse:collapse;font-size:9.5pt;">' +
          '<tr><td style="width:80px;padding:1px 4px 1px 0;">Diberikan di</td><td style="width:8px;">:</td><td>' + titimangsa + '</td></tr>' +
          '<tr><td style="padding:1px 4px 1px 0;">Tanggal</td><td>:</td><td>' + tglRapor + '</td></tr>' +
        '</table>' +
      '</td></tr></table>' +
      '<table style="width:100%;border-collapse:collapse;margin-top:12px;text-align:center;font-size:9.5pt;">' +
        '<tr>' +
          '<td style="width:40%;vertical-align:top;">Orang Tua / Wali Murid<div style="height:48px;"></div>(..........................................)</td>' +
          '<td style="width:12%;"></td>' +
          '<td style="width:48%;vertical-align:top;">Wali Kelas<div style="height:48px;"></div>' + waliHtml + '</td>' +
        '</tr>' +
      '</table>' +
      '<div style="text-align:center;margin-top:10px;font-size:9.5pt;">Mengetahui,<br>Kepala ' + escapeHtmlServer((typeof getNamaSekolahRaporServer === 'function') ? getNamaSekolahRaporServer(set) : (set.namaSekolah || 'SDIT Robbani')) + '<div style="height:48px;"></div>' + kepsekHtml + nipKepsekLine + '</div>' +
    '</div>';

  return wrapQaSheetHtmlServer(body, set, tahunAjaran, logoUri, wmUri, kopBawahUri, hasPageBreak, (set.judulDokumen && set.judulDokumen.qa2) || 'PENILAIAN QUALITY ASSURANCE');
}

function buildQaPdfDocumentServer(pagesHtml, ukuranKertas) {
  var isA4 = String(ukuranKertas || '').toUpperCase() === 'A4';
  var pageSize = isA4 ? '210mm 297mm portrait' : '215mm 330mm portrait';
  var sheetH = isA4 ? '296mm' : '329mm';
  return '<!DOCTYPE html><html><head><meta charset="utf-8">' +
    '<style>' +
      '@page { size: ' + pageSize + '; margin: 0; }' +
      'html, body { font-family: "Times New Roman", serif; color: #000; margin: 0; padding: 0; -webkit-print-color-adjust: exact; print-color-adjust: exact; }' +
      '.qa-pdf-sheet { position: relative; width: 100%; height: ' + sheetH + '; max-height: ' + sheetH + '; overflow: hidden; box-sizing: border-box; }' +
    '</style></head><body>' + pagesHtml + '</body></html>';
}

function generateRaporQaPdfInternal(payload, isBulk) {
  ensureDatabaseReady();
  if (!payload) return { status: 'error', message: 'Payload kosong.' };
  var authQa = requireAuthSession(payload.sessionToken);
  if (!authQa.ok) return { status: 'error', message: authQa.message };
  if (!isDownloadActionAllowedServer(authQa.user, 'pdf')) {
    return { status: 'error', message: 'Akses unduh PDF untuk guru sedang dinonaktifkan oleh Admin pada Kontrol Unduhan.' };
  }
  var ws = getQaWorkspace({
    sessionToken: payload.sessionToken,
    tahunAjaran: payload.tahunAjaran,
    semester: payload.semester,
    idKelas: payload.idKelas
  });
  if (!ws || ws.status !== 'success') {
    return { status: 'error', message: (ws && ws.message) ? ws.message : 'Gagal memuat data QA.' };
  }

  var docType = sanitizeInputText(payload.docType, 20) || 'both';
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
    var isLast = (s === targetStudents.length - 1);
    var skMap = (ws.scoresBySiswa && ws.scoresBySiswa[st.idSiswa]) ? ws.scoresBySiswa[st.idSiswa] : {};
    if (docType === 'qa1') {
      pagesHtml += buildQa1PageHtmlServer(st, ws.indicators, skMap, set, ws.tahunAjaran, logoUri, wmUri, kopBawahUri, !isLast);
    } else if (docType === 'qa2') {
      pagesHtml += buildQa2PageHtmlServer(st, ws.indicators, skMap, set, ws.tahunAjaran, logoUri, wmUri, kopBawahUri, !isLast);
    } else {
      pagesHtml += buildQa1PageHtmlServer(st, ws.indicators, skMap, set, ws.tahunAjaran, logoUri, wmUri, kopBawahUri, true);
      pagesHtml += buildQa2PageHtmlServer(st, ws.indicators, skMap, set, ws.tahunAjaran, logoUri, wmUri, kopBawahUri, !isLast);
    }
  }

  var docHtml = buildQaPdfDocumentServer(pagesHtml, set.ukuranKertas);
  var blob = Utilities.newBlob(docHtml, 'text/html', 'rapor_qa.html').getAs('application/pdf');
  var base64 = Utilities.base64Encode(blob.getBytes());

  var safeLabel = isBulk
    ? ('Kelas_' + String(ws.kelasInfo.namaKelas || '').replace(/[^a-zA-Z0-9]/g, '_'))
    : String(targetStudents[0].namaSiswa || 'Siswa').replace(/[^a-zA-Z0-9]/g, '_');

  return {
    status: 'success',
    base64: base64,
    filename: 'Rapor_QA_' + docType + '_' + safeLabel + '.pdf'
  };
}

function generateRaporQaSinglePDFServer(payload) {
  try {
    return generateRaporQaPdfInternal(payload, false);
  } catch (err) {
    Logger.log('Error generateRaporQaSinglePDFServer: ' + err.toString());
    return { status: 'error', message: err.toString() };
  }
}

function generateRaporQaBulkPDFServer(payload) {
  try {
    return generateRaporQaPdfInternal(payload, true);
  } catch (err) {
    Logger.log('Error generateRaporQaBulkPDFServer: ' + err.toString());
    return { status: 'error', message: err.toString() };
  }
}
