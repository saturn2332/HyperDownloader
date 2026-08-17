import fs from 'fs';

async function runTests() {
    console.log("Starting video-only verification tests...");
    
    // Test 1: Fetching video pin metadata (Expect Success)
    try {
        console.log("Test 1: Requesting video pin (Origami)...");
        const url = 'http://localhost:3000/api/extract?url=' + encodeURIComponent('https://www.pinterest.com/pin/664281013778109217/');
        const res = await fetch(url);
        const json = await res.json();
        
        if (json.success && json.data && json.data.mediaType === 'video') {
            console.log("✅ Test 1 Success: Video metadata extracted!");
            console.log("  Title:", json.data.title);
            console.log("  Video URL:", json.data.media[0].url);
        } else {
            console.error("❌ Test 1 Failed: Metadata response invalid.", json);
        }
    } catch(e) {
        console.error("❌ Test 1 failed with error:", e);
    }

    // Test 2: Fetching image pin metadata (Expect 400 Failure)
    try {
        console.log("Test 2: Requesting image-only pin (Depop Unisex Nails)...");
        const url = 'http://localhost:3000/api/extract?url=' + encodeURIComponent('https://www.pinterest.com/pin/191121577932707069/');
        const res = await fetch(url);
        
        console.log("  Response HTTP Status:", res.status);
        const json = await res.json();
        console.log("  Response JSON:", json);

        if (res.status === 400 && json.success === false && json.error.includes('Only video pins are supported')) {
            console.log("✅ Test 2 Success: Image-only pin was correctly blocked with the video-only error message!");
        } else {
            console.error("❌ Test 2 Failed: Server did not reject the image pin as expected.");
        }
    } catch(e) {
        console.error("❌ Test 2 failed with error:", e);
    }
}

// Give the server 2 seconds to start before running tests
setTimeout(runTests, 2000);
