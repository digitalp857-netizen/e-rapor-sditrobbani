/**
 * ============================================================================
 * RAPOR OUTSTANDING STUDENT PROFILE - SDIT ROBBANI
 * File: auth.gs (Autentikasi, Session Token Backend & Manajemen Pengguna)
 * ============================================================================
 */

var SESSION_CACHE_PREFIX = 'ROS_SESS_';

/**
 * Mengambil peta IDKelas -> objek kelas untuk lookup cepat
 */
function buildKelasMapInternal(ssOrIgnore) {
  var snap = getCachedDatabaseSnapshot(false);
  var rows = snap.kelas || [];
  var map = {};
  for (var i = 0; i < rows.length; i++) {
    var r = rows[i];
    var idK = String(r[COL_KELAS.ID] || '').trim();
    if (!idK) continue;
    var namaK = String(r[COL_KELAS.NAMA] || '').trim();
    var jenjang = String(r[COL_KELAS.JENJANG] || '').trim() || extractJenjangNum(namaK);
    map[idK] = {
      idKelas: idK,
      namaKelas: namaK,
      jenjang: jenjang,
      fase: tentukanFaseOtomatis(jenjang || namaK),
      namaWaliKelas: String(r[COL_KELAS.WALI_KELAS] || '').trim(),
      status: String(r[COL_KELAS.STATUS] || 'Aktif').trim()
    };
  }
  return map;
}

function normalizeUserRoleCanonical(rawRole) {
  var low = String(rawRole || '').trim().toLowerCase();
  if (low === 'admin') return 'Admin';
  if (low === 'guru mapel') return 'Guru Mapel';
  return 'Wali Kelas';
}

function normalizeUserStatusCanonical(rawStatus) {
  var low = String(rawStatus || '').trim().toLowerCase();
  if (low === 'menunggu') return 'Menunggu';
  if (low === 'ditolak') return 'Ditolak';
  if (low === 'nonaktif') return 'Nonaktif';
  return 'Aktif';
}

/**
 * Pembanding urutan pengguna: Admin paling atas, lalu Wali Kelas berdasarkan kelas terendah (1A..6B), lalu Guru Mapel abjad
 */
function compareUsersByRoleAndClass(a, b) {
  var rankOf = function (p) {
    var low = String(p || '').trim().toLowerCase();
    if (low === 'admin') return 0;
    if (low === 'wali kelas') return 1;
    if (low === 'guru mapel') return 2;
    return 3;
  };
  var rA = rankOf(a.peran);
  var rB = rankOf(b.peran);
  if (rA !== rB) return rA - rB;

  if (rA === 1) {
    var kA = String(a.namaKelas || '').trim();
    var kB = String(b.namaKelas || '').trim();
    var jA = parseInt(extractJenjangNum(kA), 10);
    var jB = parseInt(extractJenjangNum(kB), 10);
    if (isNaN(jA)) jA = 999;
    if (isNaN(jB)) jB = 999;
    if (jA !== jB) return jA - jB;

    if (kA !== kB) {
      if (!kA) return 1;
      if (!kB) return -1;
      return kA.localeCompare(kB, 'id', { numeric: true, sensitivity: 'base' });
    }
  }

  var nA = String(a.nama || a.namaPengguna || '');
  var nB = String(b.nama || b.namaPengguna || '');
  return nA.localeCompare(nB, 'id', { sensitivity: 'base' });
}

/**
 * Mengambil daftar pengguna publik untuk dropdown login (tanpa kata sandi)
 */
function getPublicUserList() {
  try {
    var snap = getCachedDatabaseSnapshot(false);
    var kelasMap = buildKelasMapInternal();
    var rows = snap.pengguna || [];
    var list = [];

    for (var i = 0; i < rows.length; i++) {
      var r = rows[i];
      var idU = String(r[COL_PENGGUNA.ID] || '').trim();
      var nama = String(r[COL_PENGGUNA.NAMA] || '').trim();
      var peran = normalizeUserRoleCanonical(r[COL_PENGGUNA.PERAN]);
      var idK = String(r[COL_PENGGUNA.ID_KELAS] || '').trim();
      var status = normalizeUserStatusCanonical(r[COL_PENGGUNA.STATUS]);

      if (idU && nama && status.toLowerCase() === 'aktif') {
        var kInfo = idK && kelasMap[idK] ? kelasMap[idK] : null;
        var mapelAmpu = parseJsonArraySafe(r[COL_PENGGUNA.MAPEL_AMPU]);
        var kelasAmpu = parseJsonArraySafe(r[COL_PENGGUNA.KELAS_AMPU]);
        var penugasanMapel = parsePenugasanMapelSafe(r[COL_PENGGUNA.PENUGASAN_MAPEL], mapelAmpu, kelasAmpu);
        list.push({
          idPengguna: idU,
          nama: nama,
          peran: peran,
          idKelas: idK,
          namaKelas: kInfo ? kInfo.namaKelas : '',
          tahunAjaran: String(r[COL_PENGGUNA.TAHUN_AJARAN] || '').trim(),
          mapelAmpu: mapelAmpu,
          kelasAmpu: kelasAmpu,
          penugasanMapel: penugasanMapel
        });
      }
    }
    list.sort(compareUsersByRoleAndClass);
    return list;
  } catch (err) {
    Logger.log('Error getPublicUserList: ' + err.toString());
    return [];
  }
}

/**
 * Login dengan ID Pengguna + Kata Sandi
 */
