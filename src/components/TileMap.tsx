import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check } from 'lucide-react';
import type * as Leaflet from 'leaflet';
import 'leaflet/dist/leaflet.css';
import type { MapPin } from '../types';
import { categoryMeta } from '../utils';

/**
 * Official Leonida poster map, cut into 256px WebP tiles (public/tiles/leonida-official-v1).
 * W/H = pixel size of the cropped poster, MAX_Z = deepest tile folder.
 * Pin positions stay as map_x / map_y percentages (0-100) of this image.
 */
const MAP_W = 5379;
const MAP_H = 7503;
const MAX_Z = 5;
const TILE_URL = '/tiles/leonida-official-v1/{z}/{y}/{x}.webp';
const PREVIEW_URL = '/images/map/leonida-preview.webp';
const SEA = '#00a8c6';
const FOCUS_ZOOM = 4;

export interface TileMapHandle {
  zoomIn: () => void;
  zoomOut: () => void;
  reset: () => void;
}

interface TileMapProps {
  pins: MapPin[];
  found: Record<string, boolean>;
  selectedId: string | null;
  onSelect: (pin: MapPin) => void;
  /** Pin to fly to; `key` changes every time a new focus is requested. */
  focus: { pin: MapPin; key: number } | null;
  /** Called with the zoom relative to the initial "whole map" view (1 = whole map). */
  onZoomChange?: (relative: number) => void;
}

export const TileMap = forwardRef<TileMapHandle, TileMapProps>(function TileMap(
  { pins, found, selectedId, onSelect, focus, onZoomChange },
  ref,
) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<Leaflet.Map | null>(null);
  const LRef = useRef<typeof Leaflet | null>(null);
  const layerRef = useRef<Leaflet.LayerGroup | null>(null);
  const boundsRef = useRef<Leaflet.LatLngBounds | null>(null);
  const baseZoomRef = useRef(0);
  const zoomCbRef = useRef(onZoomChange);
  zoomCbRef.current = onZoomChange;

  const [ready, setReady] = useState(false);
  const [markerEls, setMarkerEls] = useState<Array<[MapPin, HTMLElement]>>([]);
  const [picked, setPicked] = useState<string | null>(null);

  // Pin coordinate helper for re-placing pins: open the map with ?coords in the URL,
  // click a spot, and paste the copied "map_x, map_y" values into the Map_Pins sheet.
  // (Read after mount so the prerendered HTML and the first client render match.)
  const [coordsMode, setCoordsMode] = useState(false);
  useEffect(() => {
    setCoordsMode(new URLSearchParams(window.location.search).has('coords'));
  }, []);

  // Create the map once (Leaflet needs `window`, so it is loaded only in the browser).
  useEffect(() => {
    let cancelled = false;
    let map: Leaflet.Map | null = null;

    import('leaflet').then((mod) => {
      const L = (mod as unknown as { default?: typeof Leaflet }).default ?? (mod as typeof Leaflet);
      if (cancelled || !containerRef.current) return;

      map = L.map(containerRef.current, {
        crs: L.CRS.Simple,
        minZoom: 1,
        maxZoom: MAX_Z + 1,
        zoomSnap: 0.25,
        zoomDelta: 0.5,
        wheelPxPerZoomLevel: 120,
        attributionControl: false,
        zoomControl: false,
      });

      const px = (x: number, y: number) => map!.unproject([x, y], MAX_Z);
      const bounds = L.latLngBounds(px(0, MAP_H), px(MAP_W, 0));

      // Low-res preview under the tiles (imageOverlay sits above tiles by default).
      map.createPane('preview');
      map.getPane('preview')!.style.zIndex = '150';
      L.imageOverlay(PREVIEW_URL, bounds, { pane: 'preview' }).addTo(map);

      L.tileLayer(TILE_URL, {
        tileSize: 256,
        noWrap: true,
        bounds,
        maxNativeZoom: MAX_Z,
        keepBuffer: 4,
      }).addTo(map);

      map.fitBounds(bounds);
      map.setMaxBounds(bounds.pad(0.15));
      baseZoomRef.current = map.getZoom();

      map.on('zoomend', () => {
        zoomCbRef.current?.(2 ** (map!.getZoom() - baseZoomRef.current));
      });

      LRef.current = L;
      mapRef.current = map;
      boundsRef.current = bounds;
      layerRef.current = L.layerGroup().addTo(map);
      zoomCbRef.current?.(1);
      setReady(true);
    });

    return () => {
      cancelled = true;
      map?.remove();
      mapRef.current = null;
      layerRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!ready || !map || !coordsMode) return;
    const onClick = (e: Leaflet.LeafletMouseEvent) => {
      const p = map.project(e.latlng, MAX_Z);
      const x = (p.x / MAP_W) * 100;
      const y = (p.y / MAP_H) * 100;
      if (x < 0 || x > 100 || y < 0 || y > 100) {
        setPicked('outside the map');
        return;
      }
      const text = `${x.toFixed(1)}, ${y.toFixed(1)}`;
      setPicked(text);
      navigator.clipboard?.writeText(text).catch(() => {});
    };
    map.on('click', onClick);
    return () => {
      map.off('click', onClick);
    };
  }, [ready, coordsMode]);

  // (Re)create one Leaflet marker per visible pin; React renders the pin itself into it.
  useEffect(() => {
    const L = LRef.current;
    const map = mapRef.current;
    const layer = layerRef.current;
    if (!ready || !L || !map || !layer) return;

    layer.clearLayers();
    const els: Array<[MapPin, HTMLElement]> = [];
    pins.forEach((p) => {
      const latlng = map.unproject([(p.map_x / 100) * MAP_W, (p.map_y / 100) * MAP_H], MAX_Z);
      const marker = L.marker(latlng, {
        icon: L.divIcon({ className: 'vdb-pin', html: '', iconSize: [28, 28], iconAnchor: [14, 14] }),
        keyboard: false,
        riseOnHover: true,
      }).addTo(layer);
      const el = marker.getElement();
      if (el) els.push([p, el]);
    });
    setMarkerEls(els);
  }, [ready, pins]);

  // Fly to a focused pin (from the sidebar list or a vehicle page link).
  useEffect(() => {
    const map = mapRef.current;
    if (!ready || !map || !focus) return;
    const { pin } = focus;
    const latlng = map.unproject([(pin.map_x / 100) * MAP_W, (pin.map_y / 100) * MAP_H], MAX_Z);
    map.flyTo(latlng, Math.max(map.getZoom(), FOCUS_ZOOM), { duration: 0.6 });
  }, [ready, focus]);

  useImperativeHandle(
    ref,
    () => ({
      zoomIn: () => mapRef.current?.zoomIn(),
      zoomOut: () => mapRef.current?.zoomOut(),
      reset: () => {
        if (mapRef.current && boundsRef.current) mapRef.current.fitBounds(boundsRef.current);
      },
    }),
    [],
  );

  return (
    <div className="absolute inset-0 isolate" style={{ backgroundColor: SEA }}>
      {/* Shown before Leaflet loads and in the prerendered HTML (no-JS / crawlers). */}
      {!ready && (
        <img
          src={PREVIEW_URL}
          alt="Interactive map of GTA 6 Leonida"
          draggable={false}
          className="absolute inset-0 h-full w-full select-none object-contain"
        />
      )}
      <div ref={containerRef} className="absolute inset-0" style={{ backgroundColor: SEA }} />

      {markerEls.map(([p, el]) =>
        createPortal(
          <PinButton
            pin={p}
            isFound={!!found[p.pin_id]}
            isSelected={selectedId === p.pin_id}
            onSelect={onSelect}
          />,
          el,
          p.pin_id,
        ),
      )}

      {coordsMode && (
        <div className="pointer-events-none absolute bottom-24 left-3 z-[1000] rounded-lg bg-ink-900/95 px-3 py-2 text-xs text-white ring-1 ring-cyan-neon/40">
          {picked ? (
            <>
              map_x, map_y = <b className="text-pink-neon">{picked}</b>
              {picked.includes(',') && ' (copied)'}
            </>
          ) : (
            'Coordinate mode: click the map to copy map_x, map_y'
          )}
        </div>
      )}
    </div>
  );
});

