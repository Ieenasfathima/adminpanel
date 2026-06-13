// =====================================================================
// IPS Admin Panel - Front-end Application Logic
// All data is now persisted via the PHP/MySQL backend (backend/api.php).
// =====================================================================

const API_URL = 'backend/api.php';

// Application State (populated from the database on load)
let state = {
    users: [],
    companies: [],
    jobs: [],
    applications: [],
    notifications: [],
    theme: localStorage.getItem('theme') || 'light',
    websites: [],
    conversations: [],
    activeChatId: null,
    admin: { name: 'Admin User', role: 'Administrator', avatar: 'https://i.pravatar.cc/44?img=33' },
    chartData: { months: ['Jan','Feb','Mar','Apr','May','Jun'], registrations: [0,0,0,0,0,0] }
};

// Modals State Tracking
let activeModalType = ''; // 'user', 'company', 'job', 'website'
let currentEditId = null;
let currentDeleteTarget = null; // { type: '', id: null }

// Charts instances
let dashboardChart = null;
let reportsChart = null;

// ---------------------------------------------------------------------
// API HELPER
// ---------------------------------------------------------------------
async function apiRequest(entity, { id = null, action = null, method = 'GET', body = null } = {}) {
    let url = `${API_URL}?entity=${encodeURIComponent(entity)}`;
    if (id !== null) url += `&id=${id}`;
    if (action) url += `&action=${action}`;

    const opts = { method, headers: { 'Content-Type': 'application/json' } };
    if (body) opts.body = JSON.stringify(body);

    const res = await fetch(url, opts);

    if (res.status === 401) {
        window.location.href = 'login.php';
        return null;
    }

    let data = null;
    try { data = await res.json(); } catch (e) { data = null; }

    if (!res.ok) {
        const msg = (data && data.error) ? data.error : `Request failed (${res.status})`;
        throw new Error(msg);
    }
    return data;
}

// Wait for DOM
document.addEventListener('DOMContentLoaded', () => {
    initApp();
});

async function initApp() {
    try {
        await loadBootstrapData();
    } catch (err) {
        console.error('Failed to load data from server:', err);
        alert('Could not load data from the server. Please check your database connection.');
    }

    // Apply initial theme
    applyTheme(state.theme, false);

    // Setup Routing
    window.addEventListener('hashchange', handleRoute);
    handleRoute(); // Run once for current hash

    // Bind Core Sidebar & Topbar Listeners
    setupGlobalListeners();

    // Initial Renders
    renderAll();
}

// ---------------------------------------------------------------------
// BOOTSTRAP DATA LOAD
// ---------------------------------------------------------------------
async function loadBootstrapData() {
    const data = await apiRequest('bootstrap');
    if (!data) return;

    state.users = data.users.map(u => ({
        id: Number(u.id), name: u.name, email: u.email, role: u.role, status: u.status
    }));

    state.companies = data.companies.map(c => ({
        id: Number(c.id), name: c.name, email: c.email, industry: c.industry, status: c.status
    }));

    state.websites = data.websites.map(w => ({
        id: Number(w.id), name: w.name, url: w.url, status: w.status,
        visits: Number(w.visits), lastChecked: w.last_checked
    }));

    state.jobs = data.jobs.map(j => ({
        id: Number(j.id), title: j.title, company: j.company, type: j.type, status: j.status, date: j.date
    }));

    state.applications = data.applications.map(a => ({
        id: Number(a.id), candidate: a.candidate, jobTitle: a.jobTitle, company: a.company, status: a.status, date: a.date
    }));

    state.notifications = data.notifications.map(n => ({
        id: Number(n.id), icon: n.icon, text: n.text, time: n.time, read: !!n.read
    }));

    state.conversations = data.conversations.map(c => ({
        id: Number(c.id), user: c.user, unread: c.unread, messages: c.messages
    }));

    if (state.conversations.length) {
        state.activeChatId = state.conversations[0].id;
    }

    if (data.admin) {
        state.admin = {
            name: data.admin.name,
            role: data.admin.role,
            avatar: data.admin.avatar,
            email: data.admin.email,
            alert_pref: data.admin.alert_pref
        };
    }

    state.theme = data.theme || state.theme;
    if (data.chart) state.chartData = data.chart;

    syncTopbarProfile();
}

function syncTopbarProfile() {
    const nameEl = document.getElementById('topbar-admin-name');
    const roleEl = document.getElementById('topbar-admin-role');
    const avatarEl = document.getElementById('topbar-avatar');
    if (nameEl) nameEl.innerText = state.admin.name;
    if (roleEl) roleEl.innerText = state.admin.role;
    if (avatarEl) avatarEl.src = state.admin.avatar;
}

// ROUTING SYSTEM
function handleRoute() {
    const hash = window.location.hash || '#dashboard';
    const route = hash.substring(1);

    // Hide all pages
    document.querySelectorAll('.page-section').forEach(section => {
        section.classList.remove('active-page');
    });

    // Show selected page
    const activeSection = document.getElementById(`${route}-page`);
    if (activeSection) {
        activeSection.classList.add('active-page');
    } else {
        // Fallback to dashboard
        const dash = document.getElementById('dashboard-page');
        if (dash) dash.classList.add('active-page');
    }

    // Update Sidebar Active Class
    document.querySelectorAll('.sidebar ul li').forEach(li => {
        li.classList.remove('active');
        const link = li.querySelector('a');
        if (link && link.getAttribute('href') === hash) {
            li.classList.add('active');
        } else if (!link && hash === '#dashboard' && li.dataset.route === 'dashboard') {
            li.classList.add('active');
        }
    });

    // Page Specific Hooks (like Chart initialization)
    if (route === 'dashboard') {
        initDashboardCharts();
        updateDashboardCounters();
    } else if (route === 'reports') {
        initReportsCharts();
    } else if (route === 'conversations') {
        renderConversations();
    } else if (route === 'settings') {
        populateSettingsForm();
    }
}

