export type VehicleClass = string;

export interface Vehicle {
  id: string;
  name: string;
  manufacturer: string;
  class: VehicleClass;
  real_car: string;
  price: number;
  speed: number; // 0-100
  accel: number; // 0-100
  handling: number; // 0-100
  free_spawn: 'Yes' | 'No' | string;
  pin_id: string;
  /** Local screenshot path (/images/vehicles/<id>.webp) or null when none exists yet. */
  image: string | null;
  image_credit: string;
  description: string;
  /** true only when confirmed in-game or from 2+ reliable sources. */
  verified: boolean;
  source_url: string;
  updated: string;
}

export type PinCategory = 'Free Car' | 'Weapon' | 'Collectible' | 'Property' | 'Activity' | 'Money Spot';

export interface MapPin {
  pin_id: string;
  category: PinCategory;
  title: string;
  region: string;
  map_x: number; // percentage 0-100
  map_y: number; // percentage 0-100
  description: string;
  linked_car_id: string;
  verified: boolean;
  /** URL part for /locations/<slug>/ */
  slug: string;
  /** YouTube guide video, from the sheet's video_url column. */
  video: PinVideo | null;
  /** Our own in-game screenshot (/images/locations/<slug>.webp) or null. */
  image: string | null;
  updated: string;
  /** Only pins backed by a video or verified in-game get their own indexable page. */
  hasPage: boolean;
}

export interface PinVideo {
  id: string;
  /** Start time in seconds (from ?t= in the shared link). */
  start: number;
  title: string;
  channel: string;
  channelUrl: string;
}

export type ViewTab = 'map' | 'locations' | 'vehicles' | 'compare';

export type Route =
  | { name: 'map' }
  | { name: 'vehicles' }
  | { name: 'compare' }
  | { name: 'vehicle'; id: string }
  | { name: 'locations' }
  | { name: 'category'; category: PinCategory }
  | { name: 'location'; slug: string }
  | { name: 'notfound' };

export interface FoundState {
  [pinId: string]: boolean;
}
