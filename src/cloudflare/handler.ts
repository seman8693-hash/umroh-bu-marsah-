import {
  DEFAULT_ALBUM_SETTINGS,
  DEFAULT_ITINERARY,
  DEFAULT_MEMORIES,
  DEFAULT_PRAYERS,
  DEFAULT_STORIES,
} from '../data/defaultAlbumData.ts';
import { MEMORY_LOCATIONS, SCHEMA_LIMITS } from '../types.ts';
import type {
  AlbumSettings,
  FamilyPrayer,
  ItineraryDay,
  MediaType,
  MemoryItem,
  MemoryLocation,
  NarrativeBlock,
  StoryChapter,
} from '../types.ts';

export interface CfKVNamespace {
  get(key: string, type?: 'text'): Promise<string | null>;
  get(key: string, type: 'arrayBuffer'): Promise<ArrayBuffer | null>;
  get<T = unknown>(key: string, type: 'json'): Promise<T | null>;
  put(
    key: string,
    value: string | ArrayBuffer | ArrayBufferView,
    options?: { metadata?: Record<string, unknown> }
  ): Promise<void>;
  getWithMetadata<Metadata = unknown>(
    key: string,
    type: 'arrayBuffer'
  ): Promise<{ value: ArrayBuffer | null; metadata: Metadata | null }>;
}

export interface CfR2ObjectBody {
  body: ReadableStream<Uint8Array>;
  httpMetadata?: { contentType?: string };
}

export interface CfR2Bucket {
  get(key: string): Promise<CfR2ObjectBody | null>;
  put(
    key: string,
    value: ArrayBuffer | ArrayBufferView | ReadableStream<Uint8Array> | string,
    options?: { httpMetadata?: { contentType?: string } }
  ): Promise<unknown>;
}

export interface CfAssetsFetcher {
  fetch(request: Request | string): Promise<Response>;
}

export interface CfEnv {
  ALBUM_KV?: CfKVNamespace;
  ALBUM_MEDIA?: CfR2Bucket;
  ASSETS?: CfAssetsFetcher;
  ADMIN_PASSWORD?: string;
  SESSION_SECRET?: string;
  GEMINI_API_KEY?: string;
  APP_URL?: string;
}

interface AlbumDatabase {
  settings: AlbumSettings;
  memories: MemoryItem[];
  stories: StoryChapter[];
  itinerary: ItineraryDay[];
  prayers: FamilyPrayer[];
}

interface AdminAuthStore {
  salt: string;
  hash: string;
  algorithm: 'pbkdf2-sha256';
  claimedAt: string;
}

const DB_KEY = 'album-db';
const AUTH_KEY = 'admin-auth';
const SECRET_KEY = 'system:session-secret';
const SESSION_TTL_MS = 1000 * 60 * 60 * 12;

const ALLOWED_UPLOAD_MIME: Record<string, string> = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
  'video/mp4': '.mp4',
  'video/webm': '.webm',
  'video/quicktime': '.mov',
};

const EXT_CONTENT_TYPE: Record<string, string> = {
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.mp4': 'video/mp4',
  '.webm': 'video/webm',
  '.mov': 'video/quicktime',
};

const encoder = new TextEncoder();
const decoder = new TextDecoder();

function jsonResponse(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store, no-cache, must-revalidate',
    },
  });
}

function bytesToBase64Url(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function base64UrlToBytes(input: string): Uint8Array {
  const padded = input.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((input.length + 3) % 4);
  const binary = atob(padded);
  const bytes = new Uint8Array(new ArrayBuffer(binary.length));
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function hexToBytes(hex: string): Uint8Array<ArrayBuffer> {
  const len = Math.floor(hex.length / 2);
  const out = new Uint8Array(new ArrayBuffer(len));
  for (let i = 0; i < len; i += 1) {
    out[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}

function timingSafeEqualBytes(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) {
    diff |= a[i] ^ b[i];
  }
  return diff === 0;
}

function resolveKv(env: CfEnv): CfKVNamespace | undefined {
  if (env.ALBUM_KV && typeof env.ALBUM_KV.get === 'function') {
    return env.ALBUM_KV;
  }
  const record = env as Record<string, unknown>;
  for (const [key, val] of Object.entries(record)) {
    if (key === 'ASSETS' || key === 'ALBUM_MEDIA' || !val || typeof val !== 'object') continue;
    const candidate = val as Partial<CfKVNamespace>;
    if (
      typeof candidate.get === 'function' &&
      typeof candidate.put === 'function' &&
      typeof candidate.getWithMetadata === 'function'
    ) {
      return candidate as CfKVNamespace;
    }
  }
  return undefined;
}

function resolveR2(env: CfEnv): CfR2Bucket | undefined {
  if (env.ALBUM_MEDIA && typeof env.ALBUM_MEDIA.get === 'function') {
    return env.ALBUM_MEDIA;
  }
  const record = env as Record<string, unknown>;
  for (const [key, val] of Object.entries(record)) {
    if (key === 'ASSETS' || key === 'ALBUM_KV' || !val || typeof val !== 'object') continue;
    const candidate = val as Partial<CfR2Bucket> & { getWithMetadata?: unknown };
    if (
      typeof candidate.get === 'function' &&
      typeof candidate.put === 'function' &&
      typeof candidate.getWithMetadata !== 'function'
    ) {
      return candidate as CfR2Bucket;
    }
  }
  return undefined;
}

async function getSessionSecret(env: CfEnv): Promise<string> {
  if (env.SESSION_SECRET && env.SESSION_SECRET.trim().length >= 16) {
    return env.SESSION_SECRET.trim();
  }
  const kv = resolveKv(env);
  if (kv) {
    const existing = await kv.get(SECRET_KEY, 'text');
    if (existing && existing.length >= 32) return existing;
    const random = new Uint8Array(32);
    crypto.getRandomValues(random);
    const created = bytesToHex(random);
    await kv.put(SECRET_KEY, created);
    return created;
  }
  return 'fallback-ephemeral-secret-bind-kv-for-persistence';
}

async function signHmac(payload: string, secret: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    'raw',
    encoder.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const sig = await crypto.subtle.sign('HMAC', key, encoder.encode(payload));
  return bytesToBase64Url(new Uint8Array(sig));
}

async function createSessionToken(env: CfEnv): Promise<string> {
  const secret = await getSessionSecret(env);
  const payload = bytesToBase64Url(
    encoder.encode(
      JSON.stringify({
        role: 'admin',
        exp: Date.now() + SESSION_TTL_MS,
        jti: crypto.randomUUID(),
      })
    )
  );
  const sig = await signHmac(payload, secret);
  return `${payload}.${sig}`;
}

async function verifySessionToken(token: string | undefined, env: CfEnv): Promise<boolean> {
  if (!token) return false;
  const parts = token.split('.');
  if (parts.length !== 2) return false;
  const [payload, sig] = parts;
  if (!payload || !sig) return false;
  try {
    const secret = await getSessionSecret(env);
    const expectedSig = await signHmac(payload, secret);
    if (!timingSafeEqualBytes(encoder.encode(sig), encoder.encode(expectedSig))) {
      return false;
    }
    const decoded = JSON.parse(decoder.decode(base64UrlToBytes(payload))) as {
      role?: string;
      exp?: number;
    };
    return decoded.role === 'admin' && typeof decoded.exp === 'number' && decoded.exp > Date.now();
  } catch {
    return false;
  }
}

function extractBearerToken(request: Request): string | undefined {
  const header = request.headers.get('authorization');
  if (!header || !header.startsWith('Bearer ')) return undefined;
  return header.slice('Bearer '.length).trim();
}

async function hashAdminPassword(password: string): Promise<AdminAuthStore> {
  const saltBytes = new Uint8Array(16);
  crypto.getRandomValues(saltBytes);
  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    encoder.encode(password),
    'PBKDF2',
    false,
    ['deriveBits']
  );
  const derived = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', salt: saltBytes, iterations: 100_000, hash: 'SHA-256' },
    keyMaterial,
    256
  );
  return {
    salt: bytesToHex(saltBytes),
    hash: bytesToHex(new Uint8Array(derived)),
    algorithm: 'pbkdf2-sha256',
    claimedAt: new Date().toISOString(),
  };
}

async function verifyPasswordAgainstStore(candidate: string, store: AdminAuthStore): Promise<boolean> {
  const saltBytes = hexToBytes(store.salt);
  const expected = hexToBytes(store.hash);
  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    encoder.encode(candidate),
    'PBKDF2',
    false,
    ['deriveBits']
  );
  const derived = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', salt: saltBytes, iterations: 100_000, hash: 'SHA-256' },
    keyMaterial,
    256
  );
  return timingSafeEqualBytes(new Uint8Array(derived), expected);
}

