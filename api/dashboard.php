<?php
// F3 and F7 Dashboard: Administrator sees totals and charts; Sales Staff see their own sales; Mechanic sees low stock

require_once __DIR__ . '/helpers/auth.php';

if ($_SERVER['REQUEST_METHOD'] !== 'GET') {
    reply(['error' => 'Method not allowed'], 405);
}

$pdo = getDB();
$user = require_role(['Administrator', 'Sales Staff', 'Mechanic']);
$branch_id = scope_branch($user, $_GET['branch_id'] ?? null);

if ($user['role'] === 'Sales Staff') {
    $mine = $pdo->prepare(
        'SELECT COUNT(*) AS receipts, COALESCE(SUM(total_amount), 0) AS total
           FROM sales
          WHERE cashier_id = ? AND DATE(sale_date) = CURDATE()'
    );
    $mine->execute([(int) $user['user_id']]);
    reply(['my_today' => $mine->fetch()]);
}

if ($user['role'] === 'Mechanic') {
    reply(['low_stock' => low_stock_rows($pdo, $branch_id, 20)]);
}

// Administrator
$filter = [$branch_id, $branch_id];

$today = $pdo->prepare(
    'SELECT COUNT(*) AS receipts, COALESCE(SUM(total_amount), 0) AS total
       FROM sales
      WHERE DATE(sale_date) = CURDATE() AND (? IS NULL OR branch_id = ?)'
);
$today->execute($filter);

$value = $pdo->prepare(
    'SELECT COALESCE(SUM(bs.quantity_on_hand * p.unit_cost), 0)
       FROM branch_stock bs
       JOIN parts p ON p.part_id = bs.part_id
      WHERE (? IS NULL OR bs.branch_id = ?)'
);
$value->execute($filter);

$alerts = $pdo->prepare(
    'SELECT COUNT(*)
       FROM branch_stock bs
      WHERE bs.reorder_level > 0
        AND bs.quantity_on_hand <= bs.reorder_level
        AND (? IS NULL OR bs.branch_id = ?)'
);
$alerts->execute($filter);

$by_day = $pdo->prepare(
    'SELECT DATE(s.sale_date) AS day, b.branch_name, SUM(s.total_amount) AS total
       FROM sales s
       JOIN branches b ON b.branch_id = s.branch_id
      WHERE s.sale_date >= CURDATE() - INTERVAL 6 DAY
        AND (? IS NULL OR s.branch_id = ?)
      GROUP BY DATE(s.sale_date), b.branch_name
      ORDER BY day, b.branch_name'
);
$by_day->execute($filter);

$top = $pdo->prepare(
    'SELECT p.part_name, SUM(si.quantity) AS sold
       FROM sale_items si
       JOIN sales s ON s.sale_id = si.sale_id
       JOIN parts p ON p.part_id = si.part_id
      WHERE s.sale_date >= NOW() - INTERVAL 30 DAY
        AND (? IS NULL OR s.branch_id = ?)
      GROUP BY p.part_id, p.part_name
      ORDER BY sold DESC
      LIMIT 5'
);
$top->execute($filter);

reply([
    'today'           => $today->fetch(),
    'stock_value'     => $value->fetchColumn(),
    'low_stock_count' => (int) $alerts->fetchColumn(),
    'sales_by_day'    => $by_day->fetchAll(),
    'top_parts'       => $top->fetchAll(),
    'low_stock'       => low_stock_rows($pdo, $branch_id, 5),
]);

function low_stock_rows(PDO $pdo, ?int $branch_id, int $limit): array
{
    $sql = 'SELECT p.part_code, p.part_name, b.branch_name, bs.quantity_on_hand, bs.reorder_level
              FROM branch_stock bs
              JOIN parts p ON p.part_id = bs.part_id
              JOIN branches b ON b.branch_id = bs.branch_id
             WHERE bs.reorder_level > 0
               AND bs.quantity_on_hand <= bs.reorder_level
               AND (? IS NULL OR bs.branch_id = ?)
             ORDER BY b.branch_name, p.part_name
             LIMIT ' . (int) $limit;

    $stmt = $pdo->prepare($sql);
    $stmt->execute([$branch_id, $branch_id]);
    return $stmt->fetchAll();
}