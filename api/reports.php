<?php
// F8 Reports: Administrator only. Use format=csv for a file download.
// PDF export needs Dompdf from Composer, which this version does not use.

require_once __DIR__ . '/helpers/auth.php';

if ($_SERVER['REQUEST_METHOD'] !== 'GET') {
    reply(['error' => 'Method not allowed'], 405);
}

$pdo = getDB();
$user = require_role(['Administrator']);

$type = $_GET['type'] ?? '';
if (!in_array($type, ['sales', 'stock'], true)) {
    reply(['error' => 'Report type must be sales or stock'], 400);
}

$branch_id   = scope_branch($user, $_GET['branch_id'] ?? null);
$category_id = int_value($_GET['category_id'] ?? null, 1);
$from = date_value($_GET['from'] ?? null) ?? date('Y-m-d', strtotime('-30 days'));
$to   = date_value($_GET['to'] ?? null) ?? date('Y-m-d');
$format = $_GET['format'] ?? 'json';

if ($type === 'sales') {
    $sql = 'SELECT s.receipt_no, s.sale_date, b.branch_name, u.full_name AS cashier,
                   p.part_code, p.part_name, c.category_name,
                   si.quantity, si.unit_price, (si.quantity * si.unit_price) AS line_total
              FROM sale_items si
              JOIN sales s ON s.sale_id = si.sale_id
              JOIN branches b ON b.branch_id = s.branch_id
              JOIN users u ON u.user_id = s.cashier_id
              JOIN parts p ON p.part_id = si.part_id
              JOIN categories c ON c.category_id = p.category_id
             WHERE DATE(s.sale_date) BETWEEN ? AND ?
               AND (? IS NULL OR s.branch_id = ?)
               AND (? IS NULL OR p.category_id = ?)
             ORDER BY s.sale_date, s.receipt_no';
    $params = [$from, $to, $branch_id, $branch_id, $category_id, $category_id];
} else {
    // Stock is a snapshot of today, so the date range does not apply
    $sql = 'SELECT b.branch_name, p.part_code, p.part_name, c.category_name,
                   bs.quantity_on_hand, bs.reorder_level, p.unit_cost,
                   (bs.quantity_on_hand * p.unit_cost) AS stock_value
              FROM branch_stock bs
              JOIN branches b ON b.branch_id = bs.branch_id
              JOIN parts p ON p.part_id = bs.part_id
              JOIN categories c ON c.category_id = p.category_id
             WHERE (? IS NULL OR bs.branch_id = ?)
               AND (? IS NULL OR p.category_id = ?)
             ORDER BY b.branch_name, p.part_name';
    $params = [$branch_id, $branch_id, $category_id, $category_id];
}

$stmt = $pdo->prepare($sql);
$stmt->execute($params);
$rows = $stmt->fetchAll();

if ($format === 'csv') {
    header('Content-Type: text/csv; charset=utf-8');
    header('Content-Disposition: attachment; filename="baiparts-' . $type . '-report.csv"');
    $out = fopen('php://output', 'w');
    if (count($rows) > 0) {
        fputcsv($out, array_keys($rows[0]));
    }
    foreach ($rows as $row) {
        fputcsv($out, $row);
    }
    fclose($out);
    exit;
}

reply(['rows' => $rows]);