<?php
// F3 Low-stock alerts: Administrator and Mechanic

require_once __DIR__ . '/helpers/auth.php';

if ($_SERVER['REQUEST_METHOD'] !== 'GET') {
    reply(['error' => 'Method not allowed'], 405);
}

$pdo = getDB();
$user = require_role(['Administrator', 'Mechanic']);
$branch_id = scope_branch($user, $_GET['branch_id'] ?? null);

// Suggested quantity = reorder level + last 30 days of sales at that branch - stock on hand
$stmt = $pdo->prepare(
    'SELECT p.part_id, p.part_code, p.part_name, b.branch_id, b.branch_name,
            bs.quantity_on_hand, bs.reorder_level,
            GREATEST(
                bs.reorder_level
                + (SELECT COALESCE(SUM(si.quantity), 0)
                     FROM sale_items si
                     JOIN sales s ON s.sale_id = si.sale_id
                    WHERE si.part_id = p.part_id
                      AND s.branch_id = bs.branch_id
                      AND s.sale_date >= NOW() - INTERVAL 30 DAY)
                - bs.quantity_on_hand,
                0) AS suggested_qty
       FROM branch_stock bs
       JOIN parts p ON p.part_id = bs.part_id
       JOIN branches b ON b.branch_id = bs.branch_id
      WHERE bs.reorder_level > 0
        AND bs.quantity_on_hand <= bs.reorder_level
        AND (? IS NULL OR bs.branch_id = ?)
      ORDER BY b.branch_name, p.part_name'
);
$stmt->execute([$branch_id, $branch_id]);
reply(['alerts' => $stmt->fetchAll()]);