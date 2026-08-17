const hlsUrl = 'https://v1.pinimg.com/videos/iht/hls/cc/8f/a1/cc8fa18b177d80bff3ed0a049841dedf.m3u8';

// Base: cc/8f/a1/cc8fa18b177d80bff3ed0a049841dedf
const base = 'cc/8f/a1/cc8fa18b177d80bff3ed0a049841dedf';

const paths = [
    `https://v1.pinimg.com/videos/iht/${base}.mp4`,
    `https://v1.pinimg.com/videos/iht/hls/${base}.mp4`,
    `https://v1.pinimg.com/videos/${base}.mp4`,
    `https://v1.pinimg.com/videos/iht/1080p/${base}.mp4`,
    `https://v1.pinimg.com/videos/iht/480p/${base}.mp4`,
    `https://v1.pinimg.com/videos/iht/360p/${base}.mp4`,
    `https://v1.pinimg.com/videos/iht/mobile/${base}.mp4`,
    `https://v1.pinimg.com/videos/iht/v720p/${base}.mp4`,
    `https://v1.pinimg.com/videos/iht/v_720p/${base}.mp4`,
    `https://v1.pinimg.com/videos/mc/${base}.mp4`,
    `https://v1.pinimg.com/videos/mc/hls/${base}.mp4`,
    `https://v1.pinimg.com/videos/mc/1080p/${base}.mp4`,
    `https://v1.pinimg.com/videos/mc/720p/${base}.mp4`,
    `https://v1.pinimg.com/videos/mc/480p/${base}.mp4`,
];

async function checkGuesses() {
    console.log("Checking more guesses...");
    for (const guess of paths) {
        try {
            const res = await fetch(guess, { method: 'HEAD' });
            console.log(`URL: ${guess} -> Status: ${res.status}`);
            if (res.status === 200) {
                console.log(`🎉 SUCCESS! FOUND EXECUTING URL: ${guess}`);
            }
        } catch(e) {
            console.error(`Error for ${guess}:`, e.message);
        }
    }
}

checkGuesses();
