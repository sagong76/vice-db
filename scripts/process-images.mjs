// Turns raw screenshots into optimized web images.
//
// Vehicles:  images-src/vehicles/<vehicle id>.png   e.g. grotti-cheetah.png
// Locations: images-src/locations/<location slug>.png e.g. rocket-launcher-drop.png
//            (the slug is the last part of the location page URL /locations/<slug>/)
// png / jpg / jpeg / webp all work. Use only your own in-game screenshots:
// never frames captured from other people's videos.
//
// On build this writes public/images/<kind>/<name>.webp (1280px) and <name>-640.webp,
// and src/data/images.json listing which names have an image.
import { readdirSync, mkdirSync, writeFileSync, existsSync, statSync } from 'node:fs';
import { join, parse } from 'node:path';
import sharp from 'sharp';

const manifest = {};
for (const kind of ['vehicles', 'locations']) {
  const src = `images-src/${kind}`;
  const out = `public/images/${kind}`;
  mkdirSync(out, { recursive: true });
  const files = existsSync(src) ? readdirSync(src).filter((f) => /\.(png|jpe?g|webp)$/i.test(f)) : [];
  const names = [];
  for (const file of files) {
    const name = parse(file).name.toLowerCase();
    const input = join(src, file);
    const big = join(out, `${name}.webp`);
    const small = join(out, `${name}-640.webp`);
    const fresh = existsSync(big) && existsSync(small) && statSync(big).mtimeMs >= statSync(input).mtimeMs;
    if (!fresh) {
      // 16:9 crop centred on the subject, matching the card and hero frames.
      const base = sharp(input).resize(1280, 720, { fit: 'cover', position: 'attention' });
      await base.clone().webp({ quality: 80 }).toFile(big);
      await base.clone().resize(640, 360).webp({ quality: 75 }).toFile(small);
    }
    names.push(name);
  }
  manifest[kind] = names.sort();
  console.log(`[process-images] ${kind}: ${names.length} screenshot(s) ready`);
}
mkdirSync('src/data', { recursive: true });
writeFileSync('src/data/images.json', JSON.stringify(manifest, null, 2) + '\n');
