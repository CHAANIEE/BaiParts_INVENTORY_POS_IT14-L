<?php
// Parts categories: any signed-in user can view; Administrator manages

require_once __DIR__ . '/helpers/auth.php';

$pdo = getDB();

if ($_SERVER['REQUEST_METHOD'] === 'GET') {
    require_login();
    $rows = $pdo->query('SELECT category_id, category_name FROM categories ORDER BY category_name')->fetchAll();
    reply(['categories' => $rows]);
}

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    reply(['error' => 'Method not allowed'], 405);
}

$user = require_role(['Administrator']);
$data = body();
$action = $data['action'] ?? '';

if ($action === 'create' || $action === 'update') {
    $name = text_value($data['category_name'] ?? '', 100);
    if ($name === false || $name === '') {
        reply(['error' => 'Category name is required (100 characters or fewer)'], 400);
    }

    $id = null;
    if ($action === 'update') {
        $id = int_value($data['category_id'] ?? null, 1);
        if ($id === null || !row_exists($pdo, 'categories', 'category_id', $id)) {
            reply(['error' => 'Category not found'], 404);
        }
    }

    $pdo->beginTransaction();
    try {
        if ($action === 'create') {
            $pdo->prepare('INSERT INTO categories (category_name) VALUES (?)')->execute([$name]);
            $id = (int) $pdo->lastInsertId();
        } else {
            $pdo->prepare('UPDATE categories SET category_name = ? WHERE category_id = ?')->execute([$name, $id]);
        }
        log_activity($pdo, $user, $action . ' category', 'categories', $id);
        $pdo->commit();
    } catch (PDOException $e) {
        $pdo->rollBack();
        if ($e->getCode() === '23000') {
            reply(['error' => 'A category with this name already exists'], 409);
        }
        throw $e;
    }

    reply(
        ['message' => $action === 'create' ? 'Category added' : 'Category updated'],
        $action === 'create' ? 201 : 200
    );
}

if ($action === 'delete') {
    $id = int_value($data['category_id'] ?? null, 1);
    if ($id === null || !row_exists($pdo, 'categories', 'category_id', $id)) {
        reply(['error' => 'Category not found'], 404);
    }

    $used = $pdo->prepare('SELECT COUNT(*) FROM parts WHERE category_id = ?');
    $used->execute([$id]);
    if ((int) $used->fetchColumn() > 0) {
        reply(['error' => 'This category has parts and cannot be deleted'], 409);
    }

    $pdo->beginTransaction();
    $pdo->prepare('DELETE FROM categories WHERE category_id = ?')->execute([$id]);
    log_activity($pdo, $user, 'delete category', 'categories', $id);
    $pdo->commit();
    reply(['message' => 'Category deleted']);
}

reply(['error' => 'Unknown action'], 400);