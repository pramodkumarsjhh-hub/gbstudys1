import type {
  AdminMessage,
  AppItem,
  SiteStats,
  SliderPhoto,
  SocialLinksMap,
  SocialPlatform,
  TelegramStats,
} from './types';
import { isOriginAllowedByEmbedPolicy, type EmbedPolicy } from './embedPolicy';
import { normalizeExternalUrl, safeStorage } from './storage';
import {
  fetchFirestoreAdminCatalog,
  fetchFirestoreAppById,
  fetchFirestorePublicCatalog,
  saveFirestoreApp,
  saveFirestoreMessage,
  saveFirestoreSiteConfig,
  saveFirestoreSlider,
  deleteFirestoreMessage,
  deleteFirestoreSlider,
  seedInitialCatalogToFirestore,
  subscribeFirestorePublicCatalog,
} from './firestoreStore';

export interface PublicBootstrapResponse {
  apps: AppItem[];
  sliderPhotos: SliderPhoto[];
  socialLinks: SocialLinksMap;
  headerTitle: string;
  messages?: AdminMessage[];
  embedPolicies?: Record<string, EmbedPolicy>;
  telegramStats?: TelegramStats;
}

export interface AdminAuthStatusResponse {
  authenticated: boolean;
  email: string | null;
  needsSetup: boolean;
  kvBound?: boolean;
}

export interface AdminWorkspaceResponse {
  apps: AppItem[];
  linkCounters: Record<string, [number, number, number, number]>;
  headerTitle: string;
  socialLinks: Record<SocialPlatform, string>;
  telegramSubscribers?: string;
  telegramStats?: TelegramStats;
  sliderPhotos: SliderPhoto[];
  messages: AdminMessage[];
  stats: SiteStats;
}

const BOOTSTRAP_CACHE_KEY = 'gb_study_bootstrap_cache_v1';
const EMBED_ALLOWED_CACHE_KEY = 'gb_embed_allowed_v1';
const EMBED_CACHE_TTL_MS = 30 * 60 * 1000;

let adminBearerToken: string | null = null;
let adminRouteUnlocked = false;
let shieldSolvedToken: string | null = null;
let shieldInFlight: Promise<void> | null = null;
let cachedProof: { ts: number; value: string } | null = null;

let latestBootstrapCache: PublicBootstrapResponse | null = null;
let latestBootstrapAt = 0;
let bootstrapInFlight: Promise<PublicBootstrapResponse> | null = null;

const embedAllowedMemory = new Map<string, { allowed: boolean; cachedAt: number }>();
const preconnectedOrigins = new Set<string>();
const prefetchedEmbedUrls = new Set<string>();

export function setAdminBearerToken(token: string | null): void {
  adminBearerToken = token;
}

export function getAdminBearerToken(): string | null {
  return adminBearerToken;
}

export function unlockAdminRoute(): void {
  adminRouteUnlocked = true;
}

export function lockAdminRoute(): void {
  adminRouteUnlocked = false;
  adminBearerToken = null;
}

export function isAdminRouteUnlocked(): boolean {
  return adminRouteUnlocked;
}

function hydrateEmbedCacheFromStorage(): void {
  if (embedAllowedMemory.size > 0) return;
  try {
    const raw = safeStorage.getItem(EMBED_ALLOWED_CACHE_KEY);
    if (!raw) return;
    const parsed = JSON.parse(raw) as Record<string, { allowed: boolean; cachedAt: number }>;
    const now = Date.now();
    for (const [k, v] of Object.entries(parsed)) {
      if (v && typeof v.allowed === 'boolean' && now - v.cachedAt < EMBED_CACHE_TTL_MS) {
        embedAllowedMemory.set(k, v);
      }
    }
  } catch {
    // ignore corrupt cache
  }
}

