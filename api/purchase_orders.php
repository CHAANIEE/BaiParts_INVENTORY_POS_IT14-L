<?php
// F6 Purchase orders: Administrator only

require_once __DIR__ . '/helpers/auth.php';

$pdo = getDB();
$user = require_role(['Administrator']);

if ($_SERVER['REQUEST_METHOD'] === 'GET') {
    $po_id = int_value($_GET['po_id'] ?? null, 1);

    if ($po_id !== null) {
        $stmt = $pdo->prepare(
            'SELECT po.po_id, po.order_date, po.status, po.supplier_id, s.supplier_name,
                    po.branch_id, b.branch_name, u.full_name AS created_by_name
               FROM purchase_orders po
               JOIN suppliers s ON s.supplier_id = po.supplier_id
               JOIN branches b ON b.branch_id = po.branch_id
               JOIN users u ON u.user_id = po.created_by
              WHERE po.po_id = ?'
        );
        $stmt->execute([$po_id]);
        $po = $stmt->fetch();
        if (!$po) {
            reply(['error' => 'Purchase order not found'], 404);
        }

        $items = $pdo->prepare(
            'SELECT pi.part_id, p.part_code, p.part_name, pi.quantity, pi.unit_cost
               FROM purchase_items pi
               JOIN parts p ON p.part_id = pi.part_id
              WHERE pi.po_id = ?
              ORDER BY pi.po_item_id'
        );
        $items->execute([$po_id]);
        $po['items'] = $items->fetchAll();
        reply(['purchase_order' => $po]);
    }

    $branch_id = scope_branch($user, $_GET['branch_id'] ?? null);
    $status = in_array($_GET['status'] ?? '', ['Pending', 'Approved', 'Ordered', 'Received', 'Cancelled'], true)
        ? $_GET['status'] : null;

    $stmt = $pdo->prepare(
        'SELECT po.po_id, po.order_date, po.status, s.supplier_name, b.branch_name,
                (SELECT COUNT(*) FROM purchase_items pi WHERE pi.po_id = po.po_id) AS item_count
           FROM purchase_orders po
           JOIN suppliers s ON s.supplier_id = po.supplier_id
           JOIN branches b ON b.branch_id = po.branch_id
          WHERE (? IS NULL OR po.branch_id = ?)
            AND (? IS NULL OR po.status = ?)
          ORDER BY po.order_date DESC, po.po_id DESC'
    );
    $stmt->execute([$branch_id, $branch_id, $status, $status]);
    reply(['purchase_orders' => $stmt->fetchAll()]);
}

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    reply(['error' => 'Method not allowed'], 405);
}

$data = body();
$action = $data['action'] ?? '';

if ($action === 'create') {
    $supplier_id = int_value($data['supplier_id'] ?? null, 1);
    if ($supplier_id === null || !row_exists($pdo, 'suppliers', 'supplier_id', $supplier_id)) {
        reply(['error' => 'Supplier not found'], 400);
    }
    $branch_id = scope_branch($user, $data['branch_id'] ?? null, true);

    $items = $data['items'] ?? [];
    if (!is_array($items) || count($items) === 0) {
        reply(['error' => 'Add at least one part to the order'], 400);
    }

    $lines = [];
    foreach ($items as $item) {
        $part_id = is_array($item) ? int_value($item['part_id'] ?? null, 1) : null;
        $qty     = is_array($item) ? int_value($item['quantity'] ?? null, 1) : null;
        if ($part_id === null || $qty === null) {
            reply(['error' => 'Each item needs a part and a quantity of 1 or more'], 400);
        }
        $lines[$part_id] = ($lines[$part_id] ?? 0) + $qty;
    }

    // Each part must come from the selected supplier. Unit cost comes from the parts table.
    $part_stmt = $pdo->prepare('SELECT unit_cost, supplier_id FROM parts WHERE part_id = ?');
    $priced = [];
    foreach ($lines as $part_id => $qty) {
        $part_stmt->execute([$part_id]);
        $part = $part_stmt->fetch();
        if (!$part) {
            reply(['error' => 'One of the parts was not found'], 400);
        }
        if ((int) $part['supplier_id'] !== $supplier_id) {
            reply(['error' => 'Every part on the order must come from the selected supplier'], 400);
        }
        $priced[] = ['part_id' => $part_id, 'quantity' => $qty, 'unit_cost' => $part['unit_cost']];
    }

    $pdo->beginTransaction();
    $pdo->prepare(
        'INSERT INTO purchase_orders (supplier_id, branch_id, created_by, order_date)
         VALUES (?, ?, ?, CURDATE())'
    )->execute([$supplier_id, $branch_id, (int) $user['user_id']]);
    $po_id = (int) $pdo->lastInsertId();

    $item_stmt = $pdo->prepare(
        'INSERT INTO purchase_items (po_id, part_id, quantity, unit_cost) VALUES (?, ?, ?, ?)'
    );
    foreach ($priced as $line) {
        $item_stmt->execute([$po_id, $line['part_id'], $line['quantity'], $line['unit_cost']]);
    }

    log_activity($pdo, $user, 'create purchase order', 'purchase_orders', $po_id);
    $pdo->commit();

    reply(['message' => 'Purchase order created', 'po_id' => $po_id], 201);
}

if ($action === 'status') {
    $po_id = int_value($data['po_id'] ?? null, 1);
    $new = $data['status'] ?? '';
    if ($po_id === null) {
        reply(['error' => 'Purchase order ID is required'], 400);
    }

    // Allowed moves: Pending to Approved or Cancelled; Approved to Ordered or Cancelled; Ordered to Received or Cancelled
    $moves = [
        'Pending'  => ['Approved', 'Cancelled'],
        'Approved' => ['Ordered', 'Cancelled'],
        'Ordered'  => ['Received', 'Cancelled'],
    ];

    $pdo->beginTransaction();
    try {
        $stmt = $pdo->prepare('SELECT status, branch_id FROM purchase_orders WHERE po_id = ? FOR UPDATE');
        $stmt->execute([$po_id]);
        $po = $stmt->fetch();
        if (!$po) {
            throw new InvalidArgumentException('Purchase order not found');
        }

        $current = $po['status'];
        if (!in_array($new, $moves[$current] ?? [], true)) {
            throw new InvalidArgumentException("A $current order cannot change to $new");
        }

        $pdo->prepare('UPDATE purchase_orders SET status = ? WHERE po_id = ?')->execute([$new, $po_id]);

        // Stock comes in only when the order is marked Received
        if ($new === 'Received') {
            $lines = $pdo->prepare('SELECT part_id, quantity FROM purchase_items WHERE po_id = ?');
            $lines->execute([$po_id]);
            foreach ($lines->fetchAll() as $line) {
                change_stock(
                    $pdo,
                    (int) $po['branch_id'],
                    (int) $line['part_id'],
                    (int) $line['quantity'],
                    'IN',
                    (int) $user['user_id'],
                    null,
                    $po_id
                );
            }
        }

        log_activity($pdo, $user, 'purchase order ' . strtolower($new), 'purchase_orders', $po_id);
        $pdo->commit();
    } catch (InvalidArgumentException $e) {
        $pdo->rollBack();
        reply(['error' => $e->getMessage()], 400);
    }

    reply(['message' => "Purchase order marked $new"]);
}

reply(['error' => 'Unknown action'], 400);