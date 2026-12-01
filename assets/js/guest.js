/**
 * Celestial Nocturne — Guest Invitation, Countdown, RSVP, Wishes Wall & E-Pass Controller
 */

(function () {
  const cfg = window.EVENT_CONFIG.event;
  let currentGuestPass = null;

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

  // === 1. POPULATE EVENT DETAILS & PERSONALIZED ?to= PARAM ===
  function populateEventInfo() {
    document.title = `${cfg.title} — ${cfg.fullTitle || 'Perayaan Natal PMK'}`;

    document.querySelectorAll('[data-event-title]').forEach((el) => (el.textContent = cfg.title));
    document.querySelectorAll('[data-event-fulltitle]').forEach((el) => (el.textContent = cfg.fullTitle || cfg.title));
    document.querySelectorAll('[data-event-script]').forEach((el) => (el.textContent = cfg.subtitleScript));
    document.querySelectorAll('[data-event-eyebrow]').forEach((el) => (el.textContent = cfg.eyebrow));
    document.querySelectorAll('[data-event-tagline]').forEach((el) => (el.textContent = cfg.tagline));
    document.querySelectorAll('[data-event-date]').forEach((el) => (el.textContent = cfg.dateDisplay));
    document.querySelectorAll('[data-event-time]').forEach((el) => (el.textContent = cfg.timeDisplay));
    document.querySelectorAll('[data-event-opengate]').forEach((el) => (el.textContent = cfg.openGate));
    document.querySelectorAll('[data-event-venue]').forEach((el) => (el.textContent = cfg.venueName));
    document.querySelectorAll('[data-event-address]').forEach((el) => (el.textContent = cfg.venueAddress));
    document.querySelectorAll('[data-event-dresscode]').forEach((el) => (el.textContent = cfg.dressCode));
    document.querySelectorAll('[data-event-dressnote]').forEach((el) => (el.textContent = cfg.dressCodeNote));
    document.querySelectorAll('[data-event-host]').forEach((el) => (el.textContent = cfg.host));

    const mapsBtn = qs('mapsBtn');
    if (mapsBtn && cfg.mapsUrl) mapsBtn.href = cfg.mapsUrl;

    // Kategori pilihan di form RSVP
    const catSelect = qs('rsvpCategory');
    if (catSelect && Array.isArray(cfg.categories)) {
      catSelect.innerHTML = cfg.categories
        .map((c) => `<option value="${escapeHtml(c)}">${escapeHtml(c)}</option>`)
        .join('');
    }

    // Personalisasi URL ?to=Nama+Tamu & ?pass=KODE
    const params = new URLSearchParams(window.location.search);
    const toName = params.get('to');
    if (toName) {
      const cleanName = toName.trim();
      const guestTarget = qs('curtainGuestName');
      if (guestTarget) guestTarget.textContent = cleanName;
      const nameInput = qs('rsvpName');
      if (nameInput && !nameInput.value) nameInput.value = cleanName;
    }

    const passCode = params.get('pass');
    if (passCode) {
      // Langsung buka tirai & tampilkan E-Pass jika datang dari link WhatsApp
      openCurtain(false);
      lookupAndShowPass(passCode);
    }
  }

  // === 2. OPENING CURTAIN ===
  function openCurtain(withMusic = true) {
    const curtain = qs('invitationCurtain');
    if (curtain) curtain.classList.add('opened');
    document.body.style.overflow = '';
    if (withMusic && window.CelestialAudio) {
      window.CelestialAudio.startMusic();
    }
  }

  // === 3. CONSTELLATION CIRCULAR COUNTDOWN ===
  function startCountdown() {
    const target = new Date(cfg.dateISO).getTime();
    const circumference = 2 * Math.PI * 52; // r = 52

    function setRing(unit, value, max) {
      const valEl = qs(`cd-${unit}`);
      const progEl = qs(`ring-${unit}`);
      if (valEl) valEl.textContent = String(value).padStart(2, '0');
      if (progEl) {
        const ratio = Math.max(0, Math.min(1, value / max));
        progEl.style.strokeDasharray = `${circumference}`;
        progEl.style.strokeDashoffset = `${circumference * (1 - ratio)}`;
      }
    }

    function tick() {
      const now = Date.now();
      const diff = Math.max(0, target - now);
      const days = Math.floor(diff / (1000 * 60 * 60 * 24));
      const hours = Math.floor((diff / (1000 * 60 * 60)) % 24);
      const mins = Math.floor((diff / (1000 * 60)) % 60);
      const secs = Math.floor((diff / 1000) % 60);

      setRing('days', days, Math.max(30, days));
      setRing('hours', hours, 24);
      setRing('mins', mins, 60);
      setRing('secs', secs, 60);

      const statusNote = qs('countdownStatusNote');
      if (statusNote) {
        statusNote.textContent =
          diff <= 0
            ? '✦ Perayaan Natal MIRACLE Sedang Berlangsung — Selamat Datang! ✦'
            : 'Menuju Perayaan Natal PMK Telkom University Kampus Jakarta 2026';
      }
    }

    tick();
    setInterval(tick, 1000);
  }

  // === 4. WISHES WALL (BUKU TAMU) ===
  function getInitials(name) {
    return String(name || 'G')
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((s) => s[0]?.toUpperCase() || '')
      .join('');
  }

  async function loadWishesWall() {
    const grid = qs('wishesGrid');
    if (!grid) return;

    try {
      const res = await window.SpreadsheetDB.list();
      const guests = (res && res.guests) || [];
      const wishes = guests.filter((g) => g.wish && g.wish.trim() !== '');

      if (wishes.length === 0) {
        grid.innerHTML = `
          <div class="celestial-card" style="grid-column:1/-1; padding:34px; text-align:center;">
            <p class="font-serif" style="font-size:1.25rem;">Jadilah yang pertama menuliskan doa &amp; ucapan untuk Perayaan Natal MIRACLE 2026.</p>
          </div>
        `;
        return;
      }

      grid.innerHTML = wishes
        .map((g) => {
          const isHadir = String(g.attendance).toLowerCase() === 'hadir';
          return `
            <article class="wish-card fade-up">
              <div style="display:flex; align-items:center; justify-content:space-between; gap:10px;">
                <div style="display:flex; align-items:center; gap:11px; min-width:0;">
                  <div style="width:38px; height:38px; border-radius:50%; background:linear-gradient(135deg,#D4AF37,#8C6D1A); color:#060E20; font-weight:700; font-size:0.82rem; display:flex; align-items:center; justify-content:center; flex-shrink:0;">
                    ${escapeHtml(getInitials(g.name))}
                  </div>
                  <div style="min-width:0;">
                    <div style="font-weight:700; color:var(--accent-gold-light); font-size:0.95rem; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">
                      ${escapeHtml(g.name)}
                    </div>
                    <div style="font-size:0.74rem; color:var(--soft-cream-dim);">
                      ${escapeHtml(g.category || 'Tamu Undangan')}
                    </div>
                  </div>
                </div>
                <span class="badge ${isHadir ? 'badge-success' : 'badge-warning'}">
                  ${isHadir ? '✦ Hadir' : 'Berhalangan'}
                </span>
              </div>
              <p class="wish-message">“${escapeHtml(g.wish)}”</p>
              <div style="margin-top:auto; font-size:0.72rem; color:var(--soft-cream-dim); display:flex; justify-content:space-between;">
                <span>${escapeHtml(g.created_at || '')}</span>
                ${g.checked_in === 'YA' ? '<span style="color:#6EE7B7;">✓ Checked-In</span>' : ''}
              </div>
            </article>
          `;
        })
        .join('');
    } catch (err) {
      console.error('Gagal memuat Wishes Wall:', err);
      grid.innerHTML = `<div class="celestial-card" style="grid-column:1/-1; padding:24px; text-align:center;">Gagal memuat ucapan dari Spreadsheet.</div>`;
    }
  }

  // === 5. SHOW E-PASS ===
  function showEPass(guest) {
    currentGuestPass = guest;
    const section = qs('epassSection');
    if (!section) return;

    section.style.display = 'block';
    qs('epassName').textContent = guest.name;
    qs('epassCategory').textContent = guest.category || 'Tamu';
    qs('epassPax').textContent = `${guest.guests_count || 1} Orang`;
    const dtEl = qs('epassDateTime');
    if (dtEl) dtEl.textContent = cfg.shortDateTime || 'Sabtu, 19 Des 2026 · 14.30 WIB';
    qs('epassCodeText').textContent = guest.ticket_code;

    const qrBox = qs('epassQrContainer');
    window.EPassRenderer.renderQrAndBarcode(qrBox, null, guest.ticket_code);

    const waBtn = qs('epassWhatsappBtn');
    if (waBtn) waBtn.href = window.EPassRenderer.buildWhatsAppLink(guest);

    setTimeout(() => {
      section.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 120);
  }

  async function lookupAndShowPass(query) {
    if (!query) return;
    const res = await window.SpreadsheetDB.lookup(query);
    if (res && res.found && res.guest) {
      showEPass(res.guest);
      window.CelestialFX.toast(`E-Pass ditemukan untuk ${res.guest.name}`);
    } else {
      window.CelestialFX.toast('Data RSVP tidak ditemukan. Pastikan kode tiket, nama, atau nomor WA benar.');
    }
  }

  // === 6. RSVP FORM HANDLER ===
  function initRsvpForm() {
    const form = qs('rsvpForm');
    const guestsGroup = qs('guestsCountGroup');
    const radios = document.querySelectorAll('input[name="attendance"]');

    radios.forEach((r) => {
      r.addEventListener('change', () => {
        const isHadir = document.querySelector('input[name="attendance"]:checked')?.value === 'Hadir';
        if (guestsGroup) guestsGroup.style.display = isHadir ? 'flex' : 'none';
      });
    });

    if (!form) return;

    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const btn = qs('rsvpSubmitBtn');
      const name = qs('rsvpName').value.trim();
      const contact = qs('rsvpContact').value.trim();
      const category = qs('rsvpCategory').value;
      const attendance = document.querySelector('input[name="attendance"]:checked')?.value || 'Hadir';
      const guests_count = attendance === 'Hadir' ? parseInt(qs('rsvpGuestsCount').value, 10) || 1 : 0;
      const wish = qs('rsvpWish').value.trim();

      if (!name || !contact) {
        window.CelestialFX.toast('Mohon lengkapi Nama Lengkap dan Nomor WhatsApp / Email.');
        return;
      }

      btn.disabled = true;
      btn.textContent = 'Menyimpan ke Spreadsheet...';

      try {
        const res = await window.SpreadsheetDB.submitRsvp({
          name,
          contact,
          category,
          attendance,
          guests_count,
          wish,
          ticket_prefix: cfg.ticketPrefix || 'PMK'
        });

        if (!res || !res.ok || !res.guest) {
          throw new Error((res && res.error) || 'Gagal menyimpan RSVP');
        }

        window.CelestialFX.starBurst();
        window.CelestialFX.toast('RSVP berhasil dikonfirmasi! E-Pass Anda telah siap.');
        showEPass(res.guest);
        await loadWishesWall();
        form.reset();
        if (guestsGroup) guestsGroup.style.display = 'flex';
      } catch (err) {
        console.error(err);
        window.CelestialFX.toast(`Terjadi kendala: ${err.message}`);
      } finally {
        btn.disabled = false;
        btn.innerHTML = '<span>✦ Confirm RSVP & Buat E-Pass</span>';
      }
    });

    // Download PNG E-Pass
    const dlBtn = qs('epassDownloadBtn');
    if (dlBtn) {
      dlBtn.addEventListener('click', async () => {
        if (!currentGuestPass) return;
        dlBtn.disabled = true;
        dlBtn.textContent = 'Menyiapkan PNG...';
        try {
          await window.EPassRenderer.downloadEPassPNG(
            currentGuestPass,
            qs('epassQrContainer')
          );
          window.CelestialFX.toast('E-Pass (PNG) berhasil diunduh!');
        } finally {
          dlBtn.disabled = false;
          dlBtn.textContent = 'Download E-Pass (PNG)';
        }
      });
    }

    // Lookup form (Cari E-Pass Saya)
    const lookupForm = qs('lookupPassForm');
    if (lookupForm) {
      lookupForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const q = qs('lookupQuery').value.trim();
        if (!q) return;
        await lookupAndShowPass(q);
      });
    }
  }

  document.addEventListener('DOMContentLoaded', () => {
    // Kunci scroll sebelum tirai dibuka (kecuali ada ?pass=)
    if (!new URLSearchParams(window.location.search).get('pass')) {
      document.body.style.overflow = 'hidden';
    }

    populateEventInfo();
    startCountdown();
    initRsvpForm();
    loadWishesWall();

    const openBtn = qs('openInvitationBtn');
    if (openBtn) {
      openBtn.addEventListener('click', () => openCurtain(true));
    }

    const envImg = qs('curtainEnvelopeImg');
    if (envImg) {
      envImg.addEventListener('click', () => openCurtain(true));
    }

    const musicBtn = qs('musicToggleBtn');
    if (musicBtn) {
      musicBtn.addEventListener('click', () => window.CelestialAudio.toggleMusic());
    }
  });
})();
