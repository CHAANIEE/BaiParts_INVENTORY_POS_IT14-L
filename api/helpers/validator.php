<?php
// Validation helper: reads the JSON body and checks input values

// Returns the JSON body as an array, or an empty array if there is none
function body(): array
{
    $data = json_decode(file_get_contents('php://input'), true);
    return is_array($data) ? $data : [];
}

// Returns the whole number, or null if the value is not valid
function int_value($value, int $min = 0): ?int
{
    $n = filter_var($value, FILTER_VALIDATE_INT, ['options' => ['min_range' => $min]]);
    return $n === false ? null : $n;
}

// Returns a money amount rounded to 2 decimals, or null if invalid or negative
function money_value($value): ?float
{
    $n = filter_var($value, FILTER_VALIDATE_FLOAT);
    return ($n === false || $n < 0) ? null : round((float) $n, 2);
}

// Returns a YYYY-MM-DD date, or null if invalid
function date_value($value): ?string
{
    $s = is_scalar($value) ? (string) $value : '';
    $d = DateTime::createFromFormat('Y-m-d', $s);
    return ($d !== false && $d->format('Y-m-d') === $s) ? $s : null;
}

// Returns the trimmed text, or false if it is longer than the limit
function text_value($value, int $max): string|false
{
    $s = is_scalar($value) ? trim((string) $value) : '';
    return mb_strlen($s) > $max ? false : $s;
}

// Returns true if a row with this ID exists in the table
function row_exists(PDO $pdo, string $table, string $column, int $id): bool
{
    $stmt = $pdo->prepare("SELECT 1 FROM $table WHERE $column = ? LIMIT 1");
    $stmt->execute([$id]);
    return (bool) $stmt->fetchColumn();
}