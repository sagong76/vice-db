import { useMemo } from 'react';
import { BadgeCheck, ChevronRight, MapPinned } from 'lucide-react';
import type { MapPin } from '../types';
import { PINS, VEHICLE_BY_ID } from '../data';
import { categoryPath, isPlainClick, locationPath, vehiclePath } from '../router';
import { categoryTitle } from '../seo';
import { categoryMeta, displayName } from '../utils';
import { formatTime } from '../youtube';
import { AdSlot } from './AdSlot';
import { LocationCard } from './LocationsView';
import { LocationImage } from './LocationImage';
import { YouTubeEmbed } from './YouTubeEmbed';

export function LocationPage({ pin, navigate }: { pin: MapPin; navigate: (path: string) => void }) {
  const meta = categoryMeta(pin.category);
  const Icon = meta.icon;
  const vehicle = pin.linked_car_id ? VEHICLE_BY_ID.get(pin.linked_car_id) : undefined;
  const catName = categoryTitle(pin.category);

  const { nearby, sameCategory } = useMemo(() => {
    const others = PINS.filter((p) => p.hasPage && p.pin_id !== pin.pin_id);
    const dist = (p: MapPin) => Math.hypot(p.map_x - pin.map_x, p.map_y - pin.map_y);
    return {
      nearby: [...others].sort((a, b) => dist(a) - dist(b)).slice(0, 4),
      sameCategory: others.filter((p) => p.category === pin.category).slice(0, 12),
    };
  }, [pin]);

  const link = (path: string) => ({
    href: path,
    onClick: (e: React.MouseEvent) => {
      if (!isPlainClick(e)) return;
      e.preventDefault();
      navigate(path);
    },
  });

  return (
    <article className="mx-auto max-w-5xl px-3 py-5 sm:px-5">
      <nav aria-label="Breadcrumb" className="mb-3 flex flex-wrap items-center gap-1 text-xs text-ink-300">
        <a {...link('/')} className="hover:text-white">Map</a>
        <ChevronRight className="h-3 w-3" />
        <a {...link(categoryPath(pin.category))} className="hover:text-white">{catName}</a>
        <ChevronRight className="h-3 w-3" />
        <span className="text-ink-100">{pin.title}</span>
      </nav>

      <header>
        <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-widest" style={{ color: meta.color }}>
          <Icon className="h-4 w-4" /> {pin.category}
          {pin.region && <span className="text-ink-300">· {pin.region}</span>}
        </p>
        <h1 className="mt-1 font-display text-3xl font-bold text-white sm:text-4xl">
          {pin.title} <span className="text-ink-300">in GTA 6</span>
        </h1>
        <p className="mt-2 text-xs">
          {pin.verified ? (
            <span className="inline-flex items-center gap-1 text-emerald-400">
              <BadgeCheck className="h-3.5 w-3.5" /> Checked in-game{pin.updated ? ` · ${pin.updated}` : ''}
            </span>
          ) : (
            <span className="text-amber-400">From a video guide, not yet checked in-game by us</span>
          )}
        </p>
      </header>

      <div className="mt-5 grid gap-6 md:grid-cols-[1fr_320px]">
        <div className="min-w-0">
          {pin.video ? (
            <section aria-label="Video guide">
              <YouTubeEmbed video={pin.video} label={pin.title} />
            </section>
          ) : (
            <div className="aspect-video overflow-hidden rounded-xl border border-ink-600">
              <LocationImage pin={pin} size="hero" />
            </div>
          )}

          <section className="mt-6">
            <h2 className="mb-2 font-display text-xl font-semibold text-white">How to find it</h2>
            <p className="leading-relaxed text-ink-100">{pin.description}</p>
            {pin.video && pin.video.start > 0 && (
              <p className="mt-2 text-sm text-ink-200">
                The video above starts at {formatTime(pin.video.start)}, right where this spot is shown.
              </p>
            )}
          </section>

          {pin.image && pin.video && (
            <section className="mt-6">
              <h2 className="mb-2 font-display text-xl font-semibold text-white">Screenshot</h2>
              <div className="aspect-video overflow-hidden rounded-xl border border-ink-600">
                <LocationImage pin={pin} size="hero" />
              </div>
            </section>
          )}
        </div>

        <aside className="flex flex-col gap-4">
          <a
            {...link(`/?pin=${pin.pin_id}`)}
            className="flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-pink-neon to-pink-soft px-4 py-3 font-semibold text-white transition hover:shadow-neon-pink"
          >
            <MapPinned className="h-5 w-5" /> Show on the map
          </a>
          <div className="overflow-hidden rounded-xl border border-ink-600">
            <table className="w-full text-sm">
              <tbody>
                {[
                  ['Type', pin.category],
                  ['Area', pin.region || '-'],
                  ['Status', pin.verified ? 'Checked in-game' : 'From video guide'],
                  ...(pin.video?.channel ? [['Video by', pin.video.channel]] : []),
                ].map(([k, v], i) => (
                  <tr key={k} className={i % 2 ? 'bg-ink-850' : 'bg-ink-800'}>
                    <th scope="row" className="w-2/5 px-3 py-2 text-left text-[11px] font-medium uppercase tracking-wider text-ink-200">{k}</th>
                    <td className="px-3 py-2 text-white">{v}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {vehicle && (
            <a {...link(vehiclePath(vehicle.id))} className="rounded-xl border border-ink-600 bg-ink-850 p-3 text-sm hover:border-cyan-neon/50">
              <span className="text-ink-300">Vehicle</span>
              <span className="block font-semibold text-white">{displayName(vehicle)} specs &amp; price →</span>
            </a>
          )}
          <AdSlot variant="rect" label="Advertisement" />
        </aside>
      </div>

      {nearby.length > 0 && (
        <section className="mt-10">
          <h2 className="mb-3 font-display text-xl font-semibold text-white">Nearby locations</h2>
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            {nearby.map((p) => (
              <LocationCard key={p.pin_id} pin={p} navigate={navigate} compact />
            ))}
          </div>
        </section>
      )}

      {sameCategory.length > 0 && (
        <section className="mt-6">
          <h2 className="mb-2 font-display text-lg font-semibold text-white">More {catName.toLowerCase()}</h2>
          <ul className="flex flex-wrap gap-2">
            {sameCategory.map((p) => (
              <li key={p.pin_id}>
                <a {...link(locationPath(p.slug))} className="inline-block rounded-full border border-ink-600 bg-ink-850 px-3 py-1 text-sm text-ink-100 hover:border-cyan-neon/50 hover:text-white">
                  {p.title}
                </a>
              </li>
            ))}
          </ul>
        </section>
      )}

      {pin.video && (
        <p className="mt-8 text-xs text-ink-300">
          The video is embedded from YouTube and belongs to its creator{pin.video.channel ? ` (${pin.video.channel})` : ''}.
          Directions and map position are written by VICE.DB.
        </p>
      )}
    </article>
  );
}
