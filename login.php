<?php
require __DIR__ . '/backend/config.php';

// ---------------------------------------------------------------------
// One-time bootstrap: if no admin account exists yet, create the
// default one (username: admin / password: admin123) with a properly
// generated bcrypt hash for THIS server's PHP version.
// ---------------------------------------------------------------------
$count = (int) $pdo->query("SELECT COUNT(*) FROM admin_users")->fetchColumn();
if ($count === 0) {
    $defaultHash = password_hash('admin123', PASSWORD_DEFAULT);
    $pdo->prepare("INSERT INTO admin_users (username, password, name, email, role, avatar) VALUES (?, ?, 'Admin User', 'admin@ipsportal.com', 'Administrator', 'https://i.pravatar.cc/120?img=33')")
        ->execute(['admin', $defaultHash]);
}

// Already logged in? go straight to the dashboard
if (is_logged_in()) {
    header('Location: index.php');
    exit;
}

$error = '';

if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    $username = trim($_POST['username'] ?? '');
    $password = (string) ($_POST['password'] ?? '');

    $stmt = $pdo->prepare("SELECT * FROM admin_users WHERE username = ? LIMIT 1");
    $stmt->execute([$username]);
    $admin = $stmt->fetch();

    if ($admin && password_verify($password, $admin['password'])) {
        $_SESSION['admin_id']   = $admin['id'];
        $_SESSION['admin_name'] = $admin['name'];
        $_SESSION['admin_role'] = $admin['role'];

        header('Location: index.php');
        exit;
    } else {
        $error = 'Invalid username or password.';
    }
}
?>
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Login - IPS Admin Panel</title>
    <link rel="stylesheet" href="Style.css">
    <link href="https://fonts.googleapis.com/css2?family=Poppins:wght@300;400;500;600;700&display=swap" rel="stylesheet">
    <link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.5.1/css/all.min.css">
    <style>
        body.login-body {
            display: flex;
            align-items: center;
            justify-content: center;
            min-height: 100vh;
            background: var(--bg-primary);
        }
        .login-card {
            width: 100%;
            max-width: 380px;
            background: var(--bg-secondary);
            border-radius: var(--radius-lg);
            box-shadow: var(--shadow-lg);
            padding: 40px 35px;
            text-align: center;
        }
        .login-card .logo i {
            font-size: 38px;
            color: var(--accent);
            margin-bottom: 10px;
        }
        .login-card h2 { margin: 10px 0 5px; color: var(--text-primary); }
        .login-card p { color: var(--text-muted); font-size: 13px; margin-bottom: 25px; }
        .login-card .form-group { text-align: left; margin-bottom: 18px; }
        .login-card .form-group label {
            display: block; font-size: 13px; margin-bottom: 6px; color: var(--text-secondary);
        }
        .login-error {
            background: var(--danger-light);
            color: var(--danger);
            border-radius: var(--radius-sm);
            padding: 10px 14px;
            font-size: 13px;
            margin-bottom: 18px;
        }
        .login-hint {
            margin-top: 18px;
            font-size: 12px;
            color: var(--text-muted);
        }
    </style>
</head>
<body class="login-body">
    <div class="login-card">
        <div class="logo"><i class="fa-solid fa-graduation-cap"></i></div>
        <h2>IPS Admin Panel</h2>
        <p>Sign in to manage the placement portal</p>

        <?php if ($error): ?>
            <div class="login-error"><i class="fa-solid fa-circle-exclamation"></i> <?= htmlspecialchars($error) ?></div>
        <?php endif; ?>

        <form method="POST" action="login.php">
            <div class="form-group">
                <label>Username</label>
                <input type="text" name="username" class="form-control" required autofocus value="<?= htmlspecialchars($_POST['username'] ?? '') ?>">
            </div>
            <div class="form-group">
                <label>Password</label>
                <input type="password" name="password" class="form-control" required>
            </div>
            <button type="submit" class="btn-primary" style="width:100%; justify-content:center;">
                <i class="fa-solid fa-right-to-bracket"></i> Sign In
            </button>
        </form>

        <div class="login-hint">Default credentials: <strong>admin</strong> / <strong>admin123</strong></div>
    </div>
</body>
</html>
