import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  type Unsubscribe,
} from 'firebase/firestore';
import {
  firebaseAuth,
  firestoreDb,
  handleFirestoreError,
  OperationType,
} from './firebase';
import type {
  AdminMessage,
  AppItem,
  SliderPhoto,
  SocialLinksMap,
  SocialPlatform,
} from './types';

export const PRIMARY_ADMIN_EMAILS = new Set([
  'pwgb98936@gmail.com',
  'sarvottamyadav789@gmail.com',
]);

export interface FirestoreSiteConfig {
  headerTitle: string;
  socialLinks: SocialLinksMap;
  telegramSubscribers: string;
}

export interface FirestoreCatalogSnapshot {
  apps: AppItem[];
  sliders: SliderPhoto[];
  messages: AdminMessage[];
  config: FirestoreSiteConfig | null;
}

function clampString(value: unknown, maxLen: number): string {
  if (typeof value !== 'string') return '';
  return value.trim().slice(0, maxLen);
}

function clampOptionalString(value: unknown, maxLen: number): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  return trimmed ? trimmed.slice(0, maxLen) : null;
}

function isValidFirestoreId(id: string): boolean {
  return /^[a-zA-Z0-9_-]{1,128}$/.test(id);
}

function normalizeDocToApp(raw: Record<string, unknown>, docId: string): AppItem {
  return {
    id: typeof raw.id === 'string' && raw.id ? raw.id : docId,
    name: typeof raw.name === 'string' ? raw.name : 'Study App',
    label: typeof raw.label === 'string' ? raw.label : '',
    description: typeof raw.description === 'string' ? raw.description : '',
    logo_url: typeof raw.logo_url === 'string' && raw.logo_url ? raw.logo_url : null,
    app_url: typeof raw.app_url === 'string' && raw.app_url ? raw.app_url : null,
    app_url_2: typeof raw.app_url_2 === 'string' && raw.app_url_2 ? raw.app_url_2 : null,
    app_url_3: typeof raw.app_url_3 === 'string' && raw.app_url_3 ? raw.app_url_3 : null,
    app_url_4: typeof raw.app_url_4 === 'string' && raw.app_url_4 ? raw.app_url_4 : null,
    tone: typeof raw.tone === 'string' && raw.tone ? raw.tone : 'app-card-amber',
    ring_color: typeof raw.ring_color === 'string' && raw.ring_color ? raw.ring_color : null,
    open_in_new_tab: Boolean(raw.open_in_new_tab),
    sort_order: typeof raw.sort_order === 'number' ? raw.sort_order : 0,
    vip_text: typeof raw.vip_text === 'string' && raw.vip_text ? raw.vip_text : 'VIP',
    open_text: typeof raw.open_text === 'string' && raw.open_text ? raw.open_text : 'OPEN THIS APP',
    is_active: raw.is_active !== false,
    created_at:
      typeof raw.created_at === 'string' && raw.created_at
        ? raw.created_at
        : new Date().toISOString(),
  };
}

function normalizeDocToSlider(raw: Record<string, unknown>, docId: string): SliderPhoto {
  return {
    id: typeof raw.id === 'string' && raw.id ? raw.id : docId,
    image_data: typeof raw.image_data === 'string' ? raw.image_data : '',
    sort_order: typeof raw.sort_order === 'number' ? raw.sort_order : 0,
    created_at:
      typeof raw.created_at === 'string' && raw.created_at
        ? raw.created_at
        : new Date().toISOString(),
  };
}

function normalizeDocToMessage(raw: Record<string, unknown>, docId: string): AdminMessage {
  return {
    id: typeof raw.id === 'string' && raw.id ? raw.id : docId,
    title: typeof raw.title === 'string' ? raw.title : 'GB STUDY Notice',
    body: typeof raw.body === 'string' ? raw.body : '',
    likes: typeof raw.likes === 'number' ? raw.likes : 0,
    is_permanent: Boolean(raw.is_permanent),
    created_at:
      typeof raw.created_at === 'string' && raw.created_at
        ? raw.created_at
        : new Date().toISOString(),
    updated_at:
      typeof raw.created_at === 'string' && raw.created_at
        ? raw.created_at
        : new Date().toISOString(),
  };
}

function sortApps(list: AppItem[]): AppItem[] {
  return [...list].sort((a, b) => a.sort_order - b.sort_order);
}

function sortMessages(list: AdminMessage[]): AdminMessage[] {
  return [...list].sort((a, b) => {
    const pinDiff = (b.is_permanent ? 1 : 0) - (a.is_permanent ? 1 : 0);
    if (pinDiff !== 0) return pinDiff;
    return b.created_at.localeCompare(a.created_at);
  });
}

