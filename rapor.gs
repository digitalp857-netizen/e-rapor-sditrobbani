/**
 * ============================================================================
 * RAPOR OUTSTANDING STUDENT PROFILE - SDIT ROBBANI
 * File: rapor.gs (Input Nilai, Rekap Kelengkapan, HTML Cetak & Export PDF)
 * ============================================================================
 */

var LEVEL_LABELS = {
  '1': 'Mulai Berkembang',
  '2': 'Sudah Berkembang',
  '3': 'Berkembang Sesuai Harapan',
  '4': 'Sangat Berkembang'
};

/**
 * Mengambil seluruh data kerja modul Rapor (Program, Siswa Terpaginasi, Nilai & Rekap)
 */
function getRaporWorkspaceData(payload) {
  try {
    payload = payload || {};
    var auth = requireAuthSession(payload.sessionToken);
    if (!auth.ok) return { status: 'error', message: auth.message };

    var snap = getCachedDatabaseSnapshot(false);
    var settings = getRaporSettings();
    var tahun = sanitizeInputText(payload.tahunAjaran, 20) || settings.tahunAjaran;
    var semester = sanitizeInputText(payload.semester, 20) || settings.semester;
    var idKelas = sanitizeInputText(payload.idKelas, 40);
    var search = sanitizeInputText(payload.search, 80).toLowerCase();
    var statusFilter = sanitizeInputText(payload.statusKelengkapan, 20); // '', 'lengkap', 'sebagian', 'kosong'
    var page = Math.max(1, parseInt(payload.page, 10) || 1);
    var limit = Math.min(100, Math.max(5, parseInt(payload.limit, 10) || 25));

    var kelasMap = buildKelasMapInternal();

    // Wali Kelas dikunci mutlak ke kelasnya sendiri; Guru Mapel tidak mengakses workspace Outstanding
    if (auth.user.isGuruMapel) {
      return {
        status: 'success',
        cacheVersion: snap.ver,
        kelasInfo: null,
        programs: [],
        students: [],
        allStudentRefs: [],
        totalCount: 0,
        page: 1,
        totalPages: 1,
        summary: { totalSiswa: 0, lengkap: 0, sebagian: 0, kosong: 0 },
        templates: {},
        settings: settings
      };
    }
    if (auth.user.isWaliKelas) {
      idKelas = auth.user.idKelas;
    }

    if (!idKelas || !kelasMap[idKelas]) {
      return {
        status: 'success',
        cacheVersion: snap.ver,
        kelasInfo: null,
        programs: [],
        students: [],
        allStudentRefs: [],
        totalCount: 0,
        page: 1,
        totalPages: 1,
        summary: { totalSiswa: 0, lengkap: 0, sebagian: 0, kosong: 0 },
        templates: {},
        settings: settings
      };
    }

    var kInfo = kelasMap[idKelas];
    var fase = kInfo.fase;

    // 1. Ambil Program Aktif sesuai TahunAjaran, Semester, dan Fase kelas dari snapshot
    var progRes = getProgramList({
      sessionToken: payload.sessionToken,
      tahunAjaran: tahun,
      semester: semester,
      fase: fase,
      includeInactive: false
    });
    var programs = (progRes && progRes.status === 'success') ? progRes.items : [];

    // 2. Ambil seluruh siswa aktif di kelas ini dari snapshot
    var sRows = snap.siswa || [];
    var classStudents = [];
    for (var s = 0; s < sRows.length; s++) {
      var sr = sRows[s];
      var st = String(sr[COL_SISWA.STATUS] || 'Aktif').trim();
      var sk = String(sr[COL_SISWA.ID_KELAS] || '').trim();
      var sId = String(sr[COL_SISWA.ID] || '').trim();
      var sNama = formatNamaTitleCase(String(sr[COL_SISWA.NAMA] || '').trim());
      if (st.toLowerCase() === 'aktif' && sk === idKelas && sId && sNama) {
        classStudents.push({
          idSiswa: sId,
          namaSiswa: sNama,
          nis: String(sr[COL_SISWA.NIS] || '').trim(),
          nisn: String(sr[COL_SISWA.NISN] || '').trim(),
          idKelas: sk,
          namaKelas: kInfo.namaKelas,
          kelasFormal: formatKelasFormalRapor(kInfo.namaKelas, kInfo.jenjang),
          fase: fase,
          namaWaliKelas: kInfo.namaWaliKelas
        });
      }
    }
    classStudents.sort(function (a, b) {
      return a.namaSiswa.localeCompare(b.namaSiswa);
    });

    // 3. Ambil NilaiRapor untuk periode (TahunAjaran, Semester) dari snapshot
    var nilaiMap = {}; // idSiswa -> { idProgram -> { level, catatanProses } }
    var nRows = snap.nilai || [];
    for (var n = 0; n < nRows.length; n++) {
      var nr = nRows[n];
      var nTahun = String(nr[COL_NILAI.TAHUN] || '').trim();
      var nSem = String(nr[COL_NILAI.SEMESTER] || '').trim();
      if (nTahun !== tahun || nSem.toLowerCase() !== semester.toLowerCase()) continue;

      var nSiswa = String(nr[COL_NILAI.ID_SISWA] || '').trim();
      var nProg = String(nr[COL_NILAI.ID_PROGRAM] || '').trim();
      if (!nSiswa || !nProg) continue;

      if (!nilaiMap[nSiswa]) nilaiMap[nSiswa] = {};
      nilaiMap[nSiswa][nProg] = {
        level: String(nr[COL_NILAI.LEVEL] || '').trim(),
        catatanProses: String(nr[COL_NILAI.CATATAN] || '').trim()
      };
    }

    // 4. Gabungkan siswa + nilai + status kelengkapan
    var summary = { totalSiswa: classStudents.length, lengkap: 0, sebagian: 0, kosong: 0 };
    var enriched = [];
    var allStudentRefs = [];

    for (var idx = 0; idx < classStudents.length; idx++) {
      var stu = classStudents[idx];
      var sNilai = nilaiMap[stu.idSiswa] || {};
      var filledCount = 0;
      for (var p = 0; p < programs.length; p++) {
        var pid = programs[p].idProgram;
        var v = sNilai[pid];
        if (v && ['1', '2', '3', '4'].indexOf(String(v.level)) !== -1) {
          filledCount += 1;
        }
      }

      var statusKelengkapan = 'kosong';
      if (programs.length > 0 && filledCount >= programs.length) {
        statusKelengkapan = 'lengkap';
        summary.lengkap += 1;
      } else if (filledCount > 0) {
        statusKelengkapan = 'sebagian';
        summary.sebagian += 1;
      } else {
        summary.kosong += 1;
      }

      stu.nilaiMap = sNilai;
      stu.filledCount = filledCount;
      stu.totalPrograms = programs.length;
      stu.statusKelengkapan = statusKelengkapan;

      allStudentRefs.push({
        idSiswa: stu.idSiswa,
        namaSiswa: stu.namaSiswa,
        nis: stu.nis,
        nisn: stu.nisn,
        statusKelengkapan: statusKelengkapan
      });

      // Filter search & status di backend
      if (search) {
        var matched = (typeof matchesNormalizedSearchServer === 'function')
          ? matchesNormalizedSearchServer([stu.namaSiswa, stu.nis, stu.nisn], search)
          : (stu.namaSiswa.toLowerCase().indexOf(search) !== -1 || stu.nis.toLowerCase().indexOf(search) !== -1 || stu.nisn.toLowerCase().indexOf(search) !== -1);
        if (!matched) continue;
      }
      if (statusFilter && statusKelengkapan !== statusFilter) continue;

      enriched.push(stu);
    }

    var totalCount = enriched.length;
    var totalPages = Math.max(1, Math.ceil(totalCount / limit));
    if (page > totalPages) page = totalPages;
    var offset = (page - 1) * limit;
    var pagedStudents = enriched.slice(offset, offset + limit);

    var tplRes = getTemplateCatatanByProgram({ sessionToken: payload.sessionToken });

    return {
      status: 'success',
      cacheVersion: snap.ver,
      kelasInfo: {
        idKelas: kInfo.idKelas,
        namaKelas: kInfo.namaKelas,
        jenjang: kInfo.jenjang,
        fase: fase,
        kelasFormal: formatKelasFormalRapor(kInfo.namaKelas, kInfo.jenjang),
        namaWaliKelas: kInfo.namaWaliKelas
      },
      tahunAjaran: tahun,
      semester: semester,
      programs: programs,
      students: pagedStudents,
      allStudentRefs: allStudentRefs,
      totalCount: totalCount,
      page: page,
      limit: limit,
      totalPages: totalPages,
      summary: summary,
      templates: (tplRes && tplRes.templates) ? tplRes.templates : {},
      settings: settings
    };
  } catch (err) {
    Logger.log('Error getRaporWorkspaceData: ' + err.toString());
    return { status: 'error', message: err.toString() };
  }
}

