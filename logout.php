<?php
require __DIR__ . '/backend/config.php';

// Destroy the session entirely
$_SESSION = [];
session_destroy();

header('Location: login.php');
exit;
