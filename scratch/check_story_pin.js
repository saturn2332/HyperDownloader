const pinId = '1084663891475263837';
const url = `https://www.pinterest.com/resource/PinResource/get/?data=${encodeURIComponent(JSON.stringify({
    options: {
        field_set_key: 'unauth_react_main_pin',
        id: pinId
    }
}))}`;

fetch(url, {
    headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
        'X-Pinterest-PWS-Handler': 'www/[username].js'
    }
})
.then(res => res.json())
.then(json => {
    if (json.resource_response && json.resource_response.data) {
        const data = json.resource_response.data;
        console.log("data.videos present:", !!data.videos);
        if (data.videos) console.log("data.videos keys:", Object.keys(data.videos));
        
        console.log("data.story_pin_data present:", !!data.story_pin_data);
        if (data.story_pin_data) {
            console.log("story_pin_data keys:", Object.keys(data.story_pin_data));
            if (data.story_pin_data.pages) {
                console.log("pages isArray:", Array.isArray(data.story_pin_data.pages), "length:", data.story_pin_data.pages.length);
                if (data.story_pin_data.pages.length > 0) {
                    console.log("Page 0 keys:", Object.keys(data.story_pin_data.pages[0]));
                    if (data.story_pin_data.pages[0].blocks) {
                        console.log("Page 0 blocks isArray:", Array.isArray(data.story_pin_data.pages[0].blocks), "length:", data.story_pin_data.pages[0].blocks.length);
                        console.log("Block 0 details:", JSON.stringify(data.story_pin_data.pages[0].blocks[0], null, 2));
                    }
                }
            }
        }
    } else {
        console.log("Error:", json.resource_response.error);
    }
})
.catch(err => console.error(err));
