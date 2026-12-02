import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  ChevronRight,
  Filter,
  MapPin,
  Minus,
  Play,
  Plus,
  Search,
  Target,
  X,
  ZoomIn,
} from 'lucide-react';
import type { MapPin as MapPinType, PinCategory, Vehicle, ViewTab } from '../types';
import { categoryMeta } from '../utils';
import { formatTime, thumbUrl, watchUrl } from '../youtube';
import { locationPath } from '../router';
import { AdSlot } from './AdSlot';
import { TileMap, type TileMapHandle } from './TileMap';

interface MapViewProps {
  pins: MapPinType[];
  vehicles: Vehicle[];
  found: Record<string, boolean>;
  onToggleFound: (pinId: string) => void;
  globalSearch: string;
  onSelectVehicle: (id: string) => void;
  onOpenLocation: (slug: string) => void;
  onSwitchTab: (tab: ViewTab) => void;
  focusPinId: string | null;
  onClearFocus: () => void;
}

const CATEGORIES: PinCategory[] = ['Free Car', 'Weapon', 'Collectible', 'Money Spot', 'Property', 'Activity'];

export function MapView({
  pins,
  vehicles,
  found,
  onToggleFound,
  globalSearch,
  onSelectVehicle,
  onOpenLocation,
  focusPinId,
  onClearFocus,
}: MapViewProps) {
  const [sidebarSearch, setSidebarSearch] = useState('');
  const [activeCats, setActiveCats] = useState<Set<PinCategory>>(
    new Set(CATEGORIES),
  );
  const [zoom, setZoom] = useState(1);
  const [selected, setSelected] = useState<MapPinType | null>(null);
  const [focus, setFocus] = useState<{ pin: MapPinType; key: number } | null>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const mapRef = useRef<TileMapHandle>(null);

  const vehicleById = useMemo(() => {
    const map = new Map<string, Vehicle>();
    vehicles.forEach((v) => map.set(v.id, v));
    return map;
  }, [vehicles]);

  const toggleCat = (c: PinCategory) =>
    setActiveCats((prev) => {
      const next = new Set(prev);
      if (next.has(c)) next.delete(c);
      else next.add(c);
      return next;
    });

  const query = (sidebarSearch || globalSearch).toLowerCase().trim();

  const filteredPins = useMemo(() => {
    return pins.filter((p) => {
      if (!activeCats.has(p.category)) return false;
      if (!query) return true;
      return (
        p.title.toLowerCase().includes(query) ||
        p.region.toLowerCase().includes(query) ||
        p.category.toLowerCase().includes(query)
      );
    });
  }, [pins, activeCats, query]);

  const visiblePinIds = useMemo(() => new Set(filteredPins.map((p) => p.pin_id)), [filteredPins]);

  const counts = useMemo(() => {
    const c: Record<string, number> = {};
    pins.forEach((p) => {
      c[p.category] = (c[p.category] ?? 0) + 1;
    });
    return c;
  }, [pins]);

  const foundCount = useMemo(() => pins.filter((p) => found[p.pin_id]).length, [pins, found]);
  const progress = pins.length ? Math.round((foundCount / pins.length) * 100) : 0;

  // Focus a specific pin
  const onCenterPin = useCallback((pin: MapPinType) => {
    setSelected(pin);
    setFocus({ pin, key: Date.now() });
    setMobileMenuOpen(false);
  }, []);

  useEffect(() => {
    if (!focusPinId) return;
    const pin = pins.find((p) => p.pin_id === focusPinId);
    if (pin) onCenterPin(pin);
    onClearFocus();
  }, [focusPinId, pins, onCenterPin, onClearFocus]);

  const visiblePins = useMemo(
    () => pins.filter((p) => visiblePinIds.has(p.pin_id)),
    [pins, visiblePinIds],
  );

  const linkedVehicle = selected?.linked_car_id ? vehicleById.get(selected.linked_car_id) ?? null : null;

  return (
    <div
      className="relative flex w-full overflow-hidden border-t border-ink-700 bg-ink-950"
      style={{ height: 'calc(100dvh - 97px)', minHeight: '480px' }}
    >
      {/* Mobile backdrop */}
      {mobileMenuOpen && (
        <div
          onClick={() => setMobileMenuOpen(false)}
          className="fixed inset-0 z-30 bg-black/60 backdrop-blur-xs md:hidden"
        />
      )}

      {/* Sidebar (Drawer on mobile, fixed sidebar on desktop) */}
      <aside
        className={`${
          mobileMenuOpen
            ? 'fixed inset-y-0 left-0 z-40 flex w-[85vw] max-w-[320px] shadow-2xl'
            : 'hidden'
        } shrink-0 flex-col border-r border-ink-600 bg-ink-900 md:static md:z-auto md:flex md:w-[320px] md:shadow-none`}
      >
        {/* Mobile drawer header */}
        <div className="flex items-center justify-between border-b border-ink-700 px-3 py-2.5 md:hidden">
          <span className="text-xs font-semibold uppercase tracking-widest text-cyan-neon">
            Filters &amp; Pins
          </span>
          <button
            onClick={() => setMobileMenuOpen(false)}
            className="rounded-lg p-1.5 text-ink-300 transition hover:bg-ink-800 hover:text-white"
            aria-label="Close menu"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto scrollbar-thin p-3">
          {/* Search */}
          <div className="relative mb-3">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-300" />
            <input
              value={sidebarSearch}
              onChange={(e) => setSidebarSearch(e.target.value)}
              placeholder="Search pins or regions..."
              className="w-full rounded-lg border border-ink-600 bg-ink-850 py-2 pl-9 pr-3 text-sm text-white placeholder:text-ink-300 outline-none focus:border-cyan-neon/60"
            />
          </div>

          {/* Categories */}
          <div className="mb-4">
            <h3 className="mb-2 text-[11px] font-semibold uppercase tracking-widest text-ink-200">
              Categories
            </h3>
            <div className="flex flex-col gap-1.5">
              {CATEGORIES.map((c) => {
                const meta = categoryMeta(c);
                const Icon = meta.icon;
                const on = activeCats.has(c);
                return (
                  <button
                    key={c}
                    onClick={() => toggleCat(c)}
                    className={`flex items-center justify-between rounded-lg border px-3 py-2 text-sm transition ${
                      on
                        ? 'border-ink-500 bg-ink-800 text-white'
                        : 'border-ink-700 bg-ink-850 text-ink-300 hover:bg-ink-800'
                    }`}
                  >
                    <span className="flex items-center gap-2">
                      <span
                        className="flex h-5 w-5 items-center justify-center rounded-md"
                        style={{ backgroundColor: `${meta.color}22`, color: meta.color }}
                      >
                        <Icon className="h-3 w-3" />
                      </span>
                      {c}
                    </span>
                    <span className="flex items-center gap-2">
                      <span className="rounded-full bg-ink-700 px-1.5 py-0.5 text-[10px] font-semibold text-ink-100">
                        {counts[c] ?? 0}
                      </span>
                      <span
                        className={`h-3.5 w-3.5 rounded border transition ${
                          on ? 'border-cyan-neon bg-cyan-neon' : 'border-ink-500'
                        }`}
                      >
                        {on && <Check className="h-3 w-3 text-ink-950" strokeWidth={3} />}
                      </span>
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Progress tracker */}
          <div className="mb-4 rounded-xl border border-ink-600 bg-ink-850 p-3">
            <div className="mb-2 flex items-center justify-between">
              <h3 className="text-[11px] font-semibold uppercase tracking-widest text-ink-200">
                Progress Tracker
              </h3>
              <span className="text-xs font-semibold text-cyan-neon">
                {foundCount} / {pins.length}
              </span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-ink-700">
              <div
                className="h-full rounded-full bg-gradient-to-r from-pink-neon to-cyan-neon transition-all duration-500"
                style={{ width: `${progress}%` }}
              />
            </div>
            <p className="mt-2 text-[11px] text-ink-300">
              {progress}% of Leonida discovered. Mark pins as found to track your map completion.
            </p>
          </div>

          {/* Pin list */}
          <div className="mb-4">
            <h3 className="mb-2 text-[11px] font-semibold uppercase tracking-widest text-ink-200">
              Pins ({filteredPins.length})
            </h3>
            <div className="flex flex-col gap-1">
              {filteredPins.slice(0, 24).map((p) => {
                const meta = categoryMeta(p.category);
                const Icon = meta.icon;
                const isFound = !!found[p.pin_id];
                return (
                  <button
                    key={p.pin_id}
                    onClick={() => onCenterPin(p)}
                    className="group flex items-center gap-2 rounded-lg px-2.5 py-2 text-left transition hover:bg-ink-800"
                  >
                    <span
                      className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md"
                      style={{ backgroundColor: `${meta.color}22`, color: meta.color }}
                    >
                      <Icon className="h-3.5 w-3.5" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium text-white">{p.title}</span>
                      <span className="block truncate text-[11px] text-ink-300">{p.region}</span>
                    </span>
                    {isFound && (
                      <Check className="h-4 w-4 shrink-0 text-emerald-400" />
                    )}
                  </button>
                );
              })}
              {filteredPins.length === 0 && (
                <p className="rounded-lg bg-ink-850 px-3 py-4 text-center text-xs text-ink-300">
                  No pins match your filters.
                </p>
              )}
            </div>
          </div>
        </div>

        {/* Fixed bottom ad */}
        <div className="border-t border-ink-700 bg-ink-900 p-3">
          <AdSlot variant="rect" label="Sponsored" className="!mx-0" />
        </div>
      </aside>

      {/* Map canvas */}
      <div className="relative flex-1 overflow-hidden bg-ink-950">
        <TileMap
          ref={mapRef}
          pins={visiblePins}
          found={found}
          selectedId={selected?.pin_id ?? null}
          onSelect={setSelected}
          focus={focus}
          onZoomChange={setZoom}
        />

        {/* Top-left controls (Mobile Filter Button + Zoom indicator) */}
        <div className="absolute left-3 top-3 z-20 flex items-center gap-2">
          <button
            onClick={() => setMobileMenuOpen(true)}
            className="flex items-center gap-1.5 rounded-lg border border-cyan-neon/50 bg-ink-850/95 px-3 py-1.5 text-xs font-semibold text-white shadow-lg backdrop-blur transition hover:bg-ink-700 md:hidden"
          >
            <Filter className="h-3.5 w-3.5 text-cyan-neon" />
            <span>Filters ({filteredPins.length})</span>
          </button>

          <div className="flex items-center gap-1.5 rounded-lg border border-ink-600 bg-ink-850/90 px-2.5 py-1.5 text-xs text-ink-200 backdrop-blur">
            <ZoomIn className="h-3.5 w-3.5 text-cyan-neon" />
            {zoom.toFixed(1)}x
          </div>
        </div>

        {/* Zoom controls */}
        <div className="absolute right-3 top-3 z-20 flex flex-col gap-1">
          <button
            onClick={() => mapRef.current?.zoomIn()}
            className="flex h-9 w-9 items-center justify-center rounded-lg border border-ink-600 bg-ink-850/90 text-white backdrop-blur transition hover:bg-ink-700"
            aria-label="Zoom in"
          >
            <Plus className="h-4 w-4" />
          </button>
          <button
            onClick={() => mapRef.current?.zoomOut()}
            className="flex h-9 w-9 items-center justify-center rounded-lg border border-ink-600 bg-ink-850/90 text-white backdrop-blur transition hover:bg-ink-700"
            aria-label="Zoom out"
          >
            <Minus className="h-4 w-4" />
          </button>
          <button
            onClick={() => mapRef.current?.reset()}
            className="flex h-9 w-9 items-center justify-center rounded-lg border border-ink-600 bg-ink-850/90 text-white backdrop-blur transition hover:bg-ink-700"
            aria-label="Reset view"
          >
            <Target className="h-4 w-4" />
          </button>
        </div>

        {/* Popover card */}
        {selected && (
          <div className="absolute left-1/2 top-14 z-30 w-[330px] max-w-[calc(100%-1.5rem)] -translate-x-1/2 animate-slideUp md:top-4">
            <div className="rounded-xl border border-ink-600 bg-ink-800/95 p-4 shadow-card backdrop-blur-md">
              <div className="mb-2 flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    {(() => {
                      const meta = categoryMeta(selected.category);
                      const Icon = meta.icon;
                      return (
                        <span
                          className="flex h-5 w-5 items-center justify-center rounded-md"
                          style={{ backgroundColor: `${meta.color}22`, color: meta.color }}
                        >
                          <Icon className="h-3 w-3" />
                        </span>
                      );
                    })()}
                    <span className="text-[10px] font-semibold uppercase tracking-widest text-ink-200">
                      {selected.category}
                    </span>
                  </div>
                  <h3 className="mt-1 truncate font-display text-lg font-semibold text-white">
                    {selected.title}
                  </h3>
                  <p className="flex items-center gap-1 text-xs text-cyan-neon">
                    <MapPin className="h-3 w-3" />
                    {selected.region}
                  </p>
                </div>
                <button
                  onClick={() => setSelected(null)}
                  className="rounded-md p-1 text-ink-300 transition hover:bg-ink-700 hover:text-white"
                  aria-label="Close"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <p className="mb-3 text-sm leading-relaxed text-ink-100">{selected.description}</p>

              {selected.video && (
                <a
                  href={watchUrl(selected.video.id, selected.video.start)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="group mb-3 flex items-center gap-3 rounded-lg border border-ink-600 bg-ink-850 p-2 transition hover:border-[#ff0033]/60"
                >
                  <span className="relative h-14 w-24 shrink-0 overflow-hidden rounded">
                    <img src={thumbUrl(selected.video.id, 'mq')} alt="" loading="lazy" className="h-full w-full object-cover" />
                    <span className="absolute inset-0 flex items-center justify-center bg-black/30">
                      <Play className="h-5 w-5 fill-white text-white" />
                    </span>
                  </span>
                  <span className="min-w-0 text-xs">
                    <span className="block font-semibold text-white group-hover:text-[#ff4d6d]">
                      ▶ Watch{selected.video.start ? ` from ${formatTime(selected.video.start)}` : ''}
                    </span>
                    {selected.video.channel && <span className="block truncate text-ink-300">by {selected.video.channel}</span>}
                  </span>
                </a>
              )}

              <label className="mb-3 flex cursor-pointer items-center gap-2 rounded-lg border border-ink-600 bg-ink-850 px-3 py-2 text-sm transition hover:bg-ink-750">
                <input
                  type="checkbox"
                  checked={!!found[selected.pin_id]}
                  onChange={() => onToggleFound(selected.pin_id)}
                  className="h-4 w-4 accent-emerald-400"
                />
                <span className="flex-1 text-ink-100">Mark as Found</span>
                {found[selected.pin_id] && (
                  <Check className="h-4 w-4 text-emerald-400" />
                )}
              </label>

              {selected.hasPage && (
                <a
                  href={locationPath(selected.slug)}
                  onClick={(e) => {
                    if (e.button !== 0 || e.metaKey || e.ctrlKey) return;
                    e.preventDefault();
                    setSelected(null);
                    onOpenLocation(selected.slug);
                  }}
                  className="mb-2 flex w-full items-center justify-between rounded-lg border border-ink-600 px-3 py-2 text-sm font-semibold text-white transition hover:border-cyan-neon/50"
                >
                  <span>Full directions</span>
                  <ChevronRight className="h-4 w-4 text-cyan-neon" />
                </a>
              )}

              {linkedVehicle && (
                <button
                  onClick={() => {
                    setSelected(null);
                    onSelectVehicle(linkedVehicle.id);
                  }}
                  className="flex w-full items-center justify-between rounded-lg bg-gradient-to-r from-pink-neon/20 to-cyan-neon/20 px-3 py-2 text-sm font-semibold text-white ring-1 ring-pink-neon/40 transition hover:from-pink-neon/30 hover:to-cyan-neon/30"
                >
                  <span>View Full Car Specs</span>
                  <ChevronRight className="h-4 w-4 text-pink-neon" />
                </button>
              )}
            </div>
          </div>
        )}

        {/* Floating bottom leaderboard ad */}
        <div className="pointer-events-none absolute bottom-2 left-1/2 z-20 flex w-[calc(100%-1rem)] max-w-[728px] -translate-x-1/2 justify-center">
          <AdSlot variant="leaderboard" label="Sponsored" />
        </div>
      </div>
    </div>
  );
}