function PinButton({
  pin,
  isFound,
  isSelected,
  onSelect,
}: {
  pin: MapPin;
  isFound: boolean;
  isSelected: boolean;
  onSelect: (pin: MapPin) => void;
}) {
  const meta = categoryMeta(pin.category);
  const Icon = meta.icon;
  return (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        onSelect(pin);
      }}
      className="group relative block h-7 w-7"
      aria-label={pin.title}
    >
      <span
        className={`flex h-7 w-7 items-center justify-center rounded-full border-2 transition ${
          isSelected ? 'scale-125' : 'group-hover:scale-110'
        }`}
        style={{
          backgroundColor: isFound ? 'rgba(16,185,129,0.85)' : `${meta.color}cc`,
          borderColor: isFound ? '#34d399' : meta.color,
          boxShadow: `0 0 ${isSelected ? '16px' : '8px'} ${meta.color}`,
        }}
      >
        <Icon className="h-3.5 w-3.5 text-white" strokeWidth={2.5} />
      </span>
      {isFound && (
        <span className="absolute -right-1 -top-1 flex h-3.5 w-3.5 items-center justify-center rounded-full bg-emerald-500 ring-2 ring-ink-950">
          <Check className="h-2.5 w-2.5 text-white" strokeWidth={3} />
        </span>
      )}
      <span className="pointer-events-none absolute left-1/2 top-full z-10 mt-1 -translate-x-1/2 whitespace-nowrap rounded-md bg-ink-800/95 px-2 py-1 text-[11px] font-medium text-white opacity-0 shadow-card ring-1 ring-ink-600 transition group-hover:opacity-100">
        {pin.title}
      </span>
    </button>
  );
}