// SETUP LISTENERS
function setupGlobalListeners() {
    // Sidebar list navigation support for items without standard anchors
    document.querySelectorAll('.sidebar ul li').forEach(li => {
        if (!li.querySelector('a')) {
            li.addEventListener('click', () => {
                const route = li.dataset.route;
                if (route) {
                    window.location.hash = `#${route}`;
                }
            });
        }
    });

    // Dark Mode Toggle (topbar)
    const themeToggle = document.getElementById('theme-toggle');
    if (themeToggle) {
        themeToggle.addEventListener('click', () => {
            const nextTheme = state.theme === 'light' ? 'dark' : 'light';
            applyTheme(nextTheme, true);
        });
    }

    // Modal close hooks
    document.querySelectorAll('.modal-close, .modal-cancel').forEach(btn => {
        btn.addEventListener('click', closeModal);
    });

    // Close modal when clicking overlay background
    document.querySelectorAll('.modal-overlay').forEach(overlay => {
        overlay.addEventListener('click', function(e) {
            if (e.target === this) {
                closeModal();
            }
        });
    });

    // Forms submission interceptors
    const userForm = document.getElementById('user-form');
    if (userForm) userForm.addEventListener('submit', handleUserSubmit);

    const companyForm = document.getElementById('company-form');
    if (companyForm) companyForm.addEventListener('submit', handleCompanySubmit);

    const jobForm = document.getElementById('job-form');
    if (jobForm) jobForm.addEventListener('submit', handleJobSubmit);

    const websiteForm = document.getElementById('website-form');
    if (websiteForm) websiteForm.addEventListener('submit', handleWebsiteSubmit);

    const confirmDeleteBtn = document.getElementById('confirm-delete-btn');
    if (confirmDeleteBtn) confirmDeleteBtn.addEventListener('click', executeDelete);

    // Notification quick actions
    const clearNotifBtn = document.getElementById('clear-notifications-btn');
    if (clearNotifBtn) {
        clearNotifBtn.addEventListener('click', async () => {
            try {
                await apiRequest('notifications', { method: 'POST', action: 'clear' });
                state.notifications = [];
                renderNotifications();
                updateDashboardActivities();
            } catch (err) {
                alert(err.message);
            }
        });
    }

    // Live search filters
    document.getElementById('user-search')?.addEventListener('input', renderUsers);
    document.getElementById('company-search')?.addEventListener('input', renderCompanies);
    document.getElementById('job-search')?.addEventListener('input', renderJobPosts);
    document.getElementById('website-search')?.addEventListener('input', renderWebsites);

    // Settings theme toggle sync
    const settingsThemeToggle = document.getElementById('settings-theme-toggle');
    if (settingsThemeToggle) {
        settingsThemeToggle.addEventListener('click', () => {
            const nextTheme = state.theme === 'light' ? 'dark' : 'light';
            applyTheme(nextTheme, true);
        });
    }

    // Settings profile form
    const settingsForm = document.getElementById('settings-form');
    if (settingsForm) settingsForm.addEventListener('submit', handleSettingsSubmit);
}

// THEME SYSTEM
function applyTheme(theme, persist) {
    state.theme = theme;
    localStorage.setItem('theme', theme);
    const body = document.body;

    if (theme === 'dark') {
        body.classList.add('dark-theme');
        // Sync all theme toggle icons
        document.querySelectorAll('#theme-toggle i, #settings-theme-toggle i').forEach(icon => {
            icon.className = 'fa-solid fa-sun';
        });
    } else {
        body.classList.remove('dark-theme');
        // Sync all theme toggle icons
        document.querySelectorAll('#theme-toggle i, #settings-theme-toggle i').forEach(icon => {
            icon.className = 'fa-solid fa-moon';
        });
    }

    if (persist) {
        apiRequest('theme', { method: 'POST', body: { theme } }).catch(() => {});
    }
}

// RENDER ALL CHUNKS
function renderAll() {
    renderUsers();
    renderCompanies();
    renderJobPosts();
    renderWebsites();
    renderConversations();
    renderApplications();
    renderNotifications();
    updateDashboardCounters();
    updateDashboardActivities();
}

// COUNTERS (DASHBOARD)
function updateDashboardCounters() {
    const cu = document.getElementById('count-users');
    const cc = document.getElementById('count-companies');
    const cj = document.getElementById('count-jobs');
    const ca = document.getElementById('count-apps');
    if (cu) cu.innerText = state.users.length;
    if (cc) cc.innerText = state.companies.length;
    if (cj) cj.innerText = state.jobs.length;
    if (ca) ca.innerText = state.applications.length;
}

// RECENT ACTIVITIES (DASHBOARD)
function updateDashboardActivities() {
    const list = document.getElementById('dashboard-activities-list');
    if (!list) return;

    if (state.notifications.length === 0) {
        list.innerHTML = `
            <div class="empty-state">
                <i class="fa-solid fa-bell-slash"></i>
                <p>No recent actions logged.</p>
            </div>
        `;
        return;
    }

    list.innerHTML = state.notifications.slice(0, 6).map(notif => `
        <div class="activity ${notif.read ? 'read-notif' : ''}">
            <div class="activity-icon-container">
                <i class="fa-solid ${notif.icon}"></i>
            </div>
            <div>
                <p>${escapeHtml(notif.text)}</p>
                <span>${notif.time}</span>
            </div>
        </div>
    `).join('');
}

