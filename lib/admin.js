import express from 'express';
import crypto from 'crypto';
import { getDatabase } from '@netlify/database';

// ==========================================
// DATABASE ACCESS
// ==========================================
let dbInstance = null;
function db() {
    if (!dbInstance) dbInstance = getDatabase();
    return dbInstance;
}

// ==========================================
// SETTINGS & BLOCKLIST (short per-instance cache to keep the hot path fast)
// ==========================================
const DEFAULT_SETTINGS = {
    maintenance: { enabled: false, message: 'Hyper Downloader is down for maintenance. Please check back soon.' },
    announcement: { enabled: false, message: '', tone: 'info' }
};
const CACHE_TTL_MS = 15_000;
let settingsCache = { value: null, at: 0 };
let blocklistCache = { value: null, at: 0 };

function invalidateCaches() {
    settingsCache = { value: null, at: 0 };
    blocklistCache = { value: null, at: 0 };
}

export async function getSettings() {
    if (settingsCache.value && Date.now() - settingsCache.at < CACHE_TTL_MS) return settingsCache.value;
    const settings = structuredClone(DEFAULT_SETTINGS);
    try {
        const rows = await db().sql`SELECT key, value FROM site_settings`;
        for (const row of rows) {
            if (row.key in settings) settings[row.key] = { ...settings[row.key], ...row.value };
        }
    } catch (e) {
        console.error('[Admin] Failed to load settings:', e.message);
    }
    settingsCache = { value: settings, at: Date.now() };
    return settings;
}

async function getBlocklist() {
    if (blocklistCache.value && Date.now() - blocklistCache.at < CACHE_TTL_MS) return blocklistCache.value;
    let list = [];
    try {
        list = await db().sql`SELECT id, pattern, reason FROM blocklist`;
    } catch (e) {
        console.error('[Admin] Failed to load blocklist:', e.message);
    }
    blocklistCache = { value: list, at: Date.now() };
    return list;
}

// Returns the matching blocklist entry, or null. Numeric patterns match a Pin ID exactly;
// anything else matches as a case-insensitive fragment of the submitted or resolved URL.
export async function findBlocked({ pinId, urls = [] }) {
    const list = await getBlocklist();
    const haystacks = urls.filter(Boolean).map(u => u.toLowerCase());
    for (const entry of list) {
        const pattern = entry.pattern.trim().toLowerCase();
        if (!pattern) continue;
        if (/^\d+$/.test(pattern)) {
            if (pinId && pinId === pattern) return entry;
        } else if (haystacks.some(h => h.includes(pattern))) {
            return entry;
        }
    }
    return null;
}

// ==========================================
// USAGE LOGGING (never throws — analytics must not break downloads)
// ==========================================
export async function logEvent({ kind, status, pinId = null, url = null, error = null }) {
    try {
        await db().sql`
            INSERT INTO usage_events (kind, status, pin_id, url, error)
            VALUES (${kind}, ${status}, ${pinId}, ${url ? String(url).slice(0, 500) : null}, ${error ? String(error).slice(0, 300) : null})
        `;
    } catch (e) {
        console.error('[Admin] Failed to log usage event:', e.message);
    }
}

// ==========================================
// AUTH: single shared password (ADMIN_PASSWORD) + signed, expiring HttpOnly cookie
// ==========================================
const COOKIE_NAME = 'hd_admin';
const SESSION_TTL_MS = 12 * 60 * 60 * 1000; // 12 hours

function getPassword() {
    return process.env.ADMIN_PASSWORD || '';
}

function sign(payload) {
    return crypto.createHmac('sha256', `hd-admin:${getPassword()}`).update(payload).digest('base64url');
}

function safeEqual(a, b) {
    const ha = crypto.createHash('sha256').update(String(a)).digest();
    const hb = crypto.createHash('sha256').update(String(b)).digest();
    return crypto.timingSafeEqual(ha, hb);
}

function createToken() {
    const exp = String(Date.now() + SESSION_TTL_MS);
    return `${exp}.${sign(exp)}`;
}

function verifyToken(token) {
    if (!token || !getPassword()) return false;
    const [exp, sig] = token.split('.');
    if (!exp || !sig) return false;
    if (!safeEqual(sig, sign(exp))) return false;
    return Number(exp) > Date.now();
}

function readCookie(req, name) {
    const header = req.headers.cookie || '';
    for (const part of header.split(';')) {
        const [k, ...v] = part.trim().split('=');
        if (k === name) return decodeURIComponent(v.join('='));
    }
    return null;
}

