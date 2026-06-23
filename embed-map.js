#!/usr/bin/env node
/*
 * Re-embeds floor-map.png into meeting-room-finder.html.
 *
 * Usage:  node embed-map.js
 *
 * Replaces ONLY the embedded map image (the REAL_MAP base64 string).
 * Your ROOMS calibration data is left untouched.
 *
 * NB: cropping/resizing the image changes where rooms sit relative to it,
 * so re-calibrate after changing the image's dimensions.
 */
const fs = require('fs');
const path = require('path');

const dir = __dirname;
const htmlPath = path.join(dir, 'meeting-room-finder.html');
const pngPath = path.join(dir, 'floor-map.png');

if (!fs.existsSync(pngPath)) {
  console.error('Could not find floor-map.png next to this script.');
  process.exit(1);
}

let html = fs.readFileSync(htmlPath, 'utf8');
const dataUri = 'data:image/png;base64,' + fs.readFileSync(pngPath).toString('base64');

const re = /const REAL_MAP = "data:image\/png;base64,[^"]*";/;
if (!re.test(html)) {
  console.error('Could not find the REAL_MAP image marker in the HTML.');
  process.exit(1);
}
html = html.replace(re, 'const REAL_MAP = ' + JSON.stringify(dataUri) + ';');

fs.writeFileSync(htmlPath, html);
const kb = Math.round(Buffer.byteLength(dataUri) / 1024);
const mb = (fs.statSync(htmlPath).size / 1048576).toFixed(2);
console.log(`Embedded floor-map.png (${kb} KB). HTML is now ${mb} MB. ROOMS data preserved.`);