export function isCurrentUserPrimaryAdmin(): boolean {
  const user = firebaseAuth.currentUser;
  const email = user?.email?.trim().toLowerCase() || '';
  return Boolean(user && user.emailVerified && PRIMARY_ADMIN_EMAILS.has(email));
}

export async function checkCurrentUserAdminAccess(): Promise<boolean> {
  const user = firebaseAuth.currentUser;
  if (!user || !user.emailVerified) return false;
  if (isCurrentUserPrimaryAdmin()) return true;
  if (!isValidFirestoreId(user.uid)) return false;
  try {
    const snap = await getDoc(doc(firestoreDb, 'admins', user.uid));
    return snap.exists();
  } catch {
    return false;
  }
}

export async function fetchFirestorePublicCatalog(): Promise<FirestoreCatalogSnapshot> {
  let apps: AppItem[] = [];
  let sliders: SliderPhoto[] = [];
  let messages: AdminMessage[] = [];
  let config: FirestoreSiteConfig | null = null;

  try {
    const appsSnap = await getDocs(
      query(collection(firestoreDb, 'apps'), where('is_active', '==', true), limit(100)),
    );
    apps = sortApps(
      appsSnap.docs.map((d) => normalizeDocToApp(d.data() as Record<string, unknown>, d.id)),
    );
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'apps');
  }

  try {
    const cfgSnap = await getDoc(doc(firestoreDb, 'config', 'site'));
    if (cfgSnap.exists()) {
      const data = cfgSnap.data() as Record<string, unknown>;
      config = {
        headerTitle: clampString(data.headerTitle, 64) || '𝐆𝐁 𝐒𝐓𝐔𝐃𝐘',
        telegramSubscribers: clampString(data.telegramSubscribers, 32),
        socialLinks: {
          telegram: clampString(data.telegram, 2048),
          youtube: clampString(data.youtube, 2048),
          whatsapp: clampString(data.whatsapp, 2048),
          instagram: clampString(data.instagram, 2048),
          apk: clampString(data.apk, 2048),
        },
      };
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, 'config/site');
  }

  try {
    const slidersSnap = await getDocs(
      query(collection(firestoreDb, 'sliders'), where('sort_order', '>=', 0), limit(30)),
    );
    sliders = [...slidersSnap.docs]
      .map((d) => normalizeDocToSlider(d.data() as Record<string, unknown>, d.id))
      .sort((a, b) => a.sort_order - b.sort_order);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'sliders');
  }

  try {
    const msgsSnap = await getDocs(
      query(collection(firestoreDb, 'messages'), where('is_published', '==', true), limit(50)),
    );
    messages = sortMessages(
      msgsSnap.docs.map((d) => normalizeDocToMessage(d.data() as Record<string, unknown>, d.id)),
    );
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'messages');
  }

  return { apps, sliders, messages, config };
}

export async function fetchFirestoreAdminCatalog(): Promise<{
  apps: AppItem[];
  sliders: SliderPhoto[];
  messages: AdminMessage[];
  config: FirestoreSiteConfig | null;
}> {
  const isAdmin = await checkCurrentUserAdminAccess();
  if (!isAdmin) {
    throw new Error('Admin permission required.');
  }

  let apps: AppItem[] = [];
  let sliders: SliderPhoto[] = [];
  let messages: AdminMessage[] = [];
  let config: FirestoreSiteConfig | null = null;

  try {
    const appsSnap = await getDocs(query(collection(firestoreDb, 'apps'), limit(100)));
    apps = sortApps(
      appsSnap.docs.map((d) => normalizeDocToApp(d.data() as Record<string, unknown>, d.id)),
    );
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'apps');
  }

  try {
    const cfgSnap = await getDoc(doc(firestoreDb, 'config', 'site'));
    if (cfgSnap.exists()) {
      const data = cfgSnap.data() as Record<string, unknown>;
      config = {
        headerTitle: clampString(data.headerTitle, 64) || '𝐆𝐁 𝐒𝐓𝐔𝐃𝐘',
        telegramSubscribers: clampString(data.telegramSubscribers, 32),
        socialLinks: {
          telegram: clampString(data.telegram, 2048),
          youtube: clampString(data.youtube, 2048),
          whatsapp: clampString(data.whatsapp, 2048),
          instagram: clampString(data.instagram, 2048),
          apk: clampString(data.apk, 2048),
        },
      };
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, 'config/site');
  }

  try {
    const slidersSnap = await getDocs(query(collection(firestoreDb, 'sliders'), limit(30)));
    sliders = [...slidersSnap.docs]
      .map((d) => normalizeDocToSlider(d.data() as Record<string, unknown>, d.id))
      .sort((a, b) => a.sort_order - b.sort_order);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'sliders');
  }

  try {
    const msgsSnap = await getDocs(query(collection(firestoreDb, 'messages'), limit(50)));
    messages = sortMessages(
      msgsSnap.docs.map((d) => normalizeDocToMessage(d.data() as Record<string, unknown>, d.id)),
    );
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'messages');
  }

  return { apps, sliders, messages, config };
}