async function verifyPasswordAgainstEnv(candidate: string, expected: string): Promise<boolean> {
  const a = new Uint8Array(await crypto.subtle.digest('SHA-256', encoder.encode(candidate)));
  const b = new Uint8Array(await crypto.subtle.digest('SHA-256', encoder.encode(expected)));
  return timingSafeEqualBytes(a, b);
}

function buildDefaultDatabase(): AlbumDatabase {
  return {
    settings: { ...DEFAULT_ALBUM_SETTINGS },
    memories: [...DEFAULT_MEMORIES],
    stories: [...DEFAULT_STORIES],
    itinerary: [...DEFAULT_ITINERARY],
    prayers: [...DEFAULT_PRAYERS],
  };
}

async function readDatabase(env: CfEnv): Promise<AlbumDatabase> {
  const kv = resolveKv(env);
  if (!kv) return buildDefaultDatabase();
  const parsed = await kv.get<Partial<AlbumDatabase>>(DB_KEY, 'json');
  if (!parsed) {
    const initial = buildDefaultDatabase();
    await kv.put(DB_KEY, JSON.stringify(initial));
    return initial;
  }
  return {
    settings: {
      ...DEFAULT_ALBUM_SETTINGS,
      ...(parsed.settings || {}),
      narratives: Array.isArray(parsed.settings?.narratives)
        ? parsed.settings.narratives
        : DEFAULT_ALBUM_SETTINGS.narratives,
    },
    memories: Array.isArray(parsed.memories) ? parsed.memories : [...DEFAULT_MEMORIES],
    stories: Array.isArray(parsed.stories) ? parsed.stories : [...DEFAULT_STORIES],
    itinerary: Array.isArray(parsed.itinerary) ? parsed.itinerary : [...DEFAULT_ITINERARY],
    prayers: Array.isArray(parsed.prayers) ? parsed.prayers : [...DEFAULT_PRAYERS],
  };
}

async function writeDatabase(env: CfEnv, db: AlbumDatabase): Promise<void> {
  const kv = resolveKv(env);
  if (!kv) {
    throw new Error('Binding KV "ALBUM_KV" belum ditambahkan di pengaturan Cloudflare.');
  }
  await kv.put(DB_KEY, JSON.stringify(db));
}

function clampStr(val: unknown, max: number): string {
  if (typeof val !== 'string') return '';
  return val.trim().slice(0, max);
}

function sanitizeMediaUrl(val: unknown, max: number): string {
  const raw = clampStr(val, max);
  if (!raw) return '';
  if (
    raw.startsWith('/assets/') ||
    raw.startsWith('/src/assets/') ||
    raw.startsWith('/uploads/') ||
    raw.startsWith('recap://')
  ) {
    return raw;
  }
  try {
    const parsed = new URL(raw);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return raw;
    }
  } catch {
    return '';
  }
  return '';
}

function sanitizeLocation(val: unknown): MemoryLocation {
  if (typeof val === 'string' && (MEMORY_LOCATIONS as string[]).includes(val)) {
    return val as MemoryLocation;
  }
  return 'Madinah';
}

function sanitizeMediaType(val: unknown): MediaType {
  return val === 'video' ? 'video' : 'photo';
}

function sanitizeNarratives(raw: unknown): NarrativeBlock[] {
  if (!Array.isArray(raw)) return [];
  const out: NarrativeBlock[] = [];
  for (const item of raw.slice(0, SCHEMA_LIMITS.albumSettings.maxNarratives)) {
    if (!item || typeof item !== 'object') continue;
    const obj = item as Record<string, unknown>;
    const heading = clampStr(obj.heading, SCHEMA_LIMITS.albumSettings.narrativeHeadingMax);
    const body = clampStr(obj.body, SCHEMA_LIMITS.albumSettings.narrativeBodyMax);
    const eyebrow = clampStr(obj.eyebrow, SCHEMA_LIMITS.albumSettings.subtitleMax);
    if (!heading && !body) continue;
    const id =
      clampStr(obj.id, 60).replace(/[^a-zA-Z0-9_-]/g, '') ||
      `nar-${Date.now()}-${crypto.randomUUID().slice(0, 6)}`;
    out.push({ id, eyebrow, heading, body });
  }
  return out;
}

function getPublicOrigin(request: Request, env: CfEnv): string {
  if (env.APP_URL) return env.APP_URL.replace(/\/$/, '');
  const url = new URL(request.url);
  const proto =
    request.headers.get('x-forwarded-proto')?.split(',')[0]?.trim() ||
    url.protocol.replace(/:$/, '') ||
    'https';
  const host = request.headers.get('x-forwarded-host')?.split(',')[0]?.trim() || url.host;
  return `${proto}://${host}`;
}

async function parseJsonBody(request: Request): Promise<Record<string, unknown> | null> {
  try {
    const data = await request.json();
    if (data && typeof data === 'object') {
      return data as Record<string, unknown>;
    }
    return null;
  } catch {
    return null;
  }
}

