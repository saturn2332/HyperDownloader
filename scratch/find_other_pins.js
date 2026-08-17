import fs from 'fs';

const content = fs.readFileSync('C:\\Users\\SATUR\\.gemini\\antigravity\\brain\\208ed0d7-3908-475c-962f-3a886ba3e28b\\scratch\\pws_data.json', 'utf8');

const matches = content.match(/\d{15,19}/g) || [];
const uniqueMatches = Array.from(new Set(matches));

console.log(`Found ${uniqueMatches.length} unique Pin-like IDs.`);

async function testIds() {
    for (let i = 0; i < Math.min(30, uniqueMatches.length); i++) {
        const pinId = uniqueMatches[i];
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
                    console.log(`Found active IMAGE pin ID: ${pinId}!`);
                    console.log("Title:", data.title || "No Title");
                    break;
                }
            }
        } catch(e) {}
    }
}
testIds();
