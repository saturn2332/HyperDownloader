import fs from 'fs';

const content = fs.readFileSync('C:\\Users\\SATUR\\OneDrive\\Desktop\\Antigravity\\scratch\\user_pin_response.json', 'utf8');

const regex = /https?:\/\/[^\s"\\]+/g;
const urls = content.match(regex) || [];
const uniqueUrls = Array.from(new Set(urls));

const videoUrls = uniqueUrls.filter(u => u.includes('video') || u.includes('.mp4') || u.includes('.m3u8'));
console.log("Found video/m3u8/mp4 URLs in JSON:", videoUrls);
