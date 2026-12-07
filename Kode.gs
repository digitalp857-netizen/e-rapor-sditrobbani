/**
 * ============================================================================
 * RAPOR OUTSTANDING STUDENT PROFILE - SDIT ROBBANI
 * File: Kode.gs (Web App Router, Cache Engine, Helper Umum & Security Utils)
 * ============================================================================
 */

var APP_CACHE_PROP_KEY = 'RAPOR_OS_CACHE_VER';
var APP_SETTINGS_PROP_KEY = 'RAPOR_OUTSTANDING_SETTINGS';

/**
 * Entry point Web App Google Apps Script
 */
function doGet(e) {
  try {
    var tpl = HtmlService.createTemplateFromFile('index');
    var ssrJson = '';
    var ssrLogo = '';
    var ssrCover = '';
    try {
      ssrJson = getSsrPublicBootstrapJson();
      var parsed = ssrJson ? JSON.parse(ssrJson) : {};
      var normUrl = function (u) {
        if (typeof normalizeDriveImageUrl === 'function') return normalizeDriveImageUrl(u, 1200);
        var s = String(u || '').trim();
        var m = s.match(/\/file\/d\/([a-zA-Z0-9_-]+)/) || s.match(/[?&]id=([a-zA-Z0-9_-]+)/);
        return (m && m[1]) ? ('https://lh3.googleusercontent.com/d/' + m[1] + '=w1200') : s;
      };
      if (parsed.logoHeaderUrl) ssrLogo = normUrl(parsed.logoHeaderUrl);
      if (parsed.loginCoverUrl) ssrCover = normUrl(parsed.loginCoverUrl);
    } catch (eSsr) {}
    tpl.ssrPublicBootstrapJson = ssrJson;
    tpl.ssrPreloadLogoUrl = ssrLogo;
    tpl.ssrPreloadCoverUrl = ssrCover;
    return tpl.evaluate()
      .setTitle('Raporin.id - SDIT Robbani')
      .addMetaTag('viewport', 'width=device-width, initial-scale=1.0')
      .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
  } catch (err) {
    Logger.log('Error doGet: ' + err.toString());
    return HtmlService.createHtmlOutput(
      '<div style="font-family:sans-serif;padding:24px;color:#991b1b;background:#fee2e2;border-radius:12px;margin:20px;">' +
        '<h3 style="margin:0 0 8px 0;">Gagal Memuat Aplikasi</h3>' +
        '<p style="margin:0;font-size:13px;">' + escapeHtmlServer(err.toString()) + '</p>' +
      '</div>'
    );
  }
}

/**
 * Menyertakan file HTML modular ke dalam index.html
 */
function include(filename) {
  try {
    return HtmlService.createHtmlOutputFromFile(filename).getContent();
  } catch (err) {
    Logger.log('Error include(' + filename + '): ' + err.toString());
    return '<!-- Error memuat komponen: ' + filename + ' -->';
  }
}

/**
 * Menu cepat di bilah Google Sheets
 */
function onOpen() {
  try {
    var ui = SpreadsheetApp.getUi();
    ui.createMenu('Raporin.id')
      .addItem('Setup / Validasi Skema Database', 'menuSetupDatabase')
      .addToUi();
  } catch (e) {
    Logger.log('Notice onOpen: ' + e.toString());
  }
}

function menuSetupDatabase() {
  try {
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var res = (typeof setupDatabase === 'function')
      ? setupDatabase()
      : { status: 'error', message: 'Fungsi setupDatabase belum tersedia.' };

    if (res && res.status === 'success') {
      ss.toast('Skema database Rapor Outstanding berhasil disiapkan.', 'Sukses', 5);
    } else {
      ss.toast('Gagal: ' + (res ? res.message : 'Kesalahan tidak diketahui'), 'Peringatan', 6);
    }
  } catch (err) {
    SpreadsheetApp.getActiveSpreadsheet().toast('Kesalahan: ' + err.toString(), 'Error', 6);
  }
}

/**
 * ============================================================================
 * CACHE VERSIONING (APPS SCRIPT CACHESERVICE)
 * ============================================================================
 */
var _MEM_SNAPSHOT_CACHE = null;
var _MEM_SHEET_CACHE = {};