function loginUser(idPengguna, password) {
  try {
    var targetId = sanitizeInputText(idPengguna, 40);
    var plainPass = String(password === null || password === undefined ? '' : password);

    if (!targetId || !plainPass) {
      return { status: 'error', message: 'Pilih nama pengguna dan masukkan kata sandi.' };
    }

    var snap = getCachedDatabaseSnapshot(false);
    var rows = snap.pengguna || [];
    if (rows.length === 0) {
      return { status: 'error', message: 'Data pengguna belum tersedia.' };
    }

    var kelasMap = buildKelasMapInternal();

    for (var i = 0; i < rows.length; i++) {
      var r = rows[i];
      var rowId = String(r[COL_PENGGUNA.ID] || '').trim();
      if (rowId.toLowerCase() === targetId.toLowerCase()) {
        var status = normalizeUserStatusCanonical(r[COL_PENGGUNA.STATUS]);
        var stLow = status.toLowerCase();
        if (stLow === 'menunggu') {
          return { status: 'error', message: 'Akun Anda masih menunggu persetujuan Admin. Silakan hubungi Admin sekolah.' };
        }
        if (stLow === 'ditolak') {
          return { status: 'error', message: 'Pendaftaran akun Anda ditolak oleh Admin. Silakan hubungi Admin sekolah.' };
        }
        if (stLow !== 'aktif') {
          return { status: 'error', message: 'Akun ini sedang dinonaktifkan oleh Admin.' };
        }

        var storedHash = String(r[COL_PENGGUNA.HASH_SANDI] || '').trim();
        if (!verifyPasswordHash(plainPass, storedHash)) {
          return { status: 'error', message: 'Kata sandi yang Anda masukkan salah.' };
        }

        var peran = normalizeUserRoleCanonical(r[COL_PENGGUNA.PERAN]);
        var pLow = peran.toLowerCase();
        var idKelas = String(r[COL_PENGGUNA.ID_KELAS] || '').trim();
        var kInfo = idKelas && kelasMap[idKelas] ? kelasMap[idKelas] : null;
        var mapelAmpu = parseJsonArraySafe(r[COL_PENGGUNA.MAPEL_AMPU]);
        var kelasAmpu = parseJsonArraySafe(r[COL_PENGGUNA.KELAS_AMPU]);
        var penugasanMapel = parsePenugasanMapelSafe(r[COL_PENGGUNA.PENUGASAN_MAPEL], mapelAmpu, kelasAmpu);

        var tahunAjaranAkun = String(r[COL_PENGGUNA.TAHUN_AJARAN] || '').trim();
        var sessionToken = Utilities.getUuid().replace(/-/g, '') + Utilities.getUuid().replace(/-/g, '').substring(0, 12);
        var sessionPayload = {
          idPengguna: rowId,
          nama: String(r[COL_PENGGUNA.NAMA] || '').trim(),
          peran: peran,
          idKelas: idKelas,
          tahunAjaran: tahunAjaranAkun
        };
        CacheService.getScriptCache().put(SESSION_CACHE_PREFIX + sessionToken, JSON.stringify(sessionPayload), 21600);

        var hasWaliKelas = Boolean(idKelas) && (pLow === 'wali kelas' || pLow === 'admin');
        var hasGuruMapel = ((penugasanMapel && penugasanMapel.length > 0) || (mapelAmpu && mapelAmpu.length > 0)) && (pLow === 'guru mapel' || pLow === 'wali kelas' || pLow === 'admin');

        return {
          status: 'success',
          message: 'Selamat datang, ' + sessionPayload.nama + '!',
          sessionToken: sessionToken,
          user: {
            idPengguna: rowId,
            nama: sessionPayload.nama,
            peran: peran,
            isAdmin: pLow === 'admin',
            isWaliKelas: pLow === 'wali kelas',
            isGuruMapel: pLow === 'guru mapel',
            hasWaliKelas: hasWaliKelas,
            hasGuruMapel: hasGuruMapel,
            idKelas: idKelas,
            namaKelas: kInfo ? kInfo.namaKelas : '',
            fase: kInfo ? kInfo.fase : '',
            tahunAjaran: tahunAjaranAkun,
            mapelAmpu: mapelAmpu,
            kelasAmpu: kelasAmpu,
            penugasanMapel: penugasanMapel
          }
        };
      }
    }

    return { status: 'error', message: 'Pengguna tidak ditemukan.' };
  } catch (err) {
    return { status: 'error', message: 'Gagal memproses login: ' + err.toString() };
  }
}

function logoutUser(sessionToken) {
  try {
    if (sessionToken) {
      CacheService.getScriptCache().remove(SESSION_CACHE_PREFIX + String(sessionToken).trim());
    }
    return { status: 'success' };
  } catch (e) {
    return { status: 'success' };
  }
}

/**
 * Validasi sesi di backend pada setiap endpoint terproteksi.
 * Mengambil peran, IDKelas, MapelAmpu, dan KelasAmpu terbaru dari sheet DataPengguna.
 */
function requireAuthSession(sessionToken, requiredRole) {
  var token = sanitizeInputText(sessionToken, 100);
  if (!token) {
    return { ok: false, message: 'Sesi login tidak ditemukan. Silakan login terlebih dahulu.' };
  }
  var rawSess = CacheService.getScriptCache().get(SESSION_CACHE_PREFIX + token);
  if (!rawSess) {
    return { ok: false, message: 'Sesi login telah berakhir. Silakan login kembali.' };
  }

  var sess = JSON.parse(rawSess);
  var snap = getCachedDatabaseSnapshot(false);
  var rows = snap.pengguna || [];
  if (rows.length === 0) {
    return { ok: false, message: 'Data pengguna tidak tersedia.' };
  }
  for (var i = 0; i < rows.length; i++) {
    var r = rows[i];
    if (String(r[COL_PENGGUNA.ID] || '').trim() === sess.idPengguna) {
      if (normalizeUserStatusCanonical(r[COL_PENGGUNA.STATUS]).toLowerCase() !== 'aktif') {
        return { ok: false, message: 'Akun Anda belum aktif atau sudah dinonaktifkan.' };
      }
      var peran = normalizeUserRoleCanonical(r[COL_PENGGUNA.PERAN]);
      var pLow = peran.toLowerCase();
      var idKelas = String(r[COL_PENGGUNA.ID_KELAS] || '').trim();
      var mapelAmpu = parseJsonArraySafe(r[COL_PENGGUNA.MAPEL_AMPU]);
      var kelasAmpu = parseJsonArraySafe(r[COL_PENGGUNA.KELAS_AMPU]);
      var penugasanMapel = parsePenugasanMapelSafe(r[COL_PENGGUNA.PENUGASAN_MAPEL], mapelAmpu, kelasAmpu);

      if (requiredRole) {
        var allowedList = Array.isArray(requiredRole)
          ? requiredRole.map(function (x) { return String(x || '').trim().toLowerCase(); })
          : [String(requiredRole).trim().toLowerCase()];
        if (allowedList.indexOf(pLow) === -1) {
          var roleText = Array.isArray(requiredRole) ? requiredRole.join(' / ') : requiredRole;
          return { ok: false, message: 'Akses ditolak: fitur ini khusus ' + roleText + '.' };
        }
      }

      // Perpanjang TTL sesi aktif
      CacheService.getScriptCache().put(SESSION_CACHE_PREFIX + token, rawSess, 21600);
      var hasWaliKelasSess = Boolean(idKelas) && (pLow === 'wali kelas' || pLow === 'admin');
      var hasGuruMapelSess = ((penugasanMapel && penugasanMapel.length > 0) || (mapelAmpu && mapelAmpu.length > 0)) && (pLow === 'guru mapel' || pLow === 'wali kelas' || pLow === 'admin');
      return {
        ok: true,
        user: {
          idPengguna: sess.idPengguna,
          nama: String(r[COL_PENGGUNA.NAMA] || '').trim(),
          peran: peran,
          isAdmin: pLow === 'admin',
          isWaliKelas: pLow === 'wali kelas',
          isGuruMapel: pLow === 'guru mapel',
          hasWaliKelas: hasWaliKelasSess,
          hasGuruMapel: hasGuruMapelSess,
          idKelas: idKelas,
          tahunAjaran: String(r[COL_PENGGUNA.TAHUN_AJARAN] || '').trim(),
          mapelAmpu: mapelAmpu,
          kelasAmpu: kelasAmpu,
          penugasanMapel: penugasanMapel
        }
      };
    }
  }

  return { ok: false, message: 'Akun pengguna tidak lagi terdaftar.' };
}

