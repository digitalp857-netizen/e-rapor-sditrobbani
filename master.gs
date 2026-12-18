/**
 * ============================================================================
 * RAPOR OUTSTANDING STUDENT PROFILE - SDIT ROBBANI
 * File: master.gs (Pengaturan Rapor, Kelas, Siswa, Program Indikator & Template)
 * ============================================================================
 */

/**
 * ============================================================================
 * 1. PENGATURAN RAPOR & IDENTITAS SEKOLAH
 * ============================================================================
 */
function getDefaultAturanNilaiServer() {
  return {
    tkSukarMax: 0.30,
    tkSedangMax: 0.70,
    defaultBobotLm: 50,
    defaultKkm: 80,
    defaultJumlahLm: 2,
    defaultJumlahSoalSas: 20,
    predikatA: 90,
    predikatB: 80,
    predikatC: 70,
    qaBatasTuntas: 1.80,
    qaBatasBaik: 1.60,
    levelLabels: {
      '1': 'Mulai Berkembang',
      '2': 'Sudah Berkembang',
      '3': 'Berkembang Sesuai Harapan',
      '4': 'Sangat Berkembang'
    },
    desk1Prefix: 'Ananda menunjukkan penguasaan yang baik dalam',
    desk2Prefix: 'Ananda perlu penguatan dalam'
  };
}

function getDefaultTargetProgramBulananServer() {
  return {
    numerasiMaxPerPekan: { '1': 10, '2': 15, '3': 20, '4': 30, '5': 30, '6': 30 },
    literasiTarget: {
      '1': { jumlah: 4, keterangan: 'Membaca minimal 4 judul buku cerita sederhana bersama orang tua' },
      '2': { jumlah: 4, keterangan: 'Membaca minimal 4 judul buku cerita sederhana bersama orang tua' },
      '3': { jumlah: 1, keterangan: 'Membaca minimal 1 buku yang berhalaman minimal 40 halaman' },
      '4': { jumlah: 1, keterangan: 'Membaca minimal 1 buku yang berhalaman minimal 40 halaman' },
      '5': { jumlah: 1, keterangan: 'Membaca minimal 1 buku yang berhalaman minimal 50 halaman' },
      '6': { jumlah: 1, keterangan: 'Membaca minimal 1 buku yang berhalaman minimal 50 halaman' }
    },
    myProjectTema: 'Green Today, Better Tomorrow'
  };
}

function normalizeTargetProgramBulananServer(srcTp, defTp) {
  var src = (srcTp && typeof srcTp === 'object') ? srcTp : {};
  var def = defTp || getDefaultTargetProgramBulananServer();
  var numOut = {};
  var srcNum = (src.numerasiMaxPerPekan && typeof src.numerasiMaxPerPekan === 'object') ? src.numerasiMaxPerPekan : {};
  for (var j = 1; j <= 6; j++) {
    var k = String(j);
    var v = parseInt(srcNum[k], 10);
    numOut[k] = (!isNaN(v) && v >= 1 && v <= 200) ? v : def.numerasiMaxPerPekan[k];
  }
  var litOut = {};
  var srcLit = (src.literasiTarget && typeof src.literasiTarget === 'object') ? src.literasiTarget : {};
  for (var lj = 1; lj <= 6; lj++) {
    var lk = String(lj);
    var legacyGrp = lj <= 2 ? '1-2' : (lj <= 4 ? '3-4' : '5-6');
    var sObj = (srcLit[lk] && typeof srcLit[lk] === 'object')
      ? srcLit[lk]
      : ((srcLit[legacyGrp] && typeof srcLit[legacyGrp] === 'object') ? srcLit[legacyGrp] : {});
    var dObj = def.literasiTarget[lk] || { jumlah: 1, keterangan: '' };
    var jml = parseInt(sObj.jumlah, 10);
    litOut[lk] = {
      jumlah: (!isNaN(jml) && jml >= 1 && jml <= 50) ? jml : dObj.jumlah,
      keterangan: sanitizeInputText(sObj.keterangan || dObj.keterangan, 220) || dObj.keterangan
    };
  }
  return {
    numerasiMaxPerPekan: numOut,
    literasiTarget: litOut,
    myProjectTema: sanitizeInputText(src.myProjectTema || def.myProjectTema, 160) || def.myProjectTema
  };
}

function getDefaultAturanBulananServer() {
  return {
    hariEfektifDefault: 20,
    batasKehadiranMin: 90,
    batasAlphaMaks: 3,
    targetProgram: getDefaultTargetProgramBulananServer(),
    sections: {
      kehadiran: true,
      sikap: true,
      fisik: true,
      literasi: true,
      qa: true,
      catatan: true
    }
  };
}

function normalizeMasterPdSettingsServer(pPd, defPd) {
  var src = (pPd && typeof pPd === 'object') ? pPd : {};
  var baseIcb = (Array.isArray(src.materiIcb) && src.materiIcb.length > 0) ? src.materiIcb : defPd.materiIcb;
  var srcByJ = (src.materiIcbByJenjang && typeof src.materiIcbByJenjang === 'object') ? src.materiIcbByJenjang : {};
  var icbByJ = {};
  for (var j = 1; j <= 6; j++) {
    var k = String(j);
    var arrJ = Array.isArray(srcByJ[k]) ? srcByJ[k].map(function (x) { return String(x || '').trim(); }).filter(Boolean) : [];
    icbByJ[k] = arrJ.length > 0 ? arrJ : baseIcb.slice();
  }
  var srcEks = (Array.isArray(src.daftarEkskul) && src.daftarEkskul.length > 0) ? src.daftarEkskul : defPd.daftarEkskul;
  var normEks = [];
  for (var e = 0; e < srcEks.length; e++) {
    var ex = srcEks[e] || {};
    var nm = String(ex.nama || '').trim();
    if (!nm) continue;
    var baseK = String(ex.keterampilan || ex.faseA || ex.faseB || ex.faseC || '').trim();
    normEks.push({
      nama: nm,
      keterampilan: baseK,
      faseA: String(ex.faseA || baseK || '').trim(),
      faseB: String(ex.faseB || baseK || '').trim(),
      faseC: String(ex.faseC || baseK || '').trim()
    });
  }
  return {
    materiIcb: baseIcb,
    materiIcbByJenjang: icbByJ,
    keterampilanPramuka: src.keterampilanPramuka || defPd.keterampilanPramuka,
    daftarEkskul: normEks.length > 0 ? normEks : defPd.daftarEkskul
  };
}

function getNamaSekolahRaporServer(set) {
  if (!set || typeof set !== 'object') return 'SDIT Robbani';
  var r = String(set.namaSekolahRapor || '').trim();
  return r || String(set.namaSekolah || '').trim() || 'SDIT Robbani';
}

function getDefaultMasterPdServer() {
  var baseIcb = (typeof buildDefaultIcbMateri === 'function') ? buildDefaultIcbMateri() : [
    'Aqidah (Allah Maha Melihat, Rasulullah teladanku, syaitan adalah musuh yang nyata)',
    'Akhlak (berbakti kepada orang tua, berpakaian Islami, dan berkata jujur)',
    'Fiqih (thaharah, sholat, dan memotong kuku sesuai sunnah)',
    'SKI (keteladanan Abu Bakar As-Shiddiq, Umar bin Khattab, Utsman bin Affan, dan Sayyidah Aisyah RA)',
    'Doa kesembuhan dan kesehatan',
    'Doa menghadapi kesedihan, kemalasan, banyak hutang dan penindasan, dan doa syukur',
    'Doa selamat dunia akhirat'
  ];
  var icbByJ = {};
  for (var j = 1; j <= 6; j++) icbByJ[String(j)] = baseIcb.slice();
  var rawEks = (typeof buildDefaultEkskulMaster === 'function') ? buildDefaultEkskulMaster() : [];
  var normEks = rawEks.map(function (ex) {
    var baseK = String((ex && ex.keterampilan) || '').trim();
    return {
      nama: String((ex && ex.nama) || '').trim(),
      keterampilan: baseK,
      faseA: String((ex && ex.faseA) || baseK).trim(),
      faseB: String((ex && ex.faseB) || baseK).trim(),
      faseC: String((ex && ex.faseC) || baseK).trim()
    };
  });
  return {
    materiIcb: baseIcb,
    materiIcbByJenjang: icbByJ,
    keterampilanPramuka: (typeof DEFAULT_PRAMUKA_KETERAMPILAN !== 'undefined')
      ? DEFAULT_PRAMUKA_KETERAMPILAN
      : 'Sandi Kotak, Sandi Morse, Semaphore, Simpul, Pionering, Baris Berbaris.',
    daftarEkskul: normEks
  };
}

function getDefaultQaAspekMetaServer() {
  if (typeof QA_ASPEK_META !== 'undefined' && Array.isArray(QA_ASPEK_META)) {
    return QA_ASPEK_META.map(function (a) {
      return { noAspek: a.noAspek, kodeAspek: a.kodeAspek, namaAspek: a.namaAspek, ketPendek: a.ketPendek, color: a.color };
    });
  }
  return [];
}

function getDefaultKontrolUnduhanServer() {
  return {
    masterAktif: true,
    izinkanCetakGuru: true,
    izinkanPdfGuru: true,
    izinkanExcelGuru: true,
    kunciEditBulanan: false,
    kunciEditSas: false,
    kunciEditPd: false,
    kunciEditQa: false,
    kunciEditOutstanding: false
  };
}

function getDefaultTemplateCatatanWaliServer() {
  return [
    'Ananda menunjukkan kedisiplinan, adab, dan semangat belajar yang sangat baik bulan ini.',
    'Ananda aktif mengikuti pembelajaran dan konsisten dalam pembiasaan ibadah harian.',
    'Ananda perlu pendampingan dan motivasi lebih dalam menjaga kehadiran serta ketepatan waktu.',
    'Ananda menunjukkan perkembangan positif dalam kemandirian dan kerja sama bersama teman.',
    'Ananda perlu penguatan tambahan pada penguasaan materi harian dan ketelitian mengerjakan tugas.',
    'Mohon sinergi orang tua untuk memantau pembiasaan shalat berjamaah dan membaca buku di rumah.'
  ];
}

function getDefaultJudulDokumenServer() {
  return {
    hasilBelajar: 'LAPORAN HASIL BELAJAR',
    pd: 'PENGEMBANGAN DIRI, KEPRIBADIAN, KETIDAKHADIRAN & KESEHATAN',
    qa1: 'LAPORAN QUALITY ASSURANCE (QA 1)',
    qa2: 'GRAFIK CAPAIAN QUALITY ASSURANCE (QA 2)',
    outstanding: 'OUTSTANDING STUDENT PROFILE'
  };
}

function normalizeTahunAjaranListServer(rawList, activeTahun) {
  var def = ['2025/2026', '2026/2027', '2027/2028'];
  var src = Array.isArray(rawList) ? rawList : parseJsonArraySafe(rawList);
  var out = [];
  for (var i = 0; i < src.length; i++) {
    var t = sanitizeInputText(src[i], 20);
    if (t && out.indexOf(t) === -1) out.push(t);
  }
  if (out.length === 0) out = def.slice();
  if (activeTahun && out.indexOf(activeTahun) === -1) out.unshift(activeTahun);
  return out;
}

function normalizeBulanArrServer(rawList, defArr) {
  var src = Array.isArray(rawList) ? rawList : parseJsonArraySafe(rawList);
  var out = [];
  for (var i = 0; i < 5; i++) {
    var b = sanitizeInputText(src[i] || '', 20);
    out.push(b || defArr[i]);
  }
  return out;
}

function getRaporSettings() {
  var defAturan = getDefaultAturanNilaiServer();
  var defBulanan = getDefaultAturanBulananServer();
  var defPd = getDefaultMasterPdServer();
  var defQaAspek = getDefaultQaAspekMetaServer();
  var defKontrol = getDefaultKontrolUnduhanServer();
  var defTplWali = getDefaultTemplateCatatanWaliServer();
  var defJudulDok = getDefaultJudulDokumenServer();
  var defGanjil = ['Juli', 'Agt', 'Sept', 'Okt', 'Nov'];
  var defGenap = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei'];
  try {
    ensureDatabaseReady();
    var props = PropertiesService.getScriptProperties();
    var raw = props.getProperty(APP_SETTINGS_PROP_KEY);
    if (raw) {
      var parsed = JSON.parse(raw);
      var thnAktif = parsed.tahunAjaran || '2025/2026';
      var pAt = (parsed.aturanNilai && typeof parsed.aturanNilai === 'object') ? parsed.aturanNilai : {};
      var pBul = (parsed.aturanBulanan && typeof parsed.aturanBulanan === 'object') ? parsed.aturanBulanan : {};
      var pBulSec = (pBul.sections && typeof pBul.sections === 'object') ? pBul.sections : {};
      var pLvl = (pAt.levelLabels && typeof pAt.levelLabels === 'object') ? pAt.levelLabels : {};
      var pPd = (parsed.masterPdDefault && typeof parsed.masterPdDefault === 'object') ? parsed.masterPdDefault : {};
      var pQa = (Array.isArray(parsed.qaAspekMeta) && parsed.qaAspekMeta.length === 8) ? parsed.qaAspekMeta : defQaAspek;
      var pKu = (parsed.kontrolUnduhan && typeof parsed.kontrolUnduhan === 'object') ? parsed.kontrolUnduhan : {};
      var pJd = (parsed.judulDokumen && typeof parsed.judulDokumen === 'object') ? parsed.judulDokumen : {};
      var pTplW = Array.isArray(parsed.templateCatatanWali) ? parsed.templateCatatanWali.filter(Boolean) : [];
      var rawAppName = String(parsed.namaAplikasi || '').trim();
      var normAppName = (!rawAppName || rawAppName === 'E-Rapor Terpadu') ? 'Raporin.id' : rawAppName;
      var rawFooterApp = String(parsed.footerAplikasi || (normAppName + ' \u2014 ' + (parsed.namaSekolah || 'SDIT Robbani'))).replace(/^(\s*(\u00A9|&copy;|©)\s*\d{4}\s*)+/i, '').trim();
      if (/^E-Rapor Terpadu\b/i.test(rawFooterApp)) rawFooterApp = rawFooterApp.replace(/^E-Rapor Terpadu\b/i, 'Raporin.id');
      return {
        namaAplikasi: normAppName,
        namaSekolah: parsed.namaSekolah || 'SDIT Robbani',
        namaSekolahRapor: sanitizeInputText(parsed.namaSekolahRapor || '', 160),
        alamatSekolah: parsed.alamatSekolah || 'Jl. Mentaos Raya, Komplek Buana Mentaos Asri, Kota Banjarbaru',
        namaKepalaSekolah: parsed.namaKepalaSekolah || 'Zulkarnaen, S.Pd.',
        nipKepalaSekolah: parsed.nipKepalaSekolah || '',
        tempatTitimangsa: parsed.tempatTitimangsa || 'Banjarbaru',
        tanggalRapor: parsed.tanggalRapor || '23 Desember 2025',
        tanggalLaporanBulanan: parsed.tanggalLaporanBulanan || '',
        tahunAjaran: thnAktif,
        semester: parsed.semester || 'Ganjil',
        ukuranKertas: parsed.ukuranKertas || 'F4',
        judulRapor: parsed.judulRapor || 'OUTSTANDING STUDENT PROFILE',
        footerAplikasi: rawFooterApp,
        daftarTahunAjaran: normalizeTahunAjaranListServer(parsed.daftarTahunAjaran, thnAktif),
        bulanGanjil: normalizeBulanArrServer(parsed.bulanGanjil, defGanjil),
        bulanGenap: normalizeBulanArrServer(parsed.bulanGenap, defGenap),
        pendaftaranTerbuka: (parsed.pendaftaranTerbuka !== undefined) ? Boolean(parsed.pendaftaranTerbuka) : true,
        lockedPeriods: Array.isArray(parsed.lockedPeriods) ? parsed.lockedPeriods : [],
        tampilkanMenuBulanan: Boolean(parsed.tampilkanMenuBulanan),
        aturanNilai: {
          tkSukarMax: Number(pAt.tkSukarMax) > 0 ? Number(pAt.tkSukarMax) : defAturan.tkSukarMax,
          tkSedangMax: Number(pAt.tkSedangMax) > 0 ? Number(pAt.tkSedangMax) : defAturan.tkSedangMax,
          defaultBobotLm: (pAt.defaultBobotLm !== undefined && !isNaN(Number(pAt.defaultBobotLm))) ? Math.max(0, Math.min(100, Number(pAt.defaultBobotLm))) : defAturan.defaultBobotLm,
          defaultKkm: Number(pAt.defaultKkm) > 0 ? Math.min(100, Number(pAt.defaultKkm)) : defAturan.defaultKkm,
          defaultJumlahLm: Number(pAt.defaultJumlahLm) > 0 ? Math.max(1, Math.min(10, Number(pAt.defaultJumlahLm))) : defAturan.defaultJumlahLm,
          defaultJumlahSoalSas: Number(pAt.defaultJumlahSoalSas) > 0 ? Math.max(1, Math.min(120, Number(pAt.defaultJumlahSoalSas))) : defAturan.defaultJumlahSoalSas,
          predikatA: Number(pAt.predikatA) > 0 ? Math.min(100, Number(pAt.predikatA)) : defAturan.predikatA,
          predikatB: Number(pAt.predikatB) > 0 ? Math.min(100, Number(pAt.predikatB)) : defAturan.predikatB,
          predikatC: Number(pAt.predikatC) > 0 ? Math.min(100, Number(pAt.predikatC)) : defAturan.predikatC,
          qaBatasTuntas: Number(pAt.qaBatasTuntas) > 0 ? Number(pAt.qaBatasTuntas) : defAturan.qaBatasTuntas,
          qaBatasBaik: Number(pAt.qaBatasBaik) > 0 ? Number(pAt.qaBatasBaik) : defAturan.qaBatasBaik,
          levelLabels: {
            '1': sanitizeInputText(pLvl['1'] || defAturan.levelLabels['1'], 60),
            '2': sanitizeInputText(pLvl['2'] || defAturan.levelLabels['2'], 60),
            '3': sanitizeInputText(pLvl['3'] || defAturan.levelLabels['3'], 60),
            '4': sanitizeInputText(pLvl['4'] || defAturan.levelLabels['4'], 60)
          },
          desk1Prefix: sanitizeInputText(pAt.desk1Prefix || defAturan.desk1Prefix, 180),
          desk2Prefix: sanitizeInputText(pAt.desk2Prefix || defAturan.desk2Prefix, 180)
        },
        aturanBulanan: {
          hariEfektifDefault: Number(pBul.hariEfektifDefault) > 0 ? Math.min(31, Number(pBul.hariEfektifDefault)) : defBulanan.hariEfektifDefault,
          batasKehadiranMin: Number(pBul.batasKehadiranMin) > 0 ? Math.min(100, Number(pBul.batasKehadiranMin)) : defBulanan.batasKehadiranMin,
          batasAlphaMaks: Number(pBul.batasAlphaMaks) > 0 ? Math.min(31, Number(pBul.batasAlphaMaks)) : defBulanan.batasAlphaMaks,
          targetProgram: normalizeTargetProgramBulananServer(pBul.targetProgram, defBulanan.targetProgram),
          sections: {
            kehadiran: pBulSec.kehadiran !== false,
            sikap: pBulSec.sikap !== false,
            fisik: pBulSec.fisik !== false,
            literasi: pBulSec.literasi !== false,
            qa: pBulSec.qa !== false,
            catatan: pBulSec.catatan !== false
          }
        },
        masterPdDefault: normalizeMasterPdSettingsServer(pPd, defPd),
        qaAspekMeta: pQa,
        tampilkanLogoKop: Boolean(parsed.tampilkanLogoKop),
        tampilkanLogoKopBawah: Boolean(parsed.tampilkanLogoKopBawah),
        tampilkanWatermark: Boolean(parsed.tampilkanWatermark),
        tampilkanKopAnalisis: (parsed.tampilkanKopAnalisis !== undefined) ? Boolean(parsed.tampilkanKopAnalisis) : true,
        logoSekolahUrl: normalizeDriveImageUrl(parsed.logoSekolahUrl || parsed.logoHeaderUrl || 'https://lh3.googleusercontent.com/d/1ZY2OgrsZ82B1jaQOrlpyeY0qh9OFgLWz'),
        logoKopBawahUrl: normalizeDriveImageUrl(parsed.logoKopBawahUrl || ''),
        watermarkRaporUrl: normalizeDriveImageUrl(parsed.watermarkRaporUrl || ''),
        loginCoverUrl: normalizeDriveImageUrl(parsed.loginCoverUrl || ''),
        logoHeaderUrl: normalizeDriveImageUrl(parsed.logoHeaderUrl || parsed.logoSekolahUrl || 'https://lh3.googleusercontent.com/d/1ZY2OgrsZ82B1jaQOrlpyeY0qh9OFgLWz'),
        logoSidebarUrl: normalizeDriveImageUrl(parsed.logoSidebarUrl || parsed.logoHeaderUrl || 'https://lh3.googleusercontent.com/d/1tBfEmEKCQAHQCDUzjU1xdueGnqHXLpeQ'),
        logoPreloaderUrl: normalizeDriveImageUrl(parsed.logoPreloaderUrl || ''),
        driveFolderSoalSasId: String(parsed.driveFolderSoalSasId || '').trim(),
        kontrolUnduhan: {
          masterAktif: pKu.masterAktif !== false,
          izinkanCetakGuru: pKu.izinkanCetakGuru !== false,
          izinkanPdfGuru: pKu.izinkanPdfGuru !== false,
          izinkanExcelGuru: pKu.izinkanExcelGuru !== false,
          kunciEditBulanan: Boolean(pKu.kunciEditBulanan),
          kunciEditSas: Boolean(pKu.kunciEditSas),
          kunciEditPd: Boolean(pKu.kunciEditPd),
          kunciEditQa: Boolean(pKu.kunciEditQa),
          kunciEditOutstanding: Boolean(pKu.kunciEditOutstanding)
        },
        judulDokumen: {
          hasilBelajar: sanitizeInputText(pJd.hasilBelajar || defJudulDok.hasilBelajar, 100),
          pd: sanitizeInputText(pJd.pd || defJudulDok.pd, 120),
          qa1: sanitizeInputText(pJd.qa1 || defJudulDok.qa1, 100),
          qa2: sanitizeInputText(pJd.qa2 || defJudulDok.qa2, 100),
          outstanding: sanitizeInputText(pJd.outstanding || defJudulDok.outstanding, 100)
        },
        templateCatatanWali: pTplW.length > 0 ? pTplW : defTplWali,
        geminiAiConfigured: Boolean(props.getProperty('ROS_GEMINI_API_KEY'))
      };
    }
  } catch (e) {
    Logger.log('Error getRaporSettings: ' + e.toString());
  }

  return {
    namaAplikasi: 'Raporin.id',
    namaSekolah: 'SDIT Robbani',
    namaSekolahRapor: '',
    alamatSekolah: 'Jl. Mentaos Raya, Komplek Buana Mentaos Asri, Kota Banjarbaru',
    namaKepalaSekolah: 'Zulkarnaen, S.Pd.',
    nipKepalaSekolah: '',
    tempatTitimangsa: 'Banjarbaru',
    tanggalRapor: '23 Desember 2025',
    tanggalLaporanBulanan: '',
    tahunAjaran: '2025/2026',
    semester: 'Ganjil',
    ukuranKertas: 'F4',
    judulRapor: 'OUTSTANDING STUDENT PROFILE',
    footerAplikasi: 'Raporin.id \u2014 SDIT Robbani',
    daftarTahunAjaran: ['2025/2026', '2026/2027', '2027/2028'],
    bulanGanjil: defGanjil,
    bulanGenap: defGenap,
    pendaftaranTerbuka: true,
    lockedPeriods: [],
    tampilkanMenuBulanan: false,
    aturanNilai: defAturan,
    aturanBulanan: defBulanan,
    masterPdDefault: defPd,
    qaAspekMeta: defQaAspek,
    tampilkanLogoKop: false,
    tampilkanLogoKopBawah: false,
    tampilkanWatermark: false,
    tampilkanKopAnalisis: true,
    logoSekolahUrl: 'https://lh3.googleusercontent.com/d/1ZY2OgrsZ82B1jaQOrlpyeY0qh9OFgLWz',
    logoKopBawahUrl: '',
    watermarkRaporUrl: '',
    loginCoverUrl: '',
    logoHeaderUrl: 'https://lh3.googleusercontent.com/d/1ZY2OgrsZ82B1jaQOrlpyeY0qh9OFgLWz',
    logoSidebarUrl: 'https://lh3.googleusercontent.com/d/1tBfEmEKCQAHQCDUzjU1xdueGnqHXLpeQ',
    logoPreloaderUrl: '',
    driveFolderSoalSasId: '',
    kontrolUnduhan: defKontrol,
    judulDokumen: defJudulDok,
    templateCatatanWali: defTplWali,
    geminiAiConfigured: Boolean(PropertiesService.getScriptProperties().getProperty('ROS_GEMINI_API_KEY'))
  };
}