/**
 * Menyimpan nilai rapor (batch atau per siswa) dengan LockService & Update-in-place
 */
function saveRaporNilaiBatch(payload) {
  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    ensureDatabaseReady();
    if (!payload) return { status: 'error', message: 'Data simpan kosong.' };
    var auth = requireAuthSession(payload.sessionToken);
    if (!auth.ok) return { status: 'error', message: auth.message };
    if (!auth.user.isWaliKelas && !auth.user.isAdmin) {
      return { status: 'error', message: 'Akses ditolak: hanya Wali Kelas atau Admin Pimpinan yang dapat mengisi atau mengubah nilai dan catatan Rapor Outstanding.' };
    }

    var tahun = sanitizeInputText(payload.tahunAjaran, 20);
    var semester = sanitizeInputText(payload.semester, 20) === 'Genap' ? 'Genap' : 'Ganjil';
    var entries = Array.isArray(payload.entries) ? payload.entries : [];

    if (!tahun) return { status: 'error', message: 'Tahun ajaran wajib diisi.' };
    if (isPeriodLockedForUser(auth.user, tahun, semester, 'outstanding')) {
      return { status: 'error', message: 'Input Rapor Outstanding atau periode ' + tahun + ' Semester ' + semester + ' sedang dikunci oleh Admin.' };
    }
    if (entries.length === 0) return { status: 'error', message: 'Tidak ada perubahan nilai untuk disimpan.' };

    var ss = SpreadsheetApp.getActiveSpreadsheet();

    // Validasi kelas siswa untuk Wali Kelas (keamanan backend)
    var siswaKelasMap = {};
    var sheetSiswa = ss.getSheetByName(SHEET_NAMES.SISWA);
    if (sheetSiswa && sheetSiswa.getLastRow() > 1) {
      var sRows = sheetSiswa.getRange(2, 1, sheetSiswa.getLastRow() - 1, DB_SCHEMA.DataSiswa.length).getDisplayValues();
      for (var s = 0; s < sRows.length; s++) {
        siswaKelasMap[String(sRows[s][COL_SISWA.ID] || '').trim()] = String(sRows[s][COL_SISWA.ID_KELAS] || '').trim();
      }
    }

    var sheetNilai = ss.getSheetByName(SHEET_NAMES.NILAI);
    var existingRows = sheetNilai.getLastRow() > 1
      ? sheetNilai.getRange(2, 1, sheetNilai.getLastRow() - 1, DB_SCHEMA.NilaiRapor.length).getDisplayValues()
      : [];

    var keyToRow = {};
    for (var i = 0; i < existingRows.length; i++) {
      var r = existingRows[i];
      var key = String(r[COL_NILAI.TAHUN] || '').trim() + '|' +
        String(r[COL_NILAI.SEMESTER] || '').trim().toLowerCase() + '|' +
        String(r[COL_NILAI.ID_SISWA] || '').trim() + '|' +
        String(r[COL_NILAI.ID_PROGRAM] || '').trim();
      keyToRow[key] = {
        rowNum: i + 2,
        idNilai: String(r[COL_NILAI.ID] || '').trim()
      };
    }

    var allocNilaiId = createBatchIdAllocator(sheetNilai, COL_NILAI.ID, 'NIL');
    var ts = nowJakartaStr();
    var rowUpdates = {};
    var toAppend = [];
    var updatedCount = 0;

    for (var e = 0; e < entries.length; e++) {
      var ent = entries[e] || {};
      var idSiswa = sanitizeInputText(ent.idSiswa, 40);
      var idProgram = sanitizeInputText(ent.idProgram, 40);
      if (!idSiswa || !idProgram) continue;

      if (!auth.user.isAdmin && siswaKelasMap[idSiswa] !== auth.user.idKelas) {
        return { status: 'error', message: 'Akses ditolak: Anda tidak dapat mengisi nilai siswa di luar kelas Anda.' };
      }

      var lvlRaw = String(ent.level || '').trim();
      var lvlClean = (['1', '2', '3', '4'].indexOf(lvlRaw) !== -1) ? lvlRaw : '';
      var catatan = sanitizeInputText(ent.catatanProses, 1000);

      var lookupKey = tahun + '|' + semester.toLowerCase() + '|' + idSiswa + '|' + idProgram;
      var existing = keyToRow[lookupKey];

      if (existing && existing.rowNum >= 2) {
        rowUpdates[String(existing.rowNum)] = [
          existing.idNilai || allocNilaiId(),
          ts,
          tahun,
          semester,
          idSiswa,
          idProgram,
          lvlClean,
          catatan,
          auth.user.idPengguna
        ];
        updatedCount += 1;
      } else if (lvlClean || catatan) {
        var newId = allocNilaiId();
        toAppend.push([
          newId, ts, tahun, semester, idSiswa, idProgram, lvlClean, catatan, auth.user.idPengguna
        ]);
        keyToRow[lookupKey] = { rowNum: -1, idNilai: newId };
        updatedCount += 1;
      }
    }

    batchUpdateSheetRowsFast(sheetNilai, rowUpdates, DB_SCHEMA.NilaiRapor.length);
    if (toAppend.length > 0) {
      sheetNilai.getRange(sheetNilai.getLastRow() + 1, 1, toAppend.length, DB_SCHEMA.NilaiRapor.length).setValues(toAppend);
    }

    SpreadsheetApp.flush();
    invalidateAppCaches();

    return {
      status: 'success',
      message: updatedCount + ' catatan penilaian berhasil disimpan ke database.',
      updatedCount: updatedCount,
      timestamp: ts
    };
  } catch (err) {
    Logger.log('Error saveRaporNilaiBatch: ' + err.toString());
    return { status: 'error', message: err.toString() };
  } finally {
    lock.releaseLock();
  }
}

