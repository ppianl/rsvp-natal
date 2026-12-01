/**
 * Celestial Nocturne — Unified Spreadsheet Database Client
 * Prioritas koneksi:
 * 1. Google Sheets Apps Script Web App (jika URL terkonfigurasi)
 * 2. Local PHP CSV Spreadsheet (api/spreadsheet.php -> data/database_tamu.csv)
 * 3. Browser LocalStorage fallback (jika dibuka tanpa web server)
 */

(function () {
  const LS_GUESTS_KEY = 'celestial_gala_guests_v1';
  const LS_GSHEET_URL_KEY = 'celestial_gsheet_url_v1';

  const SEED_DEMO = [
    {
      ticket_code: 'PMK-ST8421',
      name: 'Bpk. Hendra Wijaya',
      contact: '081234567890',
      category: 'Orang Tua',
      table_no: 'Meja A1',
      attendance: 'Hadir',
      guests_count: '2',
      wish: 'Kiranya Perayaan Natal MIRACLE PMK Telkom University Jakarta 2026 membawa damai sejahtera dan kasih Kristus yang nyata.',
      checked_in: 'YA',
      checkin_time: '2026-12-19 14:35:04',
      created_at: '2026-12-01 10:15:00',
      source: 'Demo Local'
    },
    {
      ticket_code: 'PMK-GL9204',
      name: 'Clarissa Natania',
      contact: '081298765432',
      category: 'Alumni PMK',
      table_no: 'Meja B1',
      attendance: 'Hadir',
      guests_count: '1',
      wish: 'Puji Tuhan! Tidak sabar bersekutu kembali di Aula Kampus Stasiun Bumi dalam Perayaan Natal MIRACLE 2026!',
      checked_in: 'BELUM',
      checkin_time: '',
      created_at: '2026-12-01 11:22:18',
      source: 'Demo Local'
    }
  ];

  function getGoogleSheetUrl() {
    const saved = (localStorage.getItem(LS_GSHEET_URL_KEY) || '').trim();
    if (saved) return saved;
    return ((window.EVENT_CONFIG && window.EVENT_CONFIG.database && window.EVENT_CONFIG.database.googleSheetApiUrl) || '').trim();
  }

  function setGoogleSheetUrl(url) {
    const clean = (url || '').trim();
    if (clean) {
      localStorage.setItem(LS_GSHEET_URL_KEY, clean);
    } else {
      localStorage.removeItem(LS_GSHEET_URL_KEY);
    }
  }

  function getLocalApiUrl() {
    return (window.EVENT_CONFIG && window.EVENT_CONFIG.database && window.EVENT_CONFIG.database.localApiUrl) || 'api/spreadsheet.php';
  }

  function formatNow() {
    const d = new Date();
    const pad = (n) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
  }

  function computeStats(guests) {
    let confirmedCount = 0, confirmedPax = 0, declinedCount = 0, checkedInCount = 0, checkedInPax = 0;
    for (const g of guests) {
      const pax = Math.max(1, parseInt(g.guests_count || '1', 10) || 1);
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

  function loadLocalStorageGuests() {
    try {
      const raw = localStorage.getItem(LS_GUESTS_KEY);
      if (!raw) {
        localStorage.setItem(LS_GUESTS_KEY, JSON.stringify(SEED_DEMO));
        return [...SEED_DEMO];
      }
      return JSON.parse(raw);
    } catch {
      return [...SEED_DEMO];
    }
  }

  function saveLocalStorageGuests(list) {
    localStorage.setItem(LS_GUESTS_KEY, JSON.stringify(list));
  }

  function generateCode(existing, prefix = 'PMK') {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    const set = new Set(existing.map((g) => String(g.ticket_code).toUpperCase()));
    for (let i = 0; i < 30; i++) {
      let code = `${prefix}-`;
      for (let j = 0; j < 6; j++) code += chars[Math.floor(Math.random() * chars.length)];
      if (!set.has(code)) return code;
    }
    return `${prefix}-${Date.now().toString().slice(-6)}`;
  }

  function assignTable() {
    return '-';
  }

  async function callGoogleSheets(url, payload) {
    // Gunakan text/plain agar Google Apps Script tidak memicu CORS preflight OPTIONS
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(payload),
      redirect: 'follow'
    });
    if (!res.ok) throw new Error(`Google Sheets HTTP ${res.status}`);
    const data = await res.json();
    data._driver = 'google_sheets';
    return data;
  }

  async function callLocalPhp(payload) {
    const url = getLocalApiUrl();
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    const text = await res.text();
    let data;
    try {
      data = JSON.parse(text);
    } catch {
      throw new Error('PHP endpoint tidak mengembalikan JSON valid.');
    }
    data._driver = 'local_csv';
    return data;
  }

  function runLocalStorageFallback(payload) {
    const guests = loadLocalStorageGuests();
    const action = payload.action || 'list';

    if (action === 'ping') {
      return { ok: true, source: 'local_storage', _driver: 'local_storage', count: guests.length };
    }

    if (action === 'list') {
      return {
        ok: true,
        source: 'local_storage',
        _driver: 'local_storage',
        guests: [...guests].reverse(),
        stats: computeStats(guests)
      };
    }

    if (action === 'lookup') {
      const q = String(payload.query || '').trim().toLowerCase();
      const found = [...guests].reverse().find(
        (g) =>
          String(g.ticket_code).toLowerCase() === q ||
          String(g.contact).toLowerCase() === q ||
          String(g.name).toLowerCase().includes(q)
      );
      return { ok: true, found: !!found, guest: found || null, _driver: 'local_storage' };
    }

    if (action === 'rsvp') {
      const isHadir = String(payload.attendance || 'Hadir').toLowerCase() === 'hadir';
      const newGuest = {
        ticket_code: generateCode(guests, payload.ticket_prefix || 'PMK'),
        name: String(payload.name || '').trim(),
        contact: String(payload.contact || '').trim(),
        category: String(payload.category || 'Tamu Undangan'),
        table_no: isHadir ? assignTable(payload.category, guests.length) : '-',
        attendance: isHadir ? 'Hadir' : 'Tidak Hadir',
        guests_count: String(isHadir ? Math.max(1, parseInt(payload.guests_count || '1', 10) || 1) : 0),
        wish: String(payload.wish || '').trim(),
        checked_in: 'BELUM',
        checkin_time: '',
        created_at: formatNow(),
        source: 'RSVP Web (Local)'
      };
      guests.push(newGuest);
      saveLocalStorageGuests(guests);
      return { ok: true, source: 'local_storage', _driver: 'local_storage', guest: newGuest, stats: computeStats(guests) };
    }

    if (action === 'checkin') {
      const code = String(payload.ticket_code || '').trim().toUpperCase();
      const idx = guests.findIndex((g) => String(g.ticket_code).toUpperCase() === code);
      if (idx === -1) {
        return { ok: true, status: 'not_found', ticket_code: code, message: 'Kode tiket tidak terdaftar.', _driver: 'local_storage' };
      }
      if (String(guests[idx].checked_in).toUpperCase() === 'YA') {
        return {
          ok: true,
          status: 'already_checked_in',
          guest: guests[idx],
          message: `Sudah check-in pada ${guests[idx].checkin_time}`,
          _driver: 'local_storage'
        };
      }
      guests[idx].checked_in = 'YA';
      guests[idx].checkin_time = formatNow();
      guests[idx].attendance = 'Hadir';
      if ((parseInt(guests[idx].guests_count, 10) || 0) < 1) guests[idx].guests_count = '1';
      saveLocalStorageGuests(guests);
      return { ok: true, status: 'valid', guest: guests[idx], stats: computeStats(guests), _driver: 'local_storage' };
    }

    if (action === 'walkin') {
      const now = formatNow();
      const walkin = {
        ticket_code: generateCode(guests, payload.ticket_prefix || 'PMK'),
        name: String(payload.name || '').trim(),
        contact: String(payload.contact || '-').trim() || '-',
        category: String(payload.category || 'Mahasiswa / Anggota PMK'),
        table_no: String(payload.table_no || '').trim() || assignTable(payload.category || '', guests.length),
        attendance: 'Hadir',
        guests_count: String(Math.max(1, parseInt(payload.guests_count || '1', 10) || 1)),
        wish: String(payload.wish || 'Registrasi On-The-Spot'),
        checked_in: 'YA',
        checkin_time: now,
        created_at: now,
        source: 'Manual Walk-In'
      };
      guests.push(walkin);
      saveLocalStorageGuests(guests);
      return { ok: true, status: 'valid', guest: walkin, stats: computeStats(guests), _driver: 'local_storage' };
    }

    if (action === 'undo_checkin') {
      const code = String(payload.ticket_code || '').trim().toUpperCase();
      const idx = guests.findIndex((g) => String(g.ticket_code).toUpperCase() === code);
      if (idx !== -1) {
        guests[idx].checked_in = 'BELUM';
        guests[idx].checkin_time = '';
        saveLocalStorageGuests(guests);
        return { ok: true, guest: guests[idx], stats: computeStats(guests), _driver: 'local_storage' };
      }
      return { ok: false, error: 'Kode tidak ditemukan' };
    }

    if (action === 'delete') {
      const code = String(payload.ticket_code || '').trim().toUpperCase();
      const filtered = guests.filter((g) => String(g.ticket_code).toUpperCase() !== code);
      saveLocalStorageGuests(filtered);
      return { ok: true, stats: computeStats(filtered), _driver: 'local_storage' };
    }

    return { ok: false, error: 'Unknown action' };
  }

  let activeDriver = 'detecting';

  async function request(payload) {
    const gUrl = getGoogleSheetUrl();
    const mode = (window.EVENT_CONFIG && window.EVENT_CONFIG.database && window.EVENT_CONFIG.database.mode) || 'auto';

    if (gUrl && (mode === 'auto' || mode === 'google_sheets')) {
      try {
        const res = await callGoogleSheets(gUrl, payload);
        activeDriver = 'google_sheets';
        return res;
      } catch (err) {
        console.warn('[SpreadsheetDB] Google Sheets error, mencoba fallback:', err);
        if (mode === 'google_sheets') throw err;
      }
    }

    if (window.location.protocol !== 'file:') {
      try {
        const res = await callLocalPhp(payload);
        activeDriver = 'local_csv';
        return res;
      } catch (err) {
        console.warn('[SpreadsheetDB] Local PHP CSV tidak tersedia, memakai LocalStorage:', err);
      }
    }

    activeDriver = 'local_storage';
    return runLocalStorageFallback(payload);
  }

  function exportCSV(guests, filename) {
    const headers = [
      'Kode Tiket', 'Nama Lengkap', 'WhatsApp / Email', 'Kategori Tamu',
      'Status RSVP', 'Jumlah Kehadiran', 'Ucapan & Doa', 'Status Check-In', 'Waktu Check-In', 'Waktu Daftar', 'Sumber'
    ];
    const keys = [
      'ticket_code', 'name', 'contact', 'category',
      'attendance', 'guests_count', 'wish', 'checked_in', 'checkin_time', 'created_at', 'source'
    ];
    const escapeCell = (val) => {
      const str = String(val ?? '').replace(/\r?\n/g, ' ');
      return `"${str.replace(/"/g, '""')}"`;
    };
    const lines = [headers.map(escapeCell).join(',')];
    for (const g of guests) {
      lines.push(keys.map((k) => escapeCell(g[k])).join(','));
    }
    const blob = new Blob(['\uFEFF' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8;' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = filename || `rekap_buku_tamu_natal_pmk_2026_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1500);
  }

  function exportExcel(guests, filename) {
    // Jika SheetJS (XLSX) tersedia, ekspor file .xlsx asli; jika tidak, fallback ke CSV UTF-8 BOM Excel
    if (typeof window.XLSX !== 'undefined') {
      const rows = guests.map((g, i) => ({
        'No': i + 1,
        'Kode Tiket': g.ticket_code || '',
        'Nama Lengkap': g.name || '',
        'Kontak': g.contact || '',
        'Kategori Tamu': g.category || '',
        'Status RSVP': g.attendance || '',
        'Jumlah Kehadiran': parseInt(g.guests_count || '0', 10) || 0,
        'Status Check-In': g.checked_in === 'YA' ? 'Checked-In' : 'Belum Hadir',
        'Waktu Check-In': g.checkin_time || '-',
        'Ucapan & Doa': g.wish || '',
        'Waktu Daftar': g.created_at || '',
        'Sumber': g.source || ''
      }));
      const ws = window.XLSX.utils.json_to_sheet(rows);
      ws['!cols'] = [
        { wch: 5 }, { wch: 14 }, { wch: 24 }, { wch: 20 }, { wch: 22 },
        { wch: 13 }, { wch: 14 }, { wch: 14 }, { wch: 20 },
        { wch: 38 }, { wch: 20 }, { wch: 14 }
      ];
      const wb = window.XLSX.utils.book_new();
      window.XLSX.utils.book_append_sheet(wb, ws, 'Buku Tamu Natal');
      window.XLSX.writeFile(wb, filename || `rekap_buku_tamu_natal_pmk_2026_${new Date().toISOString().slice(0, 10)}.xlsx`);
      return;
    }
    exportCSV(guests, (filename || 'rekap_buku_tamu').replace(/\.xlsx$/, '.csv'));
  }

  window.SpreadsheetDB = {
    getGoogleSheetUrl,
    setGoogleSheetUrl,
    getActiveDriver: () => activeDriver,
    ping: (customUrl) => customUrl ? callGoogleSheets(customUrl, { action: 'ping' }) : request({ action: 'ping' }),
    list: () => request({ action: 'list' }),
    lookup: (query) => request({ action: 'lookup', query }),
    submitRsvp: (data) => request({ action: 'rsvp', ...data }),
    checkIn: (ticket_code) => request({ action: 'checkin', ticket_code }),
    walkIn: (data) => request({ action: 'walkin', ...data }),
    undoCheckIn: (ticket_code) => request({ action: 'undo_checkin', ticket_code }),
    deleteGuest: (ticket_code) => request({ action: 'delete', ticket_code }),
    exportCSV,
    exportExcel
  };
})();