// USERS PAGE RENDER
function renderUsers() {
    const tbody = document.getElementById('users-table-body');
    if (!tbody) return;

    const query = document.getElementById('user-search')?.value.toLowerCase() || '';

    const filtered = state.users.filter(user =>
        user.name.toLowerCase().includes(query) ||
        user.email.toLowerCase().includes(query) ||
        user.role.toLowerCase().includes(query)
    );

    if (filtered.length === 0) {
        tbody.innerHTML = `
            <tr>
                <td colspan="5" style="text-align: center; padding: 40px; color: var(--text-muted);">
                    <i class="fa-solid fa-users-slash" style="font-size: 30px; margin-bottom: 10px; display: block;"></i>
                    No users found matching your search.
                </td>
            </tr>
        `;
        return;
    }

    tbody.innerHTML = filtered.map(user => `
        <tr>
            <td>
                <div style="display: flex; align-items: center; gap: 10px;">
                    <img src="https://i.pravatar.cc/32?img=${user.id + 10}" alt="" style="border-radius: 50%; width: 32px; height: 32px;">
                    <span style="font-weight: 500;">${escapeHtml(user.name)}</span>
                </div>
            </td>
            <td>${escapeHtml(user.email)}</td>
            <td><span class="role-badge badge-${user.role.toLowerCase()}">${user.role}</span></td>
            <td>
                <span class="status-pill status-${user.status.toLowerCase()}">
                    ${user.status}
                </span>
            </td>
            <td>
                <div class="action-buttons">
                    <button class="edit-btn btn-icon" onclick="openEditUserModal(${user.id})" title="Edit User">
                        <i class="fa-solid fa-pen"></i>
                    </button>
                    <button class="delete-btn btn-icon" onclick="openDeleteConfirm('user', ${user.id})" title="Delete User">
                        <i class="fa-solid fa-trash"></i>
                    </button>
                </div>
            </td>
        </tr>
    `).join('');
}

// COMPANIES PAGE RENDER
function renderCompanies() {
    const tbody = document.getElementById('companies-table-body');
    if (!tbody) return;

    const query = document.getElementById('company-search')?.value.toLowerCase() || '';

    const filtered = state.companies.filter(c =>
        c.name.toLowerCase().includes(query) ||
        c.email.toLowerCase().includes(query) ||
        c.industry.toLowerCase().includes(query)
    );

    if (filtered.length === 0) {
        tbody.innerHTML = `
            <tr>
                <td colspan="5" style="text-align: center; padding: 40px; color: var(--text-muted);">
                    <i class="fa-solid fa-building-circle-exclamation" style="font-size: 30px; margin-bottom: 10px; display: block;"></i>
                    No companies found matching your search.
                </td>
            </tr>
        `;
        return;
    }

    tbody.innerHTML = filtered.map(c => `
        <tr>
            <td>
                <div style="display: flex; align-items: center; gap: 10px;">
                    <div class="company-logo-avatar">
                        <i class="fa-solid fa-building"></i>
                    </div>
                    <span style="font-weight: 500;">${escapeHtml(c.name)}</span>
                </div>
            </td>
            <td>${escapeHtml(c.email)}</td>
            <td>${escapeHtml(c.industry)}</td>
            <td>
                <span class="status-pill status-${c.status.toLowerCase()}">
                    ${c.status}
                </span>
            </td>
            <td>
                <div class="action-buttons">
                    ${c.status === 'Pending' ? `
                        <button class="approve-btn btn-pill" onclick="approveCompany(${c.id})">
                            <i class="fa-solid fa-check"></i> Approve
                        </button>
                        <button class="reject-btn btn-pill" onclick="rejectCompany(${c.id})">
                            <i class="fa-solid fa-xmark"></i> Reject
                        </button>
                    ` : `
                        <button class="edit-btn btn-icon" onclick="openEditCompanyModal(${c.id})" title="Edit Company">
                            <i class="fa-solid fa-pen"></i>
                        </button>
                        <button class="delete-btn btn-icon" onclick="openDeleteConfirm('company', ${c.id})" title="Delete Company">
                            <i class="fa-solid fa-trash"></i>
                        </button>
                    `}
                </div>
            </td>
        </tr>
    `).join('');
}

// JOB POSTS PAGE RENDER
function renderJobPosts() {
    const grid = document.getElementById('jobs-grid');
    if (!grid) return;

    const query = document.getElementById('job-search')?.value.toLowerCase() || '';

    const filtered = state.jobs.filter(job =>
        job.title.toLowerCase().includes(query) ||
        job.company.toLowerCase().includes(query) ||
        job.type.toLowerCase().includes(query)
    );

    if (filtered.length === 0) {
        grid.innerHTML = `
            <div style="grid-column: 1/-1; text-align: center; padding: 60px; color: var(--text-muted);">
                <i class="fa-solid fa-briefcase" style="font-size: 40px; margin-bottom: 10px; display: block; color: var(--accent);"></i>
                No job postings found matching your search.
            </div>
        `;
        return;
    }

    grid.innerHTML = filtered.map(job => `
        <div class="job-card">
            <div class="job-header">
                <div>
                    <h3>${escapeHtml(job.title)}</h3>
                    <p class="job-comp-name"><i class="fa-solid fa-building"></i> ${escapeHtml(job.company)}</p>
                </div>
                <span class="status-pill status-${job.status.toLowerCase()}">${job.status}</span>
            </div>
            <div class="job-details">
                <span><i class="fa-solid fa-clock"></i> ${job.type}</span>
                <span><i class="fa-solid fa-calendar"></i> Posted: ${job.date}</span>
            </div>
            <div class="job-actions">
                <button class="btn-secondary btn-small" onclick="openEditJobModal(${job.id})">
                    <i class="fa-solid fa-pen"></i> Edit
                </button>
                <button class="btn-danger btn-small" onclick="openDeleteConfirm('job', ${job.id})">
                    <i class="fa-solid fa-trash"></i> Delete
                </button>
            </div>
        </div>
    `).join('');
}

