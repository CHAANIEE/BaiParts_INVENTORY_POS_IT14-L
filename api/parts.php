<?php
// F1 Parts catalog: Administrator edits; Mechanic views

require_once __DIR__ . '/helpers/auth.php';

$pdo = getDB();

if ($_SERVER['REQUEST_METHOD'] === 'GET') {
    $user = require_role(['Administrator', 'Mechanic']);
    $branch_id = scope_branch($user, $_GET['branch_id'] ?? null, true);
    $like = '%' . trim((string) ($_GET['search'] ?? '')) . '%';

    $stmt = $pdo->prepare(
        'SELECT p.part_id, p.part_code, p.part_name, p.brand,
                p.category_id, c.category_name,
                p.supplier_id, s.supplier_name,
                p.unit_cost, p.selling_price,
                bs.quantity_on_hand, bs.reorder_level
           FROM parts p
           JOIN categories c ON c.category_id = p.category_id
           JOIN suppliers s ON s.supplier_id = p.supplier_id
           LEFT JOIN branch_stock bs ON bs.part_id = p.part_id AND bs.branch_id = ?
          WHERE (p.part_code LIKE ? OR p.part_name LIKE ? OR p.brand LIKE ?)
          ORDER BY p.part_name'
    );
    $stmt->execute([$branch_id, $like, $like, $like]);
    reply(['parts' => $stmt->fetchAll()]);
}

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    reply(['error' => 'Method not allowed'], 405);
}

$user = require_role(['Administrator']);
$data = body();
$action = $data['action'] ?? '';

if ($action === 'create') {
    $p = clean_part($pdo, $data);
    $reorder = int_value($data['reorder_level'] ?? 0);
    if ($reorder === null) {
        reply(['error' => 'Reorder level must be a whole number, 0 or more'], 400);
    }

    $pdo->beginTransaction();
    try {
        $pdo->prepare(
            'INSERT INTO parts (category_id, supplier_id, part_code, part_name, brand, unit_cost, selling_price)
             VALUES (?, ?, ?, ?, ?, ?, ?)'
        )->execute([
            $p['category_id'], $p['supplier_id'], $p['part_code'], $p['part_name'],
            $p['brand'], $p['unit_cost'], $p['selling_price'],
        ]);
        $part_id = (int) $pdo->lastInsertId();

        // Every branch gets a stock row for the new part, starting at zero
        $pdo->prepare(
            'INSERT INTO branch_stock (branch_id, part_id, quantity_on_hand, reorder_level)
             SELECT branch_id, ?, 0, ? FROM branches'
        )->execute([$part_id, $reorder]);

        log_activity($pdo, $user, 'create part', 'parts', $part_id);
        $pdo->commit();
    } catch (PDOException $e) {
        $pdo->rollBack();
        if ($e->getCode() === '23000') {
            reply(['error' => 'Part code already exists'], 409);
        }
        throw $e;
    }

    reply(['message' => 'Part added', 'part_id' => $part_id], 201);
}

if ($action === 'update') {
    $id = int_value($data['part_id'] ?? null, 1);
    if ($id === null || !row_exists($pdo, 'parts', 'part_id', $id)) {
        reply(['error' => 'Part not found'], 404);
    }
    $p = clean_part($pdo, $data);

    // Reorder level is set per branch, so branch_id is required when it is sent
    $reorder_given = array_key_exists('reorder_level', $data);
    $reorder = null;
    $branch_id = null;
    if ($reorder_given) {
        $reorder = int_value($data['reorder_level'], 0);
        if ($reorder === null) {
            reply(['error' => 'Reorder level must be a whole number, 0 or more'], 400);
        }
        $branch_id = scope_branch($user, $data['branch_id'] ?? null, true);
    }

    $pdo->beginTransaction();
    try {
        $pdo->prepare(
            'UPDATE parts
                SET category_id = ?, supplier_id = ?, part_code = ?, part_name = ?,
                    brand = ?, unit_cost = ?, selling_price = ?
              WHERE part_id = ?'
        )->execute([
            $p['category_id'], $p['supplier_id'], $p['part_code'], $p['part_name'],
            $p['brand'], $p['unit_cost'], $p['selling_price'], $id,
        ]);

        if ($reorder_given) {
            $pdo->prepare(
                'INSERT INTO branch_stock (branch_id, part_id, quantity_on_hand, reorder_level)
                 VALUES (?, ?, 0, ?)
                 ON DUPLICATE KEY UPDATE reorder_level = VALUES(reorder_level)'
            )->execute([$branch_id, $id, $reorder]);
        }

        log_activity($pdo, $user, 'update part', 'parts', $id);
        $pdo->commit();
    } catch (PDOException $e) {
        $pdo->rollBack();
        if ($e->getCode() === '23000') {
            reply(['error' => 'Part code already exists'], 409);
        }
        throw $e;
    }

    reply(['message' => 'Part updated']);
}

if ($action === 'delete') {
    $id = int_value($data['part_id'] ?? null, 1);
    if ($id === null || !row_exists($pdo, 'parts', 'part_id', $id)) {
        reply(['error' => 'Part not found'], 404);
    }

    $used = $pdo->prepare(
        'SELECT (SELECT COUNT(*) FROM sale_items WHERE part_id = ?)
              + (SELECT COUNT(*) FROM purchase_items WHERE part_id = ?)
              + (SELECT COUNT(*) FROM stock_movements WHERE part_id = ?)'
    );
    $used->execute([$id, $id, $id]);
    if ((int) $used->fetchColumn() > 0) {
        reply(['error' => 'This part has sales, purchases, or stock history and cannot be deleted'], 409);
    }

    $pdo->beginTransaction();
    $pdo->prepare('DELETE FROM branch_stock WHERE part_id = ?')->execute([$id]);
    $pdo->prepare('DELETE FROM parts WHERE part_id = ?')->execute([$id]);
    log_activity($pdo, $user, 'delete part', 'parts', $id);
    $pdo->commit();

    reply(['message' => 'Part deleted']);
}

reply(['error' => 'Unknown action'], 400);

function clean_part(PDO $pdo, array $d): array
{
    $code  = text_value($d['part_code'] ?? '', 50);
    $name  = text_value($d['part_name'] ?? '', 150);
    $brand = text_value($d['brand'] ?? '', 100);
    $cat   = int_value($d['category_id'] ?? null, 1);
    $sup   = int_value($d['supplier_id'] ?? null, 1);
    $cost  = money_value($d['unit_cost'] ?? null);
    $price = money_value($d['selling_price'] ?? null);

    if ($code === false || $code === '' || $name === false || $name === ''
        || $brand === false || $cat === null || $sup === null
        || $cost === null || $price === null) {
        reply(['error' => 'Check part code, name, category, supplier, cost, and price. Costs and prices cannot be negative, and text fields have length limits.'], 400);
    }
    if (!row_exists($pdo, 'categories', 'category_id', $cat)) {
        reply(['error' => 'Category not found'], 400);
    }
    if (!row_exists($pdo, 'suppliers', 'supplier_id', $sup)) {
        reply(['error' => 'Supplier not found'], 400);
    }

    return [
        'part_code'     => $code,
        'part_name'     => $name,
        'brand'         => $brand === '' ? null : $brand,
        'category_id'   => $cat,
        'supplier_id'   => $sup,
        'unit_cost'     => $cost,
        'selling_price' => $price,
    ];
}