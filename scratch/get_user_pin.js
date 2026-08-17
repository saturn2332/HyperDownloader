import fs from 'fs';

const pinId = '771593348701938377';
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
    fs.writeFileSync('C:\\Users\\SATUR\\OneDrive\\Desktop\\Antigravity\\scratch\\user_pin_response.json', JSON.stringify(json, null, 2));
    console.log("Status:", json.resource_response.status);
    if (json.resource_response.data) {
        const data = json.resource_response.data;
        console.log("Top-level keys in data:", Object.keys(data));
        console.log("videos present:", !!data.videos);
        console.log("images present:", !!data.images);
        console.log("story_pin_data present:", !!data.story_pin_data);
        console.log("carousel_data present:", !!data.carousel_data);
    }
})
.catch(err => console.error(err));