/**
 * Mengambil seluruh data siswa kelas aktif untuk keperluan cetak massal / PDF
 */
function getStudentsForPrintScope(payload) {
  var res = getRaporWorkspaceData({
    sessionToken: payload.sessionToken,
    tahunAjaran: payload.tahunAjaran,
    semester: payload.semester,
    idKelas: payload.idKelas,
    page: 1,
    limit: 100
  });
  return res;
}

/**
 * Membangun HTML 1 lembar rapor OUTSTANDING STUDENT PROFILE persis seperti format contoh
 */
function formatSigneeNameHtml(name, refMaxLen) {
  var s = escapeHtmlServer(String(name || '').trim());
  var rawLen = String(name || '').trim().length;
  var len = (typeof refMaxLen === 'number' && refMaxLen > 0) ? Math.max(rawLen, refMaxLen) : rawLen;
  var fs = '12pt';
  var ls = 'normal';
  if (len > 34) {
    fs = '9.5pt';
    ls = '-0.4px';
  } else if (len > 28) {
    fs = '10pt';
    ls = '-0.3px';
  } else if (len > 22) {
    fs = '11pt';
    ls = '-0.2px';
  } else if (len > 18) {
    fs = '11.5pt';
  }
  return '<span style="display: inline-block; white-space: nowrap; text-align: center; font-size: ' + fs + '; letter-spacing: ' + ls + '; font-weight: bold;">' + s + '</span>';
}

