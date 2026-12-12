import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import type { Request, Response, NextFunction } from 'express';
import { GoogleGenAI } from '@google/genai';
import {
  DEFAULT_ALBUM_SETTINGS,
  DEFAULT_ITINERARY,
  DEFAULT_MEMORIES,
  DEFAULT_PRAYERS,
  DEFAULT_STORIES,
} from './src/data/defaultAlbumData.ts';
import {
  MEMORY_LOCATIONS,
  SCHEMA_LIMITS,
} from './src/types.ts';
import type {
  AlbumSettings,
  FamilyPrayer,
  ItineraryDay,
  MediaType,
  MemoryItem,
  MemoryLocation,
  NarrativeBlock,
  StoryChapter,
} from './src/types.ts';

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
  claimedAt: string;
}

const PORT = 3000;
const DATA_DIR = path.resolve(process.cwd(), 'data');
const UPLOADS_DIR = path.resolve(DATA_DIR, 'uploads');
const DB_PATH = path.resolve(DATA_DIR, 'album-db.json');
const AUTH_PATH = path.resolve(DATA_DIR, 'admin-auth.json');

const SESSION_SECRET =
  process.env.SESSION_SECRET && process.env.SESSION_SECRET.length >= 16
    ? process.env.SESSION_SECRET
    : crypto.randomBytes(32).toString('hex');

const SESSION_TTL_MS = 1000 * 60 * 60 * 12; // 12 hours

const aiClient = process.env.GEMINI_API_KEY
  ? new GoogleGenAI({
      apiKey: process.env.GEMINI_API_KEY,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    })
  : null;

const ALLOWED_UPLOAD_MIME: Record<string, string> = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
  'video/mp4': '.mp4',
  'video/webm': '.webm',
  'video/quicktime': '.mov',
};

function ensureDataDirs(): void {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.mkdirSync(UPLOADS_DIR, { recursive: true });
}