function parsePenugasanMapelSafe(rawPenugasan, fallbackMapelArr, fallbackKelasArr) {
  var list = [];
  if (Array.isArray(rawPenugasan)) {
    list = rawPenugasan;
  } else {
    var s = String(rawPenugasan === null || rawPenugasan === undefined ? '' : rawPenugasan).trim();
    if (s) {
      try {
        var parsed = JSON.parse(s);
        if (Array.isArray(parsed)) list = parsed;
      } catch (e) {}
    }
  }

  var out = [];
  for (var i = 0; i < list.length; i++) {
    var it = list[i] || {};
    var nm = sanitizeInputText(it.namaMapel || it.mapel || '', 140);
    if (!nm) continue;
    var kArr = Array.isArray(it.kelasIds) ? it.kelasIds : parseJsonArraySafe(it.kelasIds);
    var cleanK = [];
    for (var k = 0; k < kArr.length; k++) {
      var kid = sanitizeInputText(kArr[k], 40);
      if (kid && cleanK.indexOf(kid) === -1) cleanK.push(kid);
    }
    out.push({
      idMapel: sanitizeInputText(it.idMapel || '', 40),
      namaMapel: nm,
      kelasIds: cleanK
    });
  }

  if (out.length === 0 && Array.isArray(fallbackMapelArr) && fallbackMapelArr.length > 0) {
    var fbK = Array.isArray(fallbackKelasArr) ? fallbackKelasArr : [];
    for (var f = 0; f < fallbackMapelArr.length; f++) {
      var fn = sanitizeInputText(fallbackMapelArr[f], 140);
      if (fn) out.push({ idMapel: '', namaMapel: fn, kelasIds: fbK.slice() });
    }
  }
  return out;
}

function normalizePenugasanPayloadServer(rawPenugasan, fallbackMapelArr, fallbackKelasArr, defaultWaliKelasId, peran) {
  var parsed = parsePenugasanMapelSafe(rawPenugasan, fallbackMapelArr, fallbackKelasArr);
  var byMapel = {};
  var order = [];

  for (var i = 0; i < parsed.length; i++) {
    var item = parsed[i];
    var low = item.namaMapel.toLowerCase();
    if (!byMapel[low]) {
      byMapel[low] = { idMapel: item.idMapel || '', namaMapel: item.namaMapel, kelasIds: [] };
      order.push(low);
    }
    var kList = Array.isArray(item.kelasIds) ? item.kelasIds : [];
    if ((peran === 'Wali Kelas' || peran === 'Admin') && kList.length === 0 && defaultWaliKelasId) {
      kList = [defaultWaliKelasId];
    }
    for (var k = 0; k < kList.length; k++) {
      if (kList[k] && byMapel[low].kelasIds.indexOf(kList[k]) === -1) {
        byMapel[low].kelasIds.push(kList[k]);
      }
    }
  }

  var penugasanList = [];
  var mapelAmpuArr = [];
  var kelasAmpuArr = [];
  for (var o = 0; o < order.length; o++) {
    var obj = byMapel[order[o]];
    penugasanList.push(obj);
    mapelAmpuArr.push(obj.namaMapel);
    for (var c = 0; c < obj.kelasIds.length; c++) {
      if (kelasAmpuArr.indexOf(obj.kelasIds[c]) === -1) kelasAmpuArr.push(obj.kelasIds[c]);
    }
  }

  return {
    penugasanList: penugasanList,
    penugasanJson: penugasanList.length > 0 ? JSON.stringify(penugasanList) : '',
    mapelAmpuArr: mapelAmpuArr,
    mapelJson: mapelAmpuArr.length > 0 ? JSON.stringify(mapelAmpuArr) : '',
    kelasAmpuArr: kelasAmpuArr,
    kelasJson: kelasAmpuArr.length > 0 ? JSON.stringify(kelasAmpuArr) : ''
  };
}

/**
 * Daftar pengguna untuk Admin (tanpa hash sandi) + jumlah akun menunggu persetujuan
 */
function getUsersForManagement(sessionToken) {
  try {
    var auth = requireAuthSession(sessionToken, 'Admin');
    if (!auth.ok) return { status: 'error', message: auth.message, users: [], pendingCount: 0 };

    var snap = getCachedDatabaseSnapshot(false);
    var kelasMap = buildKelasMapInternal();
    var rows = snap.pengguna || [];
    var list = [];
    var pendingCount = 0;

    for (var i = 0; i < rows.length; i++) {
      var r = rows[i];
      var idU = String(r[COL_PENGGUNA.ID] || '').trim();
      if (!idU) continue;
      var idK = String(r[COL_PENGGUNA.ID_KELAS] || '').trim();
      var st = normalizeUserStatusCanonical(r[COL_PENGGUNA.STATUS]);
      if (st.toLowerCase() === 'menunggu') pendingCount += 1;

      var mAmpu = parseJsonArraySafe(r[COL_PENGGUNA.MAPEL_AMPU]);
      var kAmpu = parseJsonArraySafe(r[COL_PENGGUNA.KELAS_AMPU]);
      list.push({
        idPengguna: idU,
        namaPengguna: String(r[COL_PENGGUNA.NAMA] || '').trim(),
        peran: normalizeUserRoleCanonical(r[COL_PENGGUNA.PERAN]),
        idKelas: idK,
        namaKelas: (idK && kelasMap[idK]) ? kelasMap[idK].namaKelas : '',
        tahunAjaran: String(r[COL_PENGGUNA.TAHUN_AJARAN] || '').trim(),
        status: st,
        mapelAmpu: mAmpu,
        kelasAmpu: kAmpu,
        penugasanMapel: parsePenugasanMapelSafe(r[COL_PENGGUNA.PENUGASAN_MAPEL], mAmpu, kAmpu),
        catatanDaftar: String(r[COL_PENGGUNA.CATATAN_DAFTAR] || '').trim()
      });
    }

    list.sort(compareUsersByRoleAndClass);
    var profReqPending = 0;
    try {
      var prList = readProfileChangeRequestsInternal();
      for (var pr = 0; pr < prList.length; pr++) {
        if (prList[pr] && prList[pr].status === 'Menunggu') profReqPending += 1;
      }
    } catch (ePr) {}
    return { status: 'success', users: list, pendingCount: pendingCount + profReqPending, pendingProfileReqCount: profReqPending };
  } catch (err) {
    return { status: 'error', message: err.toString(), users: [], pendingCount: 0 };
  }
}

/**
 * Tambah atau edit pengguna (Khusus Admin) - mendukung 3 role + penugasan Mapel-Rombel
 */
