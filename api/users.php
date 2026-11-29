<?php
// F9 Users and roles: Administrator only

require_once __DIR__ . '/helpers/auth.php';

$pdo = getDB();
$user = require_role(['Administrator']);
$self = (int) $user['user_id'];

if ($_SERVER['REQUEST_METHOD'] === 'GET') {
    $rows = $pdo->query(
        'SELECT u.user_id, u.username, u.full_name, u.role, u.branch_id,
                b.branch_name, u.created_at
           FROM users u
           LEFT JOIN branches b ON b.branch_id = u.branch_id
          ORDER BY u.full_name'
    )->fetchAll();
    reply(['users' => $rows]);
}

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    reply(['error' => 'Method not allowed'], 405);
}

$data = body();
$action = $data['action'] ?? '';

if ($action === 'create') {
    $u = clean_user($pdo, $data, true);

    $pdo->beginTransaction();
    try {
        $pdo->prepare(
            'INSERT INTO users (branch_id, username, password_hash, full_name, role)
             VALUES (?, ?, ?, ?, ?)'
        )->execute([
            $u['branch_id'], $u['username'], password_hash($u['password'], PASSWORD_DEFAULT),
            $u['full_name'], $u['role'],
        ]);
        $id = (int) $pdo->lastInsertId();
        log_activity($pdo, $user, 'create user', 'users', $id);
        $pdo->commit();
    } catch (PDOException $e) {
        $pdo->rollBack();
        if ($e->getCode() === '23000') {
            reply(['error' => 'Username already exists'], 409);
        }
        throw $e;
    }

    reply(['message' => 'User added', 'user_id' => $id], 201);
}

if ($action === 'update') {
    $id = int_value($data['user_id'] ?? null, 1);
    if ($id === null || !row_exists($pdo, 'users', 'user_id', $id)) {
        reply(['error' => 'User not found'], 404);
    }
    $u = clean_user($pdo, $data, false);
    if ($id === $self && $u['role'] !== 'Administrator') {
        reply(['error' => 'You cannot remove your own Administrator role'], 400);
    }

    $pdo->beginTransaction();
    try {
        $pdo->prepare(
            'UPDATE users SET username = ?, full_name = ?, role = ?, branch_id = ?
              WHERE user_id = ?'
        )->execute([$u['username'], $u['full_name'], $u['role'], $u['branch_id'], $id]);

        if ($u['password'] !== '') {
            $pdo->prepare('UPDATE users SET password_hash = ? WHERE user_id = ?')
                ->execute([password_hash($u['password'], PASSWORD_DEFAULT), $id]);
        }

        log_activity($pdo, $user, 'update user', 'users', $id);
        $pdo->commit();
    } catch (PDOException $e) {
        $pdo->rollBack();
        if ($e->getCode() === '23000') {
            reply(['error' => 'Username already exists'], 409);
        }
        throw $e;
    }

    reply(['message' => 'User updated']);
}

if ($action === 'delete') {
    $id = int_value($data['user_id'] ?? null, 1);
    if ($id === null || !row_exists($pdo, 'users', 'user_id', $id)) {
        reply(['error' => 'User not found'], 404);
    }
    if ($id === $self) {
        reply(['error' => 'You cannot delete your own account'], 400);
    }

    $used = $pdo->prepare(
        'SELECT (SELECT COUNT(*) FROM activity_logs WHERE user_id = ?)
              + (SELECT COUNT(*) FROM sales WHERE cashier_id = ?)
              + (SELECT COUNT(*) FROM stock_movements WHERE moved_by = ?)
              + (SELECT COUNT(*) FROM purchase_orders WHERE created_by = ?)'
    );
    $used->execute([$id, $id, $id, $id]);
    if ((int) $used->fetchColumn() > 0) {
        reply(['error' => 'This account has recorded activity and cannot be deleted'], 409);
    }

    $pdo->beginTransaction();
    $pdo->prepare('DELETE FROM users WHERE user_id = ?')->execute([$id]);
    log_activity($pdo, $user, 'delete user', 'users', $id);
    $pdo->commit();

    reply(['message' => 'User deleted']);
}

reply(['error' => 'Unknown action'], 400);

function clean_user(PDO $pdo, array $d, bool $need_password): array
{
    $username  = text_value($d['username'] ?? '', 50);
    $full_name = text_value($d['full_name'] ?? '', 150);
    $role      = $d['role'] ?? '';
    $password  = is_string($d['password'] ?? null) ? $d['password'] : '';

    if ($username === false || $username === '' || $full_name === false || $full_name === '') {
        reply(['error' => 'Username and full name are required'], 400);
    }
    if (!in_array($role, ['Administrator', 'Sales Staff', 'Mechanic'], true)) {
        reply(['error' => 'Role must be Administrator, Sales Staff, or Mechanic'], 400);
    }
    if (($need_password || $password !== '') && strlen($password) < 8) {
        reply(['error' => 'Password must be at least 8 characters'], 400);
    }

    // Administrator sees both branches; Sales Staff and Mechanic belong to one branch
    $branch_id = null;
    if ($role !== 'Administrator') {
        $branch_id = int_value($d['branch_id'] ?? null, 1);
        if ($branch_id === null || !row_exists($pdo, 'branches', 'branch_id', $branch_id)) {
            reply(['error' => 'Sales Staff and Mechanic accounts need a valid branch'], 400);
        }
    }

    return [
        'username'  => $username,
        'full_name' => $full_name,
        'role'      => $role,
        'branch_id' => $branch_id,
        'password'  => $password,
    ];
}