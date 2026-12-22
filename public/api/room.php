<?php
declare(strict_types=1);

header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store, no-cache, must-revalidate, max-age=0');
header('X-Content-Type-Options: nosniff');
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: GET, POST, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type');

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(204);
    exit;
}

require_once __DIR__ . '/config.php';

const MAX_PAYLOAD_BYTES = 524288; // 512 KB
const MAX_PHOTO_UPLOAD_BYTES = 4718592; // 4.5 MB
const PHOTO_TTL_SEC = 180;
const MAX_DECORATIONS = 350;
const MAX_ICING_STROKES = 200;
const ROOM_RETENTION_MS = 90 * 24 * 60 * 60 * 1000; // 90 días
const CREATE_RATE_WINDOW_SEC = 600; // 10 minutos
const CREATE_RATE_LIMIT = 15; // máx 15 salas nuevas por IP en 10 min

function enforce_create_rate_limit(): void {
    $ip = (string) ($_SERVER['REMOTE_ADDR'] ?? 'unknown');
    $hash = sha1($ip);
    $file = rtrim(sys_get_temp_dir(), '/\\') . DIRECTORY_SEPARATOR . 'dulce_hogar_rl_' . $hash . '.json';
    $now = time();
    $hits = [];
    if (is_file($file)) {
        $raw = @file_get_contents($file);
        $decoded = $raw ? json_decode($raw, true) : null;
        if (is_array($decoded)) {
            $hits = array_values(array_filter(
                $decoded,
                static fn($ts): bool => is_int($ts) && ($now - $ts) < CREATE_RATE_WINDOW_SEC
            ));
        }
    }
    if (count($hits) >= CREATE_RATE_LIMIT) {
        json_response(429, ['error' => 'Has creado demasiadas salas seguidas. Espera unos minutos e intenta de nuevo.']);
    }
    $hits[] = $now;
    @file_put_contents($file, json_encode($hits), LOCK_EX);
}

