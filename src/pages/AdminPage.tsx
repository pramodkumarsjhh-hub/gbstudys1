import React, { useEffect, useRef, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut } from 'firebase/auth';
import {
  Activity,
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  BarChart3,
  CalendarCheck,
  Check,
  Copy,
  Download,
  ExternalLink,
  Heart,
  ImagePlus,
  LogOut,
  MessageCircleHeart,
  Palette,
  Pencil,
  Plus,
  RefreshCw,
  Save,
  Send,
  ShieldCheck,
  Trash2,
  Upload,
  Users,
  X,
} from 'lucide-react';
import { Link, useNavigate } from '../lib/router';
import {
  api,
  lockAdminRoute,
  setAdminBearerToken,
  subscribeLiveUpdates,
} from '../lib/api';
import {
  FIREBASE_CONSOLE_AUTH_SETTINGS_URL,
  firebaseAuth,
  googleProvider,
} from '../lib/firebase';
import { checkCurrentUserAdminAccess } from '../lib/firestoreStore';
import { COVER_COLOR_PRESETS, resolveCoverStyle, sanitizeCoverColor } from '../lib/coverColors';
import type {
  AdminMessage,
  AppItem,
  SiteStats,
  SliderPhoto,
  SocialPlatform,
  TelegramStats,
} from '../lib/types';
import { SafeAppLogo } from '../components/BrandLogo';
import { Button, Input, Switch } from '../components/UiPrimitives';

interface AppFormState {
  name: string;
  logo_url: string | null;
  app_url: string;
  app_url_2: string;
  app_url_3: string;
  app_url_4: string;
  ring_color: string | null;
  open_in_new_tab: boolean;
  is_active: boolean;
}

const EMPTY_APP_FORM: AppFormState = {
  name: '',
  logo_url: null,
  app_url: '',
  app_url_2: '',
  app_url_3: '',
  app_url_4: '',
  ring_color: null,
  open_in_new_tab: false,
  is_active: true,
};

const SOCIAL_FIELDS: Array<{
  key: SocialPlatform;
  label: string;
  placeholder: string;
}> = [
  { key: 'telegram', label: 'Telegram', placeholder: 'https://t.me/yourname' },
  { key: 'youtube', label: 'YouTube', placeholder: 'https://youtube.com/@yourname' },
  { key: 'whatsapp', label: 'WhatsApp', placeholder: 'https://wa.me/919999999999' },
  { key: 'instagram', label: 'Instagram', placeholder: 'https://instagram.com/yourname' },
];

function resizeImageToJpegDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('File read failed'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Invalid image'));
      img.onload = () => {
        const scale = Math.min(1, 1200 / img.width);
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas error'));
          return;
        }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL('image/jpeg', 0.8));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

function SliderAdminSection({
  initialPhotos,
  onPhotosChange,
}: {
  initialPhotos: SliderPhoto[];
  onPhotosChange: (next: SliderPhoto[]) => void;
}) {
  const [photos, setPhotos] = useState<SliderPhoto[]>(initialPhotos);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [ok, setOk] = useState('');

  const uploadInputRef = useRef<HTMLInputElement | null>(null);
  const replaceInputRef = useRef<HTMLInputElement | null>(null);
  const replaceIdRef = useRef<string | null>(null);

  useEffect(() => {
    setPhotos(initialPhotos);
  }, [initialPhotos]);

  async function runAction(task: () => Promise<SliderPhoto[]>, successText: string) {
    setBusy(true);
    setErr('');
    setOk('');
    try {
      const next = await task();
      setPhotos(next);
      onPhotosChange(next);
      setOk(successText);
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Error');
    } finally {
      setBusy(false);
    }
  }

  async function handleUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files ?? []);
    e.target.value = '';
    if (!files.length) return;
    await runAction(async () => {
      const items = await Promise.all(
        files.map(async (f) => ({ image_data: await resizeImageToJpegDataUrl(f) })),
      );
      const res = await api.uploadSliderPhotos(items, photos);
      return res.sliderPhotos;
    }, 'Photo upload ho gaya — ab sabhi users ko live dikh raha hai.');
  }

  async function handleReplace(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    const id = replaceIdRef.current;
    if (!file || !id) return;
    await runAction(async () => {
      const dataUrl = await resizeImageToJpegDataUrl(file);
      const res = await api.replaceSliderPhoto(id, dataUrl, photos);
      return res.sliderPhotos;
    }, 'Photo badal diya — sabhi users par live update ho gaya.');
  }

  async function handleDelete(id: string) {
    if (!window.confirm('Ye carousel photo delete karein?')) return;
    await runAction(async () => {
      const res = await api.deleteSliderPhoto(id, photos);
      return res.sliderPhotos;
    }, 'Photo delete ho gaya.');
  }

  async function handleMove(id: string, direction: -1 | 1) {
    await runAction(async () => {
      const res = await api.reorderSliderPhoto(id, direction, photos);
      return res.sliderPhotos;
    }, 'Order update ho gaya.');
  }

  return (
    <section className="admin-editor">
      <div className="admin-section-heading">
        <div>
          <span className="section-kicker">HOME SLIDER</span>
          <h2>Slide photos</h2>
          <p className="admin-section-note">
            Home page ke carousel me yahi photos sabhi users ko tab tak dikhenge jab tak aap
            khud change na karein. Best size: 1200×600 (2:1).
          </p>
        </div>
      </div>

      <div className="admin-form admin-card-form">
        <input
          ref={uploadInputRef}
          type="file"
          accept="image/*"
          multiple
          hidden
          onChange={(e) => void handleUpload(e)}
        />
        <input
          ref={replaceInputRef}
          type="file"
          accept="image/*"
          hidden
          onChange={(e) => void handleReplace(e)}
        />

        {photos.length === 0 && (
          <p className="admin-section-note">Abhi koi photo nahi hai.</p>
        )}

        <div className="slider-admin-grid">
          {photos.map((photo, index) => (
            <div key={photo.id} className="slider-admin-item">
              <img
                src={photo.image_data}
                alt={`Slide ${index + 1}`}
                referrerPolicy="no-referrer"
              />
              <div className="slider-admin-actions">
                <Button
                  type="button"
                  size="icon"
                  variant="ghost"
                  disabled={busy || index === 0}
                  onClick={() => void handleMove(photo.id, -1)}
                  aria-label="Upar"
                >
                  <ArrowUp size={15} />
                </Button>
                <Button
                  type="button"
                  size="icon"
                  variant="ghost"
                  disabled={busy || index === photos.length - 1}
                  onClick={() => void handleMove(photo.id, 1)}
                  aria-label="Neeche"
                >
                  <ArrowDown size={15} />
                </Button>
                <Button
                  type="button"
                  size="icon"
                  variant="ghost"
                  disabled={busy}
                  onClick={() => {
                    replaceIdRef.current = photo.id;
                    replaceInputRef.current?.click();
                  }}
                  aria-label="Edit"
                >
                  <Pencil size={15} />
                </Button>
                <Button
                  type="button"
                  size="icon"
                  variant="ghost"
                  disabled={busy}
                  onClick={() => void handleDelete(photo.id)}
                  aria-label="Delete"
                >
                  <Trash2 size={15} />
                </Button>
              </div>
            </div>
          ))}
        </div>

        {err && <p className="form-error">{err}</p>}
        {ok && <p className="form-success">{ok}</p>}

        <div className="admin-form-actions admin-card-form-actions">
          <Button
            type="button"
            className="app-open-btn"
            disabled={busy}
            onClick={() => uploadInputRef.current?.click()}
          >
            {busy ? (
              'Please wait...'
            ) : (
              <>
                <ImagePlus size={15} /> Upload photo
              </>
            )}
          </Button>
        </div>
      </div>
    </section>
  );
}