function buildSingleRaporPageHtml(studentData, programs, set, logoDataUri, watermarkDataUri, kopBawahDataUri, hasPageBreak) {
  var judul = escapeHtmlServer((set.judulDokumen && set.judulDokumen.outstanding) || 'OUTSTANDING STUDENT PROFILE');
  var namaSiswa = escapeHtmlServer(formatNamaTitleCase(studentData.namaSiswa || '-'));
  var nis = escapeHtmlServer(studentData.nis || '-');
  var nisn = escapeHtmlServer(studentData.nisn || '-');
  var namaSekolah = escapeHtmlServer((typeof getNamaSekolahRaporServer === 'function') ? getNamaSekolahRaporServer(set) : (set.namaSekolah || 'SDIT Robbani'));
  var alamatSekolah = escapeHtmlServer(set.alamatSekolah || '');
  var kelasFormal = escapeHtmlServer(studentData.kelasFormal || '-');
  var fase = escapeHtmlServer(studentData.fase || 'A');
  var semester = escapeHtmlServer(studentData.semester || set.semester || 'Ganjil');
  var tahunAjaran = escapeHtmlServer(studentData.tahunAjaran || set.tahunAjaran || '2025/2026');
  var titimangsa = escapeHtmlServer(set.tempatTitimangsa || 'Banjarbaru');
  var tglRapor = escapeHtmlServer(set.tanggalRapor || '');
  var rawWali = String(studentData.namaWaliKelas || '-').trim();
  var rawKepsek = String(set.namaKepalaSekolah || '-').trim();
  var maxLenPejabat = Math.max(rawWali.length, rawKepsek.length);
  var namaWaliHtml = formatSigneeNameHtml(rawWali, maxLenPejabat);
  var namaKepsekHtml = formatSigneeNameHtml(rawKepsek, maxLenPejabat);

  var kopHtml = '';
  if (set.tampilkanLogoKop && logoDataUri) {
    kopHtml += '<div style="text-align:left;margin-bottom:6px;">' +
      '<img src="' + logoDataUri + '" style="height:54px;width:auto;max-width:250px;object-fit:contain;display:block;" alt="Logo">' +
    '</div>';
  }
  kopHtml += '<div style="text-align:center;font-size:18pt;font-weight:bold;font-style:italic;white-space:nowrap;margin:2px 0 18px 0;letter-spacing:0.2px;line-height:1.15;">' +
    judul +
  '</div>';

  var watermarkHtml = '';
  if (set.tampilkanWatermark && watermarkDataUri) {
    watermarkHtml = '<div style="position:absolute;top:76mm;left:50%;width:140mm;margin-left:-62mm;z-index:0;text-align:center;pointer-events:none;">' +
      '<img src="' + watermarkDataUri + '" style="width:100%;height:auto;opacity:0.11;display:block;" alt="Watermark">' +
    '</div>';
  }

  var nilaiMap = studentData.nilaiMap || {};
  var tbodyRowsHtml = '';

  if (!programs || programs.length === 0) {
    tbodyRowsHtml = '<tr><td colspan="6" style="border:1pt solid #000;padding:10px;text-align:center;font-style:italic;font-size:11pt;">Belum ada program dan indikator untuk periode &amp; fase ini.</td></tr>';
  } else {
    for (var i = 0; i < programs.length; i++) {
      var prg = programs[i];
      var val = nilaiMap[prg.idProgram] || {};
      var lvl = String(val.level || '').trim();
      var catatan = escapeHtmlServer(val.catatanProses || '').replace(/\n/g, '<br>');

      // Baris 1: Judul program merge 5 kolom (rata kiri, 1 baris, tanpa garis kolom level) + Catatan Proses (rowspan=2)
      tbodyRowsHtml += '<tr>' +
        '<td colspan="5" style="border:1pt solid #000;padding:3px 6px;font-weight:bold;font-style:italic;font-size:11pt;text-align:left;vertical-align:middle;white-space:nowrap;line-height:1.18;">' +
          escapeHtmlServer(prg.namaProgram) +
        '</td>' +
        '<td rowspan="2" style="border:1pt solid #000;padding:4px 6px;font-size:10.5pt;vertical-align:top;text-align:left;line-height:1.18;word-break:normal;overflow-wrap:break-word;">' +
          (catatan || '&nbsp;') +
        '</td>' +
      '</tr>';

      // Baris 2: Deskripsi indikator ringkas + tanda centang pada 1 level terpilih
      tbodyRowsHtml += '<tr>' +
        '<td style="border:1pt solid #000;padding:4px 6px;font-size:10pt;vertical-align:middle;line-height:1.18;word-break:normal;overflow-wrap:break-word;">' +
          escapeHtmlServer(prg.deskripsiIndikator) +
        '</td>' +
        '<td style="border:1pt solid #000;padding:3px 2px;text-align:center;vertical-align:middle;font-size:13pt;font-weight:bold;">' + (lvl === '1' ? '&#10003;' : '') + '</td>' +
        '<td style="border:1pt solid #000;padding:3px 2px;text-align:center;vertical-align:middle;font-size:13pt;font-weight:bold;">' + (lvl === '2' ? '&#10003;' : '') + '</td>' +
        '<td style="border:1pt solid #000;padding:3px 2px;text-align:center;vertical-align:middle;font-size:13pt;font-weight:bold;">' + (lvl === '3' ? '&#10003;' : '') + '</td>' +
        '<td style="border:1pt solid #000;padding:3px 2px;text-align:center;vertical-align:middle;font-size:13pt;font-weight:bold;">' + (lvl === '4' ? '&#10003;' : '') + '</td>' +
      '</tr>';
    }
  }

  var footerHtml = '';
  if (set.tampilkanLogoKopBawah && kopBawahDataUri) {
    footerHtml = '<div style="position:absolute;bottom:0;left:0;right:0;width:100%;z-index:2;margin:0;padding:0;">' +
      '<img src="' + kopBawahDataUri + '" style="width:100%;height:auto;display:block;" alt="Kop Bawah">' +
    '</div>';
  }
  var brkStyle = hasPageBreak ? 'page-break-after:always;break-after:page;' : '';

  return '<div class="out-pdf-sheet" style="' + brkStyle + '">' +
    watermarkHtml +
    '<div style="position:relative;z-index:2;padding:8.5mm 14mm 24mm 14mm;box-sizing:border-box;">' +
    kopHtml +

    // Blok Identitas Siswa & Sekolah (2 Kolom)
    '<table style="width:100%;border-collapse:collapse;margin-bottom:8px;font-size:11.5pt;line-height:1.25;font-family:\'Arial Narrow\',\'Archivo Narrow\',Arial,sans-serif;">' +
      '<tr>' +
        '<td style="width:124px;padding:1px 4px 1px 0;vertical-align:top;white-space:nowrap;">Nama Peserta Didik</td>' +
        '<td style="width:10px;padding:1px 2px;vertical-align:top;">:</td>' +
        '<td style="width:260px;padding:1px 10px 1px 2px;vertical-align:top;">' + namaSiswa + '</td>' +
        '<td style="width:86px;padding:1px 4px 1px 10px;vertical-align:top;white-space:nowrap;">Kelas</td>' +
        '<td style="width:10px;padding:1px 2px;vertical-align:top;">:</td>' +
        '<td style="padding:1px 0;vertical-align:top;">' + kelasFormal + '</td>' +
      '</tr>' +
      '<tr>' +
        '<td style="padding:1px 4px 1px 0;vertical-align:top;white-space:nowrap;">No. Induk</td>' +
        '<td style="padding:1px 2px;vertical-align:top;">:</td>' +
        '<td style="padding:1px 10px 1px 2px;vertical-align:top;">' + nis + '</td>' +
        '<td style="padding:1px 4px 1px 10px;vertical-align:top;white-space:nowrap;">Fase</td>' +
        '<td style="padding:1px 2px;vertical-align:top;">:</td>' +
        '<td style="padding:1px 0;vertical-align:top;">' + fase + '</td>' +
      '</tr>' +
      '<tr>' +
        '<td style="padding:1px 4px 1px 0;vertical-align:top;white-space:nowrap;">NISN</td>' +
        '<td style="padding:1px 2px;vertical-align:top;">:</td>' +
        '<td style="padding:1px 10px 1px 2px;vertical-align:top;">' + nisn + '</td>' +
        '<td style="padding:1px 4px 1px 10px;vertical-align:top;white-space:nowrap;">Semester</td>' +
        '<td style="padding:1px 2px;vertical-align:top;">:</td>' +
        '<td style="padding:1px 0;vertical-align:top;">' + semester + '</td>' +
      '</tr>' +
      '<tr>' +
        '<td style="padding:1px 4px 1px 0;vertical-align:top;white-space:nowrap;">Sekolah</td>' +
        '<td style="padding:1px 2px;vertical-align:top;">:</td>' +
        '<td style="padding:1px 10px 1px 2px;vertical-align:top;">' + namaSekolah + '</td>' +
        '<td style="padding:1px 4px 1px 10px;vertical-align:top;white-space:nowrap;">Tahun Ajaran</td>' +
        '<td style="padding:1px 2px;vertical-align:top;">:</td>' +
        '<td style="padding:1px 0;vertical-align:top;">' + tahunAjaran + '</td>' +
      '</tr>' +
      '<tr>' +
        '<td style="padding:1px 4px 1px 0;vertical-align:top;white-space:nowrap;">Alamat</td>' +
        '<td style="padding:1px 2px;vertical-align:top;">:</td>' +
        '<td colspan="4" style="padding:1px 0;vertical-align:top;">' + alamatSekolah + '</td>' +
      '</tr>' +
    '</table>' +

    // Tabel Utama Penilaian Outstanding
    '<table style="width:100%;border-collapse:collapse;margin-bottom:14px;font-size:11pt;line-height:1.18;font-family:\'Arial Narrow\',\'Archivo Narrow\',Arial,sans-serif;table-layout:fixed;">' +
      '<thead>' +
        '<tr style="background-color:#a2b6dc;">' +
          '<th style="width:28%;border:1pt solid #000;padding:5px;text-align:left;font-weight:bold;vertical-align:middle;line-height:1.15;font-size:10.5pt;">Program <i>Outstanding</i></th>' +
          '<th style="width:12.5%;border:1pt solid #000;padding:4px 2px;text-align:center;font-weight:bold;vertical-align:middle;word-break:normal;overflow-wrap:normal;line-height:1.15;font-size:10pt;">Mulai<br>Berkembang</th>' +
          '<th style="width:12.5%;border:1pt solid #000;padding:4px 2px;text-align:center;font-weight:bold;vertical-align:middle;word-break:normal;overflow-wrap:normal;line-height:1.15;font-size:10pt;">Sudah<br>Berkembang</th>' +
          '<th style="width:13.5%;border:1pt solid #000;padding:4px 2px;text-align:center;font-weight:bold;vertical-align:middle;word-break:normal;overflow-wrap:normal;line-height:1.15;font-size:10pt;">Berkembang<br>Sesuai Harapan</th>' +
          '<th style="width:12.5%;border:1pt solid #000;padding:4px 2px;text-align:center;font-weight:bold;vertical-align:middle;word-break:normal;overflow-wrap:normal;line-height:1.15;font-size:10pt;">Sangat<br>Berkembang</th>' +
          '<th style="width:21%;border:1pt solid #000;padding:5px;text-align:center;font-weight:bold;vertical-align:middle;line-height:1.15;font-size:10.5pt;">Catatan Proses</th>' +
        '</tr>' +
      '</thead>' +
      '<tbody>' +
        tbodyRowsHtml +
      '</tbody>' +
    '</table>' +

    // Blok Titimangsa & Tanda Tangan
    '<div class="sign-section" style="line-height:1.25;font-size:11.5pt;">' +
      '<table style="width:100%;border-collapse:collapse;">' +
        '<tr>' +
          '<td style="width:52%;"></td>' +
          '<td style="width:48%;padding-left:24px;">' +
            '<table style="border-collapse:collapse;font-size:11.5pt;">' +
              '<tr>' +
                '<td style="width:84px;padding:1px 4px 1px 0;">Diberikan di</td>' +
                '<td style="width:10px;padding:1px 2px;">:</td>' +
                '<td style="padding:1px 0;">' + titimangsa + '</td>' +
              '</tr>' +
              '<tr>' +
                '<td style="padding:1px 4px 1px 0;">Tanggal</td>' +
                '<td style="padding:1px 2px;">:</td>' +
                '<td style="padding:1px 0;">' + tglRapor + '</td>' +
              '</tr>' +
            '</table>' +
          '</td>' +
        '</tr>' +
      '</table>' +

      '<table style="width:100%;border-collapse:collapse;margin-top:16px;text-align:center;font-size:11.5pt;">' +
        '<tr>' +
          '<td style="width:40%;vertical-align:top;text-align:center;">' +
            'Orang Tua / Wali Murid' +
            '<div style="height:60px;"></div>' +
            '(..................................................)' +
          '</td>' +
          '<td style="width:12%;"></td>' +
          '<td style="width:48%;vertical-align:top;text-align:center;">' +
            'Wali Kelas' +
            '<div style="height:60px;"></div>' +
            namaWaliHtml +
          '</td>' +
        '</tr>' +
      '</table>' +

      '<div style="text-align:center;margin-top:14px;font-size:11.5pt;">' +
        'Mengetahui,<br>' +
        'Kepala Sekolah' +
        '<div style="height:60px;"></div>' +
        namaKepsekHtml +
        (set.nipKepalaSekolah ? ('<div style="font-size:10pt;">NIP. ' + escapeHtmlServer(set.nipKepalaSekolah) + '</div>') : '') +
      '</div>' +
    '</div>' +
    '</div>' +
    footerHtml +
  '</div>';
}

