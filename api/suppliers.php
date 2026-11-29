<?php
// F2 Suppliers: Administrator only

require_once __DIR__ . '/helpers/auth.php';

$pdo = getDB();

if ($_SERVER['REQUEST_METHOD'] === 'GET') {
    require_role(['Administrator']);
    $rows = $pdo->query(
        'SELECT supplier_id, supplier_name, contact_person, contact_no
           FROM suppliers
          ORDER BY supplier_name'
    )->fetchAll();
    reply(['suppliers' => $rows]);
}

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    reply(['error' => 'Method not allowed'], 405);
}

$user = require_role(['Administrator']);
$data = body();
$action = $data['action'] ?? '';

if ($action === 'create') {
    $s = clean_supplier($data);

    $pdo->beginTransaction();
    $pdo->prepare(
        'INSERT INTO suppliers (supplier_name, contact_person, contact_no) VALUES (?, ?, ?)'
    )->execute([$s['name'], $s['person'], $s['contact']]);
    $id = (int) $pdo->lastInsertId();
    log_activity($pdo, $user, 'create supplier', 'suppliers', $id);
    $pdo->commit();

    reply(['message' => 'Supplier added', 'supplier_id' => $id], 201);
}

if ($action === 'update') {
    $s = clean_supplier($data);

    $id = int_value($data['supplier_id'] ?? null, 1);
    if ($id === null || !row_exists($pdo, 'suppliers', 'supplier_id', $id)) {
        reply(['error' => 'Supplier not found'], 404);
    }

    $pdo->beginTransaction();
    $pdo->prepare(
        'UPDATE suppliers SET supplier_name = ?, contact_person = ?, contact_no = ?
          WHERE supplier_id = ?'
    )->execute([$s['name'], $s['person'], $s['contact'], $id]);
    log_activity($pdo, $user, 'update supplier', 'suppliers', $id);
    $pdo->commit();

    reply(['message' => 'Supplier updated']);
}

if ($action === 'delete') {
    $id = int_value($data['supplier_id'] ?? null, 1);
    if ($id === null || !row_exists($pdo, 'suppliers', 'supplier_id', $id)) {
        reply(['error' => 'Supplier not found'], 404);
    }

    $used = $pdo->prepare(
        'SELECT (SELECT COUNT(*) FROM parts WHERE supplier_id = ?)
              + (SELECT COUNT(*) FROM purchase_orders WHERE supplier_id = ?)'
    );
    $used->execute([$id, $id]);
    if ((int) $used->fetchColumn() > 0) {
        reply(['error' => 'This supplier has parts or purchase orders and cannot be deleted'], 409);
    }

    $pdo->beginTransaction();
    $pdo->prepare('DELETE FROM suppliers WHERE supplier_id = ?')->execute([$id]);
    log_activity($pdo, $user, 'delete supplier', 'suppliers', $id);
    $pdo->commit();

    reply(['message' => 'Supplier deleted']);
}

reply(['error' => 'Unknown action'], 400);

function clean_supplier(array $d): array
{
    $name    = text_value($d['supplier_name'] ?? '', 150);
    $person  = text_value($d['contact_person'] ?? '', 100);
    $contact = text_value($d['contact_no'] ?? '', 30);

    if ($name === false || $name === '' || $person === false || $contact === false) {
        reply(['error' => 'Supplier name is required, and each field must be within its length limit'], 400);
    }

    return [
        'name'    => $name,
        'person'  => $person === '' ? null : $person,
        'contact' => $contact === '' ? null : $contact,
    ];
}