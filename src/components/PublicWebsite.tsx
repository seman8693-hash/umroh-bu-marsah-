import React, { useEffect, useMemo, useState } from 'react';
import {
  BookOpen,
  Calendar,
  ChevronLeft,
  ChevronRight,
  MapPin,
  Menu,
  Play,
  Search,
  Send,
  X,
} from 'lucide-react';
import {
  AlbumSettings,
  FamilyPrayer,
  ItineraryDay,
  MemoryItem,
  SCHEMA_LIMITS,
  StoryChapter,
} from '../types';
import { SafeImage } from './SafeImage';
import { VideoRecapPlayer } from './VideoRecapPlayer';

interface PublicWebsiteProps {
  settings: AlbumSettings;
  memories: MemoryItem[];
  stories: StoryChapter[];
  itinerary: ItineraryDay[];
  prayers: FamilyPrayer[];
  isAdmin: boolean;
  loading: boolean;
  onOpenDashboard: () => void;
  onSubmitPrayer: (data: {
    senderName: string;
    relation: string;
    message: string;
  }) => Promise<void>;
}

type GalleryFilter = 'Semua' | 'Madinah' | 'Makkah' | 'Thaif' | 'Video';

function getYouTubeEmbedUrl(url: string): string | null {
  try {
    const parsed = new URL(url);
    if (parsed.hostname.includes('youtube.com')) {
      const v = parsed.searchParams.get('v');
      if (v) return `https://www.youtube.com/embed/${v}`;
      if (parsed.pathname.startsWith('/shorts/')) {
        const id = parsed.pathname.split('/')[2];
        if (id) return `https://www.youtube.com/embed/${id}`;
      }
    }
    if (parsed.hostname === 'youtu.be') {
      const id = parsed.pathname.slice(1);
      if (id) return `https://www.youtube.com/embed/${id}`;
    }
  } catch {
    return null;
  }
  return null;
}

