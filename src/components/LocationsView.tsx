import { Play } from 'lucide-react';
import type { MapPin, PinCategory } from '../types';
import { PAGE_CATEGORIES, PINS } from '../data';
import { categoryPath, isPlainClick, locationPath } from '../router';
import { categoryTitle } from '../seo';
import { categoryMeta } from '../utils';
import { formatTime } from '../youtube';
import { LocationImage } from './LocationImage';

type Nav = (path: string) => void;

function go(navigate: Nav, path: string) {
  return (e: React.MouseEvent) => {
    if (!isPlainClick(e)) return;
    e.preventDefault();
    navigate(path);
  };
}

export function LocationCard({ pin, navigate, compact = false }: { pin: MapPin; navigate: Nav; compact?: boolean }) {
  const href = locationPath(pin.slug);
  const meta = categoryMeta(pin.category);
  return (
    <a href={href} onClick={go(navigate, href)} className="group flex flex-col overflow-hidden rounded-xl border border-ink-600 bg-ink-800 transition hover:border-pink-neon/50">
      <div className="relative aspect-video overflow-hidden bg-ink-850">
        <LocationImage pin={pin} size="card" className="transition duration-500 group-hover:scale-105" />
        {pin.video && (
          <span className="absolute bottom-1.5 right-1.5 flex items-center gap-1 rounded bg-black/80 px-1.5 py-0.5 text-[11px] font-semibold text-white">
            <Play className="h-3 w-3 fill-white" />
            {pin.video.start ? formatTime(pin.video.start) : 'Video'}
          </span>
        )}
      </div>
      <div className="p-3">
        <p className="text-[10px] font-semibold uppercase tracking-widest" style={{ color: meta.color }}>
          {pin.category}
          {pin.region && <span className="text-ink-300"> · {pin.region}</span>}
        </p>
        <p className="mt-0.5 font-semibold text-white group-hover:text-pink-neon">{pin.title}</p>
        {!compact && <p className="mt-1 line-clamp-2 text-sm text-ink-200">{pin.description}</p>}
        {!compact && pin.video?.channel && <p className="mt-1.5 text-[11px] text-ink-300">Video: {pin.video.channel}</p>}
      </div>
    </a>
  );
}

/** /locations/ (all categories) or a single category page such as /weapons/. */
export function LocationsView({ category, navigate }: { category?: PinCategory; navigate: Nav }) {
  const cats = category ? [category] : PAGE_CATEGORIES;
  const total = PINS.filter((p) => p.hasPage).length;

  return (
    <div className="mx-auto max-w-[1400px] px-3 py-6 sm:px-5">
      <h1 className="font-display text-2xl font-bold text-white sm:text-3xl">
        {category ? `GTA 6 ${category} Locations` : 'GTA 6 Locations with Video Guides'}
      </h1>
      <p className="mt-1 max-w-3xl text-sm leading-relaxed text-ink-200">
        {category
          ? `Every ${category.toLowerCase()} location we have mapped in Leonida. Each one has a map pin, short directions and a video guide that starts at the moment the spot is shown.`
          : `${total} spots across Leonida, each with a map pin, short directions and a video guide from GTA YouTubers that starts at the right moment. Open the map to see them all at once.`}
      </p>

      <nav className="mt-4 flex flex-wrap gap-2" aria-label="Location categories">
        {category && (
          <a href="/locations/" onClick={go(navigate, '/locations/')} className="rounded-full border border-ink-600 bg-ink-850 px-3.5 py-1.5 text-sm text-ink-200 hover:text-white">
            All
          </a>
        )}
        {PAGE_CATEGORIES.map((c) => {
          const n = PINS.filter((p) => p.category === c && p.hasPage).length;
          const active = c === category;
          return (
            <a
              key={c}
              href={categoryPath(c)}
              onClick={go(navigate, categoryPath(c))}
              aria-current={active ? 'page' : undefined}
              className={`rounded-full border px-3.5 py-1.5 text-sm ${active ? 'border-pink-neon/50 bg-pink-neon/10 text-pink-neon' : 'border-ink-600 bg-ink-850 text-ink-200 hover:text-white'}`}
            >
              {categoryTitle(c)} <span className="text-ink-300">({n})</span>
            </a>
          );
        })}
      </nav>

      {total === 0 && (
        <p className="mt-10 rounded-xl border border-ink-600 bg-ink-850 p-8 text-center text-ink-200">
          Video-guided locations are being added. Meanwhile, browse all pins on the map.
        </p>
      )}

      {cats.map((c) => {
        const list = PINS.filter((p) => p.category === c && p.hasPage);
        if (!list.length) return null;
        return (
          <section key={c} className="mt-8">
            {!category && (
              <h2 className="mb-3 font-display text-xl font-semibold text-white">
                <a href={categoryPath(c)} onClick={go(navigate, categoryPath(c))} className="hover:text-pink-neon">
                  {categoryTitle(c)} ({list.length})
                </a>
              </h2>
            )}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {(category ? list : list.slice(0, 8)).map((p) => (
                <LocationCard key={p.pin_id} pin={p} navigate={navigate} />
              ))}
            </div>
          </section>
        );
      })}
    </div>
  );
}
