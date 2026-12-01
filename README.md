# MIRACLE — Perayaan Natal PMK Telkom University Kampus Jakarta 2026

Sistem website undangan, RSVP, Wishes Wall, E-Pass (QR Code & Barcode Code128), serta Buku Tamu Digital & Live QR Scanner untuk panitia dengan tema **Celestial Nocturne** (`Midnight Navy` & `Gold Champagne`) yang terhubung langsung secara real-time ke **Google Sheets**.

---

## Detail Acara
- **Nama Kegiatan:** Perayaan Natal PMK Telkom University Kampus Jakarta 2026
- **Tema:** MIRACLE — *“Messiah Is Revealed, And Christ Love’s Embraces”*
- **Tanggal & Open Gate:** Sabtu, 19 Desember 2026 • Open Gate `14:30 WIB`
- **Lokasi:** Aula Kampus Stasiun Bumi, Telkom University Jakarta
- **Dress Code:** Midnight Navy & Gold Champagne
- **Kategori Tamu:** Mahasiswa / Anggota PMK, Alumni PMK, Dosen / Staff Kampus, Orang Tua, Kampus Non Tel-U

---

## Struktur Proyek (`c:\laragon\www\web_pmk`)

```text
web_pmk/
├── index.html                  # Halaman Undangan, Countdown, RSVP, Wishes Wall & E-Pass (Sisi Tamu)
├── scanner.html                # Halaman Live QR/Barcode Scanner & Dashboard Buku Tamu (Sisi Panitia)
├── api/
│   └── spreadsheet.php         # Backend fallback CSV lokal (Laragon -> data/database_tamu.csv)
├── data/
│   └── database_tamu.csv       # File Spreadsheet CSV lokal fallback
├── google-apps-script/
│   └── Code.gs                 # Source code Google Apps Script untuk sheet Database_Tamu
└── assets/
    ├── css/celestial.css       # Design System Celestial Nocturne (#060E20, #0B1B3D, #D4AF37, #F3E5AB)
    └── js/
        ├── config.js           # Detail acara & URL Web App Google Sheets (sudah aktif)
        ├── db.js               # Client database terpadu (Google Sheets <-> PHP CSV <-> LocalStorage)
        ├── celestial-bg.js     # Animasi bintang berkelip, konstelasi, audio ambient & starburst FX
        ├── epass-renderer.js   # Renderer E-Pass (QR Code, Barcode Code128, PNG HD & WhatsApp)
        ├── guest.js            # Logika halaman Tamu
        └── scanner.js          # Logika halaman Panitia (live camera scanner, validasi & export Excel/CSV)
```

---

## Cara Menggunakan
1. Nyalakan **Laragon** (`Start All`), lalu buka:
   - **Halaman Tamu (Undangan & RSVP):** `http://localhost/web_pmk/` (atau `http://web_pmk.test`)
   - **Link Undangan Personal:** `http://localhost/web_pmk/?to=Nama+Tamu`
   - **Halaman Panitia (Scanner & Buku Tamu):** `http://localhost/web_pmk/scanner.html`
2. Seluruh data RSVP, Ucapan, Check-In, dan Registrasi On-The-Spot otomatis tersimpan real-time ke tab **`Database_Tamu`** pada Google Sheets Anda.
