<?php
// F5 Receipt: Administrator, or the Sales Staff who made the sale

require_once __DIR__ . '/helpers/auth.php';

if ($_SERVER['REQUEST_METHOD'] !== 'GET') {
    reply(['error' => 'Method not allowed'], 405);
}

$pdo = getDB();
$user = require_role(['Administrator', 'Sales Staff']);

$sale_id = int_value($_GET['sale_id'] ?? null, 1);
if ($sale_id === null) {
    reply(['error' => 'A valid sale ID is required'], 400);
}

$stmt = $pdo->prepare(
    'SELECT s.sale_id, s.receipt_no, s.sale_date, s.total_amount, s.cashier_id,
            b.branch_name, b.address, u.full_name AS cashier_name
       FROM sales s
       JOIN branches b ON b.branch_id = s.branch_id
       JOIN users u ON u.user_id = s.cashier_id
      WHERE s.sale_id = ?'
);
$stmt->execute([$sale_id]);
$sale = $stmt->fetch();

if (!$sale) {
    reply(['error' => 'Receipt not found'], 404);
}
if ($user['role'] === 'Sales Staff' && (int) $sale['cashier_id'] !== (int) $user['user_id']) {
    reply(['error' => 'You can only view your own receipts'], 403);
}

$items = $pdo->prepare(
    'SELECT p.part_code, p.part_name, si.quantity, si.unit_price,
            (si.quantity * si.unit_price) AS line_total
       FROM sale_items si
       JOIN parts p ON p.part_id = si.part_id
      WHERE si.sale_id = ?
      ORDER BY si.sale_item_id'
);
$items->execute([$sale_id]);
$sale['items'] = $items->fetchAll();

reply(['receipt' => $sale]);