// WEBSITES PAGE RENDER
window.renderWebsites = function() {
    const grid = document.getElementById('websites-grid');
    if (!grid) return;

    const query = document.getElementById('website-search')?.value.toLowerCase() || '';

    const filtered = state.websites.filter(site =>
        site.name.toLowerCase().includes(query) ||
        site.url.toLowerCase().includes(query)
    );

    if (filtered.length === 0) {
        grid.innerHTML = `
            <div style="grid-column: 1/-1; text-align: center; padding: 60px; color: var(--text-muted);">
                <i class="fa-solid fa-globe" style="font-size: 40px; margin-bottom: 10px; display: block; color: var(--accent);"></i>
                No web sites found matching your search.
            </div>
        `;
        return;
    }

    grid.innerHTML = filtered.map(site => `
        <div class="job-card">
            <div class="job-header">
                <div>
                    <h3 style="font-weight:600; font-size:16px;">${escapeHtml(site.name)}</h3>
                    <p class="job-comp-name">
                        <a href="${site.url}" target="_blank" rel="noopener noreferrer" style="color: var(--info); text-decoration: none; display: inline-flex; align-items: center; gap: 5px;">
                            <i class="fa-solid fa-link" style="font-size: 11px;"></i> ${escapeHtml(site.url)}
                        </a>
                    </p>
                </div>
                <span class="status-pill status-${site.status.toLowerCase()}">${site.status}</span>
            </div>
            <div class="job-details" style="margin-top: 15px;">
                <span style="font-size: 13px; color: var(--text-secondary); display: block; margin-bottom: 5px;">
                    <i class="fa-solid fa-chart-simple" style="color: var(--accent); margin-right: 8px;"></i>
                    Monthly Traffic: <strong>${site.visits.toLocaleString()} visits</strong>
                </span>
                <span style="font-size: 12px; color: var(--text-muted); display: block;">
                    <i class="fa-solid fa-clock-rotate-left" style="color: var(--accent); margin-right: 8px;"></i>
                    Last Checked: ${escapeHtml(site.lastChecked)}
                </span>
            </div>
            <div class="job-actions" style="margin-top: 15px; border-top: 1px solid var(--border-color); padding-top: 15px; display: flex; gap: 8px;">
                <button class="btn-secondary btn-small" onclick="openEditWebsiteModal(${site.id})">
                    <i class="fa-solid fa-pen"></i> Edit
                </button>
                <button class="btn-danger btn-small" onclick="openDeleteConfirm('website', ${site.id})">
                    <i class="fa-solid fa-trash"></i> Delete
                </button>
            </div>
        </div>
    `).join('');
};

// APPLICATIONS PAGE RENDER
function renderApplications() {
    const list = document.getElementById('applications-list');
    if (!list) return;

    if (state.applications.length === 0) {
        list.innerHTML = `
            <div class="empty-state" style="padding: 60px;">
                <i class="fa-solid fa-file-invoice" style="font-size: 40px; margin-bottom: 10px; color: var(--accent);"></i>
                <p>No job applications received yet.</p>
            </div>
        `;
        return;
    }

    list.innerHTML = state.applications.map(app => `
        <div class="app-row">
            <div class="app-applicant">
                <img src="https://i.pravatar.cc/40?img=${app.id + 20}" alt="">
                <div>
                    <h4>${escapeHtml(app.candidate)}</h4>
                    <p>Applied for <strong>${escapeHtml(app.jobTitle)}</strong> at ${escapeHtml(app.company)}</p>
                </div>
            </div>
            <div class="app-meta">
                <span><i class="fa-regular fa-clock"></i> ${app.date}</span>
                <span class="status-pill status-${app.status.toLowerCase()}">${app.status}</span>
            </div>
            <div class="app-actions">
                ${app.status === 'Pending' ? `
                    <button class="btn-success btn-small" onclick="updateAppStatus(${app.id}, 'Shortlisted')">
                        Shortlist
                    </button>
                    <button class="btn-danger btn-small" onclick="updateAppStatus(${app.id}, 'Rejected')">
                        Reject
                    </button>
                ` : app.status === 'Shortlisted' ? `
                    <button class="btn-success btn-small" style="background:#5B3765" onclick="updateAppStatus(${app.id}, 'Hired')">
                        Hire
                    </button>
                    <button class="btn-danger btn-small" onclick="updateAppStatus(${app.id}, 'Rejected')">
                        Reject
                    </button>
                ` : app.status === 'Hired' ? `
                    <span style="font-size:12px; color:var(--success); font-weight:600;"><i class="fa-solid fa-circle-check"></i> Hired</span>
                    <button class="btn-secondary btn-small" onclick="updateAppStatus(${app.id}, 'Pending')" style="margin-left:8px;">
                        Reset
                    </button>
                ` : `
                    <button class="btn-secondary btn-small" onclick="updateAppStatus(${app.id}, 'Pending')">
                        Reset Status
                    </button>
                `}
            </div>
        </div>
    `).join('');
}