export function AdminPage() {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [authenticated, setAuthenticated] = useState(false);
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState('');
  const [unauthorizedDomainHost, setUnauthorizedDomainHost] = useState<string | null>(null);
  const [copiedDomain, setCopiedDomain] = useState(false);
  const [signedInEmail, setSignedInEmail] = useState<string | null>(null);

  const [apps, setApps] = useState<AppItem[]>([]);
  const [linkCounters, setLinkCounters] = useState<Record<string, [number, number, number, number]>>({});
  const [sliderPhotos, setSliderPhotos] = useState<SliderPhoto[]>([]);
  const [messages, setMessages] = useState<AdminMessage[]>([]);
  const [stats, setStats] = useState<SiteStats>({
    totalUniqueUsers: 0,
    todayUniqueUsers: 0,
    activeNow: 0,
    totalVisits: 0,
  });
  const [refreshingStats, setRefreshingStats] = useState(false);

  const [msgTitle, setMsgTitle] = useState('');
  const [msgBody, setMsgBody] = useState('');
  const [editingMsgId, setEditingMsgId] = useState<string | null>(null);
  const [savingMsg, setSavingMsg] = useState(false);
  const [msgOk, setMsgOk] = useState('');
  const [msgErr, setMsgErr] = useState('');

  const [form, setForm] = useState<AppFormState>(EMPTY_APP_FORM);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [savingApp, setSavingApp] = useState(false);
  const [appOk, setAppOk] = useState('');
  const [appErr, setAppErr] = useState('');
  const logoInputRef = useRef<HTMLInputElement | null>(null);

  const [headerTitle, setHeaderTitle] = useState('𝐆𝐁 𝐒𝐓𝐔𝐃𝐘');
  const [savingHeader, setSavingHeader] = useState(false);
  const [headerOk, setHeaderOk] = useState('');
  const [headerErr, setHeaderErr] = useState('');

  const [socialLinks, setSocialLinks] = useState<Record<SocialPlatform, string>>({
    telegram: '',
    youtube: '',
    whatsapp: '',
    instagram: '',
    apk: '',
  });
  const [telegramSubscribers, setTelegramSubscribers] = useState('');
  const [telegramStats, setTelegramStats] = useState<TelegramStats | null>(null);
  const [savingSocial, setSavingSocial] = useState(false);
  const [socialOk, setSocialOk] = useState('');
  const [socialErr, setSocialErr] = useState('');

  useEffect(() => {
    document.title = 'Admin Panel — GB STUDY';
  }, []);

  async function loadWorkspace() {
    const data = await api.getAdminWorkspace();
    setApps(data.apps);
    setLinkCounters(data.linkCounters);
    setHeaderTitle(data.headerTitle);
    setSocialLinks({
      telegram: data.socialLinks.telegram ?? '',
      youtube: data.socialLinks.youtube ?? '',
      whatsapp: data.socialLinks.whatsapp ?? '',
      instagram: data.socialLinks.instagram ?? '',
      apk: data.socialLinks.apk ?? '',
    });
    setTelegramSubscribers(data.telegramSubscribers ?? '');
    setTelegramStats(data.telegramStats ?? null);
    setSliderPhotos(data.sliderPhotos);
    setMessages(data.messages ?? []);
    if (data.stats) setStats(data.stats);
  }

  useEffect(() => {
    let active = true;
    const unsub = onAuthStateChanged(firebaseAuth, async (user) => {
      if (!active) return;
      if (!user) {
        setSignedInEmail(null);
        setAuthenticated(false);
        setLoading(false);
        return;
      }
      setSignedInEmail(user.email || null);
      try {
        const isAllowed = await checkCurrentUserAdminAccess();
        if (!active) return;
        if (isAllowed) {
          setAuthError('');
          setUnauthorizedDomainHost(null);
          setAuthenticated(true);
          await loadWorkspace();
        } else {
          setAuthenticated(false);
          setAuthError(
            `Google account (${user.email || 'unknown'}) Admin list me nahi hai. Authorised Admin Gmail se sign in karein.`,
          );
        }
      } catch (err) {
        if (!active) return;
        setAuthenticated(false);
        setAuthError(err instanceof Error ? err.message : 'Admin workspace load failed.');
      } finally {
        if (active) setLoading(false);
      }
    });
    return () => {
      active = false;
      unsub();
    };
  }, []);

  useEffect(() => {
    if (!authenticated) return;
    return subscribeLiveUpdates(() => {
      void api
        .getAdminWorkspace()
        .then((data) => {
          setApps(data.apps);
          setMessages(data.messages ?? []);
          if (data.stats) setStats(data.stats);
          setLinkCounters(data.linkCounters);
        })
        .catch(() => undefined);
    });
  }, [authenticated]);

  async function handleGoogleSignIn() {
    setAuthBusy(true);
    setAuthError('');
    setUnauthorizedDomainHost(null);
    try {
      await signInWithPopup(firebaseAuth, googleProvider);
    } catch (err: unknown) {
      const code =
        typeof err === 'object' && err !== null && 'code' in err
          ? String((err as { code?: unknown }).code)
          : '';
      if (code === 'auth/unauthorized-domain' && typeof window !== 'undefined') {
        setUnauthorizedDomainHost(window.location.hostname);
        setAuthError(
          `Domain "${window.location.hostname}" ko Firebase Authorized Domains me ek baar add karna zaroori hai.`,
        );
      } else {
        setAuthError(err instanceof Error ? err.message : 'Google Sign-In failed. Dobara try karein.');
      }
    } finally {
      setAuthBusy(false);
    }
  }

  function updateField<K extends keyof AppFormState>(key: K, value: AppFormState[K]) {
    setForm((prev) => ({ ...prev, [key]: value }));
  }

  function startEdit(app: AppItem) {
    setEditingId(app.id);
    setForm({
      name: app.name,
      logo_url: app.logo_url,
      app_url: app.app_url ?? '',
      app_url_2: app.app_url_2 ?? '',
      app_url_3: app.app_url_3 ?? '',
      app_url_4: app.app_url_4 ?? '',
      ring_color: sanitizeCoverColor(app.ring_color),
      open_in_new_tab: Boolean(app.open_in_new_tab),
      is_active: app.is_active,
    });
    setAppOk('');
    setAppErr('');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function cancelEdit() {
    setEditingId(null);
    setForm(EMPTY_APP_FORM);
    setAppErr('');
    setAppOk('');
  }

  function handleLogoChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setAppErr('Please choose an image file.');
      return;
    }
    if (file.size > 5_242_880) {
      setAppErr('Photo must be smaller than 5 MB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const rawUrl = typeof reader.result === 'string' ? reader.result : '';
      if (!rawUrl) return;
      const img = new Image();
      img.onerror = () => {
        updateField('logo_url', rawUrl);
        setAppErr('');
      };
      img.onload = () => {
        const maxDim = 512;
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height, 1));
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          updateField('logo_url', rawUrl);
          setAppErr('');
          return;
        }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        const compressed = canvas.toDataURL('image/webp', 0.88);
        updateField('logo_url', compressed.length < rawUrl.length ? compressed : rawUrl);
        setAppErr('');
      };
      img.src = rawUrl;
    };
    reader.readAsDataURL(file);
  }

  async function handleSaveApp(e: React.FormEvent) {
    e.preventDefault();
    setSavingApp(true);
    setAppErr('');
    setAppOk('');
    try {
      const payload = {
        ...form,
        app_url: form.app_url.trim() || null,
        app_url_2: form.app_url_2.trim() || null,
        app_url_3: form.app_url_3.trim() || null,
        app_url_4: form.app_url_4.trim() || null,
        ring_color: sanitizeCoverColor(form.ring_color),
      };
      if (editingId) {
        const currentApp = apps.find((a) => a.id === editingId);
        if (!currentApp) throw new Error('Platform not found.');
        const { app } = await api.updateApp(editingId, currentApp, payload);
        setApps((prev) => prev.map((a) => (a.id === editingId ? app : a)));
        setAppOk('Platform updated — sabhi users par turant live ho gaya.');
      } else {
        const nextSort = apps.reduce((m, a) => Math.max(m, a.sort_order), -1) + 1;
        const { app } = await api.createApp({ ...payload, sort_order: nextSort }, apps.length);
        setApps((prev) => [...prev, app].sort((a, b) => a.sort_order - b.sort_order));
        setAppOk('New platform global database me save ho gaya — ab sabhi users ko dikh raha hai.');
      }
      setEditingId(null);
      setForm(EMPTY_APP_FORM);
    } catch (err) {
      setAppErr(err instanceof Error ? err.message : 'App could not be saved.');
    } finally {
      setSavingApp(false);
    }
  }

  async function handleSaveHeader(e: React.FormEvent) {
    e.preventDefault();
    setSavingHeader(true);
    setHeaderErr('');
    setHeaderOk('');
    try {
      await api.saveSiteConfig(headerTitle.trim(), socialLinks, telegramSubscribers);
      setHeaderOk('Header text saved for all users.');
    } catch (err) {
      setHeaderErr(err instanceof Error ? err.message : 'Save failed.');
    } finally {
      setSavingHeader(false);
    }
  }

  async function handleSaveSocialLinks(e: React.FormEvent) {
    e.preventDefault();
    setSavingSocial(true);
    setSocialErr('');
    setSocialOk('');
    try {
      const res = await api.saveSiteConfig(headerTitle.trim(), socialLinks, telegramSubscribers);
      if (res.telegramStats) setTelegramStats(res.telegramStats);
      setSocialOk('Social links & Telegram subscriber settings saved for all users.');
    } catch (err) {
      setSocialErr(err instanceof Error ? err.message : 'Save failed.');
    } finally {
      setSavingSocial(false);
    }
  }

  async function handleSaveMessage(e: React.FormEvent) {
    e.preventDefault();
    const cleanBody = msgBody.trim();
    if (!cleanBody) {
      setMsgErr('Message likhna zaroori hai.');
      return;
    }
    setSavingMsg(true);
    setMsgErr('');
    setMsgOk('');
    try {
      const cleanTitle = msgTitle.trim() || 'GB STUDY Notice';
      if (editingMsgId) {
        const res = await api.updateMessage(editingMsgId, cleanTitle, cleanBody, messages);
        setMessages(res.messages);
        setMsgOk('Message update ho gaya — sabhi students ko dikh raha hai.');
      } else {
        const res = await api.createMessage(cleanTitle, cleanBody, messages);
        setMessages(res.messages);
        setMsgOk('Message bhej diya — sabhi students ko live dikh raha hai.');
      }
      setEditingMsgId(null);
      setMsgTitle('');
      setMsgBody('');
    } catch (err) {
      setMsgErr(err instanceof Error ? err.message : 'Message save nahi ho saka.');
    } finally {
      setSavingMsg(false);
    }
  }

  async function handleDeleteMessage(id: string) {
    if (!window.confirm('Ye message delete karein?')) return;
    setMsgErr('');
    setMsgOk('');
    try {
      const res = await api.deleteMessage(id, messages);
      setMessages(res.messages);
      if (editingMsgId === id) {
        setEditingMsgId(null);
        setMsgTitle('');
        setMsgBody('');
      }
      setMsgOk('Message delete ho gaya.');
    } catch (err) {
      setMsgErr(err instanceof Error ? err.message : 'Message delete nahi ho saka.');
    }
  }

  async function handleRefreshStats() {
    setRefreshingStats(true);
    try {
      await loadWorkspace();
    } catch {
      // ignore
    } finally {
      setRefreshingStats(false);
    }
  }

  async function handleSignOut() {
    await signOut(firebaseAuth).catch(() => undefined);
    lockAdminRoute();
    setAdminBearerToken(null);
    setAuthenticated(false);
    setApps([]);
    navigate('/');
  }

  if (loading) {
    return <div className="admin-loading">Loading admin panel...</div>;
  }

  if (!authenticated) {
    return (
      <main className="auth-page">
        <div className="auth-glow auth-glow-one" />
        <div className="auth-glow auth-glow-two" />
        <div className="auth-card">
          <Link to="/" className="auth-back">
            <ArrowLeft size={15} /> Back to workspace
          </Link>

          <div className="auth-form">
            <div className="mb-2 flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-emerald-400">
              <ShieldCheck size={16} />
              <span>Global Admin Sync</span>
            </div>
            <h2 className="text-xl font-black text-white">Sign in to Admin Panel</h2>
            <p className="mt-1.5 text-xs leading-relaxed text-zinc-400">
              Google account se sign in karein. Jo bhi platform, URL ya icon aap yahan add/update
              karenge, turant sabhi users ko live dikhega.
            </p>

            {authError && (
              <div className="mt-3 rounded-xl border border-rose-500/40 bg-rose-500/10 p-3 text-xs text-rose-200">
                <p>{authError}</p>
                {unauthorizedDomainHost && (
                  <div className="mt-2.5 flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        void navigator.clipboard.writeText(unauthorizedDomainHost);
                        setCopiedDomain(true);
                        setTimeout(() => setCopiedDomain(false), 2000);
                      }}
                      className="inline-flex items-center gap-1 rounded-lg border border-white/20 bg-white/10 px-2.5 py-1 text-[11px] font-bold text-white cursor-pointer"
                    >
                      <Copy size={12} />
                      {copiedDomain ? 'Copied!' : `Copy "${unauthorizedDomainHost}"`}
                    </button>
                    <a
                      href={FIREBASE_CONSOLE_AUTH_SETTINGS_URL}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 rounded-lg bg-sky-500 px-2.5 py-1 text-[11px] font-bold text-white"
                    >
                      Open Firebase Settings <ExternalLink size={12} />
                    </a>
                  </div>
                )}
              </div>
            )}

            <Button
              type="button"
              onClick={() => void handleGoogleSignIn()}
              className="auth-submit mt-4"
              disabled={authBusy}
            >
              {authBusy ? 'Signing in...' : 'Sign in with Google'}
            </Button>

            {signedInEmail && (
              <Button
                type="button"
                variant="outline"
                onClick={() => void signOut(firebaseAuth)}
                className="mt-2 w-full"
              >
                <LogOut size={14} /> Switch Google Account ({signedInEmail})
              </Button>
            )}
          </div>
        </div>
      </main>
    );
  }

  return (
    <main className="admin-page">
      <header className="admin-header">
        <div>
          <Link to="/" className="admin-back">
            <ArrowLeft size={15} /> Workspace
          </Link>
          <p className="eyebrow">
            <span className="eyebrow-dot" /> Catalog control
          </p>
          <h1>
            Manage study apps<span>.</span>
          </h1>
          <p className="admin-subtitle">
            Platforms jodte hi sabhi users ko live dikhte hain aur permanent save rehte hain.
          </p>
        </div>
        <Button variant="outline" onClick={() => void handleSignOut()}>
          <LogOut size={15} /> Sign out
        </Button>
      </header>

      {/* WEBSITE USERS ANALYTICS */}
      <section className="mb-6 rounded-2xl border border-cyan-400/30 bg-[#0b132b]/85 p-4 shadow-[0_14px_40px_rgba(0,0,0,0.45)]">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <span className="section-kicker">WEBSITE USAGE</span>
            <h2 className="text-base font-bold text-white">Kitne users website chalate hain</h2>
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={refreshingStats}
            onClick={() => void handleRefreshStats()}
          >
            <RefreshCw size={14} className={refreshingStats ? 'animate-spin' : ''} /> Refresh
          </Button>
        </div>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="rounded-xl border border-emerald-400/35 bg-emerald-500/10 p-3.5">
            <div className="flex items-center justify-between text-xs font-semibold text-emerald-300">
              <span>Abhi Online</span>
              <Activity size={15} />
            </div>
            <p className="mt-1.5 text-2xl font-extrabold text-white tabular-nums">
              {stats.activeNow.toLocaleString('en-IN')}
            </p>
            <span className="text-[11px] text-emerald-200/75">Last 5 mins active</span>
          </div>

          <div className="rounded-xl border border-cyan-400/35 bg-cyan-500/10 p-3.5">
            <div className="flex items-center justify-between text-xs font-semibold text-cyan-300">
              <span>Aaj ke Users</span>
              <CalendarCheck size={15} />
            </div>
            <p className="mt-1.5 text-2xl font-extrabold text-white tabular-nums">
              {stats.todayUniqueUsers.toLocaleString('en-IN')}
            </p>
            <span className="text-[11px] text-cyan-200/75">Unique visitors today</span>
          </div>

          <div className="rounded-xl border border-violet-400/35 bg-violet-500/10 p-3.5">
            <div className="flex items-center justify-between text-xs font-semibold text-violet-300">
              <span>Total Users</span>
              <Users size={15} />
            </div>
            <p className="mt-1.5 text-2xl font-extrabold text-white tabular-nums">
              {stats.totalUniqueUsers.toLocaleString('en-IN')}
            </p>
            <span className="text-[11px] text-violet-200/75">All-time unique devices</span>
          </div>

          <div className="rounded-xl border border-amber-400/35 bg-amber-500/10 p-3.5">
            <div className="flex items-center justify-between text-xs font-semibold text-amber-300">
              <span>Total Visits</span>
              <BarChart3 size={15} />
            </div>
            <p className="mt-1.5 text-2xl font-extrabold text-white tabular-nums">
              {stats.totalVisits.toLocaleString('en-IN')}
            </p>
            <span className="text-[11px] text-amber-200/75">Total sessions recorded</span>
          </div>
        </div>
      </section>

      <div className="admin-layout">
        {/* 1. ADD / EDIT APP */}
        <section className="admin-editor">
          <div className="admin-section-heading">
            <div>
              <span className="section-kicker">{editingId ? 'EDIT APP' : 'NEW APP'}</span>
              <h2>{editingId ? 'Update app details' : 'Add a new app'}</h2>
            </div>
            {editingId && (
              <Button
                variant="ghost"
                size="icon"
                aria-label="Cancel editing"
                onClick={cancelEdit}
              >
                <X size={17} />
              </Button>
            )}
          </div>

          <form
            onSubmit={(e) => void handleSaveApp(e)}
            className="admin-form app-card app-card-amber admin-card-form"
          >
            <span className="vip-badge">{editingId ? 'EDIT' : 'NEW'}</span>
            {(() => {
              const previewCover = resolveCoverStyle(form.ring_color, apps.length);
              return (
                <div className="admin-card-upload">
                  <div
                    className="w-20 h-20 rounded-2xl p-[2.5px] transition-all duration-300"
                    style={{ background: previewCover.background, boxShadow: previewCover.boxShadow }}
                  >
                    <button
                      type="button"
                      className="w-full h-full rounded-[14px] bg-black overflow-hidden flex items-center justify-center cursor-pointer border-0 p-0 text-zinc-200"
                      aria-label="Choose app logo"
                      onClick={() => logoInputRef.current?.click()}
                    >
                      {form.logo_url ? (
                        <img
                          src={form.logo_url}
                          alt="Selected app logo"
                          className="w-full h-full object-cover"
                          referrerPolicy="no-referrer"
                        />
                      ) : (
                        <ImagePlus size={22} />
                      )}
                    </button>
                  </div>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => logoInputRef.current?.click()}
                  >
                    <Upload size={14} /> Choose logo
                  </Button>
                  <input
                    ref={logoInputRef}
                    className="sr-only"
                    type="file"
                    accept="image/*"
                    onChange={handleLogoChange}
                  />
                </div>
              );
            })()}

            <label className="admin-card-field">
              App name
              <Input
                value={form.name}
                onChange={(e) => updateField('name', e.target.value)}
                placeholder="e.g. Physics Wallah"
                required
              />
            </label>

            <label className="admin-card-field">
              <span>
                App URL link 1{' '}
                <span className="field-muted">(Optional — blank = Maintenance popup)</span>
              </span>
              <Input
                type="url"
                value={form.app_url}
                onChange={(e) => updateField('app_url', e.target.value)}
                placeholder="https://example.com (blank = maintenance)"
              />
            </label>

            <label className="admin-card-field">
              App URL link 2
              <Input
                type="url"
                value={form.app_url_2}
                onChange={(e) => updateField('app_url_2', e.target.value)}
                placeholder="https://example.com/page-2"
              />
            </label>

            <label className="admin-card-field">
              App URL link 3
              <Input
                type="url"
                value={form.app_url_3}
                onChange={(e) => updateField('app_url_3', e.target.value)}
                placeholder="https://example.com/page-3"
              />
            </label>

            <label className="admin-card-field">
              App URL link 4
              <Input
                type="url"
                value={form.app_url_4}
                onChange={(e) => updateField('app_url_4', e.target.value)}
                placeholder="https://example.com/page-4"
              />
            </label>

            <div className="rounded-2xl border border-white/10 bg-[#080f24]/90 p-3.5 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs font-bold text-white">
                  <Palette size={15} className="text-emerald-400" />
                  <span>Platform Cover Color</span>
                </div>
                <span className="rounded-md bg-white/10 px-2 py-0.5 text-[11px] font-semibold text-emerald-300">
                  {form.ring_color
                    ? resolveCoverStyle(form.ring_color).label
                    : 'Auto (Default)'}
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => updateField('ring_color', null)}
                  className={`h-8 px-2.5 rounded-lg text-[11px] font-bold border transition cursor-pointer ${
                    form.ring_color === null
                      ? 'border-emerald-400 bg-emerald-500/20 text-emerald-200 ring-2 ring-emerald-400/40'
                      : 'border-white/15 bg-white/5 text-zinc-300 hover:bg-white/10'
                  }`}
                >
                  Auto
                </button>

                {COVER_COLOR_PRESETS.map((preset) => {
                  const selected = form.ring_color === preset.key;
                  return (
                    <button
                      key={preset.key}
                      type="button"
                      title={preset.label}
                      aria-label={`Cover color ${preset.label}`}
                      onClick={() => updateField('ring_color', preset.key)}
                      style={{ background: preset.gradient }}
                      className={`relative flex h-8 w-8 items-center justify-center rounded-lg border transition cursor-pointer ${
                        selected
                          ? 'border-white scale-110 ring-2 ring-white/70 shadow-lg'
                          : 'border-white/25 hover:scale-105 opacity-90 hover:opacity-100'
                      }`}
                    >
                      {selected && <Check size={14} className="text-white drop-shadow" strokeWidth={3} />}
                    </button>
                  );
                })}

                <label
                  title="Pick any custom cover color"
                  className={`relative flex h-8 items-center gap-1.5 rounded-lg border px-2 text-[11px] font-bold cursor-pointer transition ${
                    form.ring_color?.startsWith('#')
                      ? 'border-white bg-white/15 text-white ring-2 ring-white/60'
                      : 'border-white/20 bg-white/5 text-zinc-300 hover:bg-white/10'
                  }`}
                >
                  <input
                    type="color"
                    aria-label="Custom platform cover color"
                    value={
                      form.ring_color?.startsWith('#')
                        ? form.ring_color
                        : resolveCoverStyle(form.ring_color).hexHint
                    }
                    onChange={(e) => updateField('ring_color', e.target.value)}
                    className="h-5 w-5 cursor-pointer rounded border-0 bg-transparent p-0"
                  />
                  <span>Custom</span>
                </label>
              </div>
            </div>

            <div className="admin-status-field">
              <div>
                <strong>App status</strong>
                <span>{form.is_active ? 'ON · Home page' : 'OFF · Soon page'}</span>
              </div>
              <Switch
                checked={form.is_active}
                onCheckedChange={(checked) => updateField('is_active', checked)}
                aria-label="App status"
                className="admin-status-switch"
              />
            </div>

            <div className="admin-status-field">
              <div>
                <strong>Open directly in New Tab</strong>
                <span>{form.open_in_new_tab ? 'ON · Seedha new tab me khulega' : 'OFF · Normal player mode'}</span>
              </div>
              <Switch
                checked={form.open_in_new_tab}
                onCheckedChange={(checked) => updateField('open_in_new_tab', checked)}
                aria-label="Open directly in new tab"
                className="admin-status-switch"
              />
            </div>

            {appErr && <p className="form-error">{appErr}</p>}
            {appOk && <p className="form-success">{appOk}</p>}

            <div className="admin-form-actions admin-card-form-actions">
              <Button type="submit" className="app-open-btn" disabled={savingApp}>
                {savingApp ? (
                  'Saving...'
                ) : editingId ? (
                  <>
                    <Save size={15} /> Save changes
                  </>
                ) : (
                  <>
                    <Plus size={15} /> Add app
                  </>
                )}
              </Button>
              {editingId && (
                <Button type="button" variant="outline" onClick={cancelEdit}>
                  Cancel
                </Button>
              )}
            </div>
          </form>
        </section>

        {/* 2. HOME HEADER */}
        <section className="admin-editor">
          <div className="admin-section-heading">
            <div>
              <span className="section-kicker">HOME HEADER</span>
              <h2>Header text</h2>
              <p className="admin-section-note">
                Home page ke upar jo naam dikhta hai, yahan se badlo.
              </p>
            </div>
          </div>

          <form
            onSubmit={(e) => void handleSaveHeader(e)}
            className="admin-form admin-card-form"
          >
            <label className="admin-card-field">
              Header text
              <Input
                value={headerTitle}
                onChange={(e) => setHeaderTitle(e.target.value)}
                placeholder="𝐆𝐁 𝐒𝐓𝐔𝐃𝐘"
              />
            </label>
            {headerErr && <p className="form-error">{headerErr}</p>}
            {headerOk && <p className="form-success">{headerOk}</p>}
            <div className="admin-form-actions admin-card-form-actions">
              <Button type="submit" className="app-open-btn" disabled={savingHeader}>
                {savingHeader ? (
                  'Saving...'
                ) : (
                  <>
                    <Save size={15} /> Save header text
                  </>
                )}
              </Button>
            </div>
          </form>
        </section>

        {/* 3. HOME SLIDER */}
        <SliderAdminSection
          initialPhotos={sliderPhotos}
          onPhotosChange={setSliderPhotos}
        />

        {/* 4. SOCIAL LINKS */}
        <section className="admin-editor">
          <div className="admin-section-heading">
            <div>
              <span className="section-kicker">OWNER PAGE &amp; HOME POP-UP</span>
              <h2>Social links</h2>
              <p className="admin-section-note">
                Yahi links home page ke join pop-up me dikhte hain.
              </p>
            </div>
          </div>

          <form
            onSubmit={(e) => void handleSaveSocialLinks(e)}
            className="admin-form admin-card-form"
          >
            {SOCIAL_FIELDS.map(({ key, label, placeholder }) => (
              <label key={key} className="admin-card-field">
                {label} link
                <Input
                  type="url"
                  value={socialLinks[key] ?? ''}
                  onChange={(e) =>
                    setSocialLinks((prev) => ({ ...prev, [key]: e.target.value }))
                  }
                  placeholder={placeholder}
                />
              </label>
            ))}

            <label className="admin-card-field">
              Telegram subscribers (Auto live + Manual fallback)
              <Input
                type="text"
                value={telegramSubscribers}
                onChange={(e) => setTelegramSubscribers(e.target.value)}
                placeholder="e.g. 15,200+ ya 15.2K"
                maxLength={32}
              />
              <span className="mt-1 block text-[11px] text-slate-400">
                {telegramStats?.isLive && telegramStats.formatted
                  ? `Live Telegram se auto count mila: ${telegramStats.formatted} Subscribers`
                  : telegramStats?.formatted
                    ? `Abhi Home page par dikh raha hai: ${telegramStats.formatted} Subscribers`
                    : 'Public Telegram channel link par live count auto dikhta hai; private/invite link hone par yahan number daal sakte hain.'}
              </span>
            </label>

            <label className="admin-card-field">
              Direct APK Download Link (Optional)
              <Input
                type="url"
                value={socialLinks.apk ?? ''}
                onChange={(e) =>
                  setSocialLinks((prev) => ({ ...prev, apk: e.target.value }))
                }
                placeholder="https://example.com/gb-study.apk"
              />
              <span className="mt-1 block text-[11px] text-slate-400">
                Sidebar me &quot;INSTALL GB STUDY APP&quot; dabane par seedhe phone app (WebAPK)
                install hota hai. Agar aap PWABuilder.com par apna URL daal kar .apk file banate ho
                toh uska link yahan daal sakte ho — button seedhe APK download kar dega.
              </span>
            </label>

            {socialErr && <p className="form-error">{socialErr}</p>}
            {socialOk && <p className="form-success">{socialOk}</p>}
            <div className="admin-form-actions admin-card-form-actions">
              <Button type="submit" className="app-open-btn" disabled={savingSocial}>
                {savingSocial ? (
                  'Saving...'
                ) : (
                  <>
                    <Save size={15} /> Save social links
                  </>
                )}
              </Button>
            </div>
          </form>
        </section>

        {/* 5. STUDENT MESSAGES */}
        <section className="admin-editor">
          <div className="admin-section-heading">
            <div>
              <span className="section-kicker">STUDENT MESSAGES</span>
              <h2>{editingMsgId ? 'Edit message' : 'Send message to students'}</h2>
              <p className="admin-section-note">
                Yahan likha gaya message website ke upar wale Message icon me sabhi students ko
                dikhega, aur log uspar Like bhi kar sakte hain.
              </p>
            </div>
            {editingMsgId && (
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label="Cancel editing message"
                onClick={() => {
                  setEditingMsgId(null);
                  setMsgTitle('');
                  setMsgBody('');
                  setMsgErr('');
                }}
              >
                <X size={16} />
              </Button>
            )}
          </div>

          <form
            onSubmit={(e) => void handleSaveMessage(e)}
            className="admin-form admin-card-form"
          >
            <label className="admin-card-field">
              Message title
              <Input
                value={msgTitle}
                onChange={(e) => setMsgTitle(e.target.value)}
                placeholder="e.g. Important Update / New Batch"
                maxLength={120}
              />
            </label>

            <label className="admin-card-field">
              Student message
              <textarea
                value={msgBody}
                onChange={(e) => setMsgBody(e.target.value)}
                placeholder="Students ke liye apna message yahan likhein..."
                rows={4}
                maxLength={2000}
                required
                className="w-full rounded-xl border border-white/15 bg-[#080f24] px-3 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none"
              />
            </label>

            {msgErr && <p className="form-error">{msgErr}</p>}
            {msgOk && <p className="form-success">{msgOk}</p>}

            <div className="admin-form-actions admin-card-form-actions">
              <Button type="submit" className="app-open-btn" disabled={savingMsg}>
                {savingMsg ? (
                  'Saving...'
                ) : editingMsgId ? (
                  <>
                    <Save size={15} /> Update message
                  </>
                ) : (
                  <>
                    <Send size={15} /> Send to students
                  </>
                )}
              </Button>
              {editingMsgId && (
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    setEditingMsgId(null);
                    setMsgTitle('');
                    setMsgBody('');
                  }}
                >
                  Cancel
                </Button>
              )}
            </div>

            {messages.length > 0 && (
              <div className="mt-4 space-y-2.5 border-t border-white/10 pt-4">
                <div className="flex items-center gap-2 text-xs font-bold text-cyan-200">
                  <MessageCircleHeart size={14} />
                  <span>Published messages ({messages.length})</span>
                </div>
                {messages.map((m) => (
                  <div
                    key={m.id}
                    className="rounded-xl border border-cyan-400/20 bg-[#080f24]/90 p-3"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <strong className="block truncate text-xs font-bold text-white">
                            {m.title || 'GB STUDY Notice'}
                          </strong>
                          {m.is_permanent && (
                            <span className="inline-flex items-center gap-1 rounded border border-cyan-400/40 bg-cyan-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-cyan-200">
                              <ShieldCheck size={10} /> Permanent
                            </span>
                          )}
                        </div>
                        <p className="mt-1 whitespace-pre-wrap text-xs text-slate-300">
                          {m.body}
                        </p>
                      </div>
                      <div className="flex shrink-0 items-center gap-1">
                        <span className="inline-flex items-center gap-1 rounded-md border border-rose-400/35 bg-rose-500/15 px-2 py-0.5 text-[11px] font-bold text-rose-300 tabular-nums">
                          <Heart size={11} className="fill-rose-400 text-rose-400" />
                          {m.likes || 0}
                        </span>
                        {!m.is_permanent && (
                          <>
                            <Button
                              type="button"
                              size="icon"
                              variant="ghost"
                              aria-label={`Edit message ${m.title}`}
                              onClick={() => {
                                setEditingMsgId(m.id);
                                setMsgTitle(m.title);
                                setMsgBody(m.body);
                                setMsgErr('');
                                setMsgOk('');
                              }}
                            >
                              <Pencil size={14} />
                            </Button>
                            <Button
                              type="button"
                              size="icon"
                              variant="ghost"
                              aria-label={`Delete message ${m.title}`}
                              onClick={() => void handleDeleteMessage(m.id)}
                            >
                              <Trash2 size={14} />
                            </Button>
                          </>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </form>
        </section>

        {/* 6. CLOUDFLARE PAGES ZIP EXPORT */}
        <section className="admin-editor">
          <div className="admin-section-heading">
            <div>
              <span className="section-kicker">CLOUD PAGES DEPLOY</span>
              <h2>Download ZIP packages</h2>
              <p className="admin-section-note">
                Yahan save kiye gaye saare naye apps/photos har naye ZIP me automatically shamil ho
                jaate hain. Direct Upload ZIP me <code>_worker.js</code> backend bhi inbuilt hai —
                Cloudflare Pages par upload karte hi site aur admin panel seedha live kaam karte
                hain.
              </p>
            </div>
          </div>

          <div className="admin-form admin-card-form">
            <div className="admin-form-actions admin-card-form-actions" style={{ flexWrap: 'wrap', gap: 10 }}>
              <a
                href="/download/GB%20STUDY%20WEB.zip"
                download="GB STUDY WEB.zip"
                className="app-open-btn"
                style={{ textDecoration: 'none' }}
              >
                <Download size={15} /> GB STUDY WEB.zip (Clean Source)
              </a>
              <a
                href="/download/gb-study-cloudpages.zip"
                download="gb-study-cloudpages.zip"
                className="app-open-btn"
                style={{ textDecoration: 'none', opacity: 0.92 }}
              >
                <Download size={15} /> Direct Upload ZIP (Cloudflare Pages)
              </a>
              <a
                href="/download/gb-study-source.zip"
                download="gb-study-source.zip"
                className="app-open-btn"
                style={{ textDecoration: 'none', opacity: 0.9 }}
              >
                <Download size={15} /> Full Project + Functions ZIP
              </a>
            </div>
          </div>
        </section>

        {/* 6. LIVE CATALOG */}
        <section className="admin-list-section">
          <div className="admin-section-heading">
            <div>
              <span className="section-kicker">LIVE CATALOG</span>
              <h2>{apps.length} apps in workspace</h2>
            </div>
            <span className="admin-live">
              <i /> Synced
            </span>
          </div>

          <div className="admin-list">
            {apps.length === 0 && (
              <div className="admin-empty">
                <Plus size={22} />
                <p>No apps yet. Add your first study tool.</p>
              </div>
            )}

            {apps.map((app, appIdx) => {
              const counts = linkCounters[app.id] ?? [0, 0, 0, 0];
              const maxCount = Math.max(...counts, 1);
              const total = counts.reduce((sum, c) => sum + c, 0);
              const cover = resolveCoverStyle(app.ring_color, appIdx);

              return (
                <article key={app.id} className="admin-app-row admin-app-row-chart">
                  <div className="admin-app-top">
                    <div
                      className="h-[46px] w-[46px] shrink-0 rounded-[13px] p-[2px]"
                      style={{ background: cover.background, boxShadow: cover.boxShadow }}
                    >
                      <div className="h-full w-full overflow-hidden rounded-[11px] bg-black">
                        <SafeAppLogo
                          src={app.logo_url}
                          alt={`${app.name} logo`}
                          name={app.name}
                        />
                      </div>
                    </div>
                    <div className="admin-app-copy">
                      <strong>{app.name}</strong>
                      <span>
                        <ShieldCheck
                          size={12}
                          style={{ display: 'inline', verticalAlign: '-2px', marginRight: 4 }}
                        />
                        Permanent (Cannot be deleted)
                      </span>
                      <small>
                        {app.is_active
                          ? `ON · ${
                              [app.app_url, app.app_url_2, app.app_url_3, app.app_url_4].some((u) =>
                                Boolean(u?.trim()),
                              )
                                ? `Cover: ${app.ring_color ? cover.label : 'Auto'}`
                                : 'No URL (Maintenance Popup) · Cover: ' +
                                  (app.ring_color ? cover.label : 'Auto')
                            }`
                          : `OFF · COMING SOON · Cover: ${app.ring_color ? cover.label : 'Auto'}`}
                      </small>
                    </div>
                    <div className="admin-row-actions">
                      <Button
                        variant="ghost"
                        size="icon"
                        aria-label={`Edit ${app.name}`}
                        onClick={() => startEdit(app)}
                      >
                        <Pencil size={15} />
                      </Button>
                      {app.app_url && (
                        <a
                          href={app.app_url}
                          target="_blank"
                          rel="noreferrer"
                          aria-label={`Open ${app.name}`}
                        >
                          <ExternalLink size={15} />
                        </a>
                      )}
                    </div>
                  </div>

                  <div className="link-chart" aria-label={`${app.name} link users chart`}>
                    <div className="link-chart-head">
                      <span>Link users</span>
                      <strong className="tabular-nums">{total} total</strong>
                    </div>
                    {counts.map((count, idx) => (
                      <div key={idx} className="link-chart-row">
                        <span className="link-chart-label">Link {idx + 1}</span>
                        <div className="link-chart-track">
                          <div
                            className={`link-chart-bar link-chart-bar-${idx + 1}`}
                            style={{
                              width: `${Math.max((count / maxCount) * 100, count > 0 ? 8 : 0)}%`,
                            }}
                          />
                        </div>
                        <span className="link-chart-count tabular-nums">{count}</span>
                      </div>
                    ))}
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      </div>
    </main>
  );
}
