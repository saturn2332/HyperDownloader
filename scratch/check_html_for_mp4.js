import fs from 'fs';

async function checkHtml() {
    const pinUrl = 'https://www.pinterest.com/pin/771593348701938377/';
    console.log("Fetching Pin page HTML...");
    try {
        const res = await fetch(pinUrl, {
            headers: {
                'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
            }
        });
        const html = await res.text();
        fs.writeFileSync('C:\\Users\\SATUR\\.gemini\\antigravity\\brain\\208ed0d7-3908-475c-962f-3a886ba3e28b\\scratch\\user_pin_page.html', html);
        
        // Scan for .mp4 or .m3u8 urls
        const regex = /https?:\/\/[^\s"'\\]+\.(?:mp4|m3u8)/gi;
        const matches = html.match(regex) || [];
        const uniqueMatches = Array.from(new Set(matches));
        
        console.log("Found matching video URLs in HTML source:", uniqueMatches);
    } catch(e) {
        console.error(e);
    }
}
checkHtml();