function savePenggunaItem(payload) {
  var lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    ensureDatabaseReady();
    if (!payload) return { status: 'error', message: 'Data kosong.' };
    var auth = requireAuthSession(payload.sessionToken, 'Admin');
    if (!auth.ok) return { status: 'error', message: auth.message };

    var idU = sanitizeInputText(payload.idPengguna, 40);
    var nama = sanitizeInputText(payload.namaPengguna, 120);
    var peran = normalizeUserRoleCanonical(payload.peran);
    var status = normalizeUserStatusCanonical(payload.status);
    var newPass = String(payload.kataSandi || '').trim();
    var defTahun = (typeof getRaporSettings === 'function') ? (getRaporSettings().tahunAjaran || '') : '';
    var tahunAjaran = peran === 'Admin' ? '' : (sanitizeInputText(payload.tahunAjaran, 20) || defTahun);

    var idKelas = (peran === 'Wali Kelas' || peran === 'Admin') ? sanitizeInputText(payload.idKelas, 40) : '';
    var normAsg = normalizePenugasanPayloadServer(
      payload.penugasanMapel,
      parseJsonArraySafe(payload.mapelAmpu),
      parseJsonArraySafe(payload.kelasAmpu),
      idKelas,
      peran
    );

    if (!nama) return { status: 'error', message: 'Nama pengguna wajib diisi.' };
    if (peran === 'Wali Kelas' && !idKelas) {
      return { status: 'error', message: 'Wali Kelas wajib ditautkan ke satu kelas binaan.' };
    }
    if (peran === 'Guru Mapel') {
      if (normAsg.penugasanList.length === 0) {
        return { status: 'error', message: 'Guru Mapel wajib memilih minimal satu mata pelajaran.' };
      }
      for (var p = 0; p < normAsg.penugasanList.length; p++) {
        if (!normAsg.penugasanList[p].kelasIds || normAsg.penugasanList[p].kelasIds.length === 0) {
          return { status: 'error', message: 'Pilih minimal satu kelas yang diajar untuk mata pelajaran "' + normAsg.penugasanList[p].namaMapel + '".' };
        }
      }
    }

    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var sheet = ss.getSheetByName(SHEET_NAMES.PENGGUNA);
    sheet.getRange('E:E').setNumberFormat('@');

    if (idU) {
      var rows = sheet.getLastRow() > 1
        ? sheet.getRange(2, 1, sheet.getLastRow() - 1, DB_SCHEMA.DataPengguna.length).getDisplayValues()
        : [];
      for (var i = 0; i < rows.length; i++) {
        if (String(rows[i][COL_PENGGUNA.ID] || '').trim() === idU) {
          var rowNum = i + 2;
          var passToSave = newPass ? newPass : String(rows[i][COL_PENGGUNA.HASH_SANDI] || '');
          var existingCatatan = String(rows[i][COL_PENGGUNA.CATATAN_DAFTAR] || '').trim();
          var thnToSave = (payload.tahunAjaran !== undefined) ? tahunAjaran : String(rows[i][COL_PENGGUNA.TAHUN_AJARAN] || '').trim();
          sheet.getRange(rowNum, 1, 1, DB_SCHEMA.DataPengguna.length).setValues([[
            idU, nama, peran, idKelas, passToSave, status,
            normAsg.mapelJson, normAsg.kelasJson, existingCatatan, normAsg.penugasanJson, thnToSave
          ]]);
          SpreadsheetApp.flush();
          invalidateAppCaches();
          return { status: 'success', message: 'Data pengguna berhasil diperbarui.', idPengguna: idU };
        }
      }
      return { status: 'error', message: 'Pengguna tidak ditemukan.' };
    } else {
      if (!newPass || newPass.length < 4) {
        return { status: 'error', message: 'Kata sandi minimal 4 karakter untuk pengguna baru.' };
      }
      var newId = generateNextSeqId(sheet, COL_PENGGUNA.ID, 'USR');
      sheet.appendRow([
        newId, nama, peran, idKelas, newPass, status,
        normAsg.mapelJson, normAsg.kelasJson, 'Dibuat Admin ' + nowJakartaStr(), normAsg.penugasanJson, tahunAjaran
      ]);
      SpreadsheetApp.flush();
      invalidateAppCaches();
      return { status: 'success', message: 'Pengguna baru berhasil ditambahkan.', idPengguna: newId };
    }
  } catch (err) {
    return { status: 'error', message: err.toString() };
  } finally {
    lock.releaseLock();
  }
}

/**
 * Pendaftaran Akun Mandiri dari Halaman Login (Status Menunggu Persetujuan Admin)
 */
function registerPublicAccount(payload) {
  var lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    ensureDatabaseReady();
    if (!payload) return { status: 'error', message: 'Data pendaftaran kosong.' };

    var settings = (typeof getRaporSettings === 'function') ? getRaporSettings() : {};
    if (settings.pendaftaranTerbuka === false) {
      return { status: 'error', message: 'Pendaftaran akun mandiri sedang ditutup oleh Admin sekolah.' };
    }

    var rawPeran = String(payload.peran || '').trim().toLowerCase();
    if (rawPeran !== 'wali kelas' && rawPeran !== 'guru mapel') {
      return { status: 'error', message: 'Pendaftaran mandiri hanya tersedia untuk peran Wali Kelas atau Guru Mapel.' };
    }
    var peran = (rawPeran === 'guru mapel') ? 'Guru Mapel' : 'Wali Kelas';
    var nama = sanitizeInputText(payload.namaPengguna, 120);
    var kataSandi = String(payload.kataSandi || '').trim();
    var tahunAjaran = sanitizeInputText(payload.tahunAjaran, 20) || settings.tahunAjaran || '2025/2026';

    if (!nama || nama.length < 3) {
      return { status: 'error', message: 'Nama lengkap wajib diisi minimal 3 karakter.' };
    }
    if (!kataSandi || kataSandi.length < 4) {
      return { status: 'error', message: 'Kata sandi minimal 4 karakter.' };
    }

    var idKelas = '';
    var kelasMap = buildKelasMapInternal();
    if (peran === 'Wali Kelas') {
      idKelas = sanitizeInputText(payload.idKelas, 40);
      if (!idKelas || !kelasMap[idKelas] || kelasMap[idKelas].status.toLowerCase() !== 'aktif') {
        return { status: 'error', message: 'Pilih kelas binaan yang aktif terlebih dahulu.' };
      }
    }

    var normAsg = normalizePenugasanPayloadServer(
      payload.penugasanMapel,
      parseJsonArraySafe(payload.mapelAmpu),
      parseJsonArraySafe(payload.kelasAmpu),
      idKelas,
      peran
    );

    if (peran === 'Guru Mapel') {
      if (normAsg.penugasanList.length === 0) {
        return { status: 'error', message: 'Pilih minimal satu mata pelajaran yang Anda ampu.' };
      }
      for (var p = 0; p < normAsg.penugasanList.length; p++) {
        if (!normAsg.penugasanList[p].kelasIds || normAsg.penugasanList[p].kelasIds.length === 0) {
          return { status: 'error', message: 'Pilih minimal satu kelas yang diajar untuk mata pelajaran "' + normAsg.penugasanList[p].namaMapel + '".' };
        }
      }
    }

    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var sheet = ss.getSheetByName(SHEET_NAMES.PENGGUNA);
    var rows = sheet.getLastRow() > 1
      ? sheet.getRange(2, 1, sheet.getLastRow() - 1, DB_SCHEMA.DataPengguna.length).getDisplayValues()
      : [];

    var namaLow = nama.toLowerCase();
    for (var i = 0; i < rows.length; i++) {
      var rNama = String(rows[i][COL_PENGGUNA.NAMA] || '').trim().toLowerCase();
      var rStatus = normalizeUserStatusCanonical(rows[i][COL_PENGGUNA.STATUS]).toLowerCase();
      var rTahun = String(rows[i][COL_PENGGUNA.TAHUN_AJARAN] || '').trim() || (settings.tahunAjaran || '');
      if (rNama === namaLow && rTahun === tahunAjaran && (rStatus === 'aktif' || rStatus === 'menunggu')) {
        return {
          status: 'error',
          message: rStatus === 'menunggu'
            ? 'Nama ini sudah terdaftar pada Tahun Ajaran ' + tahunAjaran + ' dan sedang menunggu persetujuan Admin.'
            : 'Nama pengguna ini sudah memiliki akun aktif pada Tahun Ajaran ' + tahunAjaran + '.'
        };
      }
    }

    sheet.getRange('E:E').setNumberFormat('@');
    var newId = generateNextSeqId(sheet, COL_PENGGUNA.ID, 'USR');
    var catText = 'TP ' + tahunAjaran + ' (' + nowJakartaStr() + ')';
    sheet.appendRow([
      newId,
      nama,
      peran,
      idKelas,
      kataSandi,
      'Menunggu',
      normAsg.mapelJson,
      normAsg.kelasJson,
      catText,
      normAsg.penugasanJson,
      tahunAjaran
    ]);

    SpreadsheetApp.flush();
    invalidateAppCaches();

    return {
      status: 'success',
      message: 'Pendaftaran untuk Tahun Ajaran ' + tahunAjaran + ' berhasil dikirim! Akun menunggu persetujuan Admin.',
      idPengguna: newId
    };
  } catch (err) {
    return { status: 'error', message: 'Gagal memproses pendaftaran: ' + err.toString() };
  } finally {
    lock.releaseLock();
  }
}

