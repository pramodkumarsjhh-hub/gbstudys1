interface KVLike {
  get(key: string, type?: 'text' | 'json'): Promise<any>;
  put(key: string, value: string): Promise<void>;
}

interface Env {
  GB_STUDY_KV?: KVLike;
  ADMIN_EMAIL?: string;
  ADMIN_PASSWORD?: string;
  SESSION_SECRET?: string;
  ASSETS?: { fetch(req: Request): Promise<Response> };
}

interface AppItem {
  id: string;
  name: string;
  label: string;
  description: string;
  logo_url: string | null;
  app_url: string | null;
  app_url_2: string | null;
  app_url_3: string | null;
  app_url_4: string | null;
  tone: string;
  ring_color?: string | null;
  open_in_new_tab?: boolean;
  sort_order: number;
  vip_text: string;
  open_text: string;
  is_active: boolean;
  created_at: string;
}

interface SliderPhoto {
  id: string;
  image_data: string;
  sort_order: number;
  created_at: string;
}

interface AdminMessage {
  id: string;
  title: string;
  body: string;
  likes: number;
  is_permanent?: boolean;
  created_at: string;
  updated_at: string;
}

interface AnalyticsRecord {
  totalVisits: number;
  uniqueBaseCount: number;
  recentVisitorHashes: string[];
  todayDate: string;
  todayVisitorHashes: string[];
}

interface TelegramStats {
  subscribers: number | null;
  formatted: string | null;
  isLive: boolean;
  username: string | null;
}

interface DatabaseState {
  apps: AppItem[];
  linkCounters: Record<string, [number, number, number, number]>;
  sliderPhotos: SliderPhoto[];
  socialLinks: Record<'telegram' | 'youtube' | 'whatsapp' | 'instagram' | 'apk', string>;
  telegramSubscribers?: string;
  siteBranding: { header_title: string; updated_at: string };
  messages: AdminMessage[];
  adminAuth: { email: string; salt: string; passwordHash: string } | null;
}

const DB_KEY = 'gb_study_db_v1';
const MSG_LIKES_KEY = 'gb_study_msg_likes_v1';
const ANALYTICS_KEY = 'gb_study_analytics_v1';
const CACHE_KEY = 'https://cache.gbstudy.internal/public-bootstrap-v1';
const EDGE_DB_CACHE_URL = 'https://cache.gbstudy.internal/edge-db-state-v1';
const EDGE_LIKES_CACHE_URL = 'https://cache.gbstudy.internal/edge-likes-state-v1';

interface EdgeMessageLikesStore {
  baseCounts: Record<string, number>;
  voters: Record<string, string[]>;
}

interface EdgeEmbedPolicy {
  xfo: string | null;
  csp: string | null;
}

function fnv1aHash(str: string): string {
  let h = 0x811c9dc5;
  const step = str.length > 2048 ? Math.floor(str.length / 512) : 1;
  for (let i = 0; i < str.length; i += step) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return `${(h >>> 0).toString(16)}_${str.length.toString(36)}`;
}

function decodeDataImageUrl(value: string | null | undefined): { contentType: string; bytes: ArrayBuffer } | null {
  if (!value || !value.startsWith('data:image/')) return null;
  const commaIdx = value.indexOf(',');
  if (commaIdx < 0) return null;
  const header = value.slice(5, commaIdx);
  const semiIdx = header.indexOf(';');
  const contentType = semiIdx >= 0 ? header.slice(0, semiIdx) : header;
  if (!contentType.startsWith('image/')) return null;
  try {
    const bin = atob(value.slice(commaIdx + 1));
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) {
      bytes[i] = bin.charCodeAt(i);
    }
    return { contentType, bytes: bytes.buffer };
  } catch {
    return null;
  }
}

function toPublicApp(app: AppItem): AppItem {
  if (app.logo_url && app.logo_url.startsWith('data:image/')) {
    return {
      ...app,
      logo_url: `/api/public/media/app/${encodeURIComponent(app.id)}?v=${fnv1aHash(app.logo_url)}`,
    };
  }
  return app;
}

function toPublicSlide(slide: SliderPhoto): SliderPhoto {
  if (slide.image_data && slide.image_data.startsWith('data:image/')) {
    return {
      ...slide,
      image_data: `/api/public/media/slide/${encodeURIComponent(slide.id)}?v=${fnv1aHash(slide.image_data)}`,
    };
  }
  return slide;
}

function getIstDateKey(): string {
  return new Date(Date.now() + 5.5 * 3600_000).toISOString().slice(0, 10);
}

function createDefaultAnalytics(seed?: Partial<AnalyticsRecord>): AnalyticsRecord {
  const today = getIstDateKey();
  const sameDay = seed?.todayDate === today;
  return {
    totalVisits: typeof seed?.totalVisits === 'number' ? seed.totalVisits : 0,
    uniqueBaseCount: typeof seed?.uniqueBaseCount === 'number' ? seed.uniqueBaseCount : 0,
    recentVisitorHashes: Array.isArray(seed?.recentVisitorHashes) ? seed.recentVisitorHashes : [],
    todayDate: today,
    todayVisitorHashes:
      sameDay && Array.isArray(seed?.todayVisitorHashes) ? seed.todayVisitorHashes : [],
  };
}

const PERMANENT_MESSAGE_ID = 'gb-study-permanent-dear-students';
const PERMANENT_MESSAGE_DEFAULT: AdminMessage = {
  id: PERMANENT_MESSAGE_ID,
  title: '❤️ 𝐃𝐄𝐀𝐑 𝐒𝐓𝐔𝐃𝐄𝐍𝐓𝐒',
  body: [
    '╔═══『 ❤️ 𝐃𝐄𝐀𝐑 𝐒𝐓𝐔𝐃𝐄𝐍𝐓𝐒 』═══╗',
    '',
    'हम जानते हैं... हर किसी के पास महंगे कोर्स खरीदने के पैसे नहीं होते, लेकिन हर किसी की आँखों में एक बड़ा सपना जरूर होता है। 🥺',
    '',
    '**हमारी कोशिश सिर्फ एक वेबसाइट बनाने की नहीं, बल्कि उन सपनों को उड़ान देने की है, जो पैसों की कमी के कारण अधूरे रह जाते हैं।** ❤️',
    '',
    'अगर इस वेबसाइट से आपकी पढ़ाई में थोड़ी भी मदद मिली हो, तो जाते-जाते एक ❤️ LIKE जरूर कर देना और अपने दोस्तों के साथ Telegram पर SHARE करना।',
    '',
    'हो सकता है आपका एक SHARE किसी ऐसे विद्यार्थी की जिंदगी बदल दे, जिसके पास पढ़ने के लिए संसाधन नहीं हैं।',
    '',
    '**आपका सपना, हमारी मेहनत। आपका साथ, हमारी ताकत।** ❤️',
    '',
    '╚═══『 𝐆𝐁 𝐒𝐓𝐔𝐃𝐘 』═══╝',
    '',
    '*गरीब का बच्चा भी अब बड़े सपने देखेगा... और उन्हें पूरा भी करेगा।* ❤️',
  ].join('\n'),
  likes: 0,
  is_permanent: true,
  created_at: '2026-01-01T00:00:00.000Z',
  updated_at: '2026-01-01T00:00:00.000Z',
};

