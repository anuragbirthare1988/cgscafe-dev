window.onload = async () => {
    if (!(await requireLogin())) return;

    // Check if ADMIN_MODULES is loaded to prevent the ReferenceError
    if (typeof ADMIN_MODULES !== 'undefined') {
        renderDashboard();
    } else {
        console.error("Dashboard data (ADMIN_MODULES) failed to load.");
    }
};

// A tile is live as soon as its module has a real url; no flag to flip.
// Empty, "#" or javascript: urls render as a faded, inert "Coming soon" tile.
function isLiveUrl(url) {
    const u = String(url == null ? '' : url).trim();
    return u !== '' && u !== '#' && !/^javascript:/i.test(u);
}

function renderDashboard() {
    const grid = document.getElementById('admin-grid');
    if (!grid || !Array.isArray(ADMIN_MODULES)) return;
    grid.innerHTML = ADMIN_MODULES.map(mod => isLiveUrl(mod.url) ? `
        <div class="tile" onclick="location.href='${mod.url}'">
            <div class="tile-badge">${mod.icon}</div>
            <div class="tile-content">
                <h2>${mod.title}</h2>
                <p>${mod.subtitle}</p>
            </div>
        </div>
    ` : `
        <div class="tile is-disabled" aria-disabled="true" title="Coming soon">
            <div class="tile-badge">${mod.icon}</div>
            <div class="tile-content">
                <h2>${mod.title}</h2>
                <p>${mod.subtitle}</p>
                <span class="tile-soon">Coming soon</span>
            </div>
        </div>
    `).join('');
}