function readDatabase(): AlbumDatabase {
  ensureDataDirs();
  if (!fs.existsSync(DB_PATH)) {
    const initial: AlbumDatabase = {
      settings: { ...DEFAULT_ALBUM_SETTINGS },
      memories: [...DEFAULT_MEMORIES],
      stories: [...DEFAULT_STORIES],
      itinerary: [...DEFAULT_ITINERARY],
      prayers: [...DEFAULT_PRAYERS],
    };
    writeDatabase(initial);
    return initial;
  }
  const raw = fs.readFileSync(DB_PATH, 'utf8');
  const parsed = JSON.parse(raw) as Partial<AlbumDatabase>;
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

function writeDatabase(db: AlbumDatabase): void {
  ensureDataDirs();
  const tmp = `${DB_PATH}.${crypto.randomUUID()}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(db, null, 2), 'utf8');
  fs.renameSync(tmp, DB_PATH);
}

function readAuthStore(): AdminAuthStore | null {
  ensureDataDirs();
  if (!fs.existsSync(AUTH_PATH)) return null;
  try {
    const raw = fs.readFileSync(AUTH_PATH, 'utf8');
    const parsed = JSON.parse(raw) as AdminAuthStore;
    if (parsed && typeof parsed.salt === 'string' && typeof parsed.hash === 'string') {
      return parsed;
    }
    return null;
  } catch {
    return null;
  }
}

function getEnvAdminPassword(): string {
  return (process.env.ADMIN_PASSWORD || '').trim();
}

function hasAdminPasswordConfigured(): boolean {
  if (getEnvAdminPassword().length > 0) return true;
  return readAuthStore() !== null;
}

function verifyPasswordAgainstEnv(candidate: string, expected: string): boolean {
  const a = crypto.createHash('sha256').update(candidate).digest();
  const b = crypto.createHash('sha256').update(expected).digest();
  return crypto.timingSafeEqual(a, b);
}

function hashAdminPassword(password: string): AdminAuthStore {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return {
    salt,
    hash: derived,
    claimedAt: new Date().toISOString(),
  };
}

function verifyPasswordAgainstStore(candidate: string, store: AdminAuthStore): boolean {
  const derived = crypto.scryptSync(candidate, store.salt, 64);
  const expected = Buffer.from(store.hash, 'hex');
  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
}

function createSessionToken(): string {
  const payload = Buffer.from(
    JSON.stringify({
      role: 'admin',
      exp: Date.now() + SESSION_TTL_MS,
      jti: crypto.randomUUID(),
    })
  ).toString('base64url');
  const sig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(payload)
    .digest('base64url');
  return `${payload}.${sig}`;
}

function verifySessionToken(token: string | undefined): boolean {
  if (!token) return false;
  const parts = token.split('.');
  if (parts.length !== 2) return false;
  const [payload, sig] = parts;
  if (!payload || !sig) return false;
  const expectedSig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(payload)
    .digest('base64url');
  const a = Buffer.from(sig);
  const b = Buffer.from(expectedSig);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return false;
  try {
    const decoded = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as {
      role?: string;
      exp?: number;
    };
    return decoded.role === 'admin' && typeof decoded.exp === 'number' && decoded.exp > Date.now();
  } catch {
    return false;
  }
}

function extractBearerToken(req: Request): string | undefined {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) return undefined;
  return header.slice('Bearer '.length).trim();
}

function requireAdmin(req: Request, res: Response, next: NextFunction): void {
  const token = extractBearerToken(req);
  if (!verifySessionToken(token)) {
    res.status(401).json({ error: 'Sesi admin tidak valid atau telah berakhir.' });
    return;
  }
  next();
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

// Simple in-memory rate limit for auth & public prayer writes
const rateMap = new Map<string, { count: number; resetAt: number }>();
function checkRateLimit(key: string, maxRequests: number, windowMs: number): boolean {
  const now = Date.now();
  const entry = rateMap.get(key);
  if (!entry || entry.resetAt <= now) {
    rateMap.set(key, { count: 1, resetAt: now + windowMs });
    return true;
  }
  if (entry.count >= maxRequests) return false;
  entry.count += 1;
  return true;
}

function getClientIp(req: Request): string {
  const cfIp = req.headers['cf-connecting-ip'];
  if (typeof cfIp === 'string' && cfIp.trim()) return cfIp.trim();
  const trueClientIp = req.headers['true-client-ip'];
  if (typeof trueClientIp === 'string' && trueClientIp.trim()) return trueClientIp.trim();
  return req.ip || 'unknown';
}

function getPublicOrigin(req: Request): string {
  if (process.env.APP_URL) return process.env.APP_URL.replace(/\/$/, '');
  let protocol = req.headers['x-forwarded-proto']?.toString().split(',')[0]?.trim() || req.protocol;
  const cfVisitor = req.headers['cf-visitor'];
  if (typeof cfVisitor === 'string') {
    try {
      const parsed = JSON.parse(cfVisitor) as { scheme?: string };
      if (parsed.scheme === 'https' || parsed.scheme === 'http') {
        protocol = parsed.scheme;
      }
    } catch {
      // Ignore malformed CF-Visitor header
    }
  }
  const host =
    req.headers['x-forwarded-host']?.toString().split(',')[0]?.trim() ||
    req.get('host') ||
    `localhost:${PORT}`;
  return `${protocol}://${host}`;
}

async function startServer(): Promise<void> {
  const app = express();
  app.set('trust proxy', true);

  app.use('/api', (_req, res, next) => {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
    next();
  });

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, service: 'umroh-ibu-marsah' });
  });

  // Binary upload route MUST come before express.json() so raw binary buffers work
  app.post(
    '/api/upload',
    requireAdmin,
    express.raw({
      type: Object.keys(ALLOWED_UPLOAD_MIME),
      limit: '25mb',
    }),
    (req, res) => {
      const contentType = (req.headers['content-type'] || '').split(';')[0].trim().toLowerCase();
      const ext = ALLOWED_UPLOAD_MIME[contentType];
      if (!ext) {
        res.status(400).json({ error: 'Format file tidak didukung. Gunakan JPG, PNG, WebP, MP4, WebM, atau MOV.' });
        return;
      }
      if (!Buffer.isBuffer(req.body) || req.body.length === 0) {
        res.status(400).json({ error: 'File kosong atau melebihi batas 25 MB.' });
        return;
      }
      ensureDataDirs();
      const filename = `${crypto.randomUUID()}${ext}`;
      const targetPath = path.resolve(UPLOADS_DIR, filename);
      if (!targetPath.startsWith(UPLOADS_DIR + path.sep)) {
        res.status(400).json({ error: 'Nama file tidak valid.' });
        return;
      }
      fs.writeFileSync(targetPath, req.body);
      res.json({
        url: `/uploads/${filename}`,
        mediaType: contentType.startsWith('video/') ? 'video' : 'photo',
      });
    }
  );

  // Serve uploaded media safely with path confinement
  app.get('/uploads/:filename', (req, res) => {
    const rawName = path.basename(req.params.filename || '');
    if (!/^[a-zA-Z0-9_-]+\.(jpg|jpeg|png|webp|mp4|webm|mov)$/i.test(rawName)) {
      res.status(404).end();
      return;
    }
    const resolved = path.resolve(UPLOADS_DIR, rawName);
    if (!resolved.startsWith(UPLOADS_DIR + path.sep) || !fs.existsSync(resolved)) {
      res.status(404).end();
      return;
    }
    res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
    res.sendFile(resolved);
  });

  app.use(express.json({ limit: '250kb' }));

  // ─── Public Routes ───
  app.get('/api/album', (_req, res) => {
    const db = readDatabase();
    res.json({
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
  });

  app.post('/api/prayers', (req, res) => {
    const ip = getClientIp(req);
    if (!checkRateLimit(`prayer:${ip}`, 10, 10 * 60 * 1000)) {
      res.status(429).json({ error: 'Terlalu banyak kiriman doa dalam waktu singkat. Coba lagi nanti.' });
      return;
    }
    const body = req.body as Record<string, unknown>;
    const senderName = clampStr(body.senderName, SCHEMA_LIMITS.prayer.senderNameMax);
    const relation = clampStr(body.relation, SCHEMA_LIMITS.prayer.relationMax);
    const message = clampStr(body.message, SCHEMA_LIMITS.prayer.messageMax);

    if (senderName.length < 2 || relation.length < 2 || message.length < 3) {
      res.status(400).json({ error: 'Mohon lengkapi nama, hubungan keluarga, dan doa Anda.' });
      return;
    }

    const db = readDatabase();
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
    writeDatabase(db);
    res.status(201).json(nextPrayer);
  });

  // ─── AI Assistant Route (Server-Side Gemini API) ───
  app.post('/api/assistant/chat', async (req, res) => {
    const ip = getClientIp(req);
    if (!checkRateLimit(`ai:${ip}`, 25, 10 * 60 * 1000)) {
      res.status(429).json({
        error: 'Terlalu banyak permintaan asisten dalam waktu singkat. Coba lagi sebentar.',
      });
      return;
    }

    if (!aiClient) {
      res.status(503).json({
        error:
          'Layanan asisten AI belum aktif karena GEMINI_API_KEY belum tersedia di Settings → Secrets.',
      });
      return;
    }

    const body = req.body as Record<string, unknown>;
    const userMessage = clampStr(body.message, 1500);
    if (!userMessage) {
      res.status(400).json({ error: 'Tuliskan pertanyaan atau permintaan terlebih dahulu.' });
      return;
    }

    const token = extractBearerToken(req);
    const isAdminSession = body.mode === 'dashboard' && verifySessionToken(token);

    const db = readDatabase();
    const visibleMemories = (
      isAdminSession ? db.memories : db.memories.filter((m) => m.isPublished)
    )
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
      .map(
        (n, idx) =>
          `${idx + 1}. [${n.eyebrow || 'Narasi'}] ${n.heading}: ${n.body}`
      )
      .join('\n');

    const visiblePrayers = (
      isAdminSession ? db.prayers : db.prayers.filter((p) => p.isPublished)
    )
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
      const response = await aiClient.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents,
        config: {
          systemInstruction,
        },
      });
      const reply = (response.text || '').trim();
      if (!reply) {
        res.status(502).json({ error: 'Asisten AI tidak mengembalikan jawaban. Silakan coba lagi.' });
        return;
      }
      res.json({ reply });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Gagal menghubungi layanan AI.';
      const status =
        typeof (err as { status?: unknown })?.status === 'number'
          ? ((err as { status: number }).status)
          : 500;
      if (status === 400 || status === 403 || msg.includes('API_KEY_INVALID') || msg.includes('PERMISSION_DENIED')) {
        res.status(403).json({
          error: 'Kunci API Gemini belum valid. Periksa GEMINI_API_KEY di panel Settings → Secrets.',
        });
        return;
      }
      if (status === 429 || msg.includes('RESOURCE_EXHAUSTED')) {
        res.status(429).json({
          error: 'Batas kuota permintaan AI sedang penuh. Tunggu sebentar lalu coba lagi.',
        });
        return;
      }
      res.status(502).json({ error: 'Terjadi gangguan saat memproses jawaban AI. Coba lagi.' });
    }
  });

  // ─── Admin Auth Routes (Password Only, No Public Sign-Up) ───
  app.get('/api/auth/status', (req, res) => {
    const token = extractBearerToken(req);
    res.json({
      hasPasswordConfigured: hasAdminPasswordConfigured(),
      authenticated: verifySessionToken(token),
    });
  });

  // One-time atomic first-run setup when ADMIN_PASSWORD env var is unset and no hash exists yet
  app.post('/api/auth/setup', (req, res) => {
    if (getEnvAdminPassword().length > 0 || readAuthStore() !== null) {
      res.status(403).json({ error: 'Password admin sudah ditetapkan sebelumnya.' });
      return;
    }
    const body = req.body as Record<string, unknown>;
    const password = typeof body.password === 'string' ? body.password : '';
    if (password.length < 6 || password.length > 128) {
      res.status(400).json({ error: 'Password admin harus terdiri dari 6 sampai 128 karakter.' });
      return;
    }
    ensureDataDirs();
    const store = hashAdminPassword(password);
    try {
      fs.writeFileSync(AUTH_PATH, JSON.stringify(store, null, 2), { flag: 'wx', encoding: 'utf8' });
    } catch {
      res.status(403).json({ error: 'Password admin sudah ditetapkan sebelumnya.' });
      return;
    }
    const token = createSessionToken();
    res.status(201).json({ token });
  });

  app.post('/api/auth/login', (req, res) => {
    const ip = getClientIp(req);
    if (!checkRateLimit(`login:${ip}`, 15, 10 * 60 * 1000)) {
      res.status(429).json({ error: 'Terlalu banyak percobaan login. Tunggu 10 menit lalu coba lagi.' });
      return;
    }
    const body = req.body as Record<string, unknown>;
    const password = typeof body.password === 'string' ? body.password : '';
    if (!password) {
      res.status(400).json({ error: 'Masukkan password admin terlebih dahulu.' });
      return;
    }

    const envPass = getEnvAdminPassword();
    if (envPass.length > 0) {
      if (!verifyPasswordAgainstEnv(password, envPass)) {
        res.status(401).json({ error: 'Password admin salah.' });
        return;
      }
      res.json({ token: createSessionToken() });
      return;
    }

    const store = readAuthStore();
    if (!store) {
      res.status(400).json({ error: 'Password admin belum diatur. Silakan buat password admin terlebih dahulu.' });
      return;
    }

    if (!verifyPasswordAgainstStore(password, store)) {
      res.status(401).json({ error: 'Password admin salah.' });
      return;
    }

    res.json({ token: createSessionToken() });
  });

  // ─── Protected Admin CRUD Routes ───
  app.get('/api/admin/album', requireAdmin, (_req, res) => {
    const db = readDatabase();
    res.json({
      settings: db.settings,
      memories: [...db.memories].sort((a, b) => a.dayNumber - b.dayNumber),
      stories: [...db.stories].sort((a, b) => a.chapterNumber - b.chapterNumber),
      itinerary: [...db.itinerary].sort((a, b) => a.dayNumber - b.dayNumber),
      prayers: db.prayers,
    });
  });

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

  app.put('/api/admin/settings', requireAdmin, (req, res) => {
    const body = req.body as Record<string, unknown>;
    const coverUrl = sanitizeMediaUrl(
      body.coverImageUrl,
      SCHEMA_LIMITS.albumSettings.coverImageUrlMax
    );
    if (!coverUrl) {
      res.status(400).json({ error: 'URL gambar sampul tidak valid.' });
      return;
    }
    const db = readDatabase();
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
    writeDatabase(db);
    res.json(db.settings);
  });

  app.post('/api/admin/memories', requireAdmin, (req, res) => {
    const body = req.body as Record<string, unknown>;
    const title = clampStr(body.title, SCHEMA_LIMITS.memory.titleMax);
    const mediaUrl = sanitizeMediaUrl(body.mediaUrl, SCHEMA_LIMITS.memory.mediaUrlMax);
    const caption = clampStr(body.caption, SCHEMA_LIMITS.memory.captionMax);

    if (title.length < 2 || !mediaUrl || caption.length < 2) {
      res.status(400).json({ error: 'Judul, URL/file media, dan keterangan wajib diisi dengan benar.' });
      return;
    }

    const db = readDatabase();
    const item: MemoryItem = {
      id: `mem-${Date.now()}-${crypto.randomUUID().slice(0, 6)}`,
      title,
      mediaType: sanitizeMediaType(body.mediaType),
      mediaUrl,
      thumbnailUrl: sanitizeMediaUrl(body.thumbnailUrl, SCHEMA_LIMITS.memory.thumbnailUrlMax),
      location: sanitizeLocation(body.location),
      dayNumber: Math.min(30, Math.max(1, Number(body.dayNumber) || 1)),
      capturedDate: clampStr(body.capturedDate, SCHEMA_LIMITS.memory.capturedDateMax) || '8 Des 2026',
      caption,
      cameraNote: clampStr(body.cameraNote, SCHEMA_LIMITS.memory.cameraNoteMax),
      isFeatured: Boolean(body.isFeatured),
      isPublished: Boolean(body.isPublished),
      authorId: 'admin',
      createdAt: new Date().toISOString(),
    };
    db.memories.push(item);
    writeDatabase(db);
    res.status(201).json(item);
  });

  app.put('/api/admin/memories/:id', requireAdmin, (req, res) => {
    const id = req.params.id;
    const body = req.body as Record<string, unknown>;
    const db = readDatabase();
    const idx = db.memories.findIndex((m) => m.id === id);
    if (idx === -1) {
      res.status(404).json({ error: 'Dokumentasi tidak ditemukan.' });
      return;
    }
    const mediaUrl = sanitizeMediaUrl(body.mediaUrl, SCHEMA_LIMITS.memory.mediaUrlMax);
    if (!mediaUrl) {
      res.status(400).json({ error: 'URL media tidak valid.' });
      return;
    }
    db.memories[idx] = {
      ...db.memories[idx],
      title: clampStr(body.title, SCHEMA_LIMITS.memory.titleMax) || db.memories[idx].title,
      mediaType: sanitizeMediaType(body.mediaType),
      mediaUrl,
      thumbnailUrl: sanitizeMediaUrl(body.thumbnailUrl, SCHEMA_LIMITS.memory.thumbnailUrlMax),
      location: sanitizeLocation(body.location),
      dayNumber: Math.min(30, Math.max(1, Number(body.dayNumber) || 1)),
      capturedDate: clampStr(body.capturedDate, SCHEMA_LIMITS.memory.capturedDateMax) || db.memories[idx].capturedDate,
      caption: clampStr(body.caption, SCHEMA_LIMITS.memory.captionMax) || db.memories[idx].caption,
      cameraNote: clampStr(body.cameraNote, SCHEMA_LIMITS.memory.cameraNoteMax),
      isFeatured: Boolean(body.isFeatured),
      isPublished: Boolean(body.isPublished),
      updatedAt: new Date().toISOString(),
    };
    writeDatabase(db);
    res.json(db.memories[idx]);
  });

  app.delete('/api/admin/memories/:id', requireAdmin, (req, res) => {
    const db = readDatabase();
    db.memories = db.memories.filter((m) => m.id !== req.params.id);
    writeDatabase(db);
    res.json({ ok: true });
  });

  app.post('/api/admin/stories', requireAdmin, (req, res) => {
    const body = req.body as Record<string, unknown>;
    const title = clampStr(body.title, SCHEMA_LIMITS.story.titleMax);
    const coverImageUrl = sanitizeMediaUrl(body.coverImageUrl, SCHEMA_LIMITS.story.coverImageUrlMax);
    const content = clampStr(body.content, SCHEMA_LIMITS.story.contentMax);
    if (title.length < 3 || !coverImageUrl || content.length < 10) {
      res.status(400).json({ error: 'Judul, foto ilustrasi, dan isi cerita wajib diisi.' });
      return;
    }
    const db = readDatabase();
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
    writeDatabase(db);
    res.status(201).json(story);
  });

  app.put('/api/admin/stories/:id', requireAdmin, (req, res) => {
    const db = readDatabase();
    const idx = db.stories.findIndex((s) => s.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'Cerita tidak ditemukan.' });
      return;
    }
    const body = req.body as Record<string, unknown>;
    const coverImageUrl = sanitizeMediaUrl(body.coverImageUrl, SCHEMA_LIMITS.story.coverImageUrlMax);
    if (!coverImageUrl) {
      res.status(400).json({ error: 'URL foto ilustrasi tidak valid.' });
      return;
    }
    db.stories[idx] = {
      ...db.stories[idx],
      chapterNumber: Math.min(99, Math.max(1, Number(body.chapterNumber) || 1)),
      title: clampStr(body.title, SCHEMA_LIMITS.story.titleMax) || db.stories[idx].title,
      location: clampStr(body.location, SCHEMA_LIMITS.story.locationMax) || db.stories[idx].location,
      dayRange: clampStr(body.dayRange, SCHEMA_LIMITS.story.dayRangeMax) || db.stories[idx].dayRange,
      excerpt: clampStr(body.excerpt, SCHEMA_LIMITS.story.excerptMax) || db.stories[idx].excerpt,
      content: clampStr(body.content, SCHEMA_LIMITS.story.contentMax) || db.stories[idx].content,
      coverImageUrl,
      isPublished: Boolean(body.isPublished),
      updatedAt: new Date().toISOString(),
    };
    writeDatabase(db);
    res.json(db.stories[idx]);
  });

  app.delete('/api/admin/stories/:id', requireAdmin, (req, res) => {
    const db = readDatabase();
    db.stories = db.stories.filter((s) => s.id !== req.params.id);
    writeDatabase(db);
    res.json({ ok: true });
  });

  app.post('/api/admin/itinerary', requireAdmin, (req, res) => {
    const body = req.body as Record<string, unknown>;
    const title = clampStr(body.title, SCHEMA_LIMITS.itinerary.titleMax);
    const activities = clampStr(body.activities, SCHEMA_LIMITS.itinerary.activitiesMax);
    if (title.length < 3 || activities.length < 5) {
      res.status(400).json({ error: 'Judul agenda dan rangkaian kegiatan wajib diisi.' });
      return;
    }
    const db = readDatabase();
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
    writeDatabase(db);
    res.status(201).json(day);
  });

  app.put('/api/admin/itinerary/:id', requireAdmin, (req, res) => {
    const db = readDatabase();
    const idx = db.itinerary.findIndex((d) => d.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'Jadwal tidak ditemukan.' });
      return;
    }
    const body = req.body as Record<string, unknown>;
    db.itinerary[idx] = {
      ...db.itinerary[idx],
      dayNumber: Math.min(30, Math.max(1, Number(body.dayNumber) || 1)),
      dateLabel: clampStr(body.dateLabel, SCHEMA_LIMITS.itinerary.dateLabelMax) || db.itinerary[idx].dateLabel,
      hijriLabel: clampStr(body.hijriLabel, SCHEMA_LIMITS.itinerary.hijriLabelMax) || db.itinerary[idx].hijriLabel,
      city: clampStr(body.city, SCHEMA_LIMITS.itinerary.cityMax) || db.itinerary[idx].city,
      title: clampStr(body.title, SCHEMA_LIMITS.itinerary.titleMax) || db.itinerary[idx].title,
      activities: clampStr(body.activities, SCHEMA_LIMITS.itinerary.activitiesMax) || db.itinerary[idx].activities,
      reflection: clampStr(body.reflection, SCHEMA_LIMITS.itinerary.reflectionMax),
      isPublished: Boolean(body.isPublished),
      updatedAt: new Date().toISOString(),
    };
    writeDatabase(db);
    res.json(db.itinerary[idx]);
  });

  app.delete('/api/admin/itinerary/:id', requireAdmin, (req, res) => {
    const db = readDatabase();
    db.itinerary = db.itinerary.filter((d) => d.id !== req.params.id);
    writeDatabase(db);
    res.json({ ok: true });
  });

  app.post('/api/admin/prayers', requireAdmin, (req, res) => {
    const body = req.body as Record<string, unknown>;
    const senderName = clampStr(body.senderName, SCHEMA_LIMITS.prayer.senderNameMax);
    const relation = clampStr(body.relation, SCHEMA_LIMITS.prayer.relationMax);
    const message = clampStr(body.message, SCHEMA_LIMITS.prayer.messageMax);
    if (senderName.length < 2 || relation.length < 2 || message.length < 3) {
      res.status(400).json({ error: 'Nama pengirim, hubungan, dan isi doa wajib diisi.' });
      return;
    }
    const db = readDatabase();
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
    writeDatabase(db);
    res.status(201).json(prayer);
  });

  app.patch('/api/admin/prayers/:id', requireAdmin, (req, res) => {
    const db = readDatabase();
    const idx = db.prayers.findIndex((p) => p.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'Ucapan doa tidak ditemukan.' });
      return;
    }
    const body = req.body as Record<string, unknown>;
    if (typeof body.isPublished === 'boolean') {
      db.prayers[idx].isPublished = body.isPublished;
    }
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
    writeDatabase(db);
    res.json(db.prayers[idx]);
  });

  app.delete('/api/admin/prayers/:id', requireAdmin, (req, res) => {
    const db = readDatabase();
    db.prayers = db.prayers.filter((p) => p.id !== req.params.id);
    writeDatabase(db);
    res.json({ ok: true });
  });

  // ─── SEO Crawl Endpoints (robots.txt & sitemap.xml) ───
  app.get('/robots.txt', (req, res) => {
    const origin = getPublicOrigin(req);
    res.type('text/plain; charset=utf-8');
    res.send(
      `User-agent: *\nAllow: /\nDisallow: /api/admin/\n\nUser-agent: Googlebot\nAllow: /\n\nSitemap: ${origin}/sitemap.xml\n`
    );
  });

  app.get('/sitemap.xml', (req, res) => {
    const origin = getPublicOrigin(req);
    const today = new Date().toISOString().split('T')[0];
    res.type('application/xml; charset=utf-8');
    res.send(`<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <url>
    <loc>${origin}/</loc>
    <lastmod>${today}</lastmod>
    <changefreq>weekly</changefreq>
    <priority>1.0</priority>
  </url>
</urlset>`);
  });

  // ─── Vite Dev Middleware or Static Production Build ───
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.resolve(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Umroh Ibu Marsah server listening on http://0.0.0.0:${PORT}`);
  });
}

void startServer();