function json_response(int $status, array $payload): void {
    http_response_code($status);
    echo json_encode($payload, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}

function now_ms(): int {
    return (int) round(microtime(true) * 1000);
}

function get_pdo(): PDO {
    $dsn = sprintf(
        'mysql:host=%s;port=%s;dbname=%s;charset=%s',
        DB_HOST,
        DB_PORT,
        DB_NAME,
        DB_CHARSET
    );
    $pdo = new PDO($dsn, DB_USER, DB_PASS, [
        PDO::ATTR_ERRMODE            => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
        PDO::ATTR_EMULATE_PREPARES   => false,
    ]);

    $pdo->exec("
        CREATE TABLE IF NOT EXISTS gingerbread_rooms (
            code VARCHAR(12) NOT NULL PRIMARY KEY,
            version INT UNSIGNED NOT NULL DEFAULT 1,
            state_json LONGTEXT NOT NULL,
            created_at BIGINT UNSIGNED NOT NULL,
            updated_at BIGINT UNSIGNED NOT NULL,
            INDEX idx_updated_at (updated_at)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    ");

    return $pdo;
}

function default_house_config(string $title): array {
    return [
        'houseStyle' => 'classic',
        'doughFlavor' => 'gingerbread',
        'roofStyle' => 'shingles',
        'roofColor' => '#9c2d38',
        'doorStyle' => 'arched',
        'windowStyle' => 'arched',
        'windowGlowColor' => '#ffbe55',
        'yardBase' => 'snow',
        'atmosphere' => 'starry',
        'snowLevel' => 'icicles',
        'snowfallIntensity' => 65,
        'lightingMode' => 'night',
        'hasSmoke' => true,
        'hasRoofLights' => true,
        'roofLightsColorMode' => 'warm',
        'coupleSignText' => mb_substr($title, 0, 32),
    ];
}

function generate_unique_code(PDO $pdo): string {
    $chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    $len = strlen($chars);
    for ($attempt = 0; $attempt < 20; $attempt++) {
        $code = '';
        for ($i = 0; $i < 6; $i++) {
            $code .= $chars[random_int(0, $len - 1)];
        }
        $stmt = $pdo->prepare('SELECT 1 FROM gingerbread_rooms WHERE code = ?');
        $stmt->execute([$code]);
        if (!$stmt->fetch()) {
            return $code;
        }
    }
    throw new RuntimeException('No se pudo generar un código único.');
}

function read_json_input(): array {
    $contentLength = (int) ($_SERVER['CONTENT_LENGTH'] ?? 0);
    if ($contentLength > MAX_PAYLOAD_BYTES) {
        json_response(413, ['error' => 'La petición es demasiado grande.']);
    }
    $raw = file_get_contents('php://input', false, null, 0, MAX_PAYLOAD_BYTES + 1);
    if ($raw === false || $raw === '') {
        return [];
    }
    if (strlen($raw) > MAX_PAYLOAD_BYTES) {
        json_response(413, ['error' => 'La petición supera el tamaño máximo permitido.']);
    }
    $decoded = json_decode($raw, true);
    if (!is_array($decoded)) {
        json_response(400, ['error' => 'JSON inválido']);
    }
    return $decoded;
}

function sanitize_photo(?string $dataUrl): ?string {
    if (!$dataUrl || !is_string($dataUrl)) {
        return null;
    }
    if (!preg_match('/^data:image\/(jpeg|jpg|png|webp);base64,[A-Za-z0-9+\/=]+$/i', $dataUrl)) {
        return null;
    }
    if (strlen($dataUrl) > 350000) {
        return null;
    }
    return $dataUrl;
}

function sanitize_color(mixed $value, string $fallback = '#f43f5e'): string {
    $str = is_string($value) ? trim($value) : '';
    return preg_match('/^#[0-9a-fA-F]{6}$/', $str) ? $str : $fallback;
}

function sanitize_vec3(mixed $arr, array $fallback = [0.0, 0.0, 0.0]): array {
    if (!is_array($arr) || count($arr) !== 3) {
        return $fallback;
    }
    return [
        max(-20.0, min(20.0, (float) $arr[0])),
        max(-20.0, min(20.0, (float) $arr[1])),
        max(-20.0, min(20.0, (float) $arr[2])),
    ];
}

function sanitize_decor_item(array $raw): ?array {
    $id = preg_replace('/[^a-zA-Z0-9_-]/', '', (string) ($raw['id'] ?? ''));
    $type = preg_replace('/[^a-z]/', '', (string) ($raw['type'] ?? ''));
    if ($id === '' || $type === '') {
        return null;
    }
    $orientationMode = ($raw['orientationMode'] ?? 'upright') === 'surface' ? 'surface' : 'upright';
    return [
        'id' => substr($id, 0, 40),
        'type' => substr($type, 0, 28),
        'position' => sanitize_vec3($raw['position'] ?? null, [0.0, 0.5, 0.0]),
        'normal' => sanitize_vec3($raw['normal'] ?? null, [0.0, 1.0, 0.0]),
        'rotationY' => (float) ($raw['rotationY'] ?? 0.0),
        'rotationX' => (float) ($raw['rotationX'] ?? 0.0),
        'rotationZ' => (float) ($raw['rotationZ'] ?? 0.0),
        'orientationMode' => $orientationMode,
        'scale' => max(0.4, min(2.4, (float) ($raw['scale'] ?? 1.0))),
        'color' => sanitize_color($raw['color'] ?? null, '#f43f5e'),
        'placedBy' => substr((string) ($raw['placedBy'] ?? ''), 0, 48),
        'createdAt' => (int) ($raw['createdAt'] ?? now_ms()),
    ];
}

function sanitize_stroke(array $raw): ?array {
    $id = preg_replace('/[^a-zA-Z0-9_-]/', '', (string) ($raw['id'] ?? ''));
    $points = $raw['points'] ?? null;
    $normals = $raw['normals'] ?? null;
    if ($id === '' || !is_array($points) || !is_array($normals) || count($points) < 2) {
        return null;
    }
    $cleanPts = [];
    $cleanNorms = [];
    $limit = min(250, count($points));
    for ($i = 0; $i < $limit; $i++) {
        $cleanPts[] = sanitize_vec3($points[$i] ?? null);
        $cleanNorms[] = sanitize_vec3($normals[$i] ?? null, [0.0, 1.0, 0.0]);
    }
    $style = in_array($raw['style'] ?? '', ['smooth', 'pearls', 'ribbon', 'sprinkles', 'chips'], true) ? $raw['style'] : 'smooth';
    $rawSprinkle = $raw['sprinkleColor'] ?? null;
    $sprinkleColor = null;
    if ($rawSprinkle === 'multicolor') {
        $sprinkleColor = 'multicolor';
    } elseif (is_string($rawSprinkle) && $rawSprinkle !== '') {
        $sprinkleColor = sanitize_color($rawSprinkle, 'multicolor');
    }

    $stroke = [
        'id' => substr($id, 0, 40),
        'points' => $cleanPts,
        'normals' => $cleanNorms,
        'color' => sanitize_color($raw['color'] ?? null, '#fffaf5'),
        'width' => max(0.03, min(0.16, (float) ($raw['width'] ?? 0.06))),
        'style' => $style,
        'drawnBy' => substr((string) ($raw['drawnBy'] ?? ''), 0, 48),
        'createdAt' => (int) ($raw['createdAt'] ?? now_ms()),
    ];
    if ($sprinkleColor !== null) {
        $stroke['sprinkleColor'] = $sprinkleColor;
    }
    return $stroke;
}

function apply_patch_op(array &$room, array $opObj): void {
    $now = now_ms();
    $op = $opObj['op'] ?? '';

    switch ($op) {
        case 'set_house_config':
            if (isset($opObj['patch']) && is_array($opObj['patch'])) {
                $patch = $opObj['patch'];
                if (isset($patch['coupleSignText'])) {
                    $patch['coupleSignText'] = mb_substr(trim((string) $patch['coupleSignText']), 0, 32);
                }
                if (isset($patch['snowfallIntensity'])) {
                    $patch['snowfallIntensity'] = max(0, min(100, (int) $patch['snowfallIntensity']));
                }
                $room['houseConfig'] = array_merge($room['houseConfig'], $patch);
                $room['version']++;
                $room['updatedAt'] = $now;
            }
            break;

        case 'set_house_title':
            $title = mb_substr(trim((string) ($opObj['title'] ?? 'Nuestro Dulce Hogar')), 0, 60);
            $room['houseTitle'] = $title !== '' ? $title : 'Nuestro Dulce Hogar';
            $room['version']++;
            $room['updatedAt'] = $now;
            break;

        case 'add_decor':
            if (count($room['decorations']) >= MAX_DECORATIONS) {
                break;
            }
            $rawItem = $opObj['item'] ?? null;
            if (is_array($rawItem)) {
                $item = sanitize_decor_item($rawItem);
                if ($item === null) {
                    break;
                }
                $exists = false;
                foreach ($room['decorations'] as $d) {
                    if (($d['id'] ?? '') === $item['id']) {
                        $exists = true;
                        break;
                    }
                }
                if (!$exists) {
                    $room['decorations'][] = $item;
                    $placedBy = $item['placedBy'];
                    foreach ($room['participants'] as &$p) {
                        if (($p['id'] ?? '') === $placedBy) {
                            $p['itemsPlaced'] = (int) ($p['itemsPlaced'] ?? 0) + 1;
                        }
                    }
                    unset($p);
                    $room['version']++;
                    $room['updatedAt'] = $now;
                }
            }
            break;

        case 'update_decor':
            $id = (string) ($opObj['id'] ?? '');
            $patch = $opObj['patch'] ?? [];
            if ($id !== '' && is_array($patch)) {
                $safePatch = [];
                if (isset($patch['scale'])) {
                    $safePatch['scale'] = max(0.4, min(2.4, (float) $patch['scale']));
                }
                if (isset($patch['rotationY'])) {
                    $safePatch['rotationY'] = (float) $patch['rotationY'];
                }
                if (isset($patch['rotationX'])) {
                    $safePatch['rotationX'] = (float) $patch['rotationX'];
                }
                if (isset($patch['rotationZ'])) {
                    $safePatch['rotationZ'] = (float) $patch['rotationZ'];
                }
                if (isset($patch['orientationMode'])) {
                    $safePatch['orientationMode'] = $patch['orientationMode'] === 'surface' ? 'surface' : 'upright';
                }
                if (isset($patch['color'])) {
                    $safePatch['color'] = sanitize_color($patch['color'], '#f43f5e');
                }
                if (isset($patch['position'])) {
                    $safePatch['position'] = sanitize_vec3($patch['position']);
                }
                if (isset($patch['normal'])) {
                    $safePatch['normal'] = sanitize_vec3($patch['normal'], [0.0, 1.0, 0.0]);
                }
                if ($safePatch !== []) {
                    foreach ($room['decorations'] as &$d) {
                        if (($d['id'] ?? '') === $id) {
                            $d = array_merge($d, $safePatch);
                            $room['version']++;
                            $room['updatedAt'] = $now;
                            break;
                        }
                    }
                    unset($d);
                }
            }
            break;

        case 'remove_decor':
            $id = (string) ($opObj['id'] ?? '');
            if ($id !== '') {
                $newList = [];
                $removedOwner = null;
                foreach ($room['decorations'] as $d) {
                    if (($d['id'] ?? '') === $id) {
                        $removedOwner = $d['placedBy'] ?? null;
                    } else {
                        $newList[] = $d;
                    }
                }
                if (count($newList) !== count($room['decorations'])) {
                    $room['decorations'] = $newList;
                    if ($removedOwner) {
                        foreach ($room['participants'] as &$p) {
                            if (($p['id'] ?? '') === $removedOwner && (int) ($p['itemsPlaced'] ?? 0) > 0) {
                                $p['itemsPlaced'] = (int) $p['itemsPlaced'] - 1;
                            }
                        }
                        unset($p);
                    }
                    $room['version']++;
                    $room['updatedAt'] = $now;
                }
            }
            break;

        case 'add_stroke':
            if (count($room['icingStrokes']) >= MAX_ICING_STROKES) {
                break;
            }
            $rawStroke = $opObj['stroke'] ?? null;
            if (is_array($rawStroke)) {
                $stroke = sanitize_stroke($rawStroke);
                if ($stroke === null) {
                    break;
                }
                $exists = false;
                foreach ($room['icingStrokes'] as $s) {
                    if (($s['id'] ?? '') === $stroke['id']) {
                        $exists = true;
                        break;
                    }
                }
                if (!$exists) {
                    $room['icingStrokes'][] = $stroke;
                    $room['version']++;
                    $room['updatedAt'] = $now;
                }
            }
            break;

        case 'remove_stroke':
            $id = (string) ($opObj['id'] ?? '');
            if ($id !== '') {
                $filtered = array_values(array_filter(
                    $room['icingStrokes'],
                    static fn(array $s): bool => ($s['id'] ?? '') !== $id
                ));
                if (count($filtered) !== count($room['icingStrokes'])) {
                    $room['icingStrokes'] = $filtered;
                    $room['version']++;
                    $room['updatedAt'] = $now;
                }
            }
            break;

        case 'clear_all_decor':
            $room['decorations'] = [];
            $room['icingStrokes'] = [];
            foreach ($room['participants'] as &$p) {
                $p['itemsPlaced'] = 0;
            }
            unset($p);
            $room['version']++;
            $room['updatedAt'] = $now;
            break;

        case 'replace_house':
            if (isset($opObj['houseConfig']) && is_array($opObj['houseConfig'])) {
                $cfg = $opObj['houseConfig'];
                if (isset($cfg['coupleSignText'])) {
                    $cfg['coupleSignText'] = mb_substr(trim((string) $cfg['coupleSignText']), 0, 32);
                }
                if (isset($cfg['snowfallIntensity'])) {
                    $cfg['snowfallIntensity'] = max(0, min(100, (int) $cfg['snowfallIntensity']));
                }
                $room['houseConfig'] = array_merge($room['houseConfig'], $cfg);
            }
            $newDecor = [];
            foreach (array_slice($opObj['decorations'] ?? [], 0, MAX_DECORATIONS) as $rawD) {
                if (is_array($rawD)) {
                    $cleanD = sanitize_decor_item($rawD);
                    if ($cleanD !== null) {
                        $newDecor[] = $cleanD;
                    }
                }
            }
            $newStrokes = [];
            foreach (array_slice($opObj['icingStrokes'] ?? [], 0, MAX_ICING_STROKES) as $rawS) {
                if (is_array($rawS)) {
                    $cleanS = sanitize_stroke($rawS);
                    if ($cleanS !== null) {
                        $newStrokes[] = $cleanS;
                    }
                }
            }
            $room['decorations'] = $newDecor;
            $room['icingStrokes'] = $newStrokes;
            foreach ($room['participants'] as &$p) {
                $pid = $p['id'] ?? '';
                $count = 0;
                foreach ($newDecor as $d) {
                    if ($d['placedBy'] === $pid) {
                        $count++;
                    }
                }
                $p['itemsPlaced'] = $count;
            }
            unset($p);
            $room['version']++;
            $room['updatedAt'] = $now;
            break;

        case 'send_reaction':
            $rawReaction = $opObj['reaction'] ?? null;
            if (is_array($rawReaction) && !empty($rawReaction['id'])) {
                $reaction = [
                    'id' => substr((string) $rawReaction['id'], 0, 40),
                    'fromId' => substr((string) ($rawReaction['fromId'] ?? ''), 0, 48),
                    'fromName' => mb_substr(trim((string) ($rawReaction['fromName'] ?? 'Tu amor')), 0, 28),
                    'emoji' => mb_substr((string) ($rawReaction['emoji'] ?? '❤️'), 0, 8),
                    'message' => isset($rawReaction['message'])
                        ? mb_substr(trim((string) $rawReaction['message']), 0, 40)
                        : null,
                    'createdAt' => (int) ($rawReaction['createdAt'] ?? $now),
                ];
                $room['reactions'][] = $reaction;
                if (count($room['reactions']) > 25) {
                    $room['reactions'] = array_slice($room['reactions'], -25);
                }
                $room['version']++;
                $room['updatedAt'] = $now;
            }
            break;

        case 'update_profile':
            $pid = (string) ($opObj['participantId'] ?? '');
            $patch = $opObj['patch'] ?? [];
            if ($pid !== '' && is_array($patch)) {
                foreach ($room['participants'] as &$p) {
                    if (($p['id'] ?? '') === $pid) {
                        if (isset($patch['name'])) {
                            $p['name'] = mb_substr(trim((string) $patch['name']), 0, 28) ?: $p['name'];
                        }
                        if (isset($patch['avatarType'])) {
                            $p['avatarType'] = $patch['avatarType'] === 'photo' ? 'photo' : 'preset';
                        }
                        if (isset($patch['presetAvatar'])) {
                            $p['presetAvatar'] = substr((string) $patch['presetAvatar'], 0, 32);
                        }
                        if (array_key_exists('photoDataUrl', $patch)) {
                            $clean = sanitize_photo($patch['photoDataUrl']);
                            if ($clean !== null) {
                                $p['photoDataUrl'] = $clean;
                            }
                        }
                        if (isset($patch['accentColor'])) {
                            $p['accentColor'] = sanitize_color($patch['accentColor'], '#fb7185');
                        }
                        $room['version']++;
                        $room['updatedAt'] = $now;
                        break;
                    }
                }
                unset($p);
            }
            break;

        case 'heartbeat':
            $pid = (string) ($opObj['participantId'] ?? '');
            if ($pid !== '') {
                foreach ($room['participants'] as &$p) {
                    if (($p['id'] ?? '') === $pid) {
                        $p['lastSeen'] = $now;
                        if (isset($opObj['activity'])) {
                            $p['activity'] = mb_substr((string) $opObj['activity'], 0, 40);
                        }
                        if (array_key_exists('cursorPos', $opObj)) {
                            $p['cursorPos'] = is_array($opObj['cursorPos'])
                                ? sanitize_vec3($opObj['cursorPos'])
                                : null;
                        }
                        break;
                    }
                }
                unset($p);
            }
            break;
    }
}

try {
    $action = (string) ($_GET['action'] ?? '');
    $method = $_SERVER['REQUEST_METHOD'];

    if ($method === 'POST' && $action === 'prepare_photo') {
        $contentLength = (int) ($_SERVER['CONTENT_LENGTH'] ?? 0);
        if ($contentLength > MAX_PHOTO_UPLOAD_BYTES) {
            json_response(413, ['error' => 'La imagen es demasiado grande.']);
        }
        $raw = file_get_contents('php://input', false, null, 0, MAX_PHOTO_UPLOAD_BYTES + 1);
        if ($raw === false || strlen($raw) < 16 || strlen($raw) > MAX_PHOTO_UPLOAD_BYTES) {
            json_response(400, ['error' => 'Imagen no válida o demasiado grande.']);
        }

        $isJpg = substr($raw, 0, 3) === "\xFF\xD8\xFF";
        $isPng = substr($raw, 0, 8) === "\x89PNG\r\n\x1a\n";
        if (!$isJpg && !$isPng) {
            json_response(400, ['error' => 'Solo se admiten imágenes JPG o PNG.']);
        }

        $ext = $isPng ? 'png' : 'jpg';
        $token = bin2hex(random_bytes(16));
        $tmpDir = rtrim(sys_get_temp_dir(), '/\\');
        $filePath = $tmpDir . DIRECTORY_SEPARATOR . 'dh_photo_' . $token . '.' . $ext;
        if (@file_put_contents($filePath, $raw, LOCK_EX) === false) {
            json_response(500, ['error' => 'No se pudo preparar la descarga temporal.']);
        }

        // Probabilistic cleanup of expired temp photos
        if (random_int(1, 20) === 1) {
            $cutoff = time() - PHOTO_TTL_SEC;
            foreach (glob($tmpDir . DIRECTORY_SEPARATOR . 'dh_photo_*') ?: [] as $oldFile) {
                if (is_file($oldFile) && (@filemtime($oldFile) ?: 0) < $cutoff) {
                    @unlink($oldFile);
                }
            }
        }

        $rawName = (string) ($_GET['name'] ?? 'casita-jengibre');
        $safeName = trim((string) preg_replace('/[^a-zA-Z0-9_-]+/', '-', $rawName), '-');
        if ($safeName === '') {
            $safeName = 'casita-jengibre';
        }
        $safeName = substr($safeName, 0, 48);

        json_response(200, [
            'ok' => true,
            'url' => './api/room.php?action=photo&token=' . $token . '&ext=' . $ext . '&name=' . rawurlencode($safeName),
        ]);
    }

    if (($method === 'GET' || $method === 'HEAD') && $action === 'photo') {
        $token = (string) ($_GET['token'] ?? '');
        $ext = (string) ($_GET['ext'] ?? 'jpg');
        if (!preg_match('/^[a-f0-9]{32}$/', $token) || !in_array($ext, ['jpg', 'png'], true)) {
            json_response(400, ['error' => 'Enlace de foto inválido.']);
        }
        $tmpDir = rtrim(sys_get_temp_dir(), '/\\');
        $filePath = $tmpDir . DIRECTORY_SEPARATOR . 'dh_photo_' . $token . '.' . $ext;
        if (!is_file($filePath) || (time() - (@filemtime($filePath) ?: 0)) > PHOTO_TTL_SEC) {
            json_response(404, ['error' => 'La foto temporal expiró. Genera una nueva descarga.']);
        }

        $rawName = (string) ($_GET['name'] ?? 'casita-jengibre');
        $safeName = trim((string) preg_replace('/[^a-zA-Z0-9_-]+/', '-', $rawName), '-');
        if ($safeName === '') {
            $safeName = 'casita-jengibre';
        }
        $safeName = substr($safeName, 0, 48);

        $size = filesize($filePath);
        header('Content-Type: ' . ($ext === 'png' ? 'image/png' : 'image/jpeg'));
        header('Content-Disposition: attachment; filename="' . $safeName . '.' . $ext . '"');
        header('Cache-Control: private, max-age=120');
        if ($size !== false) {
            header('Content-Length: ' . (string) $size);
        }
        if ($method === 'GET') {
            readfile($filePath);
        }
        exit;
    }

    if ($method === 'GET' && $action === 'health') {
        $pdo = get_pdo();
        $pdo->query('SELECT 1');
        json_response(200, ['ok' => true, 'backend' => 'php-mysql']);
    }

    $pdo = get_pdo();

    if ($method === 'GET' && $action === 'state') {
        $code = strtoupper(preg_replace('/[^A-Z0-9]/', '', trim((string) ($_GET['code'] ?? ''))));
        $since = (int) ($_GET['since'] ?? 0);
        if ($code === '') {
            json_response(400, ['error' => 'Falta el código de sala.']);
        }
        $stmt = $pdo->prepare('SELECT version, state_json FROM gingerbread_rooms WHERE code = ?');
        $stmt->execute([$code]);
        $row = $stmt->fetch();
        if (!$row) {
            json_response(404, ['error' => 'Sala no encontrada. Verifica el código.']);
        }
        $room = json_decode($row['state_json'], true);
        if ($since > 0 && (int) $row['version'] === $since) {
            json_response(200, [
                'unchanged' => true,
                'version' => (int) $row['version'],
                'participants' => $room['participants'] ?? [],
            ]);
        }
        json_response(200, ['unchanged' => false, 'room' => $room]);
    }

    if ($method === 'POST') {
        $body = read_json_input();

        if ($action === 'create') {
            enforce_create_rate_limit();
            $code = generate_unique_code($pdo);
            $now = now_ms();
            $profile = is_array($body['profile'] ?? null) ? $body['profile'] : [];
            $houseTitle = mb_substr(trim((string) ($body['houseTitle'] ?? 'Nuestro Dulce Hogar')), 0, 60);
            if ($houseTitle === '') {
                $houseTitle = 'Nuestro Dulce Hogar';
            }

            $pid = substr((string) ($profile['id'] ?? ('p_' . bin2hex(random_bytes(5)))), 0, 48);

            // Optional initialState when promoting a Solo practice house into a live couple room
            $initial = is_array($body['initialState'] ?? null) ? $body['initialState'] : null;
            $decorations = [];
            $strokes = [];
            if ($initial) {
                foreach (array_slice($initial['decorations'] ?? [], 0, MAX_DECORATIONS) as $rawD) {
                    if (is_array($rawD)) {
                        $cleanD = sanitize_decor_item($rawD);
                        if ($cleanD !== null) {
                            $cleanD['placedBy'] = $pid;
                            $decorations[] = $cleanD;
                        }
                    }
                }
                foreach (array_slice($initial['icingStrokes'] ?? [], 0, MAX_ICING_STROKES) as $rawS) {
                    if (is_array($rawS)) {
                        $cleanS = sanitize_stroke($rawS);
                        if ($cleanS !== null) {
                            $cleanS['drawnBy'] = $pid;
                            $strokes[] = $cleanS;
                        }
                    }
                }
            }

            $participant = [
                'id' => $pid,
                'slot' => 1,
                'name' => mb_substr(trim((string) ($profile['name'] ?? 'Amor 1')), 0, 28) ?: 'Amor 1',
                'avatarType' => ($profile['avatarType'] ?? 'preset') === 'photo' ? 'photo' : 'preset',
                'presetAvatar' => substr((string) ($profile['presetAvatar'] ?? 'ginger_boy'), 0, 32),
                'photoDataUrl' => sanitize_photo($profile['photoDataUrl'] ?? null),
                'accentColor' => sanitize_color($profile['accentColor'] ?? null, '#fb7185'),
                'activity' => 'Preparando la masa...',
                'cursorPos' => null,
                'lastSeen' => $now,
                'itemsPlaced' => count($decorations),
            ];

            $houseConfig = default_house_config($houseTitle);
            if ($initial && is_array($initial['houseConfig'] ?? null)) {
                $houseConfig = array_merge($houseConfig, $initial['houseConfig']);
            }

            $room = [
                'code' => $code,
                'version' => 1,
                'createdAt' => $now,
                'updatedAt' => $now,
                'houseTitle' => $houseTitle,
                'participants' => [$participant],
                'houseConfig' => $houseConfig,
                'decorations' => $decorations,
                'icingStrokes' => $strokes,
                'reactions' => [],
            ];

            $stmt = $pdo->prepare('INSERT INTO gingerbread_rooms (code, version, state_json, created_at, updated_at) VALUES (?, ?, ?, ?, ?)');
            $stmt->execute([
                $code,
                1,
                json_encode($room, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES),
                $now,
                $now,
            ]);

            // Probabilistic cleanup of expired rooms older than 90 days
            if (random_int(1, 100) === 1) {
                $cutoff = $now - ROOM_RETENTION_MS;
                $pdo->prepare('DELETE FROM gingerbread_rooms WHERE updated_at < ?')->execute([$cutoff]);
            }

            json_response(200, ['room' => $room, 'participant' => $participant]);
        }

        if ($action === 'join') {
            $code = strtoupper(preg_replace('/[^A-Z0-9]/', '', trim((string) ($body['code'] ?? ''))));
            if ($code === '') {
                json_response(400, ['error' => 'Escribe el código de tu pareja.']);
            }
            $profile = is_array($body['profile'] ?? null) ? $body['profile'] : [];
            $now = now_ms();

            $pdo->beginTransaction();
            $stmt = $pdo->prepare('SELECT state_json FROM gingerbread_rooms WHERE code = ? FOR UPDATE');
            $stmt->execute([$code]);
            $row = $stmt->fetch();
            if (!$row) {
                $pdo->rollBack();
                json_response(404, ['error' => 'No encontramos ninguna casita con ese código.']);
            }

            $room = json_decode($row['state_json'], true);
            $pid = substr((string) ($profile['id'] ?? ('p_' . bin2hex(random_bytes(5)))), 0, 48);

            $foundIdx = null;
            foreach ($room['participants'] as $idx => $p) {
                if (($p['id'] ?? '') === $pid) {
                    $foundIdx = $idx;
                    break;
                }
            }

            if ($foundIdx !== null) {
                $p = &$room['participants'][$foundIdx];
                $p['name'] = mb_substr(trim((string) ($profile['name'] ?? $p['name'])), 0, 28) ?: $p['name'];
                $p['avatarType'] = ($profile['avatarType'] ?? $p['avatarType']) === 'photo' ? 'photo' : 'preset';
                $p['presetAvatar'] = substr((string) ($profile['presetAvatar'] ?? $p['presetAvatar']), 0, 32);
                $photo = sanitize_photo($profile['photoDataUrl'] ?? null);
                if ($photo !== null) {
                    $p['photoDataUrl'] = $photo;
                }
                $p['accentColor'] = sanitize_color($profile['accentColor'] ?? null, $p['accentColor'] ?? '#fb7185');
                $p['lastSeen'] = $now;
                $p['activity'] = 'Conectado';
                $participant = $p;
                unset($p);
            } else {
                $activeOthers = array_filter(
                    $room['participants'],
                    static fn(array $p): bool => ($now - (int) ($p['lastSeen'] ?? 0)) < 120000
                );
                if (count($room['participants']) >= 2 && count($activeOthers) >= 2) {
                    $pdo->rollBack();
                    json_response(409, [
                        'error' => 'Esta casita ya tiene a las 2 personas conectadas. Si cambiaste de dispositivo, pide un código nuevo o espera 2 minutos.',
                    ]);
                }

                $hasSlot1 = false;
                foreach ($room['participants'] as $p) {
                    if ((int) ($p['slot'] ?? 0) === 1) {
                        $hasSlot1 = true;
                        break;
                    }
                }

                $participant = [
                    'id' => $pid,
                    'slot' => $hasSlot1 ? 2 : 1,
                    'name' => mb_substr(trim((string) ($profile['name'] ?? 'Amor 2')), 0, 28) ?: 'Amor 2',
                    'avatarType' => ($profile['avatarType'] ?? 'preset') === 'photo' ? 'photo' : 'preset',
                    'presetAvatar' => substr((string) ($profile['presetAvatar'] ?? 'ginger_girl'), 0, 32),
                    'photoDataUrl' => sanitize_photo($profile['photoDataUrl'] ?? null),
                    'accentColor' => sanitize_color($profile['accentColor'] ?? null, '#fbbf24'),
                    'activity' => 'Conectado',
                    'cursorPos' => null,
                    'lastSeen' => $now,
                    'itemsPlaced' => 0,
                ];

                if (count($room['participants']) >= 2) {
                    $room['participants'][1] = $participant;
                } else {
                    $room['participants'][] = $participant;
                }
            }

            $room['version'] = (int) ($room['version'] ?? 1) + 1;
            $room['updatedAt'] = $now;

            $up = $pdo->prepare('UPDATE gingerbread_rooms SET version = ?, state_json = ?, updated_at = ? WHERE code = ?');
            $up->execute([
                $room['version'],
                json_encode($room, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES),
                $now,
                $code,
            ]);
            $pdo->commit();

            json_response(200, ['room' => $room, 'participant' => $participant]);
        }

        if ($action === 'patch') {
            $code = strtoupper(preg_replace('/[^A-Z0-9]/', '', trim((string) ($body['code'] ?? ''))));
            if ($code === '') {
                json_response(400, ['error' => 'Falta el código de sala.']);
            }
            $ops = is_array($body['ops'] ?? null)
                ? array_slice($body['ops'], 0, 40)
                : (isset($body['op']) ? [$body] : []);

            $pdo->beginTransaction();
            $stmt = $pdo->prepare('SELECT state_json FROM gingerbread_rooms WHERE code = ? FOR UPDATE');
            $stmt->execute([$code]);
            $row = $stmt->fetch();
            if (!$row) {
                $pdo->rollBack();
                json_response(404, ['error' => 'Sala no encontrada.']);
            }

            $room = json_decode($row['state_json'], true);
            foreach ($ops as $opObj) {
                if (is_array($opObj)) {
                    apply_patch_op($room, $opObj);
                }
            }

            $up = $pdo->prepare('UPDATE gingerbread_rooms SET version = ?, state_json = ?, updated_at = ? WHERE code = ?');
            $up->execute([
                $room['version'],
                json_encode($room, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES),
                $room['updatedAt'],
                $code,
            ]);
            $pdo->commit();

            json_response(200, [
                'ok' => true,
                'version' => $room['version'],
                'room' => $room,
            ]);
        }
    }

    json_response(400, ['error' => 'Acción no válida.']);
} catch (Throwable $e) {
    if (isset($pdo) && $pdo instanceof PDO && $pdo->inTransaction()) {
        $pdo->rollBack();
    }
    error_log('[DulceHogar room.php] ' . $e->getMessage());
    $payload = [
        'error' => 'No se pudo conectar con la base de datos MySQL. Verifica api/config.php.',
        'code' => 'DB_ERROR',
    ];
    if (defined('APP_DEBUG') && APP_DEBUG === true) {
        $payload['detail'] = $e->getMessage();
    }
    json_response(500, $payload);
}
