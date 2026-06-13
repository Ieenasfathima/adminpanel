# IPS Admin Panel — Full Stack (PHP + MySQL)

This package converts the original front-end-only admin panel into a
complete, database-driven application.

## What's included
- `index.php` – main dashboard (session-protected)
- `login.php` / `logout.php` – authentication
- `backend/config.php` – database connection settings
- `backend/api.php` – JSON REST API (all CRUD operations)
- `database/db.sql` – full MySQL schema + sample seed data
- `app.js` – front-end logic, now talks to `backend/api.php`
- `Style.css`, `loader.js`, `pages/*.html` – original UI (unchanged design)

## Setup
1. Create a MySQL database and import the schema:
   ```
   mysql -u root -p < database/db.sql
   ```
   (this creates the `ips_admin` database with all tables and sample data)

2. Edit `backend/config.php` and set your DB host / username / password
   if they differ from the defaults (`localhost` / `root` / empty password).

3. Place the `AdminPanel` folder in your web server's document root
   (e.g. `htdocs/`, `www/`, or an Apache/Nginx vhost) and ensure PHP 8+
   with the `pdo_mysql` extension is enabled.

4. Open `index.php` in your browser. You'll be redirected to `login.php`.

## Default login
- Username: `admin`
- Password: `admin123`

The default admin account is created automatically the first time
`login.php` runs (if the `admin_users` table is empty), so the password
hash is always generated correctly for your server's PHP version.

You can change the admin name, email, and password from the
**Settings** page once logged in.

## Notes
- All data (Users, Companies, Web Sites, Job Posts, Applications,
  Notifications, Conversations/Messages, Theme & Admin Profile) is now
  stored in and retrieved from MySQL via `backend/api.php`.
- The dashboard "User Registrations" chart and the Reports page chart
  are generated from real data (`users.created_at`, grouped by month).
