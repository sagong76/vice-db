// Helpers for YouTube guide videos linked from map pins.
// Videos are only embedded or linked (YouTube's permitted uses); frames are never copied.

/** Accepts a share link (youtu.be/ID?t=192), a watch/shorts/live/embed URL, or a bare 11-char id. */
export function parseYouTube(input: string): { id: string; start: number } | null {
  const s = input.trim();
  if (!s) return null;
  const idMatch = /^[A-Za-z0-9_-]{11}$/.test(s)
    ? [s, s]
    : s.match(/(?:youtu\.be\/|[?&]v=|\/embed\/|\/shorts\/|\/live\/)([A-Za-z0-9_-]{11})/);
  if (!idMatch) return null;
  const t = s.match(/[?&#](?:t|start)=([0-9hms]+)/)?.[1] ?? '';
  return { id: idMatch[1], start: parseTime(t) };
}

function parseTime(t: string): number {
  if (!t) return 0;
  if (/^\d+s?$/.test(t)) return parseInt(t, 10);
  const h = Number(t.match(/(\d+)h/)?.[1] ?? 0);
  const m = Number(t.match(/(\d+)m/)?.[1] ?? 0);
  const sec = Number(t.match(/(\d+)s/)?.[1] ?? 0);
  return h * 3600 + m * 60 + sec;
}

/** 192 -> "3:12", 3725 -> "1:02:05" */
export function formatTime(sec: number): string {
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = sec % 60;
  const ss = String(s).padStart(2, '0');
  return h ? `${h}:${String(m).padStart(2, '0')}:${ss}` : `${m}:${ss}`;
}

export const watchUrl = (id: string, start: number) =>
  `https://www.youtube.com/watch?v=${id}${start ? `&t=${start}s` : ''}`;

export const thumbUrl = (id: string, size: 'hq' | 'mq' = 'hq') =>
  `https://i.ytimg.com/vi/${id}/${size}default.jpg`;

/** Privacy-enhanced player; loaded only after the visitor clicks play. */
export const embedUrl = (id: string, start: number) =>
  `https://www.youtube-nocookie.com/embed/${id}?autoplay=1&rel=0&modestbranding=1${start ? `&start=${start}` : ''}`;
