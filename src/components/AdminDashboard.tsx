import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  BookOpen,
  Calendar,
  Check,
  Edit3,
  Eye,
  EyeOff,
  Film,
  HeartHandshake,
  Image as ImageIcon,
  LayoutDashboard,
  LogOut,
  Menu,
  Plus,
  Search,
  Settings,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  AlbumSettings,
  FamilyPrayer,
  ItineraryDay,
  MEMORY_LOCATIONS,
  MediaType,
  MemoryItem,
  MemoryLocation,
  NarrativeBlock,
  SCHEMA_LIMITS,
  StoryChapter,
} from '../types';
import { PRESET_GALLERY_IMAGES } from '../data/defaultAlbumData';
import { SafeImage } from './SafeImage';
import { PasswordAuthForm } from './PasswordAuthForm';

type DashboardTab =
  | 'overview'
  | 'memories'
  | 'stories'
  | 'itinerary'
  | 'prayers'
  | 'settings';

interface AdminDashboardProps {
  isAuthenticated: boolean;
  hasPasswordConfigured: boolean;
  loading: boolean;
  signingIn: boolean;
  authError: string | null;
  settings: AlbumSettings;
  memories: MemoryItem[];
  stories: StoryChapter[];
  itinerary: ItineraryDay[];
  prayers: FamilyPrayer[];
  onBackToWebsite: () => void;
  onLogin: (password: string) => Promise<void>;
  onSetupInitialPassword: (password: string) => Promise<void>;
  onSignOut: () => void;
  onUploadMedia: (file: File) => Promise<{ url: string; mediaType: MediaType }>;
  onSaveSettings: (
    data: Omit<AlbumSettings, 'id' | 'updatedBy' | 'createdAt' | 'updatedAt'>
  ) => Promise<void>;
  onSaveMemory: (
    data: Omit<MemoryItem, 'id' | 'authorId' | 'createdAt' | 'updatedAt'>,
    existingId?: string
  ) => Promise<void>;
  onDeleteMemory: (id: string) => Promise<void>;
  onSaveStory: (
    data: Omit<StoryChapter, 'id' | 'authorId' | 'createdAt' | 'updatedAt'>,
    existingId?: string
  ) => Promise<void>;
  onDeleteStory: (id: string) => Promise<void>;
  onSaveItinerary: (
    data: Omit<ItineraryDay, 'id' | 'authorId' | 'createdAt' | 'updatedAt'>,
    existingId?: string
  ) => Promise<void>;
  onDeleteItinerary: (id: string) => Promise<void>;
  onSavePrayer: (
    data: { senderName: string; relation: string; message: string; isPublished: boolean },
    existingId?: string
  ) => Promise<void>;
  onTogglePrayerPublish: (id: string, nextPublished: boolean) => Promise<void>;
  onDeletePrayer: (id: string) => Promise<void>;
}

const TAB_LABELS: Record<DashboardTab, string> = {
  overview: 'Ringkasan',
  memories: 'Galeri Foto & Video',
  stories: 'Cerita Perjalanan',
  itinerary: 'Jadwal Perjalanan',
  prayers: 'Doa & Ucapan',
  settings: 'Sampul & Teks Narasi',
};

