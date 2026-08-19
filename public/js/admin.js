document.addEventListener('DOMContentLoaded', () => {
    const loginSection = document.getElementById('login-section');
    const dashboardSection = document.getElementById('dashboard-section');
    const loginForm = document.getElementById('login-form');
    const loginError = document.getElementById('login-error');
    const btnLogout = document.getElementById('btn-logout');
    const btnRefresh = document.getElementById('btn-refresh');

    // DOM Elements for Stats
    const elDownloads = document.getElementById('stat-downloads');
    const elExtractions = document.getElementById('stat-extractions');
    const elFailed = document.getElementById('stat-failed');
    const elActivityLog = document.getElementById('activity-log');

    // Toast Functionality
    const toast = document.getElementById('toast-notification');
    const toastIcon = toast.querySelector('.toast-icon');
    const toastMessage = toast.querySelector('.toast-message');

    function showToast(message, type = 'info') {
        toast.className = 'toast';
        toastIcon.className = 'toast-icon fa-solid';
        
        if (type === 'success') {
            toast.classList.add('toast-success');
            toastIcon.classList.add('fa-check-circle');
        } else if (type === 'error') {
            toast.classList.add('toast-error');
            toastIcon.classList.add('fa-circle-exclamation');
        } else {
            toast.classList.add('toast-info');
            toastIcon.classList.add('fa-circle-info');
        }
        
        toastMessage.textContent = message;
        toast.classList.add('show');
        
        setTimeout(() => {
            toast.classList.remove('show');
        }, 3000);
    }

    // Authentication Check
    function checkAuth() {
        const token = localStorage.getItem('hyper_admin_token');
        if (token) {
            showDashboard();
            fetchStats();
        } else {
            showLogin();
        }
    }

    function showLogin() {
        loginSection.style.display = 'block';
        dashboardSection.style.display = 'none';
        btnLogout.style.display = 'none';
    }

    function showDashboard() {
        loginSection.style.display = 'none';
        dashboardSection.style.display = 'block';
        btnLogout.style.display = 'flex';
    }

    // Login Form Submit
    loginForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const username = document.getElementById('admin-user').value;
        const password = document.getElementById('admin-pass').value;
        const btnSubmit = document.getElementById('btn-login');

        btnSubmit.disabled = true;
        btnSubmit.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Authenticating...';
        loginError.style.display = 'none';

        try {
            const res = await fetch('/api/admin/login', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ username, password })
            });
            const data = await res.json();

            if (data.success) {
                localStorage.setItem('hyper_admin_token', data.token);
                showToast('Login successful', 'success');
                showDashboard();
                fetchStats();
            } else {
                loginError.textContent = data.error || 'Invalid credentials';
                loginError.style.display = 'block';
            }
        } catch (error) {
            loginError.textContent = 'Server error. Please try again.';
            loginError.style.display = 'block';
        } finally {
            btnSubmit.disabled = false;
            btnSubmit.innerHTML = '<i class="fa-solid fa-arrow-right-to-bracket"></i> Login';
        }
    });

    // Logout
    btnLogout.addEventListener('click', () => {
        localStorage.removeItem('hyper_admin_token');
        showLogin();
        showToast('Logged out successfully', 'info');
    });

    // Fetch and render stats
    async function fetchStats() {
        const token = localStorage.getItem('hyper_admin_token');
        if (!token) return;

        try {
            const res = await fetch('/api/admin/stats', {
                headers: { 'Authorization': `Bearer ${token}` }
            });
            
            if (res.status === 401) {
                localStorage.removeItem('hyper_admin_token');
                showLogin();
                showToast('Session expired', 'error');
                return;
            }

            const data = await res.json();
            if (data.success) {
                updateDashboard(data.data);
            }
        } catch (error) {
            console.error("Error fetching stats:", error);
            showToast('Failed to load statistics', 'error');
        }
    }

    function escapeHtml(str) {
        const div = document.createElement('div');
        div.textContent = String(str ?? '');
        return div.innerHTML;
    }

    function updateDashboard(stats) {
        elDownloads.textContent = stats.totalDownloads;
        elExtractions.textContent = stats.successfulExtractions;
        elFailed.textContent = stats.failedExtractions;

        elActivityLog.innerHTML = '';
        
        if (stats.recentActivity.length === 0) {
            elActivityLog.innerHTML = '<tr><td colspan="4" style="text-align: center; color: var(--text-muted);">No recent activity</td></tr>';
            return;
        }

        stats.recentActivity.forEach(activity => {
            const tr = document.createElement('tr');
            
            // Format Time
            const date = new Date(activity.time);
            const timeStr = date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
            
            // Format Status
            const statusClass = activity.success ? 'status-success' : 'status-error';
            const statusText = activity.success ? 'Success' : 'Failed';

            tr.innerHTML = `
                <td style="color: var(--text-muted); font-size: 0.9rem;">${timeStr}</td>
                <td class="action-type">${escapeHtml(activity.action)}</td>
                <td><span class="status-badge ${statusClass}">${statusText}</span></td>
                <td class="details-cell" title="${escapeHtml(activity.details)}">${escapeHtml(activity.details)}</td>
            `;
            elActivityLog.appendChild(tr);
        });
    }

    btnRefresh.addEventListener('click', () => {
        const icon = btnRefresh.querySelector('i');
        icon.classList.add('fa-spin');
        fetchStats().then(() => {
            setTimeout(() => icon.classList.remove('fa-spin'), 500);
        });
    });

    // Initialize
    checkAuth();
});