function ensurePermanentMessages(list: AdminMessage[]): AdminMessage[] {
  const existing = list.find((m) => m.id === PERMANENT_MESSAGE_ID);
  const pinned: AdminMessage = {
    ...PERMANENT_MESSAGE_DEFAULT,
    likes: typeof existing?.likes === 'number' ? existing.likes : 0,
  };
  return [pinned, ...list.filter((m) => m.id !== PERMANENT_MESSAGE_ID)];
}

function createDefaultState(seed?: Partial<DatabaseState>): DatabaseState {
  const now = new Date().toISOString();
  return {
    apps: Array.isArray(seed?.apps) ? seed.apps : [],
    linkCounters: seed?.linkCounters ?? {},
    sliderPhotos: Array.isArray(seed?.sliderPhotos) ? seed.sliderPhotos : [],
    socialLinks: {
      telegram: seed?.socialLinks?.telegram ?? 'https://t.me/gbstudy',
      youtube: seed?.socialLinks?.youtube ?? 'https://youtube.com/@gbstudy',
      whatsapp: seed?.socialLinks?.whatsapp ?? 'https://whatsapp.com/',
      instagram: seed?.socialLinks?.instagram ?? 'https://instagram.com/gbstudy',
      apk: seed?.socialLinks?.apk ?? '',
    },
    telegramSubscribers: typeof seed?.telegramSubscribers === 'string' ? seed.telegramSubscribers.trim() : '',
    siteBranding: seed?.siteBranding ?? { header_title: '𝐆𝐁 𝐒𝐓𝐔𝐃𝐘', updated_at: now },
    messages: ensurePermanentMessages(Array.isArray(seed?.messages) ? seed.messages : []),
    adminAuth: seed?.adminAuth ?? null,
  };
}

function sortMessagesNewest(messages: AdminMessage[]): AdminMessage[] {
  return [...messages].sort((a, b) => {
    const pinDiff = (b.is_permanent ? 1 : 0) - (a.is_permanent ? 1 : 0);
    if (pinDiff !== 0) return pinDiff;
    return b.created_at.localeCompare(a.created_at);
  });
}

let isolateCache: { state: DatabaseState; fetchedAt: number } | null = null;
const ISOLATE_CACHE_TTL_MS = 1500;

async function readEdgeCacheJson<T>(url: string): Promise<T | null> {
  try {
    const cache = (caches as unknown as { default?: Cache })?.default;
    if (!cache) return null;
    const match = await cache.match(new Request(url));
    if (!match) return null;
    return (await match.json()) as T;
  } catch {
    return null;
  }
}

async function writeEdgeCacheJson(url: string, data: unknown): Promise<void> {
  try {
    const cache = (caches as unknown as { default?: Cache })?.default;
    if (!cache) return;
    await cache.put(
      new Request(url),
      new Response(JSON.stringify(data), {
        status: 200,
        headers: {
          'content-type': 'application/json; charset=utf-8',
          'cache-control': 'public, max-age=31536000',
        },
      }),
    );
  } catch {
    // ignore edge cache write errors
  }
}

async function readDb(env: Env, origin: string): Promise<DatabaseState> {
  if (isolateCache) {
    if (!env.GB_STUDY_KV || Date.now() - isolateCache.fetchedAt < ISOLATE_CACHE_TTL_MS) {
      return isolateCache.state;
    }
  }

  if (env.GB_STUDY_KV) {
    try {
      const raw = await env.GB_STUDY_KV.get(DB_KEY, 'json');
      if (raw && typeof raw === 'object') {
        const state = createDefaultState(raw as Partial<DatabaseState>);
        isolateCache = { state, fetchedAt: Date.now() };
        return state;
      }
      const backupRaw = await env.GB_STUDY_KV.get('gb_study_db_backup_v1', 'json');
      if (backupRaw && typeof backupRaw === 'object') {
        const healed = createDefaultState(backupRaw as Partial<DatabaseState>);
        try {
          await env.GB_STUDY_KV.put(DB_KEY, JSON.stringify(healed));
        } catch {
          // ignore heal write error if quota exhausted
        }
        isolateCache = { state: healed, fetchedAt: Date.now() };
        return healed;
      }
    } catch {
      if (isolateCache) return isolateCache.state;
    }
  } else {
    const cachedEdgeState = await readEdgeCacheJson<Partial<DatabaseState>>(EDGE_DB_CACHE_URL);
    if (cachedEdgeState && typeof cachedEdgeState === 'object') {
      const state = createDefaultState(cachedEdgeState);
      isolateCache = { state, fetchedAt: Date.now() };
      return state;
    }
  }

  try {
    const seedRes = await (env.ASSETS
      ? env.ASSETS.fetch(new Request(`${origin}/bootstrap-snapshot.json`))
      : fetch(`${origin}/bootstrap-snapshot.json`));
    if (seedRes.ok) {
      const seedJson = (await seedRes.json()) as Partial<DatabaseState> & {
        headerTitle?: string;
        telegramStats?: TelegramStats;
      };
      const state = createDefaultState({
        apps: seedJson.apps,
        sliderPhotos: seedJson.sliderPhotos,
        socialLinks: seedJson.socialLinks,
        telegramSubscribers: seedJson.telegramStats?.formatted || seedJson.telegramSubscribers || '',
        messages: seedJson.messages,
        siteBranding: {
          header_title: seedJson.headerTitle || '𝐆𝐁 𝐒𝐓𝐔𝐃𝐘',
          updated_at: new Date().toISOString(),
        },
      });
      if (env.GB_STUDY_KV) {
        try {
          const serialized = JSON.stringify(state);
          await env.GB_STUDY_KV.put(DB_KEY, serialized);
          await env.GB_STUDY_KV.put('gb_study_db_backup_v1', serialized);
        } catch {
          // ignore seed write failure if KV quota is exceeded
        }
      } else {
        await writeEdgeCacheJson(EDGE_DB_CACHE_URL, state);
      }
      isolateCache = { state, fetchedAt: Date.now() };
      return state;
    }
  } catch {
    // ignore snapshot read error
  }
  const fallback = createDefaultState();
  isolateCache = { state: fallback, fetchedAt: Date.now() };
  return fallback;
}

async function writeDb(env: Env, state: DatabaseState): Promise<void> {
  const serialized = JSON.stringify(state);
  if (env.GB_STUDY_KV) {
    await env.GB_STUDY_KV.put(DB_KEY, serialized);
    await env.GB_STUDY_KV.put('gb_study_db_backup_v1', serialized);
  } else {
    await writeEdgeCacheJson(EDGE_DB_CACHE_URL, state);
  }
  isolateCache = { state, fetchedAt: Date.now() };
  try {
    const cache = (caches as unknown as { default?: Cache })?.default;
    if (cache) await cache.delete(new Request(CACHE_KEY));
  } catch {
    // ignore cache purge errors
  }
}

