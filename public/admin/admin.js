(() => {
    const $ = (sel, root = document) => root.querySelector(sel);
    const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

    const state = { days: 30, stats: null, showTable: false };

    // ==========================================
    // HELPERS
    // ==========================================
    async function api(path, options = {}) {
        const res = await fetch(`/api/admin${path}`, {
            credentials: 'same-origin',
            headers: options.body ? { 'Content-Type': 'application/json' } : {},
            ...options,
            body: options.body ? JSON.stringify(options.body) : undefined
        });
        const data = await res.json().catch(() => ({}));
        if (res.status === 401 && path !== '/login') {
            showLogin();
            throw new Error('Session expired. Please sign in again.');
        }
        if (!res.ok) throw new Error(data.error || `Request failed (${res.status})`);
        return data;
    }

    let toastTimer;
    function toast(message, isError = false) {
        const el = $('#toast');
        el.textContent = message;
        el.className = `toast show${isError ? ' error' : ''}`;
        clearTimeout(toastTimer);
        toastTimer = setTimeout(() => (el.className = 'toast'), 2800);
    }

    function esc(str) {
        return String(str ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    }

    const fmt = n => Number(n || 0).toLocaleString();
    const fmtDay = iso => new Date(`${iso}T00:00:00Z`).toLocaleDateString(undefined, { month: 'short', day: 'numeric', timeZone: 'UTC' });
    function fmtTime(ts) {
        const d = new Date(ts);
        const diff = (Date.now() - d.getTime()) / 1000;
        if (diff < 60) return 'just now';
        if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
        if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
        return d.toLocaleString(undefined, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
    }
    const pinLink = id => `https://www.pinterest.com/pin/${encodeURIComponent(id)}/`;

    // ==========================================
    // AUTH
    // ==========================================
    function showLogin() {
        $('#app-view').classList.add('hidden');
        $('#login-view').classList.remove('hidden');
        $('#login-password').focus();
    }

    function showApp() {
        $('#login-view').classList.add('hidden');
        $('#app-view').classList.remove('hidden');
        loadAll();
    }

    $('#login-form').addEventListener('submit', async e => {
        e.preventDefault();
        const btn = $('#login-btn');
        const err = $('#login-error');
        err.classList.add('hidden');
        btn.disabled = true;
        btn.textContent = 'Signing in…';
        try {
            await api('/login', { method: 'POST', body: { password: $('#login-password').value } });
            $('#login-password').value = '';
            showApp();
        } catch (ex) {
            err.textContent = ex.message;
            err.classList.remove('hidden');
        } finally {
            btn.disabled = false;
            btn.textContent = 'Sign in';
        }
    });

    $('#logout-btn').addEventListener('click', async () => {
        await api('/logout', { method: 'POST' }).catch(() => {});
        showLogin();
    });

    // ==========================================
    // NAVIGATION
    // ==========================================
    function switchView(view) {
        $$('.tab').forEach(t => t.classList.toggle('active', t.dataset.view === view));
        $$('.view').forEach(v => v.classList.toggle('hidden', v.id !== `view-${view}`));
        if (location.hash !== `#${view}`) history.replaceState(null, '', `#${view}`);
        if (view === 'overview' && state.stats) renderChart(state.stats.daily);
    }
    $$('.tab').forEach(t => t.addEventListener('click', () => switchView(t.dataset.view)));

    function loadAll() {
        const initial = (location.hash || '#overview').slice(1);
        switchView(['overview', 'controls', 'blocklist'].includes(initial) ? initial : 'overview');
        loadStats();
        loadSettings();
        loadBlocklist();
    }

    // ==========================================
    // ANALYTICS
    // ==========================================
    $$('#range-picker button').forEach(b => b.addEventListener('click', () => {
        $$('#range-picker button').forEach(x => x.classList.toggle('active', x === b));
        state.days = Number(b.dataset.days);
        loadStats();
    }));

    $('#toggle-table').addEventListener('click', () => {
        state.showTable = !state.showTable;
        $('#toggle-table').setAttribute('aria-pressed', String(state.showTable));
        $('#chart').classList.toggle('hidden', state.showTable);
        $('#chart-table').classList.toggle('hidden', !state.showTable);
    });

    $('#clear-stats').addEventListener('click', async () => {
        if (!confirm('Delete all recorded analytics? This cannot be undone.')) return;
        try {
            await api('/stats', { method: 'DELETE' });
            toast('Analytics cleared');
            loadStats();
        } catch (ex) { toast(ex.message, true); }
    });

    async function loadStats() {
        try {
            state.stats = await api(`/stats?days=${state.days}`);
            renderStats();
        } catch (ex) {
            toast(ex.message, true);
        }
    }

    function setKpi(key, value) {
        const el = $(`[data-k="${key}"]`);
        if (el) el.textContent = value;
    }

    function renderStats() {
        const { totals, daily, topErrors, topPins, recent } = state.stats;
        const completed = totals.lookups_ok + totals.lookups_failed;
        setKpi('lookups', fmt(totals.lookups));
        setKpi('rate', completed ? `${Math.round((totals.lookups_ok / completed) * 100)}%` : '–');
        setKpi('rate-sub', `${fmt(totals.lookups_ok)} found · ${fmt(totals.lookups_failed)} failed`);
        setKpi('downloads', fmt(totals.downloads));
        setKpi('downloads-sub', totals.downloads_failed ? `${fmt(totals.downloads_failed)} failed downloads` : 'No failed downloads');
        setKpi('rejected', fmt(totals.lookups_rejected));

        renderChart(daily);
        renderChartTable(daily);

        // Top pins
        const maxPin = Math.max(1, ...topPins.map(p => p.count));
        $('#top-pins').innerHTML = topPins.length ? topPins.map(p => `
            <li class="rank-item">
                <span class="rank-label"><a href="${pinLink(p.pin_id)}" target="_blank" rel="noopener noreferrer">Pin ${esc(p.pin_id)}</a></span>
                <span class="rank-actions">
                    <span class="rank-count">${fmt(p.count)}</span>
                    <button class="icon-btn" title="Block this pin" data-block-pin="${esc(p.pin_id)}"><i class="fa-solid fa-ban"></i></button>
                </span>
                <span class="rank-bar"><span style="width:${(p.count / maxPin) * 100}%"></span></span>
            </li>`).join('') : '<li class="empty">No successful lookups in this period.</li>';

        // Top errors
        const maxErr = Math.max(1, ...topErrors.map(e => e.count));
        $('#top-errors').classList.add('errors');
        $('#top-errors').innerHTML = topErrors.length ? topErrors.map(e => `
            <li class="rank-item">
                <span class="rank-label" title="${esc(e.error)}">${esc(e.error)}</span>
                <span class="rank-count">${fmt(e.count)}</span>
                <span class="rank-bar"><span style="width:${(e.count / maxErr) * 100}%"></span></span>
            </li>`).join('') : '<li class="empty">No errors in this period. 🎉</li>';

        // Recent activity
        const statusLabel = { success: 'Success', error: 'Failed', blocked: 'Blocked', maintenance: 'Paused' };
        const statusIcon = { success: 'fa-circle-check', error: 'fa-circle-xmark', blocked: 'fa-ban', maintenance: 'fa-screwdriver-wrench' };
        $('#recent-body').innerHTML = recent.length ? recent.map(r => {
            const target = r.pin_id
                ? `<a href="${pinLink(r.pin_id)}" target="_blank" rel="noopener noreferrer">Pin ${esc(r.pin_id)}</a>`
                : `<span title="${esc(r.url)}">${esc(r.url || '—')}</span>`;
            return `<tr>
                <td title="${esc(new Date(r.created_at).toLocaleString())}">${esc(fmtTime(r.created_at))}</td>
                <td>${r.kind === 'download' ? '<i class="fa-solid fa-download"></i> Download' : '<i class="fa-solid fa-magnifying-glass"></i> Lookup'}</td>
                <td><span class="badge ${esc(r.status)}"><i class="fa-solid ${statusIcon[r.status] || 'fa-circle'}"></i>${esc(statusLabel[r.status] || r.status)}</span></td>
                <td class="truncate">${target}</td>
                <td class="truncate muted" title="${esc(r.error)}">${esc(r.error || '')}</td>
            </tr>`;
        }).join('') : '<tr><td colspan="5" class="empty">No activity recorded yet. Activity appears here as visitors use the downloader.</td></tr>';
    }

    $('#top-pins').addEventListener('click', e => {
        const btn = e.target.closest('[data-block-pin]');
        if (!btn) return;
        switchView('blocklist');
        $('#block-pattern').value = btn.dataset.blockPin;
        $('#block-reason').focus();
    });

    function renderChartTable(daily) {
        const rows = [...daily].reverse().map(d => `<tr><td>${esc(fmtDay(d.day))}</td><td class="num">${fmt(d.ok)}</td><td class="num">${fmt(d.failed)}</td><td class="num">${fmt(d.downloads)}</td></tr>`).join('');
        $('#chart-table').innerHTML = `<table class="data-table"><thead><tr><th>Date (UTC)</th><th class="num">Successful</th><th class="num">Failed or rejected</th><th class="num">Downloads</th></tr></thead><tbody>${rows}</tbody></table>`;
    }

    function niceMax(v) {
        if (v <= 4) return 4;
        const pow = Math.pow(10, Math.floor(Math.log10(v)));
        const n = v / pow;
        const step = n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10;
        return step * pow;
    }

    // Bar path with rounded top corners only (data end); square at the baseline side.
    function barPath(x, y, w, h, r) {
        r = Math.min(r, w / 2, h);
        if (h <= 0) return '';
        return `M${x},${y + h}V${y + r}Q${x},${y} ${x + r},${y}H${x + w - r}Q${x + w},${y} ${x + w},${y + r}V${y + h}Z`;
    }

    function renderChart(daily) {
        const el = $('#chart');
        const tooltip = $('#chart-tooltip');
        const W = el.clientWidth || 800;
        const H = el.clientHeight || 280;
        const m = { top: 10, right: 8, bottom: 26, left: 36 };
        const pw = W - m.left - m.right;
        const ph = H - m.top - m.bottom;
        const maxV = Math.max(...daily.map(d => d.ok + d.failed), 0);

        if (maxV === 0) {
            el.innerHTML = '<div class="chart-empty">No lookups recorded in this period yet.</div>';
            return;
        }

        const yMax = niceMax(maxV);
        const ticks = 4;
        const y = v => m.top + ph - (v / yMax) * ph;
        const slot = pw / daily.length;
        const bw = Math.max(2, Math.min(28, slot * 0.68));
        const GAP = 2;

        let svg = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Stacked bar chart of daily pin lookups, successful versus failed">`;
        for (let i = 0; i <= ticks; i++) {
            const v = (yMax / ticks) * i;
            const yy = y(v);
            svg += `<line class="grid-line" x1="${m.left}" x2="${W - m.right}" y1="${yy}" y2="${yy}"/>`;
            svg += `<text class="axis-text" x="${m.left - 8}" y="${yy + 4}" text-anchor="end">${fmt(v)}</text>`;
        }

        const labelEvery = Math.ceil(daily.length / Math.max(2, Math.floor(pw / 70)));
        daily.forEach((d, i) => {
            const cx = m.left + slot * i + slot / 2;
            const x = cx - bw / 2;
            const okH = (d.ok / yMax) * ph;
            const failH = (d.failed / yMax) * ph;
            const base = m.top + ph;
            svg += `<rect class="hover-band hidden" data-band="${i}" x="${m.left + slot * i}" y="${m.top}" width="${slot}" height="${ph}"/>`;
            if (d.ok > 0) {
                svg += `<path fill="var(--series-1)" d="${barPath(x, base - okH, bw, okH, d.failed > 0 ? 0 : 4)}"/>`;
            }
            if (d.failed > 0) {
                const top = base - okH - (d.ok > 0 ? GAP : 0) - failH;
                svg += `<path fill="var(--series-2)" d="${barPath(x, top, bw, failH, 4)}"/>`;
            }
            const isLast = i === daily.length - 1;
            if (i % labelEvery === 0 || (isLast && i % labelEvery >= labelEvery / 2)) {
                svg += `<text class="axis-text" x="${cx}" y="${H - 6}" text-anchor="middle">${esc(fmtDay(d.day))}</text>`;
            }
            svg += `<rect class="hit" data-i="${i}" x="${m.left + slot * i}" y="${m.top}" width="${slot}" height="${ph}"/>`;
        });
        svg += '</svg>';
        el.innerHTML = svg;

        const card = el.closest('.card');
        el.querySelectorAll('.hit').forEach(hit => {
            hit.addEventListener('mouseenter', () => {
                const i = Number(hit.dataset.i);
                const d = daily[i];
                el.querySelectorAll('.hover-band').forEach(b => b.classList.toggle('hidden', Number(b.dataset.band) !== i));
                tooltip.innerHTML = `
                    <div class="tt-date">${esc(fmtDay(d.day))}</div>
                    <div class="tt-row"><span><span class="swatch s1"></span>Successful</span><b>${fmt(d.ok)}</b></div>
                    <div class="tt-row"><span><span class="swatch s2"></span>Failed or rejected</span><b>${fmt(d.failed)}</b></div>
                    <div class="tt-sep"></div>
                    <div class="tt-row"><span><i class="fa-solid fa-download"></i> Downloads</span><b>${fmt(d.downloads)}</b></div>`;
                tooltip.classList.remove('hidden');
                const elBox = el.getBoundingClientRect();
                const cardBox = card.getBoundingClientRect();
                const cx = elBox.left - cardBox.left + (m.left + slot * i + slot / 2) * (elBox.width / W);
                const tw = tooltip.offsetWidth;
                let left = cx + 14;
                if (left + tw > cardBox.width - 8) left = cx - tw - 14;
                tooltip.style.left = `${Math.max(8, left)}px`;
                tooltip.style.top = `${elBox.top - cardBox.top + 10}px`;
            });
        });
        el.querySelector('svg').addEventListener('mouseleave', () => {
            tooltip.classList.add('hidden');
            el.querySelectorAll('.hover-band').forEach(b => b.classList.add('hidden'));
        });
    }

    let resizeTimer;
    window.addEventListener('resize', () => {
        clearTimeout(resizeTimer);
        resizeTimer = setTimeout(() => state.stats && renderChart(state.stats.daily), 150);
    });

    // ==========================================
    // SITE CONTROLS
    // ==========================================
    function renderStatusStrip(settings) {
        const strip = $('#status-strip');
        const pills = [];
        pills.push(settings.maintenance.enabled
            ? '<span class="pill warn"><i class="fa-solid fa-screwdriver-wrench"></i> Maintenance mode is ON — lookups are paused</span>'
            : '<span class="pill ok"><i class="fa-solid fa-circle-check"></i> Downloader is live</span>');
        if (settings.announcement.enabled && settings.announcement.message) {
            pills.push('<span class="pill"><i class="fa-solid fa-bullhorn"></i> Announcement banner showing</span>');
        }
        strip.innerHTML = pills.join('');
        strip.classList.remove('hidden');
    }

    function updatePreview() {
        const prev = $('#ann-preview');
        prev.className = `banner-preview tone-${$('#ann-tone').value}`;
        $('span', prev).textContent = $('#ann-message').value || 'Your announcement text appears here.';
    }
    $('#ann-message').addEventListener('input', updatePreview);
    $('#ann-tone').addEventListener('change', updatePreview);

    function fillSettings(s) {
        $('#maint-enabled').checked = !!s.maintenance.enabled;
        $('#maint-message').value = s.maintenance.message || '';
        $('#ann-enabled').checked = !!s.announcement.enabled;
        $('#ann-message').value = s.announcement.message || '';
        $('#ann-tone').value = s.announcement.tone || 'info';
        updatePreview();
        renderStatusStrip(s);
    }

    async function loadSettings() {
        try { fillSettings(await api('/settings')); } catch (ex) { toast(ex.message, true); }
    }

    async function saveSettings(body, btn, okMsg) {
        btn.disabled = true;
        try {
            fillSettings(await api('/settings', { method: 'PUT', body }));
            toast(okMsg);
        } catch (ex) {
            toast(ex.message, true);
        } finally {
            btn.disabled = false;
        }
    }

    $('#maintenance-form').addEventListener('submit', e => {
        e.preventDefault();
        const enabled = $('#maint-enabled').checked;
        saveSettings({ maintenance: { enabled, message: $('#maint-message').value } },
            $('button[type="submit"]', e.target), enabled ? 'Maintenance mode enabled' : 'Maintenance settings saved');
    });

    $('#announcement-form').addEventListener('submit', e => {
        e.preventDefault();
        const enabled = $('#ann-enabled').checked;
        if (enabled && !$('#ann-message').value.trim()) {
            toast('Add banner text before turning the banner on', true);
            return;
        }
        saveSettings({ announcement: { enabled, message: $('#ann-message').value.trim(), tone: $('#ann-tone').value } },
            $('button[type="submit"]', e.target), 'Announcement banner saved');
    });

    // ==========================================
    // BLOCKLIST
    // ==========================================
    function renderBlocklist(rows) {
        $('#block-body').innerHTML = rows.length ? rows.map(r => {
            const isPin = /^\d+$/.test(r.pattern);
            return `<tr>
                <td class="truncate">${isPin ? `<a href="${pinLink(r.pattern)}" target="_blank" rel="noopener noreferrer"><code>${esc(r.pattern)}</code></a>` : `<code>${esc(r.pattern)}</code>`}</td>
                <td>${isPin ? 'Pin ID' : 'URL contains'}</td>
                <td class="truncate muted">${esc(r.reason || '—')}</td>
                <td>${esc(new Date(r.created_at).toLocaleDateString())}</td>
                <td class="num"><button class="icon-btn" title="Remove from blocklist" data-unblock="${r.id}"><i class="fa-solid fa-trash-can"></i></button></td>
            </tr>`;
        }).join('') : '<tr><td colspan="5" class="empty">Nothing is blocked. Add a pin above to stop it from being downloaded.</td></tr>';
    }

    async function loadBlocklist() {
        try { renderBlocklist(await api('/blocklist')); } catch (ex) { toast(ex.message, true); }
    }

    $('#block-form').addEventListener('submit', async e => {
        e.preventDefault();
        const btn = $('button[type="submit"]', e.target);
        btn.disabled = true;
        try {
            const row = await api('/blocklist', { method: 'POST', body: { pattern: $('#block-pattern').value, reason: $('#block-reason').value } });
            $('#block-pattern').value = '';
            $('#block-reason').value = '';
            toast(`Blocked ${/^\d+$/.test(row.pattern) ? `Pin ${row.pattern}` : `"${row.pattern}"`}`);
            loadBlocklist();
        } catch (ex) {
            toast(ex.message, true);
        } finally {
            btn.disabled = false;
        }
    });

    $('#block-body').addEventListener('click', async e => {
        const btn = e.target.closest('[data-unblock]');
        if (!btn) return;
        if (!confirm('Remove this entry from the blocklist?')) return;
        try {
            await api(`/blocklist/${btn.dataset.unblock}`, { method: 'DELETE' });
            toast('Removed from blocklist');
            loadBlocklist();
        } catch (ex) { toast(ex.message, true); }
    });

    // ==========================================
    // BOOT
    // ==========================================
    fetch('/api/admin/session', { credentials: 'same-origin' })
        .then(r => r.json())
        .then(s => (s.authenticated ? showApp() : showLogin()))
        .catch(showLogin);
})();
