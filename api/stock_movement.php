<?php
// F4 Stock movements: Administrator records and views; Sales Staff see OUT movements (sales) at their branch

require_once __DIR__ . '/helpers/auth.php';

$pdo = getDB();

if ($_SERVER['REQUEST_METHOD'] === 'GET') {
    $user = require_role(['Administrator', 'Sales Staff']);
    $branch_id = scope_branch($user, $_GET['branch_id'] ?? null);
    $part_id = int_value($_GET['part_id'] ?? null, 1);
    $from = date_value($_GET['from'] ?? null) ?? date('Y-m-d', strtotime('-30 days'));
    $to   = date_value($_GET['to'] ?? null) ?? date('Y-m-d');

    if ($user['role'] === 'Sales Staff') {
        $type = 'OUT';
    } else {
        $type = in_array($_GET['type'] ?? '', ['IN', 'OUT', 'ADJUST'], true) ? $_GET['type'] : null;
    }

    $stmt = $pdo->prepare(
        'SELECT m.movement_id, m.moved_at, m.movement_type, m.quantity, m.sale_id, m.po_id,
                p.part_code, p.part_name, b.branch_name, u.full_name AS moved_by_name
           FROM stock_movements m
           JOIN parts p ON p.part_id = m.part_id
           JOIN branches b ON b.branch_id = m.branch_id
           JOIN users u ON u.user_id = m.moved_by
          WHERE DATE(m.moved_at) BETWEEN ? AND ?
            AND (? IS NULL OR m.branch_id = ?)
            AND (? IS NULL OR m.part_id = ?)
            AND (? IS NULL OR m.movement_type = ?)
          ORDER BY m.moved_at DESC, m.movement_id DESC
          LIMIT 500'
    );
    $stmt->execute([$from, $to, $branch_id, $branch_id, $part_id, $part_id, $type, $type]);
    reply(['movements' => $stmt->fetchAll()]);
}

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    reply(['error' => 'Method not allowed'], 405);
}

$user = require_role(['Administrator']);
$data = body();
if (($data['action'] ?? '') !== 'record') {
    reply(['error' => 'Unknown action'], 400);
}

$type = $data['movement_type'] ?? '';
if (!in_array($type, ['IN', 'OUT', 'ADJUST'], true)) {
    reply(['error' => 'Movement type must be IN, OUT, or ADJUST'], 400);
}

$branch_id = scope_branch($user, $data['branch_id'] ?? null, true);

$part_id = int_value($data['part_id'] ?? null, 1);
if ($part_id === null || !row_exists($pdo, 'parts', 'part_id', $part_id)) {
    reply(['error' => 'Part not found'], 400);
}

$qty = int_value($data['quantity'] ?? null, -2147483647);
if ($qty === null || $qty === 0 || ($type !== 'ADJUST' && $qty < 0)) {
    reply(['error' => 'Quantity must be a whole number. IN and OUT need 1 or more. ADJUST can be positive or negative but not 0.'], 400);
}
$change = $type === 'OUT' ? -$qty : $qty;

$pdo->beginTransaction();
try {
    $movement_id = change_stock($pdo, $branch_id, $part_id, $change, $type, (int) $user['user_id']);
    log_activity($pdo, $user, 'stock ' . strtolower($type), 'stock_movements', $movement_id);
    $pdo->commit();
} catch (InvalidArgumentException $e) {
    $pdo->rollBack();
    reply(['error' => $e->getMessage()], 400);
}

reply(['message' => 'Stock updated', 'movement_id' => $movement_id], 201);