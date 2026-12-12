import React, { useEffect, useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Pause, Play } from 'lucide-react';
import type { MemoryItem } from '../types';
import { SafeImage } from './SafeImage';

interface VideoRecapPlayerProps {
  memories: MemoryItem[];
  fallbackCover: string;
}

export const VideoRecapPlayer: React.FC<VideoRecapPlayerProps> = ({
  memories,
  fallbackCover,
}) => {
  const slides = useMemo(() => {
    const photos = memories.filter((m) => m.mediaType === 'photo');
    if (photos.length > 0) return photos;
    return [
      {
        id: 'fallback',
        title: 'Umroh Ibu Marsah di Tanah Suci',
        mediaType: 'photo' as const,
        mediaUrl: fallbackCover,
        thumbnailUrl: fallbackCover,
        location: 'Madinah' as const,
        dayNumber: 1,
        capturedDate: '8–12 Des 2026',
        caption: 'Setiap langkah adalah doa, setiap momen menjadi kenangan.',
        cameraNote: '',
        isFeatured: true,
        isPublished: true,
        authorId: 'admin',
      },
    ];
  }, [memories, fallbackCover]);

  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(true);

  useEffect(() => {
    if (!playing || slides.length <= 1) return;
    const timer = window.setInterval(() => {
      setIndex((prev) => (prev + 1) % slides.length);
    }, 4000);
    return () => window.clearInterval(timer);
  }, [playing, slides.length]);

  const current = slides[index] || slides[0];

  return (
    <div className="relative w-full h-[360px] lg:h-[520px] bg-black overflow-hidden flex items-center justify-center">
      <SafeImage
        key={current.id}
        src={current.mediaUrl}
        alt={current.title}
        fallbackTitle={current.title}
        className="w-full h-full object-cover transition-transform duration-1000 scale-105"
      />
      <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/20 to-black/35" />

      {/* Top Caption Bar */}
      <div className="absolute top-4 left-4 right-14 flex items-center gap-2 text-xs text-[#E6C987]">
        <span>
          Kilas Balik Video · {current.location} · Hari ke-{current.dayNumber}
        </span>
      </div>

      {/* Bottom Subtitle & Video Controls */}
      <div className="absolute inset-x-0 bottom-0 p-5 space-y-3">
        <div>
          <p className="font-editorial text-xl md:text-2xl font-semibold text-white leading-snug">
            {current.title}
          </p>
          <p className="text-xs text-[#E5E0D5] line-clamp-2 mt-1">{current.caption}</p>
        </div>

        {/* Progress bars */}
        <div className="flex items-center gap-1.5">
          {slides.map((s, i) => (
            <button
              key={s.id}
              type="button"
              aria-label={`Putar slide ${i + 1}`}
              onClick={() => setIndex(i)}
              className={`h-1 rounded-full flex-1 transition-colors cursor-pointer ${
                i === index
                  ? 'bg-[#C9A45C]'
                  : i < index
                  ? 'bg-white/70'
                  : 'bg-white/25'
              }`}
            />
          ))}
        </div>

        <div className="flex items-center justify-between text-xs text-white">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setPlaying((p) => !p)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-white/15 hover:bg-white/25 transition-colors cursor-pointer"
            >
              {playing ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
              {playing ? 'Jeda' : 'Putar'}
            </button>
            <button
              type="button"
              aria-label="Slide sebelumnya"
              onClick={() => setIndex((prev) => (prev - 1 + slides.length) % slides.length)}
              className="p-1.5 rounded-md bg-white/15 hover:bg-white/25 cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              aria-label="Slide berikutnya"
              onClick={() => setIndex((prev) => (prev + 1) % slides.length)}
              className="p-1.5 rounded-md bg-white/15 hover:bg-white/25 cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
          <span className="font-mono tabular-nums text-[#E6C987]">
            {String(index + 1).padStart(2, '0')} / {String(slides.length).padStart(2, '0')}
          </span>
        </div>
      </div>
    </div>
  );
};
