const pinId = '824721750502199491';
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
    console.log(JSON.stringify(json, null, 2));
})
.catch(err => console.error(err));
