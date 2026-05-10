import assert from 'node:assert/strict';
import fs from 'node:fs';

const html = fs.readFileSync('index.html', 'utf8');
const app = fs.readFileSync('src/app.js', 'utf8');
const report = fs.readFileSync('docs/DX-REPORT.md', 'utf8');

assert.match(html, /Jupiter Token Radar/);
assert.match(app, /tokens\/v2\/search/);
assert.match(app, /price\/v3/);
assert.match(app, /swap\/v1\/quote/);
assert.match(report, /Time to first successful API call/);
assert.match(report, /TOKEN_NOT_TRADABLE/);

console.log('smoke tests passed');
