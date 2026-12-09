<?php
declare(strict_types=1);
// cPanel entry gate. The shared key stays outside the public document root.
header('Cache-Control: no-store, private');
header('X-Content-Type-Options: nosniff');
$configPath = getenv('DIGIONE_EDGE_CONFIG') ?: dirname(__DIR__) . '/.digione-edge.php';
$settings = is_file($configPath) ? require $configPath : [];
$apiOrigin = rtrim((string)($settings['apiOrigin'] ?? ''), '/');
$secret = (string)($settings['secret'] ?? '');
$host = parse_url($apiOrigin, PHP_URL_HOST);
$scheme = parse_url($apiOrigin, PHP_URL_SCHEME);
$configured = strlen($secret) >= 32 && ($scheme === 'https' || ($scheme === 'http' && in_array($host, ['127.0.0.1','localhost'], true)));
$health = ($_GET['health'] ?? '') === '1' && parse_url($_SERVER['REQUEST_URI'] ?? '/', PHP_URL_PATH) === '/maintenance-gateway.php';
if ($health) {
    $origin = $_SERVER['HTTP_ORIGIN'] ?? '';
    if ($origin === $apiOrigin) { header('Access-Control-Allow-Origin: ' . $origin); header('Vary: Origin'); }
}
$clientIp = (string)($_SERVER['REMOTE_ADDR'] ?? ''); // Never use an untrusted forwarded header.
$policy = null;
if ($configured && filter_var($clientIp, FILTER_VALIDATE_IP)) {
    $cacheDir = dirname($configPath) . '/.digione-edge-cache';
    $cache = $cacheDir . '/' . hash_hmac('sha256', $apiOrigin . "\n" . $clientIp, $secret) . '.json';
    if (!$health && is_file($cache) && filemtime($cache) >= time() - 2) {
        $policy = json_decode((string)@file_get_contents($cache), true);
    }
    if (!is_array($policy)) {
        $timestamp = (string)time();
        $signature = hash_hmac('sha256', $timestamp . "\n" . $clientIp, $secret);
        $url = $apiOrigin . '/api/maintenance/edge-status?' . http_build_query(['ip'=>$clientIp,'ts'=>$timestamp]);
        $context = stream_context_create([
            'http'=>['method'=>'GET','timeout'=>3,'follow_location'=>0,'header'=>"Accept: application/json\r\nX-Developer-Edge-Signature: " . $signature . "\r\n"],
            'ssl'=>['verify_peer'=>true,'verify_peer_name'=>true,'allow_self_signed'=>false]
        ]);
        $result = @file_get_contents($url, false, $context);
        $candidate = $result === false ? null : json_decode($result, true);
        if (is_array($candidate) && isset($candidate['enabled'],$candidate['allowed']) && is_bool($candidate['enabled']) && is_bool($candidate['allowed'])) {
            $policy = $candidate;
            if (!is_dir($cacheDir)) @mkdir($cacheDir, 0700, true);
            if (is_dir($cacheDir) && !is_link($cacheDir)) { @file_put_contents($cache, json_encode($policy), LOCK_EX); @chmod($cache, 0600); }
        }
    }
}
if ($health) {
    header('Content-Type: application/json; charset=utf-8');
    if (!$configured || !is_array($policy)) http_response_code(503);
    echo json_encode(['configured'=>$configured,'backendReachable'=>is_array($policy),'clientIp'=>$clientIp]);
    exit;
}
$path = rawurldecode((string)parse_url($_SERVER['REQUEST_URI'] ?? '/', PHP_URL_PATH));
$path = rtrim($path, '/') ?: '/';
if ($path === '/maintenance-gateway.php') { http_response_code(404); exit; }
if (!in_array($_SERVER['REQUEST_METHOD'] ?? 'GET', ['GET','HEAD'], true)) { http_response_code(405); header('Allow: GET, HEAD'); exit; }
$blocked = !is_array($policy) || $policy['allowed'] !== true;
if ($blocked) {
    http_response_code(503); header('Retry-After: 60'); header('X-Robots-Tag: noindex, nofollow');
    $file = __DIR__ . '/pages/maintenance.html';
} else {
    $map = ['/'=>'index.html','/index'=>'index.html','/index.html'=>'index.html','/rewards'=>'pages/rewards.html','/rewards/wheel'=>'pages/rewards.html'];
    foreach (['profile','profil','balance','bonuses','checkout','support','cart','favorites','forgot-password','reset-password','login','register'] as $route) $map['/'.$route] = 'pages/customer.html';
    foreach (['endirimler','populyar','kateqoriya','xeberler','melumat'] as $route) { $map['/'.$route]='pages/'.$route.'.html'; $map['/'.$route.'.html']='pages/'.$route.'.html'; }
    $redirects=['/daxil-ol'=>'/login','/qeydiyyat'=>'/register','/sebet'=>'/cart','/sebet.html'=>'/cart','/hesab'=>'/profile','/hesab.html'=>'/profile'];
    if (isset($redirects[$path])) { header('Location: '.$redirects[$path], true, 302); exit; }
    $relative = $map[$path] ?? null;
    if (preg_match('~^/product/[a-zA-Z0-9-]+$~D', $path)) $relative = 'pages/product.html';
    if (preg_match('~^/category/[a-zA-Z0-9-]+$~D', $path)) $relative = 'pages/kateqoriya.html';
    if (preg_match('~^/legal(?:/[a-z0-9-]+)?$~D', $path)) $relative = 'pages/legal.html';
    if (!$relative) { http_response_code(404); exit; }
    $file=__DIR__.'/'.$relative;
    $snapshot=$path==='/'?'index':ltrim(preg_replace('~\.html$~','',$path),'/');
    if (preg_match('~^(?:index|product/[a-zA-Z0-9-]+|category/[a-zA-Z0-9-]+|endirimler|populyar|kateqoriya|xeberler|melumat|legal)$~D',$snapshot) && is_file(__DIR__.'/prerender/'.$snapshot.'.html')) $file=__DIR__.'/prerender/'.$snapshot.'.html';
}
if (!is_file($file)) { http_response_code(503); exit; }
header('Content-Type: text/html; charset=utf-8');
$html=(string)file_get_contents($file);
if (!preg_match('~<base\b~i',$html)) $html=preg_replace('~<head>~i','<head><base href="/">',$html,1);
if ($blocked) {
    $message=(string)($policy['message'] ?? 'Sayt müvəqqəti olaraq texniki yoxlamadadır. Bir az sonra yenidən yoxlayın.');
    $html=preg_replace_callback('~(<p\s+data-maintenance-message[^>]*>).*?(</p>)~s',static fn($m)=>$m[1].htmlspecialchars($message,ENT_QUOTES|ENT_SUBSTITUTE,'UTF-8').$m[2],$html);
}
if (($_SERVER['REQUEST_METHOD'] ?? 'GET') !== 'HEAD') echo $html;
