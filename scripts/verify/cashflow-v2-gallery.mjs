import { createHash } from 'node:crypto';
import { mkdir, readFile, readdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import sharp from 'sharp';

// Browser capture is in tests/cashflow-upgrade.spec.ts. This script validates
// the delivered files and produces contact sheets for a human visual review.
const root = 'screenshots/cashflow-v2', report = 'reports/cashflow-v2';
const manifest = { purpose: 'Actual browser screenshot inventory; no visual similarity score', screenshots: [], contacts: [] };
await mkdir(report, { recursive: true });
for (const width of [360, 390, 412]) {
  const files = (await readdir(join(root, String(width)))).filter(name => /^\d\d-[a-z-]+\.png$/.test(name)).sort();
  if (files.length !== 15) throw new Error(`${width}px: expected 15 actual browser screenshots, found ${files.length}`);
  const tiles = [];
  for (let index = 0; index < files.length; index++) {
    const file = join(root, String(width), files[index]), bytes = await readFile(file), metadata = await sharp(bytes).metadata();
    if (metadata.width !== width * 2 || !metadata.height) throw new Error(`Unexpected capture dimensions: ${file}`);
    manifest.screenshots.push({ path: file.replaceAll('\\', '/'), viewportWidth: width, imageWidth: metadata.width, imageHeight: metadata.height, sha256: createHash('sha256').update(bytes).digest('hex') });
    const image = await sharp(bytes).resize(216, 506, { fit: 'contain', background: '#F4F1F9' }).png().toBuffer();
    const label = Buffer.from(`<svg width="216" height="30"><rect width="216" height="30" fill="white"/><text x="8" y="20" fill="#392852" font-family="sans-serif" font-size="12">${files[index].replace('.png', '')}</text></svg>`);
    const tile = await sharp({ create: { width: 216, height: 536, channels: 3, background: 'white' } }).composite([{ input: label, left: 0, top: 0 }, { input: image, left: 0, top: 30 }]).png().toBuffer();
    tiles.push({ input: tile, left: index % 5 * 226 + 10, top: Math.floor(index / 5) * 546 + 10 });
  }
  const path = `${report}/contact-${width}.jpg`;
  await sharp({ create: { width: 1140, height: 1650, channels: 3, background: '#EAE4F2' } }).composite(tiles).jpeg({ quality: 92 }).toFile(path);
  manifest.contacts.push(path);
}
await writeFile(`${report}/screenshot-inventory.json`, JSON.stringify(manifest, null, 2));
console.log(`${manifest.screenshots.length} screenshot files verified; 3 contact sheets written. Inspect images before reporting visual findings.`);