function saveRaporSettings(payload) {
  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    ensureDatabaseReady();
    if (!payload) return { status: 'error', message: 'Data pengaturan kosong.' };
    var auth = requireAuthSession(payload.sessionToken, 'Admin');
    if (!auth.ok) return { status: 'error', message: auth.message };

    var existing = getRaporSettings();
    var headerLogo = normalizeDriveImageUrl(sanitizeInputText(payload.logoHeaderUrl, 400));
    var sidebarLogo = normalizeDriveImageUrl(sanitizeInputText(payload.logoSidebarUrl, 400));
    var kopLogo = normalizeDriveImageUrl(sanitizeInputText(payload.logoSekolahUrl, 400));
    var kopBawahLogo = normalizeDriveImageUrl(sanitizeInputText(payload.logoKopBawahUrl, 400));
    var wmLogo = normalizeDriveImageUrl(sanitizeInputText(payload.watermarkRaporUrl, 400));
    var coverLogo = normalizeDriveImageUrl(sanitizeInputText(payload.loginCoverUrl, 400));

    var tahunAktif = sanitizeInputText(payload.tahunAjaran, 20) || existing.tahunAjaran;
    var semAktif = payload.semester !== undefined
      ? (sanitizeInputText(payload.semester, 20) === 'Genap' ? 'Genap' : 'Ganjil')
      : existing.semester;

    var nextAturan = JSON.parse(JSON.stringify(existing.aturanNilai || getDefaultAturanNilaiServer()));
    if (payload.aturanNilai && typeof payload.aturanNilai === 'object') {
      var inAt = payload.aturanNilai;
      if (inAt.tkSukarMax !== undefined && Number(inAt.tkSukarMax) > 0 && Number(inAt.tkSukarMax) < 1) nextAturan.tkSukarMax = roundTwoDecimals(Number(inAt.tkSukarMax));
      if (inAt.tkSedangMax !== undefined && Number(inAt.tkSedangMax) > nextAturan.tkSukarMax && Number(inAt.tkSedangMax) <= 1) nextAturan.tkSedangMax = roundTwoDecimals(Number(inAt.tkSedangMax));
      if (inAt.defaultBobotLm !== undefined && !isNaN(parseInt(inAt.defaultBobotLm, 10))) nextAturan.defaultBobotLm = Math.max(0, Math.min(100, parseInt(inAt.defaultBobotLm, 10)));
      if (inAt.defaultKkm !== undefined && !isNaN(parseInt(inAt.defaultKkm, 10))) nextAturan.defaultKkm = Math.max(1, Math.min(100, parseInt(inAt.defaultKkm, 10)));
      if (inAt.defaultJumlahLm !== undefined && !isNaN(parseInt(inAt.defaultJumlahLm, 10))) nextAturan.defaultJumlahLm = Math.max(1, Math.min(10, parseInt(inAt.defaultJumlahLm, 10)));
      if (inAt.defaultJumlahSoalSas !== undefined && !isNaN(parseInt(inAt.defaultJumlahSoalSas, 10))) nextAturan.defaultJumlahSoalSas = Math.max(1, Math.min(120, parseInt(inAt.defaultJumlahSoalSas, 10)));
      if (inAt.predikatA !== undefined && !isNaN(parseInt(inAt.predikatA, 10))) nextAturan.predikatA = Math.max(1, Math.min(100, parseInt(inAt.predikatA, 10)));
      if (inAt.predikatB !== undefined && !isNaN(parseInt(inAt.predikatB, 10))) nextAturan.predikatB = Math.max(1, Math.min(100, parseInt(inAt.predikatB, 10)));
      if (inAt.predikatC !== undefined && !isNaN(parseInt(inAt.predikatC, 10))) nextAturan.predikatC = Math.max(1, Math.min(100, parseInt(inAt.predikatC, 10)));
      if (inAt.qaBatasTuntas !== undefined && Number(inAt.qaBatasTuntas) > 0 && Number(inAt.qaBatasTuntas) <= 2) nextAturan.qaBatasTuntas = roundTwoDecimals(Number(inAt.qaBatasTuntas));
      if (inAt.qaBatasBaik !== undefined && Number(inAt.qaBatasBaik) > 0 && Number(inAt.qaBatasBaik) <= 2) nextAturan.qaBatasBaik = roundTwoDecimals(Number(inAt.qaBatasBaik));
      if (inAt.levelLabels && typeof inAt.levelLabels === 'object') {
        ['1', '2', '3', '4'].forEach(function (lv) {
          if (inAt.levelLabels[lv]) nextAturan.levelLabels[lv] = sanitizeInputText(inAt.levelLabels[lv], 60);
        });
      }
      if (inAt.desk1Prefix !== undefined) nextAturan.desk1Prefix = sanitizeInputText(inAt.desk1Prefix, 180) || nextAturan.desk1Prefix;
      if (inAt.desk2Prefix !== undefined) nextAturan.desk2Prefix = sanitizeInputText(inAt.desk2Prefix, 180) || nextAturan.desk2Prefix;
    }

    var nextBulanan = JSON.parse(JSON.stringify(existing.aturanBulanan || getDefaultAturanBulananServer()));
    if (payload.aturanBulanan && typeof payload.aturanBulanan === 'object') {
      var inBul = payload.aturanBulanan;
      if (inBul.hariEfektifDefault !== undefined && !isNaN(parseInt(inBul.hariEfektifDefault, 10))) nextBulanan.hariEfektifDefault = Math.max(1, Math.min(31, parseInt(inBul.hariEfektifDefault, 10)));
      if (inBul.batasKehadiranMin !== undefined && !isNaN(parseInt(inBul.batasKehadiranMin, 10))) nextBulanan.batasKehadiranMin = Math.max(1, Math.min(100, parseInt(inBul.batasKehadiranMin, 10)));
      if (inBul.batasAlphaMaks !== undefined && !isNaN(parseInt(inBul.batasAlphaMaks, 10))) nextBulanan.batasAlphaMaks = Math.max(1, Math.min(31, parseInt(inBul.batasAlphaMaks, 10)));
      if (inBul.targetProgram !== undefined) {
        nextBulanan.targetProgram = normalizeTargetProgramBulananServer(inBul.targetProgram, getDefaultTargetProgramBulananServer());
      } else if (!nextBulanan.targetProgram) {
        nextBulanan.targetProgram = getDefaultTargetProgramBulananServer();
      }
      if (inBul.sections && typeof inBul.sections === 'object') {
        if (!nextBulanan.sections) nextBulanan.sections = {};
        ['kehadiran', 'sikap', 'fisik', 'literasi', 'qa', 'catatan'].forEach(function (sk) {
          if (inBul.sections[sk] !== undefined) nextBulanan.sections[sk] = Boolean(inBul.sections[sk]);
        });
      }
    }

    var nextPd = normalizeMasterPdSettingsServer(existing.masterPdDefault, getDefaultMasterPdServer());
    if (payload.masterPdDefault && typeof payload.masterPdDefault === 'object') {
      var inPd = payload.masterPdDefault;
      if (inPd.materiIcbByJenjang && typeof inPd.materiIcbByJenjang === 'object') {
        if (!nextPd.materiIcbByJenjang) nextPd.materiIcbByJenjang = {};
        for (var jk = 1; jk <= 6; jk++) {
          var jKey = String(jk);
          if (Array.isArray(inPd.materiIcbByJenjang[jKey])) {
            var cleanJ = inPd.materiIcbByJenjang[jKey].map(function (x) { return sanitizeInputText(x, 280); }).filter(Boolean);
            if (cleanJ.length > 0) nextPd.materiIcbByJenjang[jKey] = cleanJ;
          }
        }
      }
      if (Array.isArray(inPd.materiIcb)) {
        var cleanIcb = inPd.materiIcb.map(function (x) { return sanitizeInputText(x, 280); }).filter(Boolean);
        if (cleanIcb.length > 0) nextPd.materiIcb = cleanIcb;
      } else if (nextPd.materiIcbByJenjang && Array.isArray(nextPd.materiIcbByJenjang['1']) && nextPd.materiIcbByJenjang['1'].length > 0) {
        nextPd.materiIcb = nextPd.materiIcbByJenjang['1'].slice();
      }
      if (inPd.keterampilanPramuka !== undefined) {
        nextPd.keterampilanPramuka = sanitizeInputText(inPd.keterampilanPramuka, 500) || nextPd.keterampilanPramuka;
      }
      if (Array.isArray(inPd.daftarEkskul)) {
        var cleanEks = [];
        for (var e = 0; e < inPd.daftarEkskul.length; e++) {
          var ek = inPd.daftarEkskul[e] || {};
          var nm = sanitizeInputText(ek.nama, 100);
          var fA = sanitizeInputText(ek.faseA !== undefined ? ek.faseA : ek.keterampilan, 500);
          var fB = sanitizeInputText(ek.faseB !== undefined ? ek.faseB : ek.keterampilan, 500);
          var fC = sanitizeInputText(ek.faseC !== undefined ? ek.faseC : ek.keterampilan, 500);
          var kt = sanitizeInputText(ek.keterampilan || fA || fB || fC, 500);
          if (nm) cleanEks.push({ nama: nm, keterampilan: kt, faseA: fA || kt, faseB: fB || kt, faseC: fC || kt });
        }
        if (cleanEks.length > 0) nextPd.daftarEkskul = cleanEks;
      }
    }

    var nextQaAspek = existing.qaAspekMeta || getDefaultQaAspekMetaServer();
    if (Array.isArray(payload.qaAspekMeta) && payload.qaAspekMeta.length === 8) {
      nextQaAspek = payload.qaAspekMeta.map(function (a, idx) {
        var fb = nextQaAspek[idx] || {};
        return {
          noAspek: idx + 1,
          kodeAspek: sanitizeInputText(a.kodeAspek || fb.kodeAspek, 12) || fb.kodeAspek,
          namaAspek: sanitizeInputText(a.namaAspek || fb.namaAspek, 120) || fb.namaAspek,
          ketPendek: sanitizeInputText(a.ketPendek || a.namaAspek || fb.ketPendek, 80) || fb.ketPendek,
          color: /^#[0-9a-f]{6}$/i.test(String(a.color || '').trim()) ? String(a.color).trim() : (fb.color || '#1e60a8')
        };
      });
    }

    var nextLocked = existing.lockedPeriods || [];
    if (Array.isArray(payload.lockedPeriods)) {
      nextLocked = payload.lockedPeriods.map(function (x) { return sanitizeInputText(x, 40); }).filter(Boolean);
    }

    var nextKontrol = JSON.parse(JSON.stringify(existing.kontrolUnduhan || getDefaultKontrolUnduhanServer()));
    if (payload.kontrolUnduhan && typeof payload.kontrolUnduhan === 'object') {
      var ik = payload.kontrolUnduhan;
      ['masterAktif', 'izinkanCetakGuru', 'izinkanPdfGuru', 'izinkanExcelGuru', 'kunciEditBulanan', 'kunciEditSas', 'kunciEditPd', 'kunciEditQa', 'kunciEditOutstanding'].forEach(function (kk) {
        if (ik[kk] !== undefined) nextKontrol[kk] = Boolean(ik[kk]);
      });
    }

    var nextJudulDok = JSON.parse(JSON.stringify(existing.judulDokumen || getDefaultJudulDokumenServer()));
    if (payload.judulDokumen && typeof payload.judulDokumen === 'object') {
      var ij = payload.judulDokumen;
      if (ij.hasilBelajar !== undefined) nextJudulDok.hasilBelajar = sanitizeInputText(ij.hasilBelajar, 100) || nextJudulDok.hasilBelajar;
      if (ij.pd !== undefined) nextJudulDok.pd = sanitizeInputText(ij.pd, 120) || nextJudulDok.pd;
      if (ij.qa1 !== undefined) nextJudulDok.qa1 = sanitizeInputText(ij.qa1, 100) || nextJudulDok.qa1;
      if (ij.qa2 !== undefined) nextJudulDok.qa2 = sanitizeInputText(ij.qa2, 100) || nextJudulDok.qa2;
      if (ij.outstanding !== undefined) nextJudulDok.outstanding = sanitizeInputText(ij.outstanding, 100) || nextJudulDok.outstanding;
    }

    var nextTplWali = existing.templateCatatanWali || getDefaultTemplateCatatanWaliServer();
    if (Array.isArray(payload.templateCatatanWali)) {
      var cleanedTplW = payload.templateCatatanWali.map(function (t) { return sanitizeInputText(t, 350); }).filter(Boolean);
      if (cleanedTplW.length > 0) nextTplWali = cleanedTplW;
    }

    var nextDriveId = (payload.driveFolderSoalSasId !== undefined)
      ? sanitizeInputText(payload.driveFolderSoalSasId, 200)
      : (existing.driveFolderSoalSasId || '');
    if (payload.driveFolderSoalSasId !== undefined && typeof extractDriveFolderIdServer === 'function') {
      var extFid = extractDriveFolderIdServer(nextDriveId);
      if (extFid) {
        nextDriveId = extFid;
        PropertiesService.getScriptProperties().setProperty('ROS_SOAL_SAS_FOLDER_ID', extFid);
      } else if (!nextDriveId) {
        PropertiesService.getScriptProperties().deleteProperty('ROS_SOAL_SAS_FOLDER_ID');
      }
    }

    if (payload.clearGeminiApiKey === true) {
      PropertiesService.getScriptProperties().deleteProperty('ROS_GEMINI_API_KEY');
    } else if (payload.geminiApiKey !== undefined) {
      var cleanGemKey = sanitizeInputText(payload.geminiApiKey, 200);
      if (cleanGemKey) {
        PropertiesService.getScriptProperties().setProperty('ROS_GEMINI_API_KEY', cleanGemKey);
      }
    }

    var updated = {
      namaAplikasi: sanitizeInputText(payload.namaAplikasi, 80) || existing.namaAplikasi || 'Raporin.id',
      namaSekolah: sanitizeInputText(payload.namaSekolah, 120) || existing.namaSekolah,
      namaSekolahRapor: (payload.namaSekolahRapor !== undefined) ? sanitizeInputText(payload.namaSekolahRapor, 160) : (existing.namaSekolahRapor || ''),
      alamatSekolah: sanitizeInputText(payload.alamatSekolah, 250) || existing.alamatSekolah,
      namaKepalaSekolah: sanitizeInputText(payload.namaKepalaSekolah, 120) || existing.namaKepalaSekolah,
      nipKepalaSekolah: (payload.nipKepalaSekolah !== undefined) ? sanitizeInputText(payload.nipKepalaSekolah, 50) : (existing.nipKepalaSekolah || ''),
      tempatTitimangsa: sanitizeInputText(payload.tempatTitimangsa, 80) || existing.tempatTitimangsa,
      tanggalRapor: sanitizeInputText(payload.tanggalRapor, 60) || existing.tanggalRapor,
      tanggalLaporanBulanan: (payload.tanggalLaporanBulanan !== undefined) ? sanitizeInputText(payload.tanggalLaporanBulanan, 60) : (existing.tanggalLaporanBulanan || ''),
      tahunAjaran: tahunAktif,
      semester: semAktif,
      ukuranKertas: (payload.ukuranKertas !== undefined) ? (sanitizeInputText(payload.ukuranKertas, 10) === 'A4' ? 'A4' : 'F4') : existing.ukuranKertas,
      judulRapor: sanitizeInputText(payload.judulRapor, 100) || existing.judulRapor || 'OUTSTANDING STUDENT PROFILE',
      footerAplikasi: (payload.footerAplikasi !== undefined) ? (sanitizeInputText(payload.footerAplikasi, 160).replace(/^(\s*(\u00A9|&copy;|©)\s*\d{4}\s*)+/i, '').trim() || existing.footerAplikasi) : existing.footerAplikasi,
      daftarTahunAjaran: (payload.daftarTahunAjaran !== undefined) ? normalizeTahunAjaranListServer(payload.daftarTahunAjaran, tahunAktif) : normalizeTahunAjaranListServer(existing.daftarTahunAjaran, tahunAktif),
      bulanGanjil: (payload.bulanGanjil !== undefined) ? normalizeBulanArrServer(payload.bulanGanjil, existing.bulanGanjil) : existing.bulanGanjil,
      bulanGenap: (payload.bulanGenap !== undefined) ? normalizeBulanArrServer(payload.bulanGenap, existing.bulanGenap) : existing.bulanGenap,
      pendaftaranTerbuka: (payload.pendaftaranTerbuka !== undefined) ? Boolean(payload.pendaftaranTerbuka) : existing.pendaftaranTerbuka,
      lockedPeriods: nextLocked,
      tampilkanMenuBulanan: (payload.tampilkanMenuBulanan !== undefined) ? Boolean(payload.tampilkanMenuBulanan) : Boolean(existing.tampilkanMenuBulanan),
      aturanNilai: nextAturan,
      aturanBulanan: nextBulanan,
      masterPdDefault: nextPd,
      qaAspekMeta: nextQaAspek,
      tampilkanLogoKop: (payload.tampilkanLogoKop !== undefined) ? Boolean(payload.tampilkanLogoKop) : Boolean(existing.tampilkanLogoKop),
      tampilkanLogoKopBawah: (payload.tampilkanLogoKopBawah !== undefined) ? Boolean(payload.tampilkanLogoKopBawah) : Boolean(existing.tampilkanLogoKopBawah),
      tampilkanWatermark: (payload.tampilkanWatermark !== undefined) ? Boolean(payload.tampilkanWatermark) : Boolean(existing.tampilkanWatermark),
      tampilkanKopAnalisis: (payload.tampilkanKopAnalisis !== undefined) ? Boolean(payload.tampilkanKopAnalisis) : (existing.tampilkanKopAnalisis !== undefined ? Boolean(existing.tampilkanKopAnalisis) : true),
      logoSekolahUrl: (payload.logoSekolahUrl !== undefined) ? kopLogo : existing.logoSekolahUrl,
      logoKopBawahUrl: (payload.logoKopBawahUrl !== undefined) ? kopBawahLogo : (existing.logoKopBawahUrl || ''),
      watermarkRaporUrl: (payload.watermarkRaporUrl !== undefined) ? wmLogo : (existing.watermarkRaporUrl || ''),
      loginCoverUrl: (payload.loginCoverUrl !== undefined) ? coverLogo : (existing.loginCoverUrl || ''),
      logoHeaderUrl: (payload.logoHeaderUrl !== undefined) ? (headerLogo || existing.logoHeaderUrl) : existing.logoHeaderUrl,
      logoSidebarUrl: (payload.logoSidebarUrl !== undefined) ? (sidebarLogo || headerLogo || existing.logoSidebarUrl) : existing.logoSidebarUrl,
      logoPreloaderUrl: (payload.logoPreloaderUrl !== undefined) ? normalizeDriveImageUrl(sanitizeInputText(payload.logoPreloaderUrl, 400)) : (existing.logoPreloaderUrl || ''),
      driveFolderSoalSasId: nextDriveId,
      kontrolUnduhan: nextKontrol,
      judulDokumen: nextJudulDok,
      templateCatatanWali: nextTplWali
    };

    PropertiesService.getScriptProperties().setProperty(APP_SETTINGS_PROP_KEY, JSON.stringify(updated));
    updated.geminiAiConfigured = Boolean(PropertiesService.getScriptProperties().getProperty('ROS_GEMINI_API_KEY'));
    invalidateAppCaches();

    return {
      status: 'success',
      message: 'Pengaturan aplikasi & rapor berhasil disimpan.',
      settings: updated
    };
  } catch (err) {
    return { status: 'error', message: err.toString() };
  } finally {
    lock.releaseLock();
  }
}

/**
 * ============================================================================
 * 2. DATA KELAS & WALI KELAS (FASE OTOMATIS DARI JENJANG)
 * ============================================================================
 */
