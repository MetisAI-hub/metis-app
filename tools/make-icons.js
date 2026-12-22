// Makes the Metis app icon set from the Needle mark (gauge ticks + Blaze needle).
// Run: node tools/make-icons.js assets  (then flatten icon.png and android-icon-background.png to RGB). Renders SVG in Chromium so the PNG sizes are exact.
const { chromium } = require('playwright');
const path = require('path');
const BONE = '#F2EFE6', BLAZE = '#FF6A00', INK = '#0A0A0A';

// The mark, drawn around a pivot at (cx, cy) with outer radius R.
function mark(cx, cy, R, { mono = false } = {}) {
  const bone = mono ? '#FFFFFF' : BONE, blaze = mono ? '#FFFFFF' : BLAZE;
  const pt = (deg, r) => { const a = (deg * Math.PI) / 180; return [cx + r * Math.sin(a), cy - r * Math.cos(a)]; };
  const tw = 0.145 * R;
  let s = '';
  for (let d = -120; d <= 120; d += 20) {
    const [x1, y1] = pt(d, 0.67 * R), [x2, y2] = pt(d, R);
    s += `<line x1="${x1.toFixed(2)}" y1="${y1.toFixed(2)}" x2="${x2.toFixed(2)}" y2="${y2.toFixed(2)}" stroke="${d > 60 ? blaze : bone}" stroke-width="${tw.toFixed(2)}"/>`;
  }
  const [nx, ny] = pt(60, 0.7 * R);
  s += `<line x1="${cx}" y1="${cy}" x2="${nx.toFixed(2)}" y2="${ny.toFixed(2)}" stroke="${blaze}" stroke-width="${(0.16 * R).toFixed(2)}"/>`;
  const q = 0.29 * R;
  s += `<rect x="${(cx - q / 2).toFixed(2)}" y="${(cy - q / 2).toFixed(2)}" width="${q.toFixed(2)}" height="${q.toFixed(2)}" fill="${bone}"/>`;
  return s;
}
// size: canvas px. R: outer radius px. The mark's box is centred on the canvas (its centre sits R/4 above the pivot).
function svg(size, R, { bg = null, rx = 0, mono = false } = {}) {
  const cx = size / 2, cy = size / 2 + R / 4;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">` +
    (bg ? `<rect width="${size}" height="${size}" rx="${rx}" fill="${bg}"/>` : '') + mark(cx, cy, R, { mono }) + `</svg>`;
}
const FILES = [
  ['icon.png', 1024, svg(1024, 390, { bg: INK }), false],
  ['splash-icon.png', 1024, svg(1024, 440), true],
  ['android-icon-foreground.png', 512, svg(512, 125), true],
  ['android-icon-background.png', 512, svg(512, 0.0001, { bg: INK }).replace(/<line.*<\/svg>/, '</svg>'), false],
  ['android-icon-monochrome.png', 432, svg(432, 105, { mono: true }), true],
  ['favicon.png', 48, svg(48, 19, { bg: INK, rx: 10 }), true],
];
(async () => {
  const out = process.argv[2] || 'out';
  const b = await chromium.launch();
  for (const [name, size, markup, transparent] of FILES) {
    const p = await b.newPage({ viewport: { width: size, height: size }, deviceScaleFactor: 1 });
    await p.setContent(`<html><body style="margin:0;background:transparent">${markup}</body></html>`);
    await p.screenshot({ path: path.join(out, name), omitBackground: transparent, clip: { x: 0, y: 0, width: size, height: size } });
    await p.close(); console.log('made', name, size);
  }
  await b.close();
})();
