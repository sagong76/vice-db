// Downloads the Google Sheet tabs at build time and writes them to src/data/*.json.
// The site no longer fetches the sheet in the browser: every deploy bakes the data
// into static HTML, so pages are crawlable and do not depend on a third-party proxy.
//
// If the download fails (offline, sheet not public), the last committed JSON is kept
// so the build still succeeds.
import { readFileSync, writeFileSync, existsSync } from 'node:fs';

const SHEET_ID = process.env.SHEET_ID || '1X-iXmEIPEgvWptnvVByzoTZk5W8DnaTMBPlx--NxsEo';
const TABS = { Vehicles: 'src/data/vehicles.json', Map_Pins: 'src/data/pins.json' };
// Column that every real row has; used to detect a broken export.
const KEY = { Vehicles: 'id', Map_Pins: 'pin_id' };

function parseCsv(text) {
  const rows = [];
  let row = [];
  let field = '';
  let inQuotes = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (inQuotes) {
      if (c === '"' && text[i + 1] === '"') { field += '"'; i++; }
      else if (c === '"') inQuotes = false;
      else field += c;
    } else if (c === '"') inQuotes = true;
    else if (c === ',') { row.push(field); field = ''; }
    else if (c === '\n') { row.push(field); rows.push(row); row = []; field = ''; }
    else if (c !== '\r') field += c;
  }
  if (field || row.length) { row.push(field); rows.push(row); }
  const [header, ...body] = rows;
  const keys = header.map((h) => h.trim());
  return body
    .filter((r) => r.some((v) => v.trim() !== ''))
    .map((r) => Object.fromEntries(keys.map((k, i) => [k, (r[i] ?? '').trim()])))
    .map((o) => { delete o['']; return o; });
}

let failed = 0;
for (const [tab, out] of Object.entries(TABS)) {
  const url = `https://docs.google.com/spreadsheets/d/${SHEET_ID}/gviz/tq?tqx=out:csv&headers=1&sheet=${encodeURIComponent(tab)}`;
  // headers=1: without it Google guesses the header rows, and once a sheet has mostly-empty
  // columns it can fold every data row into the header (one row, no data).
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(20000) });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const rows = parseCsv(await res.text());
    if (!rows.length) throw new Error('empty sheet');
    if (!(KEY[tab] in rows[0])) throw new Error(`no "${KEY[tab]}" column (broken export?)`);
    if (existsSync(out)) {
      const prev = JSON.parse(readFileSync(out, 'utf8')).length;
      if (prev >= 10 && rows.length < prev * 0.5) {
        throw new Error(`only ${rows.length} rows vs ${prev} before; refusing a >50% drop (delete in smaller steps if intended)`);
      }
    }
    writeFileSync(out, JSON.stringify(rows, null, 2) + '\n');
    console.log(`[fetch-data] ${tab}: ${rows.length} rows -> ${out}`);
  } catch (err) {
    failed++;
    if (!existsSync(out)) {
      console.error(`[fetch-data] ${tab} failed (${err.message}) and no cached ${out} exists`);
      process.exit(1);
    }
    console.warn(`[fetch-data] ${tab} failed (${err.message}); keeping cached ${out}`);
  }
}
// Map_Pins coordinates are percentages (0-100). Anything else hides the pin, so say which.
try {
  const pins = JSON.parse(readFileSync(new URL('../src/data/pins.json', import.meta.url), 'utf8'));
  const ok = (v) => String(v ?? '').trim() !== '' && Number(v) >= 0 && Number(v) <= 100;
  for (const p of pins) {
    const x = String(p.map_x ?? '').trim();
    const y = String(p.map_y ?? '').trim();
    if ((x || y) && !(ok(x) && ok(y))) {
      console.warn(`[fetch-data] ${p.pin_id}: map_x/map_y "${x}, ${y}" must be 0-100 (use ?coords); pin hidden`);
    }
  }
} catch {}
if (failed) console.warn(`[fetch-data] ${failed} tab(s) used cached data`);

// Look up title + channel for every YouTube link in Map_Pins via YouTube's public oEmbed
// endpoint (no API key). Results are cached in src/data/videos.json, so only new videos
// are requested and an offline build still has the names.
const VIDEOS_FILE = 'src/data/videos.json';
const videos = existsSync(VIDEOS_FILE) ? JSON.parse(readFileSync(VIDEOS_FILE, 'utf8')) : {};
const pins = existsSync(TABS.Map_Pins) ? JSON.parse(readFileSync(TABS.Map_Pins, 'utf8')) : [];
const ids = new Set();
for (const p of pins) {
  const v = String(p.video_url ?? '').trim();
  const m = /^[A-Za-z0-9_-]{11}$/.test(v)
    ? [v, v]
    : v.match(/(?:youtu\.be\/|[?&]v=|\/embed\/|\/shorts\/|\/live\/)([A-Za-z0-9_-]{11})/);
  if (m) ids.add(m[1]);
}
let looked = 0;
for (const id of ids) {
  if (videos[id]?.title) continue;
  try {
    const url = `https://www.youtube.com/oembed?format=json&url=${encodeURIComponent(`https://www.youtube.com/watch?v=${id}`)}`;
    const res = await fetch(url, { signal: AbortSignal.timeout(15000) });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const { title, author_name, author_url } = await res.json();
    videos[id] = { title, author_name, author_url };
    looked++;
  } catch (err) {
    console.warn(`[fetch-data] video ${id}: ${err.message} (private, deleted or offline?)`);
  }
}
writeFileSync(VIDEOS_FILE, JSON.stringify(videos, null, 2) + '\n');
console.log(`[fetch-data] videos: ${ids.size} linked, ${looked} newly looked up`);
