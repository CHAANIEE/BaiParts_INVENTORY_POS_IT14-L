<?php
// F5 Point of sale and sales history: Administrator and Sales Staff

require_once __DIR__ . '/helpers/auth.php';

$pdo = getDB();

if ($_SERVER['REQUEST_METHOD'] === 'GET') {
    $user = require_role(['Administrator', 'Sales Staff']);

    if (($_GET['mode'] ?? 'history') === 'parts') {
        // Part search for the point of sale, with stock at the chosen branch
        $branch_id = scope_branch($user, $_GET['branch_id'] ?? null, true);
        $like = '%' . trim((string) ($_GET['search'] ?? '')) . '%';

        $stmt = $pdo->prepare(
            'SELECT p.part_id, p.part_code, p.part_name, p.brand, p.selling_price, bs.quantity_on_hand
               FROM parts p
               JOIN branch_stock bs ON bs.part_id = p.part_id AND bs.branch_id = ?
              WHERE (p.part_code LIKE ? OR p.part_name LIKE ? OR p.brand LIKE ?)
              ORDER BY p.part_name
              LIMIT 30'
        );
        $stmt->execute([$branch_id, $like, $like, $like]);
        reply(['parts' => $stmt->fetchAll()]);
    }

    // Sales history. Sales Staff see only their own sales.
    $branch_id = scope_branch($user, $_GET['branch_id'] ?? null);
    $from = date_value($_GET['from'] ?? null) ?? date('Y-m-d');
    $to   = date_value($_GET['to'] ?? null) ?? date('Y-m-d');

    $where = 'DATE(s.sale_date) BETWEEN ? AND ? AND (? IS NULL OR s.branch_id = ?)';
    $params = [$from, $to, $branch_id, $branch_id];
    if ($user['role'] === 'Sales Staff') {
        $where .= ' AND s.cashier_id = ?';
        $params[] = (int) $user['user_id'];
    }

    $stmt = $pdo->prepare(
        "SELECT s.sale_id, s.receipt_no, s.sale_date, s.total_amount,
                b.branch_name, u.full_name AS cashier_name
           FROM sales s
           JOIN branches b ON b.branch_id = s.branch_id
           JOIN users u ON u.user_id = s.cashier_id
          WHERE $where
          ORDER BY s.sale_date DESC, s.sale_id DESC"
    );
    $stmt->execute($params);
    reply(['sales' => $stmt->fetchAll()]);
}

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    reply(['error' => 'Method not allowed'], 405);
}

$user = require_role(['Administrator', 'Sales Staff']);
$data = body();
if (($data['action'] ?? '') !== 'create') {
    reply(['error' => 'Unknown action'], 400);
}

$branch_id = scope_branch($user, $data['branch_id'] ?? null, true);

$items = $data['items'] ?? [];
if (!is_array($items) || count($items) === 0) {
    reply(['error' => 'Add at least one part to the sale'], 400);
}

// Combine repeated parts into one line each
$lines = [];
foreach ($items as $item) {
    $part_id = is_array($item) ? int_value($item['part_id'] ?? null, 1) : null;
    $qty     = is_array($item) ? int_value($item['quantity'] ?? null, 1) : null;
    if ($part_id === null || $qty === null) {
        reply(['error' => 'Each item needs a part and a quantity of 1 or more'], 400);
    }
    $lines[$part_id] = ($lines[$part_id] ?? 0) + $qty;
}

$pdo->beginTransaction();
try {
    // Lock the branch row so sales at this branch are handled one at a time
    $pdo->prepare('SELECT branch_id FROM branches WHERE branch_id = ? FOR UPDATE')->execute([$branch_id]);

    // Prices come from the parts table, never from the browser
    $price_stmt = $pdo->prepare('SELECT selling_price FROM parts WHERE part_id = ?');
    $priced = [];
    $total = 0.0;
    foreach ($lines as $part_id => $qty) {
        $price_stmt->execute([$part_id]);
        $price = $price_stmt->fetchColumn();
        if ($price === false) {
            throw new InvalidArgumentException('One of the parts was not found');
        }
        $priced[] = ['part_id' => $part_id, 'quantity' => $qty, 'unit_price' => (float) $price];
        $total += $qty * (float) $price;
    }

    $seq = $pdo->prepare(
        "SELECT COUNT(*) + 1 AS seq, DATE_FORMAT(CURDATE(), '%Y%m%d') AS day
           FROM sales
          WHERE branch_id = ? AND DATE(sale_date) = CURDATE()"
    );
    $seq->execute([$branch_id]);
    $n = $seq->fetch();
    $receipt_no = 'R-' . $branch_id . '-' . $n['day'] . '-' . str_pad((string) $n['seq'], 4, '0', STR_PAD_LEFT);

    $pdo->prepare(
        'INSERT INTO sales (cashier_id, branch_id, receipt_no, total_amount) VALUES (?, ?, ?, ?)'
    )->execute([(int) $user['user_id'], $branch_id, $receipt_no, round($total, 2)]);
    $sale_id = (int) $pdo->lastInsertId();

    $item_stmt = $pdo->prepare(
        'INSERT INTO sale_items (sale_id, part_id, quantity, unit_price) VALUES (?, ?, ?, ?)'
    );
    foreach ($priced as $line) {
        $item_stmt->execute([$sale_id, $line['part_id'], $line['quantity'], $line['unit_price']]);
        change_stock($pdo, $branch_id, $line['part_id'], -$line['quantity'], 'OUT', (int) $user['user_id'], $sale_id);
    }

    log_activity($pdo, $user, 'create sale', 'sales', $sale_id);
    $pdo->commit();
} catch (InvalidArgumentException $e) {
    $pdo->rollBack();
    reply(['error' => $e->getMessage()], 400);
} catch (PDOException $e) {
    $pdo->rollBack();
    if ($e->getCode() === '23000') {
        reply(['error' => 'The sale could not be saved. Please try again.'], 409);
    }
    throw $e;
}

reply([
    'message'    => 'Sale recorded',
    'sale_id'    => $sale_id,
    'receipt_no' => $receipt_no,
    'total'      => round($total, 2),
], 201);