let isolateLikesStore: EdgeMessageLikesStore | null = null;
let lastLikesWriteAt = 0;
const isolateEmbedPolicies = new Map<string, { embeddable: boolean; policy: EdgeEmbedPolicy; checkedAt: number }>();
const EMBED_POLICY_TTL_MS = 30 * 60 * 1000;

function normalizeLikesStore(raw: unknown): EdgeMessageLikesStore {
  const obj = raw && typeof raw === 'object' ? (raw as Partial<EdgeMessageLikesStore>) : {};
  const baseCounts: Record<string, number> = {};
  const voters: Record<string, string[]> = {};
  if (obj.baseCounts && typeof obj.baseCounts === 'object') {
    for (const [k, v] of Object.entries(obj.baseCounts)) {
      if (typeof v === 'number' && Number.isFinite(v)) baseCounts[k] = Math.max(0, v);
    }
  }
  if (obj.voters && typeof obj.voters === 'object') {
    for (const [k, v] of Object.entries(obj.voters)) {
      if (Array.isArray(v)) voters[k] = v.filter((x): x is string => typeof x === 'string');
    }
  }
  return { baseCounts, voters };
}

async function readMessageLikes(env: Env): Promise<EdgeMessageLikesStore> {
  if (isolateLikesStore && (!env.GB_STUDY_KV || Date.now() - lastLikesWriteAt < 4000)) {
    return isolateLikesStore;
  }
  if (env.GB_STUDY_KV) {
    try {
      const raw = await env.GB_STUDY_KV.get(MSG_LIKES_KEY, 'json');
      if (raw && typeof raw === 'object') {
        const kvStore = normalizeLikesStore(raw);
        isolateLikesStore = kvStore;
        return kvStore;
      }
    } catch {
      // fallback to isolate store
    }
  } else {
    const cachedLikes = await readEdgeCacheJson<unknown>(EDGE_LIKES_CACHE_URL);
    if (cachedLikes && typeof cachedLikes === 'object') {
      const edgeStore = normalizeLikesStore(cachedLikes);
      isolateLikesStore = edgeStore;
      return edgeStore;
    }
  }
  return isolateLikesStore ?? { baseCounts: {}, voters: {} };
}

function mergeMessagesWithLikes(messages: AdminMessage[], store: EdgeMessageLikesStore): AdminMessage[] {
  return sortMessagesNewest(messages).map((m) => {
    const voters = store.voters[m.id];
    const hasStoreEntry =
      typeof store.baseCounts[m.id] === 'number' || Array.isArray(voters);
    const storeCount =
      (typeof store.baseCounts[m.id] === 'number' ? store.baseCounts[m.id] : 0) +
      (Array.isArray(voters) ? voters.length : 0);
    return {
      ...m,
      likes: hasStoreEntry ? Math.max(storeCount, 0) : Math.max(m.likes || 0, 0),
    };
  });
}

function getLikedIdsFromStore(messages: AdminMessage[], store: EdgeMessageLikesStore, vHash: string): string[] {
  const liked: string[] = [];
  for (const m of messages) {
    const voters = store.voters[m.id];
    if (Array.isArray(voters) && voters.includes(vHash)) {
      liked.push(m.id);
    }
  }
  return liked;
}

let isolateAnalytics: AnalyticsRecord | null = null;
let lastAnalyticsFlushMs = 0;
const isolateActiveVisitors = new Map<string, number>();

async function readAnalytics(env: Env): Promise<AnalyticsRecord> {
  if (isolateAnalytics) return isolateAnalytics;
  if (env.GB_STUDY_KV) {
    try {
      const raw = await env.GB_STUDY_KV.get(ANALYTICS_KEY, 'json');
      if (raw && typeof raw === 'object') {
        isolateAnalytics = createDefaultAnalytics(raw as Partial<AnalyticsRecord>);
        return isolateAnalytics;
      }
    } catch {
      // ignore read quota errors
    }
  }
  isolateAnalytics = createDefaultAnalytics();
  return isolateAnalytics;
}

async function recordEdgeVisit(env: Env, visitorRaw: string): Promise<void> {
  const analytics = await readAnalytics(env);
  const vHash = (await sha256Hex(visitorRaw)).slice(0, 12);
  isolateActiveVisitors.set(vHash, Date.now());

  const today = getIstDateKey();
  if (analytics.todayDate !== today) {
    analytics.todayDate = today;
    analytics.todayVisitorHashes = [];
  }

  analytics.totalVisits += 1;
  let isNewUnique = false;
  if (!analytics.recentVisitorHashes.includes(vHash)) {
    isNewUnique = true;
    analytics.recentVisitorHashes.push(vHash);
    if (analytics.recentVisitorHashes.length > 5000) {
      analytics.recentVisitorHashes.splice(0, 2500);
      analytics.uniqueBaseCount += 2500;
    }
  }
  if (!analytics.todayVisitorHashes.includes(vHash) && analytics.todayVisitorHashes.length < 10000) {
    isNewUnique = true;
    analytics.todayVisitorHashes.push(vHash);
  }
  isolateAnalytics = analytics;

  if (env.GB_STUDY_KV && (isNewUnique || Date.now() - lastAnalyticsFlushMs > 15_000)) {
    lastAnalyticsFlushMs = Date.now();
    try {
      await env.GB_STUDY_KV.put(ANALYTICS_KEY, JSON.stringify(analytics));
    } catch {
      // ignore KV write quota errors silently
    }
  }
}

async function getEdgeStats(env: Env) {
  const analytics = await readAnalytics(env);
  const cutoff = Date.now() - 5 * 60_000;
  for (const [k, ts] of isolateActiveVisitors) {
    if (ts < cutoff) isolateActiveVisitors.delete(k);
  }
  const today = getIstDateKey();
  return {
    totalUniqueUsers: analytics.uniqueBaseCount + analytics.recentVisitorHashes.length,
    todayUniqueUsers: analytics.todayDate === today ? analytics.todayVisitorHashes.length : 0,
    activeNow: isolateActiveVisitors.size,
    totalVisits: analytics.totalVisits,
  };
}

function jsonResponse(data: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': 'no-store',
      ...headers,
    },
  });
}