export async function fetchFirestoreAppById(id: string): Promise<AppItem | null> {
  if (!isValidFirestoreId(id)) return null;
  const path = `apps/${id}`;
  try {
    const snap = await getDoc(doc(firestoreDb, 'apps', id));
    if (!snap.exists()) return null;
    return normalizeDocToApp(snap.data() as Record<string, unknown>, snap.id);
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, path);
  }
}

export function subscribeFirestorePublicCatalog(onChange: () => void): Unsubscribe {
  const unsubApps = onSnapshot(
    query(collection(firestoreDb, 'apps'), where('is_active', '==', true), limit(100)),
    () => onChange(),
    (error) => {
      handleFirestoreError(error, OperationType.LIST, 'apps');
    },
  );
  const unsubConfig = onSnapshot(
    doc(firestoreDb, 'config', 'site'),
    () => onChange(),
    (error) => {
      handleFirestoreError(error, OperationType.GET, 'config/site');
    },
  );
  const unsubMsgs = onSnapshot(
    query(collection(firestoreDb, 'messages'), where('is_published', '==', true), limit(50)),
    () => onChange(),
    (error) => {
      handleFirestoreError(error, OperationType.LIST, 'messages');
    },
  );

  return () => {
    unsubApps();
    unsubConfig();
    unsubMsgs();
  };
}

function buildAppWritePayload(app: AppItem, uid: string) {
  const safeLogo =
    app.logo_url && app.logo_url.length <= 590_000
      ? app.logo_url
      : '/logos/physics-w-logo.jpg';

  return {
    id: clampString(app.id, 128),
    name: clampString(app.name, 120) || 'Study App',
    label: clampString(app.label, 80),
    description: clampString(app.description, 300),
    logo_url: safeLogo,
    app_url: clampOptionalString(app.app_url, 2048),
    app_url_2: clampOptionalString(app.app_url_2, 2048),
    app_url_3: clampOptionalString(app.app_url_3, 2048),
    app_url_4: clampOptionalString(app.app_url_4, 2048),
    tone: clampString(app.tone, 64) || 'app-card-amber',
    ring_color: clampOptionalString(app.ring_color, 64),
    open_in_new_tab: Boolean(app.open_in_new_tab),
    sort_order: Math.max(0, Math.min(10000, Number(app.sort_order) || 0)),
    vip_text: clampString(app.vip_text, 32) || 'VIP',
    open_text: clampString(app.open_text, 64) || 'OPEN THIS APP',
    is_active: Boolean(app.is_active),
    created_at: clampString(app.created_at, 64) || new Date().toISOString(),
    updatedAt: serverTimestamp(),
    updatedBy: uid,
  };
}

export async function saveFirestoreApp(app: AppItem, isCreate: boolean): Promise<void> {
  const uid = firebaseAuth.currentUser?.uid;
  if (!uid) throw new Error('Google Admin sign in required.');
  if (!isValidFirestoreId(app.id)) throw new Error('Invalid platform ID.');

  const ref = doc(firestoreDb, 'apps', app.id);
  const full = buildAppWritePayload(app, uid);

  try {
    if (isCreate) {
      await setDoc(ref, full);
    } else {
      const existing = await getDoc(ref);
      if (!existing.exists()) {
        await setDoc(ref, full);
      } else {
        await updateDoc(ref, {
          name: full.name,
          label: full.label,
          description: full.description,
          logo_url: full.logo_url,
          app_url: full.app_url,
          app_url_2: full.app_url_2,
          app_url_3: full.app_url_3,
          app_url_4: full.app_url_4,
          tone: full.tone,
          ring_color: full.ring_color,
          open_in_new_tab: full.open_in_new_tab,
          sort_order: full.sort_order,
          vip_text: full.vip_text,
          open_text: full.open_text,
          is_active: full.is_active,
          updatedAt: serverTimestamp(),
          updatedBy: uid,
        });
      }
    }
  } catch (err) {
    handleFirestoreError(err, isCreate ? OperationType.CREATE : OperationType.UPDATE, `apps/${app.id}`);
  }
}

