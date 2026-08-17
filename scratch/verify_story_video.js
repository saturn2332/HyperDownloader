async function verifyStoryVideo() {
    console.log("Verifying story video extraction...");
    const url = 'http://localhost:3000/api/extract?url=' + encodeURIComponent('https://www.pinterest.com/pin/1084663891475263837/');
    try {
        const res = await fetch(url);
        const json = await res.json();
        console.log("Response status:", res.status);
        console.log("Response JSON:", json);
        if (json.success && json.data && json.data.media && json.data.media.length > 0) {
            console.log("✅ Success: Story video pin successfully extracted!");
            console.log("  Video type:", json.data.media[0].type);
            console.log("  Video URL:", json.data.media[0].url);
        } else {
            console.error("❌ Failed to extract video details from story pin.");
        }
    } catch(e) {
        console.error("Error during verification:", e);
    }
}

// Start in 2 seconds to let server bind to port 3000
setTimeout(verifyStoryVideo, 2000);