function getAppCacheVersion() {
  try {
    var cache = CacheService.getScriptCache();
    var ver = cache.get(APP_CACHE_PROP_KEY);
    if (ver) return ver;
    var props = PropertiesService.getScriptProperties();
    ver = props.getProperty(APP_CACHE_PROP_KEY);
    if (!ver) {
      ver = '1';
      props.setProperty(APP_CACHE_PROP_KEY, ver);
    }
    cache.put(APP_CACHE_PROP_KEY, ver, 21600);
    return ver;
  } catch (e) {
    return '1';
  }
}

function getServerCacheVersion() {
  return getAppCacheVersion();
}

function invalidateAppCaches() {
  _MEM_SNAPSHOT_CACHE = null;
  _MEM_SHEET_CACHE = {};
  try {
    var props = PropertiesService.getScriptProperties();
    var current = parseInt(props.getProperty(APP_CACHE_PROP_KEY) || '1', 10);
    var nextVer = String((isNaN(current) ? 1 : current) + 1);
    props.setProperty(APP_CACHE_PROP_KEY, nextVer);
    CacheService.getScriptCache().put(APP_CACHE_PROP_KEY, nextVer, 21600);
    return nextVer;
  } catch (e) {
    return String(new Date().getTime());
  }
}

function readSheetValuesFast(ss, sheetName, colCount) {
  var sheet = ss.getSheetByName(sheetName);
  if (!sheet || sheet.getLastRow() <= 1) return [];
  return sheet.getRange(2, 1, sheet.getLastRow() - 1, colCount).getDisplayValues();
}

/**
 * Cache pembacaan per sheet (in-memory + CacheService chunked) untuk mempercepat SAS, Akademik, PD, QA & Dashboard
 */
function readSheetCachedFast(ss, sheetName, colCount, forceRefresh) {
  var ver = getAppCacheVersion();
  if (!forceRefresh && _MEM_SHEET_CACHE[ver] && _MEM_SHEET_CACHE[ver][sheetName]) {
    return _MEM_SHEET_CACHE[ver][sheetName];
  }
  var cache = CacheService.getScriptCache();
  var metaKey = 'ROS_SH_V5_v' + ver + '_' + sheetName + '_M';
  if (!forceRefresh) {
    try {
      var metaRaw = cache.get(metaKey);
      if (metaRaw) {
        var meta = JSON.parse(metaRaw);
        if (meta && meta.chunks === 0) {
          if (!_MEM_SHEET_CACHE[ver]) _MEM_SHEET_CACHE[ver] = {};
          _MEM_SHEET_CACHE[ver][sheetName] = [];
          return [];
        }
        if (meta && meta.chunks > 0) {
          var keys = [];
          for (var c = 0; c < meta.chunks; c++) {
            keys.push('ROS_SH_V5_v' + ver + '_' + sheetName + '_C' + c);
          }
          var fetched = cache.getAll(keys);
          var joined = '';
          var complete = true;
          for (var k = 0; k < keys.length; k++) {
            if (!fetched[keys[k]]) { complete = false; break; }
            joined += fetched[keys[k]];
          }
          if (complete && joined) {
            var parsed = JSON.parse(joined);
            if (!_MEM_SHEET_CACHE[ver]) _MEM_SHEET_CACHE[ver] = {};
            _MEM_SHEET_CACHE[ver][sheetName] = parsed;
            return parsed;
          }
        }
      }
    } catch (e) {}
  }

  var rows = readSheetValuesFast(ss || SpreadsheetApp.getActiveSpreadsheet(), sheetName, colCount);
  if (!_MEM_SHEET_CACHE[ver]) _MEM_SHEET_CACHE[ver] = {};
  _MEM_SHEET_CACHE[ver][sheetName] = rows;

  try {
    if (rows.length === 0) {
      cache.put(metaKey, JSON.stringify({ chunks: 0 }), 21600);
    } else {
      var jsonStr = JSON.stringify(rows);
      var chunkSize = 85000;
      var numChunks = Math.ceil(jsonStr.length / chunkSize);
      if (numChunks <= 6) {
        var toPut = {};
        toPut[metaKey] = JSON.stringify({ chunks: numChunks });
        for (var i = 0; i < numChunks; i++) {
          toPut['ROS_SH_V5_v' + ver + '_' + sheetName + '_C' + i] = jsonStr.substring(i * chunkSize, (i + 1) * chunkSize);
        }
        cache.putAll(toPut, 21600);
      }
    }
  } catch (e2) {}

  return rows;
}

