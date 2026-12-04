import type { MapPin, PinCategory, Vehicle } from './types';
import vehicleRows from './data/vehicles.json';
import pinRows from './data/pins.json';
import videoMeta from './data/videos.json';
import images from './data/images.json';
import { parseYouTube } from './youtube';

// Data is baked in at build time by scripts/fetch-data.mjs (Google Sheet -> JSON).
// Sheet columns (Vehicles): id, name, manufacturer, class, real_car, price, speed, accel,
// handling, free_spawn, pin_id, description, [verified], [source_url], [image_credit], [updated]
// Sheet columns (Map_Pins): pin_id, category, title, region, map_x, map_y, description,
// linked_car_id, [verified], [slug], [video_url], [channel_name], [channel_url], [updated]
// video_url: paste YouTube's share link with "Start at" ticked (youtu.be/ID?t=192).
// Video title/channel are looked up at build time (scripts/fetch-data.mjs -> videos.json);
// channel_name / channel_url in the sheet override them.
// Columns in [brackets] are optional; when missing, the row is treated as unverified.

type Row = Record<string, string | undefined>;

const withImage = new Set<string>((images as { vehicles: string[] }).vehicles);
const withLocationImage = new Set<string>((images as { locations: string[] }).locations);
const VIDEOS = videoMeta as Record<string, { title?: string; author_name?: string; author_url?: string }>;

function num(val: unknown, fallback = 0): number {
  const cleaned = String(val ?? '').replace(/[^0-9.-]/g, '');
  const n = Number(cleaned);
  return Number.isFinite(n) && cleaned !== '' ? n : fallback;
}

const clamp = (n: number) => Math.min(100, Math.max(0, n));
const str = (v: unknown) => String(v ?? '').trim();
const yes = (v: unknown) => /^(y|yes|true|1|✅|o)$/i.test(str(v));

function slugify(s: string): string {
  return s
    .toLowerCase()
    .replace(/['’]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

function toVehicle(row: Row): Vehicle {
  const id = slugify(str(row.id) || str(row.name));
  return {
    id,
    name: str(row.name),
    manufacturer: str(row.manufacturer),
    class: str(row.class) || 'Sports',
    real_car: str(row.real_car),
    price: num(row.price),
    speed: clamp(num(row.speed)),
    accel: clamp(num(row.accel)),
    handling: clamp(num(row.handling)),
    free_spawn: str(row.free_spawn) || 'No',
    pin_id: str(row.pin_id),
    // Only our own screenshots are used. Stock photos of real cars (image_url column)
    // are deliberately ignored: they are not the in-game vehicle.
    image: withImage.has(id) ? `/images/vehicles/${id}.webp` : null,
    image_credit: str(row.image_credit),
    description: str(row.description),
    verified: yes(row.verified),
    source_url: str(row.source_url),
    updated: str(row.updated),
  };
}

function toPin(row: Row): MapPin {
  const yt = parseYouTube(str(row.video_url));
  const meta = yt ? VIDEOS[yt.id] ?? {} : {};
  const video = yt
    ? {
        ...yt,
        title: meta.title ?? '',
        channel: str(row.channel_name) || meta.author_name || '',
        channelUrl: str(row.channel_url) || meta.author_url || '',
      }
    : null;
  const slug = slugify(str(row.slug) || str(row.title));
  const verified = yes(row.verified);
  return {
    pin_id: str(row.pin_id),
    category: (str(row.category) || 'Free Car') as MapPin['category'],
    title: str(row.title),
    region: str(row.region),
    map_x: clamp(num(row.map_x, 50)),
    map_y: clamp(num(row.map_y, 50)),
    description: str(row.description),
    linked_car_id: slugify(str(row.linked_car_id)),
    verified,
    slug,
    video,
    image: withLocationImage.has(slug) ? `/images/locations/${slug}.webp` : null,
    updated: str(row.updated),
    hasPage: !!video || verified,
  };
}

/** Two pins with the same title get the pin_id appended so every URL is unique. */
function uniqueSlugs(pins: MapPin[]): MapPin[] {
  const seen = new Map<string, number>();
  pins.forEach((p) => seen.set(p.slug, (seen.get(p.slug) ?? 0) + 1));
  return pins.map((p) => ((seen.get(p.slug) ?? 0) > 1 ? { ...p, slug: `${p.slug}-${slugify(p.pin_id)}` } : p));
}

export const VEHICLES: Vehicle[] = (vehicleRows as Row[])
  .map(toVehicle)
  .filter((v) => v.id && v.name);

// Pins without valid coordinates (empty, or outside 0-100) are left off the map and get no
// page, instead of piling up at the centre or being clamped onto the map edge.
// Fill map_x / map_y using https://gta6vicedb.com/?coords to bring them back.
const pct = (v: unknown) => {
  const s = str(v);
  const n = Number(s);
  return s !== '' && Number.isFinite(n) && n >= 0 && n <= 100;
};
const placed = (r: Row) => pct(r.map_x) && pct(r.map_y);
export const UNPLACED_PIN_COUNT = (pinRows as Row[]).filter((r) => str(r.pin_id) && !placed(r)).length;
export const PINS: MapPin[] = uniqueSlugs(
  (pinRows as Row[]).filter(placed).map(toPin).filter((p) => p.pin_id && p.title),
);

export const VEHICLE_BY_ID = new Map(VEHICLES.map((v) => [v.id, v]));
export const PIN_BY_ID = new Map(PINS.map((p) => [p.pin_id, p]));
export const PIN_BY_SLUG = new Map(PINS.filter((p) => p.hasPage).map((p) => [p.slug, p]));

/** URL segment for each category page, e.g. /weapons/ */
export const CATEGORY_SLUG: Record<PinCategory, string> = {
  Weapon: 'weapons',
  Collectible: 'collectibles',
  'Money Spot': 'money-spots',
  'Free Car': 'free-cars',
  Property: 'properties',
  Activity: 'activities',
};
export const CATEGORY_BY_SLUG = new Map(
  (Object.entries(CATEGORY_SLUG) as [PinCategory, string][]).map(([c, s]) => [s, c]),
);
/** Categories that have at least one page-worthy pin (others get no category page). */
export const PAGE_CATEGORIES: PinCategory[] = (Object.keys(CATEGORY_SLUG) as PinCategory[]).filter((c) =>
  PINS.some((p) => p.category === c && p.hasPage),
);

/** Classes in the order they first appear, used for filter pills and class sections. */
export const CLASSES: string[] = [...new Set(VEHICLES.map((v) => v.class))];
