<?php
/**
 * Celestial Nocturne — Local Spreadsheet Database API (CSV / Excel-Compatible)
 * Menyimpan seluruh data RSVP, Ucapan, & Check-In ke file: data/database_tamu.csv
 * Dapat dibuka langsung di Microsoft Excel atau diimpor ke Google Sheets.
 */

declare(strict_types=1);

header('Content-Type: application/json; charset=utf-8');
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: GET, POST, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type');

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(204);
    exit;
}

date_default_timezone_set('Asia/Jakarta');

$dataDir = dirname(__DIR__) . DIRECTORY_SEPARATOR . 'data';
$csvFile = $dataDir . DIRECTORY_SEPARATOR . 'database_tamu.csv';

const CSV_HEADERS = [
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

if (!is_dir($dataDir)) {
    mkdir($dataDir, 0775, true);
}

/**
 * Pastikan file CSV tersedia dengan UTF-8 BOM agar dibuka rapi di Excel.
 */
function ensureCsvExists(string $file): void {
    if (!file_exists($file)) {
        $fp = fopen($file, 'wb');
        if ($fp) {
            fwrite($fp, "\xEF\xBB\xBF");
            fputcsv($fp, CSV_HEADERS);
            fclose($fp);
        }
    }
}

/**
 * Baca semua baris dari CSV spreadsheet.
 * @return array<int, array<string, string>>
 */
function readGuests(string $file): array {
    ensureCsvExists($file);
    $rows = [];
    $fp = fopen($file, 'rb');
    if (!$fp) {
        return $rows;
    }
    flock($fp, LOCK_SH);

    $headers = fgetcsv($fp);
    if ($headers === false) {
        flock($fp, LOCK_UN);
        fclose($fp);
        return $rows;
    }

    // Hapus UTF-8 BOM jika menempel di kolom pertama
    if (isset($headers[0])) {
        $headers[0] = preg_replace('/^\xEF\xBB\xBF/', '', (string)$headers[0]);
    }

    while (($data = fgetcsv($fp)) !== false) {
        if (count($data) === 1 && ($data[0] === null || trim((string)$data[0]) === '')) {
            continue;
        }
        $record = [];
        foreach (CSV_HEADERS as $i => $key) {
            $record[$key] = isset($data[$i]) ? (string)$data[$i] : '';
        }
        $rows[] = $record;
    }

    flock($fp, LOCK_UN);
    fclose($fp);
    return $rows;
}

/**
 * Tulis ulang seluruh baris ke CSV spreadsheet secara aman (atomic lock).
 * @param array<int, array<string, string>> $rows
 */
function writeGuests(string $file, array $rows): bool {
    $fp = fopen($file, 'c+b');
    if (!$fp) {
        return false;
    }
    if (!flock($fp, LOCK_EX)) {
        fclose($fp);
        return false;
    }
    ftruncate($fp, 0);
    rewind($fp);
    fwrite($fp, "\xEF\xBB\xBF");
    fputcsv($fp, CSV_HEADERS);

    foreach ($rows as $row) {
        $ordered = [];
        foreach (CSV_HEADERS as $key) {
            $ordered[] = (string)($row[$key] ?? '');
        }
        fputcsv($fp, $ordered);
    }

    fflush($fp);
    flock($fp, LOCK_UN);
    fclose($fp);
    return true;
}

function generateTicketCode(array $existingRows, string $prefix = 'PMK'): string {
    $prefix = strtoupper(preg_replace('/[^A-Z0-9]/', '', $prefix) ?: 'PMK');
    $existing = [];
    foreach ($existingRows as $r) {
        $existing[strtoupper($r['ticket_code'])] = true;
    }
    $chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    for ($attempt = 0; $attempt < 30; $attempt++) {
        $code = $prefix . '-';
        for ($i = 0; $i < 6; $i++) {
            $code .= $chars[random_int(0, strlen($chars) - 1)];
        }
        if (!isset($existing[$code])) {
            return $code;
        }
    }
    return $prefix . '-' . strtoupper(substr(bin2hex(random_bytes(4)), 0, 6));
}

function assignTable(string $category, int $index): string {
    return '-';
}

function computeStats(array $guests): array {
    $totalInvitations = count($guests);
    $confirmedCount = 0;
    $confirmedPax = 0;
    $declinedCount = 0;
    $checkedInCount = 0;
    $checkedInPax = 0;

    foreach ($guests as $g) {
        $pax = max(1, (int)($g['guests_count'] ?: 1));
        $att = strtolower(trim($g['attendance']));
        $isChecked = strtoupper(trim($g['checked_in'])) === 'YA';

        if ($att === 'hadir') {
            $confirmedCount++;
            $confirmedPax += $pax;
        } else {
            $declinedCount++;
        }

        if ($isChecked) {
            $checkedInCount++;
            $checkedInPax += $pax;
        }
    }

    $notArrivedCount = max(0, $confirmedCount - $checkedInCount);

    return [
        'total_invitations' => $totalInvitations,
        'confirmed_count' => $confirmedCount,
        'confirmed_pax' => $confirmedPax,
        'declined_count' => $declinedCount,
        'checked_in_count' => $checkedInCount,
        'checked_in_pax' => $checkedInPax,
        'not_arrived_count' => $notArrivedCount
    ];
}

function jsonOut(array $payload, int $status = 200): void {
    http_response_code($status);
    echo json_encode($payload, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}

// Ambil payload JSON (POST) atau query string (GET)
$rawInput = file_get_contents('php://input');
$body = [];
if ($rawInput) {
    $decoded = json_decode($rawInput, true);
    if (is_array($decoded)) {
        $body = $decoded;
    }
}

$action = (string)($body['action'] ?? $_GET['action'] ?? $_POST['action'] ?? 'list');

// Download langsung file CSV
if ($action === 'export_csv') {
    ensureCsvExists($csvFile);
    header('Content-Type: text/csv; charset=utf-8');
    header('Content-Disposition: attachment; filename="rekap_buku_tamu_natal_pmk_2026_' . date('Ymd_His') . '.csv"');
    readfile($csvFile);
    exit;
}

$guests = readGuests($csvFile);

switch ($action) {
    case 'ping':
        jsonOut([
            'ok' => true,
            'source' => 'local_csv',
            'file' => 'data/database_tamu.csv',
            'count' => count($guests),
            'server_time' => date('Y-m-d H:i:s')
        ]);

    case 'list':
        jsonOut([
            'ok' => true,
            'source' => 'local_csv',
            'guests' => array_values(array_reverse($guests)),
            'stats' => computeStats($guests)
        ]);

    case 'lookup':
        $query = strtolower(trim((string)($body['query'] ?? $_GET['query'] ?? '')));
        if ($query === '') {
            jsonOut(['ok' => false, 'error' => 'Masukkan kode tiket, nama, atau nomor WhatsApp/Email.'], 400);
        }
        $found = null;
        foreach (array_reverse($guests) as $g) {
            if (
                strtolower($g['ticket_code']) === $query ||
                strtolower($g['contact']) === $query ||
                str_contains(strtolower($g['name']), $query)
            ) {
                $found = $g;
                break;
            }
        }
        jsonOut([
            'ok' => true,
            'found' => $found !== null,
            'guest' => $found
        ]);

    case 'rsvp':
        $name = trim((string)($body['name'] ?? ''));
        $contact = trim((string)($body['contact'] ?? ''));
        $category = trim((string)($body['category'] ?? 'Tamu Undangan'));
        $attendance = trim((string)($body['attendance'] ?? 'Hadir'));
        $guestsCount = max(1, min(10, (int)($body['guests_count'] ?? 1)));
        $wish = trim((string)($body['wish'] ?? ''));
        $prefix = trim((string)($body['ticket_prefix'] ?? 'PMK'));

        if ($name === '' || $contact === '') {
            jsonOut(['ok' => false, 'error' => 'Nama lengkap dan WhatsApp/Email wajib diisi.'], 400);
        }

        if (strtolower($attendance) !== 'hadir') {
            $attendance = 'Tidak Hadir';
            $guestsCount = 0;
        } else {
            $attendance = 'Hadir';
        }

        $ticketCode = generateTicketCode($guests, $prefix);
        $tableNo = $attendance === 'Hadir' ? assignTable($category, count($guests)) : '-';

        $newGuest = [
            'ticket_code' => $ticketCode,
            'name' => $name,
            'contact' => $contact,
            'category' => $category ?: 'Tamu Undangan',
            'table_no' => $tableNo,
            'attendance' => $attendance,
            'guests_count' => (string)$guestsCount,
            'wish' => $wish,
            'checked_in' => 'BELUM',
            'checkin_time' => '',
            'created_at' => date('Y-m-d H:i:s'),
            'source' => 'RSVP Web'
        ];

        $guests[] = $newGuest;
        if (!writeGuests($csvFile, $guests)) {
            jsonOut(['ok' => false, 'error' => 'Gagal menyimpan ke file spreadsheet CSV.'], 500);
        }

        jsonOut([
            'ok' => true,
            'source' => 'local_csv',
            'guest' => $newGuest,
            'stats' => computeStats($guests)
        ]);

    case 'checkin':
        $code = strtoupper(trim((string)($body['ticket_code'] ?? '')));
        if ($code === '') {
            jsonOut(['ok' => false, 'error' => 'Kode tiket kosong.'], 400);
        }

        $matchedIndex = -1;
        foreach ($guests as $idx => $g) {
            if (strtoupper(trim($g['ticket_code'])) === $code) {
                $matchedIndex = $idx;
                break;
            }
        }

        if ($matchedIndex === -1) {
            jsonOut([
                'ok' => true,
                'status' => 'not_found',
                'ticket_code' => $code,
                'message' => 'Kode tiket tidak terdaftar di database spreadsheet.'
            ]);
        }

        $guest = $guests[$matchedIndex];
        if (strtoupper(trim($guest['checked_in'])) === 'YA') {
            jsonOut([
                'ok' => true,
                'status' => 'already_checked_in',
                'guest' => $guest,
                'message' => 'Barcode/QR ini sudah digunakan untuk check-in pada ' . $guest['checkin_time']
            ]);
        }

        $now = date('Y-m-d H:i:s');
        $guests[$matchedIndex]['checked_in'] = 'YA';
        $guests[$matchedIndex]['checkin_time'] = $now;
        if (strtolower($guests[$matchedIndex]['attendance']) !== 'hadir') {
            $guests[$matchedIndex]['attendance'] = 'Hadir';
            if ((int)$guests[$matchedIndex]['guests_count'] < 1) {
                $guests[$matchedIndex]['guests_count'] = '1';
            }
        }

        writeGuests($csvFile, $guests);

        jsonOut([
            'ok' => true,
            'status' => 'valid',
            'guest' => $guests[$matchedIndex],
            'stats' => computeStats($guests),
            'message' => 'Selamat datang! Check-in berhasil.'
        ]);

    case 'walkin':
        $name = trim((string)($body['name'] ?? ''));
        $contact = trim((string)($body['contact'] ?? '-'));
        $category = trim((string)($body['category'] ?? 'Mahasiswa / Anggota PMK'));
        $guestsCount = max(1, min(15, (int)($body['guests_count'] ?? 1)));
        $note = trim((string)($body['wish'] ?? 'Registrasi On-The-Spot Check-In'));
        $prefix = trim((string)($body['ticket_prefix'] ?? 'PMK'));

        if ($name === '') {
            jsonOut(['ok' => false, 'error' => 'Nama tamu wajib diisi.'], 400);
        }

        $now = date('Y-m-d H:i:s');
        $ticketCode = generateTicketCode($guests, $prefix);
        $tableNo = trim((string)($body['table_no'] ?? '')) ?: assignTable($category, count($guests));

        $newGuest = [
            'ticket_code' => $ticketCode,
            'name' => $name,
            'contact' => $contact ?: '-',
            'category' => $category ?: 'Mahasiswa / Anggota PMK',
            'table_no' => $tableNo,
            'attendance' => 'Hadir',
            'guests_count' => (string)$guestsCount,
            'wish' => $note,
            'checked_in' => 'YA',
            'checkin_time' => $now,
            'created_at' => $now,
            'source' => 'Manual Walk-In'
        ];

        $guests[] = $newGuest;
        writeGuests($csvFile, $guests);

        jsonOut([
            'ok' => true,
            'status' => 'valid',
            'guest' => $newGuest,
            'stats' => computeStats($guests)
        ]);

    case 'undo_checkin':
        $code = strtoupper(trim((string)($body['ticket_code'] ?? '')));
        foreach ($guests as $idx => $g) {
            if (strtoupper(trim($g['ticket_code'])) === $code) {
                $guests[$idx]['checked_in'] = 'BELUM';
                $guests[$idx]['checkin_time'] = '';
                writeGuests($csvFile, $guests);
                jsonOut([
                    'ok' => true,
                    'guest' => $guests[$idx],
                    'stats' => computeStats($guests)
                ]);
            }
        }
        jsonOut(['ok' => false, 'error' => 'Kode tiket tidak ditemukan.'], 404);

    case 'delete':
        $code = strtoupper(trim((string)($body['ticket_code'] ?? '')));
        $filtered = array_values(array_filter($guests, fn($g) => strtoupper(trim($g['ticket_code'])) !== $code));
        writeGuests($csvFile, $filtered);
        jsonOut([
            'ok' => true,
            'stats' => computeStats($filtered)
        ]);

    default:
        jsonOut(['ok' => false, 'error' => 'Action tidak dikenali: ' . $action], 400);
}
