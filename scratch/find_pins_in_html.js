import fs from 'fs';

const html = fs.readFileSync('C:\\Users\\SATUR\\.gemini\\antigravity\\brain\\208ed0d7-3908-475c-962f-3a886ba3e28b\\scratch\\pin.html', 'utf8');

const regex = /\/pin\/(?:[\w-]+--)?(\d+)/g;
let match;
const ids = [];
while ((match = regex.exec(html)) !== null) {
    ids.push(match[1]);
}
const uniqueIds = Array.from(new Set(ids));
console.log(`Found ${uniqueIds.length} unique Pin IDs in HTML.`);

async function testIds() {
    for (let i = 0; i < Math.min(40, uniqueIds.length); i++) {
        const pinId = uniqueIds[i];
        if (pinId === '1012817278712613045' || pinId === '664281013778109217') continue;
        const url = `https://www.pinterest.com/resource/PinResource/get/?data=${encodeURIComponent(JSON.stringify({
            options: {
                field_set_key: 'unauth_react_main_pin',
                id: pinId
            }
        }))}`;
        
        try {
            const res = await fetch(url, {
                headers: {
                    'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
                    'X-Pinterest-PWS-Handler': 'www/[username].js'
                }
            });
            const json = await res.json();
            if (json.resource_response && json.resource_response.status === 'success') {
                const data = json.resource_response.data;
                const isVideo = !!data.videos;
                console.log(`Pin ID ${pinId}: SUCCESS (isVideo: ${isVideo})`);
                if (!isVideo && data.images) {
                    console.log(`FOUND ACTIVE IMAGE PIN ID: ${pinId}`);
                    console.log(`URL: https://www.pinterest.com/pin/${pinId}/`);
                    console.log("Title:", data.title || "No Title");
                    break;
                }
            }
        } catch(e) {}
    }
}
testIds();
