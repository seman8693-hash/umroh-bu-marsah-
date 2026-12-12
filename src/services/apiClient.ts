import type {
  AlbumSettings,
  FamilyPrayer,
  ItineraryDay,
  MemoryItem,
  StoryChapter,
} from '../types';

export interface AlbumBundleResponse {
  settings: AlbumSettings;
  memories: MemoryItem[];
  stories: StoryChapter[];
  itinerary: ItineraryDay[];
  prayers: FamilyPrayer[];
}

export interface AuthStatusResponse {
  hasPasswordConfigured: boolean;
  authenticated: boolean;
}

async function parseJsonOrThrow<T>(res: Response): Promise<T> {
  const contentType = (res.headers.get('content-type') || '').toLowerCase();
  if (!contentType.includes('application/json')) {
    throw new Error('Server API belum aktif pada alamat ini.');
  }
  const data = (await res.json().catch(() => null)) as (T & { error?: string }) | null;
  if (!data || typeof data !== 'object') {
    throw new Error('Respons server tidak valid.');
  }
  if (!res.ok) {
    throw new Error(data.error || 'Terjadi kesalahan pada server.');
  }
  return data;
}

export async function fetchPublicAlbum(): Promise<AlbumBundleResponse> {
  const res = await fetch('/api/album');
  const data = await parseJsonOrThrow<AlbumBundleResponse>(res);
  if (
    !data.settings ||
    !Array.isArray(data.memories) ||
    !Array.isArray(data.stories) ||
    !Array.isArray(data.itinerary) ||
    !Array.isArray(data.prayers)
  ) {
    throw new Error('Struktur data album tidak lengkap.');
  }
  return data;
}

export async function submitPublicPrayer(payload: {
  senderName: string;
  relation: string;
  message: string;
}): Promise<FamilyPrayer> {
  const res = await fetch('/api/prayers', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  return parseJsonOrThrow<FamilyPrayer>(res);
}

export async function fetchAuthStatus(token: string | null): Promise<AuthStatusResponse> {
  const res = await fetch('/api/auth/status', {
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  });
  return parseJsonOrThrow<AuthStatusResponse>(res);
}

export async function setupInitialAdminPassword(password: string): Promise<{ token: string }> {
  const res = await fetch('/api/auth/setup', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ password }),
  });
  return parseJsonOrThrow<{ token: string }>(res);
}

export async function loginAdminWithPassword(password: string): Promise<{ token: string }> {
  const res = await fetch('/api/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ password }),
  });
  return parseJsonOrThrow<{ token: string }>(res);
}

export async function fetchAdminAlbum(token: string): Promise<AlbumBundleResponse> {
  const res = await fetch('/api/admin/album', {
    headers: { Authorization: `Bearer ${token}` },
  });
  return parseJsonOrThrow<AlbumBundleResponse>(res);
}

export async function updateAdminSettings(
  token: string,
  payload: Omit<AlbumSettings, 'id' | 'updatedBy' | 'createdAt' | 'updatedAt'>
): Promise<AlbumSettings> {
  const res = await fetch('/api/admin/settings', {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(payload),
  });
  return parseJsonOrThrow<AlbumSettings>(res);
}

export async function saveAdminMemory(
  token: string,
  payload: Omit<MemoryItem, 'id' | 'authorId' | 'createdAt' | 'updatedAt'>,
  existingId?: string
): Promise<MemoryItem> {
  const res = await fetch(
    existingId ? `/api/admin/memories/${encodeURIComponent(existingId)}` : '/api/admin/memories',
    {
      method: existingId ? 'PUT' : 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(payload),
    }
  );
  return parseJsonOrThrow<MemoryItem>(res);
}

export async function deleteAdminMemory(token: string, id: string): Promise<void> {
  const res = await fetch(`/api/admin/memories/${encodeURIComponent(id)}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${token}` },
  });
  await parseJsonOrThrow<{ ok: boolean }>(res);
}

export async function saveAdminStory(
  token: string,
  payload: Omit<StoryChapter, 'id' | 'authorId' | 'createdAt' | 'updatedAt'>,
  existingId?: string
): Promise<StoryChapter> {
  const res = await fetch(
    existingId ? `/api/admin/stories/${encodeURIComponent(existingId)}` : '/api/admin/stories',
    {
      method: existingId ? 'PUT' : 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(payload),
    }
  );
  return parseJsonOrThrow<StoryChapter>(res);
}

export async function deleteAdminStory(token: string, id: string): Promise<void> {
  const res = await fetch(`/api/admin/stories/${encodeURIComponent(id)}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${token}` },
  });
  await parseJsonOrThrow<{ ok: boolean }>(res);
}

export async function saveAdminItinerary(
  token: string,
  payload: Omit<ItineraryDay, 'id' | 'authorId' | 'createdAt' | 'updatedAt'>,
  existingId?: string
): Promise<ItineraryDay> {
  const res = await fetch(
    existingId ? `/api/admin/itinerary/${encodeURIComponent(existingId)}` : '/api/admin/itinerary',
    {
      method: existingId ? 'PUT' : 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(payload),
    }
  );
  return parseJsonOrThrow<ItineraryDay>(res);
}

export async function deleteAdminItinerary(token: string, id: string): Promise<void> {
  const res = await fetch(`/api/admin/itinerary/${encodeURIComponent(id)}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${token}` },
  });
  await parseJsonOrThrow<{ ok: boolean }>(res);
}

export async function createAdminPrayer(
  token: string,
  payload: { senderName: string; relation: string; message: string; isPublished: boolean }
): Promise<FamilyPrayer> {
  const res = await fetch('/api/admin/prayers', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(payload),
  });
  return parseJsonOrThrow<FamilyPrayer>(res);
}

export async function updateAdminPrayer(
  token: string,
  id: string,
  payload: Partial<Pick<FamilyPrayer, 'senderName' | 'relation' | 'message' | 'isPublished'>>
): Promise<FamilyPrayer> {
  const res = await fetch(`/api/admin/prayers/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(payload),
  });
  return parseJsonOrThrow<FamilyPrayer>(res);
}

export async function toggleAdminPrayerPublish(
  token: string,
  id: string,
  isPublished: boolean
): Promise<void> {
  await updateAdminPrayer(token, id, { isPublished });
}

export async function deleteAdminPrayer(token: string, id: string): Promise<void> {
  const res = await fetch(`/api/admin/prayers/${encodeURIComponent(id)}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${token}` },
  });
  await parseJsonOrThrow<{ ok: boolean }>(res);
}

export async function uploadMediaFile(
  token: string,
  file: File
): Promise<{ url: string; mediaType: 'photo' | 'video' }> {
  const res = await fetch('/api/upload', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': file.type,
    },
    body: file,
  });
  return parseJsonOrThrow<{ url: string; mediaType: 'photo' | 'video' }>(res);
}

export interface AssistantChatMessage {
  role: 'user' | 'model';
  text: string;
}

export async function sendAssistantChat(payload: {
  message: string;
  history: AssistantChatMessage[];
  mode: 'website' | 'dashboard';
  token?: string | null;
}): Promise<{ reply: string }> {
  const res = await fetch('/api/assistant/chat', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(payload.token ? { Authorization: `Bearer ${payload.token}` } : {}),
    },
    body: JSON.stringify({
      message: payload.message,
      history: payload.history,
      mode: payload.mode,
    }),
  });
  return parseJsonOrThrow<{ reply: string }>(res);
}