function sanitizeHttpUrl(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  const candidate = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed.replace(/^\/+/, '')}`;
  try {
    const u = new URL(candidate);
    return u.protocol === 'http:' || u.protocol === 'https:' ? u.href : null;
  } catch {
    return null;
  }
}

function sanitizeImageSource(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  if (trimmed.startsWith('/logos/') || trimmed.startsWith('/src/assets/') || trimmed.startsWith('/assets/')) {
    return trimmed;
  }
  if (/^data:image\/(png|jpeg|jpg|webp|gif);base64,[A-Za-z0-9+/=]+$/i.test(trimmed)) {
    return trimmed;
  }
  try {
    const u = new URL(trimmed);
    return u.protocol === 'http:' || u.protocol === 'https:' ? u.href : null;
  } catch {
    return null;
  }
}

const VALID_COVER_PRESET_KEYS = new Set([
  'emerald',
  'silver',
  'teal',
  'red',
  'gold',
  'amber',
  'blue',
  'purple',
  'pink',
  'fire',
]);

function sanitizeCoverColor(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  if (!trimmed || trimmed === 'auto') return null;
  if (VALID_COVER_PRESET_KEYS.has(trimmed)) return trimmed;
  if (/^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(trimmed)) return trimmed.toLowerCase();
  return null;
}

const RESERVED_TG_SEGMENTS = new Set(['s', 'joinchat', 'addstickers', 'addemoji', 'proxy', 'socks', 'iv', 'share', 'c', 'bg', 'login', 'contact']);
let isolateTelegramStats: { key: string; stats: TelegramStats; fetchedAt: number } | null = null;

function extractTelegramUsernameEdge(telegramUrl: string | null | undefined): string | null {
  if (!telegramUrl || typeof telegramUrl !== 'string') return null;
  const trimmed = telegramUrl.trim();
  if (!trimmed) return null;
  try {
    const u = new URL(/^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`);
    const h = u.hostname.toLowerCase();
    if (h !== 't.me' && h !== 'www.t.me' && h !== 'telegram.me' && h !== 'telegram.dog') return null;
    const parts = u.pathname.split('/').filter(Boolean);
    if (!parts.length) return null;
    const first = parts[0] === 's' && parts[1] ? parts[1] : parts[0];
    if (!first || first.startsWith('+') || RESERVED_TG_SEGMENTS.has(first.toLowerCase())) return null;
    return /^[a-zA-Z0-9_]{3,64}$/.test(first) ? first : null;
  } catch {
    return null;
  }
}

function formatSubscriberDisplayEdge(raw: string): { count: number | null; formatted: string | null } {
  const cleaned = raw.trim().replace(/\s+/g, ' ');
  if (!cleaned) return { count: null, formatted: null };
  const compactMatch = cleaned.match(/^(\d+(?:\.\d+)?)\s*([kmb])\+?$/i);
  if (compactMatch) {
    const num = Number(compactMatch[1]);
    const suffix = compactMatch[2].toUpperCase();
    const mult = suffix === 'M' ? 1_000_000 : suffix === 'B' ? 1_000_000_000 : 1_000;
    return { count: Math.round(num * mult), formatted: `${compactMatch[1]}${suffix}` };
  }
  const digitsOnly = cleaned.replace(/[,\s+]/g, '');
  if (/^\d+$/.test(digitsOnly)) {
    const num = Number(digitsOnly);
    if (Number.isFinite(num) && num >= 0) {
      return { count: num, formatted: `${num.toLocaleString('en-US')}${cleaned.endsWith('+') ? '+' : ''}` };
    }
  }
  return { count: null, formatted: cleaned.slice(0, 24) };
}