function getKelasList(sessionToken) {
  try {
    var auth = requireAuthSession(sessionToken);
    if (!auth.ok) return { status: 'error', message: auth.message, items: [] };

    var snap = getCachedDatabaseSnapshot(false);
    var rows = snap.kelas || [];
    if (rows.length === 0) return { status: 'success', items: [] };

    // Hitung jumlah siswa aktif per kelas
    var countByKelas = {};
    var sRows = snap.siswa || [];
    for (var s = 0; s < sRows.length; s++) {
      var st = String(sRows[s][COL_SISWA.STATUS] || 'Aktif').trim().toLowerCase();
      var kId = String(sRows[s][COL_SISWA.ID_KELAS] || '').trim();
      if (st === 'aktif' && kId) {
        countByKelas[kId] = (countByKelas[kId] || 0) + 1;
      }
    }

    var items = [];
    for (var i = 0; i < rows.length; i++) {
      var r = rows[i];
      var idK = String(r[COL_KELAS.ID] || '').trim();
      if (!idK) continue;

      // Kunci akses berdasarkan peran
      if (auth.user.isWaliKelas && auth.user.idKelas !== idK &&
          (!auth.user.kelasAmpu || auth.user.kelasAmpu.indexOf(idK) === -1)) continue;
      if (auth.user.isGuruMapel && auth.user.kelasAmpu && auth.user.kelasAmpu.length > 0 && auth.user.kelasAmpu.indexOf(idK) === -1) continue;

      var namaK = String(r[COL_KELAS.NAMA] || '').trim();
      var jenjang = String(r[COL_KELAS.JENJANG] || '').trim() || extractJenjangNum(namaK) || '1';
      items.push({
        idKelas: idK,
        namaKelas: namaK,
        jenjang: jenjang,
        fase: tentukanFaseOtomatis(jenjang),
        kelasFormal: formatKelasFormalRapor(namaK, jenjang),
        namaWaliKelas: String(r[COL_KELAS.WALI_KELAS] || '').trim(),
        status: String(r[COL_KELAS.STATUS] || 'Aktif').trim(),
        jumlahSiswa: countByKelas[idK] || 0
      });
    }

    items.sort(function (a, b) {
      if (a.jenjang !== b.jenjang) return parseInt(a.jenjang, 10) - parseInt(b.jenjang, 10);
      return a.namaKelas.localeCompare(b.namaKelas);
    });

    return { status: 'success', items: items };
  } catch (err) {
    return { status: 'error', message: err.toString(), items: [] };
  }
}

function saveKelasItem(payload) {
  var lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    ensureDatabaseReady();
    if (!payload) return { status: 'error', message: 'Data kelas kosong.' };
    var auth = requireAuthSession(payload.sessionToken, 'Admin');
    if (!auth.ok) return { status: 'error', message: auth.message };

    var idKelas = sanitizeInputText(payload.idKelas, 40);
    var namaKelas = sanitizeInputText(payload.namaKelas, 60);
    var jenjangNum = parseInt(payload.jenjang, 10);
    var status = sanitizeInputText(payload.status, 20) === 'Nonaktif' ? 'Nonaktif' : 'Aktif';

    if (!namaKelas) return { status: 'error', message: 'Nama kelas wajib diisi.' };
    if (isNaN(jenjangNum) || jenjangNum < 1 || jenjangNum > 6) {
      return { status: 'error', message: 'Jenjang kelas harus antara 1 sampai 6.' };
    }

    var jenjangStr = String(jenjangNum);
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var sheet = ss.getSheetByName(SHEET_NAMES.KELAS);

    if (idKelas) {
      var rows = sheet.getLastRow() > 1
        ? sheet.getRange(2, 1, sheet.getLastRow() - 1, DB_SCHEMA.DataKelas.length).getDisplayValues()
        : [];
      for (var i = 0; i < rows.length; i++) {
        if (String(rows[i][COL_KELAS.ID] || '').trim() === idKelas) {
          var existingWali = String(rows[i][COL_KELAS.WALI_KELAS] || '').trim();
          sheet.getRange(i + 2, 1, 1, DB_SCHEMA.DataKelas.length).setValues([[
            idKelas, namaKelas, jenjangStr, existingWali, status
          ]]);
          SpreadsheetApp.flush();
          invalidateAppCaches();
          return {
            status: 'success',
            message: 'Data kelas berhasil diperbarui (Fase ' + tentukanFaseOtomatis(jenjangStr) + ').',
            idKelas: idKelas
          };
        }
      }
      return { status: 'error', message: 'ID Kelas tidak ditemukan.' };
    } else {
      var newId = generateNextSeqId(sheet, COL_KELAS.ID, 'KLS');
      sheet.appendRow([newId, namaKelas, jenjangStr, '', status]);
      SpreadsheetApp.flush();
      invalidateAppCaches();
      return {
        status: 'success',
        message: 'Kelas baru berhasil ditambahkan (Fase ' + tentukanFaseOtomatis(jenjangStr) + ').',
        idKelas: newId
      };
    }
  } catch (err) {
    return { status: 'error', message: err.toString() };
  } finally {
    lock.releaseLock();
  }
}

/**
 * Menetapkan Wali Kelas pada kelas terpilih & otomatis membuat/memperbarui akun login Wali Kelas
 */
function saveWaliKelasAssignment(payload) {
  var lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    ensureDatabaseReady();
    if (!payload) return { status: 'error', message: 'Data wali kelas kosong.' };
    var auth = requireAuthSession(payload.sessionToken, 'Admin');
    if (!auth.ok) return { status: 'error', message: auth.message };

    var idKelas = sanitizeInputText(payload.idKelas, 40);
    var namaWali = sanitizeInputText(payload.namaWaliKelas, 120);
    var kataSandi = String(payload.kataSandi || '').trim();
    var syncLogin = payload.buatAkunLogin !== false;

    if (!idKelas) return { status: 'error', message: 'Pilih kelas terlebih dahulu.' };
    if (!namaWali) return { status: 'error', message: 'Nama wali kelas wajib diisi.' };

    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var sheetKelas = ss.getSheetByName(SHEET_NAMES.KELAS);
    if (!sheetKelas || sheetKelas.getLastRow() <= 1) {
      return { status: 'error', message: 'Data kelas belum tersedia.' };
    }

    var kRows = sheetKelas.getRange(2, 1, sheetKelas.getLastRow() - 1, DB_SCHEMA.DataKelas.length).getDisplayValues();
    var kelasRowNum = -1;
    var namaKelasLabel = '';
    for (var i = 0; i < kRows.length; i++) {
      if (String(kRows[i][COL_KELAS.ID] || '').trim() === idKelas) {
        kelasRowNum = i + 2;
        namaKelasLabel = String(kRows[i][COL_KELAS.NAMA] || '').trim();
        break;
      }
    }
    if (kelasRowNum === -1) return { status: 'error', message: 'Kelas tidak ditemukan.' };

    sheetKelas.getRange(kelasRowNum, COL_KELAS.WALI_KELAS + 1).setValue(namaWali);

    var accountActionMsg = '';
    if (syncLogin) {
      var sheetUser = ss.getSheetByName(SHEET_NAMES.PENGGUNA);
      sheetUser.getRange('E:E').setNumberFormat('@');
      var uRows = sheetUser.getLastRow() > 1
        ? sheetUser.getRange(2, 1, sheetUser.getLastRow() - 1, DB_SCHEMA.DataPengguna.length).getDisplayValues()
        : [];
      var foundUserIdx = -1;
      for (var u = 0; u < uRows.length; u++) {
        var rPeran = String(uRows[u][COL_PENGGUNA.PERAN] || '').trim().toLowerCase();
        var rKelas = String(uRows[u][COL_PENGGUNA.ID_KELAS] || '').trim();
        if (rPeran === 'wali kelas' && rKelas === idKelas) {
          foundUserIdx = u;
          break;
        }
      }

      if (foundUserIdx !== -1) {
        var uRowNum = foundUserIdx + 2;
        var existingPass = String(uRows[foundUserIdx][COL_PENGGUNA.HASH_SANDI] || '').trim();
        var passFinal = kataSandi || existingPass || '12345';
        sheetUser.getRange(uRowNum, 1, 1, DB_SCHEMA.DataPengguna.length).setValues([[
          uRows[foundUserIdx][COL_PENGGUNA.ID],
          namaWali,
          'Wali Kelas',
          idKelas,
          passFinal,
          'Aktif',
          uRows[foundUserIdx][COL_PENGGUNA.MAPEL_AMPU] || '',
          uRows[foundUserIdx][COL_PENGGUNA.KELAS_AMPU] || '',
          uRows[foundUserIdx][COL_PENGGUNA.CATATAN_DAFTAR] || '',
          uRows[foundUserIdx][COL_PENGGUNA.PENUGASAN_MAPEL] || '',
          uRows[foundUserIdx][COL_PENGGUNA.TAHUN_AJARAN] || ''
        ]]);
        accountActionMsg = ' Akun login Wali Kelas diperbarui.';
      } else {
        if (kataSandi && kataSandi.length < 4) {
          return { status: 'error', message: 'Kata sandi akun login minimal 4 karakter.' };
        }
        var newUserId = generateNextSeqId(sheetUser, COL_PENGGUNA.ID, 'USR');
        var initPass = kataSandi || '12345';
        var curThn = getRaporSettings().tahunAjaran || '';
        sheetUser.appendRow([newUserId, namaWali, 'Wali Kelas', idKelas, initPass, 'Aktif', '', '', '', '', curThn]);
        accountActionMsg = ' Akun login Wali Kelas dibuat (sandi: ' + initPass + ').';
      }
    }

    SpreadsheetApp.flush();
    invalidateAppCaches();

    return {
      status: 'success',
      message: 'Wali Kelas ' + namaWali + ' berhasil ditetapkan untuk Kelas ' + namaKelasLabel + '.' + accountActionMsg
    };
  } catch (err) {
    return { status: 'error', message: err.toString() };
  } finally {
    lock.releaseLock();
  }
}

/**
 * ============================================================================
 * 3. DATA SISWA (SEARCH, FILTER & PAGINATION MURNI DI BACKEND)
 * ============================================================================
 */
function getSiswaPaginated(payload) {
  try {
    payload = payload || {};
    var auth = requireAuthSession(payload.sessionToken);
    if (!auth.ok) return { status: 'error', message: auth.message, items: [], totalCount: 0 };

    var search = sanitizeInputText(payload.search, 80).toLowerCase();
    var filterKelas = sanitizeInputText(payload.idKelas, 40);
    var filterStatus = sanitizeInputText(payload.status, 20);
    var page = Math.max(1, parseInt(payload.page, 10) || 1);
    var limit = Math.min(100, Math.max(5, parseInt(payload.limit, 10) || 25));

    // Kunci kelas jika Wali Kelas; batasi kelasAmpu jika Guru Mapel
    if (auth.user.isWaliKelas) {
      filterKelas = auth.user.idKelas;
    }

    var snap = getCachedDatabaseSnapshot(false);
    var rows = snap.siswa || [];
    if (rows.length === 0) {
      return { status: 'success', items: [], totalCount: 0, page: 1, totalPages: 1 };
    }

    var kelasMap = buildKelasMapInternal();
    var filtered = [];
    var guruKelasSet = null;
    if (auth.user.isGuruMapel && auth.user.kelasAmpu && auth.user.kelasAmpu.length > 0) {
      guruKelasSet = {};
      for (var gk = 0; gk < auth.user.kelasAmpu.length; gk++) {
        guruKelasSet[auth.user.kelasAmpu[gk]] = true;
      }
    }

    for (var i = 0; i < rows.length; i++) {
      var r = rows[i];
      var idS = String(r[COL_SISWA.ID] || '').trim();
      var nama = String(r[COL_SISWA.NAMA] || '').trim();
      if (!idS || !nama) continue;

      var nis = String(r[COL_SISWA.NIS] || '').trim();
      var nisn = String(r[COL_SISWA.NISN] || '').trim();
      var idK = String(r[COL_SISWA.ID_KELAS] || '').trim();
      var status = String(r[COL_SISWA.STATUS] || 'Aktif').trim();

      if (guruKelasSet && !guruKelasSet[idK]) continue;
      if (filterKelas && idK !== filterKelas) continue;
      if (filterStatus && status.toLowerCase() !== filterStatus.toLowerCase()) continue;

      if (search) {
        var match = (typeof matchesNormalizedSearchServer === 'function')
          ? matchesNormalizedSearchServer([nama, nis, nisn], search)
          : (nama.toLowerCase().indexOf(search) !== -1 || nis.toLowerCase().indexOf(search) !== -1 || nisn.toLowerCase().indexOf(search) !== -1);
        if (!match) continue;
      }

      var kInfo = kelasMap[idK] || null;
      filtered.push({
        idSiswa: idS,
        namaSiswa: formatNamaTitleCase(nama),
        nis: nis,
        nisn: nisn,
        idKelas: idK,
        namaKelas: kInfo ? kInfo.namaKelas : '-',
        fase: kInfo ? kInfo.fase : 'A',
        status: status,
        jenisKelamin: String(r[COL_SISWA.JENIS_KELAMIN] || '').trim().toUpperCase(),
        catatanMutasi: String(r[COL_SISWA.CATATAN_MUTASI] || '').trim()
      });
    }

    filtered.sort(function (a, b) {
      return a.namaSiswa.localeCompare(b.namaSiswa);
    });

    var totalCount = filtered.length;
    var totalPages = Math.max(1, Math.ceil(totalCount / limit));
    if (page > totalPages) page = totalPages;
    var offset = (page - 1) * limit;
    var pagedItems = filtered.slice(offset, offset + limit);

    return {
      status: 'success',
      items: pagedItems,
      totalCount: totalCount,
      page: page,
      limit: limit,
      totalPages: totalPages
    };
  } catch (err) {
    return { status: 'error', message: err.toString(), items: [], totalCount: 0 };
  }
}

function validateNisNisnServer(nis, nisn) {
  var cleanNis = String(nis || '').trim();
  var cleanNisn = String(nisn || '').trim();
  if (cleanNis && !/^[0-9]+$/.test(cleanNis)) {
    return { ok: false, message: 'No. Induk / NIS hanya boleh berisi angka.' };
  }
  if (cleanNisn && !/^[0-9]+$/.test(cleanNisn)) {
    return { ok: false, message: 'NISN hanya boleh berisi angka.' };
  }
  var warning = '';
  if (cleanNisn && cleanNisn.length !== 10) {
    warning = 'Catatan: NISN umumnya terdiri dari 10 digit angka (terisi ' + cleanNisn.length + ' digit).';
  }
  return { ok: true, nis: cleanNis, nisn: cleanNisn, warning: warning };
}

function saveSiswaItem(payload) {
  var lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    ensureDatabaseReady();
    if (!payload) return { status: 'error', message: 'Data siswa kosong.' };
    var auth = requireAuthSession(payload.sessionToken, ['Admin', 'Wali Kelas']);
    if (!auth.ok) return { status: 'error', message: auth.message };

    var idSiswa = sanitizeInputText(payload.idSiswa, 40);
    var namaSiswa = formatNamaTitleCase(sanitizeInputText(payload.namaSiswa, 140));
    var idKelas = sanitizeInputText(payload.idKelas, 40);
    if (auth.user.isWaliKelas) {
      if (!auth.user.idKelas) {
        return { status: 'error', message: 'Akun Wali Kelas Anda belum terhubung ke kelas binaan.' };
      }
      idKelas = auth.user.idKelas;
    }

    var status = sanitizeInputText(payload.status, 20) || 'Aktif';
    if (['Aktif', 'Lulus', 'Pindah'].indexOf(status) === -1) status = 'Aktif';
    var jkRaw = sanitizeInputText(payload.jenisKelamin, 5).toUpperCase();
    var jenisKelamin = (jkRaw === 'L' || jkRaw === 'P') ? jkRaw : '';
    var catatanMutasi = sanitizeInputText(payload.catatanMutasi, 180);

    if (!namaSiswa) return { status: 'error', message: 'Nama siswa wajib diisi.' };
    if (!idKelas) return { status: 'error', message: 'Kelas siswa wajib dipilih.' };

    var valRes = validateNisNisnServer(payload.nis, payload.nisn);
    if (!valRes.ok) return { status: 'error', message: valRes.message };

    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var sheet = ss.getSheetByName(SHEET_NAMES.SISWA);
    sheet.getRange('C:D').setNumberFormat('@');

    if (idSiswa) {
      var rows = sheet.getLastRow() > 1
        ? sheet.getRange(2, 1, sheet.getLastRow() - 1, DB_SCHEMA.DataSiswa.length).getDisplayValues()
        : [];
      for (var i = 0; i < rows.length; i++) {
        if (String(rows[i][COL_SISWA.ID] || '').trim() === idSiswa) {
          var existingKelas = String(rows[i][COL_SISWA.ID_KELAS] || '').trim();
          if (auth.user.isWaliKelas && existingKelas !== auth.user.idKelas) {
            return { status: 'error', message: 'Akses ditolak: Anda hanya dapat mengubah siswa di kelas binaan Anda.' };
          }
          var rRange = sheet.getRange(i + 2, 1, 1, DB_SCHEMA.DataSiswa.length);
          rRange.setValues([[idSiswa, namaSiswa, valRes.nis, valRes.nisn, idKelas, status, jenisKelamin, catatanMutasi]]);
          SpreadsheetApp.flush();
          invalidateAppCaches();
          return {
            status: 'success',
            message: 'Data siswa berhasil diperbarui.' + (valRes.warning ? ' ' + valRes.warning : ''),
            idSiswa: idSiswa
          };
        }
      }
      return { status: 'error', message: 'Siswa tidak ditemukan.' };
    } else {
      var newId = generateNextSeqId(sheet, COL_SISWA.ID, 'SIS');
      sheet.appendRow([newId, namaSiswa, valRes.nis, valRes.nisn, idKelas, status, jenisKelamin, catatanMutasi]);
      SpreadsheetApp.flush();
      invalidateAppCaches();
      return {
        status: 'success',
        message: 'Siswa baru berhasil ditambahkan.' + (valRes.warning ? ' ' + valRes.warning : ''),
        idSiswa: newId
      };
    }
  } catch (err) {
    return { status: 'error', message: err.toString() };
  } finally {
    lock.releaseLock();
  }
}

/**
 * Update cepat NIS & NISN dari halaman Input Rapor (boleh oleh Admin & Wali Kelas kelas tsb)
 */
function updateSiswaNisNisn(payload) {
  var lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    ensureDatabaseReady();
    if (!payload) return { status: 'error', message: 'Data kosong.' };
    var auth = requireAuthSession(payload.sessionToken, ['Admin', 'Wali Kelas']);
    if (!auth.ok) return { status: 'error', message: auth.message };

    var idSiswa = sanitizeInputText(payload.idSiswa, 40);
    if (!idSiswa) return { status: 'error', message: 'ID Siswa tidak valid.' };

    var valRes = validateNisNisnServer(payload.nis, payload.nisn);
    if (!valRes.ok) return { status: 'error', message: valRes.message };

    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var sheet = ss.getSheetByName(SHEET_NAMES.SISWA);
    if (!sheet || sheet.getLastRow() <= 1) return { status: 'error', message: 'Data siswa kosong.' };

    sheet.getRange('C:D').setNumberFormat('@');
    var rows = sheet.getRange(2, 1, sheet.getLastRow() - 1, DB_SCHEMA.DataSiswa.length).getDisplayValues();
    for (var i = 0; i < rows.length; i++) {
      if (String(rows[i][COL_SISWA.ID] || '').trim() === idSiswa) {
        var rowKelas = String(rows[i][COL_SISWA.ID_KELAS] || '').trim();
        if (!auth.user.isAdmin && (!auth.user.isWaliKelas || auth.user.idKelas !== rowKelas)) {
          return { status: 'error', message: 'Akses ditolak: siswa bukan berasal dari kelas Anda.' };
        }
        sheet.getRange(i + 2, COL_SISWA.NIS + 1, 1, 2).setValues([[valRes.nis, valRes.nisn]]);
        SpreadsheetApp.flush();
        invalidateAppCaches();
        return {
          status: 'success',
          message: 'NIS dan NISN berhasil disimpan.' + (valRes.warning ? ' ' + valRes.warning : ''),
          nis: valRes.nis,
          nisn: valRes.nisn
        };
      }
    }
    return { status: 'error', message: 'Siswa tidak ditemukan.' };
  } catch (err) {
    return { status: 'error', message: err.toString() };
  } finally {
    lock.releaseLock();
  }
}

/**
 * Impor banyak siswa sekaligus (dari salin-tempel Excel: Nama [TAB] NIS [TAB] NISN)
 */
function importSiswaBatch(payload) {
  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    ensureDatabaseReady();
    if (!payload) return { status: 'error', message: 'Data impor kosong.' };
    var auth = requireAuthSession(payload.sessionToken, ['Admin', 'Wali Kelas']);
    if (!auth.ok) return { status: 'error', message: auth.message };

    var idKelas = sanitizeInputText(payload.idKelas, 40);
    if (auth.user.isWaliKelas) {
      if (!auth.user.idKelas) {
        return { status: 'error', message: 'Akun Wali Kelas Anda belum terhubung ke kelas binaan.' };
      }
      idKelas = auth.user.idKelas;
    }
    var rowsInput = Array.isArray(payload.rows) ? payload.rows : [];
    if (!idKelas) return { status: 'error', message: 'Pilih kelas tujuan terlebih dahulu.' };
    if (rowsInput.length === 0) return { status: 'error', message: 'Tidak ada baris siswa untuk diimpor.' };

    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var sheet = ss.getSheetByName(SHEET_NAMES.SISWA);
    sheet.getRange('C:D').setNumberFormat('@');
    var allocId = createBatchIdAllocator(sheet, COL_SISWA.ID, 'SIS');

    var toAppend = [];
    for (var i = 0; i < rowsInput.length; i++) {
      var item = rowsInput[i] || {};
      var nama = formatNamaTitleCase(sanitizeInputText(item.namaSiswa, 140));
      if (!nama) continue;
      var nis = String(item.nis || '').replace(/[^0-9]/g, '');
      var nisn = String(item.nisn || '').replace(/[^0-9]/g, '');
      var jkIn = String(item.jenisKelamin || '').trim().toUpperCase();
      var jkClean = (jkIn === 'L' || jkIn === 'P') ? jkIn : (jkIn.indexOf('LAKI') !== -1 ? 'L' : (jkIn.indexOf('PEREMPUAN') !== -1 ? 'P' : ''));
      toAppend.push([allocId(), nama, nis, nisn, idKelas, 'Aktif', jkClean, '']);
    }

    if (toAppend.length === 0) {
      return { status: 'error', message: 'Tidak ada baris valid dengan nama siswa.' };
    }

    var startRow = sheet.getLastRow() + 1;
    sheet.getRange(startRow, 1, toAppend.length, DB_SCHEMA.DataSiswa.length).setValues(toAppend);
    SpreadsheetApp.flush();
    invalidateAppCaches();

    return {
      status: 'success',
      message: toAppend.length + ' siswa berhasil diimpor ke kelas terpilih.',
      count: toAppend.length
    };
  } catch (err) {
    return { status: 'error', message: err.toString() };
  } finally {
    lock.releaseLock();
  }
}

