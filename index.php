<?php
require __DIR__ . '/backend/config.php';
require_login();

// Fetch current admin profile for the topbar
$stmt = $pdo->prepare("SELECT name, role, avatar FROM admin_users WHERE id = ?");
$stmt->execute([$_SESSION['admin_id']]);
$admin = $stmt->fetch() ?: ['name' => 'Admin User', 'role' => 'Administrator', 'avatar' => 'https://i.pravatar.cc/44?img=33'];
?>
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>IPS Admin Dashboard Panel</title>

    <!-- Consolidated Stylesheet -->
    <link rel="stylesheet" href="Style.css">

    <!-- Google Fonts (Poppins & Inter) -->
    <link href="https://fonts.googleapis.com/css2?family=Poppins:wght@300;400;500;600;700&display=swap" rel="stylesheet">

    <!-- Font Awesome Icons -->
    <link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.5.1/css/all.min.css">

    <!-- Chart.js CDN for Professional Analytics Charts -->
    <script src="https://cdn.jsdelivr.net/npm/chart.js"></script>
</head>
<body>

    <!-- Sidebar Navigation -->
    <div class="sidebar">
        <div class="logo">
            <i class="fa-solid fa-graduation-cap"></i>
            <h2>IPS Admin</h2>
        </div>
        <ul>
            <li class="active" data-route="dashboard">
                <a href="#dashboard">
                    <i class="fa-solid fa-house"></i>
                    <span>Dashboard</span>
                </a>
            </li>
            <li data-route="users">
                <a href="#users">
                    <i class="fa-solid fa-users"></i>
                    <span>Users</span>
                </a>
            </li>
            <li data-route="companies">
                <a href="#companies">
                    <i class="fa-solid fa-building"></i>
                    <span>Companies</span>
                </a>
            </li>
            <li data-route="websites">
                <a href="#websites">
                    <i class="fa-solid fa-globe"></i>
                    <span>Web Sites</span>
                </a>
            </li>
            <li data-route="jobposts">
                <a href="#jobposts">
                    <i class="fa-solid fa-briefcase"></i>
                    <span>Job Posts</span>
                </a>
            </li>
            <li data-route="applications">
                <a href="#applications">
                    <i class="fa-solid fa-file"></i>
                    <span>Applications</span>
                </a>
            </li>
            <li data-route="reports">
                <a href="#reports">
                    <i class="fa-solid fa-chart-line"></i>
                    <span>Reports</span>
                </a>
            </li>
            <li data-route="notifications">
                <a href="#notifications">
                    <i class="fa-solid fa-bell"></i>
                    <span>Notifications</span>
                </a>
            </li>
            <li data-route="settings">
                <a href="#settings">
                    <i class="fa-solid fa-gear"></i>
                    <span>Settings</span>
                </a>
            </li>
            <li data-route="conversations">
                <a href="#conversations">
                    <i class="fa-solid fa-comments"></i>
                    <span>Conversations</span>
                </a>
            </li>
        </ul>
        <div class="logout" onclick="window.location.href='logout.php'">
            <i class="fa-solid fa-right-from-bracket"></i>
            <span>Logout</span>
        </div>
    </div>

    <!-- Main Content Region -->
    <div class="main">

        <!-- Header / Topbar (Global) -->
        <div class="topbar">
            <!-- Search block -->
            <div class="search-box">
                <i class="fa-solid fa-magnifying-glass"></i>
                <input type="text" placeholder="General search...">
            </div>

            <div class="top-right">
                <!-- Dark Mode Toggle Button -->
                <button class="theme-toggle-btn" id="theme-toggle" title="Toggle Light/Dark Theme">
                    <i class="fa-solid fa-moon"></i>
                </button>

                <!-- Profile Info Badge -->
                <div class="profile" style="cursor: pointer;" onclick="window.location.hash = '#settings'">
                    <img id="topbar-avatar" src="<?= htmlspecialchars($admin['avatar']) ?>" alt="Admin Profile">
                    <div>
                        <h4 id="topbar-admin-name"><?= htmlspecialchars($admin['name']) ?></h4>
                        <p id="topbar-admin-role"><?= htmlspecialchars($admin['role']) ?></p>
                    </div>
                </div>
            </div>
        </div>

        <!-- Placeholder for dynamically injected page sections -->
        <div id="pages-placeholder"></div>

    </div>

    <!-- Placeholder for dynamically injected modals -->
    <div id="modals-placeholder"></div>

    <!-- The Loader handles page composition and starts app.js -->
    <script src="loader.js"></script>
</body>
</html>
