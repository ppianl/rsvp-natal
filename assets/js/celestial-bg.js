/**
 * Celestial Nocturne — Twinkling Starfield & Constellation Canvas + Ambient Audio + FX
 */

(function () {
  // === 1. TWINKLING STARS & CONSTELLATION LINES CANVAS ===
  function initStarfield() {
    const canvas = document.getElementById('celestial-canvas');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');

    let width = 0;
    let height = 0;
    let stars = [];
    let constellationStars = [];
    let shootingStar = null;

    function resize() {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const starCount = Math.min(130, Math.max(55, Math.floor((width * height) / 11000)));
      stars = Array.from({ length: starCount }, () => ({
        x: Math.random() * width,
        y: Math.random() * height,
        r: Math.random() * 1.45 + 0.35,
        alpha: Math.random() * 0.6 + 0.2,
        speed: Math.random() * 0.015 + 0.005,
        phase: Math.random() * Math.PI * 2,
        isGold: Math.random() < 0.35
      }));

      // Node konstelasi halus yang bergerak sangat pelan
      const nodeCount = Math.min(26, Math.max(14, Math.floor(width / 65)));
      constellationStars = Array.from({ length: nodeCount }, () => ({
        x: Math.random() * width,
        y: Math.random() * height,
        vx: (Math.random() - 0.5) * 0.12,
        vy: (Math.random() - 0.5) * 0.12,
        r: Math.random() * 1.6 + 1.1
      }));
    }

    function maybeSpawnShootingStar() {
      if (!shootingStar && Math.random() < 0.0035) {
        shootingStar = {
          x: Math.random() * width * 0.75 + width * 0.1,
          y: Math.random() * height * 0.35,
          vx: 5.5 + Math.random() * 3,
          vy: 2.2 + Math.random() * 1.5,
          life: 1
        };
      }
    }

    function draw(time) {
      ctx.clearRect(0, 0, width, height);

      // 1) Garis konstelasi emas tipis (opasitas 15-20%)
      const maxDist = Math.min(190, Math.max(125, width * 0.15));
      for (let i = 0; i < constellationStars.length; i++) {
        const a = constellationStars[i];
        a.x += a.vx;
        a.y += a.vy;
        if (a.x < 0 || a.x > width) a.vx *= -1;
        if (a.y < 0 || a.y > height) a.vy *= -1;

        for (let j = i + 1; j < constellationStars.length; j++) {
          const b = constellationStars[j];
          const dx = a.x - b.x;
          const dy = a.y - b.y;
          const dist = Math.hypot(dx, dy);
          if (dist < maxDist) {
            const opacity = (1 - dist / maxDist) * 0.19;
            ctx.beginPath();
            ctx.moveTo(a.x, a.y);
            ctx.lineTo(b.x, b.y);
            ctx.strokeStyle = `rgba(212, 175, 55, ${opacity.toFixed(3)})`;
            ctx.lineWidth = 0.85;
            ctx.stroke();
          }
        }
      }

      // Node konstelasi
      for (const node of constellationStars) {
        ctx.beginPath();
        ctx.arc(node.x, node.y, node.r, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(212, 175, 55, 0.45)';
        ctx.fill();
      }

      // 2) Bintang berkelip halus
      for (const s of stars) {
        const twinkle = 0.45 + 0.55 * Math.sin(time * s.speed * 0.06 + s.phase);
        const alpha = Math.max(0.12, Math.min(0.95, s.alpha * twinkle));
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
        ctx.fillStyle = s.isGold
          ? `rgba(212, 175, 55, ${alpha.toFixed(3)})`
          : `rgba(243, 229, 171, ${alpha.toFixed(3)})`;
        ctx.fill();
      }

      // 3) Bintang jatuh lembut
      maybeSpawnShootingStar();
      if (shootingStar) {
        const st = shootingStar;
        const grad = ctx.createLinearGradient(st.x, st.y, st.x - st.vx * 14, st.y - st.vy * 14);
        grad.addColorStop(0, `rgba(255, 245, 200, ${st.life * 0.8})`);
        grad.addColorStop(1, 'rgba(212, 175, 55, 0)');
        ctx.beginPath();
        ctx.moveTo(st.x, st.y);
        ctx.lineTo(st.x - st.vx * 14, st.y - st.vy * 14);
        ctx.strokeStyle = grad;
        ctx.lineWidth = 1.6;
        ctx.stroke();

        st.x += st.vx;
        st.y += st.vy;
        st.life -= 0.025;
        if (st.life <= 0) shootingStar = null;
      }

      requestAnimationFrame(draw);
    }

    resize();
    window.addEventListener('resize', resize);
    requestAnimationFrame(draw);
  }

  // === 2. AMBIENT CELESTIAL AUDIO (MP3 ATAU SYNTH WEB AUDIO API) ===
  let audioEl = null;
  let audioCtx = null;
  let ambientGain = null;
  let chimeTimer = null;
  let isPlaying = false;

  function playAmbientNote() {
    if (!audioCtx || !ambientGain || !isPlaying) return;
    // Skala Pentatonik Mayor lembut bernuansa malam (Dmaj9)
    const freqs = [293.66, 369.99, 440.0, 554.37, 587.33, 659.25, 739.99];
    const freq = freqs[Math.floor(Math.random() * freqs.length)];
    const now = audioCtx.currentTime;

    const osc = audioCtx.createOscillator();
    const noteGain = audioCtx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, now);

    noteGain.gain.setValueAtTime(0.0001, now);
    noteGain.gain.exponentialRampToValueAtTime(0.055, now + 0.35);
    noteGain.gain.exponentialRampToValueAtTime(0.0001, now + 4.2);

    osc.connect(noteGain);
    noteGain.connect(ambientGain);
    osc.start(now);
    osc.stop(now + 4.3);
  }

  function startMusic() {
    if (isPlaying) return;
    const customUrl = window.EVENT_CONFIG && window.EVENT_CONFIG.event && window.EVENT_CONFIG.event.musicUrl;

    if (customUrl) {
      if (!audioEl) {
        audioEl = new Audio(customUrl);
        audioEl.loop = true;
        audioEl.volume = 0.45;
      }
      audioEl.play().then(() => {
        isPlaying = true;
        updateMusicButtonUI();
      }).catch(() => {
        startSynthAmbient();
      });
      return;
    }

    startSynthAmbient();
  }

  function startSynthAmbient() {
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      if (!audioCtx) {
        audioCtx = new AudioCtx();
        ambientGain = audioCtx.createGain();
        ambientGain.gain.value = 0.65;
        ambientGain.connect(audioCtx.destination);
      }
      if (audioCtx.state === 'suspended') audioCtx.resume();
      isPlaying = true;
      playAmbientNote();
      clearInterval(chimeTimer);
      chimeTimer = setInterval(playAmbientNote, 2400);
      updateMusicButtonUI();
    } catch {
      // Abaikan jika browser memblokir audio
    }
  }

  function stopMusic() {
    isPlaying = false;
    if (audioEl) {
      audioEl.pause();
    }
    if (chimeTimer) {
      clearInterval(chimeTimer);
      chimeTimer = null;
    }
    updateMusicButtonUI();
  }

  function toggleMusic() {
    if (isPlaying) stopMusic();
    else startMusic();
  }

  function updateMusicButtonUI() {
    const btn = document.getElementById('musicToggleBtn');
    if (!btn) return;
    btn.classList.toggle('playing', isPlaying);
    btn.setAttribute('aria-label', isPlaying ? 'Matikan Musik Latar' : 'Putar Musik Latar');
    btn.title = isPlaying ? 'Musik Latar Aktif (Klik untuk jeda)' : 'Putar Musik Latar';
    btn.innerHTML = isPlaying
      ? '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/></svg>'
      : '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/><line x1="2" y1="2" x2="22" y2="22"/></svg>';
  }

  // Efek suara singkat untuk Scanner (Valid / Warning / Error)
  function playFeedbackTone(type) {
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      const now = ctx.currentTime;

      const playNote = (freq, start, dur, wave = 'sine', vol = 0.16) => {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = wave;
        osc.frequency.setValueAtTime(freq, now + start);
        g.gain.setValueAtTime(0.001, now + start);
        g.gain.exponentialRampToValueAtTime(vol, now + start + 0.02);
        g.gain.exponentialRampToValueAtTime(0.001, now + start + dur);
        osc.connect(g);
        g.connect(ctx.destination);
        osc.start(now + start);
        osc.stop(now + start + dur + 0.02);
      };

      if (type === 'valid') {
        // Golden Celestial Arpeggio
        playNote(587.33, 0, 0.22, 'triangle', 0.18);
        playNote(739.99, 0.09, 0.25, 'triangle', 0.18);
        playNote(880.0, 0.18, 0.42, 'sine', 0.2);
      } else if (type === 'duplicate') {
        playNote(440, 0, 0.18, 'triangle', 0.15);
        playNote(370, 0.18, 0.24, 'triangle', 0.15);
      } else {
        playNote(220, 0, 0.22, 'sawtooth', 0.12);
        playNote(185, 0.16, 0.28, 'sawtooth', 0.12);
      }
    } catch {
      // Ignore audio errors
    }
  }

  // === 3. GOLDEN STARBURST & TOAST ===
  function starBurst(originX, originY) {
    let layer = document.querySelector('.star-burst-layer');
    if (!layer) {
      layer = document.createElement('div');
      layer.className = 'star-burst-layer';
      document.body.appendChild(layer);
    }
    const cx = originX ?? window.innerWidth / 2;
    const cy = originY ?? window.innerHeight * 0.4;

    for (let i = 0; i < 24; i++) {
      const star = document.createElement('span');
      star.className = 'burst-star';
      const angle = (Math.PI * 2 * i) / 24 + (Math.random() - 0.5) * 0.3;
      const dist = 75 + Math.random() * 145;
      star.style.left = `${cx}px`;
      star.style.top = `${cy}px`;
      star.style.setProperty('--tx', `${Math.cos(angle) * dist}px`);
      star.style.setProperty('--ty', `${Math.sin(angle) * dist}px`);
      const size = 8 + Math.random() * 12;
      star.style.width = `${size}px`;
      star.style.height = `${size}px`;
      layer.appendChild(star);
      setTimeout(() => star.remove(), 1200);
    }
  }

  function toast(message, duration = 3600) {
    let stack = document.getElementById('toastStack');
    if (!stack) {
      stack = document.createElement('div');
      stack.id = 'toastStack';
      stack.className = 'toast-stack';
      document.body.appendChild(stack);
    }
    const item = document.createElement('div');
    item.className = 'toast-item';
    item.textContent = message;
    stack.appendChild(item);
    setTimeout(() => {
      item.style.opacity = '0';
      item.style.transform = 'translateX(16px)';
      item.style.transition = 'all 0.25s ease';
      setTimeout(() => item.remove(), 260);
    }, duration);
  }

  window.CelestialAudio = { startMusic, stopMusic, toggleMusic, playFeedbackTone };
  window.CelestialFX = { starBurst, toast };

  document.addEventListener('DOMContentLoaded', () => {
    initStarfield();
    updateMusicButtonUI();
  });
})();