/**
 * ============================================================================
 * 4. MASTER PROGRAM & INDIKATOR (PER TAHUN AJARAN, SEMESTER & FASE)
 * ============================================================================
 */
function getProgramList(payload) {
  try {
    payload = payload || {};
    var auth = requireAuthSession(payload.sessionToken);
    if (!auth.ok) return { status: 'error', message: auth.message, items: [] };

    var tahun = sanitizeInputText(payload.tahunAjaran, 20);
    var semester = sanitizeInputText(payload.semester, 20);
    var fase = sanitizeInputText(payload.fase, 5).toUpperCase();
    var includeInactive = Boolean(payload.includeInactive);

    var snap = getCachedDatabaseSnapshot(false);
    var rows = snap.program || [];
    if (rows.length === 0) return { status: 'success', items: [] };

    // Hitung apakah program sudah pernah dipakai di NilaiRapor
    var usedMap = {};
    var nRows = snap.nilai || [];
    for (var n = 0; n < nRows.length; n++) {
      var pid = String(nRows[n][COL_NILAI.ID_PROGRAM] || '').trim();
      if (pid) usedMap[pid] = (usedMap[pid] || 0) + 1;
    }

    var items = [];
    for (var i = 0; i < rows.length; i++) {
      var r = rows[i];
      var idP = String(r[COL_PROGRAM.ID] || '').trim();
      if (!idP) continue;
      var rTahun = String(r[COL_PROGRAM.TAHUN] || '').trim();
      var rSem = String(r[COL_PROGRAM.SEMESTER] || '').trim();
      var rFase = String(r[COL_PROGRAM.FASE] || '').trim().toUpperCase();
      var rStatus = String(r[COL_PROGRAM.STATUS] || 'Aktif').trim();

      if (tahun && rTahun !== tahun) continue;
      if (semester && rSem.toLowerCase() !== semester.toLowerCase()) continue;
      if (fase && rFase !== fase) continue;
      if (!includeInactive && rStatus.toLowerCase() !== 'aktif') continue;

      items.push({
        idProgram: idP,
        tahunAjaran: rTahun,
        semester: rSem,
        fase: rFase,
        urutan: parseInt(r[COL_PROGRAM.URUTAN], 10) || (i + 1),
        namaProgram: String(r[COL_PROGRAM.NAMA] || '').trim(),
        deskripsiIndikator: String(r[COL_PROGRAM.DESKRIPSI] || '').trim(),
        status: rStatus,
        jumlahNilaiTerkait: usedMap[idP] || 0
      });
    }

    items.sort(function (a, b) {
      if (a.tahunAjaran !== b.tahunAjaran) return a.tahunAjaran.localeCompare(b.tahunAjaran);
      if (a.semester !== b.semester) return a.semester.localeCompare(b.semester);
      if (a.fase !== b.fase) return a.fase.localeCompare(b.fase);
      return a.urutan - b.urutan;
    });

    return { status: 'success', items: items };
  } catch (err) {
    return { status: 'error', message: err.toString(), items: [] };
  }
}

function saveProgramItem(payload) {
  var lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    ensureDatabaseReady();
    if (!payload) return { status: 'error', message: 'Data program kosong.' };
    var auth = requireAuthSession(payload.sessionToken, 'Admin');
    if (!auth.ok) return { status: 'error', message: auth.message };

    var idProgram = sanitizeInputText(payload.idProgram, 40);
    var tahun = sanitizeInputText(payload.tahunAjaran, 20);
    var semester = sanitizeInputText(payload.semester, 20) === 'Genap' ? 'Genap' : 'Ganjil';
    var fase = sanitizeInputText(payload.fase, 5).toUpperCase();
    if (['A', 'B', 'C'].indexOf(fase) === -1) fase = 'A';
    var urutan = Math.max(1, parseInt(payload.urutan, 10) || 1);
    var namaProgram = sanitizeInputText(payload.namaProgram, 160);
    var deskripsi = sanitizeInputText(payload.deskripsiIndikator, 500);
    var status = sanitizeInputText(payload.status, 20) === 'Nonaktif' ? 'Nonaktif' : 'Aktif';

    if (!tahun) return { status: 'error', message: 'Tahun ajaran wajib diisi.' };
    if (!namaProgram) return { status: 'error', message: 'Nama program wajib diisi.' };
    if (!deskripsi) return { status: 'error', message: 'Deskripsi indikator wajib diisi.' };

    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var sheet = ss.getSheetByName(SHEET_NAMES.PROGRAM);

    if (idProgram) {
      var rows = sheet.getLastRow() > 1
        ? sheet.getRange(2, 1, sheet.getLastRow() - 1, DB_SCHEMA.MasterProgram.length).getDisplayValues()
        : [];
      for (var i = 0; i < rows.length; i++) {
        if (String(rows[i][COL_PROGRAM.ID] || '').trim() === idProgram) {
          sheet.getRange(i + 2, 1, 1, DB_SCHEMA.MasterProgram.length).setValues([[
            idProgram, tahun, semester, fase, urutan, namaProgram, deskripsi, status
          ]]);
          SpreadsheetApp.flush();
          invalidateAppCaches();
          return {
            status: 'success',
            message: 'Program & indikator berhasil diperbarui.',
            idProgram: idProgram
          };
        }
      }
      return { status: 'error', message: 'Program tidak ditemukan.' };
    } else {
      var newId = generateNextSeqId(sheet, COL_PROGRAM.ID, 'PRG');
      sheet.appendRow([newId, tahun, semester, fase, urutan, namaProgram, deskripsi, status]);
      SpreadsheetApp.flush();
      invalidateAppCaches();
      return {
        status: 'success',
        message: 'Program & indikator berhasil ditambahkan.',
        idProgram: newId
      };
    }
  } catch (err) {
    return { status: 'error', message: err.toString() };
  } finally {
    lock.releaseLock();
  }
}

/**
 * Menyimpan beberapa program sekaligus sesuai urutan antrean yang dipilih
 */
function saveProgramBatch(payload) {
  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    ensureDatabaseReady();
    if (!payload) return { status: 'error', message: 'Data program kosong.' };
    var auth = requireAuthSession(payload.sessionToken, 'Admin');
    if (!auth.ok) return { status: 'error', message: auth.message };

    var tahun = sanitizeInputText(payload.tahunAjaran, 20);
    var semester = sanitizeInputText(payload.semester, 20) === 'Genap' ? 'Genap' : 'Ganjil';
    var fase = sanitizeInputText(payload.fase, 5).toUpperCase();
    if (['A', 'B', 'C'].indexOf(fase) === -1) fase = 'A';
    var status = sanitizeInputText(payload.status, 20) === 'Nonaktif' ? 'Nonaktif' : 'Aktif';
    var items = Array.isArray(payload.items) ? payload.items : [];

    if (!tahun) return { status: 'error', message: 'Tahun ajaran wajib diisi.' };
    if (items.length === 0) return { status: 'error', message: 'Belum ada program di dalam daftar.' };

    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var sheet = ss.getSheetByName(SHEET_NAMES.PROGRAM);
    var existingRows = sheet.getLastRow() > 1
      ? sheet.getRange(2, 1, sheet.getLastRow() - 1, DB_SCHEMA.MasterProgram.length).getDisplayValues()
      : [];

    var maxUrutan = 0;
    for (var r = 0; r < existingRows.length; r++) {
      var row = existingRows[r];
      if (String(row[COL_PROGRAM.TAHUN] || '').trim() === tahun &&
          String(row[COL_PROGRAM.SEMESTER] || '').trim().toLowerCase() === semester.toLowerCase() &&
          String(row[COL_PROGRAM.FASE] || '').trim().toUpperCase() === fase) {
        var u = parseInt(row[COL_PROGRAM.URUTAN], 10) || 0;
        if (u > maxUrutan) maxUrutan = u;
      }
    }

    var allocId = createBatchIdAllocator(sheet, COL_PROGRAM.ID, 'PRG');
    var toAppend = [];
    for (var i = 0; i < items.length; i++) {
      var it = items[i] || {};
      var namaProg = sanitizeInputText(it.namaProgram, 160);
      var deskripsi = sanitizeInputText(it.deskripsiIndikator, 500);
      if (!namaProg || !deskripsi) continue;
      maxUrutan += 1;
      toAppend.push([allocId(), tahun, semester, fase, maxUrutan, namaProg, deskripsi, status]);
    }

    if (toAppend.length === 0) {
      return { status: 'error', message: 'Pastikan nama program dan deskripsi indikator terisi.' };
    }

    sheet.getRange(sheet.getLastRow() + 1, 1, toAppend.length, DB_SCHEMA.MasterProgram.length).setValues(toAppend);
    SpreadsheetApp.flush();
    invalidateAppCaches();

    return {
      status: 'success',
      message: toAppend.length + ' program & indikator berhasil ditambahkan secara berurutan.',
      count: toAppend.length
    };
  } catch (err) {
    return { status: 'error', message: err.toString() };
  } finally {
    lock.releaseLock();
  }
}

/**
 * Menggeser urutan program naik/turun pada periode & fase yang sama
 */
function moveProgramOrder(payload) {
  var lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    ensureDatabaseReady();
    if (!payload) return { status: 'error', message: 'Data kosong.' };
    var auth = requireAuthSession(payload.sessionToken, 'Admin');
    if (!auth.ok) return { status: 'error', message: auth.message };

    var idProgram = sanitizeInputText(payload.idProgram, 40);
    var direction = parseInt(payload.direction, 10) < 0 ? -1 : 1;
    if (!idProgram) return { status: 'error', message: 'ID Program tidak valid.' };

    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var sheet = ss.getSheetByName(SHEET_NAMES.PROGRAM);
    if (!sheet || sheet.getLastRow() <= 1) return { status: 'error', message: 'Data program kosong.' };

    var rows = sheet.getRange(2, 1, sheet.getLastRow() - 1, DB_SCHEMA.MasterProgram.length).getDisplayValues();
    var targetMeta = null;
    for (var i = 0; i < rows.length; i++) {
      if (String(rows[i][COL_PROGRAM.ID] || '').trim() === idProgram) {
        targetMeta = {
          tahun: String(rows[i][COL_PROGRAM.TAHUN] || '').trim(),
          sem: String(rows[i][COL_PROGRAM.SEMESTER] || '').trim().toLowerCase(),
          fase: String(rows[i][COL_PROGRAM.FASE] || '').trim().toUpperCase()
        };
        break;
      }
    }
    if (!targetMeta) return { status: 'error', message: 'Program tidak ditemukan.' };

    var peers = [];
    for (var j = 0; j < rows.length; j++) {
      if (String(rows[j][COL_PROGRAM.TAHUN] || '').trim() === targetMeta.tahun &&
          String(rows[j][COL_PROGRAM.SEMESTER] || '').trim().toLowerCase() === targetMeta.sem &&
          String(rows[j][COL_PROGRAM.FASE] || '').trim().toUpperCase() === targetMeta.fase) {
        peers.push({
          rowNum: j + 2,
          idProgram: String(rows[j][COL_PROGRAM.ID] || '').trim(),
          urutan: parseInt(rows[j][COL_PROGRAM.URUTAN], 10) || (j + 1)
        });
      }
    }
    peers.sort(function (a, b) { return a.urutan - b.urutan; });

    var idx = -1;
    for (var k = 0; k < peers.length; k++) {
      peers[k].urutan = k + 1;
      if (peers[k].idProgram === idProgram) idx = k;
    }

    var swapIdx = idx + direction;
    if (idx === -1 || swapIdx < 0 || swapIdx >= peers.length) {
      return { status: 'success', message: 'Urutan sudah berada di batas.' };
    }

    var tmp = peers[idx].urutan;
    peers[idx].urutan = peers[swapIdx].urutan;
    peers[swapIdx].urutan = tmp;

    for (var m = 0; m < peers.length; m++) {
      sheet.getRange(peers[m].rowNum, COL_PROGRAM.URUTAN + 1).setValue(peers[m].urutan);
    }

    SpreadsheetApp.flush();
    invalidateAppCaches();
    return { status: 'success', message: 'Urutan program berhasil diperbarui.' };
  } catch (err) {
    return { status: 'error', message: err.toString() };
  } finally {
    lock.releaseLock();
  }
}

/**
 * Menyalin seluruh program aktif (dan template catatannya) dari periode sumber ke periode target
 */
function copyProgramsFromPeriod(payload) {
  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    ensureDatabaseReady();
    if (!payload) return { status: 'error', message: 'Data salin periode kosong.' };
    var auth = requireAuthSession(payload.sessionToken, 'Admin');
    if (!auth.ok) return { status: 'error', message: auth.message };

    var srcTahun = sanitizeInputText(payload.srcTahun, 20);
    var srcSem = sanitizeInputText(payload.srcSemester, 20);
    var srcFase = sanitizeInputText(payload.srcFase, 5).toUpperCase();
    var dstTahun = sanitizeInputText(payload.dstTahun, 20);
    var dstSem = sanitizeInputText(payload.dstSemester, 20) === 'Genap' ? 'Genap' : 'Ganjil';
    var dstFase = sanitizeInputText(payload.dstFase, 5).toUpperCase();

    if (!srcTahun || !srcSem || !srcFase || !dstTahun || !dstSem || !dstFase) {
      return { status: 'error', message: 'Periode sumber dan periode tujuan wajib lengkap.' };
    }
    if (srcTahun === dstTahun && srcSem === dstSem && srcFase === dstFase) {
      return { status: 'error', message: 'Periode tujuan harus berbeda dari periode sumber.' };
    }

    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var sheetProg = ss.getSheetByName(SHEET_NAMES.PROGRAM);
    if (!sheetProg || sheetProg.getLastRow() <= 1) {
      return { status: 'error', message: 'Belum ada data program untuk disalin.' };
    }

    var pRows = sheetProg.getRange(2, 1, sheetProg.getLastRow() - 1, DB_SCHEMA.MasterProgram.length).getDisplayValues();
    var sourceItems = [];
    var existingTargetNames = {};

    for (var i = 0; i < pRows.length; i++) {
      var r = pRows[i];
      var rTahun = String(r[COL_PROGRAM.TAHUN] || '').trim();
      var rSem = String(r[COL_PROGRAM.SEMESTER] || '').trim();
      var rFase = String(r[COL_PROGRAM.FASE] || '').trim().toUpperCase();
      var rNama = String(r[COL_PROGRAM.NAMA] || '').trim();
      var rStatus = String(r[COL_PROGRAM.STATUS] || 'Aktif').trim();

      if (rTahun === srcTahun && rSem.toLowerCase() === srcSem.toLowerCase() && rFase === srcFase && rStatus.toLowerCase() === 'aktif') {
        sourceItems.push({
          oldId: String(r[COL_PROGRAM.ID] || '').trim(),
          urutan: parseInt(r[COL_PROGRAM.URUTAN], 10) || (i + 1),
          namaProgram: rNama,
          deskripsi: String(r[COL_PROGRAM.DESKRIPSI] || '').trim()
        });
      }
      if (rTahun === dstTahun && rSem.toLowerCase() === dstSem.toLowerCase() && rFase === dstFase) {
        existingTargetNames[rNama.toLowerCase()] = true;
      }
    }

    if (sourceItems.length === 0) {
      return { status: 'error', message: 'Tidak ada program aktif pada periode sumber tersebut.' };
    }

    // Baca template catatan untuk ikut disalin
    var sheetTpl = ss.getSheetByName(SHEET_NAMES.TEMPLATE);
    var tplMap = {};
    if (sheetTpl && sheetTpl.getLastRow() > 1) {
      var tRows = sheetTpl.getRange(2, 1, sheetTpl.getLastRow() - 1, DB_SCHEMA.TemplateCatatan.length).getDisplayValues();
      for (var t = 0; t < tRows.length; t++) {
        var pId = String(tRows[t][COL_TEMPLATE.ID_PROGRAM] || '').trim();
        if (!tplMap[pId]) tplMap[pId] = [];
        tplMap[pId].push({
          level: String(tRows[t][COL_TEMPLATE.LEVEL] || '').trim(),
          teks: String(tRows[t][COL_TEMPLATE.TEKS] || '').trim()
        });
      }
    }

    var allocPrgId = createBatchIdAllocator(sheetProg, COL_PROGRAM.ID, 'PRG');
    var newProgRows = [];
    var newTplRows = [];

    for (var s = 0; s < sourceItems.length; s++) {
      var src = sourceItems[s];
      if (existingTargetNames[src.namaProgram.toLowerCase()]) continue;
      var newId = allocPrgId();
      newProgRows.push([newId, dstTahun, dstSem, dstFase, src.urutan, src.namaProgram, src.deskripsi, 'Aktif']);
      var srcTpls = tplMap[src.oldId] || [];
      for (var k = 0; k < srcTpls.length; k++) {
        newTplRows.push([newId, srcTpls[k].level, srcTpls[k].teks]);
      }
    }

    if (newProgRows.length === 0) {
      return { status: 'error', message: 'Semua program dari sumber sudah ada di periode tujuan.' };
    }

    sheetProg.getRange(sheetProg.getLastRow() + 1, 1, newProgRows.length, DB_SCHEMA.MasterProgram.length).setValues(newProgRows);
    if (newTplRows.length > 0 && sheetTpl) {
      sheetTpl.getRange(sheetTpl.getLastRow() + 1, 1, newTplRows.length, DB_SCHEMA.TemplateCatatan.length).setValues(newTplRows);
    }

    SpreadsheetApp.flush();
    invalidateAppCaches();

    return {
      status: 'success',
      message: newProgRows.length + ' program & indikator berhasil disalin ke TP ' + dstTahun + ' ' + dstSem + ' Fase ' + dstFase + '.',
      count: newProgRows.length
    };
  } catch (err) {
    return { status: 'error', message: err.toString() };
  } finally {
    lock.releaseLock();
  }
}

/**
 * ============================================================================
 * 5. TEMPLATE CATATAN OTOMATIS PER PROGRAM & LEVEL (1-4)
 * ============================================================================
 */
function getTemplateCatatanByProgram(payload) {
  try {
    payload = payload || {};
    var auth = requireAuthSession(payload.sessionToken);
    if (!auth.ok) return { status: 'error', message: auth.message, templates: {} };

    var snap = getCachedDatabaseSnapshot(false);
    var rows = snap.template || [];
    var map = {};
    for (var i = 0; i < rows.length; i++) {
      var pid = String(rows[i][COL_TEMPLATE.ID_PROGRAM] || '').trim();
      var lvl = String(rows[i][COL_TEMPLATE.LEVEL] || '').trim();
      var teks = String(rows[i][COL_TEMPLATE.TEKS] || '').trim();
      if (!pid || !lvl) continue;
      if (!map[pid]) map[pid] = {};
      map[pid][lvl] = teks;
    }
    return { status: 'success', templates: map };
  } catch (err) {
    return { status: 'error', message: err.toString(), templates: {} };
  }
}

function saveTemplateCatatanProgram(payload) {
  var lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    ensureDatabaseReady();
    if (!payload) return { status: 'error', message: 'Data template kosong.' };
    var auth = requireAuthSession(payload.sessionToken, 'Admin');
    if (!auth.ok) return { status: 'error', message: auth.message };

    var idProgram = sanitizeInputText(payload.idProgram, 40);
    var levels = payload.levels || {};
    if (!idProgram) return { status: 'error', message: 'Pilih program terlebih dahulu.' };

    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var sheet = ss.getSheetByName(SHEET_NAMES.TEMPLATE);
    var existingRows = sheet.getLastRow() > 1
      ? sheet.getRange(2, 1, sheet.getLastRow() - 1, DB_SCHEMA.TemplateCatatan.length).getDisplayValues()
      : [];

    var rowMap = {};
    for (var i = 0; i < existingRows.length; i++) {
      var pid = String(existingRows[i][COL_TEMPLATE.ID_PROGRAM] || '').trim();
      var lvl = String(existingRows[i][COL_TEMPLATE.LEVEL] || '').trim();
      if (pid === idProgram && lvl) {
        rowMap[lvl] = i + 2;
      }
    }

    var toAppend = [];
    for (var l = 1; l <= 4; l++) {
      var key = String(l);
      var teks = sanitizeInputText(levels[key], 500);
      if (rowMap[key]) {
        sheet.getRange(rowMap[key], COL_TEMPLATE.TEKS + 1).setValue(teks);
      } else if (teks) {
        toAppend.push([idProgram, l, teks]);
      }
    }

    if (toAppend.length > 0) {
      sheet.getRange(sheet.getLastRow() + 1, 1, toAppend.length, DB_SCHEMA.TemplateCatatan.length).setValues(toAppend);
    }

    SpreadsheetApp.flush();
    invalidateAppCaches();

    return { status: 'success', message: 'Template catatan untuk program ini berhasil disimpan.' };
  } catch (err) {
    return { status: 'error', message: err.toString() };
  } finally {
    lock.releaseLock();
  }
}

/**
 * ============================================================================
 * 6. OPERASI HAPUS DATA MASTER (DENGAN PROTEKSI INTEGRITAS DATA)
 * ============================================================================
 */
function deleteSheetRowsByMatcher(sheet, colCount, matchFn) {
  if (!sheet || sheet.getLastRow() <= 1) return 0;
  var rows = sheet.getRange(2, 1, sheet.getLastRow() - 1, colCount).getDisplayValues();
  var deleted = 0;
  for (var i = rows.length - 1; i >= 0; i--) {
    if (matchFn(rows[i], i)) {
      sheet.deleteRow(i + 2);
      deleted += 1;
    }
  }
  return deleted;
}

