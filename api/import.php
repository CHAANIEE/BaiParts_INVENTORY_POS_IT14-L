<?php
// F11 Import parts from CSV: Administrator only
// "preview" checks the file and saves nothing. "import" saves the valid rows.
// Excel (.xlsx) needs PhpSpreadsheet from Composer, which this version does not use.

require_once __DIR__ . '/helpers/auth.php';

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    reply(['error' => 'Method not allowed'], 405);
}

$pdo = getDB();
$user = require_role(['Administrator']);

$action = $_POST['action'] ?? '';
if (!in_array($action, ['preview', 'import'], true)) {
    reply(['error' => 'Unknown action'], 400);
}

if (!isset($_FILES['file']) || $_FILES['file']['error'] !== UPLOAD_ERR_OK) {
    reply(['error' => 'Choose a CSV file to upload'], 400);
}
$file = $_FILES['file'];
if (strtolower(pathinfo($file['name'], PATHINFO_EXTENSION)) !== 'csv') {
    reply(['error' => 'Only CSV files can be imported'], 400);
}
if ($file['size'] > 2 * 1024 * 1024) {
    reply(['error' => 'The file is larger than 2 MB'], 400);
}

$handle = fopen($file['tmp_name'], 'r');

$header = fgetcsv($handle, 0, ',', '"', '');
if ($header === false || $header === [null]) {
    reply(['error' => 'The file is empty'], 400);
}

$columns = [];
foreach ($header as $i => $name) {
    $name = to_utf8((string) $name);
    if ($i === 0) {
        $name = preg_replace('/^\x{FEFF}/u', '', $name); // remove the byte-order mark Excel adds
    }
    $columns[strtolower(trim($name))] = $i;
}

$required = [
    'part_code', 'part_name', 'category', 'supplier', 'branch',
    'unit_cost', 'selling_price', 'quantity_on_hand', 'reorder_level',
];
foreach ($required as $col) {
    if (!isset($columns[$col])) {
        reply(['error' => "The file is missing the column \"$col\""], 400);
    }
}

$rows = [];
$line = 1;
while (($cells = fgetcsv($handle, 0, ',', '"', '')) !== false) {
    $line++;
    $cells = array_map(fn($c) => to_utf8((string) $c), $cells);
    if (trim(implode('', $cells)) === '') {
        continue;
    }
    $rows[] = ['line' => $line, 'cells' => $cells];
}
fclose($handle);

if (count($rows) === 0) {
    reply(['error' => 'The file has no data rows'], 400);
}
if (count($rows) > 1000) {
    reply(['error' => 'Import up to 1000 rows at a time'], 400);
}

$categories = name_map($pdo, 'SELECT category_id, category_name FROM categories');
$suppliers  = name_map($pdo, 'SELECT supplier_id, supplier_name FROM suppliers');
$branches   = name_map($pdo, 'SELECT branch_id, branch_name FROM branches');

$codes = [];
foreach ($pdo->query('SELECT part_code FROM parts')->fetchAll(PDO::FETCH_COLUMN) as $code) {
    $codes[strtolower($code)] = true;
}

$results = [];
$seen = [];
foreach ($rows as $row) {
    $c = $row['cells'];
    $errors = [];

    $code    = cell($columns, $c, 'part_code');
    $name    = cell($columns, $c, 'part_name');
    $brand   = cell($columns, $c, 'brand');
    $cat     = strtolower(cell($columns, $c, 'category'));
    $sup     = strtolower(cell($columns, $c, 'supplier'));
    $bra     = strtolower(cell($columns, $c, 'branch'));
    $cost    = money_value(cell($columns, $c, 'unit_cost'));
    $price   = money_value(cell($columns, $c, 'selling_price'));
    $qty     = int_value(cell($columns, $c, 'quantity_on_hand'), 0);
    $reorder = int_value(cell($columns, $c, 'reorder_level'), 0);

    $key = strtolower($code);
    if ($code === '') {
        $errors[] = 'Part code is empty';
    } elseif (mb_strlen($code) > 50) {
        $errors[] = 'Part code is longer than 50 characters';
    } elseif (isset($codes[$key])) {
        $errors[] = 'Part code already exists';
    } elseif (isset($seen[$key])) {
        $errors[] = 'Part code repeats an earlier row';
    }
    if ($name === '' || mb_strlen($name) > 150) {
        $errors[] = 'Part name is empty or longer than 150 characters';
    }
    if (mb_strlen($brand) > 100) {
        $errors[] = 'Brand is longer than 100 characters';
    }
    if (!isset($categories[$cat])) {
        $errors[] = 'Category not found. Use an existing category name.';
    }
    if (!isset($suppliers[$sup])) {
        $errors[] = 'Supplier not found. Use an existing supplier name. Supplier is required.';
    }
    if (!isset($branches[$bra])) {
        $errors[] = 'Branch not found. Use the branch name, such as Tagum or Sawata.';
    }
    if ($cost === null) {
        $errors[] = 'Unit cost must be a number, 0 or more';
    }
    if ($price === null) {
        $errors[] = 'Selling price must be a number, 0 or more';
    }
    if ($qty === null) {
        $errors[] = 'Quantity on hand must be a whole number, 0 or more';
    }
    if ($reorder === null) {
        $errors[] = 'Reorder level must be a whole number, 0 or more';
    }

    if ($code !== '') {
        $seen[$key] = true;
    }

    $results[] = [
        'line'      => $row['line'],
        'part_code' => $code,
        'status'    => count($errors) > 0 ? 'rejected' : 'ok',
        'errors'    => $errors,
        'data'      => count($errors) > 0 ? null : [
            'part_code'         => $code,
            'part_name'         => $name,
            'brand'             => $brand === '' ? null : $brand,
            'category_id'       => $categories[$cat],
            'supplier_id'       => $suppliers[$sup],
            'branch_id'         => $branches[$bra],
            'unit_cost'         => $cost,
            'selling_price'     => $price,
            'quantity_on_hand'  => $qty,
            'reorder_level'     => $reorder,
        ],
    ];
}

