<?php
// Auth helper: sign-in check, role check, and branch scope for protected endpoints

require_once __DIR__ . '/response.php';
require_once __DIR__ . '/validator.php';
require_once __DIR__ . '/logger.php';
require_once __DIR__ . '/../config/db.php';

// Stops the request unless a user is signed in, and returns that user
function require_login(): array
{
    if (empty($_SESSION['user_id'])) {
        reply(['error' => 'Not signed in'], 401);
    }

    $stmt = getDB()->prepare(
        'SELECT user_id, branch_id, username, full_name, role
           FROM users
          WHERE user_id = ?
          LIMIT 1'
    );
    $stmt->execute([$_SESSION['user_id']]);
    $user = $stmt->fetch();

    if (!$user) {
        $_SESSION = [];
        reply(['error' => 'Not signed in'], 401);
    }

    return $user;
}

// Stops the request unless the signed-in user has one of the allowed roles
function require_role(array $allowed): array
{
    $user = require_login();

    if (!in_array($user['role'], $allowed, true)) {
        reply(['error' => 'You do not have permission for this action'], 403);
    }

    return $user;
}

// Administrator may pick a branch, or see all branches if none is given.
// Other roles are always limited to their own branch.
function scope_branch(array $user, $requested = null, bool $required = false): ?int
{
    if ($user['role'] !== 'Administrator') {
        if (empty($user['branch_id'])) {
            reply(['error' => 'Your account has no branch assigned'], 403);
        }
        return (int) $user['branch_id'];
    }

    if ($requested === null || $requested === '') {
        if ($required) {
            reply(['error' => 'Choose a branch'], 400);
        }
        return null;
    }

    $branch_id = int_value($requested, 1);
    if ($branch_id === null || !row_exists(getDB(), 'branches', 'branch_id', $branch_id)) {
        reply(['error' => 'Invalid branch'], 400);
    }
    return $branch_id;
}