function deleteProgramItem(payload) {
  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    ensureDatabaseReady();
    if (!payload) return { status: 'error', message: 'Data kosong.' };
    var auth = requireAuthSession(payload.sessionToken, 'Admin');
    if (!auth.ok) return { status: 'error', message: auth.message };

    var idProgram = sanitizeInputText(payload.idProgram, 40);
    var forceDelete = Boolean(payload.forceDelete);
    if (!idProgram) return { status: 'error', message: 'ID Program tidak valid.' };

    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var sheetProg = ss.getSheetByName(SHEET_NAMES.PROGRAM);
    if (!sheetProg || sheetProg.getLastRow() <= 1) {
      return { status: 'error', message: 'Data program kosong.' };
    }

    var pRows = sheetProg.getRange(2, 1, sheetProg.getLastRow() - 1, DB_SCHEMA.MasterProgram.length).getDisplayValues();
    var targetRowIdx = -1;
    var targetMeta = null;
    for (var i = 0; i < pRows.length; i++) {
      if (String(pRows[i][COL_PROGRAM.ID] || '').trim() === idProgram) {
        targetRowIdx = i;
        targetMeta = {
          tahun: String(pRows[i][COL_PROGRAM.TAHUN] || '').trim(),
          sem: String(pRows[i][COL_PROGRAM.SEMESTER] || '').trim().toLowerCase(),
          fase: String(pRows[i][COL_PROGRAM.FASE] || '').trim().toUpperCase(),
          nama: String(pRows[i][COL_PROGRAM.NAMA] || '').trim()
        };
        break;
      }
    }
    if (targetRowIdx === -1) return { status: 'error', message: 'Program tidak ditemukan.' };

    var sheetNilai = ss.getSheetByName(SHEET_NAMES.NILAI);
    var relatedCount = 0;
    if (sheetNilai && sheetNilai.getLastRow() > 1) {
      var nRows = sheetNilai.getRange(2, 1, sheetNilai.getLastRow() - 1, DB_SCHEMA.NilaiRapor.length).getDisplayValues();
      for (var n = 0; n < nRows.length; n++) {
        if (String(nRows[n][COL_NILAI.ID_PROGRAM] || '').trim() === idProgram) {
          relatedCount += 1;
        }
      }
    }

    if (relatedCount > 0 && !forceDelete) {
      return {
        status: 'confirm_required',
        relatedCount: relatedCount,
        message: 'Program "' + targetMeta.nama + '" sudah memiliki ' + relatedCount + ' nilai siswa. Menghapus permanen akan ikut menghapus nilai rapor pada program tersebut. Lanjutkan hapus permanen?'
      };
    }

    sheetProg.deleteRow(targetRowIdx + 2);

    var sheetTpl = ss.getSheetByName(SHEET_NAMES.TEMPLATE);
    deleteSheetRowsByMatcher(sheetTpl, DB_SCHEMA.TemplateCatatan.length, function (r) {
      return String(r[COL_TEMPLATE.ID_PROGRAM] || '').trim() === idProgram;
    });

    if (relatedCount > 0 && sheetNilai) {
      deleteSheetRowsByMatcher(sheetNilai, DB_SCHEMA.NilaiRapor.length, function (r) {
        return String(r[COL_NILAI.ID_PROGRAM] || '').trim() === idProgram;
      });
    }

    // Rapikan ulang nomor urutan program tersisa pada periode & fase yang sama
    if (sheetProg.getLastRow() > 1) {
      var remainRows = sheetProg.getRange(2, 1, sheetProg.getLastRow() - 1, DB_SCHEMA.MasterProgram.length).getDisplayValues();
      var peers = [];
      for (var j = 0; j < remainRows.length; j++) {
        if (String(remainRows[j][COL_PROGRAM.TAHUN] || '').trim() === targetMeta.tahun &&
            String(remainRows[j][COL_PROGRAM.SEMESTER] || '').trim().toLowerCase() === targetMeta.sem &&
            String(remainRows[j][COL_PROGRAM.FASE] || '').trim().toUpperCase() === targetMeta.fase) {
          peers.push({
            rowNum: j + 2,
            urutan: parseInt(remainRows[j][COL_PROGRAM.URUTAN], 10) || (j + 1)
          });
        }
      }
      peers.sort(function (a, b) { return a.urutan - b.urutan; });
      for (var k = 0; k < peers.length; k++) {
        sheetProg.getRange(peers[k].rowNum, COL_PROGRAM.URUTAN + 1).setValue(k + 1);
      }
    }

    SpreadsheetApp.flush();
    invalidateAppCaches();
    return {
      status: 'success',
      message: 'Program "' + targetMeta.nama + '" berhasil dihapus dan urutan diperbarui.'
    };
  } catch (err) {
    return { status: 'error', message: err.toString() };
  } finally {
    lock.releaseLock();
  }
}

function deleteKelasItem(payload) {
  var lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    ensureDatabaseReady();
    if (!payload) return { status: 'error', message: 'Data kosong.' };
    var auth = requireAuthSession(payload.sessionToken, 'Admin');
    if (!auth.ok) return { status: 'error', message: auth.message };

    var idKelas = sanitizeInputText(payload.idKelas, 40);
    if (!idKelas) return { status: 'error', message: 'ID Kelas tidak valid.' };

    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var sheetSiswa = ss.getSheetByName(SHEET_NAMES.SISWA);
    if (sheetSiswa && sheetSiswa.getLastRow() > 1) {
      var sRows = sheetSiswa.getRange(2, 1, sheetSiswa.getLastRow() - 1, DB_SCHEMA.DataSiswa.length).getDisplayValues();
      var stuCount = 0;
      for (var s = 0; s < sRows.length; s++) {
        if (String(sRows[s][COL_SISWA.ID_KELAS] || '').trim() === idKelas) {
          stuCount += 1;
        }
      }
      if (stuCount > 0) {
        return {
          status: 'error',
          message: 'Kelas tidak dapat dihapus karena masih memiliki ' + stuCount + ' siswa terdaftar. Pindahkan atau hapus siswa terlebih dahulu.'
        };
      }
    }

    var sheetKelas = ss.getSheetByName(SHEET_NAMES.KELAS);
    var deletedName = '';
    var deleted = deleteSheetRowsByMatcher(sheetKelas, DB_SCHEMA.DataKelas.length, function (r) {
      if (String(r[COL_KELAS.ID] || '').trim() === idKelas) {
        deletedName = String(r[COL_KELAS.NAMA] || '').trim();
        return true;
      }
      return false;
    });

    if (deleted === 0) return { status: 'error', message: 'Kelas tidak ditemukan.' };

    // Lepaskan tautan kelas pada akun pengguna Wali Kelas jika ada
    var sheetUser = ss.getSheetByName(SHEET_NAMES.PENGGUNA);
    if (sheetUser && sheetUser.getLastRow() > 1) {
      var uRows = sheetUser.getRange(2, 1, sheetUser.getLastRow() - 1, DB_SCHEMA.DataPengguna.length).getDisplayValues();
      for (var u = 0; u < uRows.length; u++) {
        if (String(uRows[u][COL_PENGGUNA.ID_KELAS] || '').trim() === idKelas) {
          sheetUser.getRange(u + 2, COL_PENGGUNA.ID_KELAS + 1).setValue('');
        }
      }
    }

    SpreadsheetApp.flush();
    invalidateAppCaches();
    return { status: 'success', message: 'Kelas ' + deletedName + ' berhasil dihapus.' };
  } catch (err) {
    return { status: 'error', message: err.toString() };
  } finally {
    lock.releaseLock();
  }
}

function deleteSiswaItem(payload) {
  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    ensureDatabaseReady();
    if (!payload) return { status: 'error', message: 'Data kosong.' };
    var auth = requireAuthSession(payload.sessionToken, ['Admin', 'Wali Kelas']);
    if (!auth.ok) return { status: 'error', message: auth.message };

    var idSiswa = sanitizeInputText(payload.idSiswa, 40);
    if (!idSiswa) return { status: 'error', message: 'ID Siswa tidak valid.' };

    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var sheetSiswa = ss.getSheetByName(SHEET_NAMES.SISWA);
    if (!sheetSiswa || sheetSiswa.getLastRow() <= 1) {
      return { status: 'error', message: 'Siswa tidak ditemukan.' };
    }

    if (auth.user.isWaliKelas) {
      var checkRows = sheetSiswa.getRange(2, 1, sheetSiswa.getLastRow() - 1, DB_SCHEMA.DataSiswa.length).getDisplayValues();
      var foundKelas = '';
      var foundMatch = false;
      for (var c = 0; c < checkRows.length; c++) {
        if (String(checkRows[c][COL_SISWA.ID] || '').trim() === idSiswa) {
          foundMatch = true;
          foundKelas = String(checkRows[c][COL_SISWA.ID_KELAS] || '').trim();
          break;
        }
      }
      if (!foundMatch) return { status: 'error', message: 'Siswa tidak ditemukan.' };
      if (foundKelas !== auth.user.idKelas) {
        return { status: 'error', message: 'Akses ditolak: Anda hanya dapat menghapus siswa di kelas binaan Anda.' };
      }
    }

    var deletedName = '';
    var deleted = deleteSheetRowsByMatcher(sheetSiswa, DB_SCHEMA.DataSiswa.length, function (r) {
      if (String(r[COL_SISWA.ID] || '').trim() === idSiswa) {
        deletedName = String(r[COL_SISWA.NAMA] || '').trim();
        return true;
      }
      return false;
    });

    if (deleted === 0) return { status: 'error', message: 'Siswa tidak ditemukan.' };

    var sheetNilai = ss.getSheetByName(SHEET_NAMES.NILAI);
    var deletedNilai = deleteSheetRowsByMatcher(sheetNilai, DB_SCHEMA.NilaiRapor.length, function (r) {
      return String(r[COL_NILAI.ID_SISWA] || '').trim() === idSiswa;
    });

    SpreadsheetApp.flush();
    invalidateAppCaches();
    return {
      status: 'success',
      message: 'Siswa "' + deletedName + '" berhasil dihapus' + (deletedNilai > 0 ? ' beserta ' + deletedNilai + ' catatan nilainya.' : '.')
    };
  } catch (err) {
    return { status: 'error', message: err.toString() };
  } finally {
    lock.releaseLock();
  }
}

/**
 * Menghapus semua baris data di bawah header tanpa menghapus baris judul (baris 1).
 */
function clearSheetDataRowsSafe(sheet) {
  if (!sheet) return 0;
  var lastRow = sheet.getLastRow();
  if (lastRow <= 1) return 0;
  var count = lastRow - 1;
  sheet.deleteRows(2, count);
  return count;
}

/**
 * Reset Data Selektif Khusus Admin (Mendukung per kategori / periode / kelas)
 */
function resetDatabaseSelective(payload) {
  var lock = LockService.getScriptLock();
  lock.waitLock(25000);
  try {
    ensureDatabaseReady();
    if (!payload) return { status: 'error', message: 'Data permintaan reset kosong.' };
    var auth = requireAuthSession(payload.sessionToken, 'Admin');
    if (!auth.ok) return { status: 'error', message: auth.message };

    var confirmText = String(payload.confirmText || '').trim().toUpperCase();
    if (confirmText !== 'RESET') {
      return { status: 'error', message: 'Konfirmasi tidak valid. Ketik kata RESET untuk melanjutkan.' };
    }

    var category = sanitizeInputText(payload.category, 40);
    var tahunAjaran = sanitizeInputText(payload.tahunAjaran, 20);
    var semester = sanitizeInputText(payload.semester, 20);
    var idKelas = sanitizeInputText(payload.idKelas, 40);

    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var sheetNilai = ss.getSheetByName(SHEET_NAMES.NILAI);
    var sheetProgram = ss.getSheetByName(SHEET_NAMES.PROGRAM);
    var sheetTemplate = ss.getSheetByName(SHEET_NAMES.TEMPLATE);
    var sheetSiswa = ss.getSheetByName(SHEET_NAMES.SISWA);
    var sheetKelas = ss.getSheetByName(SHEET_NAMES.KELAS);
    var sheetUser = ss.getSheetByName(SHEET_NAMES.PENGGUNA);

    var summaryParts = [];

    if (category === 'nilai_periode') {
      if (!tahunAjaran || !semester) {
        return { status: 'error', message: 'Pilih Tahun Ajaran dan Semester untuk reset nilai periode.' };
      }

      var allowedSiswaIds = null;
      if (idKelas) {
        allowedSiswaIds = {};
        if (sheetSiswa && sheetSiswa.getLastRow() > 1) {
          var sRows = sheetSiswa.getRange(2, 1, sheetSiswa.getLastRow() - 1, DB_SCHEMA.DataSiswa.length).getDisplayValues();
          for (var si = 0; si < sRows.length; si++) {
            if (String(sRows[si][COL_SISWA.ID_KELAS] || '').trim() === idKelas) {
              allowedSiswaIds[String(sRows[si][COL_SISWA.ID] || '').trim()] = true;
            }
          }
        }
      }

      var delNilaiP = deleteSheetRowsByMatcher(sheetNilai, DB_SCHEMA.NilaiRapor.length, function (r) {
        var matchPeriode = String(r[COL_NILAI.TAHUN] || '').trim() === tahunAjaran &&
          String(r[COL_NILAI.SEMESTER] || '').trim() === semester;
        if (!matchPeriode) return false;
        if (allowedSiswaIds !== null) {
          return !!allowedSiswaIds[String(r[COL_NILAI.ID_SISWA] || '').trim()];
        }
        return true;
      });
      summaryParts.push(delNilaiP + ' baris nilai (' + tahunAjaran + ' ' + semester + (idKelas ? ', kelas terpilih' : ', semua kelas') + ')');

    } else if (category === 'nilai_semua') {
      var delAllNilai = clearSheetDataRowsSafe(sheetNilai);
      summaryParts.push(delAllNilai + ' seluruh baris nilai rapor');

    } else if (category === 'program_periode') {
      if (!tahunAjaran || !semester) {
        return { status: 'error', message: 'Pilih Tahun Ajaran dan Semester untuk reset program.' };
      }
      var deletedProgIds = {};
      var delProg = deleteSheetRowsByMatcher(sheetProgram, DB_SCHEMA.MasterProgram.length, function (r) {
        if (String(r[COL_PROGRAM.TAHUN] || '').trim() === tahunAjaran &&
            String(r[COL_PROGRAM.SEMESTER] || '').trim() === semester) {
          deletedProgIds[String(r[COL_PROGRAM.ID] || '').trim()] = true;
          return true;
        }
        return false;
      });
      var delTpl = deleteSheetRowsByMatcher(sheetTemplate, DB_SCHEMA.TemplateCatatan.length, function (r) {
        return !!deletedProgIds[String(r[COL_TEMPLATE.ID_PROGRAM] || '').trim()];
      });
      summaryParts.push(delProg + ' program & ' + delTpl + ' template catatan (' + tahunAjaran + ' ' + semester + ')');

    } else if (category === 'siswa_kelas') {
      if (!idKelas) {
        return { status: 'error', message: 'Pilih kelas terlebih dahulu untuk mereset data siswa per kelas.' };
      }
      var deletedSiswaIds = {};
      var delSiswaK = deleteSheetRowsByMatcher(sheetSiswa, DB_SCHEMA.DataSiswa.length, function (r) {
        if (String(r[COL_SISWA.ID_KELAS] || '').trim() === idKelas) {
          deletedSiswaIds[String(r[COL_SISWA.ID] || '').trim()] = true;
          return true;
        }
        return false;
      });
      var delNilaiSK = deleteSheetRowsByMatcher(sheetNilai, DB_SCHEMA.NilaiRapor.length, function (r) {
        return !!deletedSiswaIds[String(r[COL_NILAI.ID_SISWA] || '').trim()];
      });
      summaryParts.push(delSiswaK + ' siswa & ' + delNilaiSK + ' baris nilai terkait');

    } else if (category === 'siswa_semua') {
      var delAllSiswa = clearSheetDataRowsSafe(sheetSiswa);
      var delNilaiSS = clearSheetDataRowsSafe(sheetNilai);
      summaryParts.push(delAllSiswa + ' seluruh siswa & ' + delNilaiSS + ' baris nilai rapor');

    } else if (category === 'kelas_semua') {
      var delAllKelas = clearSheetDataRowsSafe(sheetKelas);
      var delSiswaKS = clearSheetDataRowsSafe(sheetSiswa);
      var delNilaiKS = clearSheetDataRowsSafe(sheetNilai);
      if (sheetUser && sheetUser.getLastRow() > 1) {
        var uRows = sheetUser.getRange(2, 1, sheetUser.getLastRow() - 1, DB_SCHEMA.DataPengguna.length).getDisplayValues();
        for (var u = 0; u < uRows.length; u++) {
          if (String(uRows[u][COL_PENGGUNA.ID_KELAS] || '').trim() !== '') {
            sheetUser.getRange(u + 2, COL_PENGGUNA.ID_KELAS + 1).setValue('');
          }
        }
      }
      summaryParts.push(delAllKelas + ' kelas, ' + delSiswaKS + ' siswa, dan ' + delNilaiKS + ' baris nilai (tautan wali kelas dilepas)');

    } else if (category === 'total_kecuali_admin') {
      var cNilai = clearSheetDataRowsSafe(sheetNilai);
      var cTpl = clearSheetDataRowsSafe(sheetTemplate);
      var cProg = clearSheetDataRowsSafe(sheetProgram);
      var cSiswa = clearSheetDataRowsSafe(sheetSiswa);
      var cKelas = clearSheetDataRowsSafe(sheetKelas);
      clearSheetDataRowsSafe(ss.getSheetByName(SHEET_NAMES.KONFIG_SAS));
      clearSheetDataRowsSafe(ss.getSheetByName(SHEET_NAMES.SKOR_SAS));
      clearSheetDataRowsSafe(ss.getSheetByName(SHEET_NAMES.NILAI_AKAD));
      clearSheetDataRowsSafe(ss.getSheetByName(SHEET_NAMES.KONFIG_PD));
      clearSheetDataRowsSafe(ss.getSheetByName(SHEET_NAMES.DATA_PD));
      clearSheetDataRowsSafe(ss.getSheetByName(SHEET_NAMES.NILAI_QA));
      var cNonAdmin = deleteSheetRowsByMatcher(sheetUser, DB_SCHEMA.DataPengguna.length, function (r) {
        return String(r[COL_PENGGUNA.PERAN] || '').trim().toLowerCase() !== 'admin';
      });
      summaryParts.push(
        cNilai + ' nilai Outstanding, seluruh nilai SAS/Akademik/PD/QA, ' + cProg + ' program, ' + cTpl + ' template, ' +
        cSiswa + ' siswa, ' + cKelas + ' kelas, dan ' + cNonAdmin + ' akun non-Admin (akun Admin tetap dipertahankan)'
      );
    } else if (category === 'sas_periode' || category === 'pd_periode' || category === 'qa_periode' || category === 'semua_nilai_periode') {
      if (!tahunAjaran || !semester) {
        return { status: 'error', message: 'Pilih Tahun Ajaran dan Semester untuk reset periode.' };
      }
      var matchPerKelas = function (r, cThn, cSem, cKls) {
        if (String(r[cThn] || '').trim() !== tahunAjaran) return false;
        if (String(r[cSem] || '').trim().toLowerCase() !== semester.toLowerCase()) return false;
        if (idKelas && cKls !== undefined && cKls !== null && String(r[cKls] || '').trim() !== idKelas) return false;
        return true;
      };
      if (category === 'sas_periode' || category === 'semua_nilai_periode') {
        var dCfgSas = deleteSheetRowsByMatcher(ss.getSheetByName(SHEET_NAMES.KONFIG_SAS), DB_SCHEMA.KonfigurasiSas.length, function (r) { return matchPerKelas(r, COL_KONFIG_SAS.TAHUN, COL_KONFIG_SAS.SEMESTER, COL_KONFIG_SAS.ID_KELAS); });
        var dSkorSas = deleteSheetRowsByMatcher(ss.getSheetByName(SHEET_NAMES.SKOR_SAS), DB_SCHEMA.SkorSas.length, function (r) { return matchPerKelas(r, COL_SKOR_SAS.TAHUN, COL_SKOR_SAS.SEMESTER, COL_SKOR_SAS.ID_KELAS); });
        var dAkad = deleteSheetRowsByMatcher(ss.getSheetByName(SHEET_NAMES.NILAI_AKAD), DB_SCHEMA.NilaiAkademik.length, function (r) { return matchPerKelas(r, COL_NILAI_AKAD.TAHUN, COL_NILAI_AKAD.SEMESTER, COL_NILAI_AKAD.ID_KELAS); });
        summaryParts.push(dCfgSas + ' konfig SAS, ' + dSkorSas + ' skor butir, ' + dAkad + ' nilai akademik');
      }
      if (category === 'pd_periode' || category === 'semua_nilai_periode') {
        var dCfgPd = deleteSheetRowsByMatcher(ss.getSheetByName(SHEET_NAMES.KONFIG_PD), DB_SCHEMA.KonfigurasiPd.length, function (r) { return matchPerKelas(r, COL_KONFIG_PD.TAHUN, COL_KONFIG_PD.SEMESTER, COL_KONFIG_PD.ID_KELAS); });
        var dPd = deleteSheetRowsByMatcher(ss.getSheetByName(SHEET_NAMES.DATA_PD), DB_SCHEMA.DataPengembanganDiri.length, function (r) { return matchPerKelas(r, COL_PD.TAHUN, COL_PD.SEMESTER, COL_PD.ID_KELAS); });
        summaryParts.push(dCfgPd + ' konfig PD, ' + dPd + ' data PD');
      }
      if (category === 'qa_periode' || category === 'semua_nilai_periode') {
        var dQa = deleteSheetRowsByMatcher(ss.getSheetByName(SHEET_NAMES.NILAI_QA), DB_SCHEMA.NilaiQa.length, function (r) { return matchPerKelas(r, COL_NILAI_QA.TAHUN, COL_NILAI_QA.SEMESTER, COL_NILAI_QA.ID_KELAS); });
        summaryParts.push(dQa + ' data QA');
      }
      if (category === 'semua_nilai_periode') {
        var aIds = null;
        if (idKelas && sheetSiswa && sheetSiswa.getLastRow() > 1) {
          aIds = {};
          var srAll = sheetSiswa.getRange(2, 1, sheetSiswa.getLastRow() - 1, DB_SCHEMA.DataSiswa.length).getDisplayValues();
          for (var si2 = 0; si2 < srAll.length; si2++) {
            if (String(srAll[si2][COL_SISWA.ID_KELAS] || '').trim() === idKelas) aIds[String(srAll[si2][COL_SISWA.ID] || '').trim()] = true;
          }
        }
        var dOutAll = deleteSheetRowsByMatcher(sheetNilai, DB_SCHEMA.NilaiRapor.length, function (r) {
          if (!matchPerKelas(r, COL_NILAI.TAHUN, COL_NILAI.SEMESTER, null)) return false;
          return aIds === null || !!aIds[String(r[COL_NILAI.ID_SISWA] || '').trim()];
        });
        summaryParts.push(dOutAll + ' nilai Outstanding');
      }
    } else {
      return { status: 'error', message: 'Kategori reset tidak dikenali.' };
    }

    SpreadsheetApp.flush();
    invalidateAppCaches();

    return {
      status: 'success',
      message: 'Reset data berhasil dijalankan: ' + summaryParts.join('; ') + '.'
    };
  } catch (err) {
    Logger.log('Error resetDatabaseSelective: ' + err.toString());
    return { status: 'error', message: 'Gagal menjalankan reset data: ' + err.toString() };
  } finally {
    lock.releaseLock();
  }
}