/**
 * Persetujuan atau Penolakan Pendaftaran Akun Baru (Khusus Admin)
 */
function approveOrRejectUser(payload) {
  var lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    ensureDatabaseReady();
    if (!payload) return { status: 'error', message: 'Data kosong.' };
    var auth = requireAuthSession(payload.sessionToken, 'Admin');
    if (!auth.ok) return { status: 'error', message: auth.message };

    var idU = sanitizeInputText(payload.idPengguna, 40);
    var act = sanitizeInputText(payload.action, 20).toLowerCase();
    if (!idU || ['approve', 'reject', 'reject_delete'].indexOf(act) === -1) {
      return { status: 'error', message: 'Parameter persetujuan tidak valid.' };
    }

    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var sheetUser = ss.getSheetByName(SHEET_NAMES.PENGGUNA);
    if (!sheetUser || sheetUser.getLastRow() <= 1) {
      return { status: 'error', message: 'Data pengguna kosong.' };
    }

    var rows = sheetUser.getRange(2, 1, sheetUser.getLastRow() - 1, DB_SCHEMA.DataPengguna.length).getDisplayValues();
    for (var i = 0; i < rows.length; i++) {
      if (String(rows[i][COL_PENGGUNA.ID] || '').trim() === idU) {
        var rowNum = i + 2;
        var nama = String(rows[i][COL_PENGGUNA.NAMA] || '').trim();
        var peran = normalizeUserRoleCanonical(rows[i][COL_PENGGUNA.PERAN]);
        var idKelas = String(rows[i][COL_PENGGUNA.ID_KELAS] || '').trim();

        if (act === 'reject_delete') {
          sheetUser.deleteRow(rowNum);
          SpreadsheetApp.flush();
          invalidateAppCaches();
          return { status: 'success', message: 'Permintaan akun "' + nama + '" ditolak dan dihapus.' };
        }

        if (act === 'reject') {
          sheetUser.getRange(rowNum, COL_PENGGUNA.STATUS + 1).setValue('Ditolak');
          SpreadsheetApp.flush();
          invalidateAppCaches();
          return { status: 'success', message: 'Permintaan akun "' + nama + '" ditandai Ditolak.' };
        }

        // act === 'approve'
        sheetUser.getRange(rowNum, COL_PENGGUNA.STATUS + 1).setValue('Aktif');

        // Jika Wali Kelas dan NamaWaliKelas pada DataKelas masih kosong, sinkronkan otomatis
        if (peran === 'Wali Kelas' && idKelas) {
          var sheetKelas = ss.getSheetByName(SHEET_NAMES.KELAS);
          if (sheetKelas && sheetKelas.getLastRow() > 1) {
            var kRows = sheetKelas.getRange(2, 1, sheetKelas.getLastRow() - 1, DB_SCHEMA.DataKelas.length).getDisplayValues();
            for (var k = 0; k < kRows.length; k++) {
              if (String(kRows[k][COL_KELAS.ID] || '').trim() === idKelas) {
                if (!String(kRows[k][COL_KELAS.WALI_KELAS] || '').trim()) {
                  sheetKelas.getRange(k + 2, COL_KELAS.WALI_KELAS + 1).setValue(nama);
                }
                break;
              }
            }
          }
        }

        SpreadsheetApp.flush();
        invalidateAppCaches();
        return { status: 'success', message: 'Akun "' + nama + '" (' + peran + ') telah disetujui dan sekarang aktif.' };
      }
    }
    return { status: 'error', message: 'Pengguna tidak ditemukan.' };
  } catch (err) {
    return { status: 'error', message: err.toString() };
  } finally {
    lock.releaseLock();
  }
}

/**
 * Reset kata sandi pengguna (Khusus Admin)
 */
function resetUserPassword(payload) {
  var lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    ensureDatabaseReady();
    if (!payload) return { status: 'error', message: 'Data kosong.' };
    var auth = requireAuthSession(payload.sessionToken, 'Admin');
    if (!auth.ok) return { status: 'error', message: auth.message };

    var idU = sanitizeInputText(payload.idPengguna, 40);
    var newPass = String(payload.newPassword || '').trim();
    if (!idU || newPass.length < 4) {
      return { status: 'error', message: 'Kata sandi baru minimal 4 karakter.' };
    }

    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var sheet = ss.getSheetByName(SHEET_NAMES.PENGGUNA);
    if (!sheet || sheet.getLastRow() <= 1) return { status: 'error', message: 'Data pengguna kosong.' };

    sheet.getRange('E:E').setNumberFormat('@');
    var rows = sheet.getRange(2, 1, sheet.getLastRow() - 1, 1).getDisplayValues();
    for (var i = 0; i < rows.length; i++) {
      if (String(rows[i][0] || '').trim() === idU) {
        sheet.getRange(i + 2, COL_PENGGUNA.HASH_SANDI + 1).setValue(newPass);
        SpreadsheetApp.flush();
        invalidateAppCaches();
        return { status: 'success', message: 'Kata sandi berhasil diperbarui.' };
      }
    }
    return { status: 'error', message: 'Pengguna tidak ditemukan.' };
  } catch (err) {
    return { status: 'error', message: err.toString() };
  } finally {
    lock.releaseLock();
  }
}

/**
 * Menghapus pengguna dari DataPengguna (Khusus Admin, anti-hapus akun sendiri)
 */