function parseTelegramHtmlEdge(html: string): { count: number; formatted: string } | null {
  const extraMatch = html.match(/<div\s+class=["']tgme_page_extra["'][^>]*>([\s\S]*?)<\/div>/i);
  if (extraMatch?.[1]) {
    const plain = extraMatch[1].replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
    const m = plain.match(/([\d\s.,]+[kmb]?)\s*(?:subscribers?|members?)/i);
    if (m?.[1]) {
      const p = formatSubscriberDisplayEdge(m[1]);
      if (p.count && p.formatted) return { count: p.count, formatted: p.formatted };
    }
  }
  for (const block of html.matchAll(/<div\s+class=["']tgme_channel_info_counter["'][^>]*>([\s\S]*?)<\/div>/gi)) {
    const plain = block[1].replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
    const m = plain.match(/([\d\s.,]+[kmb]?)\s*(?:subscribers?|members?)/i);
    if (m?.[1]) {
      const p = formatSubscriberDisplayEdge(m[1]);
      if (p.count && p.formatted) return { count: p.count, formatted: p.formatted };
    }
  }
  return null;
}

function buildManualTelegramStatsEdge(db: DatabaseState): TelegramStats {
  const username = extractTelegramUsernameEdge(db.socialLinks.telegram);
  const manual = db.telegramSubscribers?.trim() || '';
  if (manual) {
    const parsed = formatSubscriberDisplayEdge(manual);
    if (parsed.formatted) {
      return { subscribers: parsed.count, formatted: parsed.formatted, isLive: false, username };
    }
  }
  return { subscribers: null, formatted: null, isLive: false, username };
}

async function resolveEdgeTelegramStats(db: DatabaseState, forceFresh = false): Promise<TelegramStats> {
  const tgUrl = db.socialLinks.telegram?.trim() || '';
  const manual = db.telegramSubscribers?.trim() || '';
  const key = `${tgUrl}|${manual}`;
  if (!forceFresh && isolateTelegramStats && isolateTelegramStats.key === key && Date.now() - isolateTelegramStats.fetchedAt < 60_000) {
    return isolateTelegramStats.stats;
  }
  const username = extractTelegramUsernameEdge(tgUrl);
  let resolved: TelegramStats | null = null;
  if (username) {
    for (const target of [`https://t.me/${username}`, `https://t.me/s/${username}`]) {
      try {
        const res = await fetch(target, {
          headers: {
            'User-Agent':
              'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
          },
        });
        if (res.ok) {
          const parsed = parseTelegramHtmlEdge(await res.text());
          if (parsed) {
            resolved = { subscribers: parsed.count, formatted: parsed.formatted, isLive: true, username };
            break;
          }
        }
      } catch {
        // fallback below
      }
    }
  }
  if (!resolved) resolved = buildManualTelegramStatsEdge(db);
  isolateTelegramStats = { key, stats: resolved, fetchedAt: Date.now() };
  return resolved;
}

async function sha256Hex(input: string): Promise<string> {
  const bytes = new TextEncoder().encode(input);
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

async function signToken(email: string, secret: string): Promise<string> {
  const exp = Date.now() + 7 * 24 * 60 * 60 * 1000;
  const payload = btoa(JSON.stringify({ email, exp }))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
  const sigHex = await sha256Hex(`${payload}.${secret}`);
  return `${payload}.${sigHex}`;
}

async function verifyToken(token: string, secret: string): Promise<{ email: string } | null> {
  const [payload, sig] = token.split('.');
  if (!payload || !sig) return null;
  const expected = await sha256Hex(`${payload}.${secret}`);
  if (sig !== expected) return null;
  try {
    const pad = payload.replace(/-/g, '+').replace(/_/g, '/');
    const decoded = JSON.parse(atob(pad)) as { email?: string; exp?: number };
    if (!decoded.email || typeof decoded.exp !== 'number' || decoded.exp <= Date.now()) {
      return null;
    }
    return { email: decoded.email };
  } catch {
    return null;
  }
}

export async function onRequest(context: { request: Request; env: Env }): Promise<Response> {
  try {
  const { request, env } = context;
  const url = new URL(request.url);
  const path = url.pathname;
  const method = request.method.toUpperCase();
  const origin = url.origin;
  const secret = env.SESSION_SECRET?.trim() || 'gb-study-edge-default-secret';

  if (path === '/api/public/shield-handshake' && method === 'POST') {
    const proof = request.headers.get('x-gb-shield') || '';
    const [tsStr, sig] = proof.split('.');
    const ts = Number(tsStr);
    const nowSec = Math.floor(Date.now() / 1000);
    if (!Number.isFinite(ts) || !sig || Math.abs(nowSec - ts) > 300) {
      return jsonResponse({ error: 'Bot verification failed.', challengeRequired: true }, 403);
    }
    const token = await signToken('shield-browser', secret);
    return jsonResponse({ ok: true, token });
  }

  if (path === '/api/public/events' && method === 'GET') {
    return new Response('event: edge\ndata: {"edge":true}\n\n', {
      status: 200,
      headers: {
        'content-type': 'text/event-stream; charset=utf-8',
        'cache-control': 'no-cache, no-transform',
        'cdn-cache-control': 'no-store',
      },
    });
  }

  if (path === '/api/public/bootstrap' && method === 'GET') {
    const [db, likesStore] = await Promise.all([readDb(env, origin), readMessageLikes(env)]);
    const publicApps = [...db.apps].sort((a, b) => a.sort_order - b.sort_order).map(toPublicApp);
    const publicSlides = [...db.sliderPhotos].sort((a, b) => a.sort_order - b.sort_order).map(toPublicSlide);
    const embedPolicies: Record<string, EdgeEmbedPolicy> = {};
    const gbStreamPolicy = isolateEmbedPolicies.get('https://gbstream.pages.dev/');
    if (gbStreamPolicy) embedPolicies['https://gbstream.pages.dev/'] = gbStreamPolicy.policy;
    for (const app of db.apps) {
      for (const u of [app.app_url, app.app_url_2, app.app_url_3, app.app_url_4]) {
        const key = u?.trim();
        if (!key) continue;
        const cached = isolateEmbedPolicies.get(key);
        if (cached) embedPolicies[key] = cached.policy;
      }
    }
    const telegramStats =
      isolateTelegramStats && isolateTelegramStats.key === `${db.socialLinks.telegram}|${db.telegramSubscribers || ''}`
        ? isolateTelegramStats.stats
        : buildManualTelegramStatsEdge(db);
    const payloadStr = JSON.stringify({
      apps: publicApps,
      sliderPhotos: publicSlides,
      socialLinks: db.socialLinks,
      headerTitle: db.siteBranding.header_title || '𝐆𝐁 𝐒𝐓𝐔𝐃𝐘',
      messages: mergeMessagesWithLikes(db.messages, likesStore),
      embedPolicies,
      telegramStats,
    });
    const etag = `"${(await sha256Hex(payloadStr)).slice(0, 24)}"`;
    if (request.headers.get('if-none-match') === etag) {
      return new Response(null, {
        status: 304,
        headers: {
          etag,
          'cache-control': 'no-cache, must-revalidate',
          'cdn-cache-control': 'no-store',
        },
      });
    }
    return new Response(payloadStr, {
      status: 200,
      headers: {
        'content-type': 'application/json; charset=utf-8',
        etag,
        'cache-control': 'no-cache, must-revalidate',
        'cdn-cache-control': 'no-store',
      },
    });
  }

  if (path.startsWith('/api/public/media/app/') && method === 'GET') {
    const id = decodeURIComponent(path.slice('/api/public/media/app/'.length));
    const db = await readDb(env, origin);
    const item = db.apps.find((a) => a.id === id);
    const decoded = decodeDataImageUrl(item?.logo_url);
    if (!decoded) return new Response(null, { status: 404 });
    return new Response(decoded.bytes, {
      status: 200,
      headers: {
        'content-type': decoded.contentType,
        'cache-control': 'public, max-age=31536000, immutable',
        'cdn-cache-control': 'public, max-age=31536000, immutable',
      },
    });
  }

  if (path.startsWith('/api/public/media/slide/') && method === 'GET') {
    const id = decodeURIComponent(path.slice('/api/public/media/slide/'.length));
    const db = await readDb(env, origin);
    const slide = db.sliderPhotos.find((s) => s.id === id);
    const decoded = decodeDataImageUrl(slide?.image_data);
    if (!decoded) return new Response(null, { status: 404 });
    return new Response(decoded.bytes, {
      status: 200,
      headers: {
        'content-type': decoded.contentType,
        'cache-control': 'public, max-age=31536000, immutable',
        'cdn-cache-control': 'public, max-age=31536000, immutable',
      },
    });
  }

  if (path.startsWith('/api/public/apps/') && method === 'GET') {
    const id = decodeURIComponent(path.slice('/api/public/apps/'.length));
    const db = await readDb(env, origin);
    const app = db.apps.find((a) => a.id === id);
    return app ? jsonResponse({ app: toPublicApp(app) }) : jsonResponse({ error: 'App nahi mila.' }, 404);
  }

  if (path === '/api/public/telegram-stats' && method === 'GET') {
    const db = await readDb(env, origin);
    const telegramStats = await resolveEdgeTelegramStats(db);
    return jsonResponse({ telegramStats }, 200, { 'cache-control': 'public, max-age=30' });
  }

  if (path === '/api/public/embed-check' && method === 'GET') {
    const targetUrl = url.searchParams.get('url')?.trim() || '';
    const currentOrigin = url.searchParams.get('origin')?.trim() || origin;
    if (!targetUrl) return jsonResponse({ embeddable: true });
    const cachedPolicy = isolateEmbedPolicies.get(targetUrl);
    if (cachedPolicy && Date.now() - cachedPolicy.checkedAt < EMBED_POLICY_TTL_MS) {
      return jsonResponse({ embeddable: cachedPolicy.embeddable }, 200, {
        'cache-control': 'public, max-age=300',
      });
    }
    try {
      const parsed = new URL(targetUrl);
      if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
        return jsonResponse({ embeddable: true });
      }
      const h = parsed.hostname.toLowerCase();
      if (
        h === 'localhost' ||
        h === '127.0.0.1' ||
        h === '::1' ||
        h === '0.0.0.0' ||
        h.endsWith('.local') ||
        h.endsWith('.internal') ||
        /^(10\.|127\.|169\.254\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(h)
      ) {
        return jsonResponse({ embeddable: true });
      }
      if (parsed.origin.toLowerCase() === currentOrigin.toLowerCase()) {
        return jsonResponse({ embeddable: true });
      }
      const res = await fetch(parsed.href, {
        method: 'HEAD',
        redirect: 'follow',
        headers: {
          'User-Agent':
            'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36',
        },
      });
      const xfoHeader = res.headers.get('x-frame-options');
      const cspHeader = res.headers.get('content-security-policy');
      const xfo = (xfoHeader || '').toUpperCase();
      const csp = cspHeader || '';
      const faMatch = csp.match(/(?:^|;)\s*frame-ancestors\s+([^;]+)/i);
      let embeddable = true;
      if (faMatch) {
        const tokens = faMatch[1].trim().split(/\s+/).map((t) => t.replace(/^['"]|['"]$/g, '').toLowerCase());
        const cur = new URL(currentOrigin);
        embeddable = tokens.some((tok) => {
          if (tok === '*') return true;
          if (tok === 'none') return false;
          if (tok === 'self') return parsed.origin.toLowerCase() === currentOrigin.toLowerCase();
          const m = tok.match(/^(https?):\/\/(.+)$/);
          const pat = (m ? m[2] : tok).split('/')[0].split(':')[0];
          if (m && `${m[1]}:` !== cur.protocol) return false;
          const re = new RegExp(`^${pat.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*')}$`, 'i');
          return re.test(cur.hostname);
        });
      } else if (xfo.includes('DENY') || xfo.includes('SAMEORIGIN')) {
        embeddable = false;
      }
      isolateEmbedPolicies.set(targetUrl, {
        embeddable,
        policy: { xfo: xfoHeader, csp: faMatch ? `frame-ancestors ${faMatch[1].trim()}` : null },
        checkedAt: Date.now(),
      });
      return jsonResponse({ embeddable }, 200, { 'cache-control': 'public, max-age=300' });
    } catch {
      return jsonResponse({ embeddable: true });
    }
  }

  if (path === '/api/public/assign-link' && method === 'POST') {
    const body = (await request.json().catch(() => ({}))) as { appId?: string };
    if (body.appId === 'gb-stream') return jsonResponse({ slot: 1 });
    const db = await readDb(env, origin);
    const item = db.apps.find((a) => a.id === body.appId);
    if (!item) return jsonResponse({ error: 'App not found' }, 404);
    const slots = [item.app_url, item.app_url_2, item.app_url_3, item.app_url_4]
      .map((u, i) => (u?.trim() ? i + 1 : 0))
      .filter((s) => s > 0);
    const chosen = slots.length ? slots[Math.floor(Math.random() * slots.length)] : 1;
    return jsonResponse({ slot: chosen });
  }

  if (path === '/api/public/visit' && method === 'POST') {
    const body = (await request.json().catch(() => ({}))) as { visitorId?: string };
    const vid =
      typeof body.visitorId === 'string' && body.visitorId.trim()
        ? body.visitorId.trim().slice(0, 64)
        : request.headers.get('cf-connecting-ip') || 'anon';
    await recordEdgeVisit(env, vid);
    return jsonResponse({ ok: true });
  }

  if (path === '/api/public/messages' && method === 'GET') {
    const rawVisitor =
      url.searchParams.get('visitorId')?.trim().slice(0, 64) ||
      request.headers.get('cf-connecting-ip') ||
      'anon';
    const [db, likesStore, vHashFull] = await Promise.all([
      readDb(env, origin),
      readMessageLikes(env),
      sha256Hex(rawVisitor),
    ]);
    const vHash = vHashFull.slice(0, 12);
    return jsonResponse(
      {
        messages: mergeMessagesWithLikes(db.messages, likesStore),
        likedIds: getLikedIdsFromStore(db.messages, likesStore, vHash),
      },
      200,
      { 'cache-control': 'no-store', 'cdn-cache-control': 'no-store' },
    );
  }

  if (path.startsWith('/api/public/messages/') && path.endsWith('/like') && method === 'POST') {
    const msgId = decodeURIComponent(
      path.slice('/api/public/messages/'.length, -'/like'.length),
    );
    const body = (await request.json().catch(() => ({}))) as {
      action?: string;
      visitorId?: string;
    };
    const [db, likesStore] = await Promise.all([readDb(env, origin), readMessageLikes(env)]);
    const idx = db.messages.findIndex((m) => m.id === msgId);
    if (idx < 0) return jsonResponse({ error: 'Message nahi mila.' }, 404);
    const visitorRaw =
      typeof body.visitorId === 'string' && body.visitorId.trim()
        ? body.visitorId.trim().slice(0, 64)
        : request.headers.get('cf-connecting-ip') || 'anon';
    const vHash = (await sha256Hex(visitorRaw)).slice(0, 12);

    const msg = db.messages[idx];
    const voters = Array.isArray(likesStore.voters[msgId]) ? [...likesStore.voters[msgId]] : [];
    let base =
      typeof likesStore.baseCounts[msgId] === 'number'
        ? likesStore.baseCounts[msgId]
        : Math.max(0, msg.likes || 0);

    const existingIdx = voters.indexOf(vHash);
    if (body.action === 'unlike') {
      if (existingIdx >= 0) {
        voters.splice(existingIdx, 1);
      } else if (base > 0 && voters.length === 0) {
        base = Math.max(0, base - 1);
      }
    } else if (existingIdx < 0) {
      voters.push(vHash);
      if (voters.length > 2000) {
        voters.splice(0, 1000);
        base += 1000;
      }
    }

    likesStore.voters[msgId] = voters;
    likesStore.baseCounts[msgId] = base;
    isolateLikesStore = likesStore;
    lastLikesWriteAt = Date.now();

    if (env.GB_STUDY_KV) {
      await env.GB_STUDY_KV.put(MSG_LIKES_KEY, JSON.stringify(likesStore));
    } else {
      await writeEdgeCacheJson(EDGE_LIKES_CACHE_URL, likesStore);
    }

    const updatedMsg: AdminMessage = {
      ...msg,
      likes: Math.max(0, base + voters.length),
    };
    return jsonResponse(
      {
        message: updatedMsg,
        liked: voters.includes(vHash),
        likedIds: getLikedIdsFromStore(db.messages, likesStore, vHash),
      },
      200,
      { 'cache-control': 'no-store', 'cdn-cache-control': 'no-store' },
    );
  }

  // Admin auth
  if (path === '/api/admin/auth/status' && method === 'GET') {
    const db = await readDb(env, origin);
    const envPass = env.ADMIN_PASSWORD?.trim() || '';
    const authHeader = request.headers.get('authorization') || '';
    const admin = authHeader.startsWith('Bearer ')
      ? await verifyToken(authHeader.slice(7).trim(), secret)
      : null;
    return jsonResponse({
      authenticated: Boolean(admin),
      email: admin?.email ?? null,
      needsSetup: !envPass && !db.adminAuth,
      kvBound: Boolean(env.GB_STUDY_KV),
    });
  }

  if (path === '/api/admin/auth/setup' && method === 'POST') {
    const db = await readDb(env, origin);
    const envPass = env.ADMIN_PASSWORD?.trim() || '';
    if (envPass || db.adminAuth) {
      return jsonResponse({ error: 'Admin account pehle se set hai. Sign in karein.' }, 409);
    }
    const body = (await request.json().catch(() => ({}))) as { email?: string; password?: string };
    const email = (body.email || '').trim().toLowerCase();
    const password = body.password || '';
    if (!email || !email.includes('@') || password.length < 6) {
      return jsonResponse({ error: 'Valid email aur kam se kam 6 character password enter karein.' }, 400);
    }
    const salt = crypto.randomUUID().replace(/-/g, '');
    const passwordHash = await sha256Hex(`${salt}:${password}`);
    db.adminAuth = { email, salt, passwordHash };
    await writeDb(env, db);
    return jsonResponse({ token: await signToken(email, secret), email });
  }

  if (path === '/api/admin/auth/login' && method === 'POST') {
    const db = await readDb(env, origin);
    const body = (await request.json().catch(() => ({}))) as { email?: string; password?: string };
    const email = (body.email || '').trim().toLowerCase();
    const password = body.password || '';
    const envPass = env.ADMIN_PASSWORD?.trim() || '';
    const envEmail = env.ADMIN_EMAIL?.trim().toLowerCase() || '';

    if (envPass) {
      if ((envEmail && email !== envEmail) || password !== envPass) {
        return jsonResponse({ error: 'Email ya password sahi nahi hai.' }, 401);
      }
      return jsonResponse({ token: await signToken(email || envEmail || 'admin@gbstudy.local', secret), email });
    }
    if (!db.adminAuth) {
      return jsonResponse({ error: 'Pehle admin account setup karein.' }, 400);
    }
    const candidateHash = await sha256Hex(`${db.adminAuth.salt}:${password}`);
    if (email !== db.adminAuth.email || candidateHash !== db.adminAuth.passwordHash) {
      return jsonResponse({ error: 'Email ya password sahi nahi hai.' }, 401);
    }
    return jsonResponse({ token: await signToken(db.adminAuth.email, secret), email: db.adminAuth.email });
  }

  // Protected Admin Routes
  if (path.startsWith('/api/admin/')) {
    const authHeader = request.headers.get('authorization') || '';
    const admin = authHeader.startsWith('Bearer ')
      ? await verifyToken(authHeader.slice(7).trim(), secret)
      : null;
    if (!admin) return jsonResponse({ error: 'Admin authentication required.' }, 401);

    const db = await readDb(env, origin);

    if (path === '/api/admin/workspace' && method === 'GET') {
      const [likesStore, stats, telegramStats] = await Promise.all([
        readMessageLikes(env),
        getEdgeStats(env),
        resolveEdgeTelegramStats(db),
      ]);
      return jsonResponse({
        apps: [...db.apps].sort((a, b) => a.sort_order - b.sort_order),
        linkCounters: db.linkCounters,
        headerTitle: db.siteBranding.header_title,
        socialLinks: db.socialLinks,
        telegramSubscribers: db.telegramSubscribers ?? '',
        telegramStats,
        sliderPhotos: [...db.sliderPhotos].sort((a, b) => a.sort_order - b.sort_order),
        messages: mergeMessagesWithLikes(db.messages, likesStore),
        stats,
      });
    }

    if (path === '/api/admin/sync' && method === 'POST') {
      const body = (await request.json().catch(() => ({}))) as Partial<DatabaseState> & {
        headerTitle?: string;
      };
      if (Array.isArray(body.apps) && body.apps.length > 0) {
        db.apps = body.apps;
      }
      if (Array.isArray(body.sliderPhotos)) {
        db.sliderPhotos = body.sliderPhotos;
      }
      if (body.socialLinks && typeof body.socialLinks === 'object') {
        db.socialLinks = { ...db.socialLinks, ...body.socialLinks };
      }
      if (typeof body.headerTitle === 'string' && body.headerTitle.trim()) {
        db.siteBranding = {
          header_title: body.headerTitle.trim().slice(0, 64),
          updated_at: new Date().toISOString(),
        };
      }
      await writeDb(env, db);
      return jsonResponse({ ok: true });
    }

    if (path === '/api/admin/apps' && method === 'POST') {
      const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
      const name = typeof body.name === 'string' ? body.name.trim() : '';
      const appUrl = sanitizeHttpUrl(body.app_url);
      if (!name) {
        return jsonResponse({ error: 'App name required hai.' }, 400);
      }
      const maxSort = db.apps.reduce((m, a) => Math.max(m, a.sort_order), -1);
      const id = crypto.randomUUID();
      const newApp: AppItem = {
        id,
        name,
        label: '',
        description: '',
        logo_url: sanitizeImageSource(body.logo_url) ?? null,
        app_url: appUrl,
        app_url_2: sanitizeHttpUrl(body.app_url_2),
        app_url_3: sanitizeHttpUrl(body.app_url_3),
        app_url_4: sanitizeHttpUrl(body.app_url_4),
        tone: 'app-card-amber',
        ring_color: sanitizeCoverColor(body.ring_color),
        open_in_new_tab: Boolean(body.open_in_new_tab),
        sort_order: maxSort + 1,
        vip_text: 'VIP',
        open_text: 'OPEN THIS APP',
        is_active: body.is_active === undefined ? true : Boolean(body.is_active),
        created_at: new Date().toISOString(),
      };
      db.apps.push(newApp);
      db.linkCounters[id] = [0, 0, 0, 0];
      await writeDb(env, db);
      return jsonResponse({ app: newApp });
    }

    if (path.startsWith('/api/admin/apps/') && method === 'PUT') {
      const id = decodeURIComponent(path.slice('/api/admin/apps/'.length));
      const idx = db.apps.findIndex((a) => a.id === id);
      if (idx < 0) return jsonResponse({ error: 'App nahi mila.' }, 404);
      const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
      const name = typeof body.name === 'string' ? body.name.trim() : '';
      const appUrl = sanitizeHttpUrl(body.app_url);
      if (!name) {
        return jsonResponse({ error: 'App name required hai.' }, 400);
      }
      const cur = db.apps[idx];
      db.apps[idx] = {
        ...cur,
        name,
        logo_url: body.logo_url === null ? null : sanitizeImageSource(body.logo_url) ?? cur.logo_url,
        app_url: appUrl,
        app_url_2: sanitizeHttpUrl(body.app_url_2),
        app_url_3: sanitizeHttpUrl(body.app_url_3),
        app_url_4: sanitizeHttpUrl(body.app_url_4),
        ring_color:
          body.ring_color !== undefined
            ? sanitizeCoverColor(body.ring_color)
            : cur.ring_color ?? null,
        open_in_new_tab:
          body.open_in_new_tab !== undefined
            ? Boolean(body.open_in_new_tab)
            : Boolean(cur.open_in_new_tab),
        is_active: Boolean(body.is_active),
      };
      await writeDb(env, db);
      return jsonResponse({ app: db.apps[idx] });
    }

    if (path.startsWith('/api/admin/apps/') && method === 'DELETE') {
      return jsonResponse({ error: 'Platforms permanent hain — delete nahi kiye ja sakte.' }, 403);
    }

    if (path === '/api/admin/branding' && method === 'PUT') {
      const body = (await request.json().catch(() => ({}))) as { header_title?: string };
      const title = body.header_title?.trim() ? body.header_title.trim().slice(0, 64) : '𝐆𝐁 𝐒𝐓𝐔𝐃𝐘';
      db.siteBranding = { header_title: title, updated_at: new Date().toISOString() };
      await writeDb(env, db);
      return jsonResponse({ header_title: title });
    }

    if (path === '/api/admin/social-links' && method === 'PUT') {
      const body = (await request.json().catch(() => ({}))) as {
        links?: Record<string, unknown>;
        telegramSubscribers?: unknown;
      };
      for (const key of ['telegram', 'youtube', 'whatsapp', 'instagram', 'apk'] as const) {
        const val = body.links?.[key];
        if (typeof val === 'string') {
          db.socialLinks[key] = val.trim() ? sanitizeHttpUrl(val) ?? '' : '';
        }
      }
      if (typeof body.telegramSubscribers === 'string') {
        db.telegramSubscribers = body.telegramSubscribers.trim().slice(0, 32);
      }
      isolateTelegramStats = null;
      const telegramStats = await resolveEdgeTelegramStats(db, true);
      await writeDb(env, db);
      return jsonResponse({
        socialLinks: db.socialLinks,
        telegramSubscribers: db.telegramSubscribers ?? '',
        telegramStats,
      });
    }

    if (path === '/api/admin/slider' && method === 'POST') {
      const body = (await request.json().catch(() => ({}))) as { items?: Array<{ image_data?: unknown }> };
      const maxSort = db.sliderPhotos.reduce((m, s) => Math.max(m, s.sort_order), 0);
      const items = Array.isArray(body.items) ? body.items : [];
      items.forEach((item, i) => {
        const img = sanitizeImageSource(item?.image_data);
        if (img) {
          db.sliderPhotos.push({
            id: crypto.randomUUID(),
            image_data: img,
            sort_order: maxSort + i + 1,
            created_at: new Date().toISOString(),
          });
        }
      });
      await writeDb(env, db);
      return jsonResponse({ sliderPhotos: [...db.sliderPhotos].sort((a, b) => a.sort_order - b.sort_order) });
    }

    if (path === '/api/admin/slider/reorder' && method === 'POST') {
      const body = (await request.json().catch(() => ({}))) as { id?: string; direction?: number };
      const sorted = [...db.sliderPhotos].sort((a, b) => a.sort_order - b.sort_order);
      const idx = sorted.findIndex((s) => s.id === body.id);
      const target = idx + (body.direction === -1 ? -1 : 1);
      if (idx >= 0 && target >= 0 && target < sorted.length) {
        const [moved] = sorted.splice(idx, 1);
        sorted.splice(target, 0, moved);
        sorted.forEach((s, i) => (s.sort_order = i + 1));
        db.sliderPhotos = sorted;
        await writeDb(env, db);
      }
      return jsonResponse({ sliderPhotos: db.sliderPhotos });
    }

    if (path.startsWith('/api/admin/slider/') && method === 'PUT') {
      const id = decodeURIComponent(path.slice('/api/admin/slider/'.length));
      const body = (await request.json().catch(() => ({}))) as { image_data?: unknown };
      const img = sanitizeImageSource(body.image_data);
      const idx = db.sliderPhotos.findIndex((s) => s.id === id);
      if (idx >= 0 && img) {
        db.sliderPhotos[idx] = { ...db.sliderPhotos[idx], image_data: img };
        await writeDb(env, db);
      }
      return jsonResponse({ sliderPhotos: [...db.sliderPhotos].sort((a, b) => a.sort_order - b.sort_order) });
    }

    if (path.startsWith('/api/admin/slider/') && method === 'DELETE') {
      const id = decodeURIComponent(path.slice('/api/admin/slider/'.length));
      db.sliderPhotos = db.sliderPhotos.filter((s) => s.id !== id);
      await writeDb(env, db);
      return jsonResponse({ sliderPhotos: [...db.sliderPhotos].sort((a, b) => a.sort_order - b.sort_order) });
    }

    if (path === '/api/admin/messages' && method === 'POST') {
      const body = (await request.json().catch(() => ({}))) as { title?: string; body?: string };
      const title = typeof body.title === 'string' ? body.title.trim().slice(0, 120) : '';
      const msgBody = typeof body.body === 'string' ? body.body.trim().slice(0, 2500) : '';
      if (!msgBody) {
        return jsonResponse({ error: 'Student ke liye message likhna zaroori hai.' }, 400);
      }
      const now = new Date().toISOString();
      db.messages.unshift({
        id: crypto.randomUUID(),
        title: title || 'GB STUDY Notice',
        body: msgBody,
        likes: 0,
        created_at: now,
        updated_at: now,
      });
      db.messages = ensurePermanentMessages(db.messages);
      await writeDb(env, db);
      return jsonResponse({ messages: sortMessagesNewest(db.messages) });
    }

    if (path.startsWith('/api/admin/messages/') && method === 'PUT') {
      const id = decodeURIComponent(path.slice('/api/admin/messages/'.length));
      const idx = db.messages.findIndex((m) => m.id === id);
      if (idx < 0) return jsonResponse({ error: 'Message nahi mila.' }, 404);
      if (id === PERMANENT_MESSAGE_ID || db.messages[idx]?.is_permanent) {
        return jsonResponse(
          { error: 'Ye message permanent hai — ise edit ya delete nahi kiya ja sakta.' },
          403,
        );
      }
      const body = (await request.json().catch(() => ({}))) as { title?: string; body?: string };
      const title = typeof body.title === 'string' ? body.title.trim().slice(0, 120) : '';
      const msgBody = typeof body.body === 'string' ? body.body.trim().slice(0, 2500) : '';
      if (!msgBody) return jsonResponse({ error: 'Message khali nahi ho sakta.' }, 400);
      db.messages[idx] = {
        ...db.messages[idx],
        title: title || 'GB STUDY Notice',
        body: msgBody,
        updated_at: new Date().toISOString(),
      };
      await writeDb(env, db);
      return jsonResponse({ messages: sortMessagesNewest(db.messages) });
    }

    if (path.startsWith('/api/admin/messages/') && method === 'DELETE') {
      const id = decodeURIComponent(path.slice('/api/admin/messages/'.length));
      const existing = db.messages.find((m) => m.id === id);
      if (id === PERMANENT_MESSAGE_ID || existing?.is_permanent) {
        return jsonResponse(
          { error: 'Ye message permanent hai — ise kabhi delete nahi kiya ja sakta.' },
          403,
        );
      }
      db.messages = ensurePermanentMessages(db.messages.filter((m) => m.id !== id));
      await writeDb(env, db);
      return jsonResponse({ messages: sortMessagesNewest(db.messages) });
    }
  }

  return jsonResponse({ error: 'API endpoint not found' }, 404);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Server error';
    return jsonResponse({ error: message, code: 'EDGE_ERROR' }, 500);
  }
}