export async function handleCloudflareRequest(
  request: Request,
  env: CfEnv
): Promise<Response | null> {
  const url = new URL(request.url);
  const pathname = url.pathname;
  const method = request.method.toUpperCase();
  const kv = resolveKv(env);
  const r2 = resolveR2(env);

  // ─── SEO Endpoints ───
  if (method === 'GET' && pathname === '/robots.txt') {
    const origin = getPublicOrigin(request, env);
    return new Response(
      `User-agent: *\nAllow: /\nDisallow: /api/admin/\n\nUser-agent: Googlebot\nAllow: /\n\nSitemap: ${origin}/sitemap.xml\n`,
      { headers: { 'Content-Type': 'text/plain; charset=utf-8' } }
    );
  }

  if (method === 'GET' && pathname === '/sitemap.xml') {
    const origin = getPublicOrigin(request, env);
    const today = new Date().toISOString().split('T')[0];
    return new Response(
      `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <url>
    <loc>${origin}/</loc>
    <lastmod>${today}</lastmod>
    <changefreq>weekly</changefreq>
    <priority>1.0</priority>
  </url>
</urlset>`,
      { headers: { 'Content-Type': 'application/xml; charset=utf-8' } }
    );
  }

  // ─── Serve Uploaded Media from R2 or KV ───
  if (method === 'GET' && pathname.startsWith('/uploads/')) {
    const filename = pathname.slice('/uploads/'.length);
    if (!/^[a-zA-Z0-9_-]+\.(jpg|jpeg|png|webp|mp4|webm|mov)$/i.test(filename)) {
      return new Response('Not Found', { status: 404 });
    }
    const ext = `.${filename.split('.').pop()?.toLowerCase() || 'jpg'}`;
    const fallbackType = EXT_CONTENT_TYPE[ext] || 'application/octet-stream';

    if (r2) {
      const obj = await r2.get(`uploads/${filename}`);
      if (obj) {
        return new Response(obj.body, {
          headers: {
            'Content-Type': obj.httpMetadata?.contentType || fallbackType,
            'Cache-Control': 'public, max-age=31536000, immutable',
          },
        });
      }
    }

    if (kv) {
      const { value, metadata } = await kv.getWithMetadata<{ contentType?: string }>(
        `upload:${filename}`,
        'arrayBuffer'
      );
      if (value) {
        return new Response(value, {
          headers: {
            'Content-Type': metadata?.contentType || fallbackType,
            'Cache-Control': 'public, max-age=31536000, immutable',
          },
        });
      }
    }

    return new Response('Not Found', { status: 404 });
  }

  // Only intercept /api/* routes below; let static asset handler serve SPA pages/assets
  if (!pathname.startsWith('/api/')) {
    return null;
  }

  if (method === 'GET' && pathname === '/api/health') {
    return jsonResponse({
      ok: true,
      service: 'umroh-ibu-marsah',
      runtime: 'cloudflare',
      kvBound: Boolean(kv),
      r2Bound: Boolean(r2),
      hasAdminPasswordEnv: Boolean((env.ADMIN_PASSWORD || '').trim()),
      hasGeminiKeyEnv: Boolean((env.GEMINI_API_KEY || '').trim()),
    });
  }

  // ─── Public Album & Prayer Routes ───
  if (method === 'GET' && pathname === '/api/album') {
    const db = await readDatabase(env);
    return jsonResponse({
      settings: db.settings,
      memories: db.memories
        .filter((m) => m.isPublished)
        .sort((a, b) => a.dayNumber - b.dayNumber),
      stories: db.stories
        .filter((s) => s.isPublished)
        .sort((a, b) => a.chapterNumber - b.chapterNumber),
      itinerary: db.itinerary
        .filter((d) => d.isPublished)
        .sort((a, b) => a.dayNumber - b.dayNumber),
      prayers: db.prayers.filter((p) => p.isPublished),
    });
  }

  if (method === 'POST' && pathname === '/api/prayers') {
    if (!kv) {
      return jsonResponse(
        { error: 'Binding KV "ALBUM_KV" belum ditambahkan di pengaturan Cloudflare.' },
        503
      );
    }
    const body = await parseJsonBody(request);
    if (!body) return jsonResponse({ error: 'Format data tidak valid.' }, 400);

    const senderName = clampStr(body.senderName, SCHEMA_LIMITS.prayer.senderNameMax);
    const relation = clampStr(body.relation, SCHEMA_LIMITS.prayer.relationMax);
    const message = clampStr(body.message, SCHEMA_LIMITS.prayer.messageMax);

    if (senderName.length < 2 || relation.length < 2 || message.length < 3) {
      return jsonResponse(
        { error: 'Mohon lengkapi nama, hubungan keluarga, dan doa Anda.' },
        400
      );
    }

    const db = await readDatabase(env);
    const nextPrayer: FamilyPrayer = {
      id: `prayer-${Date.now()}-${crypto.randomUUID().slice(0, 6)}`,
      senderName,
      relation,
      message,
      isPublished: true,
      authorId: 'visitor',
      createdAt: new Date().toISOString(),
    };
    db.prayers.unshift(nextPrayer);
    await writeDatabase(env, db);
    return jsonResponse(nextPrayer, 201);
  }

  // ─── Website-Restricted Gemini AI Assistant ───
  if (method === 'POST' && pathname === '/api/assistant/chat') {
    const apiKey = (env.GEMINI_API_KEY || '').trim();
    if (!apiKey) {
      return jsonResponse(
        {
          error:
            'Layanan asisten AI belum aktif karena GEMINI_API_KEY belum ditambahkan di Environment Variables Cloudflare.',
        },
        503
      );
    }

    const body = await parseJsonBody(request);
    if (!body) return jsonResponse({ error: 'Format data tidak valid.' }, 400);

    const userMessage = clampStr(body.message, 1500);
    if (!userMessage) {
      return jsonResponse(
        { error: 'Tuliskan pertanyaan atau permintaan terlebih dahulu.' },
        400
      );
    }

    const token = extractBearerToken(request);
    const isAdminSession = body.mode === 'dashboard' && (await verifySessionToken(token, env));
    const db = await readDatabase(env);

    const visibleMemories = (isAdminSession ? db.memories : db.memories.filter((m) => m.isPublished))
      .slice(0, 40)
      .map(
        (m, idx) =>
          `${idx + 1}. [${m.mediaType === 'video' ? 'Video' : 'Foto'}] ${m.title} | Lokasi: ${m.location} | Hari ke-${m.dayNumber} (${m.capturedDate}) | Catatan: ${m.cameraNote || '-'} | Keterangan: ${m.caption}`
      )
      .join('\n');

    const visibleStories = (isAdminSession ? db.stories : db.stories.filter((s) => s.isPublished))
      .sort((a, b) => a.chapterNumber - b.chapterNumber)
      .slice(0, 20)
      .map(
        (s) =>
          `- Bab ${s.chapterNumber}: ${s.title} (${s.location}, ${s.dayRange})\n  Ringkasan: ${s.excerpt}\n  Isi Lengkap: ${s.content}`
      )
      .join('\n');

    const visibleItinerary = (
      isAdminSession ? db.itinerary : db.itinerary.filter((d) => d.isPublished)
    )
      .sort((a, b) => a.dayNumber - b.dayNumber)
      .map(
        (d) =>
          `- Hari ${d.dayNumber} (${d.dateLabel} / ${d.hijriLabel} | ${d.city}): ${d.title}\n  Kegiatan: ${d.activities}${d.reflection ? `\n  Catatan Hati: ${d.reflection}` : ''}`
      )
      .join('\n');

    const visibleNarratives = (db.settings.narratives || [])
      .map((n, idx) => `${idx + 1}. [${n.eyebrow || 'Narasi'}] ${n.heading}: ${n.body}`)
      .join('\n');

    const visiblePrayers = (isAdminSession ? db.prayers : db.prayers.filter((p) => p.isPublished))
      .slice(0, 30)
      .map((p, idx) => `${idx + 1}. ${p.senderName} (${p.relation}): "${p.message}"`)
      .join('\n');

    const rawHistory = Array.isArray(body.history) ? body.history.slice(-8) : [];
    const contents = rawHistory
      .filter(
        (item): item is { role: string; text: string } =>
          Boolean(item) &&
          typeof item === 'object' &&
          ((item as { role?: unknown }).role === 'user' ||
            (item as { role?: unknown }).role === 'model') &&
          typeof (item as { text?: unknown }).text === 'string'
      )
      .map((item) => ({
        role: item.role === 'model' ? 'model' : 'user',
        parts: [{ text: clampStr(item.text, 1500) }],
      }))
      .filter((item) => item.parts[0].text.length > 0);

    contents.push({
      role: 'user',
      parts: [{ text: userMessage }],
    });

    const systemInstruction = [
      `Kamu adalah Asisten AI khusus untuk website "${db.settings.title}" (${db.settings.departureRange} / ${db.settings.hijriYear}) bersama ${db.settings.travelPartner}.`,
      'ATURAN WAJIB (SANGAT KETAT):',
      '1. Kamu HANYA boleh menjawab pertanyaan, ringkasan, atau bantuan penulisan yang berkaitan langsung dengan ISI dan FITUR di dalam website ini (identitas album, prakata/narasi, galeri foto & video, cerita perjalanan, jadwal 5 hari, buku tamu/doa keluarga, penyelenggara perjalanan PT. Aminin Travel Indonesia, informasi pembuat/jasa website Solution All People by Eman Sulaeman, serta panduan cara memakai website/dashboard album ini).',
      '2. Jika pengguna bertanya hal di LUAR website ini (misalnya: berita dunia, soal matematika/coding, resep masakan, ramalan cuaca, politik, topik umum yang tidak ada di website ini), TOLAK DENGAN SOPAN dan jelaskan bahwa kamu hanya menjawab hal-hal yang ada di dalam website ini.',
      '3. Dilarang keras mengarang fakta, tanggal, nama tempat, atau data baru yang tidak tercantum di data website di bawah ini.',
      isAdminSession
        ? '4. Pengguna saat ini adalah Admin di Dashboard Album. Kamu boleh membantu menyusun draf narasi, prakata, judul, caption foto/video, bab cerita, atau ucapan doa khusus untuk konten website ini berdasarkan data album di bawah.'
        : '4. Pengguna saat ini adalah pengunjung atau keluarga di halaman website publik. Jawab pertanyaan mereka secara hangat, ringkas, akurat berdasarkan isi website, atau bantu merangkai ucapan doa untuk dikirim ke kolom Doa Keluarga di website ini.',
      '\n=== DATA LENGKAP DI DALAM WEBSITE ===',
      `\n[Identitas & Sampul Website]\nBrand/Header: ${db.settings.brandName}\nJudul: ${db.settings.title}\nSubjudul: ${db.settings.subtitle}\nMotto/Tagline: ${db.settings.tagline}\nDeskripsi: ${db.settings.description}\nPeriode Keberangkatan: ${db.settings.departureRange} (${db.settings.hijriYear})\nRute Perjalanan: ${db.settings.routeSummary}`,
      `\n[Judul & Pengantar Tiap Bagian Website]\n- Galeri: ${db.settings.galleryTitle} — ${db.settings.galleryIntro}\n- Cerita: ${db.settings.storyTitle} — ${db.settings.storyIntro}\n- Jadwal: ${db.settings.itineraryTitle} — ${db.settings.itineraryIntro}\n- Doa Keluarga: ${db.settings.prayerTitle} — ${db.settings.prayerIntro}`,
      `\n[Blok Narasi & Prakata]\n${visibleNarratives || 'Belum ada blok narasi.'}`,
      `\n[Penyelenggara Resmi Perjalanan Ibadah]\nNama: ${db.settings.travelPartner.toUpperCase().startsWith('PT') ? db.settings.travelPartner : `PT. ${db.settings.travelPartner}`}\nSlogan: Amanah dalam setiap perjalanan, berkah dalam setiap langkah.\nLayanan: Travel Haji dan Umroh (Paket Umroh Plus Ziarah Thaif, Madinah · Makkah · Thaif).`,
      `\n[Jadwal Perjalanan]\n${visibleItinerary || 'Belum ada jadwal.'}`,
      `\n[Cerita Perjalanan Lengkap]\n${visibleStories || 'Belum ada cerita.'}`,
      `\n[Galeri Foto & Video]\n${visibleMemories || 'Belum ada dokumentasi.'}`,
      `\n[Doa & Ucapan Keluarga di Website]\n${visiblePrayers || 'Belum ada doa tertulis.'}`,
      `\n[Informasi Pembuat & Jasa Website di Footer]\nFooter: ${db.settings.footerNote}\nPembuat / Jasa Pembuatan Website: Solution All People by Eman Sulaeman\nLisensi Pembuatan Website · No. HP: 085694310979\nOptimasi Teknis: SEO High, Terstruktur Schema.org JSON-LD, & Standar Indeks Google (/robots.txt dan /sitemap.xml).`,
    ].join('\n');

    try {
      const upstream = await fetch(
        'https://generativelanguage.googleapis.com/v1beta/models/gemini-4-hydrogen:generateContent',
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-goog-api-key': apiKey,
            'User-Agent': 'aistudio-build',
          },
          body: JSON.stringify({
            systemInstruction: { parts: [{ text: systemInstruction }] },
            contents,
          }),
        }
      );

      if (upstream.status === 400 || upstream.status === 403) {
        return jsonResponse(
          { error: 'Kunci API Gemini belum valid. Periksa GEMINI_API_KEY di Environment Variables Cloudflare.' },
          403
        );
      }
      if (upstream.status === 429) {
        return jsonResponse(
          { error: 'Batas kuota permintaan AI sedang penuh. Tunggu sebentar lalu coba lagi.' },
          429
        );
      }
      if (!upstream.ok) {
        return jsonResponse(
          { error: 'Terjadi gangguan saat memproses jawaban AI. Coba lagi.' },
          502
        );
      }

      const payload = (await upstream.json()) as {
        candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
      };
      const reply = (payload.candidates?.[0]?.content?.parts?.[0]?.text || '').trim();
      if (!reply) {
        return jsonResponse(
          { error: 'Asisten AI tidak mengembalikan jawaban. Silakan coba lagi.' },
          502
        );
      }
      return jsonResponse({ reply });
    } catch {
      return jsonResponse(
        { error: 'Terjadi gangguan saat menghubungi layanan AI. Coba lagi.' },
        502
      );
    }
  }

  // ─── Admin Auth Routes ───
  const envAdminPass = (env.ADMIN_PASSWORD || '').trim();

  if (method === 'GET' && pathname === '/api/auth/status') {
    const token = extractBearerToken(request);
    const storedAuth = kv ? await kv.get<AdminAuthStore>(AUTH_KEY, 'json') : null;
    return jsonResponse({
      hasPasswordConfigured: envAdminPass.length > 0 || storedAuth !== null,
      authenticated: await verifySessionToken(token, env),
    });
  }

  if (method === 'POST' && pathname === '/api/auth/setup') {
    if (!kv) {
      return jsonResponse(
        {
          error:
            'Binding KV "ALBUM_KV" belum terbaca di deployment aktif. Pastikan sudah ditambah di Settings -> Bindings (Production & Preview) lalu klik Retry deployment.',
        },
        503
      );
    }
    const existingAuth = await kv.get<AdminAuthStore>(AUTH_KEY, 'json');
    if (envAdminPass.length > 0 || existingAuth !== null) {
      return jsonResponse({ error: 'Password admin sudah ditetapkan sebelumnya.' }, 403);
    }
    const body = await parseJsonBody(request);
    const password = typeof body?.password === 'string' ? body.password : '';
    if (password.length < 6 || password.length > 128) {
      return jsonResponse(
        { error: 'Password admin harus terdiri dari 6 sampai 128 karakter.' },
        400
      );
    }
    const store = await hashAdminPassword(password);
    await kv.put(AUTH_KEY, JSON.stringify(store));
    const token = await createSessionToken(env);
    return jsonResponse({ token }, 201);
  }

  if (method === 'POST' && pathname === '/api/auth/login') {
    const body = await parseJsonBody(request);
    const password = typeof body?.password === 'string' ? body.password : '';
    if (!password) {
      return jsonResponse({ error: 'Masukkan password admin terlebih dahulu.' }, 400);
    }

    if (envAdminPass.length > 0) {
      if (!(await verifyPasswordAgainstEnv(password, envAdminPass))) {
        return jsonResponse({ error: 'Password admin salah.' }, 401);
      }
      return jsonResponse({ token: await createSessionToken(env) });
    }

    if (!kv) {
      return jsonResponse(
        {
          error:
            'Tambahkan ADMIN_PASSWORD atau binding KV "ALBUM_KV" di pengaturan Cloudflare lalu lakukan deployment ulang.',
        },
        503
      );
    }

    const store = await kv.get<AdminAuthStore>(AUTH_KEY, 'json');
    if (!store) {
      return jsonResponse(
        { error: 'Password admin belum diatur. Silakan buat password admin terlebih dahulu.' },
        400
      );
    }

    if (!(await verifyPasswordAgainstStore(password, store))) {
      return jsonResponse({ error: 'Password admin salah.' }, 401);
    }

    return jsonResponse({ token: await createSessionToken(env) });
  }

  // ─── Protected Admin Routes ───
  const adminToken = extractBearerToken(request);
  if (!(await verifySessionToken(adminToken, env))) {
    return jsonResponse({ error: 'Sesi admin tidak valid atau telah berakhir.' }, 401);
  }

  // Upload photo/video binary to R2 or KV
  if (method === 'POST' && pathname === '/api/upload') {
    const contentType = (request.headers.get('content-type') || '')
      .split(';')[0]
      .trim()
      .toLowerCase();
    const ext = ALLOWED_UPLOAD_MIME[contentType];
    if (!ext) {
      return jsonResponse(
        { error: 'Format file tidak didukung. Gunakan JPG, PNG, WebP, MP4, WebM, atau MOV.' },
        400
      );
    }
    const buf = await request.arrayBuffer();
    if (buf.byteLength === 0 || buf.byteLength > 25 * 1024 * 1024) {
      return jsonResponse({ error: 'File kosong atau melebihi batas 25 MB.' }, 400);
    }

    const filename = `${crypto.randomUUID()}${ext}`;
    if (r2) {
      await r2.put(`uploads/${filename}`, buf, {
        httpMetadata: { contentType },
      });
    } else if (kv) {
      await kv.put(`upload:${filename}`, buf, {
        metadata: { contentType },
      });
    } else {
      return jsonResponse(
        { error: 'Binding KV "ALBUM_KV" atau R2 "ALBUM_MEDIA" belum ditambahkan di Cloudflare.' },
        503
      );
    }

    return jsonResponse({
      url: `/uploads/${filename}`,
      mediaType: contentType.startsWith('video/') ? 'video' : 'photo',
    });
  }

  if (method === 'GET' && pathname === '/api/admin/album') {
    const db = await readDatabase(env);
    return jsonResponse({
      settings: db.settings,
      memories: [...db.memories].sort((a, b) => a.dayNumber - b.dayNumber),
      stories: [...db.stories].sort((a, b) => a.chapterNumber - b.chapterNumber),
      itinerary: [...db.itinerary].sort((a, b) => a.dayNumber - b.dayNumber),
      prayers: db.prayers,
    });
  }

  if (method === 'PUT' && pathname === '/api/admin/settings') {
    const body = await parseJsonBody(request);
    if (!body) return jsonResponse({ error: 'Format data tidak valid.' }, 400);

    const coverUrl = sanitizeMediaUrl(
      body.coverImageUrl,
      SCHEMA_LIMITS.albumSettings.coverImageUrlMax
    );
    if (!coverUrl) {
      return jsonResponse({ error: 'URL gambar sampul tidak valid.' }, 400);
    }

    const db = await readDatabase(env);
    const prev = db.settings;
    const hasField = (key: string) => typeof body[key] === 'string';
    db.settings = {
      id: 'main',
      brandName: hasField('brandName')
        ? clampStr(body.brandName, SCHEMA_LIMITS.albumSettings.brandNameMax) || prev.brandName
        : prev.brandName,
      title: clampStr(body.title, SCHEMA_LIMITS.albumSettings.titleMax) || prev.title,
      subtitle: clampStr(body.subtitle, SCHEMA_LIMITS.albumSettings.subtitleMax) || prev.subtitle,
      tagline: hasField('tagline')
        ? clampStr(body.tagline, SCHEMA_LIMITS.albumSettings.taglineMax)
        : prev.tagline,
      description: hasField('description')
        ? clampStr(body.description, SCHEMA_LIMITS.albumSettings.descriptionMax)
        : prev.description,
      travelPartner:
        clampStr(body.travelPartner, SCHEMA_LIMITS.albumSettings.travelPartnerMax) ||
        prev.travelPartner,
      departureRange:
        clampStr(body.departureRange, SCHEMA_LIMITS.albumSettings.departureRangeMax) ||
        prev.departureRange,
      hijriYear:
        clampStr(body.hijriYear, SCHEMA_LIMITS.albumSettings.hijriYearMax) || prev.hijriYear,
      routeSummary: hasField('routeSummary')
        ? clampStr(body.routeSummary, SCHEMA_LIMITS.albumSettings.routeSummaryMax) ||
          prev.routeSummary
        : prev.routeSummary,
      coverImageUrl: coverUrl,
      heroPrimaryCta: hasField('heroPrimaryCta')
        ? clampStr(body.heroPrimaryCta, SCHEMA_LIMITS.albumSettings.heroPrimaryCtaMax) ||
          prev.heroPrimaryCta
        : prev.heroPrimaryCta,
      heroSecondaryCta: hasField('heroSecondaryCta')
        ? clampStr(body.heroSecondaryCta, SCHEMA_LIMITS.albumSettings.heroSecondaryCtaMax) ||
          prev.heroSecondaryCta
        : prev.heroSecondaryCta,
      galleryEyebrow: hasField('galleryEyebrow')
        ? clampStr(body.galleryEyebrow, SCHEMA_LIMITS.albumSettings.galleryEyebrowMax)
        : prev.galleryEyebrow,
      galleryTitle: hasField('galleryTitle')
        ? clampStr(body.galleryTitle, SCHEMA_LIMITS.albumSettings.galleryTitleMax) ||
          prev.galleryTitle
        : prev.galleryTitle,
      galleryIntro: hasField('galleryIntro')
        ? clampStr(body.galleryIntro, SCHEMA_LIMITS.albumSettings.galleryIntroMax)
        : prev.galleryIntro,
      storyEyebrow: hasField('storyEyebrow')
        ? clampStr(body.storyEyebrow, SCHEMA_LIMITS.albumSettings.storyEyebrowMax)
        : prev.storyEyebrow,
      storyTitle: hasField('storyTitle')
        ? clampStr(body.storyTitle, SCHEMA_LIMITS.albumSettings.storyTitleMax) || prev.storyTitle
        : prev.storyTitle,
      storyIntro: hasField('storyIntro')
        ? clampStr(body.storyIntro, SCHEMA_LIMITS.albumSettings.storyIntroMax)
        : prev.storyIntro,
      itineraryEyebrow: hasField('itineraryEyebrow')
        ? clampStr(body.itineraryEyebrow, SCHEMA_LIMITS.albumSettings.itineraryEyebrowMax)
        : prev.itineraryEyebrow,
      itineraryTitle: hasField('itineraryTitle')
        ? clampStr(body.itineraryTitle, SCHEMA_LIMITS.albumSettings.itineraryTitleMax) ||
          prev.itineraryTitle
        : prev.itineraryTitle,
      itineraryIntro: hasField('itineraryIntro')
        ? clampStr(body.itineraryIntro, SCHEMA_LIMITS.albumSettings.itineraryIntroMax)
        : prev.itineraryIntro,
      prayerEyebrow: hasField('prayerEyebrow')
        ? clampStr(body.prayerEyebrow, SCHEMA_LIMITS.albumSettings.prayerEyebrowMax)
        : prev.prayerEyebrow,
      prayerTitle: hasField('prayerTitle')
        ? clampStr(body.prayerTitle, SCHEMA_LIMITS.albumSettings.prayerTitleMax) ||
          prev.prayerTitle
        : prev.prayerTitle,
      prayerIntro: hasField('prayerIntro')
        ? clampStr(body.prayerIntro, SCHEMA_LIMITS.albumSettings.prayerIntroMax)
        : prev.prayerIntro,
      prayerListTitle: hasField('prayerListTitle')
        ? clampStr(body.prayerListTitle, SCHEMA_LIMITS.albumSettings.prayerListTitleMax) ||
          prev.prayerListTitle
        : prev.prayerListTitle,
      footerNote: hasField('footerNote')
        ? clampStr(body.footerNote, SCHEMA_LIMITS.albumSettings.footerNoteMax) || prev.footerNote
        : prev.footerNote,
      narratives: Array.isArray(body.narratives)
        ? sanitizeNarratives(body.narratives)
        : prev.narratives,
      isPublished: typeof body.isPublished === 'boolean' ? body.isPublished : prev.isPublished,
      updatedBy: 'admin',
      updatedAt: new Date().toISOString(),
    };

    try {
      await writeDatabase(env, db);
      return jsonResponse(db.settings);
    } catch (err) {
      return jsonResponse({ error: (err as Error).message }, 503);
    }
  }

  // ─── Memories CRUD ───
  if (method === 'POST' && pathname === '/api/admin/memories') {
    const body = await parseJsonBody(request);
    if (!body) return jsonResponse({ error: 'Format data tidak valid.' }, 400);

    const title = clampStr(body.title, SCHEMA_LIMITS.memory.titleMax);
    const mediaUrl = sanitizeMediaUrl(body.mediaUrl, SCHEMA_LIMITS.memory.mediaUrlMax);
    const caption = clampStr(body.caption, SCHEMA_LIMITS.memory.captionMax);

    if (title.length < 2 || !mediaUrl || caption.length < 2) {
      return jsonResponse(
        { error: 'Judul, URL/file media, dan keterangan wajib diisi dengan benar.' },
        400
      );
    }

    const db = await readDatabase(env);
    const item: MemoryItem = {
      id: `mem-${Date.now()}-${crypto.randomUUID().slice(0, 6)}`,
      title,
      mediaType: sanitizeMediaType(body.mediaType),
      mediaUrl,
      thumbnailUrl: sanitizeMediaUrl(body.thumbnailUrl, SCHEMA_LIMITS.memory.thumbnailUrlMax),
      location: sanitizeLocation(body.location),
      dayNumber: Math.min(30, Math.max(1, Number(body.dayNumber) || 1)),
      capturedDate:
        clampStr(body.capturedDate, SCHEMA_LIMITS.memory.capturedDateMax) || '8 Des 2026',
      caption,
      cameraNote: clampStr(body.cameraNote, SCHEMA_LIMITS.memory.cameraNoteMax),
      isFeatured: Boolean(body.isFeatured),
      isPublished: Boolean(body.isPublished),
      authorId: 'admin',
      createdAt: new Date().toISOString(),
    };
    db.memories.push(item);
    try {
      await writeDatabase(env, db);
      return jsonResponse(item, 201);
    } catch (err) {
      return jsonResponse({ error: (err as Error).message }, 503);
    }
  }

  if (pathname.startsWith('/api/admin/memories/')) {
    const id = pathname.slice('/api/admin/memories/'.length);
    const db = await readDatabase(env);
    if (method === 'PUT') {
      const idx = db.memories.findIndex((m) => m.id === id);
      if (idx === -1) return jsonResponse({ error: 'Dokumentasi tidak ditemukan.' }, 404);
      const body = await parseJsonBody(request);
      if (!body) return jsonResponse({ error: 'Format data tidak valid.' }, 400);
      const mediaUrl = sanitizeMediaUrl(body.mediaUrl, SCHEMA_LIMITS.memory.mediaUrlMax);
      if (!mediaUrl) return jsonResponse({ error: 'URL media tidak valid.' }, 400);
      db.memories[idx] = {
        ...db.memories[idx],
        title: clampStr(body.title, SCHEMA_LIMITS.memory.titleMax) || db.memories[idx].title,
        mediaType: sanitizeMediaType(body.mediaType),
        mediaUrl,
        thumbnailUrl: sanitizeMediaUrl(body.thumbnailUrl, SCHEMA_LIMITS.memory.thumbnailUrlMax),
        location: sanitizeLocation(body.location),
        dayNumber: Math.min(30, Math.max(1, Number(body.dayNumber) || 1)),
        capturedDate:
          clampStr(body.capturedDate, SCHEMA_LIMITS.memory.capturedDateMax) ||
          db.memories[idx].capturedDate,
        caption: clampStr(body.caption, SCHEMA_LIMITS.memory.captionMax) || db.memories[idx].caption,
        cameraNote: clampStr(body.cameraNote, SCHEMA_LIMITS.memory.cameraNoteMax),
        isFeatured: Boolean(body.isFeatured),
        isPublished: Boolean(body.isPublished),
        updatedAt: new Date().toISOString(),
      };
      try {
        await writeDatabase(env, db);
        return jsonResponse(db.memories[idx]);
      } catch (err) {
        return jsonResponse({ error: (err as Error).message }, 503);
      }
    }
    if (method === 'DELETE') {
      db.memories = db.memories.filter((m) => m.id !== id);
      try {
        await writeDatabase(env, db);
        return jsonResponse({ ok: true });
      } catch (err) {
        return jsonResponse({ error: (err as Error).message }, 503);
      }
    }
  }

  // ─── Stories CRUD ───
  if (method === 'POST' && pathname === '/api/admin/stories') {
    const body = await parseJsonBody(request);
    if (!body) return jsonResponse({ error: 'Format data tidak valid.' }, 400);
    const title = clampStr(body.title, SCHEMA_LIMITS.story.titleMax);
    const coverImageUrl = sanitizeMediaUrl(
      body.coverImageUrl,
      SCHEMA_LIMITS.story.coverImageUrlMax
    );
    const content = clampStr(body.content, SCHEMA_LIMITS.story.contentMax);
    if (title.length < 3 || !coverImageUrl || content.length < 10) {
      return jsonResponse(
        { error: 'Judul, foto ilustrasi, dan isi cerita wajib diisi.' },
        400
      );
    }
    const db = await readDatabase(env);
    const story: StoryChapter = {
      id: `story-${Date.now()}-${crypto.randomUUID().slice(0, 6)}`,
      chapterNumber: Math.min(99, Math.max(1, Number(body.chapterNumber) || 1)),
      title,
      location: clampStr(body.location, SCHEMA_LIMITS.story.locationMax) || 'Madinah',
      dayRange: clampStr(body.dayRange, SCHEMA_LIMITS.story.dayRangeMax) || 'Hari 1',
      excerpt: clampStr(body.excerpt, SCHEMA_LIMITS.story.excerptMax) || content.slice(0, 140),
      content,
      coverImageUrl,
      isPublished: Boolean(body.isPublished),
      authorId: 'admin',
      createdAt: new Date().toISOString(),
    };
    db.stories.push(story);
    try {
      await writeDatabase(env, db);
      return jsonResponse(story, 201);
    } catch (err) {
      return jsonResponse({ error: (err as Error).message }, 503);
    }
  }

  if (pathname.startsWith('/api/admin/stories/')) {
    const id = pathname.slice('/api/admin/stories/'.length);
    const db = await readDatabase(env);
    if (method === 'PUT') {
      const idx = db.stories.findIndex((s) => s.id === id);
      if (idx === -1) return jsonResponse({ error: 'Cerita tidak ditemukan.' }, 404);
      const body = await parseJsonBody(request);
      if (!body) return jsonResponse({ error: 'Format data tidak valid.' }, 400);
      const coverImageUrl = sanitizeMediaUrl(
        body.coverImageUrl,
        SCHEMA_LIMITS.story.coverImageUrlMax
      );
      if (!coverImageUrl) return jsonResponse({ error: 'URL foto ilustrasi tidak valid.' }, 400);
      db.stories[idx] = {
        ...db.stories[idx],
        chapterNumber: Math.min(99, Math.max(1, Number(body.chapterNumber) || 1)),
        title: clampStr(body.title, SCHEMA_LIMITS.story.titleMax) || db.stories[idx].title,
        location:
          clampStr(body.location, SCHEMA_LIMITS.story.locationMax) || db.stories[idx].location,
        dayRange:
          clampStr(body.dayRange, SCHEMA_LIMITS.story.dayRangeMax) || db.stories[idx].dayRange,
        excerpt: clampStr(body.excerpt, SCHEMA_LIMITS.story.excerptMax) || db.stories[idx].excerpt,
        content: clampStr(body.content, SCHEMA_LIMITS.story.contentMax) || db.stories[idx].content,
        coverImageUrl,
        isPublished: Boolean(body.isPublished),
        updatedAt: new Date().toISOString(),
      };
      try {
        await writeDatabase(env, db);
        return jsonResponse(db.stories[idx]);
      } catch (err) {
        return jsonResponse({ error: (err as Error).message }, 503);
      }
    }
    if (method === 'DELETE') {
      db.stories = db.stories.filter((s) => s.id !== id);
      try {
        await writeDatabase(env, db);
        return jsonResponse({ ok: true });
      } catch (err) {
        return jsonResponse({ error: (err as Error).message }, 503);
      }
    }
  }

  // ─── Itinerary CRUD ───
  if (method === 'POST' && pathname === '/api/admin/itinerary') {
    const body = await parseJsonBody(request);
    if (!body) return jsonResponse({ error: 'Format data tidak valid.' }, 400);
    const title = clampStr(body.title, SCHEMA_LIMITS.itinerary.titleMax);
    const activities = clampStr(body.activities, SCHEMA_LIMITS.itinerary.activitiesMax);
    if (title.length < 3 || activities.length < 5) {
      return jsonResponse({ error: 'Judul dan rangkaian kegiatan wajib diisi.' }, 400);
    }
    const db = await readDatabase(env);
    const day: ItineraryDay = {
      id: `day-${Date.now()}-${crypto.randomUUID().slice(0, 6)}`,
      dayNumber: Math.min(30, Math.max(1, Number(body.dayNumber) || 1)),
      dateLabel: clampStr(body.dateLabel, SCHEMA_LIMITS.itinerary.dateLabelMax) || '8 Des 2026',
      hijriLabel: clampStr(body.hijriLabel, SCHEMA_LIMITS.itinerary.hijriLabelMax) || '1448 H',
      city: clampStr(body.city, SCHEMA_LIMITS.itinerary.cityMax) || 'Madinah',
      title,
      activities,
      reflection: clampStr(body.reflection, SCHEMA_LIMITS.itinerary.reflectionMax),
      isPublished: Boolean(body.isPublished),
      authorId: 'admin',
      createdAt: new Date().toISOString(),
    };
    db.itinerary.push(day);
    try {
      await writeDatabase(env, db);
      return jsonResponse(day, 201);
    } catch (err) {
      return jsonResponse({ error: (err as Error).message }, 503);
    }
  }

  if (pathname.startsWith('/api/admin/itinerary/')) {
    const id = pathname.slice('/api/admin/itinerary/'.length);
    const db = await readDatabase(env);
    if (method === 'PUT') {
      const idx = db.itinerary.findIndex((d) => d.id === id);
      if (idx === -1) return jsonResponse({ error: 'Jadwal tidak ditemukan.' }, 404);
      const body = await parseJsonBody(request);
      if (!body) return jsonResponse({ error: 'Format data tidak valid.' }, 400);
      db.itinerary[idx] = {
        ...db.itinerary[idx],
        dayNumber: Math.min(30, Math.max(1, Number(body.dayNumber) || 1)),
        dateLabel:
          clampStr(body.dateLabel, SCHEMA_LIMITS.itinerary.dateLabelMax) ||
          db.itinerary[idx].dateLabel,
        hijriLabel:
          clampStr(body.hijriLabel, SCHEMA_LIMITS.itinerary.hijriLabelMax) ||
          db.itinerary[idx].hijriLabel,
        city: clampStr(body.city, SCHEMA_LIMITS.itinerary.cityMax) || db.itinerary[idx].city,
        title: clampStr(body.title, SCHEMA_LIMITS.itinerary.titleMax) || db.itinerary[idx].title,
        activities:
          clampStr(body.activities, SCHEMA_LIMITS.itinerary.activitiesMax) ||
          db.itinerary[idx].activities,
        reflection: clampStr(body.reflection, SCHEMA_LIMITS.itinerary.reflectionMax),
        isPublished: Boolean(body.isPublished),
        updatedAt: new Date().toISOString(),
      };
      try {
        await writeDatabase(env, db);
        return jsonResponse(db.itinerary[idx]);
      } catch (err) {
        return jsonResponse({ error: (err as Error).message }, 503);
      }
    }
    if (method === 'DELETE') {
      db.itinerary = db.itinerary.filter((d) => d.id !== id);
      try {
        await writeDatabase(env, db);
        return jsonResponse({ ok: true });
      } catch (err) {
        return jsonResponse({ error: (err as Error).message }, 503);
      }
    }
  }

  // ─── Prayers Admin CRUD ───
  if (method === 'POST' && pathname === '/api/admin/prayers') {
    const body = await parseJsonBody(request);
    if (!body) return jsonResponse({ error: 'Format data tidak valid.' }, 400);
    const senderName = clampStr(body.senderName, SCHEMA_LIMITS.prayer.senderNameMax);
    const relation = clampStr(body.relation, SCHEMA_LIMITS.prayer.relationMax);
    const message = clampStr(body.message, SCHEMA_LIMITS.prayer.messageMax);
    if (senderName.length < 2 || relation.length < 2 || message.length < 3) {
      return jsonResponse(
        { error: 'Nama pengirim, hubungan, dan isi doa wajib diisi.' },
        400
      );
    }
    const db = await readDatabase(env);
    const prayer: FamilyPrayer = {
      id: `prayer-${Date.now()}-${crypto.randomUUID().slice(0, 6)}`,
      senderName,
      relation,
      message,
      isPublished: typeof body.isPublished === 'boolean' ? body.isPublished : true,
      authorId: 'admin',
      createdAt: new Date().toISOString(),
    };
    db.prayers.unshift(prayer);
    try {
      await writeDatabase(env, db);
      return jsonResponse(prayer, 201);
    } catch (err) {
      return jsonResponse({ error: (err as Error).message }, 503);
    }
  }

  if (pathname.startsWith('/api/admin/prayers/')) {
    const id = pathname.slice('/api/admin/prayers/'.length);
    const db = await readDatabase(env);
    if (method === 'PATCH') {
      const idx = db.prayers.findIndex((p) => p.id === id);
      if (idx === -1) return jsonResponse({ error: 'Ucapan doa tidak ditemukan.' }, 404);
      const body = await parseJsonBody(request);
      if (!body) return jsonResponse({ error: 'Format data tidak valid.' }, 400);
      if (typeof body.isPublished === 'boolean') db.prayers[idx].isPublished = body.isPublished;
      if (typeof body.senderName === 'string') {
        const next = clampStr(body.senderName, SCHEMA_LIMITS.prayer.senderNameMax);
        if (next.length >= 2) db.prayers[idx].senderName = next;
      }
      if (typeof body.relation === 'string') {
        const next = clampStr(body.relation, SCHEMA_LIMITS.prayer.relationMax);
        if (next.length >= 2) db.prayers[idx].relation = next;
      }
      if (typeof body.message === 'string') {
        const next = clampStr(body.message, SCHEMA_LIMITS.prayer.messageMax);
        if (next.length >= 3) db.prayers[idx].message = next;
      }
      db.prayers[idx].updatedAt = new Date().toISOString();
      try {
        await writeDatabase(env, db);
        return jsonResponse(db.prayers[idx]);
      } catch (err) {
        return jsonResponse({ error: (err as Error).message }, 503);
      }
    }
    if (method === 'DELETE') {
      db.prayers = db.prayers.filter((p) => p.id !== id);
      try {
        await writeDatabase(env, db);
        return jsonResponse({ ok: true });
      } catch (err) {
        return jsonResponse({ error: (err as Error).message }, 503);
      }
    }
  }

  return jsonResponse({ error: 'Endpoint tidak ditemukan.' }, 404);
}