/**
 * Menggabungkan pembaruan baris berurutan menjadi batch setValues untuk mengurangi panggilan API Google Sheets
 */
function batchUpdateSheetRowsFast(sheet, rowMapByRowNum, colCount, startColOpt) {
  if (!sheet || !rowMapByRowNum) return;
  var rowNums = Object.keys(rowMapByRowNum).map(function (k) { return parseInt(k, 10); }).filter(function (n) { return !isNaN(n) && n >= 2; });
  if (rowNums.length === 0) return;
  rowNums.sort(function (a, b) { return a - b; });
  var startCol = startColOpt || 1;
  var runStart = rowNums[0];
  var runRows = [rowMapByRowNum[String(runStart)]];
  for (var i = 1; i < rowNums.length; i++) {
    var rn = rowNums[i];
    if (rn === rowNums[i - 1] + 1) {
      runRows.push(rowMapByRowNum[String(rn)]);
    } else {
      sheet.getRange(runStart, startCol, runRows.length, colCount).setValues(runRows);
      runStart = rn;
      runRows = [rowMapByRowNum[String(rn)]];
    }
  }
  sheet.getRange(runStart, startCol, runRows.length, colCount).setValues(runRows);
}

/**
 * Cek apakah periode (TahunAjaran|Semester) atau modul sedang dikunci Admin bagi user non-Admin
 */
function isPeriodLockedForUser(user, tahunAjaran, semester, moduleKey) {
  if (user && user.isAdmin) return false;
  try {
    var settings = (typeof getRaporSettings === 'function') ? getRaporSettings() : {};
    var locked = Array.isArray(settings.lockedPeriods) ? settings.lockedPeriods : [];
    var key = String(tahunAjaran || '').trim() + '|' + (String(semester || '').trim().toLowerCase() === 'genap' ? 'Genap' : 'Ganjil');
    if (locked.indexOf(key) !== -1) return true;
    var ku = (settings && settings.kontrolUnduhan) ? settings.kontrolUnduhan : null;
    if (moduleKey && ku && ku.masterAktif !== false) {
      var m = String(moduleKey || '').toLowerCase();
      if (m === 'bulanan' && ku.kunciEditBulanan) return true;
      if (m === 'sas' && ku.kunciEditSas) return true;
      if (m === 'pd' && ku.kunciEditPd) return true;
      if (m === 'qa' && ku.kunciEditQa) return true;
      if (m === 'outstanding' && ku.kunciEditOutstanding) return true;
    }
    return false;
  } catch (e) {
    return false;
  }
}

/**
 * Cek apakah aksi cetak / PDF / Excel diizinkan oleh Admin pada Kontrol Unduhan
 */
function isDownloadActionAllowedServer(user, actionType) {
  if (user && user.isAdmin) return true;
  try {
    var settings = (typeof getRaporSettings === 'function') ? getRaporSettings() : {};
    var ku = (settings && settings.kontrolUnduhan) ? settings.kontrolUnduhan : null;
    if (!ku || ku.masterAktif === false) return true;
    var act = String(actionType || '').toLowerCase();
    if (act === 'cetak' || act === 'print') return ku.izinkanCetakGuru !== false;
    if (act === 'pdf') return ku.izinkanPdfGuru !== false;
    if (act === 'excel') return ku.izinkanExcelGuru !== false;
    return true;
  } catch (e) {
    return true;
  }
}

/**
 * Snapshot seluruh data sheet di CacheService (terikat getAppCacheVersion + chunking 85KB)
 * Mengurangi waktu baca dari 2-4 detik menjadi <150ms.
 */
