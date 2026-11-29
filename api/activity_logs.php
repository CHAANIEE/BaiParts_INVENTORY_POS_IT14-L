<?php
// F10 Activity log: Administrator only, read only

require_once __DIR__ . '/helpers/auth.php';

if ($_SERVER['REQUEST_METHOD'] !== 'GET') {
    reply(['error' => 'Method not allowed'], 405);
}

$pdo = getDB();
require_role(['Administrator']);

$limit   = min(max((int) ($_GET['limit'] ?? 100), 1), 500);
$offset  = max((int) ($_GET['offset'] ?? 0), 0);
$from    = date_value($_GET['from'] ?? null) ?? date('Y-m-d', strtotime('-30 days'));
$to      = date_value($_GET['to'] ?? null) ?? date('Y-m-d');
$user_id = int_value($_GET['user_id'] ?? null, 1);
$table   = trim((string) ($_GET['table'] ?? ''));
$table   = $table === '' ? null : substr($table, 0, 100);

$sql = 'SELECT l.log_id, l.created_at, u.username, l.action, l.table_name, l.record_id
          FROM activity_logs l
          JOIN users u ON u.user_id = l.user_id
         WHERE DATE(l.created_at) BETWEEN ? AND ?
           AND (? IS NULL OR l.user_id = ?)
           AND (? IS NULL OR l.table_name = ?)
         ORDER BY l.created_at DESC, l.log_id DESC
         LIMIT ' . $limit . ' OFFSET ' . $offset;

$stmt = $pdo->prepare($sql);
$stmt->execute([$from, $to, $user_id, $user_id, $table, $table]);
reply(['logs' => $stmt->fetchAll(), 'limit' => $limit, 'offset' => $offset]);