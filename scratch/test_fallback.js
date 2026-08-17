import fs from 'fs';

async function testFallback() {
    const pinId = '771593348701938377';
    const pinUrl = 'https://www.pinterest.com/pin/771593348701938377/';
    
    // Simulate API extraction
    const apiUrl = `https://www.pinterest.com/resource/PinResource/get/?data=${encodeURIComponent(JSON.stringify({
        options: {
            field_set_key: 'unauth_react_main_pin',
            id: pinId
        }
    }))}`;
    
    console.log("Fetching PinResource API...");
    const res = await fetch(apiUrl, {
        headers: {
            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
            'X-Pinterest-PWS-Handler': 'www/[username].js'
        }
    });
    const json = await res.json();
    const data = json.resource_response.data;
    
    // Check if MP4 videos are present in JSON
    let hasMp4 = false;
    if (data.videos && data.videos.video_list) {
        for (const val of Object.values(data.videos.video_list)) {
            if (val && val.url && val.url.includes('.mp4')) hasMp4 = true;
        }
    }
    if (data.story_pin_data && data.story_pin_data.pages) {
        data.story_pin_data.pages.forEach(p => {
            if (p.video && p.video.video_list) {
                for (const val of Object.values(p.video.video_list)) {
                    if (val && val.url && val.url.includes('.mp4')) hasMp4 = true;
                }
            }
        });
    }

    console.log("MP4 present in API data:", hasMp4);
    
    if (!hasMp4) {
        console.log("Triggering fallback HTML scan...");
        const pageRes = await fetch(pinUrl, {
            headers: {
                'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
            }
        });
        const html = await pageRes.text();
        const regex = /https:\/\/v1\.pinimg\.com\/videos\/[^\s"'\\]+\.mp4/gi;
        const matches = html.match(regex) || [];
        const uniqueMp4s = Array.from(new Set(matches.map(u => u.replace(/\\/g, ''))));
        
        console.log("Resolved MP4 links from HTML:", uniqueMp4s);
    }
}

testFallback();