export const PublicWebsite: React.FC<PublicWebsiteProps> = ({
  settings,
  memories,
  stories,
  itinerary,
  prayers,
  isAdmin,
  loading,
  onOpenDashboard,
  onSubmitPrayer,
}) => {
  const [filter, setFilter] = useState<GalleryFilter>('Semua');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedMemoryIndex, setSelectedMemoryIndex] = useState<number | null>(null);
  const [selectedStory, setSelectedStory] = useState<StoryChapter | null>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Prayer form state (direct submission, no account creation required)
  const [senderName, setSenderName] = useState('');
  const [relation, setRelation] = useState('');
  const [message, setMessage] = useState('');
  const [submittingPrayer, setSubmittingPrayer] = useState(false);
  const [prayerFeedback, setPrayerFeedback] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  const filteredMemories = useMemo(() => {
    return memories.filter((item) => {
      const matchesFilter =
        filter === 'Semua'
          ? true
          : filter === 'Video'
          ? item.mediaType === 'video'
          : item.location === filter;

      const q = searchQuery.trim().toLowerCase();
      const matchesSearch =
        !q ||
        item.title.toLowerCase().includes(q) ||
        item.caption.toLowerCase().includes(q) ||
        item.location.toLowerCase().includes(q);

      return matchesFilter && matchesSearch;
    });
  }, [memories, filter, searchQuery]);

  // Keyboard navigation for lightbox
  useEffect(() => {
    if (selectedMemoryIndex === null && !selectedStory) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setSelectedMemoryIndex(null);
        setSelectedStory(null);
      } else if (selectedMemoryIndex !== null && filteredMemories.length > 0) {
        if (e.key === 'ArrowRight') {
          setSelectedMemoryIndex((prev) =>
            prev !== null ? (prev + 1) % filteredMemories.length : null
          );
        } else if (e.key === 'ArrowLeft') {
          setSelectedMemoryIndex((prev) =>
            prev !== null
              ? (prev - 1 + filteredMemories.length) % filteredMemories.length
              : null
          );
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [selectedMemoryIndex, selectedStory, filteredMemories.length]);

  const activeMemory =
    selectedMemoryIndex !== null ? filteredMemories[selectedMemoryIndex] ?? null : null;

  const firstVideoIndex = useMemo(
    () => filteredMemories.findIndex((m) => m.mediaType === 'video'),
    [filteredMemories]
  );

  const handlePrayerSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!senderName.trim() || !relation.trim() || !message.trim()) {
      setPrayerFeedback({
        type: 'error',
        text: 'Mohon lengkapi nama, hubungan keluarga, serta doa dan ucapan.',
      });
      return;
    }

    setSubmittingPrayer(true);
    setPrayerFeedback(null);
    try {
      await onSubmitPrayer({
        senderName: senderName.trim(),
        relation: relation.trim(),
        message: message.trim(),
      });
      setSenderName('');
      setRelation('');
      setMessage('');
      setPrayerFeedback({
        type: 'success',
        text: 'Terima kasih, doa dan ucapan Anda telah tersimpan di album kenangan.',
      });
    } catch (err: unknown) {
      setPrayerFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Gagal menyimpan doa. Silakan coba lagi.',
      });
    } finally {
      setSubmittingPrayer(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#FAF8F3] text-[#132A24] flex flex-col">
      {/* Top Bar Contract: 3 zones separated by gap-8 */}
      <header className="sticky top-0 z-40 bg-[#0B2823]/95 backdrop-blur-md border-b border-[#C9A45C]/25 text-[#FAF8F3]">
        <div className="max-w-[1200px] mx-auto px-6 h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Single-element Brand Wordmark */}
          <a
            href="#beranda"
            className="font-editorial text-xl md:text-2xl font-semibold tracking-tight text-[#FAF8F3] whitespace-nowrap shrink-0"
          >
            {settings.brandName || settings.title}
          </a>

          {/* Zone 2: 5 concise single-line nav links */}
          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-[#E5E0D5]">
            <a
              href="#beranda"
              className="hover:text-[#E6C987] transition-colors whitespace-nowrap shrink-0"
            >
              Beranda
            </a>
            <a
              href="#galeri"
              className="hover:text-[#E6C987] transition-colors whitespace-nowrap shrink-0"
            >
              Galeri & Video
            </a>
            <a
              href="#cerita"
              className="hover:text-[#E6C987] transition-colors whitespace-nowrap shrink-0"
            >
              Cerita
            </a>
            <a
              href="#perjalanan"
              className="hover:text-[#E6C987] transition-colors whitespace-nowrap shrink-0"
            >
              Perjalanan
            </a>
            <a
              href="#doa"
              className="hover:text-[#E6C987] transition-colors whitespace-nowrap shrink-0"
            >
              Doa Keluarga
            </a>
          </nav>

          {/* Zone 3: 1 primary CTA */}
          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={onOpenDashboard}
              className="px-4 py-2 text-xs font-semibold bg-[#C9A45C] text-[#0B2823] rounded-lg hover:bg-[#D8B770] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {isAdmin ? 'Kelola Album' : 'Admin Dashboard'}
            </button>
            <button
              type="button"
              aria-label="Buka menu navigasi"
              onClick={() => setMobileMenuOpen((v) => !v)}
              className="md:hidden p-2 rounded-lg text-[#FAF8F3] hover:bg-white/10 transition-colors"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Mobile navigation drawer */}
        {mobileMenuOpen && (
          <nav className="md:hidden border-t border-[#C9A45C]/20 bg-[#0B2823] px-6 py-4 flex flex-col gap-3 text-sm text-[#E5E0D5]">
            <a
              href="#beranda"
              onClick={() => setMobileMenuOpen(false)}
              className="py-1.5 hover:text-[#E6C987]"
            >
              Beranda
            </a>
            <a
              href="#galeri"
              onClick={() => setMobileMenuOpen(false)}
              className="py-1.5 hover:text-[#E6C987]"
            >
              Galeri & Video
            </a>
            <a
              href="#cerita"
              onClick={() => setMobileMenuOpen(false)}
              className="py-1.5 hover:text-[#E6C987]"
            >
              Cerita
            </a>
            <a
              href="#perjalanan"
              onClick={() => setMobileMenuOpen(false)}
              className="py-1.5 hover:text-[#E6C987]"
            >
              Perjalanan
            </a>
            <a
              href="#doa"
              onClick={() => setMobileMenuOpen(false)}
              className="py-1.5 hover:text-[#E6C987]"
            >
              Doa Keluarga
            </a>
          </nav>
        )}
      </header>

      <main className="flex-1">
        {/* Hero Section (Deep Emerald Monograph Cover with Radiant Makkah Glow) */}
        <section
          id="beranda"
          className="bg-[#0B2823] text-[#FAF8F3] border-b border-[#C9A45C]/30 makkah-hero-radiance"
        >
          <div className="relative z-10 max-w-[1200px] mx-auto px-6 py-12 lg:py-20">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
              {/* Left Column: Editorial Typography */}
              <div className="lg:col-span-7 flex flex-col justify-center">
                <p className="text-xs font-medium tracking-[0.08em] text-[#E6C987] mb-4 makkah-text-glow">
                  {settings.subtitle} · {settings.departureRange} ({settings.hijriYear})
                </p>
                <h1
                  className="font-editorial font-semibold text-[#FAF8F3] tracking-tight leading-[1.08] mb-5"
                  style={{
                    fontSize: 'clamp(2.35rem, 4.4vw, 3.75rem)',
                    textWrap: 'balance',
                  }}
                >
                  {settings.title}
                </h1>
                {settings.tagline && (
                  <p className="font-editorial italic text-xl md:text-2xl text-[#E6C987] leading-snug mb-5 max-w-xl makkah-text-glow">
                    “{settings.tagline}”
                  </p>
                )}
                {settings.description && (
                  <p className="text-base text-[#D7E0DC] leading-relaxed mb-8 max-w-[60ch]">
                    {settings.description}
                  </p>
                )}

                <div className="flex flex-wrap items-center gap-5">
                  <a
                    href="#galeri"
                    className="px-6 py-3 bg-[#C9A45C] text-[#0B2823] text-sm font-semibold rounded-lg hover:bg-[#D8B770] transition-colors whitespace-nowrap shrink-0 makkah-btn-shine"
                  >
                    {settings.heroPrimaryCta || 'Jelajahi Foto & Video'}
                  </a>
                  {firstVideoIndex !== -1 && (
                    <button
                      type="button"
                      onClick={() => setSelectedMemoryIndex(firstVideoIndex)}
                      className="inline-flex items-center gap-2 text-sm font-medium text-[#E6C987] hover:text-[#FAF8F3] transition-colors whitespace-nowrap shrink-0 cursor-pointer makkah-text-glow"
                    >
                      <Play className="w-4 h-4 fill-current" aria-hidden="true" />
                      {settings.heroSecondaryCta || 'Putar Video Kenangan'}
                    </button>
                  )}
                </div>
              </div>

              {/* Right Column: Physical Commemorative Book Cover Showcase */}
              <div className="lg:col-span-5 flex">
                <div className="w-full rounded-2xl overflow-hidden border bg-[#081F1B] min-h-[360px] makkah-frame-dark">
                  <SafeImage
                    src={settings.coverImageUrl}
                    alt="Sampul Album Kenangan Umroh Ibu Marsah di Tanah Suci"
                    fallbackTitle={settings.title}
                    className="w-full h-full object-cover"
                  />
                </div>
              </div>
            </div>

            {/* 4-column Summary Strip below the split */}
            <div className="mt-12 pt-8 border-t border-[#C9A45C]/20 grid grid-cols-2 lg:grid-cols-4 gap-6">
              <div>
                <p className="text-xs text-[#A8BCB5] mb-1">Waktu Keberangkatan</p>
                <p className="font-editorial text-2xl font-semibold text-[#FAF8F3] tabular-nums">
                  {settings.departureRange}
                </p>
                <p className="text-xs text-[#E6C987] mt-0.5">{settings.hijriYear}</p>
              </div>
              <div>
                <p className="text-xs text-[#A8BCB5] mb-1">Rute Ziarah Suci</p>
                <p className="font-editorial text-2xl font-semibold text-[#FAF8F3]">
                  {settings.routeSummary || 'Madinah · Makkah · Thaif'}
                </p>
                <p className="text-xs text-[#E6C987] mt-0.5">{settings.travelPartner}</p>
              </div>
              <div>
                <p className="text-xs text-[#A8BCB5] mb-1">Dokumentasi Tersimpan</p>
                <p className="font-editorial text-2xl font-semibold text-[#FAF8F3] tabular-nums">
                  {memories.length} Foto & Video
                </p>
                <p className="text-xs text-[#E6C987] mt-0.5">Arsip Momen Pilihan</p>
              </div>
              <div>
                <p className="text-xs text-[#A8BCB5] mb-1">Catatan & Doa</p>
                <p className="font-editorial text-2xl font-semibold text-[#FAF8F3] tabular-nums">
                  {stories.length} Cerita · {prayers.length} Doa
                </p>
                <p className="text-xs text-[#E6C987] mt-0.5">Kenangan Keluarga</p>
              </div>
            </div>
          </div>
        </section>

        {/* Custom Editorial Foreword & Narratives */}
        {settings.narratives && settings.narratives.length > 0 && (
          <section className="bg-white border-b border-[#E5E0D5]">
            <div className="max-w-[1200px] mx-auto px-6 py-12 lg:py-16 space-y-6">
              {settings.narratives.map((block) => (
                <article
                  key={block.id}
                  className="max-w-3xl bg-[#FAF8F3] border rounded-2xl p-6 md:p-8 space-y-2 makkah-frame"
                >
                  {block.eyebrow && (
                    <p className="text-xs font-medium text-[#8A631D]">{block.eyebrow}</p>
                  )}
                  {block.heading && (
                    <h2 className="font-editorial text-2xl md:text-3xl font-semibold text-[#0B2823] leading-snug">
                      {block.heading}
                    </h2>
                  )}
                  {block.body && (
                    <div className="space-y-3 text-sm md:text-base text-[#354741] leading-relaxed">
                      {block.body.split('\n\n').map((para, i) => (
                        <p key={i}>{para}</p>
                      ))}
                    </div>
                  )}
                </article>
              ))}
            </div>
          </section>
        )}

        {/* Gallery Section (Media-First Bento & Filter) */}
        <section id="galeri" className="max-w-[1200px] mx-auto px-6 py-16 lg:py-20">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-10">
            <div className="max-w-2xl">
              {settings.galleryEyebrow && (
                <p className="text-xs font-medium text-[#8A631D] mb-2">
                  {settings.galleryEyebrow}
                </p>
              )}
              <h2 className="font-editorial text-3xl md:text-4xl font-semibold text-[#0B2823] tracking-tight">
                {settings.galleryTitle || 'Galeri Foto & Video Tanah Suci'}
              </h2>
              {settings.galleryIntro && (
                <p className="text-sm md:text-base text-[#4B5E58] leading-relaxed mt-2">
                  {settings.galleryIntro}
                </p>
              )}
            </div>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
              {/* Segmented filter tabs */}
              <div
                className="inline-flex items-center gap-1 p-1 bg-[#EFECE4] rounded-lg border border-[#E5E0D5]"
                role="tablist"
                aria-label="Filter galeri berdasarkan lokasi"
              >
                {(['Semua', 'Madinah', 'Makkah', 'Thaif', 'Video'] as GalleryFilter[]).map(
                  (tab) => (
                    <button
                      key={tab}
                      type="button"
                      role="tab"
                      aria-selected={filter === tab}
                      onClick={() => setFilter(tab)}
                      className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        filter === tab
                          ? 'bg-white text-[#0B2823] shadow-sm'
                          : 'text-[#4B5E58] hover:text-[#0B2823]'
                      }`}
                    >
                      {tab}
                    </button>
                  )
                )}
              </div>

              {/* Search input */}
              <div className="relative">
                <Search
                  className="w-4 h-4 text-[#6B7E77] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Cari momen..."
                  aria-label="Cari foto atau video"
                  className="pl-9 pr-3 py-2 text-xs bg-white border border-[#E5E0D5] rounded-lg text-[#132A24] placeholder:text-[#7A8C85] focus:outline-none focus:ring-2 focus:ring-[#0F3D34]/25 w-full sm:w-48"
                />
              </div>
            </div>
          </div>

          {loading ? (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {[1, 2, 3, 4].map((n) => (
                <div
                  key={n}
                  className="h-72 rounded-2xl bg-[#EFECE4] animate-pulse border border-[#E5E0D5]"
                />
              ))}
            </div>
          ) : filteredMemories.length === 0 ? (
            <div className="bg-white border border-[#E5E0D5] rounded-2xl p-12 text-center">
              <p className="font-editorial text-2xl text-[#0B2823] mb-2">
                Belum ada dokumentasi untuk kategori ini
              </p>
              <p className="text-sm text-[#4B5E58] mb-5">
                Ubah filter atau kata kunci pencarian untuk melihat kenangan lainnya.
              </p>
              <button
                type="button"
                onClick={() => {
                  setFilter('Semua');
                  setSearchQuery('');
                }}
                className="px-4 py-2 text-xs font-medium bg-[#0F3D34] text-white rounded-lg hover:bg-[#0B2823] transition-colors"
              >
                Tampilkan Semua Galeri
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 auto-rows-[280px]">
              {filteredMemories.map((item, idx) => {
                const isLead = idx === 0 && filter === 'Semua' && !searchQuery;
                const displayThumb =
                  item.mediaType === 'video'
                    ? item.thumbnailUrl || settings.coverImageUrl
                    : item.mediaUrl;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setSelectedMemoryIndex(idx)}
                    className={`group relative text-left rounded-2xl overflow-hidden border bg-[#0B2823] makkah-frame-dark focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F3D34] cursor-pointer ${
                      isLead ? 'md:col-span-2 md:row-span-2' : 'col-span-1 row-span-1'
                    }`}
                  >
                    {item.mediaType === 'video' &&
                    !item.thumbnailUrl &&
                    !item.mediaUrl.startsWith('recap://') &&
                    !getYouTubeEmbedUrl(item.mediaUrl) ? (
                      <video
                        src={item.mediaUrl}
                        muted
                        playsInline
                        preload="metadata"
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <SafeImage
                        src={displayThumb}
                        alt={item.title}
                        fallbackTitle={item.title}
                        className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                      />
                    )}
                    {/* Measured contrast scrim */}
                    <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/35 to-transparent" />

                    {item.mediaType === 'video' && (
                      <div className="absolute top-4 right-4 w-11 h-11 rounded-full bg-[#C9A45C] text-[#0B2823] flex items-center justify-center shadow-sm">
                        <Play className="w-4 h-4 fill-current ml-0.5" aria-hidden="true" />
                      </div>
                    )}

                    <div className="absolute inset-x-0 bottom-0 p-5 md:p-6">
                      <p className="text-xs text-[#E6C987] mb-1.5">
                        {item.mediaType === 'video' ? 'Video · ' : ''}
                        {item.location} · Hari ke-{item.dayNumber} · {item.capturedDate}
                      </p>
                      <h3
                        className={`font-editorial font-semibold text-white leading-snug ${
                          isLead ? 'text-2xl md:text-3xl' : 'text-xl'
                        }`}
                      >
                        {item.title}
                      </h3>
                      {isLead && (
                        <p className="text-sm text-[#E5E0D5] line-clamp-2 mt-2 max-w-xl">
                          {item.caption}
                        </p>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </section>

        {/* Editorial Story Chapters */}
        <section id="cerita" className="bg-white border-y border-[#E5E0D5]">
          <div className="max-w-[1200px] mx-auto px-6 py-16 lg:py-20">
            <div className="mb-12 max-w-2xl">
              {settings.storyEyebrow && (
                <p className="text-xs font-medium text-[#8A631D] mb-2">
                  {settings.storyEyebrow}
                </p>
              )}
              <h2 className="font-editorial text-3xl md:text-4xl font-semibold text-[#0B2823] tracking-tight mb-3">
                {settings.storyTitle || 'Cerita di Balik Setiap Langkah'}
              </h2>
              {settings.storyIntro && (
                <p className="text-sm md:text-base text-[#4B5E58] leading-relaxed">
                  {settings.storyIntro}
                </p>
              )}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
              {stories.map((story) => (
                <article
                  key={story.id}
                  className="bg-[#FAF8F3] border rounded-2xl overflow-hidden flex flex-col makkah-frame"
                >
                  <div className="h-56 overflow-hidden border-b border-[#E5E0D5]">
                    <SafeImage
                      src={story.coverImageUrl}
                      alt={story.title}
                      fallbackTitle={story.title}
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="p-6 md:p-7 flex-1 flex flex-col">
                    <p className="text-xs text-[#8A631D] font-medium mb-2">
                      {story.location} · {story.dayRange}
                    </p>
                    <h3 className="font-editorial text-2xl font-semibold text-[#0B2823] leading-snug mb-3">
                      {String(story.chapterNumber).padStart(2, '0')}. {story.title}
                    </h3>
                    <p className="text-sm text-[#4B5E58] leading-relaxed mb-6 flex-1">
                      {story.excerpt}
                    </p>
                    <div>
                      <button
                        type="button"
                        onClick={() => setSelectedStory(story)}
                        className="inline-flex items-center gap-2 text-sm font-semibold text-[#0F3D34] hover:text-[#8A631D] transition-colors cursor-pointer"
                      >
                        <BookOpen className="w-4 h-4" aria-hidden="true" />
                        Baca Kisah Lengkap
                      </button>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* Chronological Itinerary */}
        <section id="perjalanan" className="max-w-[1200px] mx-auto px-6 py-16 lg:py-20">
          <div className="mb-10 max-w-2xl">
            {settings.itineraryEyebrow && (
              <p className="text-xs font-medium text-[#8A631D] mb-2">
                {settings.itineraryEyebrow}
              </p>
            )}
            <h2 className="font-editorial text-3xl md:text-4xl font-semibold text-[#0B2823] tracking-tight mb-3">
              {settings.itineraryTitle || `Jejak Perjalanan ${itinerary.length} Hari`}
            </h2>
            {settings.itineraryIntro && (
              <p className="text-sm md:text-base text-[#4B5E58] leading-relaxed">
                {settings.itineraryIntro}
              </p>
            )}
          </div>

          <div className="bg-white border rounded-2xl divide-y divide-[#E5E0D5] overflow-hidden makkah-frame">
            {itinerary.map((day) => (
              <div
                key={day.id}
                className="p-6 md:px-8 md:py-7 grid grid-cols-1 md:grid-cols-12 gap-4 md:gap-8 items-start"
              >
                <div className="md:col-span-3">
                  <p className="font-mono text-xs font-medium text-[#8A631D] tabular-nums mb-1">
                    Hari {String(day.dayNumber).padStart(2, '0')} · {day.dateLabel}
                  </p>
                  <p className="text-xs text-[#6B7E77] mb-1">{day.hijriLabel}</p>
                  <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0F3D34]">
                    <MapPin className="w-3.5 h-3.5" aria-hidden="true" />
                    {day.city}
                  </p>
                </div>

                <div className="md:col-span-9">
                  <h3 className="font-editorial text-2xl font-semibold text-[#0B2823] mb-2">
                    {day.title}
                  </h3>
                  <p className="text-sm text-[#354741] leading-relaxed mb-3">{day.activities}</p>
                  {day.reflection && (
                    <p className="text-xs italic text-[#6B7E77]">
                      Catatan Hati: “{day.reflection}”
                    </p>
                  )}
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Travel Partner Showcase: Combined Aminin Travel Logo & Banner */}
        <section id="penyelenggara" className="bg-white border-t border-[#E5E0D5]">
          <div className="max-w-[1200px] mx-auto px-6 py-14 lg:py-16">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
              <div className="lg:col-span-6">
                <p className="text-xs font-medium text-[#8A631D] mb-2">
                  Penyelenggara Resmi Perjalanan Ibadah
                </p>
                <h2 className="font-editorial text-3xl md:text-4xl font-semibold text-[#0B2823] tracking-tight mb-3">
                  {(settings.travelPartner || 'Aminin Travel Indonesia')
                    .toUpperCase()
                    .startsWith('PT')
                    ? settings.travelPartner
                    : `PT. ${settings.travelPartner || 'Aminin Travel Indonesia'}`}
                </h2>
                <p className="text-sm md:text-base text-[#4B5E58] leading-relaxed mb-5 max-w-xl">
                  Amanah dalam setiap perjalanan, berkah dalam setiap langkah. Mendampingi
                  perjalanan ibadah {settings.title} bersama pembimbing berlisensi dari Madinah,
                  Makkah, hingga pegunungan Thaif.
                </p>
                <div className="flex flex-wrap items-center gap-2 text-xs text-[#6B7E77]">
                  <span>{settings.departureRange}</span>
                  <span aria-hidden="true">·</span>
                  <span>{settings.hijriYear}</span>
                  <span aria-hidden="true">·</span>
                  <span>{settings.routeSummary}</span>
                </div>
              </div>

              <div className="lg:col-span-6">
                <div className="rounded-2xl overflow-hidden border bg-[#0B2823] makkah-frame-dark">
                  <div className="bg-white px-5 py-3.5 border-b border-[#E5E0D5] flex items-center justify-between gap-4">
                    <SafeImage
                      src="/assets/aistudio/image_de213b1a.png"
                      alt="Aminin Travel Haji dan Umroh"
                      fallbackTitle="Aminin Travel"
                      className="h-9 sm:h-10 w-auto max-w-[210px] object-contain object-left"
                    />
                    <span className="text-xs font-medium text-[#6B7E77] whitespace-nowrap shrink-0">
                      Travel Haji &amp; Umroh
                    </span>
                  </div>
                  <SafeImage
                    src="/assets/aistudio/image_b977df81.png"
                    alt="PT. Aminin Travel Indonesia — Amanah dalam setiap perjalanan, berkah dalam setiap langkah."
                    fallbackTitle="PT. Aminin Travel Indonesia"
                    className="w-full aspect-[16/10] object-cover object-center block"
                  />
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Family Guestbook / Doa & Ucapan */}
        <section
          id="doa"
          className="bg-[#0B2823] text-[#FAF8F3] border-t border-[#C9A45C]/30 makkah-hero-radiance"
        >
          <div className="relative z-10 max-w-[1200px] mx-auto px-6 py-16 lg:py-20">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-start">
              {/* Left: Direct Prayer Form */}
              <div className="lg:col-span-5 bg-[#113730] border rounded-2xl p-6 md:p-8 makkah-frame-dark">
                {settings.prayerEyebrow && (
                  <p className="text-xs font-medium text-[#E6C987] mb-2">
                    {settings.prayerEyebrow}
                  </p>
                )}
                <h2 className="font-editorial text-3xl font-semibold text-[#FAF8F3] mb-3">
                  {settings.prayerTitle || 'Kirimkan Doa & Ucapan'}
                </h2>
                {settings.prayerIntro && (
                  <p className="text-sm text-[#D7E0DC] leading-relaxed mb-6">
                    {settings.prayerIntro}
                  </p>
                )}

                <form onSubmit={handlePrayerSubmit} className="space-y-4">
                  <div>
                    <label
                      htmlFor="prayer-sender"
                      className="block text-xs font-medium text-[#E6C987] mb-1.5"
                    >
                      Nama Pengirim
                    </label>
                    <input
                      id="prayer-sender"
                      type="text"
                      required
                      maxLength={SCHEMA_LIMITS.prayer.senderNameMax}
                      value={senderName}
                      onChange={(e) => setSenderName(e.target.value)}
                      placeholder="Contoh: Putri & Keluarga"
                      className="w-full px-3.5 py-2.5 text-sm bg-[#0B2823] border border-[#C9A45C]/30 rounded-lg text-[#FAF8F3] placeholder:text-[#7E968F] focus:outline-none focus:ring-2 focus:ring-[#C9A45C]/50"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="prayer-relation"
                      className="block text-xs font-medium text-[#E6C987] mb-1.5"
                    >
                      Hubungan Keluarga / Sahabat
                    </label>
                    <input
                      id="prayer-relation"
                      type="text"
                      required
                      maxLength={SCHEMA_LIMITS.prayer.relationMax}
                      value={relation}
                      onChange={(e) => setRelation(e.target.value)}
                      placeholder="Contoh: Anak, Cucu, Sahabat Jamaah"
                      className="w-full px-3.5 py-2.5 text-sm bg-[#0B2823] border border-[#C9A45C]/30 rounded-lg text-[#FAF8F3] placeholder:text-[#7E968F] focus:outline-none focus:ring-2 focus:ring-[#C9A45C]/50"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="prayer-message"
                      className="block text-xs font-medium text-[#E6C987] mb-1.5"
                    >
                      Untaian Doa & Pesan
                    </label>
                    <textarea
                      id="prayer-message"
                      required
                      rows={4}
                      maxLength={SCHEMA_LIMITS.prayer.messageMax}
                      value={message}
                      onChange={(e) => setMessage(e.target.value)}
                      placeholder="Tuliskan doa terbaik untuk Ibu Marsah..."
                      className="w-full px-3.5 py-2.5 text-sm bg-[#0B2823] border border-[#C9A45C]/30 rounded-lg text-[#FAF8F3] placeholder:text-[#7E968F] focus:outline-none focus:ring-2 focus:ring-[#C9A45C]/50"
                    />
                  </div>

                  {prayerFeedback && (
                    <p
                      className={`text-xs leading-relaxed ${
                        prayerFeedback.type === 'success'
                          ? 'text-[#A7F3D0]'
                          : 'text-[#FCA5A5]'
                      }`}
                    >
                      {prayerFeedback.text}
                    </p>
                  )}

                  <button
                    type="submit"
                    disabled={submittingPrayer}
                    className="w-full inline-flex items-center justify-center gap-2 px-5 py-2.5 bg-[#C9A45C] text-[#0B2823] text-sm font-semibold rounded-lg hover:bg-[#D8B770] disabled:opacity-60 transition-colors cursor-pointer"
                  >
                    <Send className="w-4 h-4" aria-hidden="true" />
                    {submittingPrayer ? 'Mengirim Doa...' : 'Kirim Doa ke Album'}
                  </button>
                </form>
              </div>

              {/* Right: List of Prayers */}
              <div className="lg:col-span-7 space-y-5">
                <div className="flex items-center justify-between">
                  <h3 className="font-editorial text-2xl font-semibold text-[#FAF8F3]">
                    {settings.prayerListTitle || 'Doa yang Telah Tertulis'} ({prayers.length})
                  </h3>
                </div>

                {prayers.length === 0 ? (
                  <div className="border border-[#C9A45C]/25 rounded-2xl p-8 text-center text-sm text-[#D7E0DC]">
                    Belum ada ucapan doa yang tertulis. Jadilah yang pertama mengirimkan doa untuk
                    Ibu Marsah.
                  </div>
                ) : (
                  <div className="space-y-4">
                    {prayers.map((prayer) => (
                      <article
                        key={prayer.id}
                        className="bg-[#113730]/75 border rounded-2xl p-6 makkah-frame-dark"
                      >
                        <p className="text-xs font-medium text-[#E6C987] mb-2">
                          {prayer.senderName} · {prayer.relation}
                        </p>
                        <p className="text-sm md:text-base text-[#FAF8F3] leading-relaxed">
                          “{prayer.message}”
                        </p>
                      </article>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* Clean Footer */}
      <footer className="bg-[#081F1B] text-[#A8BCB5] border-t border-[#C9A45C]/20">
        <div className="max-w-[1200px] mx-auto px-6 py-7 flex flex-col lg:flex-row items-center justify-between gap-6 text-xs">
          {/* Left: Album & Travel Partner */}
          <div className="flex flex-col sm:flex-row items-center gap-3 text-center sm:text-left">
            <div className="bg-white rounded-lg px-2.5 py-1 inline-flex items-center shrink-0">
              <SafeImage
                src="/assets/aistudio/image_de213b1a.png"
                alt="Aminin Travel Haji dan Umroh"
                fallbackTitle="Aminin"
                className="h-6 w-auto object-contain"
              />
            </div>
            <p className="max-w-[260px] leading-relaxed">
              {settings.footerNote || `© 2026 ${settings.title} · ${settings.travelPartner}`}
            </p>
          </div>

          {/* Center-Right (circled area): Jasa Pembuatan Website + Logo Solution All People */}
          <div className="flex items-center gap-3.5 text-left">
            <div className="w-11 h-11 rounded-full overflow-hidden bg-white border border-[#C9A45C]/45 shrink-0">
              <SafeImage
                src="/assets/aistudio/image_aafc6f2e.png"
                alt="Logo Solution All People"
                fallbackTitle="SAP"
                className="w-full h-full object-cover object-center scale-[1.15]"
              />
            </div>
            <div className="leading-snug">
              <p className="text-[11px] font-semibold text-[#E6C987]">
                Jasa Pembuatan Website · Solution All People
              </p>
              <p className="text-[11px] text-[#D7E0DC]">
                Dibuat oleh Eman Sualeman
              </p>
              <p className="text-[11px] text-[#8FA49C]">
                Lisensi Pembuatan Website · No. HP:{' '}
                <a
                  href="tel:085694310979"
                  className="text-[#E6C987] hover:underline underline-offset-2 tabular-nums font-medium"
                >
                  085694310979
                </a>
              </p>
            </div>
          </div>

          {/* Far Right: Navigation & Admin */}
          <div className="flex items-center gap-5 shrink-0">
            <a href="#galeri" className="hover:text-[#E6C987] transition-colors whitespace-nowrap">
              Galeri &amp; Video
            </a>
            <a href="#cerita" className="hover:text-[#E6C987] transition-colors whitespace-nowrap">
              Cerita
            </a>
            <button
              type="button"
              onClick={onOpenDashboard}
              className="text-[#E6C987] hover:underline cursor-pointer whitespace-nowrap"
            >
              Dashboard Admin
            </button>
          </div>
        </div>

        <div className="border-t border-[#C9A45C]/15 bg-[#061815]">
          <div className="max-w-[1200px] mx-auto px-6 py-3 flex flex-col sm:flex-row items-center justify-between gap-2 text-[11px] text-[#8FA49C] text-center sm:text-left">
            <p>
              Jasa Pembuatan Website &amp; Digital Branding · Hubungi{' '}
              <a
                href="tel:085694310979"
                className="text-[#D7E0DC] hover:text-[#E6C987] hover:underline tabular-nums"
              >
                085694310979
              </a>
            </p>
            <p>SEO High · Terstruktur Schema.org &amp; Standar Indeks Google</p>
          </div>
        </div>
      </footer>

      {/* Lightbox Modal for Photos & Videos */}
      {activeMemory && (
        <div
          className="fixed inset-0 z-50 bg-black/90 flex items-center justify-center p-4 md:p-8"
          role="dialog"
          aria-modal="true"
          aria-label={activeMemory.title}
          onClick={() => setSelectedMemoryIndex(null)}
        >
          <div
            className="relative max-w-5xl w-full bg-[#0B2823] text-[#FAF8F3] rounded-2xl overflow-hidden border grid grid-cols-1 lg:grid-cols-12 makkah-frame-dark"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              aria-label="Tutup tampilan galeri"
              onClick={() => setSelectedMemoryIndex(null)}
              className="absolute top-4 right-4 z-20 w-10 h-10 rounded-full bg-black/60 text-white hover:bg-black flex items-center justify-center cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="lg:col-span-8 bg-black flex items-center justify-center min-h-[300px] lg:min-h-[520px] relative">
              {activeMemory.mediaType === 'video' ? (
                activeMemory.mediaUrl.startsWith('recap://') ? (
                  <VideoRecapPlayer
                    memories={memories}
                    fallbackCover={settings.coverImageUrl}
                  />
                ) : (
                  (() => {
                    const embed = getYouTubeEmbedUrl(activeMemory.mediaUrl);
                    if (embed) {
                      return (
                        <iframe
                          src={embed}
                          title={activeMemory.title}
                          className="w-full h-full min-h-[360px] lg:min-h-[520px]"
                          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                          allowFullScreen
                        />
                      );
                    }
                    return (
                      <video
                        src={activeMemory.mediaUrl}
                        controls
                        autoPlay
                        playsInline
                        className="w-full max-h-[520px]"
                      />
                    );
                  })()
                )
              ) : (
                <SafeImage
                  src={activeMemory.mediaUrl}
                  alt={activeMemory.title}
                  fallbackTitle={activeMemory.title}
                  className="w-full max-h-[560px] object-contain"
                />
              )}

              {filteredMemories.length > 1 && (
                <>
                  <button
                    type="button"
                    aria-label="Sebelumnya"
                    onClick={() =>
                      setSelectedMemoryIndex((prev) =>
                        prev !== null
                          ? (prev - 1 + filteredMemories.length) % filteredMemories.length
                          : null
                      )
                    }
                    className="absolute left-3 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-black/60 text-white hover:bg-black flex items-center justify-center cursor-pointer z-10"
                  >
                    <ChevronLeft className="w-5 h-5" />
                  </button>
                  <button
                    type="button"
                    aria-label="Berikutnya"
                    onClick={() =>
                      setSelectedMemoryIndex((prev) =>
                        prev !== null ? (prev + 1) % filteredMemories.length : null
                      )
                    }
                    className="absolute right-3 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-black/60 text-white hover:bg-black flex items-center justify-center cursor-pointer z-10"
                  >
                    <ChevronRight className="w-5 h-5" />
                  </button>
                </>
              )}
            </div>

            <div className="lg:col-span-4 p-6 md:p-8 flex flex-col justify-between">
              <div>
                <p className="text-xs font-medium text-[#E6C987] mb-2">
                  {activeMemory.mediaType === 'video' ? 'Video · ' : ''}
                  {activeMemory.location} · Hari ke-{activeMemory.dayNumber} ·{' '}
                  {activeMemory.capturedDate}
                </p>
                <h3 className="font-editorial text-2xl md:text-3xl font-semibold text-white leading-snug mb-4">
                  {activeMemory.title}
                </h3>
                <p className="text-sm text-[#D7E0DC] leading-relaxed mb-6">
                  {activeMemory.caption}
                </p>
              </div>
              {activeMemory.cameraNote && (
                <p className="text-xs text-[#A8BCB5] pt-4 border-t border-[#C9A45C]/20 flex items-center gap-2">
                  <Calendar className="w-3.5 h-3.5 text-[#E6C987]" aria-hidden="true" />
                  {activeMemory.cameraNote}
                </p>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Story Reader Modal */}
      {selectedStory && (
        <div
          className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4 md:p-8 overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-label={selectedStory.title}
          onClick={() => setSelectedStory(null)}
        >
          <div
            className="max-w-3xl w-full bg-[#FAF8F3] text-[#132A24] rounded-2xl overflow-hidden border my-auto max-h-[90vh] flex flex-col makkah-frame"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="relative h-56 shrink-0">
              <SafeImage
                src={selectedStory.coverImageUrl}
                alt={selectedStory.title}
                fallbackTitle={selectedStory.title}
                className="w-full h-full object-cover"
              />
              <button
                type="button"
                aria-label="Tutup cerita"
                onClick={() => setSelectedStory(null)}
                className="absolute top-4 right-4 w-10 h-10 rounded-full bg-black/65 text-white hover:bg-black flex items-center justify-center cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-6 md:p-10 overflow-y-auto">
              <p className="text-xs font-medium text-[#8A631D] mb-2">
                Bab {String(selectedStory.chapterNumber).padStart(2, '0')} ·{' '}
                {selectedStory.location} · {selectedStory.dayRange}
              </p>
              <h3 className="font-editorial text-3xl md:text-4xl font-semibold text-[#0B2823] leading-tight mb-6">
                {selectedStory.title}
              </h3>
              <div className="space-y-4 text-base text-[#273B35] leading-[1.75] max-w-[65ch]">
                {selectedStory.content.split('\n\n').map((para, i) => (
                  <p key={i}>{para}</p>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
