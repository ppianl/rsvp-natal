/**
 * Celestial Nocturne — Receptionist QR/Barcode Scanner & Guestbook Dashboard Controller
 */

(function () {
  const cfg = window.EVENT_CONFIG.event;
  let allGuests = [];
  let activeFilter = 'all';
  let searchQuery = '';
  let modalGuest = null;

  // Html5Qrcode state
  let html5Qr = null;
  let cameraRunning = false;
  let lastScannedCode = '';
  let lastScannedAt = 0;

  function qs(id) {
    return document.getElementById(id);
  }

  function escapeHtml(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  // === MODALS ===
  function openModal(id) {
    const el = qs(id);
    if (el) el.classList.add('open');
  }

  function closeModal(id) {
    const el = qs(id);
    if (el) el.classList.remove('open');
  }

  // === 1. LOAD DATA & RENDER STATS + TABLE ===
  async function loadDashboard(silent = false) {
    try {
      const res = await window.SpreadsheetDB.list();
      if (!res || !res.ok) throw new Error((res && res.error) || 'Gagal membaca database');

      allGuests = res.guests || [];
      updateStatsUI(res.stats);
      updateDriverBadge(res._driver || window.SpreadsheetDB.getActiveDriver());
      renderGuestTable();
      renderRecentCheckins();
      if (!silent) window.CelestialFX.toast('Data buku tamu berhasil disinkronkan.');
    } catch (err) {
      console.error(err);
      if (!silent) window.CelestialFX.toast(`Gagal sinkronisasi: ${err.message}`);
    }
  }

  function updateDriverBadge(driver) {
    const settingsLbl = qs('settingsActiveDriver');
    const dot = qs('dbStatusDot');
    const map = {
      google_sheets: '● Google Sheets Live',
      local_csv: '● Spreadsheet CSV Lokal (data/database_tamu.csv)',
      local_storage: '● Mode Preview Lokal'
    };
    const label = map[driver] || '● Spreadsheet Aktif';
    if (settingsLbl) settingsLbl.textContent = label;
    if (dot) {
      dot.style.background = driver === 'google_sheets' ? '#34D399' : '#F59E0B';
    }
  }

  function updateStatsUI(stats) {
    if (!stats) return;
    qs('statTotal').textContent = stats.total_invitations ?? 0;
    qs('statDeclinedSub').textContent = `${stats.declined_count ?? 0} berhalangan hadir`;

    qs('statConfirmed').textContent = stats.confirmed_count ?? 0;
    qs('statConfirmedPax').textContent = `${stats.confirmed_pax ?? 0} total orang`;

    qs('statCheckedIn').textContent = stats.checked_in_count ?? 0;
    qs('statCheckedInPax').textContent = `${stats.checked_in_pax ?? 0} orang di dalam`;

    qs('statNotArrived').textContent = stats.not_arrived_count ?? 0;

    const pct =
      stats.confirmed_count > 0
        ? Math.min(100, Math.round((stats.checked_in_count / stats.confirmed_count) * 100))
        : 0;
    const bar = qs('checkinProgressBar');
    if (bar) bar.style.width = `${pct}%`;
  }

  function renderRecentCheckins() {
    const wrap = qs('recentCheckinsList');
    if (!wrap) return;
    const checked = allGuests
      .filter((g) => String(g.checked_in).toUpperCase() === 'YA')
      .sort((a, b) => String(b.checkin_time || '').localeCompare(String(a.checkin_time || '')))
      .slice(0, 8);

    if (checked.length === 0) {
      wrap.innerHTML = `<div class="text-cream-dim" style="font-size:0.84rem; padding:10px 0;">Belum ada tamu yang check-in.</div>`;
      return;
    }

    wrap.innerHTML = checked
      .map(
        (g) => `
      <div class="recent-log-item">
        <div style="min-width:0;">
          <div style="font-weight:700; color:var(--accent-gold-light); white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">
            ${escapeHtml(g.name)}
          </div>
          <div style="font-size:0.74rem; color:var(--soft-cream-dim);">
            ${escapeHtml(g.ticket_code)} • ${escapeHtml(g.category || 'Tamu')} • ${escapeHtml(g.guests_count || 1)} Orang
          </div>
        </div>
        <span class="badge badge-success" style="font-size:0.68rem;">${escapeHtml((g.checkin_time || '').slice(11, 19) || 'Checked-In')}</span>
      </div>
    `
      )
      .join('');
  }

  function getFilteredGuests() {
    const q = searchQuery.trim().toLowerCase();
    return allGuests.filter((g) => {
      const isChecked = String(g.checked_in).toUpperCase() === 'YA';
      const isHadir = String(g.attendance).toLowerCase() === 'hadir';
      const isWalkin = String(g.source || '').toLowerCase().includes('walk-in');

      if (activeFilter === 'checked_in' && !isChecked) return false;
      if (activeFilter === 'not_arrived' && !(isHadir && !isChecked)) return false;
      if (activeFilter === 'declined' && isHadir) return false;
      if (activeFilter === 'walkin' && !isWalkin) return false;

      if (q) {
        const hay = `${g.ticket_code} ${g.name} ${g.contact} ${g.category}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }

  function renderGuestTable() {
    const tbody = qs('guestTableBody');
    if (!tbody) return;
    const rows = getFilteredGuests();

    if (rows.length === 0) {
      tbody.innerHTML = `<tr><td colspan="6" style="text-align:center; padding:32px; color:var(--soft-cream-dim);">Tidak ada data tamu yang cocok dengan filter pencarian.</td></tr>`;
      return;
    }

    tbody.innerHTML = rows
      .map((g) => {
        const isChecked = String(g.checked_in).toUpperCase() === 'YA';
        const isHadir = String(g.attendance).toLowerCase() === 'hadir';
        return `
          <tr>
            <td>
              <div style="font-weight:700; font-family:monospace; color:var(--accent-gold-light); letter-spacing:0.06em;">
                ${escapeHtml(g.ticket_code)}
              </div>
              <div style="font-size:0.7rem; color:var(--soft-cream-dim);">${escapeHtml(g.source || 'RSVP Web')}</div>
            </td>
            <td>
              <div style="font-weight:600;">${escapeHtml(g.name)}</div>
              <div style="font-size:0.78rem; color:var(--soft-cream-dim);">${escapeHtml(g.contact || '-')}</div>
            </td>
            <td>
              <span class="badge badge-gold">${escapeHtml(g.category || 'Tamu')}</span>
            </td>
            <td>
              <span class="badge ${isHadir ? 'badge-info' : 'badge-warning'}">${escapeHtml(g.attendance)}</span>
              <div style="font-size:0.78rem; color:var(--soft-cream-muted); margin-top:4px;">
                ${isHadir ? `${escapeHtml(g.guests_count || 1)} Orang` : '-'}
              </div>
            </td>
            <td>
              ${
                isChecked
                  ? `<span class="badge badge-success">✓ Checked-In</span>
                     <div style="font-size:0.74rem; color:var(--soft-cream-dim); margin-top:4px;">${escapeHtml(g.checkin_time || '')}</div>`
                  : `<span class="badge" style="background:rgba(255,255,255,0.06); color:var(--soft-cream-dim); border:1px solid rgba(255,255,255,0.14);">Belum Hadir</span>`
              }
            </td>
            <td>
              <div style="display:flex; gap:6px; flex-wrap:wrap;">
                ${
                  isChecked
                    ? `<button type="button" class="btn-ghost" data-action="undo" data-code="${escapeHtml(g.ticket_code)}" title="Batalkan Check-In">↺ Batal</button>`
                    : `<button type="button" class="btn-ghost" style="border-color:rgba(52,211,153,0.5); color:#6EE7B7;" data-action="checkin" data-code="${escapeHtml(g.ticket_code)}">✓ Check-In</button>`
                }
                <button type="button" class="btn-ghost" data-action="epass" data-code="${escapeHtml(g.ticket_code)}" title="Lihat QR E-Pass">QR</button>
                <button type="button" class="btn-ghost" style="border-color:rgba(248,113,113,0.35); color:#FCA5A5;" data-action="delete" data-code="${escapeHtml(g.ticket_code)}" title="Hapus Data">✕</button>
              </div>
            </td>
          </tr>
        `;
      })
      .join('');
  }

  // === 2. PROCESS SCAN & REAL-TIME VALIDATION FEEDBACK ===
  function showValidationResult(type, payload) {
    const card = qs('scanResultCard');
    const icon = qs('scanResultIcon');
    const badge = qs('scanResultBadge');
    const title = qs('scanResultTitle');
    const msg = qs('scanResultMessage');
    const details = qs('scanGuestDetails');
    const actions = qs('scanQuickActions');

    card.classList.remove('state-valid', 'state-duplicate', 'state-invalid');
    details.style.display = 'none';
    actions.style.display = 'none';
    details.innerHTML = '';
    actions.innerHTML = '';

    if (type === 'valid') {
      const g = payload.guest;
      card.classList.add('state-valid');
      icon.textContent = '★';
      icon.style.color = '#FFF3B0';
      badge.className = 'badge badge-success';
      badge.textContent = '✓ CHECK-IN BERHASIL';
      title.textContent = g.name;
      msg.textContent = `Selamat datang di ${cfg.title}! Status tamu otomatis diperbarui ke Checked-In.`;

      details.style.display = 'grid';
      details.style.gridTemplateColumns = 'repeat(2, minmax(0, 1fr))';
      details.style.gap = '10px';
      details.innerHTML = `
        <div><div class="stat-label">Kode Tiket</div><strong>${escapeHtml(g.ticket_code)}</strong></div>
        <div><div class="stat-label">Jumlah Kehadiran</div><strong style="color:#6EE7B7;">${escapeHtml(g.guests_count || 1)} Orang</strong></div>
        <div><div class="stat-label">Kategori Tamu</div><strong>${escapeHtml(g.category || '-')}</strong></div>
        <div><div class="stat-label">Waktu Check-In</div><strong>${escapeHtml(g.checkin_time)}</strong></div>
      `;

      window.CelestialAudio.playFeedbackTone('valid');
      const rect = card.getBoundingClientRect();
      window.CelestialFX.starBurst(rect.left + rect.width / 2, rect.top + 80);
    } else if (type === 'already_checked_in') {
      const g = payload.guest;
      card.classList.add('state-duplicate');
      icon.textContent = '⚠';
      icon.style.color = '#FCD34D';
      badge.className = 'badge badge-warning';
      badge.textContent = 'SUDAH PERNAH SCAN';
      title.textContent = g.name;
      msg.textContent = `Perhatian: QR Pass (${g.ticket_code}) ini sudah digunakan untuk check-in pada ${g.checkin_time}.`;

      details.style.display = 'grid';
      details.style.gridTemplateColumns = 'repeat(2, minmax(0, 1fr))';
      details.style.gap = '10px';
      details.innerHTML = `
        <div><div class="stat-label">Kategori Tamu</div><strong>${escapeHtml(g.category || '-')}</strong></div>
        <div><div class="stat-label">Jumlah Kehadiran</div><strong>${escapeHtml(g.guests_count || 1)} Orang</strong></div>
      `;

      window.CelestialAudio.playFeedbackTone('duplicate');
    } else {
      card.classList.add('state-invalid');
      icon.textContent = '✕';
      icon.style.color = '#FCA5A5';
      badge.className = 'badge badge-danger';
      badge.textContent = 'TIDAK TERDAFTAR';
      title.textContent = `Kode "${payload.ticket_code || '-'}" Tidak Ditemukan`;
      msg.textContent =
        'Barcode atau QR Code ini belum terdaftar di Spreadsheet Buku Tamu. Anda dapat langsung melakukan registrasi on-the-spot untuk tamu yang hadir di tempat.';

      actions.style.display = 'flex';
      actions.innerHTML = `
        <button type="button" id="quickWalkinTrigger" class="btn-gold" style="padding:10px 18px; font-size:0.78rem;">
          + Manual Check-In (On-The-Spot)
        </button>
      `;
      const trig = qs('quickWalkinTrigger');
      if (trig) trig.addEventListener('click', () => openModal('walkinModal'));

      window.CelestialAudio.playFeedbackTone('invalid');
    }
  }

  async function processTicketCode(rawCode) {
    const code = String(rawCode || '').trim().toUpperCase();
    if (!code) return;

    // Anti double-trigger dalam 2.8 detik untuk kode yang sama dari kamera
    const now = Date.now();
    if (code === lastScannedCode && now - lastScannedAt < 2800) {
      return;
    }
    lastScannedCode = code;
    lastScannedAt = now;

    try {
      const res = await window.SpreadsheetDB.checkIn(code);
      if (!res || !res.ok) {
        window.CelestialFX.toast(`Gagal memproses kode: ${(res && res.error) || 'Error'}`);
        return;
      }

      showValidationResult(res.status, res);
      if (res.status === 'valid') {
        await loadDashboard(true);
      }
    } catch (err) {
      console.error(err);
      window.CelestialFX.toast(`Error validasi: ${err.message}`);
    }
  }

  // === 3. LIVE CAMERA SCANNER (HTML5-QRCODE) ===
  async function startCamera(preferredDeviceId) {
    if (typeof window.Html5Qrcode === 'undefined') {
      window.CelestialFX.toast('Library pemindai kamera tidak termuat. Cek koneksi internet.');
      return;
    }

    const btn = qs('toggleCameraBtn');
    const placeholder = qs('cameraPlaceholder');
    const selectWrap = qs('cameraSelectWrap');
    const selectEl = qs('cameraSelect');

    try {
      if (!html5Qr) {
        html5Qr = new window.Html5Qrcode('qr-reader', { verbose: false });
      }

      const cameras = await window.Html5Qrcode.getCameras();
      if (!cameras || cameras.length === 0) {
        window.CelestialFX.toast('Tidak ada kamera yang terdeteksi di perangkat ini.');
        return;
      }

      selectEl.innerHTML = cameras
        .map((c, i) => `<option value="${escapeHtml(c.id)}">${escapeHtml(c.label || `Kamera ${i + 1}`)}</option>`)
        .join('');
      selectWrap.style.display = cameras.length > 1 ? 'block' : 'none';

      // Prioritaskan kamera belakang (environment) jika di HP/tablet
      let chosenId = preferredDeviceId;
      if (!chosenId) {
        const backCam = cameras.find((c) => /back|rear|environment/i.test(c.label || ''));
        chosenId = (backCam || cameras[0]).id;
      }
      selectEl.value = chosenId;

      if (placeholder) placeholder.style.display = 'none';

      await html5Qr.start(
        chosenId,
        {
          fps: 12,
          qrbox: { width: 240, height: 240 },
          aspectRatio: 1.33
        },
        (decodedText) => {
          processTicketCode(decodedText);
        },
        () => {
          // Abaikan frame kosong tanpa QR
        }
      );

      cameraRunning = true;
      btn.textContent = '■ Matikan Kamera';
    } catch (err) {
      console.error('Camera start failed:', err);
      if (placeholder) placeholder.style.display = 'block';
      window.CelestialFX.toast('Izin kamera ditolak atau tidak tersedia (pastikan akses via HTTPS atau localhost).');
    }
  }

  async function stopCamera() {
    if (html5Qr && cameraRunning) {
      try {
        await html5Qr.stop();
        html5Qr.clear();
      } catch {
        // Ignore stop errors
      }
    }
    cameraRunning = false;
    const btn = qs('toggleCameraBtn');
    const placeholder = qs('cameraPlaceholder');
    if (btn) btn.textContent = '▶ Aktifkan Kamera';
    if (placeholder) placeholder.style.display = 'block';
  }

  // === 4. PREVIEW E-PASS MODAL ===
  function openEPassPreview(code) {
    const g = allGuests.find((item) => item.ticket_code === code);
    if (!g) return;
    modalGuest = g;

    qs('modalEpassEventTitle').textContent = cfg.title || 'MIRACLE';
    qs('modalCodePill').textContent = g.ticket_code;
    qs('modalEpassName').textContent = g.name;
    qs('modalEpassCategory').textContent = g.category || '-';
    qs('modalEpassPax').textContent = `${g.guests_count || 1} Orang`;
    qs('modalEpassDateTime').textContent = cfg.shortDateTime || 'Sabtu, 19 Des 2026 · 14.30 WIB';
    window.EPassRenderer.renderQrAndBarcode(qs('modalQrContainer'), null, g.ticket_code);
    qs('modalWhatsappBtn').href = window.EPassRenderer.buildWhatsAppLink(g);
    openModal('epassPreviewModal');
  }

  // === 5. EVENT LISTENERS ===
  function bindEvents() {
    qs('adminEventTitle').textContent = `${cfg.title} • Natal PMK TUJ 2026`;

    // Close modal buttons & backdrop click
    document.querySelectorAll('[data-close-modal]').forEach((btn) => {
      btn.addEventListener('click', () => closeModal(btn.getAttribute('data-close-modal')));
    });
    document.querySelectorAll('.modal-backdrop').forEach((backdrop) => {
      backdrop.addEventListener('click', (e) => {
        if (e.target === backdrop) backdrop.classList.remove('open');
      });
    });

    // Camera toggle & switcher
    qs('toggleCameraBtn').addEventListener('click', () => {
      if (cameraRunning) stopCamera();
      else startCamera();
    });

    qs('cameraSelect').addEventListener('change', async (e) => {
      if (cameraRunning) {
        await stopCamera();
        await startCamera(e.target.value);
      }
    });

    // Upload image QR scan
    qs('qrImageUpload').addEventListener('change', async (e) => {
      const file = e.target.files && e.target.files[0];
      if (!file) return;
      try {
        if (!html5Qr) html5Qr = new window.Html5Qrcode('qr-reader', { verbose: false });
        if (cameraRunning) await stopCamera();
        const decoded = await html5Qr.scanFile(file, false);
        await processTicketCode(decoded);
      } catch {
        window.CelestialFX.toast('QR / Barcode tidak terdeteksi pada gambar tersebut.');
      } finally {
        e.target.value = '';
      }
    });

    // Manual Ticket Code / USB Scanner
    qs('manualScanForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const input = qs('manualCodeInput');
      const code = input.value.trim();
      if (!code) return;
      lastScannedCode = ''; // Izinkan cek ulang saat diketik manual
      await processTicketCode(code);
      input.value = '';
      input.focus();
    });

    // Search & Filter
    qs('guestSearchInput').addEventListener('input', (e) => {
      searchQuery = e.target.value;
      renderGuestTable();
    });

    qs('filterPills').addEventListener('click', (e) => {
      const btn = e.target.closest('.filter-pill');
      if (!btn) return;
      document.querySelectorAll('.filter-pill').forEach((p) => p.classList.remove('active'));
      btn.classList.add('active');
      activeFilter = btn.getAttribute('data-filter');
      renderGuestTable();
    });

    // Table row actions (delegated)
    qs('guestTableBody').addEventListener('click', async (e) => {
      const btn = e.target.closest('button[data-action]');
      if (!btn) return;
      const action = btn.getAttribute('data-action');
      const code = btn.getAttribute('data-code');

      if (action === 'checkin') {
        lastScannedCode = '';
        await processTicketCode(code);
      } else if (action === 'undo') {
        await window.SpreadsheetDB.undoCheckIn(code);
        window.CelestialFX.toast(`Status check-in ${code} dibatalkan.`);
        await loadDashboard(true);
      } else if (action === 'epass') {
        openEPassPreview(code);
      } else if (action === 'delete') {
        if (confirm(`Hapus data tamu dengan kode ${code} dari Spreadsheet?`)) {
          await window.SpreadsheetDB.deleteGuest(code);
          window.CelestialFX.toast(`Data ${code} dihapus.`);
          await loadDashboard(true);
        }
      }
    });

    // Modal E-Pass Download
    qs('modalDownloadPngBtn').addEventListener('click', async () => {
      if (!modalGuest) return;
      await window.EPassRenderer.downloadEPassPNG(modalGuest, qs('modalQrContainer'));
    });

    // Walk-in On-The-Spot Modal
    qs('openWalkinBtn').addEventListener('click', () => openModal('walkinModal'));
    qs('walkinForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const btn = qs('walkinSubmitBtn');
      btn.disabled = true;
      try {
        const res = await window.SpreadsheetDB.walkIn({
          name: qs('walkinName').value.trim(),
          contact: qs('walkinContact').value.trim(),
          guests_count: parseInt(qs('walkinPax').value, 10) || 1,
          category: qs('walkinCategory').value,
          table_no: '-',
          wish: qs('walkinNote').value.trim() || 'Registrasi On-The-Spot Check-In',
          ticket_prefix: cfg.ticketPrefix || 'XMAS'
        });
        if (res && res.ok && res.guest) {
          closeModal('walkinModal');
          qs('walkinForm').reset();
          showValidationResult('valid', res);
          await loadDashboard(true);
        } else {
          window.CelestialFX.toast((res && res.error) || 'Gagal menyimpan data tamu.');
        }
      } finally {
        btn.disabled = false;
      }
    });

    // Refresh & Export buttons
    qs('refreshDataBtn').addEventListener('click', () => loadDashboard(false));
    qs('exportExcelBtn').addEventListener('click', () => {
      window.SpreadsheetDB.exportExcel(allGuests);
      window.CelestialFX.toast('File rekap Excel (.xlsx) berhasil diunduh!');
    });
    qs('exportCsvBtn').addEventListener('click', () => {
      window.SpreadsheetDB.exportCSV(allGuests);
      window.CelestialFX.toast('File rekap Spreadsheet CSV berhasil diunduh!');
    });

    // Database Settings Modal (Google Sheets / Local CSV)
    qs('openDbSettingsBtn').addEventListener('click', () => {
      qs('gsheetUrlInput').value = window.SpreadsheetDB.getGoogleSheetUrl();
      openModal('dbSettingsModal');
    });

    qs('resetLocalCsvBtn').addEventListener('click', async () => {
      window.SpreadsheetDB.setGoogleSheetUrl('');
      qs('gsheetUrlInput').value = '';
      closeModal('dbSettingsModal');
      await loadDashboard(false);
    });

    qs('dbSettingsForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const url = qs('gsheetUrlInput').value.trim();
      const btn = qs('saveGsheetBtn');
      if (!url) {
        window.SpreadsheetDB.setGoogleSheetUrl('');
        closeModal('dbSettingsModal');
        await loadDashboard(false);
        return;
      }

      btn.disabled = true;
      btn.textContent = 'Menguji Koneksi...';
      try {
        const ping = await window.SpreadsheetDB.ping(url);
        if (!ping || !ping.ok) throw new Error('Respon tidak valid dari Google Apps Script.');
        window.SpreadsheetDB.setGoogleSheetUrl(url);
        closeModal('dbSettingsModal');
        window.CelestialFX.toast('Berhasil terhubung ke Google Sheets!');
        await loadDashboard(true);
      } catch (err) {
        window.CelestialFX.toast(`Gagal konek ke Google Sheets: ${err.message}`);
      } finally {
        btn.disabled = false;
        btn.textContent = 'Test & Simpan Koneksi';
      }
    });
  }

  let initialized = false;
  let syncTimer = null;

  function unlockAndBoot() {
    const overlay = qs('pinGateOverlay');
    const appLayer = qs('scannerAppLayer');
    if (overlay) overlay.classList.add('unlocked');
    if (appLayer) appLayer.style.visibility = 'visible';

    if (!initialized) {
      initialized = true;
      bindEvents();
      const lockBtn = qs('lockScannerBtn');
      if (lockBtn) {
        lockBtn.addEventListener('click', async () => {
          await stopCamera();
          sessionStorage.removeItem('celestial_admin_auth');
          window.location.reload();
        });
      }
      loadDashboard(true);
      syncTimer = setInterval(() => loadDashboard(true), 15000);
    }
  }

  document.addEventListener('DOMContentLoaded', () => {
    const pin = String(
      (window.EVENT_CONFIG && window.EVENT_CONFIG.database && window.EVENT_CONFIG.database.adminPin) || ''
    ).trim();

    if (!pin || sessionStorage.getItem('celestial_admin_auth') === pin) {
      unlockAndBoot();
      return;
    }

    // Tampilkan layar kunci PIN
    const pinForm = qs('pinGateForm');
    const pinInput = qs('pinGateInput');
    const pinErr = qs('pinGateError');

    if (pinInput) {
      setTimeout(() => pinInput.focus(), 120);
    }

    if (pinForm) {
      pinForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const entered = (pinInput && pinInput.value ? pinInput.value : '').trim();
        if (entered === pin) {
          sessionStorage.setItem('celestial_admin_auth', pin);
          if (pinErr) pinErr.style.display = 'none';
          unlockAndBoot();
        } else {
          if (pinErr) pinErr.style.display = 'block';
          if (pinInput) {
            pinInput.value = '';
            pinInput.focus();
          }
          window.CelestialAudio.playFeedbackTone('invalid');
        }
      });
    }
  });
})();