export async function saveFirestoreSiteConfig(
  headerTitle: string,
  socialLinks: Record<SocialPlatform, string>,
  telegramSubscribers: string,
): Promise<void> {
  const uid = firebaseAuth.currentUser?.uid;
  if (!uid) throw new Error('Google Admin sign in required.');

  const ref = doc(firestoreDb, 'config', 'site');
  const payload = {
    headerTitle: clampString(headerTitle, 64) || '𝐆𝐁 𝐒𝐓𝐔𝐃𝐘',
    telegram: clampString(socialLinks.telegram, 2048),
    youtube: clampString(socialLinks.youtube, 2048),
    whatsapp: clampString(socialLinks.whatsapp, 2048),
    instagram: clampString(socialLinks.instagram, 2048),
    apk: clampString(socialLinks.apk, 2048),
    telegramSubscribers: clampString(telegramSubscribers, 32),
    updatedAt: serverTimestamp(),
    updatedBy: uid,
  };

  try {
    const existing = await getDoc(ref);
    if (existing.exists()) {
      await updateDoc(ref, payload);
    } else {
      await setDoc(ref, payload);
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'config/site');
  }
}

export async function saveFirestoreSlider(slide: SliderPhoto): Promise<void> {
  const uid = firebaseAuth.currentUser?.uid;
  if (!uid) throw new Error('Google Admin sign in required.');
  if (!isValidFirestoreId(slide.id)) return;
  if (!slide.image_data || slide.image_data.length > 740_000) return;

  const ref = doc(firestoreDb, 'sliders', slide.id);
  try {
    const existing = await getDoc(ref);
    if (existing.exists()) {
      await updateDoc(ref, {
        image_data: slide.image_data,
        sort_order: Math.max(0, Math.min(1000, slide.sort_order)),
        updatedAt: serverTimestamp(),
        updatedBy: uid,
      });
    } else {
      await setDoc(ref, {
        id: slide.id,
        image_data: slide.image_data,
        sort_order: Math.max(0, Math.min(1000, slide.sort_order)),
        created_at: clampString(slide.created_at, 64) || new Date().toISOString(),
        updatedAt: serverTimestamp(),
        updatedBy: uid,
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `sliders/${slide.id}`);
  }
}

export async function deleteFirestoreSlider(id: string): Promise<void> {
  const uid = firebaseAuth.currentUser?.uid;
  if (!uid || !isValidFirestoreId(id)) return;
  try {
    await deleteDoc(doc(firestoreDb, 'sliders', id));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `sliders/${id}`);
  }
}

export async function saveFirestoreMessage(msg: AdminMessage): Promise<void> {
  const uid = firebaseAuth.currentUser?.uid;
  if (!uid || !isValidFirestoreId(msg.id)) return;
  const ref = doc(firestoreDb, 'messages', msg.id);
  try {
    const existing = await getDoc(ref);
    if (existing.exists()) {
      await updateDoc(ref, {
        title: clampString(msg.title, 120) || 'GB STUDY Notice',
        body: clampString(msg.body, 2500),
        likes: Math.max(0, Number(msg.likes) || 0),
        is_published: true,
        updatedAt: serverTimestamp(),
        updatedBy: uid,
      });
    } else {
      await setDoc(ref, {
        id: msg.id,
        title: clampString(msg.title, 120) || 'GB STUDY Notice',
        body: clampString(msg.body, 2500),
        likes: Math.max(0, Number(msg.likes) || 0),
        is_permanent: Boolean(msg.is_permanent),
        is_published: true,
        created_at: clampString(msg.created_at, 64) || new Date().toISOString(),
        updatedAt: serverTimestamp(),
        updatedBy: uid,
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `messages/${msg.id}`);
  }
}

export async function deleteFirestoreMessage(id: string): Promise<void> {
  const uid = firebaseAuth.currentUser?.uid;
  if (!uid || !isValidFirestoreId(id)) return;
  try {
    await deleteDoc(doc(firestoreDb, 'messages', id));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `messages/${id}`);
  }
}

export async function seedInitialCatalogToFirestore(seed: {
  apps: AppItem[];
  sliders: SliderPhoto[];
  messages: AdminMessage[];
  headerTitle: string;
  socialLinks: Record<SocialPlatform, string>;
  telegramSubscribers: string;
}): Promise<void> {
  const uid = firebaseAuth.currentUser?.uid;
  if (!uid) return;

  const probe = await getDocs(query(collection(firestoreDb, 'apps'), limit(1)));
  if (!probe.empty) return;

  for (const app of seed.apps.slice(0, 10)) {
    await saveFirestoreApp(app, true);
  }
  await saveFirestoreSiteConfig(
    seed.headerTitle,
    seed.socialLinks,
    seed.telegramSubscribers,
  );
  for (const slide of seed.sliders.slice(0, 5)) {
    await saveFirestoreSlider(slide);
  }
  for (const msg of seed.messages.slice(0, 5)) {
    await saveFirestoreMessage(msg);
  }
}
