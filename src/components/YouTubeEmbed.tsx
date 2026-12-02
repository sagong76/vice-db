import { useState } from 'react';
import { ExternalLink, Play } from 'lucide-react';
import type { PinVideo } from '../types';
import { embedUrl, formatTime, thumbUrl, watchUrl } from '../youtube';

/**
 * Click-to-load YouTube player. Until the visitor presses play only the video's official
 * thumbnail is shown, so no YouTube cookies or scripts load and the page stays fast.
 * Playback is user-started, so it counts as a view for the creator.
 */
export function YouTubeEmbed({ video, label }: { video: PinVideo; label: string }) {
  const [playing, setPlaying] = useState(false);
  const at = video.start ? ` from ${formatTime(video.start)}` : '';

  return (
    <figure>
      <div className="relative aspect-video w-full overflow-hidden rounded-xl border border-ink-600 bg-black">
        {playing ? (
          <iframe
            src={embedUrl(video.id, video.start)}
            title={video.title || label}
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
            allowFullScreen
            className="absolute inset-0 h-full w-full"
          />
        ) : (
          <button
            type="button"
            onClick={() => setPlaying(true)}
            className="group absolute inset-0 h-full w-full"
            aria-label={`Play video guide${at}`}
          >
            <img
              src={thumbUrl(video.id)}
              alt={video.title ? `Video: ${video.title}` : `Video guide for ${label}`}
              loading="lazy"
              className="h-full w-full object-cover opacity-90 transition group-hover:opacity-100"
            />
            <span className="absolute inset-0 flex items-center justify-center">
              <span className="flex items-center gap-2 rounded-full bg-[#ff0033] px-5 py-3 font-semibold text-white shadow-lg transition group-hover:scale-105">
                <Play className="h-5 w-5 fill-white" /> Play{at}
              </span>
            </span>
          </button>
        )}
      </div>
      <figcaption className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs text-ink-200">
        <span>
          {video.title && <span className="text-ink-100">{video.title}</span>}
          {video.channel && (
            <>
              {video.title ? ' · ' : ''}Video guide by{' '}
              {video.channelUrl ? (
                <a href={video.channelUrl} target="_blank" rel="noopener noreferrer" className="font-semibold text-cyan-neon hover:underline">
                  {video.channel}
                </a>
              ) : (
                <span className="font-semibold text-ink-100">{video.channel}</span>
              )}
            </>
          )}
        </span>
        <a
          href={watchUrl(video.id, video.start)}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1 rounded-md border border-ink-600 px-2 py-1 font-semibold text-white hover:border-[#ff0033]/70"
        >
          Watch on YouTube{at} <ExternalLink className="h-3 w-3" />
        </a>
      </figcaption>
    </figure>
  );
}