function getCachedDatabaseSnapshot(forceRefresh) {
  var ver = getAppCacheVersion();
  if (!forceRefresh && _MEM_SNAPSHOT_CACHE && _MEM_SNAPSHOT_CACHE.ver === ver) {
    return _MEM_SNAPSHOT_CACHE.data;
  }

  var cache = CacheService.getScriptCache();
  var metaKey = 'ROS_SNAP_V3_v' + ver + '_META';
  if (!forceRefresh) {
    try {
      var metaRaw = cache.get(metaKey);
      if (metaRaw) {
        var meta = JSON.parse(metaRaw);
        if (meta && meta.chunks > 0) {
          var keys = [];
          for (var c = 0; c < meta.chunks; c++) {
            keys.push('ROS_SNAP_V3_v' + ver + '_C' + c);
          }
          var fetched = cache.getAll(keys);
          var joined = '';
          var complete = true;
          for (var k = 0; k < keys.length; k++) {
            if (!fetched[keys[k]]) { complete = false; break; }
            joined += fetched[keys[k]];
          }
          if (complete && joined) {
            var parsed = JSON.parse(joined);
            _MEM_SNAPSHOT_CACHE = { ver: ver, data: parsed };
            return parsed;
          }
        }
      }
    } catch (e) {
      Logger.log('Cache read fallback: ' + e.toString());
    }
  }

  ensureDatabaseReady();
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var snap = {
    ver: ver,
    pengguna: readSheetValuesFast(ss, SHEET_NAMES.PENGGUNA, DB_SCHEMA.DataPengguna.length),
    kelas: readSheetValuesFast(ss, SHEET_NAMES.KELAS, DB_SCHEMA.DataKelas.length),
    siswa: readSheetValuesFast(ss, SHEET_NAMES.SISWA, DB_SCHEMA.DataSiswa.length),
    program: readSheetValuesFast(ss, SHEET_NAMES.PROGRAM, DB_SCHEMA.MasterProgram.length),
    template: readSheetValuesFast(ss, SHEET_NAMES.TEMPLATE, DB_SCHEMA.TemplateCatatan.length),
    nilai: readSheetValuesFast(ss, SHEET_NAMES.NILAI, DB_SCHEMA.NilaiRapor.length),
    mapel: readSheetValuesFast(ss, SHEET_NAMES.MAPEL, DB_SCHEMA.MasterMapel.length)
  };

  _MEM_SNAPSHOT_CACHE = { ver: ver, data: snap };

  try {
    var jsonStr = JSON.stringify(snap);
    var chunkSize = 85000;
    var numChunks = Math.ceil(jsonStr.length / chunkSize);
    if (numChunks <= 12) {
      var toPut = {};
      toPut[metaKey] = JSON.stringify({ chunks: numChunks });
      for (var i = 0; i < numChunks; i++) {
        toPut['ROS_SNAP_V3_v' + ver + '_C' + i] = jsonStr.substring(i * chunkSize, (i + 1) * chunkSize);
      }
      cache.putAll(toPut, 21600);
    }
  } catch (e2) {
    Logger.log('Cache put warning: ' + e2.toString());
  }

  return snap;
}

/**
 * ============================================================================
 * HELPER WAKTU, SANITASI & KONVERSI KELAS/FASE
 * ============================================================================
 */
function nowJakartaStr() {
  return Utilities.formatDate(new Date(), 'Asia/Jakarta', 'yyyy-MM-dd HH:mm:ss');
}

function currentMonthKeyJakarta() {
  return Utilities.formatDate(new Date(), 'Asia/Jakarta', 'yyyyMM');
}

function sanitizeInputText(val, maxLen) {
  var s = String(val === null || val === undefined ? '' : val).trim();
  if (maxLen && s.length > maxLen) {
    s = s.substring(0, maxLen);
  }
  return s;
}

function parseJsonArraySafe(raw) {
  if (Array.isArray(raw)) {
    return raw.map(function (x) { return String(x || '').trim(); }).filter(Boolean);
  }
  var s = String(raw === null || raw === undefined ? '' : raw).trim();
  if (!s) return [];
  try {
    var parsed = JSON.parse(s);
    if (Array.isArray(parsed)) {
      return parsed.map(function (x) { return String(x || '').trim(); }).filter(Boolean);
    }
  } catch (e) {}
  return s.split(',').map(function (x) { return String(x || '').trim(); }).filter(Boolean);
}

