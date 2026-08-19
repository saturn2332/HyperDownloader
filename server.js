import express from 'express';
import cors from 'cors';
import path from 'path';
import { fileURLToPath } from 'url';
import { Readable } from 'stream';
import crypto from 'crypto';
import { eq, and, desc, count } from 'drizzle-orm';
import { db } from './db/index.js';
import { activityLog } from './db/schema.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// --- Admin activity logging (persisted in Netlify Database) ---
async function logActivity(action, details, success = true) {
    try {
        await db.insert(activityLog).values({ action, details: String(details ?? ''), success });
    } catch (e) {
        console.error('[Admin] Failed to record activity:', e);
    }
}

// --- Admin auth: stateless, HMAC-signed session tokens (no server-side session storage needed) ---
function safeCompare(a, b) {
    const ah = crypto.createHash('sha256').update(String(a)).digest();
    const bh = crypto.createHash('sha256').update(String(b)).digest();
    return crypto.timingSafeEqual(ah, bh);
}

function createSessionToken(secret) {
    const expires = Date.now() + 12 * 60 * 60 * 1000; // 12 hours
    const sig = crypto.createHmac('sha256', secret).update(String(expires)).digest('hex');
    return Buffer.from(`${expires}.${sig}`).toString('base64url');
}

function verifySessionToken(token, secret) {
    try {
        const [expires, sig] = Buffer.from(token, 'base64url').toString('utf8').split('.');
        const expected = crypto.createHmac('sha256', secret).update(expires).digest('hex');
        if (sig.length !== expected.length || !crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) {
            return false;
        }
        return Number(expires) > Date.now();
    } catch {
        return false;
    }
}

function adminAuth(req, res, next) {
    const secret = process.env.ADMIN_SESSION_SECRET;
    const authHeader = req.headers.authorization || '';
    const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : null;
    if (secret && token && verifySessionToken(token, secret)) {
        return next();
    }
    return res.status(401).json({ error: 'Unauthorized' });
}

// Helper to resolve redirects (e.g., pin.it short links)
async function resolveRedirects(initialUrl) {
    let currentUrl = initialUrl;
    const maxRedirects = 8;
    for (let i = 0; i < maxRedirects; i++) {
        try {
            const res = await fetch(currentUrl, {
                method: 'GET',
                redirect: 'manual',
                headers: {
                    'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
                }
            });
            if (res.status >= 300 && res.status < 400) {
                const location = res.headers.get('location');
                if (location) {
                    currentUrl = new URL(location, currentUrl).href;
                    continue;
                }
            }
            break;
        } catch (e) {
            console.error("Error resolving redirect:", e);
            break;
        }
    }
    return currentUrl;
}

// Helper to extract Pin ID from Pinterest URLs
function extractPinId(url) {
    // Matches standard /pin/12345 or /pin/some-text--12345/
    const match = url.match(/\/pin\/(?:[\w-]+--)?(\d+)/i);
    return match ? match[1] : null;
}

// Fetch pin details from Pinterest's internal API
async function fetchPinterestPin(pinId) {
    const url = `https://www.pinterest.com/resource/PinResource/get/?data=${encodeURIComponent(JSON.stringify({
        options: {
            field_set_key: 'unauth_react_main_pin',
            id: pinId
        }
    }))}`;

    const res = await fetch(url, {
        headers: {
            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
            'X-Pinterest-PWS-Handler': 'www/[username].js'
        }
    });

    if (!res.ok) {
        throw new Error(`Pinterest API returned HTTP ${res.status}`);
    }

    const json = await res.json();
    const resourceResponse = json.resource_response;
    if (!resourceResponse || resourceResponse.status !== 'success') {
        const errMsg = (resourceResponse && resourceResponse.error && resourceResponse.error.message) || 'Unknown error';
        throw new Error(errMsg);
    }

    return resourceResponse.data;
}

