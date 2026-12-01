/**
 * Celestial Nocturne — Official E-Ticket QR Pass Renderer (DOM + High-Res PNG + WhatsApp)
 * Desain kartu Soft Cream double-border emas dengan QR Code Deep Navy (#060E20) di atas kotak putih.
 */

(function () {
  function renderQrAndBarcode(qrContainer, _barcodeSvg, code) {
    if (qrContainer) {
      qrContainer.innerHTML = '';
      if (typeof window.QRCode !== 'undefined') {
        new window.QRCode(qrContainer, {
          text: code,
          width: 192,
          height: 192,
          colorDark: '#060E20',
          colorLight: '#FFFFFF',
          correctLevel: window.QRCode.CorrectLevel.H
        });
      }
    }
  }

  function buildWhatsAppLink(guest) {
    const ev = (window.EVENT_CONFIG && window.EVENT_CONFIG.event) || {};
    const passUrl = `${window.location.origin}${window.location.pathname}?pass=${encodeURIComponent(guest.ticket_code)}`;
    const text = [
      `✦ *OFFICIAL E-TICKET QR PASS — ${ev.title || 'MIRACLE'}* ✦`,
      `_${ev.fullTitle || 'Perayaan Natal PMK Telkom University Kampus Jakarta 2026'}_`,
      `${ev.celebrationSubtitle || 'Christmas Celebration 2026'}`,
      ``,
      `Nama Lengkap : *${guest.name}*`,
      `Kode Tiket : *${guest.ticket_code}*`,
      `Kategori Tamu : ${guest.category || '-'}`,
      `Jumlah Kehadiran : ${guest.guests_count || 1} Orang`,
      `Tanggal & Waktu : ${ev.shortDateTime || 'Sabtu, 19 Des 2026 · 14.30 WIB'}`,
      `Lokasi : ${ev.venueName || 'Aula Kampus Stasiun Bumi'}`,
      `Dress Code : ${ev.dressCode || 'Midnight Navy & Gold Champagne'}`,
      ``,
      `Tunjukkan QR Pass ini kepada panitia di meja registrasi.`,
      `Buka kembali E-Ticket: ${passUrl}`
    ].join('\n');

    const rawPhone = String(guest.contact || '').replace(/[^0-9]/g, '');
    let phone = '';
    if (rawPhone.startsWith('0')) phone = '62' + rawPhone.slice(1);
    else if (rawPhone.startsWith('62')) phone = rawPhone;
    else if (rawPhone.length >= 9 && rawPhone.length <= 15) phone = rawPhone;

    return phone
      ? `https://wa.me/${phone}?text=${encodeURIComponent(text)}`
      : `https://wa.me/?text=${encodeURIComponent(text)}`;
  }

  /**
   * Helper: word-wrap teks pada Canvas untuk kolom detail kiri/kanan.
   */
  function drawWrappedText(ctx, text, x, y, maxWidth, lineHeight) {
    const words = String(text || '-').split(/\s+/);
    let line = '';
    let curY = y;
    for (let i = 0; i < words.length; i++) {
      const testLine = line ? `${line} ${words[i]}` : words[i];
      if (ctx.measureText(testLine).width > maxWidth && line) {
        ctx.fillText(line, x, curY);
        line = words[i];
        curY += lineHeight;
      } else {
        line = testLine;
      }
    }
    if (line) {
      ctx.fillText(line, x, curY);
      curY += lineHeight;
    }
    return curY;
  }

  /**
   * Helper: menggambar teks dengan spasi antar huruf (letter-spacing).
   */
  function drawSpacedCenteredText(ctx, text, centerX, y, spacing) {
    const chars = String(text).split('');
    const widths = chars.map((ch) => ctx.measureText(ch).width);
    const totalW = widths.reduce((a, b) => a + b, 0) + spacing * Math.max(0, chars.length - 1);
    let x = centerX - totalW / 2;
    const prevAlign = ctx.textAlign;
    ctx.textAlign = 'left';
    for (let i = 0; i < chars.length; i++) {
      ctx.fillText(chars[i], x, y);
      x += widths[i] + spacing;
    }
    ctx.textAlign = prevAlign;
  }

  /**
   * Render Official E-Ticket QR Pass ke PNG Resolusi Tinggi (840 x 1460) sesuai desain referensi.
   */
  async function downloadEPassPNG(guest, qrContainerEl) {
    const ev = (window.EVENT_CONFIG && window.EVENT_CONFIG.event) || {};
    const W = 840;
    const H = 1460;
    const canvas = document.createElement('canvas');
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext('2d');

    if (document.fonts && document.fonts.ready) {
      try {
        await document.fonts.ready;
      } catch {
        // Ignore font readiness errors
      }
    }

    const roundRect = (x, y, w, h, r) => {
      ctx.beginPath();
      ctx.moveTo(x + r, y);
      ctx.arcTo(x + w, y, x + w, y + h, r);
      ctx.arcTo(x + w, y + h, x, y + h, r);
      ctx.arcTo(x, y + h, x, y, r);
      ctx.arcTo(x, y, x + w, y, r);
      ctx.closePath();
    };

    const drawDashedDivider = (y) => {
      ctx.save();
      ctx.setLineDash([7, 7]);
      ctx.strokeStyle = 'rgba(168, 134, 42, 0.5)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(64, y);
      ctx.lineTo(W - 64, y);
      ctx.stroke();
      ctx.restore();
    };

    // 1. Background Soft Cream Gradient penuh
    const bgGrad = ctx.createLinearGradient(0, 0, 0, H);
    bgGrad.addColorStop(0, '#F8EDC8');
    bgGrad.addColorStop(0.5, '#F3E5AB');
    bgGrad.addColorStop(1, '#ECD995');
    roundRect(0, 0, W, H, 40);
    ctx.fillStyle = bgGrad;
    ctx.fill();

    // 2. Double Gold Border (Outer & Inner)
    roundRect(24, 24, W - 48, H - 48, 30);
    ctx.strokeStyle = 'rgba(176, 141, 44, 0.68)';
    ctx.lineWidth = 2.4;
    ctx.stroke();

    roundRect(38, 38, W - 76, H - 76, 22);
    ctx.strokeStyle = 'rgba(176, 141, 44, 0.42)';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // 3. Header Block
    ctx.textAlign = 'center';
    ctx.fillStyle = '#9E7D28';
    ctx.font = '700 20px "Plus Jakarta Sans", sans-serif';
    drawSpacedCenteredText(ctx, '✦ OFFICIAL E-TICKET QR PASS ✦', W / 2, 102, 3.2);

    ctx.fillStyle = '#0B1B3D';
    ctx.font = '700 22px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(ev.ticketOrgLine1 || 'PERAYAAN NATAL PMK TELKOM UNIVERSITY KAMPUS', W / 2, 150);
    ctx.fillText(ev.ticketOrgLine2 || 'JAKARTA', W / 2, 182);

    ctx.fillStyle = '#060E20';
    ctx.font = '400 84px "BRAND", "Bodoni Moda", Georgia, serif';
    drawSpacedCenteredText(ctx, ev.title || 'MIRACLE', W / 2, 262, 2);

    ctx.fillStyle = '#9E7D28';
    ctx.font = 'italic 600 32px "Cormorant Garamond", Georgia, serif';
    ctx.fillText(ev.celebrationSubtitle || 'Christmas Celebration 2026', W / 2, 306);

    drawDashedDivider(350);

    // 4. White Rounded QR Container + Deep Navy QR Code
    const qrBoxSize = 376;
    const qrBoxX = (W - qrBoxSize) / 2;
    const qrBoxY = 392;

    ctx.save();
    ctx.shadowColor = 'rgba(6, 14, 32, 0.1)';
    ctx.shadowBlur = 20;
    ctx.shadowOffsetY = 8;
    roundRect(qrBoxX, qrBoxY, qrBoxSize, qrBoxSize, 28);
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();
    ctx.restore();

    roundRect(qrBoxX, qrBoxY, qrBoxSize, qrBoxSize, 28);
    ctx.strokeStyle = 'rgba(184, 147, 46, 0.7)';
    ctx.lineWidth = 2.6;
    ctx.stroke();

    const qrSource = qrContainerEl && (qrContainerEl.querySelector('canvas') || qrContainerEl.querySelector('img'));
    if (qrSource) {
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(qrSource, qrBoxX + 30, qrBoxY + 30, qrBoxSize - 60, qrBoxSize - 60);
      ctx.imageSmoothingEnabled = true;
    }

    // 5. Code Pill (XMAS-XXXXXX)
    const pillW = 350;
    const pillH = 70;
    const pillX = (W - pillW) / 2;
    const pillY = 798;
    roundRect(pillX, pillY, pillW, pillH, 16);
    ctx.fillStyle = 'rgba(186, 154, 64, 0.28)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(168, 134, 42, 0.48)';
    ctx.lineWidth = 1.8;
    ctx.stroke();

    ctx.fillStyle = '#060E20';
    ctx.font = '700 30px "Courier New", Courier, monospace';
    drawSpacedCenteredText(ctx, guest.ticket_code || '-', W / 2, pillY + 44, 5);

    drawDashedDivider(906);

    // 6. Guest Details Section (Left-Aligned)
    const leftX = 72;
    const rightX = W / 2 + 24;
    const colWidth = W / 2 - 96;
    ctx.textAlign = 'left';

    // Row 1: Nama Lengkap Tamu
    ctx.fillStyle = '#9E7D28';
    ctx.font = '700 18px "Plus Jakarta Sans", sans-serif';
    ctx.fillText('NAMA LENGKAP TAMU', leftX, 956);

    ctx.fillStyle = '#060E20';
    ctx.font = '700 30px "Plus Jakarta Sans", sans-serif';
    drawWrappedText(ctx, guest.name || '-', leftX, 998, W - 144, 38);

    // Row 2: Kategori Tamu | Jumlah Kehadiran
    const row2Y = 1068;
    ctx.fillStyle = '#9E7D28';
    ctx.font = '700 18px "Plus Jakarta Sans", sans-serif';
    ctx.fillText('KATEGORI TAMU', leftX, row2Y);
    ctx.fillText('JUMLAH KEHADIRAN', rightX, row2Y);

    ctx.fillStyle = '#060E20';
    ctx.font = '700 26px "Plus Jakarta Sans", sans-serif';
    drawWrappedText(ctx, guest.category || '-', leftX, row2Y + 38, colWidth, 34);
    const paxLabel = `${guest.guests_count || 1} Orang`;
    drawWrappedText(ctx, paxLabel, rightX, row2Y + 38, colWidth, 34);

    // Row 3: Tanggal & Waktu | Lokasi
    const row3Y = 1178;
    ctx.fillStyle = '#9E7D28';
    ctx.font = '700 18px "Plus Jakarta Sans", sans-serif';
    ctx.fillText('TANGGAL & WAKTU', leftX, row3Y);
    ctx.fillText('LOKASI', rightX, row3Y);

    ctx.fillStyle = '#060E20';
    ctx.font = '700 26px "Plus Jakarta Sans", sans-serif';
    drawWrappedText(ctx, ev.shortDateTime || 'Sabtu, 19 Des 2026 · 14.30 WIB', leftX, row3Y + 38, colWidth, 36);
    drawWrappedText(ctx, ev.venueName || 'Aula Kampus Stasiun Bumi', rightX, row3Y + 38, colWidth, 36);

    // 7. Footer Note
    drawDashedDivider(1300);

    ctx.textAlign = 'center';
    ctx.fillStyle = '#060E20';
    const boldPart = 'Tunjukkan QR Pass ini kepada panitia';
    const regPart = ' di meja registrasi.';
    ctx.font = '700 21px "Plus Jakarta Sans", sans-serif';
    const boldW = ctx.measureText(boldPart).width;
    ctx.font = '400 21px "Plus Jakarta Sans", sans-serif';
    const regW = ctx.measureText(regPart).width;
    const line1Start = W / 2 - (boldW + regW) / 2;

    ctx.textAlign = 'left';
    ctx.font = '700 21px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(boldPart, line1Start, 1348);
    ctx.font = '400 21px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(regPart, line1Start + boldW, 1348);

    ctx.textAlign = 'center';
    ctx.fillStyle = '#1E2A42';
    ctx.font = '400 21px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(`Dress Code: ${ev.dressCode || 'Midnight Navy & Gold Champagne'}`, W / 2, 1384);

    // Download PNG
    const link = document.createElement('a');
    const safeName = String(guest.name || 'tamu').replace(/[^a-z0-9]/gi, '_').toLowerCase();
    link.download = `EPass-${guest.ticket_code}-${safeName}.png`;
    link.href = canvas.toDataURL('image/png');
    link.click();
  }

  window.EPassRenderer = {
    renderQrAndBarcode,
    buildWhatsAppLink,
    downloadEPassPNG
  };
})();