function persistEmbedCache(): void {
  try {
    const obj: Record<string, { allowed: boolean; cachedAt: number }> = {};
    const now = Date.now();
    for (const [k, v] of embedAllowedMemory) {
      if (now - v.cachedAt < EMBED_CACHE_TTL_MS) {
        obj[k] = v;
      }
    }
    safeStorage.setItem(EMBED_ALLOWED_CACHE_KEY, JSON.stringify(obj));
  } catch {
    // ignore storage limits
  }
}

export function getCachedEmbedAllowedSync(targetUrl: string): boolean | null {
  hydrateEmbedCacheFromStorage();
  const mem = embedAllowedMemory.get(targetUrl);
  if (mem && Date.now() - mem.cachedAt < EMBED_CACHE_TTL_MS) {
    return mem.allowed;
  }
  const boot = getCachedBootstrapSync();
  const policy = boot?.embedPolicies?.[targetUrl];
  if (policy && typeof window !== 'undefined') {
    const allowed = isOriginAllowedByEmbedPolicy(policy, targetUrl, window.location.origin);
    embedAllowedMemory.set(targetUrl, { allowed, cachedAt: Date.now() });
    return allowed;
  }
  return null;
}

function setCachedEmbedAllowed(targetUrl: string, allowed: boolean): void {
  embedAllowedMemory.set(targetUrl, { allowed, cachedAt: Date.now() });
  persistEmbedCache();
}

export function getCachedBootstrapSync(): PublicBootstrapResponse | null {
  if (latestBootstrapCache) return latestBootstrapCache;
  try {
    const raw = safeStorage.getItem(BOOTSTRAP_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as PublicBootstrapResponse;
    if (parsed && Array.isArray(parsed.apps)) {
      latestBootstrapCache = parsed;
      return parsed;
    }
  } catch {
    // ignore invalid JSON
  }
  return null;
}

export function getCachedAppSync(appId: string): AppItem | null {
  const boot = getCachedBootstrapSync();
  return boot?.apps.find((a) => a.id === appId) ?? null;
}

function saveBootstrapCache(data: PublicBootstrapResponse): void {
  latestBootstrapCache = data;
  latestBootstrapAt = Date.now();
  if (data.embedPolicies && typeof window !== 'undefined') {
    const curOrigin = window.location.origin;
    let updated = false;
    for (const [url, policy] of Object.entries(data.embedPolicies)) {
      if (policy) {
        embedAllowedMemory.set(url, {
          allowed: isOriginAllowedByEmbedPolicy(policy, url, curOrigin),
          cachedAt: Date.now(),
        });
        updated = true;
      }
    }
    if (updated) persistEmbedCache();
  }
  try {
    const serialized = JSON.stringify(data);
    if (serialized.length < 1_500_000) {
      safeStorage.setItem(BOOTSTRAP_CACHE_KEY, serialized);
    }
  } catch {
    // ignore storage quota
  }
}

export function prefetchActivePlatforms(apps: AppItem[]): void {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  const activeApps = apps.filter((a) => a.is_active).slice(0, 12);
  const urlsToWarm: string[] = [];

  for (const app of activeApps) {
    const candidates = [app.app_url, app.app_url_2, app.app_url_3, app.app_url_4]
      .map((u) => normalizeExternalUrl(u))
      .filter((u): u is string => Boolean(u));
    const firstUrl = candidates[0];
    if (!firstUrl) continue;

    try {
      const origin = new URL(firstUrl).origin;
      if (!preconnectedOrigins.has(origin) && preconnectedOrigins.size < 10) {
        preconnectedOrigins.add(origin);
        const link = document.createElement('link');
        link.rel = 'preconnect';
        link.href = origin;
        link.crossOrigin = 'anonymous';
        document.head.appendChild(link);
      }
    } catch {
      // ignore invalid url
    }

    if (getCachedEmbedAllowedSync(firstUrl) === null && !prefetchedEmbedUrls.has(firstUrl)) {
      prefetchedEmbedUrls.add(firstUrl);
      urlsToWarm.push(firstUrl);
    }
  }

  const gbsUrl = 'https://gbstream.pages.dev/';
  if (getCachedEmbedAllowedSync(gbsUrl) === null && !prefetchedEmbedUrls.has(gbsUrl)) {
    prefetchedEmbedUrls.add(gbsUrl);
    urlsToWarm.unshift(gbsUrl);
  }

  if (urlsToWarm.length > 0) {
    window.setTimeout(() => {
      for (const u of urlsToWarm.slice(0, 9)) {
        void api.checkEmbedAllowed(u).catch(() => undefined);
      }
    }, 250);
  }
}

async function computeBrowserProof(): Promise<string> {
  const ts = Math.floor(Date.now() / 1000);
  if (cachedProof && ts - cachedProof.ts < 30) {
    return cachedProof.value;
  }
  const nav = typeof navigator !== 'undefined' ? navigator.userAgent.slice(0, 32) : 'browser';
  const raw = `gb-shield:${ts}:${nav}`;
  try {
    if (typeof crypto !== 'undefined' && crypto.subtle) {
      const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(raw));
      const hex = Array.from(new Uint8Array(buf))
        .slice(0, 8)
        .map((b) => b.toString(16).padStart(2, '0'))
        .join('');
      const value = `${ts}.${hex}`;
      cachedProof = { ts, value };
      return value;
    }
  } catch {
    // fallback below
  }
  const value = `${ts}.gbweb`;
  cachedProof = { ts, value };
  return value;
}