function deletePenggunaItem(payload) {
  var lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    ensureDatabaseReady();
    if (!payload) return { status: 'error', message: 'Data kosong.' };
    var auth = requireAuthSession(payload.sessionToken, 'Admin');
    if (!auth.ok) return { status: 'error', message: auth.message };

    var idU = sanitizeInputText(payload.idPengguna, 40);
    if (!idU) return { status: 'error', message: 'ID Pengguna tidak valid.' };
    if (idU === auth.user.idPengguna) {
      return { status: 'error', message: 'Tidak dapat menghapus akun Anda sendiri yang sedang aktif login.' };
    }

    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var sheet = ss.getSheetByName(SHEET_NAMES.PENGGUNA);
    if (!sheet || sheet.getLastRow() <= 1) return { status: 'error', message: 'Data pengguna kosong.' };

    var rows = sheet.getRange(2, 1, sheet.getLastRow() - 1, DB_SCHEMA.DataPengguna.length).getDisplayValues();
    for (var i = rows.length - 1; i >= 0; i--) {
      if (String(rows[i][COL_PENGGUNA.ID] || '').trim() === idU) {
        var nama = String(rows[i][COL_PENGGUNA.NAMA] || '').trim();
        sheet.deleteRow(i + 2);
        SpreadsheetApp.flush();
        invalidateAppCaches();
        return { status: 'success', message: 'Akun pengguna "' + nama + '" berhasil dihapus.' };
      }
    }
    return { status: 'error', message: 'Pengguna tidak ditemukan.' };
  } catch (err) {
    return { status: 'error', message: err.toString() };
  } finally {
    lock.releaseLock();
  }
}

/**
 * Mengambil branding & daftar pengguna publik sekaligus dalam 1 trip (mempercepat halaman Login awal)
 */
function getLoginBootstrap() {
  try {
    var settings = (typeof getRaporSettings === 'function') ? getRaporSettings() : {};
    var rawCover = String((settings && settings.loginCoverUrl) ? settings.loginCoverUrl : '').trim();
    if (rawCover && typeof fetchImageDataUriCached === 'function') {
      var m = rawCover.match(/\/file\/d\/([a-zA-Z0-9_-]+)/) ||
        rawCover.match(/[?&]id=([a-zA-Z0-9_-]+)/) ||
        rawCover.match(/lh3\.googleusercontent\.com\/d\/([a-zA-Z0-9_-]+)/);
      if (m && m[1]) {
        var driveId = m[1];
        var cacheKey = 'ROS_COVER_URI_' + driveId + '_w960';
        var fetched = fetchImageDataUriCached('https://lh3.googleusercontent.com/d/' + driveId + '=w960', cacheKey);
        if (!fetched || String(fetched).indexOf('data:image/') !== 0) {
          fetched = fetchImageDataUriCached('https://drive.google.com/thumbnail?id=' + driveId + '&sz=w960', cacheKey);
        }
        if (fetched && String(fetched).indexOf('data:image/') === 0 && fetched.length <= 220000) {
          settings.loginCoverDataUri = fetched;
        }
      }
    }

    var snap = getCachedDatabaseSnapshot(false);
    var publicKelas = [];
    var kRows = snap.kelas || [];
    for (var k = 0; k < kRows.length; k++) {
      var kr = kRows[k];
      var idK = String(kr[COL_KELAS.ID] || '').trim();
      var namaK = String(kr[COL_KELAS.NAMA] || '').trim();
      var stK = String(kr[COL_KELAS.STATUS] || 'Aktif').trim().toLowerCase();
      if (idK && namaK && stK === 'aktif') {
        var jenjang = String(kr[COL_KELAS.JENJANG] || '').trim() || extractJenjangNum(namaK) || '1';
        publicKelas.push({
          idKelas: idK,
          namaKelas: namaK,
          jenjang: jenjang,
          fase: tentukanFaseOtomatis(jenjang)
        });
      }
    }
    publicKelas.sort(function (a, b) {
      if (a.jenjang !== b.jenjang) return parseInt(a.jenjang, 10) - parseInt(b.jenjang, 10);
      return a.namaKelas.localeCompare(b.namaKelas, 'id', { numeric: true, sensitivity: 'base' });
    });

    var publicMapel = [];
    var mRows = snap.mapel || [];
    for (var mp = 0; mp < mRows.length; mp++) {
      var mr = mRows[mp];
      var idM = String(mr[COL_MAPEL.ID] || '').trim();
      var namaM = String(mr[COL_MAPEL.NAMA] || '').trim();
      var stM = String(mr[COL_MAPEL.STATUS] || 'Aktif').trim().toLowerCase();
      if (idM && namaM && stM === 'aktif') {
        publicMapel.push({
          idMapel: idM,
          urutan: parseInt(mr[COL_MAPEL.URUTAN], 10) || (mp + 1),
          kelompok: String(mr[COL_MAPEL.KELOMPOK] || 'Muatan Nasional').trim(),
          namaMapel: namaM
        });
      }
    }
    publicMapel.sort(function (a, b) { return a.urutan - b.urutan; });

    return {
      settings: settings,
      users: getPublicUserList(),
      publicKelas: publicKelas,
      publicMapel: publicMapel,
      cacheVersion: getServerCacheVersion()
    };
  } catch (err) {
    Logger.log('Error getLoginBootstrap: ' + err.toString());
    return { settings: {}, users: [], publicKelas: [], publicMapel: [], cacheVersion: '' };
  }
}

/**
 * Ganti kata sandi mandiri oleh pengguna yang sedang login
 */
function changeOwnPassword(payload) {
  var lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    ensureDatabaseReady();
    if (!payload) return { status: 'error', message: 'Data kosong.' };
    var auth = requireAuthSession(payload.sessionToken);
    if (!auth.ok) return { status: 'error', message: auth.message };

    var oldPass = String(payload.oldPassword || '').trim();
    var newPass = String(payload.newPassword || '').trim();
    if (!oldPass) return { status: 'error', message: 'Masukkan kata sandi lama terlebih dahulu.' };
    if (newPass.length < 4) return { status: 'error', message: 'Kata sandi baru minimal 4 karakter.' };

    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var sheet = ss.getSheetByName(SHEET_NAMES.PENGGUNA);
    if (!sheet || sheet.getLastRow() <= 1) return { status: 'error', message: 'Data pengguna kosong.' };

    sheet.getRange('E:E').setNumberFormat('@');
    var rows = sheet.getRange(2, 1, sheet.getLastRow() - 1, DB_SCHEMA.DataPengguna.length).getDisplayValues();
    for (var i = 0; i < rows.length; i++) {
      if (String(rows[i][COL_PENGGUNA.ID] || '').trim() === auth.user.idPengguna) {
        var stored = String(rows[i][COL_PENGGUNA.HASH_SANDI] || '').trim();
        if (!verifyPasswordHash(oldPass, stored)) {
          return { status: 'error', message: 'Kata sandi lama tidak cocok.' };
        }
        sheet.getRange(i + 2, COL_PENGGUNA.HASH_SANDI + 1).setValue(newPass);
        SpreadsheetApp.flush();
        invalidateAppCaches();
        return { status: 'success', message: 'Kata sandi Anda berhasil diperbarui.' };
      }
    }
    return { status: 'error', message: 'Akun Anda tidak ditemukan.' };
  } catch (err) {
    return { status: 'error', message: err.toString() };
  } finally {
    lock.releaseLock();
  }
}

/**
 * Nonaktifkan semua akun non-Admin pada Tahun Ajaran tertentu (Khusus Admin saat transisi tahun baru)
 */