function buildRaporPdfDocument(bodyHtml, ukuranKertas) {
  var isA4 = String(ukuranKertas || '').toUpperCase() === 'A4';
  var pageSize = isA4 ? '210mm 297mm portrait' : '215mm 330mm portrait';
  var sheetH = isA4 ? '296mm' : '329mm';
  return '<!DOCTYPE html><html><head><meta charset="utf-8">' +
    '<link href="https://fonts.googleapis.com/css2?family=Archivo+Narrow:ital,wght@0,400;0,700;1,400;1,700&display=swap" rel="stylesheet">' +
    '<style>' +
      '@page { size: ' + pageSize + '; margin: 0; }' +
      'html, body { font-family: "Arial Narrow", "Archivo Narrow", Arial, sans-serif; font-size: 12pt; color: #000; margin: 0; padding: 0; line-height: 1.35; -webkit-print-color-adjust: exact; print-color-adjust: exact; }' +
      '.out-pdf-sheet { position: relative; width: 100%; height: ' + sheetH + '; max-height: ' + sheetH + '; overflow: hidden; box-sizing: border-box; }' +
      '.sign-section { width: 100%; margin-top: 16px; page-break-inside: avoid; }' +
    '</style>' +
    '</head><body>' + bodyHtml + '</body></html>';
}

/**
 * Unduh PDF 1 Siswa (tanpa DriveApp)
 */
function generateRaporSinglePDFServer(payload) {
  try {
    ensureDatabaseReady();
    if (!payload) return { status: 'error', message: 'Payload kosong.' };
    var auth = requireAuthSession(payload.sessionToken);
    if (!auth.ok) return { status: 'error', message: auth.message };
    if (!isDownloadActionAllowedServer(auth.user, 'pdf')) {
      return { status: 'error', message: 'Akses unduh PDF untuk guru sedang dinonaktifkan oleh Admin pada Kontrol Unduhan.' };
    }

    var ws = getRaporWorkspaceData({
      sessionToken: payload.sessionToken,
      tahunAjaran: payload.tahunAjaran,
      semester: payload.semester,
      idKelas: payload.idKelas,
      page: 1,
      limit: 100
    });
    if (!ws || ws.status !== 'success') {
      return { status: 'error', message: (ws && ws.message) ? ws.message : 'Gagal memuat data rapor.' };
    }

    var targetStudent = null;
    for (var i = 0; i < ws.students.length; i++) {
      if (ws.students[i].idSiswa === payload.idSiswa) {
        targetStudent = ws.students[i];
        break;
      }
    }
    if (!targetStudent) return { status: 'error', message: 'Siswa tidak ditemukan pada kelas ini.' };

    targetStudent.semester = ws.semester;
    targetStudent.tahunAjaran = ws.tahunAjaran;

    var logoDataUri = (ws.settings.tampilkanLogoKop && ws.settings.logoSekolahUrl)
      ? fetchImageDataUriCached(ws.settings.logoSekolahUrl, 'ROS_KOP_ATAS_' + String(ws.settings.logoSekolahUrl).replace(/[^a-zA-Z0-9]/g, '').slice(-16))
      : '';
    var watermarkDataUri = (ws.settings.tampilkanWatermark && ws.settings.watermarkRaporUrl)
      ? fetchImageDataUriCached(ws.settings.watermarkRaporUrl, 'ROS_WM_' + String(ws.settings.watermarkRaporUrl).replace(/[^a-zA-Z0-9]/g, '').slice(-16))
      : '';
    var kopBawahDataUri = (ws.settings.tampilkanLogoKopBawah && ws.settings.logoKopBawahUrl)
      ? fetchImageDataUriCached(ws.settings.logoKopBawahUrl, 'ROS_KOP_BAWAH_' + String(ws.settings.logoKopBawahUrl).replace(/[^a-zA-Z0-9]/g, '').slice(-16))
      : '';

    var pageHtml = buildSingleRaporPageHtml(targetStudent, ws.programs, ws.settings, logoDataUri, watermarkDataUri, kopBawahDataUri, false);
    var docHtml = buildRaporPdfDocument(pageHtml, ws.settings.ukuranKertas);
    var blob = Utilities.newBlob(docHtml, 'text/html', 'rapor_outstanding.html').getAs('application/pdf');
    var b64 = Utilities.base64Encode(blob.getBytes());
    var safeName = (targetStudent.namaSiswa || 'Siswa').replace(/[^a-zA-Z0-9]/g, '_');

    return {
      status: 'success',
      base64: b64,
      filename: 'Rapor_Outstanding_' + safeName + '_' + (ws.settings.ukuranKertas || 'F4') + '.pdf'
    };
  } catch (err) {
    Logger.log('Error generateRaporSinglePDFServer: ' + err.toString());
    return { status: 'error', message: err.toString() };
  }
}

/**
 * Unduh PDF Massal 1 Kelas (tanpa DriveApp)
 */
