async function testUserLink() {
    const rawUrl = 'https://pin.it/3srfvyOqJ';
    console.log(`Testing user link: "${rawUrl}"`);
    const apiUrl = 'http://localhost:3000/api/extract?url=' + encodeURIComponent(rawUrl);
    
    try {
        const res = await fetch(apiUrl);
        const json = await res.json();
        console.log("Response status:", res.status);
        console.log("Response JSON:", JSON.stringify(json, null, 2));
        
        if (json.success) {
            console.log("✅ Extraction Success!");
            console.log("  Title:", json.data.title);
            console.log("  Media Type:", json.data.mediaType);
            console.log("  Media Items count:", json.data.media.length);
            if (json.data.media.length > 0) {
                console.log("  First Media URL:", json.data.media[0].url);
            }
        } else {
            console.error("❌ Extraction Failed:", json.error);
        }
    } catch(e) {
        console.error("Error connecting to server:", e);
    }
}

// Wait for a second and execute
setTimeout(testUserLink, 1000);
