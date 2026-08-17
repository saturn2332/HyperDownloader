import fs from 'fs';

const html = fs.readFileSync('C:\\Users\\SATUR\\.gemini\\antigravity\\brain\\208ed0d7-3908-475c-962f-3a886ba3e28b\\scratch\\pin.html', 'utf8');
const matches = html.match(/\d{12,20}/g) || [];
const uniqueMatches = Array.from(new Set(matches));
console.log("Found unique numeric strings:", uniqueMatches.length);
console.log("Sample numbers:", uniqueMatches.slice(0, 50));
