<?php
// Logger helper: writes activity logs and stock movements

// Records who did what, and on which table and record
function log_activity(PDO $pdo, array $user, string $action, string $table, ?int $record_id): void
{
    $stmt = $pdo->prepare(
        'INSERT INTO activity_logs (user_id, action, table_name, record_id)
         VALUES (?, ?, ?, ?)'
    );
    $stmt->execute([(int) $user['user_id'], substr($action, 0, 100), $table, $record_id]);
}

// Changes stock at one branch and records the movement. Returns the movement ID.
// For IN and OUT the movement stores the positive amount. For ADJUST it stores the signed change.
// Must be called inside a transaction.
function change_stock(PDO $pdo, int $branch_id, int $part_id, int $change, string $type, int $user_id, ?int $sale_id = null, ?int $po_id = null): int
{
    $pdo->prepare(
        'INSERT INTO branch_stock (branch_id, part_id) VALUES (?, ?)
         ON DUPLICATE KEY UPDATE quantity_on_hand = quantity_on_hand'
    )->execute([$branch_id, $part_id]);

    $current = $pdo->prepare(
        'SELECT quantity_on_hand FROM branch_stock
          WHERE branch_id = ? AND part_id = ?
          FOR UPDATE'
    );
    $current->execute([$branch_id, $part_id]);

    if ((int) $current->fetchColumn() + $change < 0) {
        throw new InvalidArgumentException('Not enough stock at this branch for one of the parts');
    }

    $pdo->prepare(
        'UPDATE branch_stock SET quantity_on_hand = quantity_on_hand + ?
          WHERE branch_id = ? AND part_id = ?'
    )->execute([$change, $branch_id, $part_id]);

    $stored = $type === 'ADJUST' ? $change : abs($change);
    $move = $pdo->prepare(
        'INSERT INTO stock_movements (part_id, branch_id, moved_by, movement_type, quantity, sale_id, po_id)
         VALUES (?, ?, ?, ?, ?, ?, ?)'
    );
    $move->execute([$part_id, $branch_id, $user_id, $type, $stored, $sale_id, $po_id]);

    return (int) $pdo->lastInsertId();
}