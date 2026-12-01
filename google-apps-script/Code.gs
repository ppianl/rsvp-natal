/**
 * ============================================================================
 * CELESTIAL NOCTURNE / STARRY GALA — GOOGLE SHEETS DATABASE API (Apps Script)
 * ============================================================================
 * Cara Setup (2 Menit):
 * 1. Buka https://sheets.google.com dan buat Spreadsheet baru (misal: "DB Starry Gala 2026").
 * 2. Klik menu: Extensions (Ekstensi) -> Apps Script.
 * 3. Hapus seluruh kode bawaan, lalu tempel (paste) seluruh isi file ini.
 * 4. Klik "Deploy" (Terapkan) -> "New deployment" (Deployment baru).
 * 5. Pilih tipe: "Web app" (Aplikasi web).
 *    - Execute as: "Me" (Saya)
 *    - Who has access: "Anyone" (Siapa saja)
 * 6. Klik Deploy, salin Web App URL (https://script.google.com/macros/s/.../exec).
 * 7. Tempel URL tersebut di assets/js/config.js (googleSheetApiUrl) ATAU langsung
 *    di halaman Panitia (scanner.html) -> tombol "Pengaturan Spreadsheet".
 * ============================================================================
 */

var SHEET_NAME = 'Database_Tamu';
var HEADERS = [
  'ticket_code',
  'name',
  'contact',
  'category',
  'table_no',
  'attendance',
  'guests_count',
  'wish',
  'checked_in',
  'checkin_time',
  'created_at',
  'source'
];

function getOrCreateSheet() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName(SHEET_NAME);
  if (!sheet) {
    sheet = ss.insertSheet(SHEET_NAME);
    sheet.getRange(1, 1, 1, HEADERS.length).setValues([HEADERS]);
    var headerRange = sheet.getRange(1, 1, 1, HEADERS.length);
    headerRange.setBackground('#060E20');
    headerRange.setFontColor('#D4AF37');
    headerRange.setFontWeight('bold');
    sheet.setFrozenRows(1);
    sheet.autoResizeColumns(1, HEADERS.length);
  }
  return sheet;
}

function readAllGuests(sheet) {
  var lastRow = sheet.getLastRow();
  if (lastRow <= 1) return [];
  var values = sheet.getRange(2, 1, lastRow - 1, HEADERS.length).getValues();
  var list = [];
  for (var i = 0; i < values.length; i++) {
    var row = values[i];
    if (!row[0] && !row[1]) continue;
    var obj = {};
    for (var j = 0; j < HEADERS.length; j++) {
      var val = row[j];
      if (val instanceof Date) {
        val = Utilities.formatDate(val, 'Asia/Jakarta', 'yyyy-MM-dd HH:mm:ss');
      }
      obj[HEADERS[j]] = val !== null && val !== undefined ? String(val) : '';
    }
    obj._rowNumber = i + 2;
    list.push(obj);
  }
  return list;
}

function computeStats(guests) {
  var confirmedCount = 0, confirmedPax = 0, declinedCount = 0, checkedInCount = 0, checkedInPax = 0;
  for (var i = 0; i < guests.length; i++) {
    var g = guests[i];
    var pax = Math.max(1, parseInt(g.guests_count || '1', 10) || 1);
    if (String(g.attendance).toLowerCase() === 'hadir') {
      confirmedCount++;
      confirmedPax += pax;
    } else {
      declinedCount++;
    }
    if (String(g.checked_in).toUpperCase() === 'YA') {
      checkedInCount++;
      checkedInPax += pax;
    }
  }
  return {
    total_invitations: guests.length,
    confirmed_count: confirmedCount,
    confirmed_pax: confirmedPax,
    declined_count: declinedCount,
    checked_in_count: checkedInCount,
    checked_in_pax: checkedInPax,
    not_arrived_count: Math.max(0, confirmedCount - checkedInCount)
  };
}