function generateRaporBulkPDFServer(payload) {
  try {
    ensureDatabaseReady();
    if (!payload) return { status: 'error', message: 'Payload kosong.' };
    var auth = requireAuthSession(payload.sessionToken);
    if (!auth.ok) return { status: 'error', message: auth.message };
    if (!isDownloadActionAllowedServer(auth.user, 'pdf')) {
      return { status: 'error', message: 'Akses unduh PDF untuk guru sedang dinonaktifkan oleh Admin pada Kontrol Unduhan.' };
    }

    var ws = getRaporWorkspaceData({
      sessionToken: payload.sessionToken,
      tahunAjaran: payload.tahunAjaran,
      semester: payload.semester,
      idKelas: payload.idKelas,
      page: 1,
      limit: 100
    });
    if (!ws || ws.status !== 'success') {
      return { status: 'error', message: (ws && ws.message) ? ws.message : 'Gagal memuat data kelas.' };
    }
    if (!ws.students || ws.students.length === 0) {
      return { status: 'error', message: 'Tidak ada siswa aktif di kelas ini.' };
    }

    var logoDataUri = (ws.settings.tampilkanLogoKop && ws.settings.logoSekolahUrl)
      ? fetchImageDataUriCached(ws.settings.logoSekolahUrl, 'ROS_KOP_ATAS_' + String(ws.settings.logoSekolahUrl).replace(/[^a-zA-Z0-9]/g, '').slice(-16))
      : '';
    var watermarkDataUri = (ws.settings.tampilkanWatermark && ws.settings.watermarkRaporUrl)
      ? fetchImageDataUriCached(ws.settings.watermarkRaporUrl, 'ROS_WM_' + String(ws.settings.watermarkRaporUrl).replace(/[^a-zA-Z0-9]/g, '').slice(-16))
      : '';
    var kopBawahDataUri = (ws.settings.tampilkanLogoKopBawah && ws.settings.logoKopBawahUrl)
      ? fetchImageDataUriCached(ws.settings.logoKopBawahUrl, 'ROS_KOP_BAWAH_' + String(ws.settings.logoKopBawahUrl).replace(/[^a-zA-Z0-9]/g, '').slice(-16))
      : '';

    var pagesHtml = '';
    for (var i = 0; i < ws.students.length; i++) {
      var st = ws.students[i];
      st.semester = ws.semester;
      st.tahunAjaran = ws.tahunAjaran;
      var hasBreak = (i < ws.students.length - 1);
      pagesHtml += buildSingleRaporPageHtml(st, ws.programs, ws.settings, logoDataUri, watermarkDataUri, kopBawahDataUri, hasBreak);
    }

    var docHtml = buildRaporPdfDocument(pagesHtml, ws.settings.ukuranKertas);
    var blob = Utilities.newBlob(docHtml, 'text/html', 'rapor_massal.html').getAs('application/pdf');
    var b64 = Utilities.base64Encode(blob.getBytes());
    var safeKelas = (ws.kelasInfo ? ws.kelasInfo.namaKelas : 'Kelas').replace(/[^a-zA-Z0-9]/g, '_');

    return {
      status: 'success',
      base64: b64,
      filename: 'Rapor_Outstanding_Kelas_' + safeKelas + '_Massal_' + (ws.settings.ukuranKertas || 'F4') + '.pdf'
    };
  } catch (err) {
    Logger.log('Error generateRaporBulkPDFServer: ' + err.toString());
    return { status: 'error', message: err.toString() };
  }
}

/**
 * ============================================================================
 * DASHBOARD ANALITIK LENGKAP (ADMIN & WALI KELAS) DENGAN MULTI-FILTER BACKEND
 * ============================================================================
 */
