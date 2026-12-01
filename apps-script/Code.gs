/**
 * BORANG PERMOHONAN CUTI — PAS KAWASAN BAKRI
 * Backend (Google Apps Script) untuk laman GitHub Pages.
 *
 * Pasang: Google Sheet "data kakitangan" > Extensions > Apps Script >
 * tampal fail ini > Deploy > New deployment > Web app
 *   Execute as: Me   |   Who has access: Anyone
 * Salin URL /exec ke config.js (API_URL).
 */

// ===================== TETAPAN =====================
const TETAPAN = {
  SHEET_ID: '',                 // kosong = guna Sheet yang skrip ini terikat (Extensions > Apps Script)
  TAB_STAF: 'Kakitangan',
  TAB_MOHON: 'Permohonan',
  PDF_FOLDER_ID: '',            // kosong = auto cipta folder "Borang Cuti PDF" dalam My Drive
  PDF_FOLDER_NAMA: 'Borang Cuti PDF',
  LOGO_URL: 'https://ammarfirdaus-code.github.io/borang-cuti-markaz-bakri/assets/logo.png',
  PENGESAH_NAMA: 'USTAZ KAMAL',
  PENGESAH_JAWATAN: 'YDP PAS Kawasan Bakri',
  ORG: 'PAS KAWASAN BAKRI',
  NO_DAFTAR: 'PPM/J26/52-2477(2)',
  ALAMAT: 'Markaz PAS Kawasan Bakri, Lot JBB 29, Kg. Jeram Masjid, 84000 Muar, Johor Darul Takzim',
  ZON: 'Asia/Kuala_Lumpur',
  JENIS_SAH: ['Cuti Tahun', 'Cuti Sakit (MC)', 'Cuti Kecemasan', 'Cuti Tanpa Rekod', 'Cuti Haji/Umrah', 'Cuti Bersalin/Isteri Bersalin']
};
// ====================================================

function doGet(e) {
  try {
    const p = (e && e.parameter) || {};
    if (p.action === 'semak') return json_(semakStaf_(p.ic));
    return json_({ ok: true, mesej: 'API Borang Cuti aktif.' });
  } catch (err) {
    return json_({ ok: false, mesej: err.message });
  }
}

function doPost(e) {
  try {
    const d = JSON.parse(e.postData.contents || '{}');
    if (d.action === 'hantar') return json_(hantar_(d));
    return json_({ ok: false, mesej: 'Tindakan tidak dikenali.' });
  } catch (err) {
    return json_({ ok: false, mesej: err.message });
  }
}

// ---------- Logik ----------
function buku_() {
  return TETAPAN.SHEET_ID ? SpreadsheetApp.openById(TETAPAN.SHEET_ID) : SpreadsheetApp.getActiveSpreadsheet();
}

function normIC_(v) {
  const s = String(v == null ? '' : v).replace(/\D/g, '');
  return s ? s.padStart(12, '0') : '';
}

function cariStaf_(ic) {
  const ss = buku_();
  const rows = ss.getSheetByName(TETAPAN.TAB_STAF).getDataRange().getValues();
  for (let i = 1; i < rows.length; i++) {
    if (normIC_(rows[i][0]) === ic) {
      return {
        ic: ic,
        nama: String(rows[i][1]).trim(),
        emel: String(rows[i][2] || '').trim(),
        baki: { tahunan: rows[i][3] === '' ? '-' : rows[i][3], sakit: rows[i][4] === '' ? '-' : rows[i][4], lain: rows[i][5] || '-' }
      };
    }
  }
  return null;
}

function tarikhStr_(v) {
  if (v instanceof Date) return Utilities.formatDate(v, TETAPAN.ZON, 'yyyy-MM-dd');
  return String(v || '').trim();
}

function sejarah_(ic, had) {
  const sh = buku_().getSheetByName(TETAPAN.TAB_MOHON);
  if (sh.getLastRow() < 1) return [];
  const rows = sh.getDataRange().getValues();
  const out = [];
  for (let i = rows.length - 1; i >= 0 && out.length < (had || 5); i--) {
    if (normIC_(rows[i][1]) !== ic) continue;
    out.push({ jenis: rows[i][4], mula: tarikhStr_(rows[i][5]), tamat: tarikhStr_(rows[i][6]), status: rows[i][8] || 'Menunggu Kelulusan' });
  }
  return out;
}

