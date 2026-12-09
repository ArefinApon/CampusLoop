<?php
/**
 * CampusLoop REST API
 * All routes go through this single entry point.
 *
 * Usage with PHP built-in server (from project root):
 *   php -S localhost:8080 -t api
 *
 * Or place the whole project under XAMPP htdocs and call /campusloop/api/...
 */

require __DIR__ . '/helpers.php';
require __DIR__ . '/db.php';

// CORS pre-flight
if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    jsonResponse(null, 204);
}

$method = $_SERVER['REQUEST_METHOD'];
$uri    = parse_url($_SERVER['REQUEST_URI'], PHP_URL_PATH);

// Strip base path so it works both as /api/... and as root of php -S
$uri = preg_replace('#^.*?/api#', '', $uri);
$uri = '/' . trim($uri, '/');
if ($uri === '/') $uri = '';

$segments = $uri === '' ? [] : explode('/', trim($uri, '/'));
$resource = $segments[0] ?? '';
$id       = isset($segments[1]) && ctype_digit($segments[1]) ? (int)$segments[1] : null;
$sub      = $segments[2] ?? null;

try {
    $pdo = getDB();

    /* ================================================================
       AUTH
       ================================================================ */
    if ($resource === 'login' && $method === 'POST') {
        $body = getJsonBody();
        $sid  = trim($body['student_id'] ?? '');
        $pw   = $body['password'] ?? '';

        if ($sid === '' || $pw === '') {
            jsonError('student_id and password are required');
        }

        $stmt = $pdo->prepare('SELECT * FROM `user` WHERE student_id = ?');
        $stmt->execute([$sid]);
        $user = $stmt->fetch();

        if (!$user || !password_verify($pw, $user['password_hash'])) {
            jsonError('Invalid student ID or password', 401);
        }

        jsonResponse(['user' => userPublic($user)]);
    }

    if ($resource === 'register' && $method === 'POST') {
        $body = getJsonBody();
        $sid  = trim($body['student_id'] ?? '');
        $name = trim($body['full_name'] ?? '');
        $phone = trim($body['phone'] ?? '');
        $pw   = $body['password'] ?? '';

        if ($sid === '' || $name === '' || $phone === '' || $pw === '') {
            jsonError('All fields are required');
        }
        if (strlen($pw) < 4) {
            jsonError('Password must be at least 4 characters');
        }

        // Check unique student_id
        $stmt = $pdo->prepare('SELECT user_id FROM `user` WHERE student_id = ?');
        $stmt->execute([$sid]);
        if ($stmt->fetch()) {
            jsonError('Student ID already registered', 409);
        }

        $hash = password_hash($pw, PASSWORD_BCRYPT);
        $stmt = $pdo->prepare(
            'INSERT INTO `user` (student_id, full_name, phone, password_hash) VALUES (?,?,?,?)'
        );
        $stmt->execute([$sid, $name, $phone, $hash]);
        $uid = (int)$pdo->lastInsertId();

        $stmt = $pdo->prepare('SELECT * FROM `user` WHERE user_id = ?');
        $stmt->execute([$uid]);
        jsonResponse(['user' => userPublic($stmt->fetch())], 201);
    }

    /* ================================================================
       CATEGORIES
       ================================================================ */
    if ($resource === 'categories' && $method === 'GET') {
        $rows = $pdo->query('SELECT category_id, category_name FROM category ORDER BY category_id')->fetchAll();
        foreach ($rows as &$r) {
            $r['category_id'] = (int)$r['category_id'];
        }
        jsonResponse($rows);
    }

    /* ================================================================
       USERS
       ================================================================ */
    if ($resource === 'users') {
        if ($method === 'GET' && $id === null) {
            // Demo helper – list all users (no passwords)
            $rows = $pdo->query('SELECT user_id, student_id, full_name, phone FROM `user` ORDER BY user_id')->fetchAll();
            jsonResponse(array_map('userPublic', $rows));
        }
        if ($method === 'GET' && $id !== null) {
            $stmt = $pdo->prepare('SELECT user_id, student_id, full_name, phone FROM `user` WHERE user_id = ?');
            $stmt->execute([$id]);
            $user = $stmt->fetch();
            if (!$user) jsonError('User not found', 404);
            jsonResponse(userPublic($user));
        }
    }

    /* ================================================================
       LISTINGS  (full CRUD)
       ================================================================ */
    if ($resource === 'listings') {

        // READ all (with optional filters)
        if ($method === 'GET' && $id === null) {
            $sql    = 'SELECT * FROM listing WHERE 1=1';
            $params = [];

            if (!empty($_GET['category_id']) && $_GET['category_id'] !== 'all') {
                $sql .= ' AND category_id = ?';
                $params[] = (int)$_GET['category_id'];
            }
            if (!empty($_GET['post_type']) && $_GET['post_type'] !== 'all') {
                $sql .= ' AND post_type = ?';
                $params[] = $_GET['post_type'];
            }
            if (!empty($_GET['status']) && $_GET['status'] !== 'all') {
                $sql .= ' AND availability_status = ?';
                $params[] = $_GET['status'];
            }
            if (!empty($_GET['q'])) {
                $sql .= ' AND (title LIKE ? OR description LIKE ?)';
                $q = '%' . $_GET['q'] . '%';
                $params[] = $q;
                $params[] = $q;
            }
            if (!empty($_GET['owner_id'])) {
                $sql .= ' AND owner_id = ?';
                $params[] = (int)$_GET['owner_id'];
            }

            $sql .= ' ORDER BY posted_date DESC';
            $stmt = $pdo->prepare($sql);
            $stmt->execute($params);
            $rows = array_map('listingRow', $stmt->fetchAll());
            jsonResponse($rows);
        }

        // READ one
        if ($method === 'GET' && $id !== null) {
            $stmt = $pdo->prepare('SELECT * FROM listing WHERE listing_id = ?');
            $stmt->execute([$id]);
            $row = $stmt->fetch();
            if (!$row) jsonError('Listing not found', 404);
            jsonResponse(listingRow($row));
        }

        // CREATE
        if ($method === 'POST' && $id === null) {
            $uid  = requireUserId();
            $body = getJsonBody();

            $title       = trim($body['title'] ?? '');
            $category_id = (int)($body['category_id'] ?? 0);
            $post_type   = $body['post_type'] ?? '';
            $asked_price = isset($body['asked_price']) ? (float)$body['asked_price'] : 0;

            if ($title === '' || $category_id < 1 || !in_array($post_type, ['Sell', 'Lend', 'Borrow Request'], true)) {
                jsonError('title, category_id and valid post_type are required');
            }

            $stmt = $pdo->prepare(
                'INSERT INTO listing
                   (owner_id, category_id, title, description, photo_url, post_type,
                    item_condition, asked_price, market_price, borrow_period_days,
                    availability_status, return_date)
                 VALUES (?,?,?,?,?,?,?,?,?,?,?,?)'
            );
            $stmt->execute([
                $uid,
                $category_id,
                $title,
                $body['description'] ?? null,
                $body['photo_url'] ?? null,
                $post_type,
                $body['item_condition'] ?? null,
                $asked_price,
                isset($body['market_price']) ? (float)$body['market_price'] : null,
                isset($body['borrow_period_days']) ? (int)$body['borrow_period_days'] : null,
                $body['availability_status'] ?? 'Available',
                $body['return_date'] ?? null,
            ]);

            $newId = (int)$pdo->lastInsertId();
            $stmt  = $pdo->prepare('SELECT * FROM listing WHERE listing_id = ?');
            $stmt->execute([$newId]);
            jsonResponse(listingRow($stmt->fetch()), 201);
        }

        // UPDATE
        if ($method === 'PUT' && $id !== null) {
            $uid  = requireUserId();
            $body = getJsonBody();

            $stmt = $pdo->prepare('SELECT * FROM listing WHERE listing_id = ?');
            $stmt->execute([$id]);
            $listing = $stmt->fetch();
            if (!$listing) jsonError('Listing not found', 404);
            if ((int)$listing['owner_id'] !== $uid) {
                jsonError('You can only edit your own listings', 403);
            }

            $allowed = [
                'title', 'description', 'photo_url', 'post_type', 'item_condition',
                'asked_price', 'market_price', 'borrow_period_days',
                'availability_status', 'return_date'
            ];
            $sets   = [];
            $params = [];
            foreach ($allowed as $col) {
                if (array_key_exists($col, $body)) {
                    $sets[]   = "$col = ?";
                    $params[] = $body[$col];
                }
            }
            if (empty($sets)) {
                jsonError('No fields to update');
            }
            $params[] = $id;
            $pdo->prepare('UPDATE listing SET ' . implode(', ', $sets) . ' WHERE listing_id = ?')
                ->execute($params);

            $stmt = $pdo->prepare('SELECT * FROM listing WHERE listing_id = ?');
            $stmt->execute([$id]);
            jsonResponse(listingRow($stmt->fetch()));
        }

        // DELETE
        if ($method === 'DELETE' && $id !== null) {
            $uid = requireUserId();

            $stmt = $pdo->prepare('SELECT owner_id FROM listing WHERE listing_id = ?');
            $stmt->execute([$id]);
            $listing = $stmt->fetch();
            if (!$listing) jsonError('Listing not found', 404);
            if ((int)$listing['owner_id'] !== $uid) {
                jsonError('You can only delete your own listings', 403);
            }

            // CASCADE will remove conversations & messages
            $pdo->prepare('DELETE FROM listing WHERE listing_id = ?')->execute([$id]);
            jsonResponse(['ok' => true, 'deleted' => $id]);
        }
    }

    /* ================================================================
       CONVERSATIONS & MESSAGES
       ================================================================ */
    if ($resource === 'conversations') {

        // List conversations for the current user
        if ($method === 'GET' && $id === null) {
            $uid = requireUserId();

            $sql = '
                SELECT c.*
                FROM conversation c
                JOIN listing l ON l.listing_id = c.listing_id
                WHERE c.user_id = ? OR l.owner_id = ?
                ORDER BY c.started_at DESC
            ';
            $stmt = $pdo->prepare($sql);
            $stmt->execute([$uid, $uid]);
            $rows = $stmt->fetchAll();
            foreach ($rows as &$r) {
                $r['conversation_id'] = (int)$r['conversation_id'];
                $r['listing_id']      = (int)$r['listing_id'];
                $r['user_id']         = (int)$r['user_id'];
            }
            jsonResponse($rows);
        }

        // Start (or return existing) conversation
        if ($method === 'POST' && $id === null) {
            $uid  = requireUserId();
            $body = getJsonBody();
            $lid  = (int)($body['listing_id'] ?? 0);
            if ($lid < 1) jsonError('listing_id is required');

            // Check listing exists
            $stmt = $pdo->prepare('SELECT listing_id, owner_id FROM listing WHERE listing_id = ?');
            $stmt->execute([$lid]);
            $listing = $stmt->fetch();
            if (!$listing) jsonError('Listing not found', 404);
            if ((int)$listing['owner_id'] === $uid) {
                jsonError('You cannot start a conversation on your own listing');
            }

            // Unique (listing_id, user_id)
            $stmt = $pdo->prepare('SELECT * FROM conversation WHERE listing_id = ? AND user_id = ?');
            $stmt->execute([$lid, $uid]);
            $conv = $stmt->fetch();
            if ($conv) {
                $conv['conversation_id'] = (int)$conv['conversation_id'];
                $conv['listing_id']      = (int)$conv['listing_id'];
                $conv['user_id']         = (int)$conv['user_id'];
                jsonResponse($conv);
            }

            $stmt = $pdo->prepare(
                'INSERT INTO conversation (listing_id, user_id) VALUES (?,?)'
            );
            $stmt->execute([$lid, $uid]);
            $cid = (int)$pdo->lastInsertId();

            $stmt = $pdo->prepare('SELECT * FROM conversation WHERE conversation_id = ?');
            $stmt->execute([$cid]);
            $conv = $stmt->fetch();
            $conv['conversation_id'] = (int)$conv['conversation_id'];
            $conv['listing_id']      = (int)$conv['listing_id'];
            $conv['user_id']         = (int)$conv['user_id'];
            jsonResponse($conv, 201);
        }

        // Messages of a conversation
        if ($method === 'GET' && $id !== null && ($sub === 'messages' || $sub === null)) {
            $uid = requireUserId();

            // Verify access
            $stmt = $pdo->prepare('
                SELECT c.*, l.owner_id
                FROM conversation c
                JOIN listing l ON l.listing_id = c.listing_id
                WHERE c.conversation_id = ?
            ');
            $stmt->execute([$id]);
            $conv = $stmt->fetch();
            if (!$conv) jsonError('Conversation not found', 404);
            if ((int)$conv['user_id'] !== $uid && (int)$conv['owner_id'] !== $uid) {
                jsonError('Access denied', 403);
            }

            $stmt = $pdo->prepare(
                'SELECT * FROM message WHERE conversation_id = ? ORDER BY sent_at ASC, message_id ASC'
            );
            $stmt->execute([$id]);
            $rows = $stmt->fetchAll();
            foreach ($rows as &$r) {
                $r['message_id']      = (int)$r['message_id'];
                $r['conversation_id'] = (int)$r['conversation_id'];
                $r['sender_id']       = (int)$r['sender_id'];
            }
            jsonResponse($rows);
        }

        // Send a message
        if ($method === 'POST' && $id !== null && $sub === 'messages') {
            $uid  = requireUserId();
            $body = getJsonBody();
            $text = trim($body['message_text'] ?? '');
            if ($text === '') jsonError('message_text is required');

            $stmt = $pdo->prepare('
                SELECT c.*, l.owner_id
                FROM conversation c
                JOIN listing l ON l.listing_id = c.listing_id
                WHERE c.conversation_id = ?
            ');
            $stmt->execute([$id]);
            $conv = $stmt->fetch();
            if (!$conv) jsonError('Conversation not found', 404);
            if ((int)$conv['user_id'] !== $uid && (int)$conv['owner_id'] !== $uid) {
                jsonError('Access denied', 403);
            }

            $stmt = $pdo->prepare(
                'INSERT INTO message (conversation_id, sender_id, message_text) VALUES (?,?,?)'
            );
            $stmt->execute([$id, $uid, $text]);
            $mid = (int)$pdo->lastInsertId();

            $stmt = $pdo->prepare('SELECT * FROM message WHERE message_id = ?');
            $stmt->execute([$mid]);
            $msg = $stmt->fetch();
            $msg['message_id']      = (int)$msg['message_id'];
            $msg['conversation_id'] = (int)$msg['conversation_id'];
            $msg['sender_id']       = (int)$msg['sender_id'];
            jsonResponse($msg, 201);
        }
    }

    // Fallback
    jsonError('Endpoint not found', 404);

} catch (PDOException $e) {
    // In production you would log the real error and hide it from the client
    jsonError('Database error: ' . $e->getMessage(), 500);
} catch (Throwable $e) {
    jsonError('Server error: ' . $e->getMessage(), 500);
}