function generateTicketCode(guests, prefix) {
  prefix = String(prefix || 'PMK').toUpperCase().replace(/[^A-Z0-9]/g, '') || 'PMK';
  var existing = {};
  for (var i = 0; i < guests.length; i++) {
    existing[String(guests[i].ticket_code).toUpperCase()] = true;
  }
  var chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  for (var t = 0; t < 30; t++) {
    var code = prefix + '-';
    for (var c = 0; c < 6; c++) {
      code += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    if (!existing[code]) return code;
  }
  return prefix + '-' + String(Date.now()).slice(-6);
}

function assignTable() {
  return '-';
}

function nowJakarta() {
  return Utilities.formatDate(new Date(), 'Asia/Jakarta', 'yyyy-MM-dd HH:mm:ss');
}

function stripInternal(guest) {
  var out = {};
  for (var j = 0; j < HEADERS.length; j++) {
    out[HEADERS[j]] = guest[HEADERS[j]] || '';
  }
  return out;
}

function jsonResponse(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

function doGet(e) {
  var params = (e && e.parameter) ? e.parameter : {};
  return handleRequest(params);
}

function doPost(e) {
  var body = {};
  try {
    if (e && e.postData && e.postData.contents) {
      body = JSON.parse(e.postData.contents);
    }
  } catch (err) {
    return jsonResponse({ ok: false, error: 'Invalid JSON payload: ' + err.message });
  }
  return handleRequest(body);
}

function handleRequest(body) {
  var lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    var sheet = getOrCreateSheet();
    var guests = readAllGuests(sheet);
    var action = String(body.action || 'list');

    if (action === 'ping') {
      return jsonResponse({
        ok: true,
        source: 'google_sheets',
        sheet_name: SHEET_NAME,
        count: guests.length,
        server_time: nowJakarta()
      });
    }

    if (action === 'list') {
      var clean = guests.map(stripInternal).reverse();
      return jsonResponse({
        ok: true,
        source: 'google_sheets',
        guests: clean,
        stats: computeStats(guests)
      });
    }

    if (action === 'lookup') {
      var q = String(body.query || '').trim().toLowerCase();
      var found = null;
      for (var i = guests.length - 1; i >= 0; i--) {
        var g = guests[i];
        if (
          String(g.ticket_code).toLowerCase() === q ||
          String(g.contact).toLowerCase() === q ||
          String(g.name).toLowerCase().indexOf(q) !== -1
        ) {
          found = stripInternal(g);
          break;
        }
      }
      return jsonResponse({ ok: true, found: !!found, guest: found });
    }

    if (action === 'rsvp') {
      var name = String(body.name || '').trim();
      var contact = String(body.contact || '').trim();
      if (!name || !contact) {
        return jsonResponse({ ok: false, error: 'Nama dan Kontak wajib diisi.' });
      }
      var category = String(body.category || 'Tamu Undangan').trim();
      var isHadir = String(body.attendance || 'Hadir').toLowerCase() === 'hadir';
      var attendance = isHadir ? 'Hadir' : 'Tidak Hadir';
      var guestsCount = isHadir ? Math.max(1, Math.min(10, parseInt(body.guests_count || '1', 10) || 1)) : 0;
      var ticketCode = generateTicketCode(guests, body.ticket_prefix || 'PMK');
      var tableNo = isHadir ? assignTable(category, guests.length) : '-';

      var newGuest = {
        ticket_code: ticketCode,
        name: name,
        contact: contact,
        category: category,
        table_no: tableNo,
        attendance: attendance,
        guests_count: String(guestsCount),
        wish: String(body.wish || '').trim(),
        checked_in: 'BELUM',
        checkin_time: '',
        created_at: nowJakarta(),
        source: 'RSVP Web'
      };

      sheet.appendRow(HEADERS.map(function (h) { return newGuest[h]; }));
      guests.push(newGuest);

      return jsonResponse({
        ok: true,
        source: 'google_sheets',
        guest: newGuest,
        stats: computeStats(guests)
      });
    }

    if (action === 'checkin') {
      var code = String(body.ticket_code || '').trim().toUpperCase();
      var target = null;
      for (var k = 0; k < guests.length; k++) {
        if (String(guests[k].ticket_code).trim().toUpperCase() === code) {
          target = guests[k];
          break;
        }
      }
      if (!target) {
        return jsonResponse({
          ok: true,
          status: 'not_found',
          ticket_code: code,
          message: 'Kode tiket tidak terdaftar di Google Sheets.'
        });
      }
      if (String(target.checked_in).toUpperCase() === 'YA') {
        return jsonResponse({
          ok: true,
          status: 'already_checked_in',
          guest: stripInternal(target),
          message: 'Barcode/QR sudah digunakan pada ' + target.checkin_time
        });
      }

      var now = nowJakarta();
      target.checked_in = 'YA';
      target.checkin_time = now;
      if (String(target.attendance).toLowerCase() !== 'hadir') {
        target.attendance = 'Hadir';
        if ((parseInt(target.guests_count, 10) || 0) < 1) target.guests_count = '1';
      }

      sheet.getRange(target._rowNumber, 1, 1, HEADERS.length).setValues([
        HEADERS.map(function (h) { return target[h]; })
      ]);

      return jsonResponse({
        ok: true,
        status: 'valid',
        guest: stripInternal(target),
        stats: computeStats(guests),
        message: 'Selamat datang! Check-in berhasil.'
      });
    }

    if (action === 'walkin') {
      var wName = String(body.name || '').trim();
      if (!wName) return jsonResponse({ ok: false, error: 'Nama tamu wajib diisi.' });
      var wCat = String(body.category || 'Mahasiswa / Anggota PMK').trim();
      var wPax = Math.max(1, Math.min(15, parseInt(body.guests_count || '1', 10) || 1));
      var wNow = nowJakarta();
      var walkinGuest = {
        ticket_code: generateTicketCode(guests, body.ticket_prefix || 'PMK'),
        name: wName,
        contact: String(body.contact || '-').trim() || '-',
        category: wCat,
        table_no: String(body.table_no || '').trim() || assignTable(wCat, guests.length),
        attendance: 'Hadir',
        guests_count: String(wPax),
        wish: String(body.wish || 'Registrasi On-The-Spot Check-In').trim(),
        checked_in: 'YA',
        checkin_time: wNow,
        created_at: wNow,
        source: 'Manual Walk-In'
      };
      sheet.appendRow(HEADERS.map(function (h) { return walkinGuest[h]; }));
      guests.push(walkinGuest);
      return jsonResponse({
        ok: true,
        status: 'valid',
        guest: walkinGuest,
        stats: computeStats(guests)
      });
    }

    if (action === 'undo_checkin') {
      var uCode = String(body.ticket_code || '').trim().toUpperCase();
      for (var m = 0; m < guests.length; m++) {
        if (String(guests[m].ticket_code).trim().toUpperCase() === uCode) {
          guests[m].checked_in = 'BELUM';
          guests[m].checkin_time = '';
          sheet.getRange(guests[m]._rowNumber, 1, 1, HEADERS.length).setValues([
            HEADERS.map(function (h) { return guests[m][h]; })
          ]);
          return jsonResponse({
            ok: true,
            guest: stripInternal(guests[m]),
            stats: computeStats(guests)
          });
        }
      }
      return jsonResponse({ ok: false, error: 'Kode tiket tidak ditemukan.' });
    }

    if (action === 'delete') {
      var dCode = String(body.ticket_code || '').trim().toUpperCase();
      for (var n = 0; n < guests.length; n++) {
        if (String(guests[n].ticket_code).trim().toUpperCase() === dCode) {
          sheet.deleteRow(guests[n]._rowNumber);
          guests.splice(n, 1);
          return jsonResponse({ ok: true, stats: computeStats(guests) });
        }
      }
      return jsonResponse({ ok: false, error: 'Kode tiket tidak ditemukan.' });
    }

    return jsonResponse({ ok: false, error: 'Unknown action: ' + action });
  } finally {
    lock.releaseLock();
  }
}
