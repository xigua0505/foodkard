import sharp from 'sharp';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const assets = path.join(root, 'assets');

const tasks = [
  ['icon-background.svg', 'icon-background.png', 1024],
  ['icon-foreground.svg', 'icon-foreground.png', 1024],
  ['icon-only.svg', 'icon-only.png', 1024],
  ['splash.svg', 'splash.png', 2732],
];

for (const [source, target, size] of tasks) {
  await sharp(path.join(assets, source))
    .resize(size, size)
    .png({ compressionLevel: 9 })
    .toFile(path.join(assets, target));
  console.log(`✓ ${target}`);
}