// NOTIFICATIONS PAGE RENDER
function renderNotifications() {
    const container = document.getElementById('notifications-full-list');
    if (!container) return;

    if (state.notifications.length === 0) {
        container.innerHTML = `
            <div class="empty-state" style="padding: 80px;">
                <i class="fa-solid fa-bell-slash" style="font-size: 50px; color: var(--accent); opacity: 0.5; margin-bottom: 15px;"></i>
                <h3>All Caught Up!</h3>
                <p>You have no new notifications.</p>
            </div>
        `;
        return;
    }

    container.innerHTML = state.notifications.map(notif => `
        <div class="notification-item ${notif.read ? 'read' : 'unread'}">
            <div style="display: flex; gap: 15px; align-items: center;">
                <div class="notif-circle">
                    <i class="fa-solid ${notif.icon}"></i>
                </div>
                <div>
                    <p class="notif-text">${escapeHtml(notif.text)}</p>
                    <span class="notif-time">${notif.time}</span>
                </div>
            </div>
            <div class="notif-item-actions">
                ${!notif.read ? `
                    <button class="btn-text" onclick="toggleReadNotif(${notif.id})" title="Mark as Read">
                        <i class="fa-regular fa-circle-check"></i>
                    </button>
                ` : `
                    <button class="btn-text" onclick="toggleReadNotif(${notif.id})" title="Mark as Unread" style="opacity: 0.5;">
                        <i class="fa-solid fa-circle-check"></i>
                    </button>
                `}
                <button class="btn-text text-danger" onclick="deleteNotification(${notif.id})" title="Delete">
                    <i class="fa-regular fa-trash-can"></i>
                </button>
            </div>
        </div>
    `).join('');
}

// COMPANY APPROVAL ACTIONS
window.approveCompany = async function(id) {
    try {
        await apiRequest('companies', { id, action: 'approve', method: 'POST' });
        const company = state.companies.find(c => c.id === id);
        if (company) {
            company.status = 'Approved';
            await logNotification('fa-building', `Company approved: ${company.name}`);
            renderCompanies();
            updateDashboardCounters();
        }
    } catch (err) {
        alert(err.message);
    }
};

window.rejectCompany = async function(id) {
    try {
        await apiRequest('companies', { id, action: 'reject', method: 'POST' });
        const company = state.companies.find(c => c.id === id);
        if (company) {
            company.status = 'Rejected';
            await logNotification('fa-building', `Company application rejected: ${company.name}`);
            renderCompanies();
            updateDashboardCounters();
        }
    } catch (err) {
        alert(err.message);
    }
};

// APPLICATION STATUS UPDATE
window.updateAppStatus = async function(id, newStatus) {
    try {
        await apiRequest('applications', { id, action: 'status', method: 'POST', body: { status: newStatus } });
        const app = state.applications.find(a => a.id === id);
        if (app) {
            app.status = newStatus;
            await logNotification('fa-file-invoice', `Application for ${app.jobTitle} status updated to: ${newStatus}`);
            renderApplications();
            updateDashboardCounters();
        }
    } catch (err) {
        alert(err.message);
    }
};

// NOTIFICATION LOGGING & TOGGLES
async function logNotification(icon, text) {
    try {
        await apiRequest('notifications', { method: 'POST', body: { icon, text } });
        const fresh = await apiRequest('notifications');
        state.notifications = fresh.map(n => ({
            id: Number(n.id), icon: n.icon, text: n.text, time: n.time, read: !!n.read
        }));
        renderNotifications();
        updateDashboardActivities();
    } catch (err) {
        console.error('Failed to log notification:', err);
    }
}

window.toggleReadNotif = async function(id) {
    try {
        await apiRequest('notifications', { id, action: 'toggle', method: 'POST' });
        const notif = state.notifications.find(n => n.id === id);
        if (notif) {
            notif.read = !notif.read;
            renderNotifications();
            updateDashboardActivities();
        }
    } catch (err) {
        alert(err.message);
    }
};

window.deleteNotification = async function(id) {
    try {
        await apiRequest('notifications', { id, method: 'DELETE' });
        state.notifications = state.notifications.filter(n => n.id !== id);
        renderNotifications();
        updateDashboardActivities();
    } catch (err) {
        alert(err.message);
    }
};

