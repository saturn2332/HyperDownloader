import fs from 'fs';

const content = fs.readFileSync('C:\\Users\\SATUR\\OneDrive\\Desktop\\Antigravity\\scratch\\user_pin_response.json', 'utf8');
const json = JSON.parse(content);
const data = json.resource_response.data;

if (data.story_pin_data && data.story_pin_data.pages) {
    const page = data.story_pin_data.pages[0];
    if (page.video && page.video.video_list) {
        console.log("Page level video_list keys:", Object.keys(page.video.video_list));
        for (const [k, v] of Object.entries(page.video.video_list)) {
            console.log(`  ${k}:`, v.url);
        }
    }
    if (page.blocks && page.blocks[0] && page.blocks[0].video && page.blocks[0].video.video_list) {
        console.log("\nBlock level video_list keys:", Object.keys(page.blocks[0].video.video_list));
        for (const [k, v] of Object.entries(page.blocks[0].video.video_list)) {
            console.log(`  ${k}:`, v.url);
        }
    }
}
