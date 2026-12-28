<?php
// CSP report receiver. POST stores reports. Use Authorization: Bearer for reads.
// Data lives OUTSIDE the web root: <parent of web root>/csp-data/
// Read token: put one long random string in <parent of web root>/csp-data/read_token.txt (never in git).
declare(strict_types=1);
$dir = dirname($_SERVER['DOCUMENT_ROOT']) . '/csp-data';
$file = $dir . '/reports.jsonl';
$max_body = 10240;
$max_file = 5 * 1024 * 1024;   // stop storing at 5 MB; rotate by hand
header('Cache-Control: no-store');
header('Referrer-Policy: no-referrer');
header('X-Robots-Tag: noindex');

// Keep origin and path for diagnostics. Never retain URL credentials, query
// parameters, fragments or the contents of data/blob URLs from a report.
function report_location($value): string {
    if (!is_string($value)) return '';
    if (in_array($value, ['inline', 'eval', 'wasm-eval', 'self', 'none'], true)) return $value;
    $parts = parse_url($value);
    if ($parts === false) return '';
    $scheme = strtolower($parts['scheme'] ?? '');
    if ($scheme !== '' && !in_array($scheme, ['http', 'https'], true)) return $scheme . ':';
    if (isset($parts['host'])) {
        return ($scheme ?: 'https') . '://' . $parts['host'] . ($parts['path'] ?? '');
    }
    return str_starts_with($value, '/') ? ($parts['path'] ?? '') : '';
}

if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    $raw = file_get_contents('php://input', false, null, 0, $max_body + 1);
    if ($raw === false || strlen($raw) > $max_body) { http_response_code(413); exit; }
    $j = json_decode($raw, true);
    if (!is_array($j)) { http_response_code(400); exit; }
    $items = isset($j[0]) ? $j : [$j];
    if (!is_dir($dir)) { @mkdir($dir, 0700, true); }
    if (is_file($file) && filesize($file) > $max_file) { http_response_code(204); exit; }
    $cut = fn($v) => is_string($v) ? mb_substr($v, 0, 300) : '';
    $lines = '';
    foreach (array_slice($items, 0, 10) as $it) {
        if (!is_array($it)) continue;
        $r = $it['csp-report'] ?? ($it['body'] ?? $it);
        if (!is_array($r)) continue;
        $doc = report_location($r['document-uri'] ?? $r['documentURL'] ?? '');
        $directive = $r['effective-directive'] ?? $r['effectiveDirective'] ?? $r['violated-directive'] ?? $r['violatedDirective'] ?? '';
        if (!is_string($directive) || $directive === '') continue;
        $lines .= json_encode([
            'ts' => gmdate('c'),
            'directive' => $cut($directive),
            'blocked' => $cut(report_location($r['blocked-uri'] ?? $r['blockedURL'] ?? '')),
            'document' => $cut($doc),
            'source' => $cut(report_location($r['source-file'] ?? $r['sourceFile'] ?? '')),
            'disposition' => $cut($r['disposition'] ?? ''),
        ], JSON_UNESCAPED_SLASHES) . "\n";
    }
    // Check capacity under the same lock as the write. Reports are optional:
    // do not queue PHP workers behind a busy log during a burst.
    if ($lines !== '' && ($handle = @fopen($file, 'ab')) !== false) {
        if (flock($handle, LOCK_EX | LOCK_NB)) {
            $stat = fstat($handle);
            if ($stat !== false && $stat['size'] + strlen($lines) <= $max_file) {
                fwrite($handle, $lines);
                fflush($handle);
            }
            flock($handle, LOCK_UN);
        }
        fclose($handle);
    }
    http_response_code(204);
    exit;
}

if ($_SERVER['REQUEST_METHOD'] === 'GET') {
    $tok = @trim((string)file_get_contents($dir . '/read_token.txt'));
    $given = $_SERVER['HTTP_AUTHORIZATION'] ?? ($_GET['token'] ?? '');
    $given = is_string($given) ? preg_replace('/^Bearer\s+/i', '', $given) : '';
    if ($tok === '' || !hash_equals($tok, (string)$given)) { http_response_code(403); exit('forbidden'); }
    $groups = [];
    $total = 0;
    foreach (is_file($file) ? file($file, FILE_IGNORE_NEW_LINES) : [] as $l) {
        $r = json_decode($l, true);
        if (!$r) continue;
        $total++;
        $k = $r['directive'] . '|' . $r['blocked'] . '|' . $r['document'];
        if (!isset($groups[$k])) $groups[$k] = $r + ['count' => 0, 'first_seen' => $r['ts']];
        $groups[$k]['count']++;
        $groups[$k]['last_seen'] = $r['ts'];
        unset($groups[$k]['ts']);
    }
    usort($groups, fn($a, $b) => $b['count'] <=> $a['count']);
    header('Content-Type: application/json');
    echo json_encode(['total_reports' => $total, 'groups' => array_slice($groups, 0, 500)], JSON_UNESCAPED_SLASHES);
    exit;
}
header('Allow: GET, POST');
http_response_code(405);