function semakStaf_(icRaw) {
  const ic = normIC_(icRaw);
  if (ic.length !== 12) throw new Error('No. Kad Pengenalan mesti 12 digit.');
  const staf = cariStaf_(ic);
  if (!staf) throw new Error('No. Kad Pengenalan tiada dalam rekod kakitangan.');
  return { ok: true, staf: staf, sejarah: sejarah_(ic, 5) };
}

function hantar_(d) {
  const ic = normIC_(d.ic);
  const staf = cariStaf_(ic);
  if (!staf) throw new Error('No. Kad Pengenalan tiada dalam rekod kakitangan.');
  if (TETAPAN.JENIS_SAH.indexOf(d.jenis) < 0) throw new Error('Jenis cuti tidak sah.');
  const re = /^\d{4}-\d{2}-\d{2}$/;
  if (!re.test(d.mula) || !re.test(d.tamat)) throw new Error('Format tarikh tidak sah.');
  if (d.tamat < d.mula) throw new Error('Tarikh tamat tidak boleh sebelum tarikh mula.');
  const sebab = String(d.sebab || '').trim().slice(0, 500);
  if (sebab.length < 3) throw new Error('Sila nyatakan sebab permohonan.');
  const hari = Math.round((new Date(d.tamat) - new Date(d.mula)) / 864e5) + 1;

  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const sh = buku_().getSheetByName(TETAPAN.TAB_MOHON);
    // Halang hantar berganda (tekan butang dua kali)
    if (sh.getLastRow() > 0) {
      const rows = sh.getDataRange().getValues();
      const dup = rows.some(r => normIC_(r[1]) === ic && r[4] === d.jenis && tarikhStr_(r[5]) === d.mula && tarikhStr_(r[6]) === d.tamat);
      if (dup) throw new Error('Permohonan yang sama (jenis & tarikh) sudah dihantar sebelum ini.');
    }
    const masa = Utilities.formatDate(new Date(), TETAPAN.ZON, 'dd/MM/yyyy HH:mm:ss');
    sh.appendRow([masa, "'" + ic, staf.nama, staf.emel, d.jenis, d.mula, d.tamat, sebab, 'Menunggu Kelulusan']);
  } finally {
    lock.releaseLock();
  }

  const pdfUrl = janaPdf_(staf, d.jenis, d.mula, d.tamat, hari, sebab);
  return { ok: true, pdfUrl: pdfUrl, hari: hari, jenis: d.jenis, mula: d.mula, tamat: d.tamat, sebab: sebab };
}

// ---------- PDF ----------
function folder_() {
  if (TETAPAN.PDF_FOLDER_ID) return DriveApp.getFolderById(TETAPAN.PDF_FOLDER_ID);
  const it = DriveApp.getFoldersByName(TETAPAN.PDF_FOLDER_NAMA);
  return it.hasNext() ? it.next() : DriveApp.createFolder(TETAPAN.PDF_FOLDER_NAMA);
}

function logoData_() {
  try {
    const b = UrlFetchApp.fetch(TETAPAN.LOGO_URL, { muteHttpExceptions: true });
    if (b.getResponseCode() === 200) return 'data:image/png;base64,' + Utilities.base64Encode(b.getContent());
  } catch (e) {}
  return '';
}

function esc_(s) {
  return String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
}