function getDashboardAnalytics(payload) {
  try {
    payload = payload || {};
    var auth = requireAuthSession(payload.sessionToken);
    if (!auth.ok) return { status: 'error', message: auth.message };

    var snap = getCachedDatabaseSnapshot(false);
    var settings = getRaporSettings();
    var tahun = sanitizeInputText(payload.tahunAjaran, 20) || settings.tahunAjaran;
    var semester = sanitizeInputText(payload.semester, 20) || settings.semester; // 'Ganjil', 'Genap', atau 'Semua'
    var faseFilter = sanitizeInputText(payload.fase, 5).toUpperCase();
    var kelasFilter = sanitizeInputText(payload.idKelas, 40);
    var programNameFilter = sanitizeInputText(payload.namaProgram, 160);
    var levelFilter = sanitizeInputText(payload.levelFilter, 20); // '', '1','2','3','4','kosong'
    var search = sanitizeInputText(payload.search, 80).toLowerCase();
    var page = Math.max(1, parseInt(payload.page, 10) || 1);
    var limit = Math.min(50, Math.max(5, parseInt(payload.limit, 10) || 15));

    var kelasMap = buildKelasMapInternal();

    // Wali Kelas dikunci mutlak ke kelasnya sendiri; Guru Mapel dibatasi ke kelasAmpu (jika ditentukan)
    if (auth.user.isWaliKelas) {
      kelasFilter = auth.user.idKelas;
      if (kelasMap[kelasFilter]) faseFilter = kelasMap[kelasFilter].fase;
    }

    var guruKelasSet = null;
    if (auth.user.isGuruMapel && auth.user.kelasAmpu && auth.user.kelasAmpu.length > 0) {
      guruKelasSet = {};
      for (var gk = 0; gk < auth.user.kelasAmpu.length; gk++) {
        guruKelasSet[auth.user.kelasAmpu[gk]] = true;
      }
    }

    // 1. Kelas yang masuk cakupan filter
    var scopedKelasIds = {};
    var scopedKelasList = [];
    var allKelasKeys = Object.keys(kelasMap);
    for (var k = 0; k < allKelasKeys.length; k++) {
      var kObj = kelasMap[allKelasKeys[k]];
      if (String(kObj.status || 'Aktif').toLowerCase() !== 'aktif') continue;
      if (guruKelasSet && !guruKelasSet[kObj.idKelas]) continue;
      if (kelasFilter && kObj.idKelas !== kelasFilter) continue;
      if (faseFilter && kObj.fase !== faseFilter) continue;
      scopedKelasIds[kObj.idKelas] = kObj;
      scopedKelasList.push(kObj);
    }

    // 2. Baca MasterProgram dari snapshot
    var pRows = snap.program || [];
    var programsByKey = {}; // (semester|fase) -> [programs]
    var programIdMap = {};
    var programNameSet = {};
    for (var p = 0; p < pRows.length; p++) {
      var pr = pRows[p];
      if (String(pr[COL_PROGRAM.STATUS] || 'Aktif').trim().toLowerCase() !== 'aktif') continue;
      if (String(pr[COL_PROGRAM.TAHUN] || '').trim() !== tahun) continue;
      var pSem = String(pr[COL_PROGRAM.SEMESTER] || '').trim();
      if (semester !== 'Semua' && pSem.toLowerCase() !== semester.toLowerCase()) continue;
      var pFase = String(pr[COL_PROGRAM.FASE] || '').trim().toUpperCase();
      if (faseFilter && pFase !== faseFilter) continue;

      var pNama = String(pr[COL_PROGRAM.NAMA] || '').trim();
      programNameSet[pNama] = true;
      if (programNameFilter && pNama !== programNameFilter) continue;

      var pObj = {
        idProgram: String(pr[COL_PROGRAM.ID] || '').trim(),
        semester: pSem,
        fase: pFase,
        urutan: parseInt(pr[COL_PROGRAM.URUTAN], 10) || (p + 1),
        namaProgram: pNama
      };
      programIdMap[pObj.idProgram] = pObj;
      var pKey = pSem.toLowerCase() + '|' + pFase;
      if (!programsByKey[pKey]) programsByKey[pKey] = [];
      programsByKey[pKey].push(pObj);
    }

    var pKeyNames = Object.keys(programsByKey);
    for (var pk = 0; pk < pKeyNames.length; pk++) {
      programsByKey[pKeyNames[pk]].sort(function (a, b) { return a.urutan - b.urutan; });
    }

    // 3. Baca Siswa Aktif dari snapshot
    var sRows = snap.siswa || [];
    var scopedStudents = [];
    var studentIdMap = {};
    for (var s = 0; s < sRows.length; s++) {
      var sr = sRows[s];
      if (String(sr[COL_SISWA.STATUS] || 'Aktif').trim().toLowerCase() !== 'aktif') continue;
      var sKls = String(sr[COL_SISWA.ID_KELAS] || '').trim();
      if (!scopedKelasIds[sKls]) continue;
      var sId = String(sr[COL_SISWA.ID] || '').trim();
      var sNama = formatNamaTitleCase(String(sr[COL_SISWA.NAMA] || '').trim());
      if (!sId || !sNama) continue;
      var kInfo = scopedKelasIds[sKls];
      var stuObj = {
        idSiswa: sId,
        namaSiswa: sNama,
        nis: String(sr[COL_SISWA.NIS] || '').trim(),
        nisn: String(sr[COL_SISWA.NISN] || '').trim(),
        idKelas: sKls,
        namaKelas: kInfo.namaKelas,
        fase: kInfo.fase
      };
      scopedStudents.push(stuObj);
      studentIdMap[sId] = stuObj;
    }
    scopedStudents.sort(function (a, b) {
      var kCmp = String(a.namaKelas || '').localeCompare(String(b.namaKelas || ''), 'id', { numeric: true, sensitivity: 'base' });
      if (kCmp !== 0) return kCmp;
      return String(a.namaSiswa || '').localeCompare(String(b.namaSiswa || ''), 'id', { sensitivity: 'base' });
    });

    // 4. Baca NilaiRapor dari snapshot
    var nilaiByStudent = {}; // idSiswa -> { 'sem|idProgram' -> level }
    var nRows = snap.nilai || [];
    for (var n = 0; n < nRows.length; n++) {
      var nr = nRows[n];
      if (String(nr[COL_NILAI.TAHUN] || '').trim() !== tahun) continue;
      var nSem = String(nr[COL_NILAI.SEMESTER] || '').trim();
      if (semester !== 'Semua' && nSem.toLowerCase() !== semester.toLowerCase()) continue;
      var nSid = String(nr[COL_NILAI.ID_SISWA] || '').trim();
      var nPid = String(nr[COL_NILAI.ID_PROGRAM] || '').trim();
      if (!studentIdMap[nSid] || !programIdMap[nPid]) continue;
      var lvl = String(nr[COL_NILAI.LEVEL] || '').trim();
      if (!nilaiByStudent[nSid]) nilaiByStudent[nSid] = {};
      nilaiByStudent[nSid][nSem.toLowerCase() + '|' + nPid] = lvl;
    }

    // 5. Hitung agregasi KPI, Level Distribution, Program Stats, Kelas Stats & Attention List
    var activeSemesters = (semester === 'Semua') ? ['ganjil', 'genap'] : [semester.toLowerCase()];
    var levelDist = { '1': 0, '2': 0, '3': 0, '4': 0, kosong: 0 };
    var programStatsMap = {};
    var kelasStatsMap = {};
    for (var ks = 0; ks < scopedKelasList.length; ks++) {
      var ko = scopedKelasList[ks];
      kelasStatsMap[ko.idKelas] = {
        idKelas: ko.idKelas,
        namaKelas: ko.namaKelas,
        fase: ko.fase,
        namaWaliKelas: ko.namaWaliKelas,
        totalSiswa: 0,
        siswaLengkap: 0,
        totalSel: 0,
        terisiSel: 0,
        tuntasCount: 0
      };
    }

    var totalSiswaLengkap = 0;
    var totalSiswaTuntas = 0;
    var totalPenilaianTerisi = 0;
    var totalSlotPenilaian = 0;
    var totalTuntas = 0;
    var sumLevelScore = 0;
    var attentionList = [];
    var filteredStudents = [];

    for (var i = 0; i < scopedStudents.length; i++) {
      var st = scopedStudents[i];
      var sNilai = nilaiByStudent[st.idSiswa] || {};
      var ksEntry = kelasStatsMap[st.idKelas];
      ksEntry.totalSiswa += 1;

      var expectedProgs = [];
      for (var sm = 0; sm < activeSemesters.length; sm++) {
        var listP = programsByKey[activeSemesters[sm] + '|' + st.fase] || [];
        for (var lp = 0; lp < listP.length; lp++) {
          expectedProgs.push({ semKey: activeSemesters[sm], prog: listP[lp] });
        }
      }

      var filledStu = 0;
      var hasLevel1 = false;
      var hasNonTuntas = false;
      var level1Programs = [];
      var detailBadges = [];
      var matchedLevelFilter = !levelFilter;

      for (var ep = 0; ep < expectedProgs.length; ep++) {
        var pair = expectedProgs[ep];
        var prg = pair.prog;
        var val = sNilai[pair.semKey + '|' + prg.idProgram] || '';
        var isFilled = ['1', '2', '3', '4'].indexOf(val) !== -1;

        if (!programStatsMap[prg.namaProgram]) {
          programStatsMap[prg.namaProgram] = {
            namaProgram: prg.namaProgram,
            l1: 0, l2: 0, l3: 0, l4: 0, kosong: 0, total: 0
          };
        }
        var ps = programStatsMap[prg.namaProgram];
        ps.total += 1;
        totalSlotPenilaian += 1;
        ksEntry.totalSel += 1;

        if (isFilled) {
          filledStu += 1;
          totalPenilaianTerisi += 1;
          ksEntry.terisiSel += 1;
          levelDist[val] += 1;
          ps['l' + val] += 1;
          sumLevelScore += parseInt(val, 10);

          if (val === '3' || val === '4') {
            totalTuntas += 1;
            ksEntry.tuntasCount += 1;
          } else {
            hasNonTuntas = true;
          }
          if (val === '1') {
            hasLevel1 = true;
            level1Programs.push(prg.namaProgram);
          }
          if (levelFilter === val) matchedLevelFilter = true;
        } else {
          hasNonTuntas = true;
          levelDist.kosong += 1;
          ps.kosong += 1;
          if (levelFilter === 'kosong') matchedLevelFilter = true;
        }

        detailBadges.push({
          namaProgram: prg.namaProgram,
          semester: prg.semester,
          level: val
        });
      }

      var isStuLengkap = (expectedProgs.length > 0 && filledStu >= expectedProgs.length);
      if (isStuLengkap) {
        totalSiswaLengkap += 1;
        ksEntry.siswaLengkap += 1;
        if (!hasNonTuntas) {
          totalSiswaTuntas += 1;
        }
      }

      if (hasLevel1) {
        attentionList.push({
          idSiswa: st.idSiswa,
          namaSiswa: st.namaSiswa,
          idKelas: st.idKelas,
          namaKelas: st.namaKelas,
          hasLevel1: true,
          level1Programs: level1Programs,
          filledCount: filledStu,
          totalPrograms: expectedProgs.length
        });
      }

      // Filter search & level untuk tabel rincian siswa
      if (search) {
        var hit = (typeof matchesNormalizedSearchServer === 'function')
          ? matchesNormalizedSearchServer([st.namaSiswa, st.nis, st.nisn], search)
          : (st.namaSiswa.toLowerCase().indexOf(search) !== -1 || st.nis.toLowerCase().indexOf(search) !== -1 || st.nisn.toLowerCase().indexOf(search) !== -1);
        if (!hit) continue;
      }
      if (!matchedLevelFilter) continue;

      filteredStudents.push({
        idSiswa: st.idSiswa,
        namaSiswa: st.namaSiswa,
        nis: st.nis,
        nisn: st.nisn,
        idKelas: st.idKelas,
        namaKelas: st.namaKelas,
        fase: st.fase,
        filledCount: filledStu,
        totalPrograms: expectedProgs.length,
        badges: detailBadges
      });
    }

    // Urutkan attentionList: yang paling banyak Level 1 di atas, lalu abjad nama
    attentionList.sort(function (a, b) {
      var diff = (b.level1Programs ? b.level1Programs.length : 0) - (a.level1Programs ? a.level1Programs.length : 0);
      if (diff !== 0) return diff;
      return String(a.namaSiswa || '').localeCompare(String(b.namaSiswa || ''));
    });

    var programStatsArr = Object.keys(programStatsMap).map(function (k) {
      var item = programStatsMap[k];
      var filled = item.l1 + item.l2 + item.l3 + item.l4;
      item.filled = filled;
      item.persenTuntas = filled > 0 ? Math.round(((item.l3 + item.l4) / filled) * 100) : 0;
      return item;
    });

    var kelasStatsArr = Object.keys(kelasStatsMap).map(function (k) {
      var ksItem = kelasStatsMap[k];
      ksItem.persenLengkap = ksItem.totalSiswa > 0 ? Math.round((ksItem.siswaLengkap / ksItem.totalSiswa) * 100) : 0;
      ksItem.persenTuntas = ksItem.terisiSel > 0 ? Math.round((ksItem.tuntasCount / ksItem.terisiSel) * 100) : 0;
      return ksItem;
    }).sort(function (a, b) { return a.namaKelas.localeCompare(b.namaKelas); });

    var totalCount = filteredStudents.length;
    var totalPages = Math.max(1, Math.ceil(totalCount / limit));
    if (page > totalPages) page = totalPages;
    var offset = (page - 1) * limit;
    var pagedStudents = filteredStudents.slice(offset, offset + limit);

    return {
      status: 'success',
      cacheVersion: snap.ver,
      kpi: {
        totalSiswa: scopedStudents.length,
        siswaLengkap: totalSiswaLengkap,
        siswaTuntas: totalSiswaTuntas,
        persenLengkap: scopedStudents.length > 0 ? Math.round((totalSiswaLengkap / scopedStudents.length) * 100) : 0,
        totalPenilaian: totalPenilaianTerisi,
        totalSlot: totalSlotPenilaian,
        tuntasCount: totalTuntas,
        persenTuntas: scopedStudents.length > 0 ? Math.round((totalSiswaTuntas / scopedStudents.length) * 100) : 0,
        perluPendampingan: attentionList.length,
        perluPendampinganIndikator: levelDist['1'],
        rataLevelScore: totalPenilaianTerisi > 0 ? (Math.round((sumLevelScore / totalPenilaianTerisi) * 10) / 10) : 0
      },
      levelDistribution: levelDist,
      programStats: programStatsArr,
      kelasStats: kelasStatsArr,
      attentionList: attentionList,
      programOptions: Object.keys(programNameSet),
      students: pagedStudents,
      totalCount: totalCount,
      page: page,
      totalPages: totalPages
    };
  } catch (err) {
    Logger.log('Error getDashboardAnalytics: ' + err.toString());
    return { status: 'error', message: err.toString() };
  }
}

