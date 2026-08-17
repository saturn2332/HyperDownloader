const hlsUrl = 'https://v1.pinimg.com/videos/iht/hls/cc/8f/a1/cc8fa18b177d80bff3ed0a049841dedf.m3u8';

// Guesses:
// Original: /iht/hls/cc/8f/a1/cc8fa18b177d80bff3ed0a049841dedf.m3u8
// Guesses can replace '/hls/' with:
// 1. '/720p/' -> .mp4
// 2. '/expMp4/' -> _t3.mp4 or _t1.mp4
// 3. '/mc/720p/' (and changing iht to mc)
// 4. '/mc/expMp4/'
const guesses = [
    hlsUrl.replace('/hls/', '/720p/').replace('.m3u8', '.mp4'),
    hlsUrl.replace('/hls/', '/mc/720p/').replace('.m3u8', '.mp4'),
    hlsUrl.replace('/iht/hls/', '/mc/720p/').replace('.m3u8', '.mp4'),
    hlsUrl.replace('/hls/', '/expMp4/').replace('.m3u8', '_t3.mp4'),
    hlsUrl.replace('/hls/', '/expMp4/').replace('.m3u8', '_t1.mp4'),
    hlsUrl.replace('/iht/hls/', '/mc/expMp4/').replace('.m3u8', '_t3.mp4'),
];

async function checkGuesses() {
    console.log("Checking guesses...");
    for (const guess of guesses) {
        try {
            const res = await fetch(guess, { method: 'HEAD' });
            console.log(`URL: ${guess} -> Status: ${res.status}`);
        } catch(e) {
            console.error(`Error for ${guess}:`, e.message);
        }
    }
}

checkGuesses();
