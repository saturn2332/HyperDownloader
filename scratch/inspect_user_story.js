import fs from 'fs';

const content = fs.readFileSync('C:\\Users\\SATUR\\OneDrive\\Desktop\\Antigravity\\scratch\\user_pin_response.json', 'utf8');
const json = JSON.parse(content);
const data = json.resource_response.data;

if (data.story_pin_data) {
    const story = data.story_pin_data;
    console.log("Story pin keys:", Object.keys(story));
    if (story.pages) {
        console.log("Pages length:", story.pages.length);
        story.pages.forEach((page, idx) => {
            console.log(`\nPage ${idx} keys:`, Object.keys(page));
            if (page.video) {
                console.log(`Page ${idx} has page.video! Keys:`, Object.keys(page.video));
            }
            if (page.blocks) {
                console.log(`Page ${idx} blocks length:`, page.blocks.length);
                page.blocks.forEach((block, bIdx) => {
                    console.log(`  Block ${bIdx} type:`, block.type, "keys:", Object.keys(block));
                    if (block.video) {
                        console.log(`  Block ${bIdx} has block.video! Keys:`, Object.keys(block.video));
                    }
                    if (block.image) {
                        console.log(`  Block ${bIdx} has block.image! Keys:`, Object.keys(block.image));
                    }
                });
            }
        });
    }
}