// Process data and return clean structured media information
function extractMedia(data) {
    const result = {
        id: data.id,
        title: data.title || data.grid_title || "",
        description: data.seo_description || data.description || "",
        mediaType: "video", // 'video' or 'carousel'
        media: [] // array of { type, url, width, height, thumbnail, quality, isHls, isEmbed, providerName }
    };

    // 1. Process Video
    if (data.videos && data.videos.video_list) {
        result.mediaType = "video";
        const videoList = data.videos.video_list;
        const mp4Videos = [];
        const hlsVideos = [];

        for (const [key, val] of Object.entries(videoList)) {
            if (val && val.url) {
                if (val.url.includes('.mp4')) {
                    mp4Videos.push({
                        quality: key,
                        url: val.url,
                        width: val.width,
                        height: val.height,
                        thumbnail: val.thumbnail
                    });
                } else if (val.url.includes('.m3u8')) {
                    hlsVideos.push({
                        quality: key,
                        url: val.url,
                        width: val.width,
                        height: val.height,
                        thumbnail: val.thumbnail
                    });
                }
            }
        }

        // Sort MP4 formats by width descending
        mp4Videos.sort((a, b) => (b.width || 0) - (a.width || 0));

        if (mp4Videos.length > 0) {
            result.media.push({
                type: 'video',
                url: mp4Videos[0].url,
                width: mp4Videos[0].width,
                height: mp4Videos[0].height,
                thumbnail: mp4Videos[0].thumbnail,
                quality: mp4Videos[0].quality,
                allFormats: mp4Videos
            });
        } else if (hlsVideos.length > 0) {
            result.media.push({
                type: 'video',
                url: hlsVideos[0].url,
                width: hlsVideos[0].width,
                height: hlsVideos[0].height,
                thumbnail: hlsVideos[0].thumbnail,
                quality: hlsVideos[0].quality,
                isHls: true
            });
        }
    }

    // 2. Process Carousel / Story Pins (ONLY videos!)
    if (result.media.length === 0 && data.story_pin_data && data.story_pin_data.pages) {
        const pages = data.story_pin_data.pages;
        const carouselItems = [];

        pages.forEach((page, pageIdx) => {
            let pageVideoFound = false;

            // Check page-level video (Pinterest sometimes stores HLS/MP4 directly here)
            if (page.video && page.video.video_list) {
                const videoList = page.video.video_list;
                const mp4Videos = [];
                for (const [key, val] of Object.entries(videoList)) {
                    if (val && val.url && val.url.includes('.mp4')) {
                        mp4Videos.push({
                            quality: key,
                            url: val.url,
                            width: val.width,
                            height: val.height,
                            thumbnail: val.thumbnail
                        });
                    }
                }
                mp4Videos.sort((a, b) => (b.width || 0) - (a.width || 0));
                if (mp4Videos.length > 0) {
                    carouselItems.push({
                        type: 'video',
                        url: mp4Videos[0].url,
                        width: mp4Videos[0].width,
                        height: mp4Videos[0].height,
                        thumbnail: mp4Videos[0].thumbnail || page.video.thumbnail,
                        quality: mp4Videos[0].quality,
                        pageIndex: pageIdx
                    });
                    pageVideoFound = true;
                }
            }

            // Check block-level videos inside page blocks
            if (!pageVideoFound && page.blocks) {
                page.blocks.forEach(block => {
                    if (block.video && block.video.video_list) {
                        const videoList = block.video.video_list;
                        const mp4Videos = [];
                        for (const [key, val] of Object.entries(videoList)) {
                            if (val && val.url && val.url.includes('.mp4')) {
                                mp4Videos.push({
                                    quality: key,
                                    url: val.url,
                                    width: val.width,
                                    height: val.height,
                                    thumbnail: val.thumbnail
                                });
                            }
                        }
                        mp4Videos.sort((a, b) => (b.width || 0) - (a.width || 0));
                        if (mp4Videos.length > 0) {
                            carouselItems.push({
                                type: 'video',
                                url: mp4Videos[0].url,
                                width: mp4Videos[0].width,
                                height: mp4Videos[0].height,
                                thumbnail: mp4Videos[0].thumbnail || block.video.thumbnail,
                                quality: mp4Videos[0].quality,
                                pageIndex: pageIdx
                            });
                        }
                    }
                });
            }
        });

        if (carouselItems.length > 0) {
            result.mediaType = "carousel";
            result.media = carouselItems;
        }
    }

    // 3. Process Embedded Video fallback (YouTube, Vimeo, etc.)
    if (result.media.length === 0 && data.embed && data.embed.src) {
        result.mediaType = "video";
        result.media.push({
            type: 'video',
            url: data.embed.src,
            isEmbed: true,
            providerName: (data.attribution && data.attribution.provider_name) || "External Provider"
        });
    }

    return result;
}

const apiRouter = express.Router();

