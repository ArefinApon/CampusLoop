<?php
/**
 * Shared helpers for the CampusLoop API.
 */

function jsonResponse($data, int $status = 200): void
{
    http_response_code($status);
    header('Content-Type: application/json; charset=utf-8');
    header('Access-Control-Allow-Origin: *');
    header('Access-Control-Allow-Methods: GET, POST, PUT, DELETE, OPTIONS');
    header('Access-Control-Allow-Headers: Content-Type, Authorization, X-User-Id');
    echo json_encode($data, JSON_UNESCAPED_UNICODE);
    exit;
}

function jsonError(string $message, int $status = 400): void
{
    jsonResponse(['error' => $message], $status);
}

function getJsonBody(): array
{
    $raw = file_get_contents('php://input');
    if ($raw === false || $raw === '') {
        return [];
    }
    $data = json_decode($raw, true);
    return is_array($data) ? $data : [];
}

function getBearerUserId(): ?int
{
    // Simple lab-friendly auth: client sends X-User-Id header after login.
    // (A production app would use JWT / sessions.)
    $uid = $_SERVER['HTTP_X_USER_ID'] ?? null;
    if ($uid !== null && ctype_digit((string)$uid)) {
        return (int)$uid;
    }
    return null;
}

function requireUserId(): int
{
    $uid = getBearerUserId();
    if ($uid === null) {
        jsonError('Authentication required. Send X-User-Id header.', 401);
    }
    return $uid;
}

function listingRow(array $row): array
{
    // Normalise types for the frontend
    $row['listing_id']          = (int)$row['listing_id'];
    $row['owner_id']            = (int)$row['owner_id'];
    $row['category_id']         = (int)$row['category_id'];
    $row['asked_price']         = (float)$row['asked_price'];
    $row['market_price']        = $row['market_price'] !== null ? (float)$row['market_price'] : null;
    $row['borrow_period_days']  = $row['borrow_period_days'] !== null ? (int)$row['borrow_period_days'] : null;
    return $row;
}

function userPublic(array $row): array
{
    return [
        'user_id'    => (int)$row['user_id'],
        'student_id' => $row['student_id'],
        'full_name'  => $row['full_name'],
        'phone'      => $row['phone'],
    ];
}