function cookieAttrs(req) {
    const secure = req.secure || req.headers['x-forwarded-proto'] === 'https' || !!process.env.NETLIFY;
    return `Path=/; HttpOnly; SameSite=Strict${secure ? '; Secure' : ''}`;
}

function requireAdmin(req, res, next) {
    if (verifyToken(readCookie(req, COOKIE_NAME))) return next();
    return res.status(401).json({ error: 'Not signed in' });
}

// ==========================================
// ROUTES
// ==========================================
export const publicRouter = express.Router();

// Public: site status for the downloader page (maintenance + announcement banner)
publicRouter.get('/status', async (req, res) => {
    const s = await getSettings();
    res.setHeader('Cache-Control', 'no-store');
    res.json({
        maintenance: { enabled: !!s.maintenance.enabled, message: s.maintenance.message },
        announcement: s.announcement.enabled && s.announcement.message
            ? { enabled: true, message: s.announcement.message, tone: s.announcement.tone }
            : { enabled: false }
    });
});

export const adminRouter = express.Router();
adminRouter.use((req, res, next) => {
    res.setHeader('Cache-Control', 'no-store');
    next();
});

adminRouter.post('/login', async (req, res) => {
    const configured = getPassword();
    if (!configured) {
        return res.status(503).json({ error: 'Admin password is not configured on the server.' });
    }
    const { password } = req.body || {};
    // Small fixed delay to slow down guessing
    await new Promise(r => setTimeout(r, 400));
    if (typeof password !== 'string' || !safeEqual(password, configured)) {
        return res.status(401).json({ error: 'Incorrect password' });
    }
    res.setHeader('Set-Cookie', `${COOKIE_NAME}=${encodeURIComponent(createToken())}; Max-Age=${SESSION_TTL_MS / 1000}; ${cookieAttrs(req)}`);
    res.json({ ok: true });
});

adminRouter.post('/logout', (req, res) => {
    res.setHeader('Set-Cookie', `${COOKIE_NAME}=; Max-Age=0; ${cookieAttrs(req)}`);
    res.json({ ok: true });
});

adminRouter.get('/session', (req, res) => {
    res.json({ authenticated: verifyToken(readCookie(req, COOKIE_NAME)) });
});

// ---- Analytics ----
adminRouter.get('/stats', requireAdmin, async (req, res) => {
    const days = [7, 30, 90].includes(Number(req.query.days)) ? Number(req.query.days) : 30;
    try {
        const sql = db().sql;
        const [totals] = await sql`
            SELECT
                COUNT(*) FILTER (WHERE kind = 'extract')::int AS lookups,
                COUNT(*) FILTER (WHERE kind = 'extract' AND status = 'success')::int AS lookups_ok,
                COUNT(*) FILTER (WHERE kind = 'extract' AND status = 'error')::int AS lookups_failed,
                COUNT(*) FILTER (WHERE kind = 'extract' AND status IN ('blocked', 'maintenance'))::int AS lookups_rejected,
                COUNT(*) FILTER (WHERE kind = 'download' AND status = 'success')::int AS downloads,
                COUNT(*) FILTER (WHERE kind = 'download' AND status = 'error')::int AS downloads_failed
            FROM usage_events
            WHERE created_at >= NOW() - make_interval(days => ${days})
        `;
        const daily = await sql`
            SELECT
                to_char(d.day, 'YYYY-MM-DD') AS day,
                COUNT(e.id) FILTER (WHERE e.kind = 'extract' AND e.status = 'success')::int AS ok,
                COUNT(e.id) FILTER (WHERE e.kind = 'extract' AND e.status <> 'success')::int AS failed,
                COUNT(e.id) FILTER (WHERE e.kind = 'download' AND e.status = 'success')::int AS downloads
            FROM generate_series(
                date_trunc('day', NOW() AT TIME ZONE 'UTC') - make_interval(days => ${days - 1}),
                date_trunc('day', NOW() AT TIME ZONE 'UTC'),
                interval '1 day'
            ) AS d(day)
            LEFT JOIN usage_events e
                ON date_trunc('day', e.created_at AT TIME ZONE 'UTC') = d.day
            GROUP BY d.day
            ORDER BY d.day
        `;
        const topErrors = await sql`
            SELECT COALESCE(error, 'Unknown error') AS error, COUNT(*)::int AS count
            FROM usage_events
            WHERE status = 'error' AND created_at >= NOW() - make_interval(days => ${days})
            GROUP BY 1 ORDER BY count DESC LIMIT 6
        `;
        const topPins = await sql`
            SELECT pin_id, COUNT(*)::int AS count, MAX(url) AS url
            FROM usage_events
            WHERE kind = 'extract' AND status = 'success' AND pin_id IS NOT NULL
              AND created_at >= NOW() - make_interval(days => ${days})
            GROUP BY pin_id ORDER BY count DESC LIMIT 6
        `;
        const recent = await sql`
            SELECT id, created_at, kind, status, pin_id, url, error
            FROM usage_events ORDER BY created_at DESC LIMIT 30
        `;
        res.json({ days, totals, daily, topErrors, topPins, recent });
    } catch (e) {
        console.error('[Admin] Stats query failed:', e);
        res.status(500).json({ error: 'Could not load analytics' });
    }
});