/**
 * Bootstrap satu kali panggilan saat aplikasi dibuka (settings + kelas + dashboard + workspace)
 */
function getInitialBundle(payload) {
  try {
    payload = payload || {};
    var auth = requireAuthSession(payload.sessionToken);
    if (!auth.ok) return { status: 'error', message: auth.message };

    var snap = getCachedDatabaseSnapshot(false);
    var settings = getRaporSettings();
    var kelasRes = getKelasList(payload.sessionToken);
    var kelasList = (kelasRes && kelasRes.items) ? kelasRes.items : [];
    var allActiveKelas = [];
    var kRowsAll = snap.kelas || [];
    for (var ka = 0; ka < kRowsAll.length; ka++) {
      var kra = kRowsAll[ka];
      var kaId = String(kra[COL_KELAS.ID] || '').trim();
      var kaNama = String(kra[COL_KELAS.NAMA] || '').trim();
      var kaSt = String(kra[COL_KELAS.STATUS] || 'Aktif').trim().toLowerCase();
      if (kaId && kaNama && kaSt === 'aktif') {
        var kaJnj = String(kra[COL_KELAS.JENJANG] || '').trim() || extractJenjangNum(kaNama) || '1';
        allActiveKelas.push({
          idKelas: kaId,
          namaKelas: kaNama,
          jenjang: kaJnj,
          fase: tentukanFaseOtomatis(kaJnj),
          status: 'Aktif'
        });
      }
    }
    allActiveKelas.sort(function (a, b) {
      if (a.jenjang !== b.jenjang) return (parseInt(a.jenjang, 10) || 99) - (parseInt(b.jenjang, 10) || 99);
      return String(a.namaKelas || '').localeCompare(String(b.namaKelas || ''), 'id', { numeric: true, sensitivity: 'base' });
    });

    var activeKelasId = '';
    if (auth.user.isWaliKelas) {
      activeKelasId = auth.user.idKelas;
    } else {
      for (var i = 0; i < kelasList.length; i++) {
        if (String(kelasList[i].status || 'Aktif').toLowerCase() === 'aktif') {
          activeKelasId = kelasList[i].idKelas;
          break;
        }
      }
    }

    var dashPeriod = getCurrentAcademicPeriod();
    var dashRes = getDashboardAnalytics({
      sessionToken: payload.sessionToken,
      tahunAjaran: dashPeriod.tahunAjaran,
      semester: dashPeriod.semester,
      idKelas: auth.user.isWaliKelas ? activeKelasId : '',
      page: 1,
      limit: 15
    });

    var wsRes = (!auth.user.isGuruMapel && activeKelasId) ? getRaporWorkspaceData({
      sessionToken: payload.sessionToken,
      tahunAjaran: settings.tahunAjaran,
      semester: settings.semester,
      idKelas: activeKelasId,
      page: 1,
      limit: 25
    }) : null;

    var mapelRes = (typeof getMapelList === 'function')
      ? getMapelList({ sessionToken: payload.sessionToken, includeInactive: false })
      : { items: [] };

    var pendingUserCount = 0;
    if (auth.user.isAdmin) {
      var uRows = snap.pengguna || [];
      for (var u = 0; u < uRows.length; u++) {
        if (String(uRows[u][COL_PENGGUNA.STATUS] || '').trim().toLowerCase() === 'menunggu') {
          pendingUserCount += 1;
        }
      }
      if (typeof readProfileChangeRequestsInternal === 'function') {
        var reqListBoot = readProfileChangeRequestsInternal();
        for (var rqB = 0; rqB < reqListBoot.length; rqB++) {
          if (reqListBoot[rqB] && reqListBoot[rqB].status === 'Menunggu') pendingUserCount += 1;
        }
      }
    }

    return {
      status: 'success',
      cacheVersion: snap.ver,
      settings: settings,
      kelasList: kelasList,
      allActiveKelas: allActiveKelas,
      mapelList: (mapelRes && mapelRes.items) ? mapelRes.items : [],
      pendingUserCount: pendingUserCount,
      activeKelasId: activeKelasId,
      dashboard: (dashRes && dashRes.status === 'success') ? dashRes : null,
      workspace: (wsRes && wsRes.status === 'success') ? wsRes : null
    };
  } catch (err) {
    Logger.log('Error getInitialBundle: ' + err.toString());
    return { status: 'error', message: err.toString() };
  }
}