// --- Admin Endpoints ---
apiRouter.post('/admin/login', (req, res) => {
    const { username, password } = req.body || {};
    const adminUser = process.env.ADMIN_USERNAME;
    const adminPass = process.env.ADMIN_PASSWORD;
    const sessionSecret = process.env.ADMIN_SESSION_SECRET;

    if (!adminUser || !adminPass || !sessionSecret) {
        return res.status(500).json({ success: false, error: 'Admin panel is not configured. Set ADMIN_USERNAME, ADMIN_PASSWORD, and ADMIN_SESSION_SECRET environment variables.' });
    }

    if (username && password && safeCompare(username, adminUser) && safeCompare(password, adminPass)) {
        return res.json({ success: true, token: createSessionToken(sessionSecret) });
    }
    return res.status(401).json({ success: false, error: 'Invalid credentials' });
});

apiRouter.get('/admin/stats', adminAuth, async (req, res) => {
    try {
        const [[totalExtractions], [successfulExtractions], [failedExtractions], [totalDownloads], recentActivity] = await Promise.all([
            db.select({ value: count() }).from(activityLog).where(eq(activityLog.action, 'extract')),
            db.select({ value: count() }).from(activityLog).where(and(eq(activityLog.action, 'extract'), eq(activityLog.success, true))),
            db.select({ value: count() }).from(activityLog).where(and(eq(activityLog.action, 'extract'), eq(activityLog.success, false))),
            db.select({ value: count() }).from(activityLog).where(eq(activityLog.action, 'download')),
            db.select().from(activityLog).orderBy(desc(activityLog.createdAt)).limit(50),
        ]);

        res.json({
            success: true,
            data: {
                totalExtractions: totalExtractions.value,
                successfulExtractions: successfulExtractions.value,
                failedExtractions: failedExtractions.value,
                totalDownloads: totalDownloads.value,
                recentActivity: recentActivity.map(a => ({
                    time: new Date(a.createdAt).toISOString(),
                    action: a.action,
                    details: a.details,
                    success: a.success,
                })),
            },
        });
    } catch (e) {
        console.error('[Admin] Failed to load stats:', e);
        res.status(500).json({ success: false, error: 'Failed to load statistics' });
    }
});