export const AdminDashboard: React.FC<AdminDashboardProps> = ({
  isAuthenticated,
  hasPasswordConfigured,
  loading,
  signingIn,
  authError,
  settings,
  memories,
  stories,
  itinerary,
  prayers,
  onBackToWebsite,
  onLogin,
  onSetupInitialPassword,
  onSignOut,
  onUploadMedia,
  onSaveSettings,
  onSaveMemory,
  onDeleteMemory,
  onSaveStory,
  onDeleteStory,
  onSaveItinerary,
  onDeleteItinerary,
  onSavePrayer,
  onTogglePrayerPublish,
  onDeletePrayer,
}) => {
  const [activeTab, setActiveTab] = useState<DashboardTab>('overview');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusMessage, setStatusMessage] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);
  const [busyAction, setBusyAction] = useState(false);
  const [uploadingFile, setUploadingFile] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  // Memory Modal State
  const [memoryModalOpen, setMemoryModalOpen] = useState(false);
  const [editingMemoryId, setEditingMemoryId] = useState<string | undefined>(undefined);
  const [memForm, setMemForm] = useState({
    title: '',
    mediaType: 'photo' as MediaType,
    mediaUrl: PRESET_GALLERY_IMAGES[0].url,
    thumbnailUrl: '',
    location: 'Madinah' as MemoryLocation,
    dayNumber: 1,
    capturedDate: '8 Des 2026',
    caption: '',
    cameraNote: '',
    isFeatured: false,
    isPublished: true,
  });

  // Story Modal State
  const [storyModalOpen, setStoryModalOpen] = useState(false);
  const [editingStoryId, setEditingStoryId] = useState<string | undefined>(undefined);
  const [storyForm, setStoryForm] = useState({
    chapterNumber: 1,
    title: '',
    location: 'Madinah Al-Munawwarah',
    dayRange: '8 – 9 Des 2026',
    excerpt: '',
    content: '',
    coverImageUrl: PRESET_GALLERY_IMAGES[1].url,
    isPublished: true,
  });

  // Itinerary Modal State
  const [itineraryModalOpen, setItineraryModalOpen] = useState(false);
  const [editingDayId, setEditingDayId] = useState<string | undefined>(undefined);
  const [dayForm, setDayForm] = useState({
    dayNumber: 1,
    dateLabel: '8 Des 2026',
    hijriLabel: '28 Jumadil Akhir 1448 H',
    city: 'Madinah',
    title: '',
    activities: '',
    reflection: '',
    isPublished: true,
  });

  // Prayer Modal State
  const [prayerModalOpen, setPrayerModalOpen] = useState(false);
  const [editingPrayerId, setEditingPrayerId] = useState<string | undefined>(undefined);
  const [prayerForm, setPrayerForm] = useState({
    senderName: '',
    relation: '',
    message: '',
    isPublished: true,
  });

  // Settings & Full Narrative Form State
  const [settingsForm, setSettingsForm] = useState({
    brandName: settings.brandName,
    title: settings.title,
    subtitle: settings.subtitle,
    tagline: settings.tagline,
    description: settings.description,
    travelPartner: settings.travelPartner,
    departureRange: settings.departureRange,
    hijriYear: settings.hijriYear,
    routeSummary: settings.routeSummary,
    coverImageUrl: settings.coverImageUrl,
    heroPrimaryCta: settings.heroPrimaryCta,
    heroSecondaryCta: settings.heroSecondaryCta,
    galleryEyebrow: settings.galleryEyebrow,
    galleryTitle: settings.galleryTitle,
    galleryIntro: settings.galleryIntro,
    storyEyebrow: settings.storyEyebrow,
    storyTitle: settings.storyTitle,
    storyIntro: settings.storyIntro,
    itineraryEyebrow: settings.itineraryEyebrow,
    itineraryTitle: settings.itineraryTitle,
    itineraryIntro: settings.itineraryIntro,
    prayerEyebrow: settings.prayerEyebrow,
    prayerTitle: settings.prayerTitle,
    prayerIntro: settings.prayerIntro,
    prayerListTitle: settings.prayerListTitle,
    footerNote: settings.footerNote,
    narratives: settings.narratives || [],
    isPublished: settings.isPublished,
  });

  React.useEffect(() => {
    setSettingsForm({
      brandName: settings.brandName,
      title: settings.title,
      subtitle: settings.subtitle,
      tagline: settings.tagline,
      description: settings.description,
      travelPartner: settings.travelPartner,
      departureRange: settings.departureRange,
      hijriYear: settings.hijriYear,
      routeSummary: settings.routeSummary,
      coverImageUrl: settings.coverImageUrl,
      heroPrimaryCta: settings.heroPrimaryCta,
      heroSecondaryCta: settings.heroSecondaryCta,
      galleryEyebrow: settings.galleryEyebrow,
      galleryTitle: settings.galleryTitle,
      galleryIntro: settings.galleryIntro,
      storyEyebrow: settings.storyEyebrow,
      storyTitle: settings.storyTitle,
      storyIntro: settings.storyIntro,
      itineraryEyebrow: settings.itineraryEyebrow,
      itineraryTitle: settings.itineraryTitle,
      itineraryIntro: settings.itineraryIntro,
      prayerEyebrow: settings.prayerEyebrow,
      prayerTitle: settings.prayerTitle,
      prayerIntro: settings.prayerIntro,
      prayerListTitle: settings.prayerListTitle,
      footerNote: settings.footerNote,
      narratives: settings.narratives || [],
      isPublished: settings.isPublished,
    });
  }, [settings]);

  const notify = (type: 'success' | 'error', text: string) => {
    setStatusMessage({ type, text });
    window.setTimeout(() => {
      setStatusMessage((prev) => (prev?.text === text ? null : prev));
    }, 4500);
  };

  const photoCount = useMemo(
    () => memories.filter((m) => m.mediaType === 'photo').length,
    [memories]
  );
  const videoCount = useMemo(
    () => memories.filter((m) => m.mediaType === 'video').length,
    [memories]
  );
  const publishedPrayers = useMemo(
    () => prayers.filter((p) => p.isPublished).length,
    [prayers]
  );

  const filteredMemories = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    if (!q) return memories;
    return memories.filter(
      (m) =>
        m.title.toLowerCase().includes(q) ||
        m.location.toLowerCase().includes(q) ||
        m.caption.toLowerCase().includes(q)
    );
  }, [memories, searchTerm]);

  const filteredStories = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    if (!q) return stories;
    return stories.filter(
      (s) =>
        s.title.toLowerCase().includes(q) ||
        s.location.toLowerCase().includes(q) ||
        s.excerpt.toLowerCase().includes(q)
    );
  }, [stories, searchTerm]);

  const filteredItinerary = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    if (!q) return itinerary;
    return itinerary.filter(
      (d) =>
        d.title.toLowerCase().includes(q) ||
        d.city.toLowerCase().includes(q) ||
        d.activities.toLowerCase().includes(q)
    );
  }, [itinerary, searchTerm]);

  const filteredPrayers = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    if (!q) return prayers;
    return prayers.filter(
      (p) =>
        p.senderName.toLowerCase().includes(q) ||
        p.relation.toLowerCase().includes(q) ||
        p.message.toLowerCase().includes(q)
    );
  }, [prayers, searchTerm]);

  const openNewMemoryModal = (defaultType: MediaType = 'photo') => {
    setEditingMemoryId(undefined);
    setMemForm({
      title: '',
      mediaType: defaultType,
      mediaUrl: defaultType === 'video' ? '' : PRESET_GALLERY_IMAGES[1].url,
      thumbnailUrl: defaultType === 'video' ? PRESET_GALLERY_IMAGES[0].url : '',
      location: 'Madinah',
      dayNumber: Math.min(5, memories.length + 1),
      capturedDate: '9 Des 2026',
      caption: '',
      cameraNote: '',
      isFeatured: false,
      isPublished: true,
    });
    setMemoryModalOpen(true);
  };

  const openEditMemoryModal = (item: MemoryItem) => {
    setEditingMemoryId(item.id);
    setMemForm({
      title: item.title,
      mediaType: item.mediaType,
      mediaUrl: item.mediaUrl,
      thumbnailUrl: item.thumbnailUrl,
      location: item.location,
      dayNumber: item.dayNumber,
      capturedDate: item.capturedDate,
      caption: item.caption,
      cameraNote: item.cameraNote,
      isFeatured: item.isFeatured,
      isPublished: item.isPublished,
    });
    setMemoryModalOpen(true);
  };

  const openNewStoryModal = () => {
    setEditingStoryId(undefined);
    setStoryForm({
      chapterNumber: stories.length + 1,
      title: '',
      location: 'Madinah Al-Munawwarah',
      dayRange: '8 – 12 Des 2026',
      excerpt: '',
      content: '',
      coverImageUrl: PRESET_GALLERY_IMAGES[1].url,
      isPublished: true,
    });
    setStoryModalOpen(true);
  };

  const openEditStoryModal = (item: StoryChapter) => {
    setEditingStoryId(item.id);
    setStoryForm({
      chapterNumber: item.chapterNumber,
      title: item.title,
      location: item.location,
      dayRange: item.dayRange,
      excerpt: item.excerpt,
      content: item.content,
      coverImageUrl: item.coverImageUrl,
      isPublished: item.isPublished,
    });
    setStoryModalOpen(true);
  };

  const openNewDayModal = () => {
    setEditingDayId(undefined);
    setDayForm({
      dayNumber: Math.min(30, itinerary.length + 1),
      dateLabel: '12 Des 2026',
      hijriLabel: '3 Rajab 1448 H',
      city: 'Makkah',
      title: '',
      activities: '',
      reflection: '',
      isPublished: true,
    });
    setItineraryModalOpen(true);
  };

  const openEditDayModal = (item: ItineraryDay) => {
    setEditingDayId(item.id);
    setDayForm({
      dayNumber: item.dayNumber,
      dateLabel: item.dateLabel,
      hijriLabel: item.hijriLabel,
      city: item.city,
      title: item.title,
      activities: item.activities,
      reflection: item.reflection,
      isPublished: item.isPublished,
    });
    setItineraryModalOpen(true);
  };

  const openNewPrayerModal = () => {
    setEditingPrayerId(undefined);
    setPrayerForm({
      senderName: '',
      relation: 'Keluarga',
      message: '',
      isPublished: true,
    });
    setPrayerModalOpen(true);
  };

  const openEditPrayerModal = (item: FamilyPrayer) => {
    setEditingPrayerId(item.id);
    setPrayerForm({
      senderName: item.senderName,
      relation: item.relation,
      message: item.message,
      isPublished: item.isPublished,
    });
    setPrayerModalOpen(true);
  };

  const addNarrativeBlock = () => {
    const newBlock: NarrativeBlock = {
      id: `nar-${Date.now()}`,
      eyebrow: 'Catatan Tambahan',
      heading: '',
      body: '',
    };
    setSettingsForm((f) => ({
      ...f,
      narratives: [...f.narratives, newBlock],
    }));
  };

  const updateNarrativeBlock = (index: number, patch: Partial<NarrativeBlock>) => {
    setSettingsForm((f) => ({
      ...f,
      narratives: f.narratives.map((block, i) => (i === index ? { ...block, ...patch } : block)),
    }));
  };

  const removeNarrativeBlock = (index: number) => {
    setSettingsForm((f) => ({
      ...f,
      narratives: f.narratives.filter((_, i) => i !== index),
    }));
  };

  // Admin-Only Password Gate
  if (!isAuthenticated) {
    return (
      <div className="min-h-screen bg-[#FAF8F3] text-[#132A24] flex flex-col justify-center items-center p-6">
        <div className="max-w-md w-full bg-white border border-[#E5E0D5] rounded-2xl p-8">
          <p className="text-xs font-medium text-[#8A631D] mb-2">
            Dashboard Pengelola Album
          </p>
          <h1 className="font-editorial text-3xl font-semibold text-[#0B2823] mb-3">
            Masuk Khusus Admin
          </h1>
          <p className="text-sm text-[#4B5E58] leading-relaxed mb-6">
            Hanya admin yang memiliki password pengelola yang dapat masuk untuk mengunggah foto,
            video, cerita perjalanan, dan jadwal ibadah.
          </p>

          <PasswordAuthForm
            hasPasswordConfigured={hasPasswordConfigured}
            signingIn={signingIn}
            authError={authError}
            onLogin={onLogin}
            onSetupInitialPassword={onSetupInitialPassword}
          />

          <button
            type="button"
            onClick={onBackToWebsite}
            className="mt-4 w-full inline-flex items-center justify-center gap-2 px-5 py-2.5 bg-[#FAF8F3] border border-[#E5E0D5] text-[#132A24] text-sm font-medium rounded-lg hover:bg-[#EFECE4] transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            Kembali ke Website Album
          </button>
        </div>
      </div>
    );
  }

  const navItems: { id: DashboardTab; label: string; icon: React.ReactNode; count?: number }[] = [
    { id: 'overview', label: 'Ringkasan', icon: <LayoutDashboard className="w-4 h-4" /> },
    {
      id: 'memories',
      label: 'Foto & Video',
      icon: <ImageIcon className="w-4 h-4" />,
      count: memories.length,
    },
    {
      id: 'stories',
      label: 'Cerita',
      icon: <BookOpen className="w-4 h-4" />,
      count: stories.length,
    },
    {
      id: 'itinerary',
      label: 'Jadwal Hari',
      icon: <Calendar className="w-4 h-4" />,
      count: itinerary.length,
    },
    {
      id: 'prayers',
      label: 'Doa Keluarga',
      icon: <HeartHandshake className="w-4 h-4" />,
      count: prayers.length,
    },
    { id: 'settings', label: 'Sampul & Narasi', icon: <Settings className="w-4 h-4" /> },
  ];

  const primaryActionForTab = () => {
    if (activeTab === 'memories' || activeTab === 'overview') {
      return (
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => openNewMemoryModal('video')}
            className="hidden sm:inline-flex items-center gap-1.5 px-3.5 py-2 bg-[#FAF8F3] border border-[#E5E0D5] text-[#0B2823] text-xs font-semibold rounded-lg hover:bg-[#EFECE4] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Film className="w-3.5 h-3.5" aria-hidden="true" />
            Tambah Video
          </button>
          <button
            type="button"
            onClick={() => openNewMemoryModal('photo')}
            className="inline-flex items-center gap-2 px-4 py-2 bg-[#0F3D34] text-white text-xs font-semibold rounded-lg hover:bg-[#0B2823] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
            Tambah Foto / Video
          </button>
        </div>
      );
    }
    if (activeTab === 'stories') {
      return (
        <button
          type="button"
          onClick={openNewStoryModal}
          className="inline-flex items-center gap-2 px-4 py-2 bg-[#0F3D34] text-white text-xs font-semibold rounded-lg hover:bg-[#0B2823] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Plus className="w-4 h-4" aria-hidden="true" />
          Tulis Cerita Baru
        </button>
      );
    }
    if (activeTab === 'itinerary') {
      return (
        <button
          type="button"
          onClick={openNewDayModal}
          className="inline-flex items-center gap-2 px-4 py-2 bg-[#0F3D34] text-white text-xs font-semibold rounded-lg hover:bg-[#0B2823] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Plus className="w-4 h-4" aria-hidden="true" />
          Tambah Jadwal Hari
        </button>
      );
    }
    if (activeTab === 'prayers') {
      return (
        <button
          type="button"
          onClick={openNewPrayerModal}
          className="inline-flex items-center gap-2 px-4 py-2 bg-[#0F3D34] text-white text-xs font-semibold rounded-lg hover:bg-[#0B2823] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Plus className="w-4 h-4" aria-hidden="true" />
          Tambah Doa / Ucapan
        </button>
      );
    }
    return null;
  };

  return (
    <div className="min-h-screen bg-[#F6F4EE] text-[#132A24] flex">
      {/* Sidebar Desktop */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col bg-[#0B2823] text-[#FAF8F3] border-r border-[#C9A45C]/20 shrink-0">
        <div className="h-16 px-6 flex items-center border-b border-[#C9A45C]/20">
          <span className="font-editorial text-xl font-semibold tracking-tight text-[#FAF8F3] whitespace-nowrap">
            Umroh Ibu Marsah
          </span>
        </div>

        <nav className="flex-1 p-4 space-y-1" aria-label="Navigasi Dashboard">
          {navItems.map((item) => {
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setActiveTab(item.id);
                  setSearchTerm('');
                  setConfirmDeleteId(null);
                }}
                className={`w-full flex items-center justify-between px-3.5 py-2.5 text-sm font-medium rounded-lg transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#C9A45C] text-[#0B2823]'
                    : 'text-[#D7E0DC] hover:bg-white/10 hover:text-white'
                }`}
              >
                <span className="inline-flex items-center gap-2.5">
                  {item.icon}
                  {item.label}
                </span>
                {typeof item.count === 'number' && (
                  <span
                    className={`font-mono text-xs tabular-nums ${
                      active ? 'text-[#0B2823]' : 'text-[#A8BCB5]'
                    }`}
                  >
                    {item.count}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-[#C9A45C]/20 space-y-2">
          <button
            type="button"
            onClick={onBackToWebsite}
            className="w-full inline-flex items-center justify-center gap-2 px-3.5 py-2.5 text-xs font-semibold bg-[#113730] text-[#E6C987] border border-[#C9A45C]/30 rounded-lg hover:bg-[#17483F] transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
            Lihat Website Album
          </button>
          <button
            type="button"
            onClick={onSignOut}
            className="w-full inline-flex items-center justify-center gap-2 px-3.5 py-2 text-xs text-[#A8BCB5] hover:text-white transition-colors cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
            Keluar Admin
          </button>
        </div>
      </aside>

      {/* Mobile Sidebar Drawer */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-50 lg:hidden bg-black/60 flex"
          onClick={() => setSidebarOpen(false)}
        >
          <aside
            className="w-64 bg-[#0B2823] text-[#FAF8F3] flex flex-col h-full"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="h-16 px-5 flex items-center justify-between border-b border-[#C9A45C]/20">
              <span className="font-editorial text-lg font-semibold">Umroh Ibu Marsah</span>
              <button
                type="button"
                aria-label="Tutup menu"
                onClick={() => setSidebarOpen(false)}
                className="p-1.5 rounded-lg hover:bg-white/10"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <nav className="flex-1 p-4 space-y-1">
              {navItems.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setActiveTab(item.id);
                    setSidebarOpen(false);
                    setSearchTerm('');
                  }}
                  className={`w-full flex items-center justify-between px-3.5 py-2.5 text-sm font-medium rounded-lg ${
                    activeTab === item.id
                      ? 'bg-[#C9A45C] text-[#0B2823]'
                      : 'text-[#D7E0DC] hover:bg-white/10'
                  }`}
                >
                  <span className="inline-flex items-center gap-2.5">
                    {item.icon}
                    {item.label}
                  </span>
                </button>
              ))}
            </nav>
            <div className="p-4 border-t border-[#C9A45C]/20 space-y-2">
              <button
                type="button"
                onClick={onBackToWebsite}
                className="w-full px-3.5 py-2.5 text-xs font-semibold bg-[#113730] text-[#E6C987] rounded-lg"
              >
                Lihat Website Album
              </button>
              <button
                type="button"
                onClick={onSignOut}
                className="w-full px-3.5 py-2 text-xs text-[#A8BCB5]"
              >
                Keluar Admin
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Bar Contract for Dashboard */}
        <header className="h-16 bg-white border-b border-[#E5E0D5] px-4 md:px-8 flex items-center justify-between gap-4 sticky top-0 z-30">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              aria-label="Buka navigasi dashboard"
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden p-2 rounded-lg text-[#132A24] hover:bg-[#F6F4EE]"
            >
              <Menu className="w-5 h-5" />
            </button>
            <p className="text-sm font-medium text-[#6B7E77] truncate">
              Dashboard <span className="mx-1.5">/</span>{' '}
              <span className="text-[#0B2823] font-semibold">{TAB_LABELS[activeTab]}</span>
            </p>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            {primaryActionForTab()}
            <button
              type="button"
              onClick={onBackToWebsite}
              className="lg:hidden px-3 py-2 text-xs font-medium border border-[#E5E0D5] rounded-lg text-[#132A24]"
            >
              Website
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 md:p-8 max-w-[1200px] w-full mx-auto space-y-6">
          {statusMessage && (
            <div
              role="status"
              className={`px-4 py-3 rounded-xl border text-sm flex items-center justify-between ${
                statusMessage.type === 'success'
                  ? 'bg-[#ECFDF5] border-[#A7F3D0] text-[#065F46]'
                  : 'bg-[#FEF2F2] border-[#FECACA] text-[#991B1B]'
              }`}
            >
              <span>{statusMessage.text}</span>
              <button
                type="button"
                aria-label="Tutup notifikasi"
                onClick={() => setStatusMessage(null)}
                className="p-1"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

          {/* ─── TAB 1: OVERVIEW ─── */}
          {activeTab === 'overview' && (
            <div className="space-y-6">
              {/* KPI Strip (Tabular Numerals) */}
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="bg-white border border-[#E5E0D5] rounded-xl p-5">
                  <p className="text-xs text-[#6B7E77] mb-1">Total Foto</p>
                  <p className="font-mono text-2xl font-semibold text-[#0B2823] tabular-nums">
                    {photoCount}
                  </p>
                  <p className="text-xs text-[#8A631D] mt-1">Dokumentasi gambar</p>
                </div>
                <div className="bg-white border border-[#E5E0D5] rounded-xl p-5">
                  <p className="text-xs text-[#6B7E77] mb-1">Total Video</p>
                  <p className="font-mono text-2xl font-semibold text-[#0B2823] tabular-nums">
                    {videoCount}
                  </p>
                  <p className="text-xs text-[#8A631D] mt-1">Rekaman & kilas balik</p>
                </div>
                <div className="bg-white border border-[#E5E0D5] rounded-xl p-5">
                  <p className="text-xs text-[#6B7E77] mb-1">Bab Cerita & Hari</p>
                  <p className="font-mono text-2xl font-semibold text-[#0B2823] tabular-nums">
                    {stories.length} / {itinerary.length}
                  </p>
                  <p className="text-xs text-[#8A631D] mt-1">Kisah & jadwal ibadah</p>
                </div>
                <div className="bg-white border border-[#E5E0D5] rounded-xl p-5">
                  <p className="text-xs text-[#6B7E77] mb-1">Doa Keluarga Terbit</p>
                  <p className="font-mono text-2xl font-semibold text-[#0B2823] tabular-nums">
                    {publishedPrayers}
                  </p>
                  <p className="text-xs text-[#8A631D] mt-1">Dari {prayers.length} total ucapan</p>
                </div>
              </div>

              {/* Recent Memories Table */}
              <div className="bg-white border border-[#E5E0D5] rounded-xl overflow-hidden">
                <div className="px-6 py-4 border-b border-[#E5E0D5] flex items-center justify-between">
                  <h2 className="font-editorial text-xl font-semibold text-[#0B2823]">
                    Dokumentasi Foto & Video Terbaru
                  </h2>
                  <button
                    type="button"
                    onClick={() => setActiveTab('memories')}
                    className="text-xs font-semibold text-[#0F3D34] hover:underline cursor-pointer"
                  >
                    Kelola Semua Media
                  </button>
                </div>

                {loading ? (
                  <div className="p-6 space-y-3">
                    {[1, 2, 3].map((n) => (
                      <div key={n} className="h-10 bg-[#F6F4EE] rounded animate-pulse" />
                    ))}
                  </div>
                ) : memories.length === 0 ? (
                  <div className="p-10 text-center text-sm text-[#6B7E77]">
                    Belum ada foto atau video yang tersimpan.
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse text-sm">
                      <thead>
                        <tr className="border-b border-[#E5E0D5] text-xs text-[#6B7E77] bg-[#FAF8F3]">
                          <th className="py-3 px-6 font-medium">Judul Momen</th>
                          <th className="py-3 px-4 font-medium">Jenis</th>
                          <th className="py-3 px-4 font-medium">Lokasi</th>
                          <th className="py-3 px-4 font-medium text-right">Hari ke-</th>
                          <th className="py-3 px-6 font-medium text-right">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#E5E0D5]">
                        {memories.slice(0, 7).map((item) => (
                          <tr key={item.id} className="hover:bg-[#FAF8F3]/70">
                            <td className="py-3 px-6 font-medium text-[#0B2823]">{item.title}</td>
                            <td className="py-3 px-4 text-xs text-[#4B5E58]">
                              {item.mediaType === 'video' ? 'Video' : 'Foto'}
                            </td>
                            <td className="py-3 px-4 text-xs text-[#4B5E58]">{item.location}</td>
                            <td className="py-3 px-4 text-right font-mono text-xs tabular-nums">
                              {item.dayNumber}
                            </td>
                            <td className="py-3 px-6 text-right text-xs font-medium">
                              <span
                                className={
                                  item.isPublished ? 'text-[#047857]' : 'text-[#B45309]'
                                }
                              >
                                {item.isPublished ? 'Terbit' : 'Draf'}
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* ─── TAB 2: MEMORIES (PHOTOS & VIDEOS) ─── */}
          {activeTab === 'memories' && (
            <div className="space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="relative flex-1 max-w-sm">
                  <Search
                    className="w-4 h-4 text-[#6B7E77] absolute left-3 top-1/2 -translate-y-1/2"
                    aria-hidden="true"
                  />
                  <input
                    type="search"
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    placeholder="Cari judul foto, video, atau kota..."
                    className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-[#E5E0D5] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0F3D34]/20"
                  />
                </div>
                <p className="text-xs text-[#6B7E77] font-mono tabular-nums">
                  {filteredMemories.length} dokumentasi
                </p>
              </div>

              {filteredMemories.length === 0 ? (
                <div className="bg-white border border-[#E5E0D5] rounded-xl p-12 text-center">
                  <p className="font-editorial text-2xl text-[#0B2823] mb-2">
                    Belum ada foto atau video
                  </p>
                  <p className="text-sm text-[#4B5E58] mb-5">
                    Unggah foto atau video perjalanan umroh pertama Anda langsung dari perangkat
                    atau tautan video.
                  </p>
                  <button
                    type="button"
                    onClick={() => openNewMemoryModal('photo')}
                    className="px-4 py-2 bg-[#0F3D34] text-white text-xs font-semibold rounded-lg"
                  >
                    + Tambah Foto / Video
                  </button>
                </div>
              ) : (
                <div className="bg-white border border-[#E5E0D5] rounded-xl overflow-hidden overflow-x-auto">
                  <table className="w-full text-left border-collapse text-sm">
                    <thead>
                      <tr className="border-b border-[#E5E0D5] text-xs text-[#6B7E77] bg-[#FAF8F3]">
                        <th className="py-3 px-5 font-medium">Media</th>
                        <th className="py-3 px-4 font-medium">Lokasi & Tanggal</th>
                        <th className="py-3 px-4 font-medium text-right">Hari</th>
                        <th className="py-3 px-4 font-medium">Status</th>
                        <th className="py-3 px-5 font-medium text-right">Aksi</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E5E0D5]">
                      {filteredMemories.map((item) => (
                        <tr key={item.id} className="hover:bg-[#FAF8F3]/70">
                          <td className="py-3 px-5">
                            <div className="flex items-center gap-3">
                              <div className="w-12 h-10 rounded-lg overflow-hidden border border-[#E5E0D5] shrink-0 bg-[#0B2823]">
                                <SafeImage
                                  src={
                                    item.mediaType === 'video'
                                      ? item.thumbnailUrl || settings.coverImageUrl
                                      : item.mediaUrl
                                  }
                                  alt={item.title}
                                  className="w-full h-full object-cover"
                                />
                              </div>
                              <div className="min-w-0">
                                <p className="font-medium text-[#0B2823] truncate max-w-[260px]">
                                  {item.title}
                                </p>
                                <p className="text-xs text-[#6B7E77] inline-flex items-center gap-1">
                                  {item.mediaType === 'video' ? (
                                    <Film className="w-3 h-3" />
                                  ) : (
                                    <ImageIcon className="w-3 h-3" />
                                  )}
                                  {item.mediaType === 'video' ? 'Video' : 'Foto'}
                                </p>
                              </div>
                            </div>
                          </td>
                          <td className="py-3 px-4 text-xs text-[#4B5E58]">
                            {item.location} · {item.capturedDate}
                          </td>
                          <td className="py-3 px-4 text-right font-mono text-xs tabular-nums">
                            {item.dayNumber}
                          </td>
                          <td className="py-3 px-4 text-xs font-medium">
                            <span
                              className={item.isPublished ? 'text-[#047857]' : 'text-[#B45309]'}
                            >
                              {item.isPublished ? 'Terbit' : 'Draf'}
                            </span>
                          </td>
                          <td className="py-3 px-5 text-right">
                            <div className="inline-flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => openEditMemoryModal(item)}
                                className="p-1.5 text-[#0F3D34] hover:bg-[#EFECE4] rounded-md cursor-pointer"
                                aria-label={`Edit ${item.title}`}
                              >
                                <Edit3 className="w-4 h-4" />
                              </button>
                              {confirmDeleteId === item.id ? (
                                <button
                                  type="button"
                                  onClick={async () => {
                                    await onDeleteMemory(item.id);
                                    setConfirmDeleteId(null);
                                    notify('success', 'Dokumentasi berhasil dihapus.');
                                  }}
                                  className="px-2 py-1 text-xs font-semibold bg-[#DC2626] text-white rounded cursor-pointer"
                                >
                                  Hapus?
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteId(item.id)}
                                  className="p-1.5 text-[#B91C1C] hover:bg-[#FEE2E2] rounded-md cursor-pointer"
                                  aria-label={`Hapus ${item.title}`}
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {/* ─── TAB 3: STORIES ─── */}
          {activeTab === 'stories' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-3">
                <div className="relative flex-1 max-w-sm">
                  <Search
                    className="w-4 h-4 text-[#6B7E77] absolute left-3 top-1/2 -translate-y-1/2"
                    aria-hidden="true"
                  />
                  <input
                    type="search"
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    placeholder="Cari bab cerita..."
                    className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-[#E5E0D5] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0F3D34]/20"
                  />
                </div>
                <p className="text-xs text-[#6B7E77] font-mono tabular-nums">
                  {filteredStories.length} bab cerita
                </p>
              </div>

              <div className="bg-white border border-[#E5E0D5] rounded-xl overflow-hidden overflow-x-auto">
                <table className="w-full text-left border-collapse text-sm">
                  <thead>
                    <tr className="border-b border-[#E5E0D5] text-xs text-[#6B7E77] bg-[#FAF8F3]">
                      <th className="py-3 px-5 font-medium">Bab</th>
                      <th className="py-3 px-4 font-medium">Judul Cerita</th>
                      <th className="py-3 px-4 font-medium">Lokasi & Hari</th>
                      <th className="py-3 px-4 font-medium">Status</th>
                      <th className="py-3 px-5 font-medium text-right">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E5E0D5]">
                    {filteredStories.map((story) => (
                      <tr key={story.id} className="hover:bg-[#FAF8F3]/70">
                        <td className="py-3 px-5 font-mono text-xs tabular-nums text-[#8A631D]">
                          {String(story.chapterNumber).padStart(2, '0')}
                        </td>
                        <td className="py-3 px-4 font-medium text-[#0B2823]">{story.title}</td>
                        <td className="py-3 px-4 text-xs text-[#4B5E58]">
                          {story.location} · {story.dayRange}
                        </td>
                        <td className="py-3 px-4 text-xs font-medium">
                          <span
                            className={story.isPublished ? 'text-[#047857]' : 'text-[#B45309]'}
                          >
                            {story.isPublished ? 'Terbit' : 'Draf'}
                          </span>
                        </td>
                        <td className="py-3 px-5 text-right">
                          <div className="inline-flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => openEditStoryModal(story)}
                              className="p-1.5 text-[#0F3D34] hover:bg-[#EFECE4] rounded-md cursor-pointer"
                              aria-label={`Edit ${story.title}`}
                            >
                              <Edit3 className="w-4 h-4" />
                            </button>
                            {confirmDeleteId === story.id ? (
                              <button
                                type="button"
                                onClick={async () => {
                                  await onDeleteStory(story.id);
                                  setConfirmDeleteId(null);
                                  notify('success', 'Cerita berhasil dihapus.');
                                }}
                                className="px-2 py-1 text-xs font-semibold bg-[#DC2626] text-white rounded cursor-pointer"
                              >
                                Hapus?
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(story.id)}
                                className="p-1.5 text-[#B91C1C] hover:bg-[#FEE2E2] rounded-md cursor-pointer"
                                aria-label={`Hapus ${story.title}`}
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* ─── TAB 4: ITINERARY ─── */}
          {activeTab === 'itinerary' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-3">
                <div className="relative flex-1 max-w-sm">
                  <Search
                    className="w-4 h-4 text-[#6B7E77] absolute left-3 top-1/2 -translate-y-1/2"
                    aria-hidden="true"
                  />
                  <input
                    type="search"
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    placeholder="Cari agenda atau kota..."
                    className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-[#E5E0D5] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0F3D34]/20"
                  />
                </div>
                <p className="text-xs text-[#6B7E77] font-mono tabular-nums">
                  {filteredItinerary.length} hari tercatat
                </p>
              </div>

              <div className="bg-white border border-[#E5E0D5] rounded-xl overflow-hidden overflow-x-auto">
                <table className="w-full text-left border-collapse text-sm">
                  <thead>
                    <tr className="border-b border-[#E5E0D5] text-xs text-[#6B7E77] bg-[#FAF8F3]">
                      <th className="py-3 px-5 font-medium">Hari</th>
                      <th className="py-3 px-4 font-medium">Tanggal</th>
                      <th className="py-3 px-4 font-medium">Kota & Agenda Utama</th>
                      <th className="py-3 px-4 font-medium">Status</th>
                      <th className="py-3 px-5 font-medium text-right">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E5E0D5]">
                    {filteredItinerary.map((day) => (
                      <tr key={day.id} className="hover:bg-[#FAF8F3]/70">
                        <td className="py-3 px-5 font-mono text-xs tabular-nums text-[#8A631D]">
                          Hari {String(day.dayNumber).padStart(2, '0')}
                        </td>
                        <td className="py-3 px-4 text-xs text-[#4B5E58] whitespace-nowrap">
                          {day.dateLabel}
                        </td>
                        <td className="py-3 px-4">
                          <p className="font-medium text-[#0B2823]">{day.title}</p>
                          <p className="text-xs text-[#6B7E77]">{day.city}</p>
                        </td>
                        <td className="py-3 px-4 text-xs font-medium">
                          <span
                            className={day.isPublished ? 'text-[#047857]' : 'text-[#B45309]'}
                          >
                            {day.isPublished ? 'Terbit' : 'Draf'}
                          </span>
                        </td>
                        <td className="py-3 px-5 text-right">
                          <div className="inline-flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => openEditDayModal(day)}
                              className="p-1.5 text-[#0F3D34] hover:bg-[#EFECE4] rounded-md cursor-pointer"
                              aria-label={`Edit Hari ${day.dayNumber}`}
                            >
                              <Edit3 className="w-4 h-4" />
                            </button>
                            {confirmDeleteId === day.id ? (
                              <button
                                type="button"
                                onClick={async () => {
                                  await onDeleteItinerary(day.id);
                                  setConfirmDeleteId(null);
                                  notify('success', 'Jadwal hari berhasil dihapus.');
                                }}
                                className="px-2 py-1 text-xs font-semibold bg-[#DC2626] text-white rounded cursor-pointer"
                              >
                                Hapus?
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(day.id)}
                                className="p-1.5 text-[#B91C1C] hover:bg-[#FEE2E2] rounded-md cursor-pointer"
                                aria-label={`Hapus Hari ${day.dayNumber}`}
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* ─── TAB 5: PRAYERS MODERATION ─── */}
          {activeTab === 'prayers' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-3">
                <div className="relative flex-1 max-w-sm">
                  <Search
                    className="w-4 h-4 text-[#6B7E77] absolute left-3 top-1/2 -translate-y-1/2"
                    aria-hidden="true"
                  />
                  <input
                    type="search"
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    placeholder="Cari nama pengirim atau pesan..."
                    className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-[#E5E0D5] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0F3D34]/20"
                  />
                </div>
                <p className="text-xs text-[#6B7E77] font-mono tabular-nums">
                  {filteredPrayers.length} doa masuk
                </p>
              </div>

              <div className="bg-white border border-[#E5E0D5] rounded-xl divide-y divide-[#E5E0D5]">
                {filteredPrayers.length === 0 ? (
                  <div className="p-10 text-center text-sm text-[#6B7E77]">
                    Belum ada doa atau ucapan keluarga yang masuk.
                  </div>
                ) : (
                  filteredPrayers.map((p) => (
                    <div
                      key={p.id}
                      className="p-5 flex flex-col md:flex-row md:items-center justify-between gap-4"
                    >
                      <div className="space-y-1 max-w-2xl">
                        <p className="text-xs font-medium text-[#8A631D]">
                          {p.senderName} · {p.relation} ·{' '}
                          <span className={p.isPublished ? 'text-[#047857]' : 'text-[#B45309]'}>
                            {p.isPublished ? 'Ditampilkan' : 'Disembunyikan'}
                          </span>
                        </p>
                        <p className="text-sm text-[#132A24] leading-relaxed">“{p.message}”</p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => openEditPrayerModal(p)}
                          className="p-2 text-[#0F3D34] hover:bg-[#EFECE4] rounded-lg cursor-pointer"
                          aria-label={`Edit doa dari ${p.senderName}`}
                        >
                          <Edit3 className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            await onTogglePrayerPublish(p.id, !p.isPublished);
                            notify(
                              'success',
                              p.isPublished ? 'Ucapan disembunyikan.' : 'Ucapan ditampilkan.'
                            );
                          }}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border border-[#E5E0D5] rounded-lg hover:bg-[#FAF8F3] cursor-pointer"
                        >
                          {p.isPublished ? (
                            <>
                              <EyeOff className="w-3.5 h-3.5" /> Sembunyikan
                            </>
                          ) : (
                            <>
                              <Eye className="w-3.5 h-3.5" /> Tampilkan
                            </>
                          )}
                        </button>
                        {confirmDeleteId === p.id ? (
                          <button
                            type="button"
                            onClick={async () => {
                              await onDeletePrayer(p.id);
                              setConfirmDeleteId(null);
                              notify('success', 'Doa berhasil dihapus.');
                            }}
                            className="px-3 py-1.5 text-xs font-semibold bg-[#DC2626] text-white rounded-lg cursor-pointer"
                          >
                            Konfirmasi Hapus
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(p.id)}
                            className="p-2 text-[#B91C1C] hover:bg-[#FEE2E2] rounded-lg cursor-pointer"
                            aria-label={`Hapus doa dari ${p.senderName}`}
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {/* ─── TAB 6: COVER, COPY & NARRATIVES SETTINGS ─── */}
          {activeTab === 'settings' && (
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                setBusyAction(true);
                try {
                  await onSaveSettings(settingsForm);
                  notify('success', 'Sampul, teks, dan narasi website berhasil disimpan.');
                } catch (err: unknown) {
                  notify(
                    'error',
                    err instanceof Error ? err.message : 'Gagal menyimpan pengaturan album.'
                  );
                } finally {
                  setBusyAction(false);
                }
              }}
              className="space-y-6 max-w-4xl"
            >
              {/* Card 1: Sampul & Cover Image */}
              <section className="bg-white border border-[#E5E0D5] rounded-xl p-6 md:p-8 space-y-5">
                <h2 className="font-editorial text-2xl font-semibold text-[#0B2823] pb-3 border-b border-[#E5E0D5]">
                  Gambar Sampul Utama (Cover Website)
                </h2>

                <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-start">
                  <div className="md:col-span-4">
                    <div className="aspect-[4/5] rounded-xl overflow-hidden border bg-[#0B2823] makkah-frame-dark">
                      <SafeImage
                        src={settingsForm.coverImageUrl}
                        alt="Pratinjau gambar sampul album"
                        fallbackTitle={settingsForm.title}
                        className="w-full h-full object-cover"
                      />
                    </div>
                  </div>
                  <div className="md:col-span-8 space-y-4">
                    <div>
                      <label className="block text-xs font-medium text-[#4B5E58] mb-1">
                        Unggah Foto Sampul Baru atau Tempel URL Gambar
                      </label>
                      <div className="flex flex-col sm:flex-row gap-2 mb-2">
                        <input
                          type="text"
                          required
                          maxLength={SCHEMA_LIMITS.albumSettings.coverImageUrlMax}
                          value={settingsForm.coverImageUrl}
                          onChange={(e) =>
                            setSettingsForm((f) => ({ ...f, coverImageUrl: e.target.value }))
                          }
                          className="flex-1 px-3 py-2 text-sm border border-[#E5E0D5] rounded-lg"
                        />
                        <label className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold bg-[#0F3D34] text-white rounded-lg hover:bg-[#0B2823] cursor-pointer shrink-0">
                          <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                          {uploadingFile ? 'Mengunggah...' : 'Ganti Foto Sampul'}
                          <input
                            type="file"
                            accept="image/jpeg,image/png,image/webp"
                            className="hidden"
                            onChange={async (e) => {
                              const file = e.target.files?.[0];
                              if (!file) return;
                              setUploadingFile(true);
                              try {
                                const res = await onUploadMedia(file);
                                setSettingsForm((f) => ({ ...f, coverImageUrl: res.url }));
                                notify(
                                  'success',
                                  'Foto sampul diunggah. Klik Simpan Perubahan di bawah untuk menerbitkan.'
                                );
                              } catch (err: unknown) {
                                notify(
                                  'error',
                                  err instanceof Error ? err.message : 'Gagal mengunggah foto.'
                                );
                              } finally {
                                setUploadingFile(false);
                              }
                            }}
                          />
                        </label>
                      </div>
                    </div>

                    <div>
                      <p className="text-xs text-[#6B7E77] mb-2">Atau pilih cepat dari foto koleksi:</p>
                      <div className="flex flex-wrap gap-2">
                        {PRESET_GALLERY_IMAGES.map((preset) => (
                          <button
                            key={preset.url}
                            type="button"
                            onClick={() =>
                              setSettingsForm((f) => ({ ...f, coverImageUrl: preset.url }))
                            }
                            className={`px-2.5 py-1 text-xs border rounded cursor-pointer transition-colors ${
                              settingsForm.coverImageUrl === preset.url
                                ? 'bg-[#0F3D34] text-white border-[#0F3D34]'
                                : 'border-[#E5E0D5] bg-[#FAF8F3] hover:bg-[#EFECE4]'
                            }`}
                          >
                            {preset.label.split('—')[0].trim()}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              </section>

              {/* Card 2: Teks Bagian Utama (Hero) & Identitas */}
              <section className="bg-white border border-[#E5E0D5] rounded-xl p-6 md:p-8 space-y-5">
                <h2 className="font-editorial text-2xl font-semibold text-[#0B2823] pb-3 border-b border-[#E5E0D5]">
                  Teks Halaman Utama & Identitas Perjalanan
                </h2>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-[#4B5E58] mb-1">
                      Nama di Menu Atas
                    </label>
                    <input
                      type="text"
                      required
                      maxLength={SCHEMA_LIMITS.albumSettings.brandNameMax}
                      value={settingsForm.brandName}
                      onChange={(e) =>
                        setSettingsForm((f) => ({ ...f, brandName: e.target.value }))
                      }
                      className="w-full px-3 py-2 text-sm border border-[#E5E0D5] rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#4B5E58] mb-1">
                      Judul Besar Halaman Utama
                    </label>
                    <input
                      type="text"
                      required
                      maxLength={SCHEMA_LIMITS.albumSettings.titleMax}
                      value={settingsForm.title}
                      onChange={(e) =>
                        setSettingsForm((f) => ({ ...f, title: e.target.value }))
                      }
                      className="w-full px-3 py-2 text-sm border border-[#E5E0D5] rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#4B5E58] mb-1">
                      Label Atas Judul (Subjudul)
                    </label>
                    <input
                      type="text"
                      required
                      maxLength={SCHEMA_LIMITS.albumSettings.subtitleMax}
                      value={settingsForm.subtitle}
                      onChange={(e) =>
                        setSettingsForm((f) => ({ ...f, subtitle: e.target.value }))
                      }
                      className="w-full px-3 py-2 text-sm border border-[#E5E0D5] rounded-lg"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#4B5E58] mb-1">
                    Kalimat Kutipan / Motto
                  </label>
                  <input
                    type="text"
                    maxLength={SCHEMA_LIMITS.albumSettings.taglineMax}
                    value={settingsForm.tagline}
                    onChange={(e) =>
                      setSettingsForm((f) => ({ ...f, tagline: e.target.value }))
                    }
                    className="w-full px-3 py-2 text-sm border border-[#E5E0D5] rounded-lg"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#4B5E58] mb-1">
                    Narasi Pembuka (di bawah judul utama)
                  </label>
                  <textarea
                    rows={3}
                    maxLength={SCHEMA_LIMITS.albumSettings.descriptionMax}
                    value={settingsForm.description}
                    onChange={(e) =>
                      setSettingsForm((f) => ({ ...f, description: e.target.value }))
                    }
                    className="w-full px-3 py-2 text-sm border border-[#E5E0D5] rounded-lg"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-[#4B5E58] mb-1">
                      Penyelenggara Travel
                    </label>
                    <input
                      type="text"
                      required
                      maxLength={SCHEMA_LIMITS.albumSettings.travelPartnerMax}
                      value={settingsForm.travelPartner}
                      onChange={(e) =>
                        setSettingsForm((f) => ({ ...f, travelPartner: e.target.value }))
                      }
                      className="w-full px-3 py-2 text-sm border border-[#E5E0D5] rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#4B5E58] mb-1">
                      Tanggal Keberangkatan
                    </label>
                    <input
                      type="text"
                      required
                      maxLength={SCHEMA_LIMITS.albumSettings.departureRangeMax}
                      value={settingsForm.departureRange}
                      onChange={(e) =>
                        setSettingsForm((f) => ({ ...f, departureRange: e.target.value }))
                      }
                      className="w-full px-3 py-2 text-sm border border-[#E5E0D5] rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#4B5E58] mb-1">
                      Tahun Hijriah
                    </label>
                    <input
                      type="text"
                      required
                      maxLength={SCHEMA_LIMITS.albumSettings.hijriYearMax}
                      value={settingsForm.hijriYear}
                      onChange={(e) =>
                        setSettingsForm((f) => ({ ...f, hijriYear: e.target.value }))
                      }
                      className="w-full px-3 py-2 text-sm border border-[#E5E0D5] rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#4B5E58] mb-1">
                      Ringkasan Rute
                    </label>
                    <input
                      type="text"
                      required
                      maxLength={SCHEMA_LIMITS.albumSettings.routeSummaryMax}
                      value={settingsForm.routeSummary}
                      onChange={(e) =>
                        setSettingsForm((f) => ({ ...f, routeSummary: e.target.value }))
                      }
                      className="w-full px-3 py-2 text-sm border border-[#E5E0D5] rounded-lg"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-[#4B5E58] mb-1">
                      Teks Tombol Utama
                    </label>
                    <input
                      type="text"
                      required
                      maxLength={SCHEMA_LIMITS.albumSettings.heroPrimaryCtaMax}
                      value={settingsForm.heroPrimaryCta}
                      onChange={(e) =>
                        setSettingsForm((f) => ({ ...f, heroPrimaryCta: e.target.value }))
                      }
                      className="w-full px-3 py-2 text-sm border border-[#E5E0D5] rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#4B5E58] mb-1">
                      Teks Tombol Video
                    </label>
                    <input
                      type="text"
                      required
                      maxLength={SCHEMA_LIMITS.albumSettings.heroSecondaryCtaMax}
                      value={settingsForm.heroSecondaryCta}
                      onChange={(e) =>
                        setSettingsForm((f) => ({ ...f, heroSecondaryCta: e.target.value }))
                      }
                      className="w-full px-3 py-2 text-sm border border-[#E5E0D5] rounded-lg"
                    />
                  </div>
                </div>
              </section>

              {/* Card 3: Blok Narasi / Prakata Tambahan (Bisa Edit & Tambah Banyak) */}
              <section className="bg-white border border-[#E5E0D5] rounded-xl p-6 md:p-8 space-y-5">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-[#E5E0D5]">
                  <div>
                    <h2 className="font-editorial text-2xl font-semibold text-[#0B2823]">
                      Prakata & Narasi Tambahan
                    </h2>
                    <p className="text-xs text-[#6B7E77] mt-0.5">
                      Edit kalimat prakata atau tambahkan paragraf narasi baru yang tampil di
                      halaman website.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={addNarrativeBlock}
                    disabled={settingsForm.narratives.length >= SCHEMA_LIMITS.albumSettings.maxNarratives}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-[#0F3D34] text-white rounded-lg hover:bg-[#0B2823] disabled:opacity-50 shrink-0 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                    Tambah Narasi Baru
                  </button>
                </div>

                {settingsForm.narratives.length === 0 ? (
                  <p className="text-sm text-[#6B7E77] py-4 text-center">
                    Belum ada narasi tambahan. Klik “Tambah Narasi Baru” untuk menambahkan tulisan
                    prakata atau pesan keluarga.
                  </p>
                ) : (
                  <div className="space-y-4">
                    {settingsForm.narratives.map((block, idx) => (
                      <div
                        key={block.id}
                        className="p-4 rounded-xl bg-[#FAF8F3] border border-[#E5E0D5] space-y-3"
                      >
                        <div className="flex items-center justify-between">
                          <span className="font-mono text-xs font-medium text-[#8A631D]">
                            Narasi #{idx + 1}
                          </span>
                          <button
                            type="button"
                            onClick={() => removeNarrativeBlock(idx)}
                            className="inline-flex items-center gap-1 text-xs text-[#B91C1C] hover:underline cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            Hapus Narasi
                          </button>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <div>
                            <label className="block text-xs font-medium text-[#4B5E58] mb-1">
                              Label Kecil (Opsional)
                            </label>
                            <input
                              type="text"
                              maxLength={SCHEMA_LIMITS.albumSettings.subtitleMax}
                              value={block.eyebrow}
                              onChange={(e) =>
                                updateNarrativeBlock(idx, { eyebrow: e.target.value })
                              }
                              placeholder="Contoh: Prakata Keluarga"
                              className="w-full px-3 py-2 text-sm bg-white border border-[#E5E0D5] rounded-lg"
                            />
                          </div>
                          <div>
                            <label className="block text-xs font-medium text-[#4B5E58] mb-1">
                              Judul Narasi
                            </label>
                            <input
                              type="text"
                              maxLength={SCHEMA_LIMITS.albumSettings.narrativeHeadingMax}
                              value={block.heading}
                              onChange={(e) =>
                                updateNarrativeBlock(idx, { heading: e.target.value })
                              }
                              placeholder="Judul paragraf atau sambutan..."
                              className="w-full px-3 py-2 text-sm bg-white border border-[#E5E0D5] rounded-lg"
                            />
                          </div>
                        </div>
                        <div>
                          <label className="block text-xs font-medium text-[#4B5E58] mb-1">
                            Isi Kalimat / Narasi (pisahkan paragraf dengan Enter 2x)
                          </label>
                          <textarea
                            rows={4}
                            maxLength={SCHEMA_LIMITS.albumSettings.narrativeBodyMax}
                            value={block.body}
                            onChange={(e) => updateNarrativeBlock(idx, { body: e.target.value })}
                            placeholder="Tuliskan kalimat sambutan, kenangan, atau doa..."
                            className="w-full px-3 py-2 text-sm bg-white border border-[#E5E0D5] rounded-lg"
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </section>

              {/* Card 4: Judul & Narasi Setiap Bagian Halaman */}
              <section className="bg-white border border-[#E5E0D5] rounded-xl p-6 md:p-8 space-y-6">
                <h2 className="font-editorial text-2xl font-semibold text-[#0B2823] pb-3 border-b border-[#E5E0D5]">
                  Judul & Narasi Tiap Bagian Website
                </h2>

                {/* Galeri */}
                <div className="space-y-3 pb-5 border-b border-[#E5E0D5]">
                  <p className="text-xs font-semibold text-[#8A631D]">Bagian 1 · Galeri Foto & Video</p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs text-[#4B5E58] mb-1">Label Kecil Galeri</label>
                      <input
                        type="text"
                        maxLength={SCHEMA_LIMITS.albumSettings.galleryEyebrowMax}
                        value={settingsForm.galleryEyebrow}
                        onChange={(e) =>
                          setSettingsForm((f) => ({ ...f, galleryEyebrow: e.target.value }))
                        }
                        className="w-full px-3 py-2 text-sm border border-[#E5E0D5] rounded-lg"
                      />
                    </div>
                    <div>
                      <label className="block text-xs text-[#4B5E58] mb-1">Judul Bagian Galeri</label>
                      <input
                        type="text"
                        required
                        maxLength={SCHEMA_LIMITS.albumSettings.galleryTitleMax}
                        value={settingsForm.galleryTitle}
                        onChange={(e) =>
                          setSettingsForm((f) => ({ ...f, galleryTitle: e.target.value }))
                        }
                        className="w-full px-3 py-2 text-sm border border-[#E5E0D5] rounded-lg"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs text-[#4B5E58] mb-1">
                      Narasi Pengantar Galeri
                    </label>
                    <textarea
                      rows={2}
                      maxLength={SCHEMA_LIMITS.albumSettings.galleryIntroMax}
                      value={settingsForm.galleryIntro}
                      onChange={(e) =>
                        setSettingsForm((f) => ({ ...f, galleryIntro: e.target.value }))
                      }
                      className="w-full px-3 py-2 text-sm border border-[#E5E0D5] rounded-lg"
                    />
                  </div>
                </div>

                {/* Cerita */}
                <div className="space-y-3 pb-5 border-b border-[#E5E0D5]">
                  <p className="text-xs font-semibold text-[#8A631D]">Bagian 2 · Cerita Perjalanan</p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs text-[#4B5E58] mb-1">Label Kecil Cerita</label>
                      <input
                        type="text"
                        maxLength={SCHEMA_LIMITS.albumSettings.storyEyebrowMax}
                        value={settingsForm.storyEyebrow}
                        onChange={(e) =>
                          setSettingsForm((f) => ({ ...f, storyEyebrow: e.target.value }))
                        }
                        className="w-full px-3 py-2 text-sm border border-[#E5E0D5] rounded-lg"
                      />
                    </div>
                    <div>
                      <label className="block text-xs text-[#4B5E58] mb-1">Judul Bagian Cerita</label>
                      <input
                        type="text"
                        required
                        maxLength={SCHEMA_LIMITS.albumSettings.storyTitleMax}
                        value={settingsForm.storyTitle}
                        onChange={(e) =>
                          setSettingsForm((f) => ({ ...f, storyTitle: e.target.value }))
                        }
                        className="w-full px-3 py-2 text-sm border border-[#E5E0D5] rounded-lg"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs text-[#4B5E58] mb-1">
                      Narasi Pengantar Cerita
                    </label>
                    <textarea
                      rows={2}
                      maxLength={SCHEMA_LIMITS.albumSettings.storyIntroMax}
                      value={settingsForm.storyIntro}
                      onChange={(e) =>
                        setSettingsForm((f) => ({ ...f, storyIntro: e.target.value }))
                      }
                      className="w-full px-3 py-2 text-sm border border-[#E5E0D5] rounded-lg"
                    />
                  </div>
                </div>

                {/* Jadwal */}
                <div className="space-y-3 pb-5 border-b border-[#E5E0D5]">
                  <p className="text-xs font-semibold text-[#8A631D]">Bagian 3 · Jejak Perjalanan</p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs text-[#4B5E58] mb-1">Label Kecil Jadwal</label>
                      <input
                        type="text"
                        maxLength={SCHEMA_LIMITS.albumSettings.itineraryEyebrowMax}
                        value={settingsForm.itineraryEyebrow}
                        onChange={(e) =>
                          setSettingsForm((f) => ({ ...f, itineraryEyebrow: e.target.value }))
                        }
                        className="w-full px-3 py-2 text-sm border border-[#E5E0D5] rounded-lg"
                      />
                    </div>
                    <div>
                      <label className="block text-xs text-[#4B5E58] mb-1">Judul Bagian Jadwal</label>
                      <input
                        type="text"
                        required
                        maxLength={SCHEMA_LIMITS.albumSettings.itineraryTitleMax}
                        value={settingsForm.itineraryTitle}
                        onChange={(e) =>
                          setSettingsForm((f) => ({ ...f, itineraryTitle: e.target.value }))
                        }
                        className="w-full px-3 py-2 text-sm border border-[#E5E0D5] rounded-lg"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs text-[#4B5E58] mb-1">
                      Narasi Pengantar Jadwal
                    </label>
                    <textarea
                      rows={2}
                      maxLength={SCHEMA_LIMITS.albumSettings.itineraryIntroMax}
                      value={settingsForm.itineraryIntro}
                      onChange={(e) =>
                        setSettingsForm((f) => ({ ...f, itineraryIntro: e.target.value }))
                      }
                      className="w-full px-3 py-2 text-sm border border-[#E5E0D5] rounded-lg"
                    />
                  </div>
                </div>

                {/* Doa & Footer */}
                <div className="space-y-3">
                  <p className="text-xs font-semibold text-[#8A631D]">
                    Bagian 4 · Doa Keluarga & Catatan Kaki
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label className="block text-xs text-[#4B5E58] mb-1">Label Kecil Doa</label>
                      <input
                        type="text"
                        maxLength={SCHEMA_LIMITS.albumSettings.prayerEyebrowMax}
                        value={settingsForm.prayerEyebrow}
                        onChange={(e) =>
                          setSettingsForm((f) => ({ ...f, prayerEyebrow: e.target.value }))
                        }
                        className="w-full px-3 py-2 text-sm border border-[#E5E0D5] rounded-lg"
                      />
                    </div>
                    <div>
                      <label className="block text-xs text-[#4B5E58] mb-1">Judul Bagian Doa</label>
                      <input
                        type="text"
                        required
                        maxLength={SCHEMA_LIMITS.albumSettings.prayerTitleMax}
                        value={settingsForm.prayerTitle}
                        onChange={(e) =>
                          setSettingsForm((f) => ({ ...f, prayerTitle: e.target.value }))
                        }
                        className="w-full px-3 py-2 text-sm border border-[#E5E0D5] rounded-lg"
                      />
                    </div>
                    <div>
                      <label className="block text-xs text-[#4B5E58] mb-1">Judul Daftar Doa</label>
                      <input
                        type="text"
                        required
                        maxLength={SCHEMA_LIMITS.albumSettings.prayerListTitleMax}
                        value={settingsForm.prayerListTitle}
                        onChange={(e) =>
                          setSettingsForm((f) => ({ ...f, prayerListTitle: e.target.value }))
                        }
                        className="w-full px-3 py-2 text-sm border border-[#E5E0D5] rounded-lg"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs text-[#4B5E58] mb-1">
                      Narasi Pengantar Doa Keluarga
                    </label>
                    <textarea
                      rows={2}
                      maxLength={SCHEMA_LIMITS.albumSettings.prayerIntroMax}
                      value={settingsForm.prayerIntro}
                      onChange={(e) =>
                        setSettingsForm((f) => ({ ...f, prayerIntro: e.target.value }))
                      }
                      className="w-full px-3 py-2 text-sm border border-[#E5E0D5] rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-[#4B5E58] mb-1">
                      Teks Footer (Bagian Bawah Website)
                    </label>
                    <input
                      type="text"
                      required
                      maxLength={SCHEMA_LIMITS.albumSettings.footerNoteMax}
                      value={settingsForm.footerNote}
                      onChange={(e) =>
                        setSettingsForm((f) => ({ ...f, footerNote: e.target.value }))
                      }
                      className="w-full px-3 py-2 text-sm border border-[#E5E0D5] rounded-lg"
                    />
                  </div>
                </div>
              </section>

              <div className="sticky bottom-4 bg-white/95 backdrop-blur border border-[#E5E0D5] rounded-xl px-5 py-3.5 flex items-center justify-between gap-4 shadow-sm">
                <p className="text-xs text-[#4B5E58]">
                  Simpan untuk langsung memperbarui sampul dan seluruh kata/narasi di website.
                </p>
                <button
                  type="submit"
                  disabled={busyAction || uploadingFile}
                  className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#0F3D34] text-white text-sm font-semibold rounded-lg hover:bg-[#0B2823] disabled:opacity-60 shrink-0 cursor-pointer"
                >
                  <Check className="w-4 h-4" aria-hidden="true" />
                  {busyAction ? 'Menyimpan...' : 'Simpan Semua Perubahan'}
                </button>
              </div>
            </form>
          )}
        </main>
      </div>

      {/* ─── MODAL: ADD/EDIT MEMORY (PHOTO OR VIDEO + DIRECT UPLOAD) ─── */}
      {memoryModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4 overflow-y-auto"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white border border-[#E5E0D5] rounded-2xl max-w-xl w-full p-6 md:p-7 my-auto max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-[#E5E0D5] mb-5">
              <h3 className="font-editorial text-2xl font-semibold text-[#0B2823]">
                {editingMemoryId ? 'Ubah Dokumentasi' : 'Tambah Foto atau Video'}
              </h3>
              <button
                type="button"
                aria-label="Tutup modal"
                onClick={() => setMemoryModalOpen(false)}
                className="p-1.5 rounded-lg hover:bg-[#FAF8F3]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form
              onSubmit={async (e) => {
                e.preventDefault();
                setBusyAction(true);
                try {
                  await onSaveMemory(memForm, editingMemoryId);
                  setMemoryModalOpen(false);
                  notify(
                    'success',
                    editingMemoryId
                      ? 'Dokumentasi berhasil diperbarui.'
                      : 'Dokumentasi baru berhasil ditambahkan.'
                  );
                } catch (err: unknown) {
                  notify(
                    'error',
                    err instanceof Error ? err.message : 'Gagal menyimpan dokumentasi.'
                  );
                } finally {
                  setBusyAction(false);
                }
              }}
              className="space-y-4"
            >
              <div>
                <label className="block text-xs font-medium text-[#4B5E58] mb-1">
                  Judul Momen
                </label>
                <input
                  type="text"
                  required
                  maxLength={SCHEMA_LIMITS.memory.titleMax}
                  value={memForm.title}
                  onChange={(e) => setMemForm((f) => ({ ...f, title: e.target.value }))}
                  placeholder="Contoh: Video Shalat Subuh di Masjid Nabawi"
                  className="w-full px-3 py-2 text-sm border border-[#E5E0D5] rounded-lg"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[#4B5E58] mb-1">
                    Jenis Media
                  </label>
                  <select
                    value={memForm.mediaType}
                    onChange={(e) =>
                      setMemForm((f) => ({ ...f, mediaType: e.target.value as MediaType }))
                    }
                    className="w-full px-3 py-2 text-sm border border-[#E5E0D5] rounded-lg bg-white"
                  >
                    <option value="photo">Foto</option>
                    <option value="video">Video (Upload MP4 / YouTube / Kilas Balik)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#4B5E58] mb-1">
                    Lokasi
                  </label>
                  <select
                    value={memForm.location}
                    onChange={(e) =>
                      setMemForm((f) => ({ ...f, location: e.target.value as MemoryLocation }))
                    }
                    className="w-full px-3 py-2 text-sm border border-[#E5E0D5] rounded-lg bg-white"
                  >
                    {MEMORY_LOCATIONS.map((loc) => (
                      <option key={loc} value={loc}>
                        {loc}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#4B5E58] mb-1">
                  {memForm.mediaType === 'video'
                    ? 'Unggah File Video atau Tempel Tautan (YouTube / MP4)'
                    : 'Unggah File Foto atau Tempel URL'}
                </label>
                <div className="flex flex-col sm:flex-row gap-2 mb-2">
                  <input
                    type="text"
                    required
                    maxLength={SCHEMA_LIMITS.memory.mediaUrlMax}
                    value={memForm.mediaUrl}
                    onChange={(e) => setMemForm((f) => ({ ...f, mediaUrl: e.target.value }))}
                    placeholder={
                      memForm.mediaType === 'video'
                        ? 'https://youtube.com/watch?v=... atau unggah MP4'
                        : 'https://... atau unggah foto'
                    }
                    className="flex-1 px-3 py-2 text-sm border border-[#E5E0D5] rounded-lg"
                  />
                  <label className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-[#0F3D34] text-white rounded-lg hover:bg-[#0B2823] cursor-pointer shrink-0">
                    <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                    {uploadingFile ? 'Mengunggah...' : 'Pilih File HP/PC'}
                    <input
                      type="file"
                      accept={
                        memForm.mediaType === 'video'
                          ? 'video/mp4,video/webm,video/quicktime'
                          : 'image/jpeg,image/png,image/webp'
                      }
                      className="hidden"
                      onChange={async (e) => {
                        const file = e.target.files?.[0];
                        if (!file) return;
                        setUploadingFile(true);
                        try {
                          const res = await onUploadMedia(file);
                          setMemForm((f) => ({
                            ...f,
                            mediaUrl: res.url,
                            mediaType: res.mediaType,
                          }));
                          notify('success', 'File berhasil diunggah.');
                        } catch (err: unknown) {
                          notify(
                            'error',
                            err instanceof Error ? err.message : 'Gagal mengunggah file.'
                          );
                        } finally {
                          setUploadingFile(false);
                        }
                      }}
                    />
                  </label>
                </div>

                {memForm.mediaType === 'photo' ? (
                  <div className="flex flex-wrap gap-1.5">
                    {PRESET_GALLERY_IMAGES.map((preset) => (
                      <button
                        key={preset.url}
                        type="button"
                        onClick={() => setMemForm((f) => ({ ...f, mediaUrl: preset.url }))}
                        className="px-2 py-1 text-[11px] bg-[#FAF8F3] border border-[#E5E0D5] rounded hover:bg-[#EFECE4] cursor-pointer"
                      >
                        {preset.label.split('—')[0].trim()}
                      </button>
                    ))}
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() =>
                      setMemForm((f) => ({ ...f, mediaUrl: 'recap://umroh-ibu-marsah' }))
                    }
                    className="px-2.5 py-1 text-[11px] bg-[#FAF8F3] border border-[#E5E0D5] rounded hover:bg-[#EFECE4] cursor-pointer"
                  >
                    Gunakan Video Kilas Balik Otomatis
                  </button>
                )}
              </div>

              {memForm.mediaType === 'video' && (
                <div>
                  <label className="block text-xs font-medium text-[#4B5E58] mb-1">
                    URL Gambar Sampul Video (Opsional)
                  </label>
                  <input
                    type="text"
                    maxLength={SCHEMA_LIMITS.memory.thumbnailUrlMax}
                    value={memForm.thumbnailUrl}
                    onChange={(e) =>
                      setMemForm((f) => ({ ...f, thumbnailUrl: e.target.value }))
                    }
                    placeholder="https://..."
                    className="w-full px-3 py-2 text-sm border border-[#E5E0D5] rounded-lg"
                  />
                </div>
              )}

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[#4B5E58] mb-1">
                    Hari ke-
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={30}
                    required
                    value={memForm.dayNumber}
                    onChange={(e) =>
                      setMemForm((f) => ({ ...f, dayNumber: Number(e.target.value) || 1 }))
                    }
                    className="w-full px-3 py-2 text-sm border border-[#E5E0D5] rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#4B5E58] mb-1">
                    Tanggal Momen
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={SCHEMA_LIMITS.memory.capturedDateMax}
                    value={memForm.capturedDate}
                    onChange={(e) =>
                      setMemForm((f) => ({ ...f, capturedDate: e.target.value }))
                    }
                    placeholder="8 Des 2026"
                    className="w-full px-3 py-2 text-sm border border-[#E5E0D5] rounded-lg"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#4B5E58] mb-1">
                  Cerita Singkat / Keterangan
                </label>
                <textarea
                  rows={3}
                  required
                  maxLength={SCHEMA_LIMITS.memory.captionMax}
                  value={memForm.caption}
                  onChange={(e) => setMemForm((f) => ({ ...f, caption: e.target.value }))}
                  placeholder="Ceritakan suasana atau doa di balik momen ini..."
                  className="w-full px-3 py-2 text-sm border border-[#E5E0D5] rounded-lg"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#4B5E58] mb-1">
                  Catatan Waktu / Tempat (Opsional)
                </label>
                <input
                  type="text"
                  maxLength={SCHEMA_LIMITS.memory.cameraNoteMax}
                  value={memForm.cameraNote}
                  onChange={(e) => setMemForm((f) => ({ ...f, cameraNote: e.target.value }))}
                  placeholder="Contoh: Pintu King Fahd · 05:30 WAS"
                  className="w-full px-3 py-2 text-sm border border-[#E5E0D5] rounded-lg"
                />
              </div>

              <div className="flex items-center gap-6 pt-1 text-xs">
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={memForm.isPublished}
                    onChange={(e) =>
                      setMemForm((f) => ({ ...f, isPublished: e.target.checked }))
                    }
                  />
                  Tampilkan di Website Publik
                </label>
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={memForm.isFeatured}
                    onChange={(e) =>
                      setMemForm((f) => ({ ...f, isFeatured: e.target.checked }))
                    }
                  />
                  Jadikan Momen Utama
                </label>
              </div>

              <div className="flex justify-end gap-3 pt-3 border-t border-[#E5E0D5]">
                <button
                  type="button"
                  onClick={() => setMemoryModalOpen(false)}
                  className="px-4 py-2 text-xs font-medium border border-[#E5E0D5] rounded-lg"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={busyAction || uploadingFile}
                  className="px-5 py-2 text-xs font-semibold bg-[#0F3D34] text-white rounded-lg hover:bg-[#0B2823] disabled:opacity-60 cursor-pointer"
                >
                  {busyAction ? 'Menyimpan...' : 'Simpan Dokumentasi'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ─── MODAL: ADD/EDIT STORY ─── */}
      {storyModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4 overflow-y-auto"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white border border-[#E5E0D5] rounded-2xl max-w-2xl w-full p-6 md:p-7 my-auto max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-[#E5E0D5] mb-5">
              <h3 className="font-editorial text-2xl font-semibold text-[#0B2823]">
                {editingStoryId ? 'Ubah Bab Cerita' : 'Tulis Bab Cerita Baru'}
              </h3>
              <button
                type="button"
                aria-label="Tutup modal"
                onClick={() => setStoryModalOpen(false)}
                className="p-1.5 rounded-lg hover:bg-[#FAF8F3]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form
              onSubmit={async (e) => {
                e.preventDefault();
                setBusyAction(true);
                try {
                  await onSaveStory(storyForm, editingStoryId);
                  setStoryModalOpen(false);
                  notify('success', 'Bab cerita berhasil disimpan.');
                } catch (err: unknown) {
                  notify(
                    'error',
                    err instanceof Error ? err.message : 'Gagal menyimpan cerita.'
                  );
                } finally {
                  setBusyAction(false);
                }
              }}
              className="space-y-4"
            >
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[#4B5E58] mb-1">
                    Nomor Bab
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={99}
                    required
                    value={storyForm.chapterNumber}
                    onChange={(e) =>
                      setStoryForm((f) => ({
                        ...f,
                        chapterNumber: Number(e.target.value) || 1,
                      }))
                    }
                    className="w-full px-3 py-2 text-sm border border-[#E5E0D5] rounded-lg"
                  />
                </div>
                <div className="sm:col-span-3">
                  <label className="block text-xs font-medium text-[#4B5E58] mb-1">
                    Judul Cerita
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={SCHEMA_LIMITS.story.titleMax}
                    value={storyForm.title}
                    onChange={(e) => setStoryForm((f) => ({ ...f, title: e.target.value }))}
                    className="w-full px-3 py-2 text-sm border border-[#E5E0D5] rounded-lg"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[#4B5E58] mb-1">
                    Lokasi
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={SCHEMA_LIMITS.story.locationMax}
                    value={storyForm.location}
                    onChange={(e) => setStoryForm((f) => ({ ...f, location: e.target.value }))}
                    className="w-full px-3 py-2 text-sm border border-[#E5E0D5] rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#4B5E58] mb-1">
                    Rentang Hari
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={SCHEMA_LIMITS.story.dayRangeMax}
                    value={storyForm.dayRange}
                    onChange={(e) => setStoryForm((f) => ({ ...f, dayRange: e.target.value }))}
                    className="w-full px-3 py-2 text-sm border border-[#E5E0D5] rounded-lg"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#4B5E58] mb-1">
                  Foto Ilustrasi Bab (Unggah atau URL)
                </label>
                <div className="flex flex-col sm:flex-row gap-2 mb-2">
                  <input
                    type="text"
                    required
                    maxLength={SCHEMA_LIMITS.story.coverImageUrlMax}
                    value={storyForm.coverImageUrl}
                    onChange={(e) =>
                      setStoryForm((f) => ({ ...f, coverImageUrl: e.target.value }))
                    }
                    className="flex-1 px-3 py-2 text-sm border border-[#E5E0D5] rounded-lg"
                  />
                  <label className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-[#0F3D34] text-white rounded-lg hover:bg-[#0B2823] cursor-pointer shrink-0">
                    <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                    {uploadingFile ? 'Mengunggah...' : 'Pilih Foto'}
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      className="hidden"
                      onChange={async (e) => {
                        const file = e.target.files?.[0];
                        if (!file) return;
                        setUploadingFile(true);
                        try {
                          const res = await onUploadMedia(file);
                          setStoryForm((f) => ({ ...f, coverImageUrl: res.url }));
                          notify('success', 'Foto bab cerita berhasil diunggah.');
                        } catch (err: unknown) {
                          notify(
                            'error',
                            err instanceof Error ? err.message : 'Gagal mengunggah foto.'
                          );
                        } finally {
                          setUploadingFile(false);
                        }
                      }}
                    />
                  </label>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {PRESET_GALLERY_IMAGES.map((preset) => (
                    <button
                      key={preset.url}
                      type="button"
                      onClick={() => setStoryForm((f) => ({ ...f, coverImageUrl: preset.url }))}
                      className="px-2 py-1 text-[11px] bg-[#FAF8F3] border border-[#E5E0D5] rounded hover:bg-[#EFECE4] cursor-pointer"
                    >
                      {preset.label.split('—')[0].trim()}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#4B5E58] mb-1">
                  Ringkasan Pembuka
                </label>
                <textarea
                  rows={2}
                  required
                  maxLength={SCHEMA_LIMITS.story.excerptMax}
                  value={storyForm.excerpt}
                  onChange={(e) => setStoryForm((f) => ({ ...f, excerpt: e.target.value }))}
                  className="w-full px-3 py-2 text-sm border border-[#E5E0D5] rounded-lg"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#4B5E58] mb-1">
                  Isi Lengkap Cerita (pisahkan paragraf dengan baris kosong)
                </label>
                <textarea
                  rows={6}
                  required
                  maxLength={SCHEMA_LIMITS.story.contentMax}
                  value={storyForm.content}
                  onChange={(e) => setStoryForm((f) => ({ ...f, content: e.target.value }))}
                  className="w-full px-3 py-2 text-sm border border-[#E5E0D5] rounded-lg"
                />
              </div>

              <label className="inline-flex items-center gap-2 text-xs cursor-pointer">
                <input
                  type="checkbox"
                  checked={storyForm.isPublished}
                  onChange={(e) =>
                    setStoryForm((f) => ({ ...f, isPublished: e.target.checked }))
                  }
                />
                Terbitkan di Website Publik
              </label>

              <div className="flex justify-end gap-3 pt-3 border-t border-[#E5E0D5]">
                <button
                  type="button"
                  onClick={() => setStoryModalOpen(false)}
                  className="px-4 py-2 text-xs font-medium border border-[#E5E0D5] rounded-lg"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={busyAction}
                  className="px-5 py-2 text-xs font-semibold bg-[#0F3D34] text-white rounded-lg hover:bg-[#0B2823] disabled:opacity-60 cursor-pointer"
                >
                  {busyAction ? 'Menyimpan...' : 'Simpan Cerita'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ─── MODAL: ADD/EDIT ITINERARY DAY ─── */}
      {itineraryModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4 overflow-y-auto"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white border border-[#E5E0D5] rounded-2xl max-w-xl w-full p-6 md:p-7 my-auto max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-[#E5E0D5] mb-5">
              <h3 className="font-editorial text-2xl font-semibold text-[#0B2823]">
                {editingDayId ? 'Ubah Jadwal Perjalanan' : 'Tambah Jadwal Perjalanan'}
              </h3>
              <button
                type="button"
                aria-label="Tutup modal"
                onClick={() => setItineraryModalOpen(false)}
                className="p-1.5 rounded-lg hover:bg-[#FAF8F3]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form
              onSubmit={async (e) => {
                e.preventDefault();
                setBusyAction(true);
                try {
                  await onSaveItinerary(dayForm, editingDayId);
                  setItineraryModalOpen(false);
                  notify('success', 'Jadwal hari berhasil disimpan.');
                } catch (err: unknown) {
                  notify(
                    'error',
                    err instanceof Error ? err.message : 'Gagal menyimpan jadwal hari.'
                  );
                } finally {
                  setBusyAction(false);
                }
              }}
              className="space-y-4"
            >
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[#4B5E58] mb-1">
                    Hari ke-
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={30}
                    required
                    value={dayForm.dayNumber}
                    onChange={(e) =>
                      setDayForm((f) => ({ ...f, dayNumber: Number(e.target.value) || 1 }))
                    }
                    className="w-full px-3 py-2 text-sm border border-[#E5E0D5] rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#4B5E58] mb-1">
                    Tanggal Masehi
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={SCHEMA_LIMITS.itinerary.dateLabelMax}
                    value={dayForm.dateLabel}
                    onChange={(e) => setDayForm((f) => ({ ...f, dateLabel: e.target.value }))}
                    className="w-full px-3 py-2 text-sm border border-[#E5E0D5] rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#4B5E58] mb-1">
                    Tanggal Hijriah
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={SCHEMA_LIMITS.itinerary.hijriLabelMax}
                    value={dayForm.hijriLabel}
                    onChange={(e) => setDayForm((f) => ({ ...f, hijriLabel: e.target.value }))}
                    className="w-full px-3 py-2 text-sm border border-[#E5E0D5] rounded-lg"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[#4B5E58] mb-1">Kota</label>
                  <input
                    type="text"
                    required
                    maxLength={SCHEMA_LIMITS.itinerary.cityMax}
                    value={dayForm.city}
                    onChange={(e) => setDayForm((f) => ({ ...f, city: e.target.value }))}
                    className="w-full px-3 py-2 text-sm border border-[#E5E0D5] rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#4B5E58] mb-1">
                    Judul Agenda
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={SCHEMA_LIMITS.itinerary.titleMax}
                    value={dayForm.title}
                    onChange={(e) => setDayForm((f) => ({ ...f, title: e.target.value }))}
                    className="w-full px-3 py-2 text-sm border border-[#E5E0D5] rounded-lg"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#4B5E58] mb-1">
                  Rangkaian Kegiatan & Ibadah
                </label>
                <textarea
                  rows={3}
                  required
                  maxLength={SCHEMA_LIMITS.itinerary.activitiesMax}
                  value={dayForm.activities}
                  onChange={(e) => setDayForm((f) => ({ ...f, activities: e.target.value }))}
                  className="w-full px-3 py-2 text-sm border border-[#E5E0D5] rounded-lg"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#4B5E58] mb-1">
                  Catatan Hati (Opsional)
                </label>
                <input
                  type="text"
                  maxLength={SCHEMA_LIMITS.itinerary.reflectionMax}
                  value={dayForm.reflection}
                  onChange={(e) => setDayForm((f) => ({ ...f, reflection: e.target.value }))}
                  className="w-full px-3 py-2 text-sm border border-[#E5E0D5] rounded-lg"
                />
              </div>

              <label className="inline-flex items-center gap-2 text-xs cursor-pointer">
                <input
                  type="checkbox"
                  checked={dayForm.isPublished}
                  onChange={(e) =>
                    setDayForm((f) => ({ ...f, isPublished: e.target.checked }))
                  }
                />
                Terbitkan di Website Publik
              </label>

              <div className="flex justify-end gap-3 pt-3 border-t border-[#E5E0D5]">
                <button
                  type="button"
                  onClick={() => setItineraryModalOpen(false)}
                  className="px-4 py-2 text-xs font-medium border border-[#E5E0D5] rounded-lg"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={busyAction}
                  className="px-5 py-2 text-xs font-semibold bg-[#0F3D34] text-white rounded-lg hover:bg-[#0B2823] disabled:opacity-60 cursor-pointer"
                >
                  {busyAction ? 'Menyimpan...' : 'Simpan Jadwal'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ─── MODAL: ADD/EDIT PRAYER ─── */}
      {prayerModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4 overflow-y-auto"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white border border-[#E5E0D5] rounded-2xl max-w-lg w-full p-6 md:p-7 my-auto max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-[#E5E0D5] mb-5">
              <h3 className="font-editorial text-2xl font-semibold text-[#0B2823]">
                {editingPrayerId ? 'Ubah Doa & Ucapan' : 'Tambah Doa & Ucapan'}
              </h3>
              <button
                type="button"
                aria-label="Tutup modal"
                onClick={() => setPrayerModalOpen(false)}
                className="p-1.5 rounded-lg hover:bg-[#FAF8F3]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form
              onSubmit={async (e) => {
                e.preventDefault();
                setBusyAction(true);
                try {
                  await onSavePrayer(prayerForm, editingPrayerId);
                  setPrayerModalOpen(false);
                  notify('success', 'Doa & ucapan berhasil disimpan.');
                } catch (err: unknown) {
                  notify(
                    'error',
                    err instanceof Error ? err.message : 'Gagal menyimpan doa & ucapan.'
                  );
                } finally {
                  setBusyAction(false);
                }
              }}
              className="space-y-4"
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[#4B5E58] mb-1">
                    Nama Pengirim
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={SCHEMA_LIMITS.prayer.senderNameMax}
                    value={prayerForm.senderName}
                    onChange={(e) =>
                      setPrayerForm((f) => ({ ...f, senderName: e.target.value }))
                    }
                    className="w-full px-3 py-2 text-sm border border-[#E5E0D5] rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#4B5E58] mb-1">
                    Hubungan Keluarga / Sahabat
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={SCHEMA_LIMITS.prayer.relationMax}
                    value={prayerForm.relation}
                    onChange={(e) =>
                      setPrayerForm((f) => ({ ...f, relation: e.target.value }))
                    }
                    className="w-full px-3 py-2 text-sm border border-[#E5E0D5] rounded-lg"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#4B5E58] mb-1">
                  Isi Doa & Ucapan
                </label>
                <textarea
                  rows={4}
                  required
                  maxLength={SCHEMA_LIMITS.prayer.messageMax}
                  value={prayerForm.message}
                  onChange={(e) =>
                    setPrayerForm((f) => ({ ...f, message: e.target.value }))
                  }
                  className="w-full px-3 py-2 text-sm border border-[#E5E0D5] rounded-lg"
                />
              </div>

              <label className="inline-flex items-center gap-2 text-xs cursor-pointer">
                <input
                  type="checkbox"
                  checked={prayerForm.isPublished}
                  onChange={(e) =>
                    setPrayerForm((f) => ({ ...f, isPublished: e.target.checked }))
                  }
                />
                Tampilkan di Website Publik
              </label>

              <div className="flex justify-end gap-3 pt-3 border-t border-[#E5E0D5]">
                <button
                  type="button"
                  onClick={() => setPrayerModalOpen(false)}
                  className="px-4 py-2 text-xs font-medium border border-[#E5E0D5] rounded-lg"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={busyAction}
                  className="px-5 py-2 text-xs font-semibold bg-[#0F3D34] text-white rounded-lg hover:bg-[#0B2823] disabled:opacity-60 cursor-pointer"
                >
                  {busyAction ? 'Menyimpan...' : 'Simpan Ucapan'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