/**
 * ============================================================================
 * 8. MASTER MATA PELAJARAN (FLEXIBLE UNTUK RAPOR HASIL BELAJAR & GURU MAPEL)
 * ============================================================================
 */
function getMapelList(payload) {
  try {
    var sessionToken = (typeof payload === 'string') ? payload : (payload && payload.sessionToken);
    var includeInactive = (payload && typeof payload === 'object') ? Boolean(payload.includeInactive) : false;
    var auth = requireAuthSession(sessionToken);
    if (!auth.ok) return { status: 'error', message: auth.message, items: [] };

    var snap = getCachedDatabaseSnapshot(false);
    var rows = snap.mapel || [];
    var items = [];

    for (var i = 0; i < rows.length; i++) {
      var r = rows[i];
      var idM = String(r[COL_MAPEL.ID] || '').trim();
      var namaM = String(r[COL_MAPEL.NAMA] || '').trim();
      if (!idM || !namaM) continue;
      var st = String(r[COL_MAPEL.STATUS] || 'Aktif').trim();
      if (!includeInactive && st.toLowerCase() !== 'aktif') continue;

      items.push({
        idMapel: idM,
        urutan: parseInt(r[COL_MAPEL.URUTAN], 10) || (i + 1),
        kelompok: String(r[COL_MAPEL.KELOMPOK] || 'Muatan Nasional').trim(),
        namaMapel: namaM,
        jenjangBerlaku: String(r[COL_MAPEL.JENJANG] || '1,2,3,4,5,6').trim(),
        kkmDefault: parseInt(r[COL_MAPEL.KKM], 10) || 80,
        status: st
      });
    }

    items.sort(function (a, b) {
      if (a.urutan !== b.urutan) return a.urutan - b.urutan;
      return a.namaMapel.localeCompare(b.namaMapel, 'id', { sensitivity: 'base' });
    });

    return { status: 'success', items: items };
  } catch (err) {
    return { status: 'error', message: err.toString(), items: [] };
  }
}

function saveMapelItem(payload) {
  var lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    ensureDatabaseReady();
    if (!payload) return { status: 'error', message: 'Data mata pelajaran kosong.' };
    var auth = requireAuthSession(payload.sessionToken, 'Admin');
    if (!auth.ok) return { status: 'error', message: auth.message };

    var idMapel = sanitizeInputText(payload.idMapel, 40);
    var namaMapel = sanitizeInputText(payload.namaMapel, 120);
    var kelompok = sanitizeInputText(payload.kelompok, 40) === 'Muatan Lokal' ? 'Muatan Lokal' : 'Muatan Nasional';
    var urutan = parseInt(payload.urutan, 10);
    var jenjangBerlaku = sanitizeInputText(payload.jenjangBerlaku, 40) || '1,2,3,4,5,6';
    var kkm = parseInt(payload.kkmDefault, 10);
    if (isNaN(kkm) || kkm < 1 || kkm > 100) kkm = 80;
    var status = sanitizeInputText(payload.status, 20) === 'Nonaktif' ? 'Nonaktif' : 'Aktif';

    if (!namaMapel) return { status: 'error', message: 'Nama mata pelajaran wajib diisi.' };

    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var sheet = ss.getSheetByName(SHEET_NAMES.MAPEL);
    var rows = sheet.getLastRow() > 1
      ? sheet.getRange(2, 1, sheet.getLastRow() - 1, DB_SCHEMA.MasterMapel.length).getDisplayValues()
      : [];

    if (isNaN(urutan) || urutan < 1) {
      urutan = rows.length + 1;
    }

    if (idMapel) {
      for (var i = 0; i < rows.length; i++) {
        if (String(rows[i][COL_MAPEL.ID] || '').trim() === idMapel) {
          sheet.getRange(i + 2, 1, 1, DB_SCHEMA.MasterMapel.length).setValues([[
            idMapel, urutan, kelompok, namaMapel, jenjangBerlaku, kkm, status
          ]]);
          SpreadsheetApp.flush();
          invalidateAppCaches();
          return { status: 'success', message: 'Mata pelajaran "' + namaMapel + '" berhasil diperbarui.', idMapel: idMapel };
        }
      }
      return { status: 'error', message: 'Mata pelajaran tidak ditemukan.' };
    } else {
      var newId = generateNextSeqId(sheet, COL_MAPEL.ID, 'MPL');
      sheet.appendRow([newId, urutan, kelompok, namaMapel, jenjangBerlaku, kkm, status]);
      SpreadsheetApp.flush();
      invalidateAppCaches();
      return { status: 'success', message: 'Mata pelajaran "' + namaMapel + '" berhasil ditambahkan.', idMapel: newId };
    }
  } catch (err) {
    return { status: 'error', message: err.toString() };
  } finally {
    lock.releaseLock();
  }
}

function deleteMapelItem(payload) {
  var lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    ensureDatabaseReady();
    if (!payload) return { status: 'error', message: 'Data kosong.' };
    var auth = requireAuthSession(payload.sessionToken, 'Admin');
    if (!auth.ok) return { status: 'error', message: auth.message };

    var idMapel = sanitizeInputText(payload.idMapel, 40);
    if (!idMapel) return { status: 'error', message: 'ID Mata pelajaran tidak valid.' };

    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var sheet = ss.getSheetByName(SHEET_NAMES.MAPEL);
    var deletedName = '';
    var deleted = deleteSheetRowsByMatcher(sheet, DB_SCHEMA.MasterMapel.length, function (r) {
      if (String(r[COL_MAPEL.ID] || '').trim() === idMapel) {
        deletedName = String(r[COL_MAPEL.NAMA] || '').trim();
        return true;
      }
      return false;
    });

    if (deleted === 0) return { status: 'error', message: 'Mata pelajaran tidak ditemukan.' };

    SpreadsheetApp.flush();
    invalidateAppCaches();
    return { status: 'success', message: 'Mata pelajaran "' + deletedName + '" berhasil dihapus.' };
  } catch (err) {
    return { status: 'error', message: err.toString() };
  } finally {
    lock.releaseLock();
  }
}

/**
 * Menyelaraskan daftar MasterMapel ke struktur resmi per jenjang (tanpa menghapus ID lama yang sudah dipakai)
 */
function syncOfficialMapelDefaultsServer(payload) {
  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    ensureDatabaseReady();
    if (!payload) return { status: 'error', message: 'Data permintaan kosong.' };
    var auth = requireAuthSession(payload.sessionToken, 'Admin');
    if (!auth.ok) return { status: 'error', message: auth.message };

    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var sheet = ss.getSheetByName(SHEET_NAMES.MAPEL);
    if (!sheet) return { status: 'error', message: 'Sheet MasterMapel belum siap.' };

    var numCols = DB_SCHEMA.MasterMapel.length;
    var existingRows = sheet.getLastRow() > 1
      ? sheet.getRange(2, 1, sheet.getLastRow() - 1, numCols).getDisplayValues()
      : [];

    var official = getOfficialDefaultMapelRowsServer();
    var usedRowIdx = {};
    var updates = {};
    var appends = [];

    for (var o = 0; o < official.length; o++) {
      var def = official[o];
      var defKlp = String(def[COL_MAPEL.KELOMPOK] || '').trim();
      var defNama = String(def[COL_MAPEL.NAMA] || '').trim();
      var defJen = String(def[COL_MAPEL.JENJANG] || '').trim();
      var defUrut = def[COL_MAPEL.URUTAN];
      var defKkm = def[COL_MAPEL.KKM];

      var matchIdx = -1;
      // Cari pasangan yang cocok (nama sama + kelompok sama, atau upgrade nama lama PAI)
      for (var i = 0; i < existingRows.length; i++) {
        if (usedRowIdx[i]) continue;
        var exNama = String(existingRows[i][COL_MAPEL.NAMA] || '').trim();
        var exKlp = String(existingRows[i][COL_MAPEL.KELOMPOK] || '').trim();
        var isPaiLegacy = (defNama.toLowerCase() === 'pendidikan agama islam dan budi pekerti' && exNama.toLowerCase() === 'pendidikan agama islam');
        if (isPaiLegacy || (exNama.toLowerCase() === defNama.toLowerCase() && exKlp === defKlp)) {
          matchIdx = i;
          break;
        }
      }
      // Fallback untuk Bahasa Inggris lama (Muatan Lokal '1,2,3,4,5,6' -> tetap pakai ID lama untuk versi Lokal 1,2)
      if (matchIdx === -1 && defNama.toLowerCase() === 'bahasa inggris') {
        for (var j = 0; j < existingRows.length; j++) {
          if (usedRowIdx[j]) continue;
          if (String(existingRows[j][COL_MAPEL.NAMA] || '').trim().toLowerCase() === 'bahasa inggris' && defKlp === 'Muatan Lokal') {
            matchIdx = j;
            break;
          }
        }
      }

      if (matchIdx !== -1) {
        usedRowIdx[matchIdx] = true;
        var curId = String(existingRows[matchIdx][COL_MAPEL.ID] || '').trim();
        var curKkm = parseInt(existingRows[matchIdx][COL_MAPEL.KKM], 10) || defKkm;
        updates[String(matchIdx + 2)] = [curId, defUrut, defKlp, defNama, defJen, curKkm, 'Aktif'];
      } else {
        appends.push([null, defUrut, defKlp, defNama, defJen, defKkm, 'Aktif']);
      }
    }

    if (Object.keys(updates).length > 0) batchUpdateSheetRowsFast(sheet, updates, numCols);
    if (appends.length > 0) {
      var allocId = createBatchIdAllocator(sheet, COL_MAPEL.ID, 'MPL');
      for (var a = 0; a < appends.length; a++) appends[a][COL_MAPEL.ID] = allocId();
      sheet.getRange(sheet.getLastRow() + 1, 1, appends.length, numCols).setValues(appends);
    }

    SpreadsheetApp.flush();
    invalidateAppCaches();
    return {
      status: 'success',
      message: 'Daftar mata pelajaran resmi per jenjang (14 entri) berhasil diterapkan (' + Object.keys(updates).length + ' diperbarui, ' + appends.length + ' ditambahkan).'
    };
  } catch (err) {
    return { status: 'error', message: err.toString() };
  } finally {
    lock.releaseLock();
  }
}

/**
 * Naik Kelas Massal (1A->2A ... 5D->6D, Kelas 6->Lulus) - Khusus Admin
 */
function promoteStudentsBatch(payload) {
  var lock = LockService.getScriptLock();
  lock.waitLock(25000);
  try {
    ensureDatabaseReady();
    if (!payload) return { status: 'error', message: 'Data kosong.' };
    var auth = requireAuthSession(payload.sessionToken, 'Admin');
    if (!auth.ok) return { status: 'error', message: auth.message };

    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var sheetKelas = ss.getSheetByName(SHEET_NAMES.KELAS);
    var sheetSiswa = ss.getSheetByName(SHEET_NAMES.SISWA);
    if (!sheetKelas || !sheetSiswa || sheetSiswa.getLastRow() <= 1) {
      return { status: 'error', message: 'Data siswa atau kelas belum tersedia.' };
    }

    var kRows = sheetKelas.getLastRow() > 1
      ? sheetKelas.getRange(2, 1, sheetKelas.getLastRow() - 1, DB_SCHEMA.DataKelas.length).getDisplayValues()
      : [];
    var idToKelas = {};
    var nameToId = {};
    for (var k = 0; k < kRows.length; k++) {
      var idK = String(kRows[k][COL_KELAS.ID] || '').trim();
      var nmK = String(kRows[k][COL_KELAS.NAMA] || '').trim().toUpperCase();
      var jenK = String(kRows[k][COL_KELAS.JENJANG] || '').trim() || extractJenjangNum(nmK);
      var stK = String(kRows[k][COL_KELAS.STATUS] || 'Aktif').trim().toLowerCase();
      if (!idK || !nmK || stK !== 'aktif') continue;
      idToKelas[idK] = { idKelas: idK, namaKelas: nmK, jenjang: jenK };
      nameToId[nmK] = idK;
    }

    var sRows = sheetSiswa.getRange(2, 1, sheetSiswa.getLastRow() - 1, DB_SCHEMA.DataSiswa.length).getDisplayValues();
    var updates = {};
    var promoted = 0;
    var graduated = 0;

    for (var i = 0; i < sRows.length; i++) {
      var sr = sRows[i];
      var st = String(sr[COL_SISWA.STATUS] || 'Aktif').trim();
      if (st.toLowerCase() !== 'aktif') continue;
      var curKId = String(sr[COL_SISWA.ID_KELAS] || '').trim();
      var curInfo = idToKelas[curKId];
      if (!curInfo) continue;

      var jenNum = parseInt(curInfo.jenjang, 10);
      if (isNaN(jenNum)) continue;
      var nextRow = sr.slice();
      while (nextRow.length < DB_SCHEMA.DataSiswa.length) nextRow.push('');

      if (jenNum >= 6) {
        nextRow[COL_SISWA.STATUS] = 'Lulus';
        updates[String(i + 2)] = nextRow;
        graduated += 1;
      } else {
        var suffix = curInfo.namaKelas.replace(/^[0-9]+/, '') || 'A';
        var targetName = String(jenNum + 1) + suffix;
        var targetId = nameToId[targetName];
        if (targetId) {
          nextRow[COL_SISWA.ID_KELAS] = targetId;
          updates[String(i + 2)] = nextRow;
          promoted += 1;
        }
      }
    }

    if (promoted === 0 && graduated === 0) {
      return { status: 'error', message: 'Tidak ada siswa aktif yang memenuhi syarat untuk dinaikkan atau diluluskan.' };
    }

    batchUpdateSheetRowsFast(sheetSiswa, updates, DB_SCHEMA.DataSiswa.length);
    SpreadsheetApp.flush();
    invalidateAppCaches();

    return {
      status: 'success',
      promoted: promoted,
      graduated: graduated,
      message: 'Naik kelas massal selesai: ' + promoted + ' siswa naik jenjang, ' + graduated + ' siswa kelas 6 diluluskan.'
    };
  } catch (err) {
    return { status: 'error', message: err.toString() };
  } finally {
    lock.releaseLock();
  }
}

/**
 * ============================================================================
 * 8. ROMBAK & DATA DUMMY DATABASE LENGKAP (6 KELAS 1A-6A, SEMUA PERAN & NILAI)
 * ============================================================================
 */
function clearDummyRowsInSheetFast(sheet, colCount, textCols) {
  if (!sheet || sheet.getLastRow() <= 1) return 0;
  var lastRow = sheet.getLastRow();
  var rows = sheet.getRange(2, 1, lastRow - 1, colCount).getDisplayValues();
  var keep = [];
  var removed = 0;
  for (var i = 0; i < rows.length; i++) {
    var rowId = String(rows[i][0] || '').trim();
    if (rowId.indexOf('DMY-') === 0) {
      removed += 1;
    } else {
      keep.push(rows[i]);
    }
  }
  if (removed > 0) {
    sheet.getRange(2, 1, rows.length, colCount).clearContent();
    if (keep.length > 0) {
      if (Array.isArray(textCols)) {
        for (var tc = 0; tc < textCols.length; tc++) {
          sheet.getRange(textCols[tc]).setNumberFormat('@');
        }
      }
      sheet.getRange(2, 1, keep.length, colCount).setValues(keep);
    }
  }
  return removed;
}

function clearDummyDataInternal(ss) {
  var targets = [
    { name: SHEET_NAMES.SISWA, cols: DB_SCHEMA.DataSiswa.length, textCols: ['C:D'] },
    { name: SHEET_NAMES.PENGGUNA, cols: DB_SCHEMA.DataPengguna.length, textCols: ['E:E'] },
    { name: SHEET_NAMES.PROGRAM, cols: DB_SCHEMA.MasterProgram.length },
    { name: SHEET_NAMES.TEMPLATE, cols: DB_SCHEMA.TemplateCatatan.length },
    { name: SHEET_NAMES.KONFIG_SAS, cols: DB_SCHEMA.KonfigurasiSas.length },
    { name: SHEET_NAMES.SKOR_SAS, cols: DB_SCHEMA.SkorSas.length },
    { name: SHEET_NAMES.NILAI_AKAD, cols: DB_SCHEMA.NilaiAkademik.length },
    { name: SHEET_NAMES.KONFIG_PD, cols: DB_SCHEMA.KonfigurasiPd.length },
    { name: SHEET_NAMES.DATA_PD, cols: DB_SCHEMA.DataPengembanganDiri.length },
    { name: SHEET_NAMES.NILAI_QA, cols: DB_SCHEMA.NilaiQa.length },
    { name: SHEET_NAMES.NILAI, cols: DB_SCHEMA.NilaiRapor.length },
    { name: SHEET_NAMES.LAPORAN_BULANAN, cols: DB_SCHEMA.LaporanBulanan.length }
  ];
  var totalRemoved = 0;
  for (var t = 0; t < targets.length; t++) {
    var sh = ss.getSheetByName(targets[t].name);
    if (sh) {
      totalRemoved += clearDummyRowsInSheetFast(sh, targets[t].cols, targets[t].textCols);
    }
  }
  return totalRemoved;
}

function clearSheetForFullDemoRebuild(ss, keepUserId) {
  var clearTargets = [
    { name: SHEET_NAMES.SISWA, cols: DB_SCHEMA.DataSiswa.length },
    { name: SHEET_NAMES.PROGRAM, cols: DB_SCHEMA.MasterProgram.length },
    { name: SHEET_NAMES.TEMPLATE, cols: DB_SCHEMA.TemplateCatatan.length },
    { name: SHEET_NAMES.NILAI, cols: DB_SCHEMA.NilaiRapor.length },
    { name: SHEET_NAMES.KONFIG_SAS, cols: DB_SCHEMA.KonfigurasiSas.length },
    { name: SHEET_NAMES.SKOR_SAS, cols: DB_SCHEMA.SkorSas.length },
    { name: SHEET_NAMES.NILAI_AKAD, cols: DB_SCHEMA.NilaiAkademik.length },
    { name: SHEET_NAMES.KONFIG_PD, cols: DB_SCHEMA.KonfigurasiPd.length },
    { name: SHEET_NAMES.DATA_PD, cols: DB_SCHEMA.DataPengembanganDiri.length },
    { name: SHEET_NAMES.NILAI_QA, cols: DB_SCHEMA.NilaiQa.length },
    { name: SHEET_NAMES.LAPORAN_BULANAN, cols: DB_SCHEMA.LaporanBulanan.length }
  ];
  for (var i = 0; i < clearTargets.length; i++) {
    var sh = ss.getSheetByName(clearTargets[i].name);
    if (sh && sh.getLastRow() > 1) {
      sh.getRange(2, 1, sh.getLastRow() - 1, clearTargets[i].cols).clearContent();
    }
  }

  // Pertahankan 1 baris akun Admin yang sedang login agar sesi aktif tidak terputus
  var uSheet = ss.getSheetByName(SHEET_NAMES.PENGGUNA);
  if (uSheet && uSheet.getLastRow() > 1) {
    var uCols = DB_SCHEMA.DataPengguna.length;
    var uRows = uSheet.getRange(2, 1, uSheet.getLastRow() - 1, uCols).getDisplayValues();
    var kept = [];
    for (var u = 0; u < uRows.length; u++) {
      if (String(uRows[u][COL_PENGGUNA.ID] || '').trim() === keepUserId) {
        kept.push(uRows[u]);
        break;
      }
    }
    uSheet.getRange(2, 1, uRows.length, uCols).clearContent();
    if (kept.length > 0) {
      uSheet.getRange('E:E').setNumberFormat('@');
      uSheet.getRange(2, 1, kept.length, uCols).setValues(kept);
    }
  }
}

function appendBatchDummyRowsFast(sheet, colCount, rows, textCols) {
  if (!sheet || !rows || rows.length === 0) return;
  if (Array.isArray(textCols)) {
    for (var tc = 0; tc < textCols.length; tc++) {
      sheet.getRange(textCols[tc]).setNumberFormat('@');
    }
  }
  var startRow = Math.max(2, sheet.getLastRow() + 1);
  sheet.getRange(startRow, 1, rows.length, colCount).setValues(rows);
}

function clearDummyDataServer(payload) {
  var lock = LockService.getScriptLock();
  lock.waitLock(25000);
  try {
    ensureDatabaseReady();
    if (!payload) return { status: 'error', message: 'Permintaan kosong.' };
    var auth = requireAuthSession(payload.sessionToken, 'Admin');
    if (!auth.ok) return { status: 'error', message: auth.message };

    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var removed = clearDummyDataInternal(ss);
    SpreadsheetApp.flush();
    invalidateAppCaches();
    return {
      status: 'success',
      deletedCount: removed,
      message: removed > 0
        ? ('Berhasil menghapus ' + removed + ' baris data dummy (prefiks DMY-) tanpa mengganggu data asli.')
        : 'Tidak ada data dummy (DMY-) yang ditemukan.'
    };
  } catch (err) {
    Logger.log('Error clearDummyDataServer: ' + err.toString());
    return { status: 'error', message: err.toString() };
  } finally {
    lock.releaseLock();
  }
}

