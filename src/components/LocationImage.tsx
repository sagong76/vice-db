import type { MapPin } from '../types';
import { categoryMeta } from '../utils';
import { thumbUrl } from '../youtube';

/**
 * Our own in-game screenshot if there is one, otherwise the video's official YouTube
 * thumbnail (shown as a link to the video), otherwise a category placeholder.
 */
export function LocationImage({ pin, size, className = '' }: { pin: MapPin; size: 'hero' | 'card'; className?: string }) {
  if (pin.image) {
    const src = size === 'hero' ? pin.image : pin.image.replace(/\.webp$/, '-640.webp');
    return (
      <img
        src={src}
        alt={`${pin.title} location in GTA 6 (in-game screenshot)`}
        loading={size === 'hero' ? 'eager' : 'lazy'}
        width={size === 'hero' ? 1280 : 640}
        height={size === 'hero' ? 720 : 360}
        className={`h-full w-full object-cover ${className}`}
      />
    );
  }
  if (pin.video) {
    return (
      <img
        src={thumbUrl(pin.video.id, size === 'hero' ? 'hq' : 'mq')}
        alt={`Video thumbnail${pin.video.channel ? ` from ${pin.video.channel}` : ''}: ${pin.title}`}
        loading="lazy"
        className={`h-full w-full object-cover ${className}`}
      />
    );
  }
  const meta = categoryMeta(pin.category);
  const Icon = meta.icon;
  return (
    <div
      role="img"
      aria-label={`${pin.title}: ${pin.category}`}
      className={`flex h-full w-full items-center justify-center bg-ink-850 ${className}`}
      style={{ backgroundImage: `radial-gradient(circle at 50% 45%, ${meta.color}33, transparent 60%)` }}
    >
      <Icon className="h-10 w-10" style={{ color: meta.color }} strokeWidth={1.5} />
    </div>
  );
}