function parseJsonSafeServer(raw, fallback) {
  if (raw === null || raw === undefined || raw === '') return fallback;
  if (typeof raw === 'object') return raw;
  try {
    var parsed = JSON.parse(String(raw));
    return (parsed === null || parsed === undefined) ? fallback : parsed;
  } catch (e) {
    return fallback;
  }
}

function escapeHtmlServer(str) {
  return String(str === null || str === undefined ? '' : str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * Mengubah teks nama menjadi Kapitalisasi Awal Kata (Title Case)
 * Contoh: "AHMAD BARRA KAMIL" -> "Ahmad Barra Kamil", "AL-GHAZALI" -> "Al-Ghazali"
 */
function formatNamaTitleCase(name) {
  var raw = String(name === null || name === undefined ? '' : name).trim().replace(/\s+/g, ' ');
  if (!raw) return '';
  return raw.split(' ').map(function (word) {
    return word.split('-').map(function (part) {
      if (!part) return '';
      return part.charAt(0).toUpperCase() + part.slice(1).toLowerCase();
    }).join('-');
  }).join(' ');
}

/**
 * Mengubah tautan Google Drive (file/d/ID, open?id=ID, uc?id=ID) ke format gambar langsung Web App
 */
function normalizeDriveImageUrl(rawUrl) {
  var u = String(rawUrl === null || rawUrl === undefined ? '' : rawUrl).trim();
  if (!u) return '';
  if (u.indexOf('data:image/') === 0) return u;
  var m = u.match(/\/file\/d\/([a-zA-Z0-9_-]+)/) ||
    u.match(/[?&]id=([a-zA-Z0-9_-]+)/) ||
    u.match(/lh3\.googleusercontent\.com\/d\/([a-zA-Z0-9_-]+)/);
  if (m && m[1]) {
    return 'https://lh3.googleusercontent.com/d/' + m[1];
  }
  return u;
}

/**
 * Ekstrak angka jenjang 1-6 dari teks kelas (misal "1 A", "Kelas 3", "III B")
 */
function extractJenjangNum(kelasStr) {
  if (!kelasStr) return '';
  var s = String(kelasStr).trim().toUpperCase();
  var digitMatch = s.match(/([1-6])/);
  if (digitMatch) return digitMatch[1];
  if (/^VI(\b|\s|\()/i.test(s)) return '6';
  if (/^IV(\b|\s|\()/i.test(s)) return '4';
  if (/^V(\b|\s|\()/i.test(s)) return '5';
  if (/^III(\b|\s|\()/i.test(s)) return '3';
  if (/^II(\b|\s|\()/i.test(s)) return '2';
  if (/^I(\b|\s|\()/i.test(s)) return '1';
  return '';
}

/**
 * Hitung Fase otomatis dari Jenjang atau Nama Kelas:
 * Kelas 1-2 -> A, Kelas 3-4 -> B, Kelas 5-6 -> C
 */
function tentukanFaseOtomatis(jenjangOrKelas) {
  var num = parseInt(extractJenjangNum(jenjangOrKelas), 10);
  if (isNaN(num)) return 'A';
  if (num >= 5) return 'C';
  if (num >= 3) return 'B';
  return 'A';
}

/**
 * Format tampilan kelas formal pada rapor cetak:
 * "1" / "1 A" -> "I (Satu)" atau "I (Satu) A" jika rombel lebih dari satu / ditulis
 */
function formatKelasFormalRapor(namaKelas, jenjang) {
  var gradeNames = {
    '1': 'I (Satu)',
    '2': 'II (Dua)',
    '3': 'III (Tiga)',
    '4': 'IV (Empat)',
    '5': 'V (Lima)',
    '6': 'VI (Enam)'
  };
  var num = String(jenjang || '').trim() || extractJenjangNum(namaKelas);
  if (!num || !gradeNames[num]) return String(namaKelas || '-').trim() || '-';

  var raw = String(namaKelas || '').trim().toUpperCase();
  var cleaned = raw.replace(/^KELAS\s*/i, '').trim();
  var rombelMatch = cleaned.match(/[1-6]\s*([A-Z])$/) ||
    cleaned.match(/^(?:VI|IV|V|III|II|I)(?:\s*\([^)]+\))?\s*([A-Z])$/);
  var rombel = rombelMatch ? rombelMatch[1] : '';
  return rombel ? (gradeNames[num] + ' ' + rombel) : gradeNames[num];
}

/**
 * ============================================================================
 * PENOMORAN KODE UNIK OTOMATIS (PREFIX-YYYYMM-XXX, MAX + 1, LOCKSERVICE)
 * ============================================================================
 */
function generateNextSeqId(sheet, colIndex, prefix, existingRowsOptional) {
  var ym = currentMonthKeyJakarta();
  var basePrefix = prefix + '-' + ym + '-';
  var maxNum = 0;

  var rows = existingRowsOptional;
  if (!rows && sheet && sheet.getLastRow() > 1) {
    rows = sheet.getRange(2, colIndex + 1, sheet.getLastRow() - 1, 1).getDisplayValues();
  }

  if (rows && rows.length > 0) {
    var colReadIdx = existingRowsOptional ? colIndex : 0;
    for (var i = 0; i < rows.length; i++) {
      var val = String(rows[i][colReadIdx] || '').trim();
      if (val.indexOf(basePrefix) === 0) {
        var suffix = val.substring(basePrefix.length);
        var n = parseInt(suffix, 10);
        if (!isNaN(n) && n > maxNum) {
          maxNum = n;
        }
      }
    }
  }

  var nextNum = maxNum + 1;
  var padded = ('000' + nextNum).slice(-3);
  if (nextNum >= 1000) padded = String(nextNum);
  return basePrefix + padded;
}

/**
 * Generator ID berurutan dalam satu batch tanpa membaca ulang sheet berkali-kali
 */
function createBatchIdAllocator(sheet, colIndex, prefix) {
  var ym = currentMonthKeyJakarta();
  var basePrefix = prefix + '-' + ym + '-';
  var maxNum = 0;
  if (sheet && sheet.getLastRow() > 1) {
    var rows = sheet.getRange(2, colIndex + 1, sheet.getLastRow() - 1, 1).getDisplayValues();
    for (var i = 0; i < rows.length; i++) {
      var val = String(rows[i][0] || '').trim();
      if (val.indexOf(basePrefix) === 0) {
        var n = parseInt(val.substring(basePrefix.length), 10);
        if (!isNaN(n) && n > maxNum) maxNum = n;
      }
    }
  }
  return function () {
    maxNum += 1;
    var padded = ('000' + maxNum).slice(-3);
    if (maxNum >= 1000) padded = String(maxNum);
    return basePrefix + padded;
  };
}

/**
 * ============================================================================
 * HASHING KATA SANDI (SHA-256 + SALT)
 * ============================================================================
 */
function sha256Hex(str) {
  var digest = Utilities.computeDigest(
    Utilities.DigestAlgorithm.SHA_256,
    String(str || ''),
    Utilities.Charset.UTF_8
  );
  var hex = [];
  for (var i = 0; i < digest.length; i++) {
    var v = (digest[i] + 256) % 256;
    var h = v.toString(16);
    if (h.length === 1) h = '0' + h;
    hex.push(h);
  }
  return hex.join('');
}

function hashPasswordWithSalt(plainPassword) {
  var salt = Utilities.getUuid().replace(/-/g, '').substring(0, 16);
  var hash = sha256Hex(salt + ':' + String(plainPassword || ''));
  return salt + '$' + hash;
}

function verifyPasswordHash(plainPassword, storedHash) {
  var stored = String(storedHash || '').trim();
  var plain = String(plainPassword === null || plainPassword === undefined ? '' : plainPassword).trim();
  if (!stored || !plain) return false;

  // Kompatibel mundur: jika masih berbentuk salt$sha256hex (64 hex char), verifikasi hash
  var parts = stored.split('$');
  if (parts.length === 2 && parts[0] && /^[0-9a-f]{64}$/i.test(parts[1])) {
    var actualHash = sha256Hex(parts[0] + ':' + plain);
    return actualHash === parts[1];
  }

  // Pencocokan teks biasa (sesuai isi kolom sandi di Google Sheets)
  return plain === stored;
}

/**
 * ============================================================================
 * AMBIL LOGO SEBAGAI DATA URI UNTUK PDF SERVER (CACHEABLE, TANPA DRIVEAPP)
 * ============================================================================
 */
function fetchImageDataUriCached(url, cacheKey) {
  if (!url) return '';
  if (String(url).indexOf('data:image/') === 0) return url;
  try {
    var cache = CacheService.getScriptCache();
    var cached = cache.get(cacheKey);
    if (cached) return cached;

    var resp = UrlFetchApp.fetch(url, { muteHttpExceptions: true });
    if (resp.getResponseCode() === 200) {
      var blob = resp.getBlob();
      var contentType = blob.getContentType() || 'image/png';
      var b64 = Utilities.base64Encode(blob.getBytes());
      var dataUri = 'data:' + contentType + ';base64,' + b64;
      if (dataUri.length < 90000) {
        cache.put(cacheKey, dataUri, 21600);
      }
      return dataUri;
    }
  } catch (e) {
    Logger.log('fetchImageDataUriCached error: ' + e.toString());
  }
  return url;
}

/**
 * Menentukan Tahun Ajaran & Semester berjalan otomatis berdasarkan tanggal sistem
 * Juli-Desember -> YYYY/(YYYY+1) Ganjil; Januari-Juni -> (YYYY-1)/YYYY Genap
 */
function getCurrentAcademicPeriod() {
  var now = new Date();
  var yr = now.getFullYear();
  var mo = now.getMonth() + 1;
  if (mo >= 7) {
    return { tahunAjaran: yr + '/' + (yr + 1), semester: 'Ganjil' };
  }
  return { tahunAjaran: (yr - 1) + '/' + yr, semester: 'Genap' };
}

/**
 * Normalisasi teks pencarian server-side (tahan huruf besar/kecil, apostrof, tanda baca, & spasi)
 */
function normalizeSearchTextServer(str) {
  return String(str === null || str === undefined ? '' : str)
    .toLowerCase()
    .replace(/['’`´".,\-\/()\[\]]+/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function matchesNormalizedSearchServer(fields, query) {
  var q = normalizeSearchTextServer(query);
  if (!q) return true;
  var hay = Array.isArray(fields)
    ? fields.map(function (f) { return normalizeSearchTextServer(f); }).join(' ')
    : normalizeSearchTextServer(fields);
  if (!hay) return false;
  if (hay.indexOf(q) !== -1) return true;
  var hayNoSpace = hay.replace(/\s+/g, '');
  var qNoSpace = q.replace(/\s+/g, '');
  if (qNoSpace && hayNoSpace.indexOf(qNoSpace) !== -1) return true;
  var tokens = q.split(' ').filter(Boolean);
  if (tokens.length > 1) {
    for (var i = 0; i < tokens.length; i++) {
      if (hay.indexOf(tokens[i]) === -1 && hayNoSpace.indexOf(tokens[i]) === -1) return false;
    }
    return true;
  }
  return false;
}

/**
 * Data publik non-sensitif yang disuntikkan ke HTML awal (SSR) tanpa menyertakan kredensial pengguna
 */
function getSsrPublicBootstrapJson() {
  try {
    var set = (typeof getRaporSettings === 'function') ? getRaporSettings() : {};
    var pub = {
      namaAplikasi: (set.namaAplikasi && set.namaAplikasi !== 'E-Rapor Terpadu') ? set.namaAplikasi : 'Raporin.id',
      namaSekolah: set.namaSekolah || 'SDIT Robbani',
      logoHeaderUrl: set.logoHeaderUrl || '',
      logoSidebarUrl: set.logoSidebarUrl || '',
      loginCoverUrl: set.loginCoverUrl || '',
      footerAplikasi: set.footerAplikasi || '',
      tahunAjaran: set.tahunAjaran || '2025/2026',
      semester: set.semester || 'Ganjil',
      daftarTahunAjaran: Array.isArray(set.daftarTahunAjaran) ? set.daftarTahunAjaran : ['2025/2026', '2026/2027'],
      pendaftaranTerbuka: set.pendaftaranTerbuka !== false,
      tampilkanMenuBulanan: Boolean(set.tampilkanMenuBulanan),
      tampilkanKopAnalisis: set.tampilkanKopAnalisis !== false,
      cacheVersion: getServerCacheVersion()
    };
    return JSON.stringify(pub);
  } catch (e) {
    return '{}';
  }
}