function archiveUsersByTahunAjaran(payload) {
  var lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    ensureDatabaseReady();
    if (!payload) return { status: 'error', message: 'Data kosong.' };
    var auth = requireAuthSession(payload.sessionToken, 'Admin');
    if (!auth.ok) return { status: 'error', message: auth.message };

    var targetTahun = sanitizeInputText(payload.tahunAjaran, 20);
    if (!targetTahun) return { status: 'error', message: 'Pilih Tahun Ajaran yang ingin dinonaktifkan.' };

    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var sheet = ss.getSheetByName(SHEET_NAMES.PENGGUNA);
    if (!sheet || sheet.getLastRow() <= 1) return { status: 'error', message: 'Data pengguna kosong.' };

    var rows = sheet.getRange(2, 1, sheet.getLastRow() - 1, DB_SCHEMA.DataPengguna.length).getDisplayValues();
    var updates = {};
    var count = 0;
    for (var i = 0; i < rows.length; i++) {
      var r = rows[i];
      var peran = normalizeUserRoleCanonical(r[COL_PENGGUNA.PERAN]);
      var st = normalizeUserStatusCanonical(r[COL_PENGGUNA.STATUS]);
      var thn = String(r[COL_PENGGUNA.TAHUN_AJARAN] || '').trim();
      if (peran !== 'Admin' && thn === targetTahun && st === 'Aktif') {
        var nextRow = r.slice();
        while (nextRow.length < DB_SCHEMA.DataPengguna.length) nextRow.push('');
        nextRow[COL_PENGGUNA.STATUS] = 'Nonaktif';
        updates[String(i + 2)] = nextRow;
        count += 1;
      }
    }
    if (count > 0) {
      batchUpdateSheetRowsFast(sheet, updates, DB_SCHEMA.DataPengguna.length);
      SpreadsheetApp.flush();
      invalidateAppCaches();
    }
    return {
      status: 'success',
      count: count,
      message: count > 0
        ? (count + ' akun guru Tahun Ajaran ' + targetTahun + ' berhasil dinonaktifkan.')
        : ('Tidak ada akun aktif non-Admin pada Tahun Ajaran ' + targetTahun + '.')
    };
  } catch (err) {
    return { status: 'error', message: err.toString() };
  } finally {
    lock.releaseLock();
  }
}

// ============================================================================
// PENGATURAN MANDIRI GURU (WALI KELAS & GURU MAPEL) + APPROVAL ADMIN
// ============================================================================
var PROFILE_CHANGE_REQ_PROP_KEY = 'ROS_PROFILE_CHANGE_REQ_V1';

function readProfileChangeRequestsInternal() {
  try {
    var raw = PropertiesService.getScriptProperties().getProperty(PROFILE_CHANGE_REQ_PROP_KEY);
    var arr = raw ? JSON.parse(raw) : [];
    return Array.isArray(arr) ? arr : [];
  } catch (e) {
    return [];
  }
}

function saveProfileChangeRequestsInternal(arr) {
  var safe = Array.isArray(arr) ? arr.slice(-150) : [];
  PropertiesService.getScriptProperties().setProperty(PROFILE_CHANGE_REQ_PROP_KEY, JSON.stringify(safe));
}

function updateOwnAccountNameServer(payload) {
  var lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    ensureDatabaseReady();
    payload = payload || {};
    var auth = requireAuthSession(payload.sessionToken);
    if (!auth.ok) return { status: 'error', message: auth.message };
    var nextNama = sanitizeInputText(payload.nama, 120);
    if (!nextNama || nextNama.length < 3) {
      return { status: 'error', message: 'Nama lengkap minimal 3 karakter.' };
    }
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var sheet = ss.getSheetByName(SHEET_NAMES.PENGGUNA);
    if (!sheet || sheet.getLastRow() <= 1) return { status: 'error', message: 'Data pengguna kosong.' };
    var rows = sheet.getRange(2, 1, sheet.getLastRow() - 1, DB_SCHEMA.DataPengguna.length).getDisplayValues();
    var found = false;
    var waliKlsId = '';
    for (var i = 0; i < rows.length; i++) {
      if (String(rows[i][COL_PENGGUNA.ID] || '').trim() === auth.user.idPengguna) {
        found = true;
        waliKlsId = String(rows[i][COL_PENGGUNA.ID_KELAS] || '').trim();
        sheet.getRange(i + 2, COL_PENGGUNA.NAMA + 1).setValue(nextNama);
        break;
      }
    }
    if (!found) {
      return { status: 'error', message: 'Akun Anda tidak ditemukan.' };
    }
    if (waliKlsId) {
      var kSheet = ss.getSheetByName(SHEET_NAMES.KELAS);
      if (kSheet && kSheet.getLastRow() > 1) {
        var kRows = kSheet.getRange(2, 1, kSheet.getLastRow() - 1, DB_SCHEMA.DataKelas.length).getDisplayValues();
        for (var k = 0; k < kRows.length; k++) {
          if (String(kRows[k][COL_KELAS.ID] || '').trim() === waliKlsId) {
            kSheet.getRange(k + 2, COL_KELAS.WALI_KELAS + 1).setValue(nextNama);
            break;
          }
        }
      }
    }
    SpreadsheetApp.flush();
    invalidateAppCaches();
    return { status: 'success', nama: nextNama, message: 'Nama akun berhasil diperbarui.' };
  } catch (err) {
    return { status: 'error', message: err.toString() };
  } finally {
    lock.releaseLock();
  }
}