function seedDummyKelas1DataServer(payload) {
  var lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    ensureDatabaseReady();
    if (!payload) return { status: 'error', message: 'Permintaan kosong.' };
    var auth = requireAuthSession(payload.sessionToken, 'Admin');
    if (!auth.ok) return { status: 'error', message: auth.message };

    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var resetAll = payload.resetAll !== false;
    var settings = getRaporSettings();
    var tahun = sanitizeInputText(payload.tahunAjaran, 20) || settings.tahunAjaran;
    var semester = sanitizeInputText(payload.semester, 20) === 'Genap' ? 'Genap' : (settings.semester === 'Genap' ? 'Genap' : 'Ganjil');
    var an = settings.aturanNilai || {};
    var lmCount = Math.max(3, Math.min(10, Number(an.defaultJumlahLm) || 3));
    var soalCount = Math.max(5, Math.min(40, Number(an.defaultJumlahSoalSas) || 20));
    var bobotLm = (an.defaultBobotLm !== undefined) ? Number(an.defaultBobotLm) : 50;
    var bobotSas = 100 - bobotLm;
    var normDeskPrefixServer = function (raw, fb) {
      var p = String(raw || fb || '').trim();
      if (!p) p = fb;
      if (!/^ananda\b/i.test(p)) {
        p = 'Ananda ' + p.charAt(0).toLowerCase() + p.slice(1);
      }
      return p;
    };
    var desk1Pref = normDeskPrefixServer(an.desk1Prefix, 'Ananda menunjukkan penguasaan yang baik dalam');
    var desk2Pref = normDeskPrefixServer(an.desk2Prefix, 'Ananda perlu penguatan dalam');
    var nowStr = nowJakartaStr();

    // 1. Bersihkan database atau hanya dummy lama sesuai opsi resetAll
    if (resetAll) {
      clearSheetForFullDemoRebuild(ss, auth.user.idPengguna);
    } else {
      clearDummyDataInternal(ss);
    }

    // 2. Pastikan DataKelas (1A..6A) dan MasterMapel tersedia
    var kSheet = ss.getSheetByName(SHEET_NAMES.KELAS);
    if (!kSheet || kSheet.getLastRow() <= 1) {
      setupDatabase();
      kSheet = ss.getSheetByName(SHEET_NAMES.KELAS);
    }
    var kRows = (kSheet && kSheet.getLastRow() > 1)
      ? kSheet.getRange(2, 1, kSheet.getLastRow() - 1, DB_SCHEMA.DataKelas.length).getDisplayValues()
      : [];

    var showcaseNames = ['1A', '2A', '3A', '4A', '5A', '6A'];
    var demoWaliByClass = {
      '1A': 'Multi Muljiah, S.Pd.',
      '2A': 'Ustadzah Siti Rahmawati, S.Pd.',
      '3A': 'Ustadzah Dewi Kartika, S.Pd.',
      '4A': 'Ustadz Hendra Wijaya, S.Pd.',
      '5A': 'Ustadzah Nurlaila Sari, S.Pd.',
      '6A': 'Ustadz Muhammad Yusuf, S.Pd.'
    };
    var kelasByName = {};
    var waliColUpdates = [];
    for (var k = 0; k < kRows.length; k++) {
      var kId = String(kRows[k][COL_KELAS.ID] || '').trim();
      var kNm = String(kRows[k][COL_KELAS.NAMA] || '').trim().toUpperCase();
      var kJen = String(kRows[k][COL_KELAS.JENJANG] || '').trim() || extractJenjangNum(kNm);
      var kSt = String(kRows[k][COL_KELAS.STATUS] || 'Aktif').trim().toLowerCase();
      var curWali = String(kRows[k][COL_KELAS.WALI_KELAS] || '').trim();
      if (demoWaliByClass[kNm]) curWali = demoWaliByClass[kNm];
      else if (resetAll) curWali = '';
      waliColUpdates.push([curWali]);
      if (kSt === 'aktif' && kId && kNm) {
        kelasByName[kNm] = {
          idKelas: kId,
          namaKelas: kNm,
          jenjang: kJen,
          fase: (Number(kJen) <= 2 ? 'A' : (Number(kJen) <= 4 ? 'B' : 'C')),
          namaWali: curWali
        };
      }
    }
    if (kSheet && waliColUpdates.length > 0) {
      kSheet.getRange(2, COL_KELAS.WALI_KELAS + 1, waliColUpdates.length, 1).setValues(waliColUpdates);
    }

    var showcaseClasses = [];
    for (var sc = 0; sc < showcaseNames.length; sc++) {
      if (kelasByName[showcaseNames[sc]]) showcaseClasses.push(kelasByName[showcaseNames[sc]]);
    }
    if (showcaseClasses.length === 0) {
      return { status: 'error', message: 'DataKelas belum tersedia di Google Sheets.' };
    }
    var id1A = (kelasByName['1A'] || showcaseClasses[0]).idKelas;
    var id2A = (kelasByName['2A'] || showcaseClasses[0]).idKelas;
    var id3A = (kelasByName['3A'] || showcaseClasses[0]).idKelas;
    var id4A = (kelasByName['4A'] || showcaseClasses[0]).idKelas;
    var id5A = (kelasByName['5A'] || showcaseClasses[0]).idKelas;
    var id6A = (kelasByName['6A'] || showcaseClasses[0]).idKelas;
    var allShowcaseIds = showcaseClasses.map(function (c) { return c.idKelas; });

    // 3. Baca seluruh MasterMapel aktif
    var mSheet = ss.getSheetByName(SHEET_NAMES.MAPEL);
    var mRows = (mSheet && mSheet.getLastRow() > 1)
      ? mSheet.getRange(2, 1, mSheet.getLastRow() - 1, DB_SCHEMA.MasterMapel.length).getDisplayValues()
      : [];
    var allMapels = [];
    for (var m = 0; m < mRows.length; m++) {
      if (String(mRows[m][COL_MAPEL.STATUS] || 'Aktif').trim().toLowerCase() !== 'aktif') continue;
      allMapels.push({
        idMapel: String(mRows[m][COL_MAPEL.ID] || '').trim(),
        namaMapel: String(mRows[m][COL_MAPEL.NAMA] || '').trim(),
        jenjangStr: String(mRows[m][COL_MAPEL.JENJANG] || '1,2,3,4,5,6').trim(),
        kkm: Number(mRows[m][COL_MAPEL.KKM]) || Number(an.defaultKkm) || 80
      });
    }

    // 4. MasterProgram & TemplateCatatan (3 Fase A, B, C)
    var progDefs = [
      ['Muslim Lifestyle Certification', 'Pembiasaan ibadah harian, wudhu, sholat berjamaah, dan adab Islami.'],
      ['My Project', 'Kemandirian merancang, berkarya, dan mempresentasikan proyek sederhana.'],
      ['Student Led Conference (SLC)', 'Kepercayaan diri memaparkan portofolio capaian belajar di hadapan orang tua.'],
      ['Global Language Environment', 'Keaktifan menggunakan kosakata Bahasa Arab dan Bahasa Inggris di lingkungan sekolah.']
    ];
    var fasesAll = ['A', 'B', 'C'];
    var progRows = [];
    var tplRows = [];
    var progsByFase = { A: [], B: [], C: [] };
    for (var fi = 0; fi < fasesAll.length; fi++) {
      var fKey = fasesAll[fi];
      for (var pi = 0; pi < progDefs.length; pi++) {
        var pid = 'DMY-PRG-' + fKey + '-0' + (pi + 1);
        var pNama = progDefs[pi][0];
        progRows.push([pid, tahun, semester, fKey, pi + 1, pNama, progDefs[pi][1] + ' (Fase ' + fKey + ')', 'Aktif']);
        progsByFase[fKey].push({ idProgram: pid, namaProgram: pNama });
        tplRows.push([pid, '1', 'Ananda {nama} mulai berproses mengenal dan dibimbing dalam program ' + pNama + '.']);
        tplRows.push([pid, '2', 'Ananda {nama} sudah menunjukkan perkembangan yang cukup konsisten pada program ' + pNama + '.']);
        tplRows.push([pid, '3', 'Ananda {nama} berkembang sesuai harapan dan aktif menjalankan program ' + pNama + '.']);
        tplRows.push([pid, '4', 'Ananda {nama} sangat berkembang dan menjadi teladan dalam program ' + pNama + '.']);
      }
    }
    appendBatchDummyRowsFast(ss.getSheetByName(SHEET_NAMES.PROGRAM), DB_SCHEMA.MasterProgram.length, progRows);
    appendBatchDummyRowsFast(ss.getSheetByName(SHEET_NAMES.TEMPLATE), DB_SCHEMA.TemplateCatatan.length, tplRows);

    // 5. 50 Siswa Lengkap (1A: 20 siswa; 2A..6A: masing-masing 6 siswa)
    var pool1A = [
      ['Ahmad Fauzan', 'L'], ['Aisyah Humaira', 'P'], ['Ali Zainal Abidin', 'L'], ['Anisa Rahmah', 'P'],
      ['Bilal Pratama', 'L'], ['Chayla Nabila', 'P'], ['Dafa Alfarizi', 'L'], ['Elsa Fitriani', 'P'],
      ['Farhan Maulana', 'L'], ['Gita Permata', 'P'], ['Hafizh Abdurrahman', 'L'], ['Indah Lestari', 'P'],
      ['Jibril Hakim', 'L'], ['Khansa Aulia', 'P'], ['Luthfi Ramadhan', 'L'], ['Maira Azzahra', 'P'],
      ['Naufal Syahputra', 'L'], ['Qonita Salma', 'P'], ['Raka Wijaya', 'L'], ['Zahra Khairunnisa', 'P']
    ];
    var poolUpper = {
      '2A': [['Arkan Dzaki', 'L'], ['Balqis Salsabila', 'P'], ['Fathir Nugraha', 'L'], ['Hana Kamila', 'P'], ['Ihsan Maulana', 'L'], ['Najwa Putri', 'P']],
      '3A': [['Azka Pradipta', 'L'], ['Cinta Mahira', 'P'], ['Danish Alfarezel', 'L'], ['Fakhira Yasmin', 'P'], ['Gibran Alif', 'L'], ['Keysha Amira', 'P']],
      '4A': [['Alvaro Rayyan', 'L'], ['Bunga Safira', 'P'], ['Dzaky Ramadhan', 'L'], ['Feodora Syifa', 'P'], ['Haikal Aditya', 'L'], ['Larasati Putri', 'P']],
      '5A': [['Ammar Fadhilah', 'L'], ['Dahlia Kusuma', 'P'], ['Fauzi Akbar', 'L'], ['Inaya Salsabila', 'P'], ['Kaisar Malik', 'L'], ['Nabila Husna', 'P']],
      '6A': [['Abrisam Rafif', 'L'], ['Calista Nadia', 'P'], ['Erlangga Putra', 'L'], ['Humaira Azka', 'P'], ['Karel Pratama', 'L'], ['Zalfa Azzahra', 'P']]
    };

    var siswaRows = [];
    var allStudents = [];
    var stuCounter = 1;
    for (var ci = 0; ci < showcaseClasses.length; ci++) {
      var clsObj = showcaseClasses[ci];
      var sPool = (clsObj.namaKelas === '1A') ? pool1A : (poolUpper[clsObj.namaKelas] || []);
      for (var si = 0; si < sPool.length; si++) {
        var sid = 'DMY-SIS-' + clsObj.namaKelas + '-' + ('0' + (si + 1)).slice(-2);
        var nis = '2025' + clsObj.jenjang + ('00' + stuCounter).slice(-3);
        var nisn = '01' + String(8 - Number(clsObj.jenjang)) + '6050' + ('000' + stuCounter).slice(-3);
        siswaRows.push([sid, sPool[si][0], nis, nisn, clsObj.idKelas, 'Aktif', sPool[si][1], 'Demo ' + clsObj.namaKelas]);
        allStudents.push({
          idSiswa: sid,
          namaSiswa: sPool[si][0],
          idKelas: clsObj.idKelas,
          namaKelas: clsObj.namaKelas,
          jenjang: clsObj.jenjang,
          fase: clsObj.fase,
          idxInClass: si,
          globalIdx: stuCounter - 1
        });
        stuCounter += 1;
      }
    }
    appendBatchDummyRowsFast(ss.getSheetByName(SHEET_NAMES.SISWA), DB_SCHEMA.DataSiswa.length, siswaRows, ['C:D']);

    // 6. 20 Akun Pengguna Lengkap Semua Peran (Admin Kepsek, Admin+Mapel, Admin+Wali, Wali Kelas, 11 Guru Mapel, 1 Pending)
    var userSpecs = [
      { id: 'DMY-USR-ADM-01', nama: 'Zulkarnaen, S.Pd.', peran: 'Admin', idKelas: '', pass: 'admin123', status: 'Aktif', cat: 'Kepala Sekolah (Admin Penuh)', asg: [] },
      { id: 'DMY-USR-ADM-02', nama: 'Ustadz Ahmad Fauzi, M.Pd.', peran: 'Admin', idKelas: '', pass: 'admin123', status: 'Aktif', cat: 'Waka Kurikulum (Admin + Guru Mapel Matematika 4A-6A)', mapelFilter: 'Matematika', klsIds: [id4A, id5A, id6A] },
      { id: 'DMY-USR-ADM-03', nama: 'Ustadzah Siti Rahmawati, S.Pd.', peran: 'Admin', idKelas: id2A, pass: 'admin123', status: 'Aktif', cat: 'Admin Pimpinan + Wali Kelas 2A', asg: [] },
      { id: 'DMY-USR-WLS-01', nama: 'Multi Muljiah, S.Pd.', peran: 'Wali Kelas', idKelas: id1A, pass: 'guru123', status: 'Aktif', cat: 'Wali Kelas 1A + Mapel Pend. Pancasila 1A', mapelFilter: 'Pendidikan Pancasila', klsIds: [id1A] },
      { id: 'DMY-USR-WLS-02', nama: 'Ustadzah Dewi Kartika, S.Pd.', peran: 'Wali Kelas', idKelas: id3A, pass: 'guru123', status: 'Aktif', cat: 'Wali Kelas 3A', asg: [] },
      { id: 'DMY-USR-WLS-03', nama: 'Ustadz Hendra Wijaya, S.Pd.', peran: 'Wali Kelas', idKelas: id4A, pass: 'guru123', status: 'Aktif', cat: 'Wali Kelas 4A', asg: [] },
      { id: 'DMY-USR-WLS-04', nama: 'Ustadzah Nurlaila Sari, S.Pd.', peran: 'Wali Kelas', idKelas: id5A, pass: 'guru123', status: 'Aktif', cat: 'Wali Kelas 5A', asg: [] },
      { id: 'DMY-USR-WLS-05', nama: 'Ustadz Muhammad Yusuf, S.Pd.', peran: 'Wali Kelas', idKelas: id6A, pass: 'guru123', status: 'Aktif', cat: 'Wali Kelas 6A', asg: [] }
    ];

    var gmpNames = [
      'Ustadz Abdurrahman, S.Pd.I', 'Ustadzah Nurul Hidayah, S.Pd', 'Ustadzah Rahmawati, S.Pd',
      'Ustadz Muhammad Rizki, S.Pd', 'Ustadz Dr. Hasan Basri, S.Pd', 'Ustadzah Siti Aminah, S.Sn',
      'Ustadz Hendra Saputra, S.Or', 'Ustadzah Melinda Putri, S.Pd', 'Ustadz Ahmad Syauqi, Lc',
      'Ustadzah Halimah Sa\'diyah, S.Pd', 'Ustadz Fajar Nugroho, S.Kom'
    ];
    for (var gm = 0; gm < allMapels.length; gm++) {
      var mplItem = allMapels[gm];
      var validKelas = showcaseClasses.filter(function (c) { return mplItem.jenjangStr.indexOf(c.jenjang) !== -1; }).map(function (c) { return c.idKelas; });
      if (mplItem.namaMapel.toLowerCase() === 'matematika') {
        validKelas = [id1A, id2A, id3A]; // 4A-6A diampu Waka Kurikulum (DMY-USR-ADM-02)
      }
      if (mplItem.namaMapel.toLowerCase() === 'pendidikan pancasila') {
        validKelas = [id2A, id3A, id4A, id5A, id6A]; // 1A diampu Wali Kelas 1A
      }
      userSpecs.push({
        id: 'DMY-USR-GMP-' + ('0' + (gm + 1)).slice(-2),
        nama: gmpNames[gm % gmpNames.length],
        peran: 'Guru Mapel',
        idKelas: '',
        pass: 'guru123',
        status: 'Aktif',
        cat: 'Guru Mapel ' + mplItem.namaMapel,
        mapelFilter: mplItem.namaMapel,
        klsIds: validKelas
      });
    }
    userSpecs.push({
      id: 'DMY-USR-PND-01',
      nama: 'Ustadzah Alya Khairani, S.Pd.',
      peran: 'Guru Mapel',
      idKelas: '',
      pass: 'guru123',
      status: 'Menunggu',
      cat: 'Pendaftar Baru (Uji Persetujuan Admin)',
      mapelFilter: 'Bahasa Inggris',
      klsIds: [id1A, id2A]
    });

    var mapelLookup = {};
    for (var ml = 0; ml < allMapels.length; ml++) {
      mapelLookup[allMapels[ml].namaMapel.toLowerCase()] = allMapels[ml];
    }

    var userRows = [];
    var guruByMapelId = {};
    for (var ui = 0; ui < userSpecs.length; ui++) {
      var sp = userSpecs[ui];
      var mArr = [];
      var kArr = [];
      var asgArr = [];
      if (sp.mapelFilter && mapelLookup[sp.mapelFilter.toLowerCase()]) {
        var mMatch = mapelLookup[sp.mapelFilter.toLowerCase()];
        mArr = [mMatch.namaMapel];
        kArr = (sp.klsIds || []).slice();
        asgArr = [{ namaMapel: mMatch.namaMapel, idMapel: mMatch.idMapel, kelasIds: kArr }];
        if (sp.status === 'Aktif') {
          kArr.forEach(function (kid) { guruByMapelId[kid + '|' + mMatch.idMapel] = sp.nama; });
        }
      }
      if (sp.id === auth.user.idPengguna) continue;
      userRows.push([
        sp.id, sp.nama, sp.peran, sp.idKelas, sp.pass, sp.status,
        mArr.length ? JSON.stringify(mArr) : '',
        kArr.length ? JSON.stringify(kArr) : '',
        sp.cat,
        asgArr.length ? JSON.stringify(asgArr) : '',
        tahun
      ]);
    }
    appendBatchDummyRowsFast(ss.getSheetByName(SHEET_NAMES.PENGGUNA), DB_SCHEMA.DataPengguna.length, userRows, ['E:E']);

    // 7. KonfigurasiPd (6 kelas)
    var pdDefCfg = settings.masterPdDefault || getDefaultMasterPdServer();
    var kpdRows = [];
    for (var kp = 0; kp < showcaseClasses.length; kp++) {
      var kc = showcaseClasses[kp];
      kpdRows.push([
        'DMY-KPD-' + kc.namaKelas,
        tahun, semester, kc.idKelas,
        JSON.stringify(pdDefCfg.materiIcb || []),
        pdDefCfg.keterampilanPramuka || 'Sandi Kotak, Semaphore, Simpul & Baris Berbaris',
        JSON.stringify(pdDefCfg.daftarEkskul || [{ nama: 'Panahan', keterampilan: 'Fokus dan Ketepatan Sasaran' }, { nama: 'Futsal', keterampilan: 'Kerja Sama Tim dan Kelincahan' }]),
        nowStr, auth.user.nama
      ]);
    }
    appendBatchDummyRowsFast(ss.getSheetByName(SHEET_NAMES.KONFIG_PD), DB_SCHEMA.KonfigurasiPd.length, kpdRows);

    // 8. KonfigurasiSas, SkorSas & NilaiAkademik (Semua Kelas 1A..6A x Mapel Berlaku)
    var konfigRows = [];
    var skorRows = [];
    var akadRows = [];
    var lmItemsDef = [];
    for (var li = 1; li <= lmCount; li++) {
      lmItemsDef.push({ kode: 'LM ' + li, materi: 'memahami dan menerapkan materi unit ' + li });
    }
    var strukturObj = { sections: [{ kode: 'SOAL', nama: 'Nomor Soal', jumlah: soalCount, bobot: 1 }], itemWeights: [] };
    var lmCfgObj = { bobotLm: bobotLm, bobotSas: bobotSas, items: lmItemsDef };

    var stuByKelasId = {};
    allStudents.forEach(function (st) {
      if (!stuByKelasId[st.idKelas]) stuByKelasId[st.idKelas] = [];
      stuByKelasId[st.idKelas].push(st);
    });

    for (var cIdx = 0; cIdx < showcaseClasses.length; cIdx++) {
      var cls = showcaseClasses[cIdx];
      var clsStudents = stuByKelasId[cls.idKelas] || [];
      for (var mp = 0; mp < allMapels.length; mp++) {
        var mInfo = allMapels[mp];
        if (mInfo.jenjangStr.indexOf(cls.jenjang) === -1) continue;
        var gName = guruByMapelId[cls.idKelas + '|' + mInfo.idMapel] || gmpNames[mp % gmpNames.length];
        konfigRows.push([
          'DMY-CFG-' + cls.namaKelas + '-' + ('0' + (mp + 1)).slice(-2),
          tahun, semester, cls.idKelas, mInfo.idMapel,
          settings.tanggalRapor || '23 Desember 2025', mInfo.kkm, gName,
          JSON.stringify(strukturObj), JSON.stringify(lmCfgObj), nowStr, auth.user.nama
        ]);

        for (var si2 = 0; si2 < clsStudents.length; si2++) {
          var stObj = clsStudents[si2];
          var isTop = si2 < Math.max(2, Math.floor(clsStudents.length * 0.25));
          var isLow = si2 >= Math.max(2, clsStudents.length - (cls.namaKelas === '1A' ? 4 : 1));
          var baseTarget = isTop ? (94 - ((si2 + mp) % 4)) : (isLow ? (66 + ((si2 * 3 + mp) % 12)) : (81 + ((si2 + mp + cIdx) % 9)));
          var sasCorrect = Math.max(1, Math.min(soalCount, Math.round((baseTarget / 100) * soalCount)));
          var sArr = [];
          var hit = 0;
          for (var q = 0; q < soalCount; q++) {
            var hardSlot = (q === 6 || q === 13 || q === 18);
            var okBit = (!hardSlot && hit < sasCorrect) || (hardSlot && isTop && (mp % 2 === 0));
            if (okBit) hit++;
            sArr.push(okBit ? 1 : 0);
          }
          var sumSkor = 0;
          for (var q2 = 0; q2 < sArr.length; q2++) sumSkor += sArr[q2];
          var naSas = Math.round((sumSkor / soalCount) * 100);
          skorRows.push([
            'DMY-SAS-' + cls.namaKelas + '-' + ('0' + (mp + 1)).slice(-2) + '-' + ('0' + (si2 + 1)).slice(-2),
            nowStr, tahun, semester, cls.idKelas, mInfo.idMapel, stObj.idSiswa,
            JSON.stringify(sArr), sumSkor, naSas, (naSas >= mInfo.kkm ? 'Tuntas' : 'Belum Tuntas'), gName
          ]);

          var lmVals = [];
          var lmSum = 0;
          for (var lIdx = 0; lIdx < lmCount; lIdx++) {
            var vLm = Math.max(60, Math.min(100, baseTarget + ((lIdx % 2 === 0) ? 4 : -2)));
            lmVals.push(vLm);
            lmSum += vLm;
          }
          var rataLm = Math.round((lmSum / lmCount) * 10) / 10;
          var sasFin = (naSas < mInfo.kkm && !(isLow && mp % 3 === 0)) ? mInfo.kkm : naSas;
          var raporAsli = Math.round((((rataLm * bobotLm) + (sasFin * bobotSas)) / 100) * 10) / 10;
          var raporBulat = Math.round(raporAsli);
          var bestLmIdx = 0;
          var lowLmIdx = lmItemsDef.length > 1 ? (lmItemsDef.length - 1) : 0;
          for (var li = 0; li < lmVals.length; li++) {
            if (lmVals[li] > lmVals[bestLmIdx]) bestLmIdx = li;
            if (lmVals[li] < lmVals[lowLmIdx]) lowLmIdx = li;
          }
          if (lmItemsDef.length > 1 && lowLmIdx === bestLmIdx) {
            lowLmIdx = (bestLmIdx === 0) ? (lmItemsDef.length - 1) : 0;
          }
          var d1 = desk1Pref + ' ' + lmItemsDef[bestLmIdx].materi + '.';
          var d2 = desk2Pref + ' ' + lmItemsDef[lowLmIdx].materi + '.';
          akadRows.push([
            'DMY-AKD-' + cls.namaKelas + '-' + ('0' + (mp + 1)).slice(-2) + '-' + ('0' + (si2 + 1)).slice(-2),
            nowStr, tahun, semester, cls.idKelas, mInfo.idMapel, stObj.idSiswa,
            JSON.stringify(lmVals), rataLm, naSas, sasFin, raporAsli, raporBulat, d1, d2, gName
          ]);
        }
      }
    }
    appendBatchDummyRowsFast(ss.getSheetByName(SHEET_NAMES.KONFIG_SAS), DB_SCHEMA.KonfigurasiSas.length, konfigRows);
    appendBatchDummyRowsFast(ss.getSheetByName(SHEET_NAMES.SKOR_SAS), DB_SCHEMA.SkorSas.length, skorRows);
    appendBatchDummyRowsFast(ss.getSheetByName(SHEET_NAMES.NILAI_AKAD), DB_SCHEMA.NilaiAkademik.length, akadRows);

    // 9. DataPengembanganDiri (50 siswa) & LaporanBulanan (50 x 5 bulan = 250 baris)
    var activeMonths = (typeof lbGetActiveMonthsForSemester === 'function')
      ? lbGetActiveMonthsForSemester(semester, settings)
      : ['Juli', 'Agt', 'Sept', 'Okt', 'Nov'];
    var abDef = settings.aturanBulanan || {};
    var defEfektif = Number(abDef.hariEfektifDefault) > 0 ? Number(abDef.hariEfektifDefault) : 20;
    var ekskulOpts = ['Futsal', 'Panahan', 'Tahfidz', 'Melukis', 'Kaligrafi', 'Pramuka'];
    var literasiTitles = ['Kisah 25 Nabi', 'Adab Anak Muslim', 'Sains Cilik Seru', 'Sahabat Rasulullah', 'Aku Cinta Al-Quran'];

    var pdRows = [];
    var lbRows = [];
    for (var pIdx = 0; pIdx < allStudents.length; pIdx++) {
      var stPd = allStudents[pIdx];
      var waliStu = (kelasByName[stPd.namaKelas] && kelasByName[stPd.namaKelas].namaWali) || auth.user.nama;
      var totS = 0, totI = 0, totA = 0;
      var baseTb = 116 + ((Number(stPd.jenjang) - 1) * 5) + (stPd.idxInClass % 6);
      var baseBb = 20 + ((Number(stPd.jenjang) - 1) * 3) + (stPd.idxInClass % 5);
      var highAlphaStu = (stPd.namaKelas === '1A' && stPd.idxInClass >= 17) || (stPd.idxInClass === 5 && (stPd.namaKelas === '3A' || stPd.namaKelas === '5A'));

      for (var mo = 0; mo < activeMonths.length; mo++) {
        var bName = activeMonths[mo];
        var mS = (pIdx % 4 === 0 && mo === 1) ? 1 : 0;
        var mI = (pIdx % 5 === 0 && mo === 2) ? 1 : 0;
        var mA = 0;
        if (highAlphaStu) {
          if (stPd.idxInClass % 2 === 0) {
            mS = 1; mI = 0; mA = 3;
          } else {
            mS = 2; mI = 1; mA = 1;
          }
        }
        var mH = Math.max(0, defEfektif - mS - mI - mA);
        totS += mS; totI += mI; totA += mA;
        var curTb = Math.round((baseTb + (mo * 0.3)) * 10) / 10;
        var curBb = Math.round((baseBb + (mo * 0.2)) * 10) / 10;
        var curSikap = (stPd.idxInClass < 2) ? 'A' : 'B';
        var curDis = highAlphaStu ? 'C' : 'B';
        var curLit = 'Membaca buku "' + literasiTitles[(pIdx + mo) % literasiTitles.length] + '" (' + (2 + (mo % 2)) + ' buku)';
        var curEks = ekskulOpts[pIdx % ekskulOpts.length] + ' (' + (stPd.idxInClass < 3 ? 'A' : 'B') + ')';
        var curCat = highAlphaStu
          ? ('Ananda ' + stPd.namaSiswa + ' perlu pendampingan kehadiran pada bulan ' + bName + '.')
          : ('Ananda ' + stPd.namaSiswa + ' aktif dan konsisten dalam pembelajaran bulan ' + bName + '.');

        lbRows.push([
          'DMY-LB-' + stPd.namaKelas + '-' + ('0' + (stPd.idxInClass + 1)).slice(-2) + '-' + (mo + 1),
          nowStr, tahun, semester, bName, stPd.idKelas, stPd.idSiswa,
          defEfektif, mH, mS, mI, mA, curSikap, curDis, 'B',
          String(curTb), String(curBb), curLit, curEks, curCat, waliStu
        ]);
      }

      var finalTb = Math.round((baseTb + ((activeMonths.length - 1) * 0.3)) * 10) / 10;
      var finalBb = Math.round((baseBb + ((activeMonths.length - 1) * 0.2)) * 10) / 10;
      var eksNama = ekskulOpts[pIdx % ekskulOpts.length];
      pdRows.push([
        'DMY-PD-' + stPd.namaKelas + '-' + ('0' + (stPd.idxInClass + 1)).slice(-2),
        nowStr, tahun, semester, stPd.idKelas, stPd.idSiswa,
        stPd.idxInClass < 3 ? 'A' : 'B', 'B',
        JSON.stringify([literasiTitles[pIdx % literasiTitles.length], literasiTitles[(pIdx + 2) % literasiTitles.length]]),
        stPd.idxInClass < 3 ? 'A' : 'B', eksNama, 'Aktif dalam kegiatan ' + eksNama + '.',
        'B', 'Anggota Regu', pdDefCfg.keterampilanPramuka || 'Baris Berbaris & Simpul Dasar',
        stPd.idxInClass < 2 ? 'A' : 'B', highAlphaStu ? 'C' : 'B', 'B',
        totS, totI, totA, String(finalTb), String(finalBb), 'Normal', 'Normal', 'Bersih', '-',
        'Ananda ' + stPd.namaSiswa + ' menunjukkan akhlak dan kemajuan belajar yang baik pada semester ' + semester + '.', waliStu
      ]);
    }
    appendBatchDummyRowsFast(ss.getSheetByName(SHEET_NAMES.DATA_PD), DB_SCHEMA.DataPengembanganDiri.length, pdRows);
    appendBatchDummyRowsFast(ss.getSheetByName(SHEET_NAMES.LAPORAN_BULANAN), DB_SCHEMA.LaporanBulanan.length, lbRows);

    // 10. NilaiQa (50 siswa x 5 bulan per Jenjang)
    var qaIndByJenjang = {};
    var qaRows = [];
    for (var qi = 0; qi < allStudents.length; qi++) {
      var qStu = allStudents[qi];
      var qJKey = String(qStu.jenjang || '1');
      if (!qaIndByJenjang[qJKey]) {
        qaIndByJenjang[qJKey] = (typeof loadQaIndicatorsForContext === 'function')
          ? loadQaIndicatorsForContext(ss, tahun, semester, qStu.jenjang).indicators
          : [];
      }
      var qaInd = qaIndByJenjang[qJKey];
      var qSkor = {};
      for (var ii = 0; ii < qaInd.length; ii++) {
        var kodeI = qaInd[ii].kodeIndikator;
        var noAsp = Number(qaInd[ii].noAspek) || 1;
        var baseQ = 2;
        if (noAsp === 5 || noAsp === 6 || noAsp === 7) {
          baseQ = ((qi + ii) % 2 === 0) ? 1 : 2;
        } else if (noAsp === 2 || noAsp === 4) {
          baseQ = ((qi + ii) % 5 === 0) ? 1 : 2;
        } else {
          baseQ = ((qi + ii) % 8 === 0) ? 1 : 2;
        }
        var m5Q = (qStu.idxInClass >= 3 && noAsp >= 5) ? 1 : baseQ;
        qSkor[kodeI] = [baseQ, baseQ, (noAsp === 7 && qi % 3 === 0) ? 1 : baseQ, baseQ, m5Q];
      }
      var qaPekanArr = (typeof getQaBulanEffectiveWeeksServer === 'function') ? getQaBulanEffectiveWeeksServer(tahun, semester, activeMonths) : null;
      var qaSum = (typeof computeQaAspekSummaryServer === 'function') ? computeQaAspekSummaryServer(qaInd, qSkor, settings, qaPekanArr) : [];
      var waliQa = (kelasByName[qStu.namaKelas] && kelasByName[qStu.namaKelas].namaWali) || auth.user.nama;
      qaRows.push([
        'DMY-QA-' + qStu.namaKelas + '-' + ('0' + (qStu.idxInClass + 1)).slice(-2),
        nowStr, tahun, semester, qStu.idKelas, qStu.idSiswa,
        JSON.stringify(activeMonths), JSON.stringify(qSkor), JSON.stringify(qaSum), waliQa
      ]);
    }
    appendBatchDummyRowsFast(ss.getSheetByName(SHEET_NAMES.NILAI_QA), DB_SCHEMA.NilaiQa.length, qaRows);

    // 11. NilaiRapor Outstanding (50 siswa x 4 program per Fase = 200 baris)
    var outRows = [];
    for (var oi = 0; oi < allStudents.length; oi++) {
      var oStu = allStudents[oi];
      var fProgs = progsByFase[oStu.fase] || progsByFase.A;
      var waliOut = (kelasByName[oStu.namaKelas] && kelasByName[oStu.namaKelas].namaWali) || auth.user.nama;
      for (var opi = 0; opi < fProgs.length; opi++) {
        var oPrg = fProgs[opi];
        var lvl = (oStu.idxInClass < 2) ? 4 : (oStu.idxInClass < 4 ? 3 : (oi % 5 === 0 ? 1 : 2));
        outRows.push([
          'DMY-OUT-' + oStu.namaKelas + '-' + ('0' + (oStu.idxInClass + 1)).slice(-2) + '-0' + (opi + 1),
          nowStr, tahun, semester, oStu.idSiswa, oPrg.idProgram, String(lvl),
          'Ananda ' + oStu.namaSiswa + ' menunjukkan capaian ' + (lvl >= 3 ? 'sangat baik' : 'berkembang') + ' pada program ' + oPrg.namaProgram + '.',
          waliOut
        ]);
      }
    }
    appendBatchDummyRowsFast(ss.getSheetByName(SHEET_NAMES.NILAI), DB_SCHEMA.NilaiRapor.length, outRows);

    SpreadsheetApp.flush();
    invalidateAppCaches();

    return {
      status: 'success',
      classesCount: showcaseClasses.length,
      studentsCount: siswaRows.length,
      usersCount: userRows.length,
      mapelsCount: allMapels.length,
      sasCount: akadRows.length,
      laporanBulananCount: lbRows.length,
      outstandingCount: outRows.length,
      message: 'Database demo lengkap berhasil dibangun: ' + showcaseClasses.length + ' kelas (1A-6A), ' + siswaRows.length + ' siswa, ' + userRows.length + ' akun (Admin, Kepsek, Wakakur, Wali Kelas, 11 Guru Mapel & Pending), ' + akadRows.length + ' nilai SAS/Akademik, ' + lbRows.length + ' Laporan Bulanan & ' + outRows.length + ' nilai Outstanding.'
    };
  } catch (err) {
    Logger.log('Error seedDummyKelas1DataServer: ' + err.toString());
    return { status: 'error', message: err.toString() };
  } finally {
    lock.releaseLock();
  }
}

