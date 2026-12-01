/**
 * Celestial Nocturne / Starry Gala — Event & Database Configuration
 * Edit file ini untuk menyesuaikan detail acara dan koneksi Spreadsheet.
 */

window.EVENT_CONFIG = {
  // === DETAIL ACARA ===
  event: {
    subtitleScript: "You Are Cordially Invited",
    eyebrow: "PERAYAAN NATAL PMK TELKOM UNIVERSITY\nKAMPUS JAKARTA 2026",
    ticketOrgLine1: "PERAYAAN NATAL PMK TELKOM UNIVERSITY",
    ticketOrgLine2: "KAMPUS JAKARTA",
    title: "MIRACLE",
    celebrationSubtitle: "Christmas Celebration 2026",
    fullTitle: "Perayaan Natal PMK Telkom University Kampus Jakarta 2026",
    tagline: "“Messiah Is Revealed,\nAnd Christ Love’s Embraces”",
    host: "PMK Telkom University Kampus Jakarta",
    dateISO: "2026-12-19T14:30:00+07:00", // Target tanggal & jam Open Gate untuk Countdown Timer
    dateDisplay: "Sabtu, 19 Desember 2026",
    shortDateTime: "Sabtu, 19 Des 2026 · 14.30 WIB",
    timeDisplay: "Open Gate 14:30 WIB",
    openGate: "Registrasi & QR Check-In dibuka mulai pukul 14:30 WIB",
    venueName: "Aula Kampus Stasiun Bumi",
    venueAddress: "Telkom University Jakarta, Jl. Daan Mogot KM. 11, Cengkareng, Jakarta Barat",
    mapsUrl: "https://www.google.com/maps/search/?api=1&query=Telkom+University+Jakarta+Kampus+Stasiun+Bumi",
    dressCode: "Midnight Navy & Gold Champagne",
    dressCodeNote: "Kenakan busana terbaik bernuansa Midnight Navy atau aksen Gold Champagne.",
    ticketPrefix: "XMAS",
    categories: [
      "Mahasiswa / Anggota PMK",
      "Alumni PMK",
      "Dosen / Staff Kampus",
      "Orang Tua",
      "Kampus Non Tel-U"
    ],
    // Opsional: letakkan file MP3 di assets/audio/bg-music.mp3 jika ingin lagu sendiri.
    // Jika kosong / file tidak ada, sistem otomatis memakai Web Audio API Celestial Ambient Pad.
    musicUrl: "assets/js/music.mp3"
  },

  // === DATABASE SPREADSHEET ===
  database: {
    /**
     * Mode database:
     * - "auto"          : Pakai Google Sheets jika googleSheetApiUrl diisi; jika kosong pakai PHP CSV Spreadsheet (Laragon), lalu fallback ke LocalStorage.
     * - "google_sheets" : Paksa menggunakan Google Sheets Apps Script Web App.
     * - "local_csv"     : Menggunakan PHP backend (api/spreadsheet.php -> data/database_tamu.csv).
     */
    mode: "auto",

    // URL Web App Google Apps Script (aktif secara cloud real-time)
    googleSheetApiUrl: "https://script.google.com/macros/s/AKfycbyzfggD9wsFc1J1UWPfL3PB-c6ZyNOqAtzFJ3EAe9GzdNGT3WLQzpupqIvXWZZsos82/exec",

    // Endpoint lokal Laragon (otomatis menyimpan ke file Excel-ready CSV di data/database_tamu.csv)
    localApiUrl: "api/spreadsheet.php",

    // PIN untuk membuka halaman scanner/panitia
    adminPin: "1111"
  }
};
