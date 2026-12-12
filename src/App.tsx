import { useCallback, useEffect, useState } from 'react';
import {
  DEFAULT_ALBUM_SETTINGS,
  DEFAULT_ITINERARY,
  DEFAULT_MEMORIES,
  DEFAULT_PRAYERS,
  DEFAULT_STORIES,
} from './data/defaultAlbumData';
import {
  createAdminPrayer,
  deleteAdminItinerary,
  deleteAdminMemory,
  deleteAdminPrayer,
  deleteAdminStory,
  fetchAdminAlbum,
  fetchAuthStatus,
  fetchPublicAlbum,
  loginAdminWithPassword,
  saveAdminItinerary,
  saveAdminMemory,
  saveAdminStory,
  setupInitialAdminPassword,
  submitPublicPrayer,
  toggleAdminPrayerPublish,
  updateAdminPrayer,
  updateAdminSettings,
  uploadMediaFile,
} from './services/apiClient';
import {
  AlbumSettings,
  FamilyPrayer,
  ItineraryDay,
  MemoryItem,
  StoryChapter,
} from './types';
import { ErrorBoundary } from './components/ErrorBoundary';
import { PublicWebsite } from './components/PublicWebsite';
import { AdminDashboard } from './components/AdminDashboard';
import { AiAssistantSidebar } from './components/AiAssistantSidebar';