function janaPdf_(staf, jenis, mula, tamat, hari, sebab) {
  const f = x => x.split('-').reverse().join('/');
  const tarikh = mula === tamat ? `${f(mula)} (1 Hari)` : `${f(mula)} hingga ${f(tamat)} (${hari} Hari)`;
  const logo = logoData_();
  const html = `
  <html><head><style>
    body{font-family:Arial,sans-serif;color:#1f2937;margin:36px 44px;font-size:12px}
    .hd{text-align:center;border-bottom:3px solid #16a34a;padding-bottom:12px;margin-bottom:18px}
    .hd img{width:78px;height:78px}
    .hd h1{color:#166534;font-size:20px;margin:8px 0 2px;letter-spacing:.5px}
    .hd p{color:#16a34a;margin:0;font-size:11px}
    .org{font-size:10px;color:#6b7280;margin-top:4px}
    table{width:100%;border-collapse:collapse;margin-bottom:16px}
    td{border:1px solid #d1d5db;padding:8px 10px;vertical-align:top}
    td.l{width:32%;background:#f0fdf4;font-weight:bold;color:#166534}
    h3{font-size:12px;color:#166534;margin:16px 0 8px}
    .baki td{text-align:center}
    .ttd{width:100%;margin-top:46px}
    .ttd td{border:0;width:50%;text-align:center;padding-top:44px}
    .garis{border-top:1px solid #374151;margin:0 30px 4px}
    .ft{position:fixed;bottom:24px;left:0;right:0;text-align:center;font-size:9px;color:#6b7280}
  </style></head><body>
    <div class="hd">
      ${logo ? `<img src="${logo}">` : ''}
      <h1>BORANG PERMOHONAN CUTI</h1>
      <p>Sistem Automasi Pejabat Pintar</p>
      <div class="org">${esc_(TETAPAN.ORG)} · No. Pendaftaran: ${esc_(TETAPAN.NO_DAFTAR)}</div>
    </div>
    <h3>MAKLUMAT PEMOHON</h3>
    <table>
      <tr><td class="l">Nama Penuh</td><td>${esc_(staf.nama)}</td></tr>
      <tr><td class="l">No. Kad Pengenalan</td><td>${esc_(staf.ic)}</td></tr>
      <tr><td class="l">Emel Rasmi</td><td>${esc_(staf.emel || '-')}</td></tr>
    </table>
    <h3>BUTIRAN CUTI</h3>
    <table>
      <tr><td class="l">Jenis Cuti</td><td>${esc_(jenis)}</td></tr>
      <tr><td class="l">Tarikh Cuti</td><td>${esc_(tarikh)}</td></tr>
      <tr><td class="l">Sebab Permohonan</td><td>${esc_(sebab)}</td></tr>
    </table>
    <h3>BAKI CUTI TERKINI PEMOHON</h3>
    <table class="baki">
      <tr><td class="l" style="text-align:center">Cuti Tahunan</td><td class="l" style="text-align:center">Cuti Sakit</td><td class="l" style="text-align:center">Lain-lain</td></tr>
      <tr><td>${esc_(staf.baki.tahunan)}</td><td>${esc_(staf.baki.sakit)}</td><td>${esc_(staf.baki.lain)}</td></tr>
    </table>
    <table class="ttd"><tr>
      <td><div class="garis"></div><b>Pemohon</b><br>${esc_(staf.nama)}</td>
      <td><div class="garis"></div><b>Pengesahan</b><br>${esc_(TETAPAN.PENGESAH_NAMA)}<br>(${esc_(TETAPAN.PENGESAH_JAWATAN)})</td>
    </tr></table>
    <div class="ft">${esc_(TETAPAN.ALAMAT)}</div>
  </body></html>`;

  const nama = 'Borang_Cuti_' + staf.nama.replace(/[^A-Za-z0-9]+/g, '_') + '_' + mula + '.pdf';
  const blob = Utilities.newBlob(html, 'text/html', 'borang.html').getAs('application/pdf').setName(nama);
  const file = folder_().createFile(blob);
  file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
  return file.getUrl();
}

function json_(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}

/** Jalankan sekali dari editor untuk beri kebenaran (Sheets, Drive, UrlFetch). */
function ujiKebenaran() {
  const sh = buku_().getSheetByName(TETAPAN.TAB_STAF);
  Logger.log('Bil. kakitangan: ' + (sh.getLastRow() - 1));
  Logger.log('Folder PDF: ' + folder_().getName());
  Logger.log('Logo: ' + (logoData_() ? 'OK' : 'gagal dimuat'));
}
