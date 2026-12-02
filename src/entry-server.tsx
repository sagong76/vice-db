import { StrictMode } from 'react';
import { renderToString } from 'react-dom/server';
import App from './App';
import { CATEGORY_SLUG, PAGE_CATEGORIES, PINS, VEHICLES } from './data';
import { parsePath } from './router';
import { headHtml, metaFor } from './seo';

export { VEHICLES };

/** Every location/category page to prerender. */
export const LOCATION_ROUTES = [
  '/locations/',
  ...PAGE_CATEGORIES.map((c) => `/${CATEGORY_SLUG[c]}/`),
  ...PINS.filter((p) => p.hasPage).map((p) => `/locations/${p.slug}/`),
];
export const PIN_UPDATED: Record<string, string> = Object.fromEntries(
  PINS.filter((p) => p.hasPage).map((p) => [`/locations/${p.slug}/`, p.updated]),
);

/** Used by scripts/prerender.mjs to write one static HTML file per route. */
export function render(path: string) {
  const html = renderToString(
    <StrictMode>
      <App initialPath={path} />
    </StrictMode>,
  );
  return { html, head: headHtml(metaFor(parsePath(path))) };
}