export default function App() {
  const [viewMode, setViewMode] = useState<'website' | 'dashboard'>(() =>
    window.location.hash === '#dashboard' ? 'dashboard' : 'website'
  );

  // Admin session token held strictly in React memory (never persisted to localStorage/sessionStorage)
  const [adminToken, setAdminToken] = useState<string | null>(null);
  const [hasPasswordConfigured, setHasPasswordConfigured] = useState(true);
  const [signingIn, setSigningIn] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const [loading, setLoading] = useState(true);
  const [settings, setSettings] = useState<AlbumSettings>(DEFAULT_ALBUM_SETTINGS);
  const [memories, setMemories] = useState<MemoryItem[]>(DEFAULT_MEMORIES);
  const [stories, setStories] = useState<StoryChapter[]>(DEFAULT_STORIES);
  const [itinerary, setItinerary] = useState<ItineraryDay[]>(DEFAULT_ITINERARY);
  const [prayers, setPrayers] = useState<FamilyPrayer[]>(DEFAULT_PRAYERS);

  const isAuthenticated = Boolean(adminToken);

  const refreshAuthAndData = useCallback(async (token: string | null) => {
    setLoading(true);
    try {
      const status = await fetchAuthStatus(token);
      setHasPasswordConfigured(status.hasPasswordConfigured);

      if (token && status.authenticated) {
        const bundle = await fetchAdminAlbum(token);
        setSettings(bundle.settings || DEFAULT_ALBUM_SETTINGS);
        setMemories(Array.isArray(bundle.memories) ? bundle.memories : DEFAULT_MEMORIES);
        setStories(Array.isArray(bundle.stories) ? bundle.stories : DEFAULT_STORIES);
        setItinerary(Array.isArray(bundle.itinerary) ? bundle.itinerary : DEFAULT_ITINERARY);
        setPrayers(Array.isArray(bundle.prayers) ? bundle.prayers : DEFAULT_PRAYERS);
      } else {
        if (token && !status.authenticated) {
          setAdminToken(null);
        }
        const bundle = await fetchPublicAlbum();
        setSettings(bundle.settings || DEFAULT_ALBUM_SETTINGS);
        setMemories(Array.isArray(bundle.memories) ? bundle.memories : DEFAULT_MEMORIES);
        setStories(Array.isArray(bundle.stories) ? bundle.stories : DEFAULT_STORIES);
        setItinerary(Array.isArray(bundle.itinerary) ? bundle.itinerary : DEFAULT_ITINERARY);
        setPrayers(Array.isArray(bundle.prayers) ? bundle.prayers : DEFAULT_PRAYERS);
      }
    } catch {
      // Fallback safely to bundled showcase data if API is temporarily unreachable
      setSettings(DEFAULT_ALBUM_SETTINGS);
      setMemories(DEFAULT_MEMORIES);
      setStories(DEFAULT_STORIES);
      setItinerary(DEFAULT_ITINERARY);
      setPrayers(DEFAULT_PRAYERS);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshAuthAndData(adminToken);
  }, [adminToken, refreshAuthAndData]);

  useEffect(() => {
    const pageUrl = `${window.location.origin}${window.location.pathname}`;
    const fullTitle = `${settings.title} — ${settings.subtitle}`;
    const summary =
      settings.description ||
      `Jelajahi album kenangan ${settings.title} bersama ${settings.travelPartner}.`;
    const imageUrl = settings.coverImageUrl.startsWith('http')
      ? settings.coverImageUrl
      : `${window.location.origin}${settings.coverImageUrl}`;

    document.title = fullTitle;

    const upsertMeta = (attr: 'name' | 'property', key: string, value: string) => {
      let el = document.head.querySelector<HTMLMetaElement>(`meta[${attr}="${key}"]`);
      if (!el) {
        el = document.createElement('meta');
        el.setAttribute(attr, key);
        document.head.appendChild(el);
      }
      el.setAttribute('content', value);
    };

    upsertMeta('name', 'description', summary);
    upsertMeta('property', 'og:title', fullTitle);
    upsertMeta('property', 'og:description', summary);
    upsertMeta('property', 'og:url', pageUrl);
    upsertMeta('property', 'og:site_name', settings.title);
    upsertMeta('property', 'og:image', imageUrl);
    upsertMeta('name', 'twitter:title', fullTitle);
    upsertMeta('name', 'twitter:description', summary);
    upsertMeta('name', 'twitter:image', imageUrl);

    let canonical = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]');
    if (!canonical) {
      canonical = document.createElement('link');
      canonical.setAttribute('rel', 'canonical');
      document.head.appendChild(canonical);
    }
    canonical.setAttribute('href', pageUrl);

    const jsonLd = {
      '@context': 'https://schema.org',
      '@type': 'CollectionPage',
      name: settings.title,
      headline: fullTitle,
      description: summary,
      url: pageUrl,
      image: imageUrl,
      inLanguage: 'id-ID',
      numberOfItems: memories.filter((m) => m.isPublished).length,
      about: {
        '@type': 'Event',
        name: `${settings.title} (${settings.departureRange})`,
        startDate: '2026-12-08',
        endDate: '2026-12-12',
        location: {
          '@type': 'Place',
          name: settings.routeSummary || 'Madinah, Makkah, Thaif',
        },
        organizer: {
          '@type': 'Organization',
          name: settings.travelPartner || 'PT. Aminin Travel Indonesia',
        },
      },
      creator: {
        '@type': 'Organization',
        name: 'Solution All People by Eman Sulaeman',
        founder: {
          '@type': 'Person',
          name: 'Eman Sulaeman',
        },
        telephone: '+62-856-9431-0979',
      },
    };

    let ldScript = document.getElementById('album-structured-data') as HTMLScriptElement | null;
    if (!ldScript) {
      ldScript = document.createElement('script');
      ldScript.id = 'album-structured-data';
      ldScript.type = 'application/ld+json';
      document.head.appendChild(ldScript);
    }
    ldScript.textContent = JSON.stringify(jsonLd);
  }, [settings, memories]);

  const handleOpenDashboard = () => {
    setAuthError(null);
    setViewMode('dashboard');
    window.location.hash = 'dashboard';
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleBackToWebsite = () => {
    setViewMode('website');
    if (window.location.hash === '#dashboard') {
      window.location.hash = '';
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleLogin = async (password: string) => {
    if (signingIn) return;
    setSigningIn(true);
    setAuthError(null);
    try {
      const { token } = await loginAdminWithPassword(password);
      setAdminToken(token);
    } catch (err: unknown) {
      setAuthError(err instanceof Error ? err.message : 'Password admin salah.');
    } finally {
      setSigningIn(false);
    }
  };

  const handleSetupInitialPassword = async (password: string) => {
    if (signingIn) return;
    setSigningIn(true);
    setAuthError(null);
    try {
      const { token } = await setupInitialAdminPassword(password);
      setHasPasswordConfigured(true);
      setAdminToken(token);
    } catch (err: unknown) {
      setAuthError(
        err instanceof Error ? err.message : 'Gagal menyimpan password admin.'
      );
    } finally {
      setSigningIn(false);
    }
  };

  const handleSignOut = () => {
    setAdminToken(null);
    setAuthError(null);
  };

  const handleSubmitPrayer = async (data: {
    senderName: string;
    relation: string;
    message: string;
  }) => {
    await submitPublicPrayer(data);
    await refreshAuthAndData(adminToken);
  };

  return (
    <ErrorBoundary>
      {viewMode === 'website' ? (
        <PublicWebsite
          settings={settings}
          memories={memories.filter((m) => m.isPublished)}
          stories={stories.filter((s) => s.isPublished)}
          itinerary={itinerary.filter((d) => d.isPublished)}
          prayers={prayers.filter((p) => p.isPublished)}
          isAdmin={isAuthenticated}
          loading={loading}
          onOpenDashboard={handleOpenDashboard}
          onSubmitPrayer={handleSubmitPrayer}
        />
      ) : (
        <AdminDashboard
          isAuthenticated={isAuthenticated}
          hasPasswordConfigured={hasPasswordConfigured}
          loading={loading}
          signingIn={signingIn}
          authError={authError}
          settings={settings}
          memories={memories}
          stories={stories}
          itinerary={itinerary}
          prayers={prayers}
          onBackToWebsite={handleBackToWebsite}
          onLogin={handleLogin}
          onSetupInitialPassword={handleSetupInitialPassword}
          onSignOut={handleSignOut}
          onUploadMedia={async (file) => {
            if (!adminToken) throw new Error('Sesi admin tidak valid.');
            return uploadMediaFile(adminToken, file);
          }}
          onSaveSettings={async (data) => {
            if (!adminToken) return;
            await updateAdminSettings(adminToken, data);
            await refreshAuthAndData(adminToken);
          }}
          onSaveMemory={async (data, existingId) => {
            if (!adminToken) return;
            await saveAdminMemory(adminToken, data, existingId);
            await refreshAuthAndData(adminToken);
          }}
          onDeleteMemory={async (id) => {
            if (!adminToken) return;
            await deleteAdminMemory(adminToken, id);
            await refreshAuthAndData(adminToken);
          }}
          onSaveStory={async (data, existingId) => {
            if (!adminToken) return;
            await saveAdminStory(adminToken, data, existingId);
            await refreshAuthAndData(adminToken);
          }}
          onDeleteStory={async (id) => {
            if (!adminToken) return;
            await deleteAdminStory(adminToken, id);
            await refreshAuthAndData(adminToken);
          }}
          onSaveItinerary={async (data, existingId) => {
            if (!adminToken) return;
            await saveAdminItinerary(adminToken, data, existingId);
            await refreshAuthAndData(adminToken);
          }}
          onDeleteItinerary={async (id) => {
            if (!adminToken) return;
            await deleteAdminItinerary(adminToken, id);
            await refreshAuthAndData(adminToken);
          }}
          onSavePrayer={async (data, existingId) => {
            if (!adminToken) return;
            if (existingId) {
              await updateAdminPrayer(adminToken, existingId, data);
            } else {
              await createAdminPrayer(adminToken, data);
            }
            await refreshAuthAndData(adminToken);
          }}
          onTogglePrayerPublish={async (id, nextPublished) => {
            if (!adminToken) return;
            await toggleAdminPrayerPublish(adminToken, id, nextPublished);
            await refreshAuthAndData(adminToken);
          }}
          onDeletePrayer={async (id) => {
            if (!adminToken) return;
            await deleteAdminPrayer(adminToken, id);
            await refreshAuthAndData(adminToken);
          }}
        />
      )}
      <AiAssistantSidebar
        mode={viewMode}
        albumTitle={settings.title}
        adminToken={adminToken}
      />
    </ErrorBoundary>
  );
}