$valid = array_values(array_filter($results, fn($r) => $r['status'] === 'ok'));
$saved_count = count($valid);
$rejected_count = count($results) - $saved_count;
$public_rows = array_map(fn($r) => [
    'line'      => $r['line'],
    'part_code' => $r['part_code'],
    'status'    => $r['status'],
    'errors'    => $r['errors'],
], $results);

if ($action === 'preview') {
    reply(['valid' => $saved_count, 'rejected' => $rejected_count, 'rows' => $public_rows]);
}

// action = import
$filename = preg_replace('/[^A-Za-z0-9._ -]/', '', $file['name']);

$pdo->beginTransaction();
try {
    $insert = $pdo->prepare(
        'INSERT INTO parts (category_id, supplier_id, part_code, part_name, brand, unit_cost, selling_price)
         VALUES (?, ?, ?, ?, ?, ?, ?)'
    );
    $zero_stock = $pdo->prepare(
        'INSERT INTO branch_stock (branch_id, part_id, quantity_on_hand, reorder_level)
         SELECT branch_id, ?, 0, 0 FROM branches'
    );
    $set_reorder = $pdo->prepare(
        'UPDATE branch_stock SET reorder_level = ? WHERE branch_id = ? AND part_id = ?'
    );

    foreach ($valid as $r) {
        $d = $r['data'];

        $insert->execute([
            $d['category_id'], $d['supplier_id'], $d['part_code'], $d['part_name'],
            $d['brand'], $d['unit_cost'], $d['selling_price'],
        ]);
        $part_id = (int) $pdo->lastInsertId();

        $zero_stock->execute([$part_id]);
        $set_reorder->execute([$d['reorder_level'], $d['branch_id'], $part_id]);

        // Opening stock is recorded as an adjustment so it stays traceable
        if ($d['quantity_on_hand'] > 0) {
            change_stock($pdo, $d['branch_id'], $part_id, $d['quantity_on_hand'], 'ADJUST', (int) $user['user_id']);
        }
    }

    log_activity($pdo, $user, "import $filename: saved $saved_count, rejected $rejected_count", 'parts', null);
    $pdo->commit();
} catch (PDOException $e) {
    $pdo->rollBack();
    if ($e->getCode() === '23000') {
        reply(['error' => 'The import stopped because a part code was saved by someone else. Preview the file again.'], 409);
    }
    throw $e;
}

reply([
    'message'  => "Saved $saved_count parts",
    'saved'    => $saved_count,
    'rejected' => $rejected_count,
    'rows'     => $public_rows,
]);

function to_utf8(string $s): string
{
    return mb_check_encoding($s, 'UTF-8') ? $s : mb_convert_encoding($s, 'UTF-8', 'Windows-1252');
}

function name_map(PDO $pdo, string $sql): array
{
    $map = [];
    foreach ($pdo->query($sql)->fetchAll(PDO::FETCH_NUM) as [$id, $name]) {
        $map[strtolower(trim($name))] = (int) $id;
    }
    return $map;
}

function cell(array $columns, array $cells, string $name): string
{
    return isset($columns[$name], $cells[$columns[$name]]) ? trim($cells[$columns[$name]]) : '';
}