async function ensureShieldCookie(): Promise<void> {
  if (shieldSolvedToken) return;
  if (shieldInFlight) return shieldInFlight;
  shieldInFlight = (async () => {
    try {
      const proof = await computeBrowserProof();
      const res = await fetch('/api/public/shield-handshake', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-GB-Shield': proof,
        },
        body: JSON.stringify({ w: typeof window !== 'undefined' ? window.innerWidth : 1024 }),
      });
      if (res.ok) {
        const data = (await res.json().catch(() => ({}))) as { token?: string };
        if (data.token) shieldSolvedToken = data.token;
      }
    } catch {
      // non-fatal on static hosts
    } finally {
      shieldInFlight = null;
    }
  })();
  return shieldInFlight;
}

async function requestJson<T>(url: string, init?: RequestInit, allowRetry = true): Promise<T> {
  if (url !== '/api/public/shield-handshake' && !shieldSolvedToken && !shieldInFlight) {
    void ensureShieldCookie();
  }
  const headers = new Headers(init?.headers);
  if (!headers.has('Content-Type') && init?.body) {
    headers.set('Content-Type', 'application/json');
  }
  if (shieldSolvedToken) {
    headers.set('X-GB-Shield-Token', shieldSolvedToken);
  }
  headers.set('X-GB-Shield', await computeBrowserProof());

  if (adminBearerToken && url.startsWith('/api/admin')) {
    headers.set('Authorization', `Bearer ${adminBearerToken}`);
  }
  const res = await fetch(url, { ...init, headers });
  const contentType = res.headers.get('content-type') || '';
  if (!contentType.includes('application/json')) {
    throw new Error(`Request failed (${res.status})`);
  }
  const data = (await res.json()) as T & { error?: string; challengeRequired?: boolean };
  if (!res.ok) {
    if (res.status === 403 && data.challengeRequired && allowRetry) {
      shieldSolvedToken = null;
      await ensureShieldCookie();
      return requestJson<T>(url, init, false);
    }
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data;
}

async function readStaticSnapshot(): Promise<PublicBootstrapResponse> {
  const res = await fetch('/bootstrap-snapshot.json', { cache: 'no-store' });
  if (!res.ok) {
    throw new Error(`Snapshot unavailable (${res.status})`);
  }
  return (await res.json()) as PublicBootstrapResponse;
}

async function readBaseBootstrap(): Promise<PublicBootstrapResponse> {
  try {
    return await requestJson<PublicBootstrapResponse>('/api/public/bootstrap', {
      cache: 'no-cache',
    });
  } catch {
    return await readStaticSnapshot();
  }
}

export const api = {
  async getBootstrap(forceFresh = false): Promise<PublicBootstrapResponse> {
    if (!forceFresh && latestBootstrapCache && Date.now() - latestBootstrapAt < 1200) {
      return latestBootstrapCache;
    }
    if (bootstrapInFlight) return bootstrapInFlight;
    bootstrapInFlight = (async () => {
      try {
        const [base, fsCatalog] = await Promise.all([
          readBaseBootstrap(),
          fetchFirestorePublicCatalog().catch(() => null),
        ]);

        const merged: PublicBootstrapResponse = {
          ...base,
          apps:
            fsCatalog && fsCatalog.apps.length > 0
              ? fsCatalog.apps
              : base.apps,
          sliderPhotos:
            fsCatalog && fsCatalog.sliders.length > 0
              ? fsCatalog.sliders
              : base.sliderPhotos,
          messages:
            fsCatalog && fsCatalog.messages.length > 0
              ? fsCatalog.messages
              : base.messages,
          headerTitle: fsCatalog?.config?.headerTitle || base.headerTitle,
          socialLinks: fsCatalog?.config?.socialLinks
            ? { ...base.socialLinks, ...fsCatalog.config.socialLinks }
            : base.socialLinks,
        };

        saveBootstrapCache(merged);
        prefetchActivePlatforms(merged.apps);
        return merged;
      } finally {
        bootstrapInFlight = null;
      }
    })();
    return bootstrapInFlight;
  },

  async getApp(id: string): Promise<{ app: AppItem }> {
    const fsApp = await fetchFirestoreAppById(id).catch(() => null);
    if (fsApp) {
      return { app: fsApp };
    }
    try {
      return await requestJson<{ app: AppItem }>(`/api/public/apps/${encodeURIComponent(id)}`);
    } catch {
      const snap = await readStaticSnapshot();
      const found = snap.apps.find((a) => a.id === id);
      if (!found) throw new Error('App nahi mila.');
      return { app: found };
    }
  },

  async assignAppLink(appId: string): Promise<{ slot: number }> {
    if (appId === 'gb-stream') {
      return { slot: 1 };
    }
    try {
      return await requestJson<{ slot: number }>('/api/public/assign-link', {
        method: 'POST',
        body: JSON.stringify({ appId }),
      });
    } catch {
      return { slot: (Math.floor(Math.random() * 4) % 4) + 1 };
    }
  },

  async checkEmbedAllowed(targetUrl: string): Promise<boolean> {
    const cached = getCachedEmbedAllowedSync(targetUrl);
    if (cached !== null) return cached;

    const currentOrigin = typeof window !== 'undefined' ? window.location.origin : '';
    try {
      const res = await requestJson<{ embeddable?: boolean }>(
        `/api/public/embed-check?url=${encodeURIComponent(targetUrl)}&origin=${encodeURIComponent(currentOrigin)}`,
      );
      if (typeof res.embeddable === 'boolean') {
        setCachedEmbedAllowed(targetUrl, res.embeddable);
        return res.embeddable;
      }
    } catch {
      // fallback to snapshot embedPolicies
    }
    try {
      const snap = await readStaticSnapshot();
      const policy = snap.embedPolicies?.[targetUrl];
      if (policy) {
        const allowed = isOriginAllowedByEmbedPolicy(policy, targetUrl, currentOrigin);
        setCachedEmbedAllowed(targetUrl, allowed);
        return allowed;
      }
    } catch {
      // default allow
    }
    return true;
  },

  async recordVisit(visitorId: string): Promise<void> {
    try {
      await requestJson<{ ok: boolean }>('/api/public/visit', {
        method: 'POST',
        body: JSON.stringify({ visitorId }),
      });
    } catch {
      // non-fatal
    }
  },

  async getMessages(
    visitorId: string,
  ): Promise<{ messages: AdminMessage[]; likedIds: string[] }> {
    const [apiRes, fsCatalog] = await Promise.all([
      requestJson<{ messages: AdminMessage[]; likedIds: string[] }>(
        `/api/public/messages?visitorId=${encodeURIComponent(visitorId)}`,
        { cache: 'no-store' },
      ).catch(() => ({ messages: [] as AdminMessage[], likedIds: [] as string[] })),
      fetchFirestorePublicCatalog().catch(() => null),
    ]);
    const messages =
      fsCatalog && fsCatalog.messages.length > 0 ? fsCatalog.messages : apiRes.messages;
    return {
      messages,
      likedIds: apiRes.likedIds,
    };
  },

  async toggleMessageLike(
    messageId: string,
    visitorId: string,
    action: 'like' | 'unlike',
  ): Promise<{ message: AdminMessage; liked?: boolean; likedIds?: string[] }> {
    const res = await requestJson<{
      message: AdminMessage;
      liked?: boolean;
      likedIds?: string[];
    }>(`/api/public/messages/${encodeURIComponent(messageId)}/like`, {
      method: 'POST',
      body: JSON.stringify({ visitorId, action }),
    });
    notifyTabsOfChange();
    return res;
  },

  // Admin workspace backed by global Cloud Firestore (+ best-effort backend sync)
  async getAdminWorkspace(): Promise<AdminWorkspaceResponse> {
    const [base, backendWs] = await Promise.all([
      readBaseBootstrap(),
      adminBearerToken
        ? requestJson<AdminWorkspaceResponse>('/api/admin/workspace').catch(() => null)
        : Promise.resolve(null),
    ]);

    const seedSocial: Record<SocialPlatform, string> = {
      telegram: base.socialLinks.telegram ?? '',
      youtube: base.socialLinks.youtube ?? '',
      whatsapp: base.socialLinks.whatsapp ?? '',
      instagram: base.socialLinks.instagram ?? '',
      apk: base.socialLinks.apk ?? '',
    };

    await seedInitialCatalogToFirestore({
      apps: base.apps,
      sliders: base.sliderPhotos,
      messages: base.messages ?? [],
      headerTitle: base.headerTitle || '𝐆𝐁 𝐒𝐓𝐔𝐃𝐘',
      socialLinks: seedSocial,
      telegramSubscribers: base.telegramStats?.formatted ?? '',
    });

    const fsAdmin = await fetchFirestoreAdminCatalog();
    const cfg = fsAdmin.config;

    return {
      apps: fsAdmin.apps.length > 0 ? fsAdmin.apps : base.apps,
      linkCounters: backendWs?.linkCounters ?? {},
      headerTitle: cfg?.headerTitle || base.headerTitle || '𝐆𝐁 𝐒𝐓𝐔𝐃𝐘',
      socialLinks: {
        telegram: cfg?.socialLinks.telegram ?? seedSocial.telegram,
        youtube: cfg?.socialLinks.youtube ?? seedSocial.youtube,
        whatsapp: cfg?.socialLinks.whatsapp ?? seedSocial.whatsapp,
        instagram: cfg?.socialLinks.instagram ?? seedSocial.instagram,
        apk: cfg?.socialLinks.apk ?? seedSocial.apk,
      },
      telegramSubscribers: cfg?.telegramSubscribers ?? backendWs?.telegramSubscribers ?? '',
      telegramStats: backendWs?.telegramStats ?? base.telegramStats,
      sliderPhotos: fsAdmin.sliders.length > 0 ? fsAdmin.sliders : base.sliderPhotos,
      messages: fsAdmin.messages.length > 0 ? fsAdmin.messages : base.messages ?? [],
      stats: backendWs?.stats ?? {
        totalUniqueUsers: 0,
        todayUniqueUsers: 0,
        activeNow: 0,
        totalVisits: 0,
      },
    };
  },

  async createApp(payload: Partial<AppItem>, existingCount = 0): Promise<{ app: AppItem }> {
    const id = crypto.randomUUID();
    const newApp: AppItem = {
      id,
      name: (payload.name || 'Study App').trim(),
      label: '',
      description: '',
      logo_url: payload.logo_url ?? null,
      app_url: payload.app_url?.trim() || null,
      app_url_2: payload.app_url_2?.trim() || null,
      app_url_3: payload.app_url_3?.trim() || null,
      app_url_4: payload.app_url_4?.trim() || null,
      tone: 'app-card-amber',
      ring_color: payload.ring_color ?? null,
      open_in_new_tab: Boolean(payload.open_in_new_tab),
      sort_order: typeof payload.sort_order === 'number' ? payload.sort_order : existingCount,
      vip_text: 'VIP',
      open_text: 'OPEN THIS APP',
      is_active: payload.is_active === undefined ? true : Boolean(payload.is_active),
      created_at: new Date().toISOString(),
    };

    await saveFirestoreApp(newApp, true);
    if (adminBearerToken) {
      void requestJson('/api/admin/apps', {
        method: 'POST',
        body: JSON.stringify(payload),
      }).catch(() => undefined);
    }
    latestBootstrapAt = 0;
    notifyTabsOfChange();
    return { app: newApp };
  },

  async updateApp(id: string, existingApp: AppItem, payload: Partial<AppItem>): Promise<{ app: AppItem }> {
    const updated: AppItem = {
      ...existingApp,
      name: (payload.name ?? existingApp.name).trim(),
      logo_url: payload.logo_url === undefined ? existingApp.logo_url : payload.logo_url,
      app_url: payload.app_url !== undefined ? payload.app_url : existingApp.app_url,
      app_url_2: payload.app_url_2 !== undefined ? payload.app_url_2 : existingApp.app_url_2,
      app_url_3: payload.app_url_3 !== undefined ? payload.app_url_3 : existingApp.app_url_3,
      app_url_4: payload.app_url_4 !== undefined ? payload.app_url_4 : existingApp.app_url_4,
      ring_color: payload.ring_color !== undefined ? payload.ring_color : existingApp.ring_color,
      open_in_new_tab:
        payload.open_in_new_tab !== undefined
          ? Boolean(payload.open_in_new_tab)
          : Boolean(existingApp.open_in_new_tab),
      is_active:
        payload.is_active !== undefined ? Boolean(payload.is_active) : existingApp.is_active,
    };

    await saveFirestoreApp(updated, false);
    if (adminBearerToken) {
      void requestJson(`/api/admin/apps/${encodeURIComponent(id)}`, {
        method: 'PUT',
        body: JSON.stringify(payload),
      }).catch(() => undefined);
    }
    latestBootstrapAt = 0;
    notifyTabsOfChange();
    return { app: updated };
  },

  async saveSiteConfig(
    headerTitle: string,
    socialLinks: Record<SocialPlatform, string>,
    telegramSubscribers: string,
  ): Promise<{
    headerTitle: string;
    socialLinks: Record<SocialPlatform, string>;
    telegramSubscribers: string;
    telegramStats?: TelegramStats;
  }> {
    await saveFirestoreSiteConfig(headerTitle, socialLinks, telegramSubscribers);
    let tgStats: TelegramStats | undefined;
    if (adminBearerToken) {
      void requestJson('/api/admin/branding', {
        method: 'PUT',
        body: JSON.stringify({ header_title: headerTitle }),
      }).catch(() => undefined);
      const res = await requestJson<{ telegramStats?: TelegramStats }>('/api/admin/social-links', {
        method: 'PUT',
        body: JSON.stringify({ links: socialLinks, telegramSubscribers }),
      }).catch(() => null);
      tgStats = res?.telegramStats;
    }
    latestBootstrapAt = 0;
    notifyTabsOfChange();
    return {
      headerTitle,
      socialLinks,
      telegramSubscribers,
      telegramStats: tgStats,
    };
  },

  async getTelegramStats(): Promise<{ telegramStats: TelegramStats }> {
    return requestJson<{ telegramStats: TelegramStats }>('/api/public/telegram-stats', {
      cache: 'no-cache',
    });
  },

  async uploadSliderPhotos(
    items: Array<{ image_data: string }>,
    currentPhotos: SliderPhoto[],
  ): Promise<{ sliderPhotos: SliderPhoto[] }> {
    const maxSort = currentPhotos.reduce((m, s) => Math.max(m, s.sort_order), 0);
    const created: SliderPhoto[] = items.map((item, i) => ({
      id: crypto.randomUUID(),
      image_data: item.image_data,
      sort_order: maxSort + i + 1,
      created_at: new Date().toISOString(),
    }));
    for (const s of created) {
      await saveFirestoreSlider(s);
    }
    if (adminBearerToken) {
      void requestJson('/api/admin/slider', {
        method: 'POST',
        body: JSON.stringify({ items }),
      }).catch(() => undefined);
    }
    latestBootstrapAt = 0;
    notifyTabsOfChange();
    return { sliderPhotos: [...currentPhotos, ...created].sort((a, b) => a.sort_order - b.sort_order) };
  },

  async replaceSliderPhoto(
    id: string,
    image_data: string,
    currentPhotos: SliderPhoto[],
  ): Promise<{ sliderPhotos: SliderPhoto[] }> {
    const target = currentPhotos.find((p) => p.id === id);
    if (!target) return { sliderPhotos: currentPhotos };
    const nextSlide: SliderPhoto = { ...target, image_data };
    await saveFirestoreSlider(nextSlide);
    if (adminBearerToken) {
      void requestJson(`/api/admin/slider/${encodeURIComponent(id)}`, {
        method: 'PUT',
        body: JSON.stringify({ image_data }),
      }).catch(() => undefined);
    }
    latestBootstrapAt = 0;
    notifyTabsOfChange();
    return {
      sliderPhotos: currentPhotos.map((p) => (p.id === id ? nextSlide : p)),
    };
  },

  async reorderSliderPhoto(
    id: string,
    direction: -1 | 1,
    currentPhotos: SliderPhoto[],
  ): Promise<{ sliderPhotos: SliderPhoto[] }> {
    const sorted = [...currentPhotos].sort((a, b) => a.sort_order - b.sort_order);
    const idx = sorted.findIndex((s) => s.id === id);
    const target = idx + (direction === -1 ? -1 : 1);
    if (idx < 0 || target < 0 || target >= sorted.length) {
      return { sliderPhotos: sorted };
    }
    const [moved] = sorted.splice(idx, 1);
    sorted.splice(target, 0, moved);
    const updated = sorted.map((s, i) => ({ ...s, sort_order: i + 1 }));
    for (const s of updated) {
      await saveFirestoreSlider(s);
    }
    if (adminBearerToken) {
      void requestJson('/api/admin/slider/reorder', {
        method: 'POST',
        body: JSON.stringify({ id, direction }),
      }).catch(() => undefined);
    }
    latestBootstrapAt = 0;
    notifyTabsOfChange();
    return { sliderPhotos: updated };
  },

  async deleteSliderPhoto(
    id: string,
    currentPhotos: SliderPhoto[],
  ): Promise<{ sliderPhotos: SliderPhoto[] }> {
    await deleteFirestoreSlider(id);
    if (adminBearerToken) {
      void requestJson(`/api/admin/slider/${encodeURIComponent(id)}`, {
        method: 'DELETE',
      }).catch(() => undefined);
    }
    latestBootstrapAt = 0;
    notifyTabsOfChange();
    return { sliderPhotos: currentPhotos.filter((s) => s.id !== id) };
  },

  async createMessage(
    title: string,
    body: string,
    currentMessages: AdminMessage[],
  ): Promise<{ messages: AdminMessage[] }> {
    const now = new Date().toISOString();
    const created: AdminMessage = {
      id: crypto.randomUUID(),
      title: title || 'GB STUDY Notice',
      body,
      likes: 0,
      is_permanent: false,
      created_at: now,
      updated_at: now,
    };
    await saveFirestoreMessage(created);
    if (adminBearerToken) {
      void requestJson('/api/admin/messages', {
        method: 'POST',
        body: JSON.stringify({ title, body }),
      }).catch(() => undefined);
    }
    latestBootstrapAt = 0;
    notifyTabsOfChange();
    return { messages: [created, ...currentMessages] };
  },

  async updateMessage(
    id: string,
    title: string,
    body: string,
    currentMessages: AdminMessage[],
  ): Promise<{ messages: AdminMessage[] }> {
    const existing = currentMessages.find((m) => m.id === id);
    if (!existing) return { messages: currentMessages };
    const updated: AdminMessage = {
      ...existing,
      title: title || 'GB STUDY Notice',
      body,
      updated_at: new Date().toISOString(),
    };
    await saveFirestoreMessage(updated);
    if (adminBearerToken) {
      void requestJson(`/api/admin/messages/${encodeURIComponent(id)}`, {
        method: 'PUT',
        body: JSON.stringify({ title, body }),
      }).catch(() => undefined);
    }
    latestBootstrapAt = 0;
    notifyTabsOfChange();
    return {
      messages: currentMessages.map((m) => (m.id === id ? updated : m)),
    };
  },

  async deleteMessage(
    id: string,
    currentMessages: AdminMessage[],
  ): Promise<{ messages: AdminMessage[] }> {
    await deleteFirestoreMessage(id);
    if (adminBearerToken) {
      void requestJson(`/api/admin/messages/${encodeURIComponent(id)}`, {
        method: 'DELETE',
      }).catch(() => undefined);
    }
    latestBootstrapAt = 0;
    notifyTabsOfChange();
    return { messages: currentMessages.filter((m) => m.id !== id) };
  },
};

function notifyTabsOfChange(): void {
  try {
    if (typeof BroadcastChannel !== 'undefined') {
      const ch = new BroadcastChannel('gb-study-live-sync');
      ch.postMessage({ updatedAt: Date.now() });
      ch.close();
    }
  } catch {
    // ignore BroadcastChannel errors
  }
}

export function subscribeLiveUpdates(onChange: () => void): () => void {
  const onFocus = () => {
    if (!document.hidden) onChange();
  };
  window.addEventListener('focus', onFocus);
  document.addEventListener('visibilitychange', onFocus);

  let unsubFirestore: (() => void) | null = null;
  try {
    unsubFirestore = subscribeFirestorePublicCatalog(() => {
      latestBootstrapAt = 0;
      onChange();
    });
  } catch {
    unsubFirestore = null;
  }

  let es: EventSource | null = null;
  try {
    if (typeof EventSource !== 'undefined') {
      es = new EventSource('/api/public/events');
      es.addEventListener('update', () => onChange());
      es.addEventListener('edge', () => {
        es?.close();
        es = null;
      });
    }
  } catch {
    es = null;
  }

  let ch: BroadcastChannel | null = null;
  try {
    if (typeof BroadcastChannel !== 'undefined') {
      ch = new BroadcastChannel('gb-study-live-sync');
      ch.onmessage = () => onChange();
    }
  } catch {
    ch = null;
  }

  return () => {
    window.removeEventListener('focus', onFocus);
    document.removeEventListener('visibilitychange', onFocus);
    unsubFirestore?.();
    es?.close();
    ch?.close();
  };
}