// API Endpoint to extract Pinterest Pin details
apiRouter.get('/extract', async (req, res) => {
    let pinUrl = req.query.url;
    console.log(`\n--- New Extraction Request ---`);
    console.log(`[Input URL]: ${pinUrl}`);

    if (!pinUrl) {
        return res.status(400).json({ success: false, error: 'Pinterest URL is required' });
    }

    try {
        // 1. Follow redirects for shortened links (e.g. pin.it)
        if (pinUrl.includes('pin.it') || pinUrl.includes('shortener')) {
            pinUrl = await resolveRedirects(pinUrl);
            console.log(`[Resolved URL]: ${pinUrl}`);
        }

        // 2. Extract numeric Pin ID
        const pinId = extractPinId(pinUrl);
        console.log(`[Extracted Pin ID]: ${pinId}`);
        if (!pinId) {
            return res.status(400).json({ success: false, error: 'Could not extract valid Pin ID from URL. Please ensure it is a valid Pinterest Pin link.' });
        }

        // 3. Fetch data from Pinterest's internal API
        const data = await fetchPinterestPin(pinId);

        // 4. Clean and parse media details
        const mediaData = extractMedia(data);

        // 5. Fallback: If no MP4 videos are found, fetch the HTML page and scan for MP4 URLs!
        const hasMp4 = mediaData.media && mediaData.media.some(m => m.url && m.url.includes('.mp4'));
        if (!hasMp4) {
            console.log(`[API Extract] No MP4 found in API results. Scanning HTML fallback for pinUrl: ${pinUrl}`);
            try {
                const pageRes = await fetch(pinUrl, {
                    headers: {
                        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
                    }
                });
                const html = await pageRes.text();
                const regex = /https:\/\/v1\.pinimg\.com\/videos\/[^\s"'\\]+\.mp4/gi;
                const matches = html.match(regex) || [];
                const uniqueMp4s = Array.from(new Set(matches.map(u => u.replace(/\\/g, ''))));
                
                console.log(`[API Extract] Found MP4s in HTML:`, uniqueMp4s);
                
                uniqueMp4s.forEach(mp4Url => {
                    if (!mediaData.media.some(m => m.url === mp4Url)) {
                        mediaData.media.push({
                            type: 'video',
                            url: mp4Url,
                            quality: mp4Url.includes('_720w') ? '720w' : 'orig'
                        });
                    }
                });
            } catch(e) {
                console.error("[API Extract] HTML fallback scan failed:", e);
            }
        }

        // Verify that video media was actually found
        if (!mediaData.media || mediaData.media.length === 0) {
            await logActivity('extract', pinUrl, false);
            return res.status(400).json({ success: false, error: 'Only video pins are supported. This Pinterest Pin does not contain any videos.' });
        }

        await logActivity('extract', pinUrl, true);
        return res.json({ success: true, data: mediaData });
    } catch (e) {
        console.error("[Extraction Error]:", e);
        await logActivity('extract', pinUrl, false);
        let errorMsg = e.message;
        if (errorMsg.includes('Pin not found') || errorMsg.includes('404')) {
            errorMsg = "Pinterest Pin not found. Please check the URL and make sure the Pin is public.";
        }
        return res.status(500).json({ success: false, error: errorMsg });
    }
});

// Proxy endpoint to download Pinterest CDN media directly
apiRouter.get('/download', async (req, res) => {
    const mediaUrl = req.query.url;
    let filename = req.query.filename || 'pinterest_download';

    if (!mediaUrl) {
        return res.status(400).json({ error: 'URL parameter is required' });
    }

    try {
        // Validate URL hostname to prevent arbitrary Server-Side Request Forgery (SSRF)
        const parsedUrl = new URL(mediaUrl);
        const allowedHosts = ['.pinimg.com'];
        const isAllowed = allowedHosts.some(host => parsedUrl.hostname.endsWith(host));
        if (!isAllowed) {
            return res.status(403).json({ error: 'Only Pinterest media URLs are allowed' });
        }

        const fetchRes = await fetch(mediaUrl, {
            headers: {
                'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
            }
        });

        if (!fetchRes.ok) {
            await logActivity('download', mediaUrl, false);
            return res.status(fetchRes.status).json({ error: `Failed to fetch media from Pinterest CDN: ${fetchRes.statusText}` });
        }

        await logActivity('download', mediaUrl, true);
        const contentType = fetchRes.headers.get('content-type');
        if (contentType) {
            res.setHeader('Content-Type', contentType);
        }

        // Clean filename extension
        if (!path.extname(filename)) {
            const ext = mediaUrl.split('.').pop().split('?')[0] || 'bin';
            filename = `${filename}.${ext}`;
        }

        // Clean filename to be safe for HTTP headers (ASCII only, remove quotes and backslashes)
        const safeFilename = filename
            .replace(/[^\x20-\x7E]/g, '') // Keep printable ASCII only
            .replace(/["\\]/g, ''); // Remove quotes and backslashes

        // Set Attachment header to force the browser to trigger a download
        res.setHeader('Content-Disposition', `attachment; filename="${safeFilename}"`);

        if (fetchRes.body) {
            try {
                // Async iteration is standard and avoids Readable.fromWeb piping issues
                for await (const chunk of fetchRes.body) {
                    res.write(chunk);
                }
                res.end();
            } catch (streamError) {
                console.error("Stream writing failed, using arrayBuffer fallback:", streamError);
                // Fallback: send the entire buffer if stream fails
                try {
                    const buffer = await fetchRes.arrayBuffer();
                    res.end(Buffer.from(buffer));
                } catch(fallbackError) {
                    console.error("Fallback also failed:", fallbackError);
                    if (!res.headersSent) {
                        res.status(500).json({ error: 'Failed to write media stream' });
                    }
                }
            }
        } else {
            // Fallback if body is not a stream
            const buffer = await fetchRes.arrayBuffer();
            res.send(Buffer.from(buffer));
        }
    } catch (e) {
        console.error("Download proxy error:", e);
        res.status(500).json({ error: 'Error streaming download file' });
    }
});

app.use('/api', apiRouter);
app.use('/.netlify/functions/api', apiRouter);

// Serve admin frontend
app.get('/admin', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'admin.html'));
});

// Serve frontend for all other requests
app.get('*', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

if (process.env.NODE_ENV !== 'production' && process.env.NODE_ENV !== 'test' && !process.env.NETLIFY) {
    app.listen(PORT, () => {
        console.log(`Hyper Downloader running at http://localhost:${PORT}`);
    });
}

export default app;
