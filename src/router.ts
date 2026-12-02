import { useCallback, useEffect, useState } from 'react';
import type { Route } from './types';
import { CATEGORY_BY_SLUG, CATEGORY_SLUG, PAGE_CATEGORIES, PIN_BY_SLUG, VEHICLE_BY_ID } from './data';

// Every view has its own URL so that search engines can index it and the
// prerender step (scripts/prerender.mjs) can write one static HTML file per page.

export function parsePath(pathname: string): Route {
  const path = pathname.replace(/\/+$/, '') || '/';
  if (path === '/' || path === '/map') return { name: 'map' };
  if (path === '/vehicles') return { name: 'vehicles' };
  if (path === '/compare') return { name: 'compare' };
  if (path === '/locations') return { name: 'locations' };
  const loc = path.match(/^\/locations\/([a-z0-9-]+)$/);
  if (loc && PIN_BY_SLUG.has(loc[1])) return { name: 'location', slug: loc[1] };
  const cat = CATEGORY_BY_SLUG.get(path.slice(1));
  if (cat && PAGE_CATEGORIES.includes(cat)) return { name: 'category', category: cat };
  const m = path.match(/^\/vehicles\/([a-z0-9-]+)$/);
  if (m && VEHICLE_BY_ID.has(m[1])) return { name: 'vehicle', id: m[1] };
  return { name: 'notfound' };
}

export function pathFor(route: Route): string {
  switch (route.name) {
    case 'map':
      return '/';
    case 'vehicles':
      return '/vehicles/';
    case 'compare':
      return '/compare/';
    case 'vehicle':
      return `/vehicles/${route.id}/`;
    case 'locations':
      return '/locations/';
    case 'location':
      return `/locations/${route.slug}/`;
    case 'category':
      return `/${CATEGORY_SLUG[route.category]}/`;
    default:
      return '/404/';
  }
}

export const vehiclePath = (id: string) => `/vehicles/${id}/`;
export const locationPath = (slug: string) => `/locations/${slug}/`;
export const categoryPath = (c: keyof typeof CATEGORY_SLUG) => `/${CATEGORY_SLUG[c]}/`;

/** Lets plain <a href> links navigate client-side (left click without modifiers). */
export function isPlainClick(e: React.MouseEvent): boolean {
  return e.button === 0 && !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey;
}

export function useRouter(initialPath: string) {
  const [route, setRoute] = useState<Route>(() => parsePath(initialPath));

  useEffect(() => {
    const onPop = () => setRoute(parsePath(window.location.pathname));
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  const navigate = useCallback((path: string) => {
    if (path !== window.location.pathname) window.history.pushState(null, '', path);
    setRoute(parsePath(path));
    window.scrollTo(0, 0);
  }, []);

  return { route, navigate };
}
