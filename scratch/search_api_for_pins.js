import fs from 'fs';

async function getPins() {
    console.log("Fetching Pinterest ideas...");
    try {
        const res = await fetch('https://www.pinterest.com/ideas/', {
            headers: {
                'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
            }
        });
        const html = await res.text();
        
        // Extract Pin IDs using regex
        const regex = /\/pin\/(?:[\w-]+--)?(\d+)/g;
        let match;
        const ids = [];
        while ((match = regex.exec(html)) !== null) {
            ids.push(match[1]);
        }
        const uniqueIds = Array.from(new Set(ids));
        console.log(`Found ${uniqueIds.length} unique Pin IDs in ideas HTML.`);
        
        // Test them to find an image pin
        for (const pinId of uniqueIds) {
            const apiRes = await fetch(`https://www.pinterest.com/resource/PinResource/get/?data=${encodeURIComponent(JSON.stringify({
                options: {
                    field_set_key: 'unauth_react_main_pin',
                    id: pinId
                }
            }))}`, {
                headers: {
                    'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
                    'X-Pinterest-PWS-Handler': 'www/[username].js'
                }
            });
            const json = await apiRes.json();
            if (json.resource_response && json.resource_response.status === 'success') {
                const data = json.resource_response.data;
                const isVideo = !!data.videos;
                console.log(`Pin ID ${pinId}: isVideo = ${isVideo}`);
                if (!isVideo && data.images) {
                    console.log(`✅ FOUND ACTIVE IMAGE PIN ID: ${pinId}`);
                    console.log("  Title:", data.title || "No Title");
                    break;
                }
            }
        }
    } catch(e) {
        console.error(e);
    }
}
getPins();