/**
 * Tools Audit & Integritas Data (Khusus Admin, terinspirasi Monitoring Al-Qur'an R-1)
 */
function runDataAuditServer(payload) {
  try {
    ensureDatabaseReady();
    payload = payload || {};
    var auth = requireAuthSession(payload.sessionToken, 'Admin');
    if (!auth.ok) return { status: 'error', message: auth.message };

    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var snap = getCachedDatabaseSnapshot(false);
    var settings = getRaporSettings();
    var tahun = sanitizeInputText(payload.tahunAjaran, 20) || settings.tahunAjaran;
    var semester = sanitizeInputText(payload.semester, 20) === 'Genap' ? 'Genap' : 'Ganjil';
    var semLow = semester.toLowerCase();

    var kMap = buildKelasMapInternal();
    var activeKelas = [];
    Object.keys(kMap).forEach(function (kid) {
      if (String(kMap[kid].status || 'Aktif').toLowerCase() === 'aktif') activeKelas.push(kMap[kid]);
    });

    var anomalies = [];
    for (var kc = 0; kc < activeKelas.length; kc++) {
      if (!String(activeKelas[kc].namaWaliKelas || '').trim()) {
        anomalies.push({ kategori: 'Kelas & Wali', tingkat: 'Peringatan', item: 'Kelas ' + activeKelas[kc].namaKelas, keterangan: 'Belum memiliki Wali Kelas ditetapkan.' });
      }
    }

    var sRows = snap.siswa || [];
    var activeStudents = [];
    var nisSeen = {};
    var missingNisCount = 0;
    var duplicateNisCount = 0;
    for (var s = 0; s < sRows.length; s++) {
      var sr = sRows[s];
      if (String(sr[COL_SISWA.STATUS] || 'Aktif').trim().toLowerCase() !== 'aktif') continue;
      var sid = String(sr[COL_SISWA.ID] || '').trim();
      var nama = formatNamaTitleCase(String(sr[COL_SISWA.NAMA] || '').trim());
      var nis = String(sr[COL_SISWA.NIS] || '').trim();
      var nisn = String(sr[COL_SISWA.NISN] || '').trim();
      var kidS = String(sr[COL_SISWA.ID_KELAS] || '').trim();
      activeStudents.push({ idSiswa: sid, namaSiswa: nama, idKelas: kidS, nis: nis, nisn: nisn });
      if (!nis || !nisn) {
        missingNisCount += 1;
        if (anomalies.length < 40) {
          anomalies.push({ kategori: 'Identitas Siswa', tingkat: 'Belum Lengkap', item: nama, keterangan: (!nis ? 'NIS kosong ' : '') + (!nisn ? 'NISN kosong' : '') });
        }
      }
      if (nis) {
        if (nisSeen[nis]) {
          duplicateNisCount += 1;
          anomalies.push({ kategori: 'Duplikat NIS', tingkat: 'Anomali', item: nama + ' (NIS ' + nis + ')', keterangan: 'NIS ganda dengan siswa ' + nisSeen[nis] + '.' });
        } else {
          nisSeen[nis] = nama;
        }
      }
      if (!kMap[kidS]) {
        duplicateNisCount += 1;
        anomalies.push({ kategori: 'Rombel Siswa', tingkat: 'Anomali', item: nama, keterangan: 'Terdaftar pada ID kelas yang tidak aktif/tidak ada.' });
      }
    }

    var akRows = readSheetCachedFast(ss, SHEET_NAMES.NILAI_AKAD, DB_SCHEMA.NilaiAkademik.length);
    var pdRows = readSheetCachedFast(ss, SHEET_NAMES.DATA_PD, DB_SCHEMA.DataPengembanganDiri.length);
    var qaRows = readSheetCachedFast(ss, SHEET_NAMES.NILAI_QA, DB_SCHEMA.NilaiQa.length);
    var outRows = snap.nilai || [];

    var akOkByStu = {};
    var emptyDescCount = 0;
    for (var a = 0; a < akRows.length; a++) {
      var ar = akRows[a];
      if (String(ar[COL_NILAI_AKAD.TAHUN] || '').trim() !== tahun || String(ar[COL_NILAI_AKAD.SEMESTER] || '').trim().toLowerCase() !== semLow) continue;
      var aSid = String(ar[COL_NILAI_AKAD.ID_SISWA] || '').trim();
      if (ar[COL_NILAI_AKAD.RAPOR_BULAT] !== '' && ar[COL_NILAI_AKAD.RAPOR_BULAT] !== null) {
        akOkByStu[aSid] = true;
        if (!String(ar[COL_NILAI_AKAD.DESK1] || '').trim() || !String(ar[COL_NILAI_AKAD.DESK2] || '').trim()) {
          emptyDescCount += 1;
        }
      }
    }
    if (emptyDescCount > 0) {
      anomalies.push({ kategori: 'Deskripsi Rapor', tingkat: 'Belum Lengkap', item: emptyDescCount + ' entri nilai mapel', keterangan: 'Deskripsi 1 atau Deskripsi 2 masih kosong pada periode ' + tahun + ' ' + semester + '.' });
    }

    var pdOkByStu = {};
    for (var p = 0; p < pdRows.length; p++) {
      var pr = pdRows[p];
      if (String(pr[COL_PD.TAHUN] || '').trim() !== tahun || String(pr[COL_PD.SEMESTER] || '').trim().toLowerCase() !== semLow) continue;
      pdOkByStu[String(pr[COL_PD.ID_SISWA] || '').trim()] = true;
    }
    var qaOkByStu = {};
    for (var q = 0; q < qaRows.length; q++) {
      var qr = qaRows[q];
      if (String(qr[COL_NILAI_QA.TAHUN] || '').trim() !== tahun || String(qr[COL_NILAI_QA.SEMESTER] || '').trim().toLowerCase() !== semLow) continue;
      qaOkByStu[String(qr[COL_NILAI_QA.ID_SISWA] || '').trim()] = true;
    }
    var outOkByStu = {};
    for (var o = 0; o < outRows.length; o++) {
      var orow = outRows[o];
      if (String(orow[COL_NILAI.TAHUN] || '').trim() !== tahun || String(orow[COL_NILAI.SEMESTER] || '').trim().toLowerCase() !== semLow) continue;
      outOkByStu[String(orow[COL_NILAI.ID_SISWA] || '').trim()] = true;
    }

    var siapCount = 0;
    var belumCount = 0;
    for (var si = 0; si < activeStudents.length; si++) {
      var stId = activeStudents[si].idSiswa;
      if (akOkByStu[stId] && pdOkByStu[stId] && qaOkByStu[stId] && outOkByStu[stId]) siapCount += 1;
      else belumCount += 1;
    }

    return {
      status: 'success',
      summary: {
        totalMaster: activeStudents.length,
        totalComplete: siapCount,
        totalIncomplete: belumCount + (missingNisCount > 0 ? 1 : 0) + (emptyDescCount > 0 ? 1 : 0),
        totalAnomalies: duplicateNisCount + anomalies.filter(function (x) { return x.tingkat === 'Anomali'; }).length
      },
      anomalies: anomalies.slice(0, 60)
    };
  } catch (err) {
    Logger.log('Error runDataAuditServer: ' + err.toString());
    return { status: 'error', message: err.toString() };
  }
}

/**
 * Alat Kenaikan Kelas / Kelulusan Massal per Rombel (Khusus Admin)
 */
function promoteStudentsClassBatchServer(payload) {
  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    ensureDatabaseReady();
    payload = payload || {};
    var auth = requireAuthSession(payload.sessionToken, 'Admin');
    if (!auth.ok) return { status: 'error', message: auth.message };

    var sourceId = sanitizeInputText(payload.sourceKelasId, 40);
    var targetId = sanitizeInputText(payload.targetKelasId, 40);
    var mode = sanitizeInputText(payload.mode, 20) || 'promote';
    if (!sourceId) return { status: 'error', message: 'Pilih kelas asal terlebih dahulu.' };
    if (mode === 'promote' && (!targetId || targetId === sourceId)) {
      return { status: 'error', message: 'Pilih kelas tujuan yang berbeda dari kelas asal.' };
    }

    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var sheet = ss.getSheetByName(SHEET_NAMES.SISWA);
    if (!sheet || sheet.getLastRow() <= 1) return { status: 'error', message: 'Data siswa masih kosong.' };

    var rows = sheet.getRange(2, 1, sheet.getLastRow() - 1, DB_SCHEMA.DataSiswa.length).getDisplayValues();
    var updates = {};
    var movedCount = 0;
    var note = (mode === 'graduate') ? ('Lulus massal pada ' + nowJakartaStr()) : ('Kenaikan kelas massal pada ' + nowJakartaStr());

    for (var i = 0; i < rows.length; i++) {
      var r = rows[i];
      if (String(r[COL_SISWA.ID_KELAS] || '').trim() !== sourceId) continue;
      if (String(r[COL_SISWA.STATUS] || 'Aktif').trim().toLowerCase() !== 'aktif') continue;
      var nextRow = r.slice();
      if (mode === 'graduate') {
        nextRow[COL_SISWA.STATUS] = 'Lulus';
        nextRow[COL_SISWA.CATATAN_MUTASI] = note;
      } else {
        nextRow[COL_SISWA.ID_KELAS] = targetId;
        nextRow[COL_SISWA.CATATAN_MUTASI] = note;
      }
      updates[String(i + 2)] = nextRow;
      movedCount += 1;
    }

    if (movedCount === 0) {
      return { status: 'error', message: 'Tidak ada siswa berstatus Aktif di kelas asal.' };
    }

    batchUpdateSheetRowsFast(sheet, updates, DB_SCHEMA.DataSiswa.length);
    SpreadsheetApp.flush();
    invalidateAppCaches();

    return {
      status: 'success',
      movedCount: movedCount,
      message: (mode === 'graduate'
        ? (movedCount + ' siswa berhasil diluluskan.')
        : (movedCount + ' siswa berhasil dipindahkan ke kelas tujuan.'))
    };
  } catch (err) {
    Logger.log('Error promoteStudentsClassBatchServer: ' + err.toString());
    return { status: 'error', message: err.toString() };
  } finally {
    lock.releaseLock();
  }
}
