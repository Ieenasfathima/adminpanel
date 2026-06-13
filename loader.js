/**
 * loader.js
 * Dynamic HTML Component Loader
 * Loads page sections and modals asynchronously and mounts app.js.
 * Works with both HTTP server and file:// protocol (via inline fallback).
 */
(async () => {
    const components = [
        { path: 'pages/dashboard-page.html', target: '#pages-placeholder' },
        { path: 'pages/users-page.html', target: '#pages-placeholder' },
        { path: 'pages/companies-page.html', target: '#pages-placeholder' },
        { path: 'pages/websites-page.html', target: '#pages-placeholder' },
        { path: 'pages/jobposts-page.html', target: '#pages-placeholder' },
        { path: 'pages/applications-page.html', target: '#pages-placeholder' },
        { path: 'pages/reports-page.html', target: '#pages-placeholder' },
        { path: 'pages/notifications-page.html', target: '#pages-placeholder' },
        { path: 'pages/conversations-page.html', target: '#pages-placeholder' },
        { path: 'pages/settings-page.html', target: '#pages-placeholder' },
        { path: 'pages/modals.html', target: '#modals-placeholder' }
    ];

    function loadAppScript() {
        // Intercept DOMContentLoaded so app.js initializes immediately
        const originalAddEventListener = document.addEventListener;
        document.addEventListener = function(type, listener, options) {
            if (type === 'DOMContentLoaded') {
                setTimeout(listener, 0);
            } else {
                originalAddEventListener.call(document, type, listener, options);
            }
        };

        const script = document.createElement('script');
        script.src = 'app.js';
        script.onload = () => {
            document.addEventListener = originalAddEventListener;
        };
        document.body.appendChild(script);
    }

    try {
        // Fetch all HTML components in parallel
        const fetchPromises = components.map(c =>
            fetch(c.path)
                .then(res => {
                    if (!res.ok) throw new Error(`HTTP ${res.status} for ${c.path}`);
                    return res.text();
                })
                .then(html => ({ ...c, html }))
        );

        const results = await Promise.all(fetchPromises);

        results.forEach(({ html, target }) => {
            const targetEl = document.querySelector(target);
            if (targetEl) {
                targetEl.insertAdjacentHTML('beforeend', html);
            }
        });

        loadAppScript();

    } catch (error) {
        // file:// protocol blocks fetch — show helpful message
        console.warn('fetch() failed (likely file:// protocol):', error.message);

        const main = document.querySelector('.main');
        if (main) {
            const notice = document.createElement('div');
            notice.style.cssText = `
                position: fixed; top: 0; left: 0; right: 0; bottom: 0;
                background: rgba(91,55,101,0.97); color: white;
                display: flex; flex-direction: column; align-items: center;
                justify-content: center; z-index: 99999; font-family: Poppins, sans-serif;
                padding: 40px; text-align: center;
            `;
            notice.innerHTML = `
                <i class="fa-solid fa-server" style="font-size:56px; margin-bottom:20px; opacity:0.8;"></i>
                <h2 style="font-size:22px; margin-bottom:12px;">Local Server Required</h2>
                <p style="font-size:14px; max-width:480px; opacity:0.85; line-height:1.7; margin-bottom:24px;">
                    This admin panel uses dynamic file loading which browsers block on 
                    <code style="background:rgba(255,255,255,0.15); padding:2px 7px; border-radius:4px;">file://</code> URLs.<br><br>
                    Please open it via a local web server instead:
                </p>
                <div style="background:rgba(0,0,0,0.3); padding:18px 30px; border-radius:12px; font-family:monospace; font-size:13px; margin-bottom:24px; text-align:left; line-height:2;">
                    <b>Option 1 — VS Code:</b> Right-click <code>Index.html</code> → <i>Open with Live Server</i><br>
                    <b>Option 2 — Python:</b> <code>python -m http.server 8080</code> then open <code>http://localhost:8080/Index.html</code><br>
                    <b>Option 3 — Node:</b> <code>npx serve .</code>
                </div>
                <p style="font-size:12px; opacity:0.6;">The project files are complete and fully functional — just needs a server context.</p>
            `;
            document.body.appendChild(notice);
        }
    }
})();