adminRouter.delete('/stats', requireAdmin, async (req, res) => {
    try {
        await db().sql`DELETE FROM usage_events`;
        res.json({ ok: true });
    } catch (e) {
        res.status(500).json({ error: 'Could not clear analytics' });
    }
});

// ---- Site controls ----
adminRouter.get('/settings', requireAdmin, async (req, res) => {
    invalidateCaches();
    res.json(await getSettings());
});

adminRouter.put('/settings', requireAdmin, async (req, res) => {
    const body = req.body || {};
    const updates = {};
    if (body.maintenance) {
        updates.maintenance = {
            enabled: !!body.maintenance.enabled,
            message: String(body.maintenance.message || '').slice(0, 300) || DEFAULT_SETTINGS.maintenance.message
        };
    }
    if (body.announcement) {
        updates.announcement = {
            enabled: !!body.announcement.enabled,
            message: String(body.announcement.message || '').slice(0, 300),
            tone: ['info', 'warning', 'success'].includes(body.announcement.tone) ? body.announcement.tone : 'info'
        };
    }
    try {
        for (const [key, value] of Object.entries(updates)) {
            await db().sql`
                INSERT INTO site_settings (key, value, updated_at)
                VALUES (${key}, ${JSON.stringify(value)}::jsonb, NOW())
                ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = NOW()
            `;
        }
        invalidateCaches();
        res.json(await getSettings());
    } catch (e) {
        console.error('[Admin] Settings update failed:', e);
        res.status(500).json({ error: 'Could not save settings' });
    }
});

// ---- Blocklist ----
adminRouter.get('/blocklist', requireAdmin, async (req, res) => {
    try {
        const rows = await db().sql`SELECT id, pattern, reason, created_at FROM blocklist ORDER BY created_at DESC`;
        res.json(rows);
    } catch (e) {
        res.status(500).json({ error: 'Could not load blocklist' });
    }
});

// Accepts a Pin ID, a full Pinterest pin URL (reduced to its Pin ID), or any URL fragment
function normalizePattern(input) {
    const raw = String(input || '').trim();
    const pinMatch = raw.match(/\/pin\/(?:[\w-]+--)?(\d+)/i);
    if (pinMatch) return pinMatch[1];
    return raw.slice(0, 300);
}

adminRouter.post('/blocklist', requireAdmin, async (req, res) => {
    const pattern = normalizePattern(req.body && req.body.pattern);
    const reason = String((req.body && req.body.reason) || '').slice(0, 200);
    if (pattern.length < 3) {
        return res.status(400).json({ error: 'Enter a Pin ID, pin URL, or a URL fragment (at least 3 characters).' });
    }
    try {
        const [row] = await db().sql`
            INSERT INTO blocklist (pattern, reason) VALUES (${pattern}, ${reason})
            ON CONFLICT (pattern) DO UPDATE SET reason = EXCLUDED.reason
            RETURNING id, pattern, reason, created_at
        `;
        invalidateCaches();
        res.status(201).json(row);
    } catch (e) {
        console.error('[Admin] Blocklist insert failed:', e);
        res.status(500).json({ error: 'Could not add to blocklist' });
    }
});

adminRouter.delete('/blocklist/:id', requireAdmin, async (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) return res.status(400).json({ error: 'Invalid id' });
    try {
        await db().sql`DELETE FROM blocklist WHERE id = ${id}`;
        invalidateCaches();
        res.json({ ok: true });
    } catch (e) {
        res.status(500).json({ error: 'Could not remove entry' });
    }
});