// CHARTS IMPLEMENTATION (CHART.JS)
function initDashboardCharts() {
    const ctx = document.getElementById('userRegistrationsChart');
    if (!ctx) return;

    if (dashboardChart) {
        dashboardChart.destroy();
    }

    const ctx2d = ctx.getContext('2d');
    const grad = ctx2d.createLinearGradient(0, 0, 0, 300);
    grad.addColorStop(0, 'rgba(91, 55, 101, 0.85)');
    grad.addColorStop(1, 'rgba(186, 136, 174, 0.2)');

    dashboardChart = new Chart(ctx, {
        type: 'bar',
        data: {
            labels: state.chartData.months,
            datasets: [{
                label: 'User Registrations',
                data: state.chartData.registrations,
                backgroundColor: grad,
                borderColor: '#5B3765',
                borderWidth: 2,
                borderRadius: 8,
                borderSkipped: false
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: { display: false }
            },
            scales: {
                y: {
                    grid: { color: 'rgba(0, 0, 0, 0.05)' },
                    ticks: { color: 'gray', font: { family: 'Poppins' } }
                },
                x: {
                    grid: { display: false },
                    ticks: { color: 'gray', font: { family: 'Poppins' } }
                }
            }
        }
    });
}

function initReportsCharts() {
    const ctx = document.getElementById('registrationTrendsChart');
    if (!ctx) return;

    if (reportsChart) {
        reportsChart.destroy();
    }

    const ctx2d = ctx.getContext('2d');
    const grad = ctx2d.createLinearGradient(0, 0, 0, 300);
    grad.addColorStop(0, 'rgba(91, 55, 101, 0.4)');
    grad.addColorStop(1, 'rgba(91, 55, 101, 0.01)');

    reportsChart = new Chart(ctx, {
        type: 'line',
        data: {
            labels: state.chartData.months,
            datasets: [{
                label: 'Registrations',
                data: state.chartData.registrations,
                fill: true,
                backgroundColor: grad,
                borderColor: '#5B3765',
                tension: 0.4,
                pointBackgroundColor: '#BA88AE',
                pointHoverRadius: 8
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: {
                    labels: { font: { family: 'Poppins' } }
                }
            },
            scales: {
                y: {
                    grid: { color: 'rgba(0, 0, 0, 0.05)' },
                    ticks: { font: { family: 'Poppins' } }
                },
                x: {
                    grid: { color: 'rgba(0, 0, 0, 0.05)' },
                    ticks: { font: { family: 'Poppins' } }
                }
            }
        }
    });
}

// MODAL OPENERS
window.openAddUserModal = function() {
    activeModalType = 'user';
    currentEditId = null;
    document.getElementById('user-modal-title').innerText = 'Add New User';
    document.getElementById('user-form').reset();
    document.getElementById('user-modal').classList.add('modal-visible');
};

window.openEditUserModal = function(id) {
    activeModalType = 'user';
    currentEditId = id;
    const user = state.users.find(u => u.id === id);
    if (!user) return;

    document.getElementById('user-modal-title').innerText = 'Edit User';
    document.getElementById('user-name').value = user.name;
    document.getElementById('user-email').value = user.email;
    document.getElementById('user-role').value = user.role;
    document.getElementById('user-status').value = user.status;

    document.getElementById('user-modal').classList.add('modal-visible');
};

window.openAddCompanyModal = function() {
    activeModalType = 'company';
    currentEditId = null;
    document.getElementById('company-modal-title').innerText = 'Add New Company';
    document.getElementById('company-form').reset();
    document.getElementById('company-modal').classList.add('modal-visible');
};

window.openEditCompanyModal = function(id) {
    activeModalType = 'company';
    currentEditId = id;
    const c = state.companies.find(comp => comp.id === id);
    if (!c) return;

    document.getElementById('company-modal-title').innerText = 'Edit Company';
    document.getElementById('company-name').value = c.name;
    document.getElementById('company-email').value = c.email;
    document.getElementById('company-industry').value = c.industry;
    document.getElementById('company-status').value = c.status;

    document.getElementById('company-modal').classList.add('modal-visible');
};

window.openAddJobModal = function() {
    activeModalType = 'job';
    currentEditId = null;
    document.getElementById('job-modal-title').innerText = 'Create Job Post';
    document.getElementById('job-form').reset();
    document.getElementById('job-modal').classList.add('modal-visible');
};

window.openEditJobModal = function(id) {
    activeModalType = 'job';
    currentEditId = id;
    const j = state.jobs.find(job => job.id === id);
    if (!j) return;

    document.getElementById('job-modal-title').innerText = 'Edit Job Post';
    document.getElementById('job-title').value = j.title;
    document.getElementById('job-company').value = j.company;
    document.getElementById('job-type').value = j.type;
    document.getElementById('job-status').value = j.status;

    document.getElementById('job-modal').classList.add('modal-visible');
};

window.openAddWebsiteModal = function() {
    activeModalType = 'website';
    currentEditId = null;
    document.getElementById('website-modal-title').innerText = 'Add New Web Site';
    document.getElementById('website-form').reset();
    document.getElementById('website-modal').classList.add('modal-visible');
};

window.openEditWebsiteModal = function(id) {
    activeModalType = 'website';
    currentEditId = id;
    const w = state.websites.find(site => site.id === id);
    if (!w) return;

    document.getElementById('website-modal-title').innerText = 'Edit Web Site';
    document.getElementById('website-name').value = w.name;
    document.getElementById('website-url').value = w.url;
    document.getElementById('website-visits').value = w.visits;
    document.getElementById('website-status').value = w.status;

    document.getElementById('website-modal').classList.add('modal-visible');
};

window.openDeleteConfirm = function(type, id) {
    currentDeleteTarget = { type, id };
    let details = '';
    if (type === 'user') {
        const user = state.users.find(u => u.id === id);
        details = `User "${user?.name}"`;
    } else if (type === 'company') {
        const c = state.companies.find(comp => comp.id === id);
        details = `Company "${c?.name}"`;
    } else if (type === 'job') {
        const j = state.jobs.find(job => job.id === id);
        details = `Job Post "${j?.title}"`;
    } else if (type === 'website') {
        const w = state.websites.find(site => site.id === id);
        details = `Web Site "${w?.name}"`;
    }

    document.getElementById('delete-modal-details').innerText = details;
    document.getElementById('delete-modal').classList.add('modal-visible');
};

function closeModal() {
    document.querySelectorAll('.modal-overlay').forEach(overlay => {
        overlay.classList.remove('modal-visible');
    });
    activeModalType = '';
    currentEditId = null;
}

// FORM SUBMISSIONS
async function handleUserSubmit(e) {
    e.preventDefault();
    const name = document.getElementById('user-name').value.trim();
    const email = document.getElementById('user-email').value.trim();
    const role = document.getElementById('user-role').value;
    const status = document.getElementById('user-status').value;

    if (!name || !email) return;

    try {
        if (currentEditId !== null) {
            await apiRequest('users', { id: currentEditId, method: 'PUT', body: { name, email, role, status } });
            const user = state.users.find(u => u.id === currentEditId);
            if (user) {
                user.name = name; user.email = email; user.role = role; user.status = status;
            }
            await logNotification('fa-user-pen', `Updated user: ${name}`);
        } else {
            const row = await apiRequest('users', { method: 'POST', body: { name, email, role, status } });
            state.users.push({ id: Number(row.id), name: row.name, email: row.email, role: row.role, status: row.status });
            await logNotification('fa-user-plus', `Added user: ${name}`);
        }

        closeModal();
        renderUsers();
        updateDashboardCounters();
    } catch (err) {
        alert(err.message);
    }
}

async function handleCompanySubmit(e) {
    e.preventDefault();
    const name = document.getElementById('company-name').value.trim();
    const email = document.getElementById('company-email').value.trim();
    const industry = document.getElementById('company-industry').value.trim();
    const status = document.getElementById('company-status').value;

    if (!name || !email) return;

    try {
        if (currentEditId !== null) {
            await apiRequest('companies', { id: currentEditId, method: 'PUT', body: { name, email, industry, status } });
            const c = state.companies.find(comp => comp.id === currentEditId);
            if (c) {
                c.name = name; c.email = email; c.industry = industry; c.status = status;
            }
            await logNotification('fa-building-circle-check', `Updated company: ${name}`);
        } else {
            const row = await apiRequest('companies', { method: 'POST', body: { name, email, industry, status } });
            state.companies.push({ id: Number(row.id), name: row.name, email: row.email, industry: row.industry, status: row.status });
            await logNotification('fa-building', `Added company: ${name}`);
        }

        closeModal();
        renderCompanies();
        updateDashboardCounters();
    } catch (err) {
        alert(err.message);
    }
}

async function handleJobSubmit(e) {
    e.preventDefault();
    const title = document.getElementById('job-title').value.trim();
    const company = document.getElementById('job-company').value.trim();
    const type = document.getElementById('job-type').value;
    const status = document.getElementById('job-status').value;

    if (!title || !company) return;

    try {
        if (currentEditId !== null) {
            const j = state.jobs.find(job => job.id === currentEditId);
            const post_date = j ? j.date : new Date().toISOString().split('T')[0];
            await apiRequest('jobs', { id: currentEditId, method: 'PUT', body: { title, company, type, status, post_date } });
            if (j) {
                j.title = title; j.company = company; j.type = type; j.status = status;
            }
            await logNotification('fa-briefcase', `Updated job post: ${title}`);
        } else {
            const post_date = new Date().toISOString().split('T')[0];
            const row = await apiRequest('jobs', { method: 'POST', body: { title, company, type, status, post_date } });
            state.jobs.push({ id: Number(row.id), title: row.title, company: row.company, type: row.type, status: row.status, date: row.post_date });
            await logNotification('fa-briefcase', `Created job post: ${title}`);
        }

        closeModal();
        renderJobPosts();
        updateDashboardCounters();
    } catch (err) {
        alert(err.message);
    }
}

async function handleWebsiteSubmit(e) {
    e.preventDefault();
    const name = document.getElementById('website-name').value.trim();
    const url = document.getElementById('website-url').value.trim();
    const visits = parseInt(document.getElementById('website-visits').value) || 0;
    const status = document.getElementById('website-status').value;

    if (!name || !url) return;

    try {
        if (currentEditId !== null) {
            await apiRequest('websites', { id: currentEditId, method: 'PUT', body: { name, url, visits, status } });
            const w = state.websites.find(site => site.id === currentEditId);
            if (w) {
                w.name = name; w.url = url; w.visits = visits; w.status = status;
            }
            await logNotification('fa-globe', `Updated website: ${name}`);
        } else {
            const row = await apiRequest('websites', { method: 'POST', body: { name, url, visits, status, last_checked: 'Just now' } });
            state.websites.push({ id: Number(row.id), name: row.name, url: row.url, status: row.status, visits: Number(row.visits), lastChecked: row.last_checked });
            await logNotification('fa-globe', `Added website: ${name}`);
        }

        closeModal();
        renderWebsites();
        updateDashboardCounters();
    } catch (err) {
        alert(err.message);
    }
}

// EXECUTE DELETE FROM CONFIRM MODAL
async function executeDelete() {
    if (!currentDeleteTarget) return;

    const { type, id } = currentDeleteTarget;
    try {
        if (type === 'user') {
            const user = state.users.find(u => u.id === id);
            await apiRequest('users', { id, method: 'DELETE' });
            state.users = state.users.filter(u => u.id !== id);
            await logNotification('fa-user-minus', `Deleted user: ${user?.name}`);
            renderUsers();
        } else if (type === 'company') {
            const c = state.companies.find(comp => comp.id === id);
            await apiRequest('companies', { id, method: 'DELETE' });
            state.companies = state.companies.filter(comp => comp.id !== id);
            await logNotification('fa-building-circle-xmark', `Deleted company: ${c?.name}`);
            renderCompanies();
        } else if (type === 'job') {
            const j = state.jobs.find(job => job.id === id);
            await apiRequest('jobs', { id, method: 'DELETE' });
            state.jobs = state.jobs.filter(job => job.id !== id);
            await logNotification('fa-briefcase', `Deleted job post: ${j?.title}`);
            renderJobPosts();
        } else if (type === 'website') {
            const w = state.websites.find(site => site.id === id);
            await apiRequest('websites', { id, method: 'DELETE' });
            state.websites = state.websites.filter(site => site.id !== id);
            await logNotification('fa-globe', `Deleted website: ${w?.name}`);
            renderWebsites();
        }

        closeModal();
        updateDashboardCounters();
        currentDeleteTarget = null;
    } catch (err) {
        alert(err.message);
    }
}

// CONVERSATIONS RENDER
window.renderConversations = function() {
    const list = document.getElementById('chat-threads-list');
    if (!list) return;

    const query = document.getElementById('chat-search-input')?.value.toLowerCase() || '';

    const filtered = state.conversations.filter(chat =>
        chat.user.name.toLowerCase().includes(query) ||
        chat.user.role.toLowerCase().includes(query)
    );

    list.innerHTML = filtered.map(chat => {
        const lastMsg = chat.messages[chat.messages.length - 1];
        const snippet = lastMsg ? lastMsg.text : 'No messages yet';
        const time = lastMsg ? lastMsg.time : '';
        const isActive = chat.id === state.activeChatId;

        return `
            <div class="chat-thread-item ${isActive ? 'active' : ''}" onclick="selectActiveChat(${chat.id})">
                <div class="chat-thread-avatar">
                    <img src="${chat.user.avatar}" alt="">
                    <span class="chat-thread-status ${chat.user.status === 'offline' ? 'offline' : ''}"></span>
                </div>
                <div class="chat-thread-info">
                    <div class="chat-thread-header">
                        <span class="chat-thread-name">${escapeHtml(chat.user.name)}</span>
                        <span class="chat-thread-time">${time}</span>
                    </div>
                    <div class="chat-thread-snippet-container">
                        <span class="chat-thread-snippet">${escapeHtml(snippet)}</span>
                        ${chat.unread > 0 ? `<span class="chat-thread-badge">${chat.unread}</span>` : ''}
                    </div>
                </div>
            </div>
        `;
    }).join('');

    renderActiveChatWindow();
};

window.selectActiveChat = function(id) {
    state.activeChatId = id;
    const chat = state.conversations.find(c => c.id === id);
    if (chat && chat.unread > 0) {
        chat.unread = 0;
        apiRequest('conversations', { id, action: 'read', method: 'POST' }).catch(() => {});
    }
    renderConversations();
};

function renderActiveChatWindow() {
    const container = document.getElementById('chat-active-area');
    if (!container) return;

    const chat = state.conversations.find(c => c.id === state.activeChatId);
    if (!chat) {
        container.innerHTML = `
            <div class="chat-empty-state">
                <i class="fa-solid fa-comments"></i>
                <h3>Select a conversation</h3>
                <p>Click on any user in the sidebar to start chatting.</p>
            </div>
        `;
        return;
    }

    container.innerHTML = `
        <div class="chat-active-header">
            <div class="chat-active-user-info">
                <img src="${chat.user.avatar}" alt="" class="chat-active-user-avatar">
                <div class="chat-active-user-details">
                    <h4>${escapeHtml(chat.user.name)}</h4>
                    <p>${escapeHtml(chat.user.role)} • <span style="text-transform: capitalize; color: ${chat.user.status === 'online' ? 'var(--success)' : 'var(--text-muted)'}">${chat.user.status}</span></p>
                </div>
            </div>
            <div class="chat-active-actions">
                <button class="btn-icon edit-btn" onclick="alert('Calling user...')"><i class="fa-solid fa-phone"></i></button>
                <button class="btn-icon edit-btn" onclick="alert('Starting video chat...')"><i class="fa-solid fa-video"></i></button>
            </div>
        </div>

        <div class="chat-messages-body" id="chat-messages-body">
            ${chat.messages.map(msg => `
                <div class="chat-message-bubble ${msg.sender === 'user' ? 'received' : 'sent'}">
                    <p>${escapeHtml(msg.text)}</p>
                    <div class="chat-message-time">${msg.time}</div>
                </div>
            `).join('')}
        </div>

        <form class="chat-input-bar" id="chat-input-form" onsubmit="handleSendChatMessage(event)">
            <input type="text" class="chat-input-control" id="chat-message-input" placeholder="Type a message..." required autocomplete="off">
            <button type="submit" class="chat-send-btn">
                <i class="fa-solid fa-paper-plane"></i>
            </button>
        </form>
    `;

    // Scroll to bottom of chat body
    const body = document.getElementById('chat-messages-body');
    if (body) {
        body.scrollTop = body.scrollHeight;
    }
}

window.handleSendChatMessage = async function(e) {
    e.preventDefault();
    const input = document.getElementById('chat-message-input');
    if (!input) return;
    const text = input.value.trim();
    if (!text) return;

    const chat = state.conversations.find(c => c.id === state.activeChatId);
    if (!chat) return;

    try {
        const result = await apiRequest('messages', { method: 'POST', body: { conversation_id: chat.id, sender: 'admin', text } });
        chat.messages.push(result.message);
        input.value = '';
        renderConversations();
    } catch (err) {
        alert(err.message);
    }
};

// SETTINGS / PROFILE
function populateSettingsForm() {
    const nameEl = document.getElementById('settings-name');
    const emailEl = document.getElementById('settings-email');
    const roleEl = document.getElementById('settings-role');
    const alertEl = document.getElementById('settings-alert-pref');
    const displayName = document.getElementById('settings-display-name');
    const displayRole = document.getElementById('settings-display-role');
    const avatarEl = document.getElementById('settings-avatar');

    if (nameEl) nameEl.value = state.admin.name || '';
    if (emailEl) emailEl.value = state.admin.email || '';
    if (roleEl) roleEl.value = state.admin.role || '';
    if (alertEl && state.admin.alert_pref) alertEl.value = state.admin.alert_pref;
    if (displayName) displayName.innerText = state.admin.name || 'Admin User';
    if (displayRole) displayRole.innerText = state.admin.role || 'Administrator';
    if (avatarEl) avatarEl.src = state.admin.avatar || avatarEl.src;
}

async function handleSettingsSubmit(e) {
    e.preventDefault();
    const name = document.getElementById('settings-name').value.trim();
    const email = document.getElementById('settings-email').value.trim();
    const password = document.getElementById('settings-password').value;
    const alert_pref = document.getElementById('settings-alert-pref').value;

    if (!name || !email) return;

    try {
        await apiRequest('settings', { method: 'POST', body: { name, email, password, alert_pref } });
        state.admin.name = name;
        state.admin.email = email;
        state.admin.alert_pref = alert_pref;
        document.getElementById('settings-password').value = '';
        syncTopbarProfile();
        populateSettingsForm();
        await logNotification('fa-user-gear', 'Admin profile settings updated');
        alert('Profile preferences updated successfully.');
    } catch (err) {
        alert(err.message);
    }
}

// UTILITY: HTML escape to prevent XSS in rendered content
function escapeHtml(str) {
    if (typeof str !== 'string') return str;
    return str
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#039;');
}
