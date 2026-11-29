<?php
// Branches: any signed-in user can view; Administrator manages

require_once __DIR__ . '/helpers/auth.php';

$pdo = getDB();

if ($_SERVER['REQUEST_METHOD'] === 'GET') {
    require_login();
    $rows = $pdo->query('SELECT branch_id, branch_name, address FROM branches ORDER BY branch_name')->fetchAll();
    reply(['branches' => $rows]);
}

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    reply(['error' => 'Method not allowed'], 405);
}

$user = require_role(['Administrator']);
$data = body();
$action = $data['action'] ?? '';

if ($action === 'create' || $action === 'update') {
    $name = text_value($data['branch_name'] ?? '', 100);
    $address = text_value($data['address'] ?? '', 255);
    if ($name === false || $name === '' || $address === false) {
        reply(['error' => 'Branch name is required (100 characters or fewer). The address can be up to 255 characters.'], 400);
    }
    $address = $address === '' ? null : $address;

    $id = null;
    if ($action === 'update') {
        $id = int_value($data['branch_id'] ?? null, 1);
        if ($id === null || !row_exists($pdo, 'branches', 'branch_id', $id)) {
            reply(['error' => 'Branch not found'], 404);
        }
    }

    $pdo->beginTransaction();

    if ($action === 'create') {
        $pdo->prepare('INSERT INTO branches (branch_name, address) VALUES (?, ?)')->execute([$name, $address]);
        $id = (int) $pdo->lastInsertId();

        // The new branch gets a zero stock row for every existing part
        $pdo->prepare(
            'INSERT INTO branch_stock (branch_id, part_id, quantity_on_hand, reorder_level)
             SELECT ?, part_id, 0, 0 FROM parts'
        )->execute([$id]);

        log_activity($pdo, $user, 'create branch', 'branches', $id);
        $pdo->commit();
        reply(['message' => 'Branch added', 'branch_id' => $id], 201);
    }

    $pdo->prepare('UPDATE branches SET branch_name = ?, address = ? WHERE branch_id = ?')
        ->execute([$name, $address, $id]);
    log_activity($pdo, $user, 'update branch', 'branches', $id);
    $pdo->commit();
    reply(['message' => 'Branch updated']);
}

reply(['error' => 'Unknown action'], 400);