function submitProfileChangeRequestServer(payload) {
  var lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    ensureDatabaseReady();
    payload = payload || {};
    var auth = requireAuthSession(payload.sessionToken);
    if (!auth.ok) return { status: 'error', message: auth.message };
    if (auth.user.isAdmin) {
      return { status: 'error', message: 'Admin dapat mengubah penugasan langsung di Pengaturan & Master.' };
    }

    var reqIdKelas = auth.user.hasWaliKelas ? sanitizeInputText(payload.requestedIdKelas, 40) : '';
    var rawPen = Array.isArray(payload.requestedPenugasanMapel) ? payload.requestedPenugasanMapel : [];
    var cleanPen = [];
    for (var i = 0; i < rawPen.length; i++) {
      var it = rawPen[i] || {};
      var nm = sanitizeInputText(it.namaMapel, 120);
      var kIds = Array.isArray(it.kelasIds) ? it.kelasIds.map(function (x) { return sanitizeInputText(x, 40); }).filter(Boolean) : [];
      if (nm && kIds.length > 0) {
        cleanPen.push({
          idMapel: sanitizeInputText(it.idMapel, 40),
          namaMapel: nm,
          kelasIds: kIds
        });
      }
    }
    var alasan = sanitizeInputText(payload.alasan, 400);
    if (!reqIdKelas && cleanPen.length === 0) {
      return { status: 'error', message: 'Pilih minimal satu perubahan kelas binaan atau mata pelajaran & kelas yang diajukan.' };
    }

    var kelasMap = buildKelasMapInternal();
    var allReqs = readProfileChangeRequestsInternal();
    // Gantikan pengajuan Menunggu sebelumnya dari user yang sama agar antrean rapi
    allReqs = allReqs.filter(function (rq) {
      return !(rq && String(rq.idPengguna || '') === auth.user.idPengguna && rq.status === 'Menunggu');
    });

    var nowStr = nowJakartaStr();
    var reqId = 'REQ-' + Utilities.formatDate(new Date(), 'Asia/Makassar', 'yyyyMMddHHmmss') + '-' + Math.floor(Math.random() * 90 + 10);
    var mapelNames = cleanPen.map(function (p) { return p.namaMapel; });
    var kelasLabels = [];
    var seenKls = {};
    cleanPen.forEach(function (p) {
      (p.kelasIds || []).forEach(function (kid) {
        if (!seenKls[kid]) {
          seenKls[kid] = true;
          kelasLabels.push((kelasMap[kid] && kelasMap[kid].namaKelas) ? ('Kls ' + kelasMap[kid].namaKelas) : kid);
        }
      });
    });

    var reqObj = {
      idRequest: reqId,
      createdAt: nowStr,
      idPengguna: auth.user.idPengguna,
      namaPengguna: auth.user.nama,
      peran: auth.user.peran,
      currentIdKelas: auth.user.idKelas || '',
      currentNamaKelas: auth.user.namaKelas || '',
      requestedIdKelas: reqIdKelas,
      requestedNamaKelas: (reqIdKelas && kelasMap[reqIdKelas]) ? kelasMap[reqIdKelas].namaKelas : '',
      requestedPenugasanMapel: cleanPen,
      requestedMapelNames: mapelNames,
      requestedKelasLabels: kelasLabels,
      alasan: alasan,
      status: 'Menunggu',
      catatanAdmin: '',
      reviewedAt: ''
    };
    allReqs.push(reqObj);
    saveProfileChangeRequestsInternal(allReqs);
    return {
      status: 'success',
      request: reqObj,
      message: 'Pengajuan perubahan berhasil dikirim dan menunggu persetujuan Admin.'
    };
  } catch (err) {
    return { status: 'error', message: err.toString() };
  } finally {
    lock.releaseLock();
  }
}

function getProfileChangeRequestsServer(payload) {
  try {
    ensureDatabaseReady();
    payload = payload || {};
    var auth = requireAuthSession(payload.sessionToken);
    if (!auth.ok) return { status: 'error', message: auth.message };
    var allReqs = readProfileChangeRequestsInternal();
    var items = auth.user.isAdmin
      ? allReqs.slice().reverse()
      : allReqs.filter(function (rq) { return rq && String(rq.idPengguna || '') === auth.user.idPengguna; }).reverse();
    return { status: 'success', items: items };
  } catch (err) {
    return { status: 'error', message: err.toString() };
  }
}

function reviewProfileChangeRequestAdminServer(payload) {
  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    ensureDatabaseReady();
    payload = payload || {};
    var auth = requireAuthSession(payload.sessionToken, 'Admin');
    if (!auth.ok) return { status: 'error', message: auth.message };

    var idReq = sanitizeInputText(payload.idRequest, 60);
    var decision = sanitizeInputText(payload.decision, 20).toLowerCase();
    var catatan = sanitizeInputText(payload.catatanAdmin, 300);
    if (!idReq || (decision !== 'approve' && decision !== 'reject')) {
      return { status: 'error', message: 'Parameter persetujuan tidak valid.' };
    }

    var allReqs = readProfileChangeRequestsInternal();
    var target = null;
    for (var i = 0; i < allReqs.length; i++) {
      if (allReqs[i] && allReqs[i].idRequest === idReq) {
        target = allReqs[i];
        break;
      }
    }
    if (!target) return { status: 'error', message: 'Pengajuan tidak ditemukan.' };
    if (target.status !== 'Menunggu') {
      return { status: 'error', message: 'Pengajuan ini sudah diproses sebelumnya.' };
    }

    if (decision === 'approve') {
      var ss = SpreadsheetApp.getActiveSpreadsheet();
      var uSheet = ss.getSheetByName(SHEET_NAMES.PENGGUNA);
      if (!uSheet || uSheet.getLastRow() <= 1) return { status: 'error', message: 'Data pengguna tidak tersedia.' };
      var uRows = uSheet.getRange(2, 1, uSheet.getLastRow() - 1, DB_SCHEMA.DataPengguna.length).getDisplayValues();
      var found = false;
      for (var u = 0; u < uRows.length; u++) {
        if (String(uRows[u][COL_PENGGUNA.ID] || '').trim() === String(target.idPengguna || '').trim()) {
          found = true;
          var nextRow = uRows[u].slice();
          while (nextRow.length < DB_SCHEMA.DataPengguna.length) nextRow.push('');
          if (target.requestedIdKelas) {
            nextRow[COL_PENGGUNA.ID_KELAS] = target.requestedIdKelas;
          }
          var penList = Array.isArray(target.requestedPenugasanMapel) ? target.requestedPenugasanMapel : [];
          if (penList.length > 0) {
            var mpNames = [];
            var klsIds = [];
            var seenK = {};
            for (var p = 0; p < penList.length; p++) {
              if (penList[p].namaMapel && mpNames.indexOf(penList[p].namaMapel) === -1) mpNames.push(penList[p].namaMapel);
              (penList[p].kelasIds || []).forEach(function (kid) {
                if (kid && !seenK[kid]) { seenK[kid] = true; klsIds.push(kid); }
              });
            }
            nextRow[COL_PENGGUNA.MAPEL_AMPU] = JSON.stringify(mpNames);
            nextRow[COL_PENGGUNA.KELAS_AMPU] = JSON.stringify(klsIds);
            nextRow[COL_PENGGUNA.PENUGASAN_MAPEL] = JSON.stringify(penList);
          }
          uSheet.getRange(u + 2, 1, 1, DB_SCHEMA.DataPengguna.length).setValues([nextRow]);
          if (target.requestedIdKelas) {
            var kSheet = ss.getSheetByName(SHEET_NAMES.KELAS);
            if (kSheet && kSheet.getLastRow() > 1) {
              var kRows = kSheet.getRange(2, 1, kSheet.getLastRow() - 1, DB_SCHEMA.DataKelas.length).getDisplayValues();
              for (var kk = 0; kk < kRows.length; kk++) {
                if (String(kRows[kk][COL_KELAS.ID] || '').trim() === target.requestedIdKelas) {
                  kSheet.getRange(kk + 2, COL_KELAS.WALI_KELAS + 1).setValue(String(nextRow[COL_PENGGUNA.NAMA] || target.namaPengguna));
                  break;
                }
              }
            }
          }
          break;
        }
      }
      if (!found) return { status: 'error', message: 'Akun guru tidak ditemukan di database.' };
      SpreadsheetApp.flush();
      invalidateAppCaches();
      target.status = 'Disetujui';
    } else {
      target.status = 'Ditolak';
    }

    target.catatanAdmin = catatan;
    target.reviewedAt = nowJakartaStr();
    saveProfileChangeRequestsInternal(allReqs);
    return {
      status: 'success',
      message: decision === 'approve'
        ? 'Pengajuan perubahan disetujui & akun guru langsung diperbarui.'
        : 'Pengajuan perubahan ditolak.',
      request: target
    };
  } catch (err) {
    return { status: 'error', message: err.toString() };
  } finally {
    lock.releaseLock();
  }
}
