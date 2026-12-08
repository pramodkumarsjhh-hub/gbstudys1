import { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Check,
  CheckCircle2,
  Clock3,
  Copy,
  Download,
  Home,
  Menu,
  MessageCircleHeart,
  MoreVertical,
  Share2,
  Smartphone,
  UserCheck,
  X,
} from 'lucide-react';
import { Link, useLocation } from '../lib/router';
import { api } from '../lib/api';
import { getDirectAppUrl, shouldOpenDirectlyInNewTab } from '../lib/appOpen';
import { resolveCoverStyle } from '../lib/coverColors';
import { normalizeExternalUrl } from '../lib/storage';
import { usePWAInstall } from '../hooks/usePWAInstall';
import type { AdminMessage, AppItem, SocialLinksMap } from '../lib/types';
import { GB_EMBLEM_URL, SafeAppLogo } from './BrandLogo';
import { PlatformMaintenanceModal } from './PlatformMaintenanceModal';
import { useSecretAdminTrigger } from './SecretAdminBrand';
import { GbStreamIcon } from './SocialIcons';

export function SidebarNav({
  apps,
  socialLinks,
  messages,
  onOpenMessages,
  onOpenMaintenance,
}: {
  apps: AppItem[];
  socialLinks: SocialLinksMap;
  messages: AdminMessage[];
  onOpenMessages?: () => void;
  onOpenMaintenance?: (app: AppItem) => void;
}) {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [installGuideOpen, setInstallGuideOpen] = useState(false);
  const [localMaintenanceApp, setLocalMaintenanceApp] = useState<AppItem | null>(null);
  const [copiedUrl, setCopiedUrl] = useState(false);
  const { pathname } = useLocation();
  const { triggerTap } = useSecretAdminTrigger();
  const { isInstallable, isInstalled, isIOS, isInAppBrowser, install } = usePWAInstall();
  const apkHref = normalizeExternalUrl(socialLinks.apk);

  async function handleInstallClick() {
    if (isInstallable) {
      const accepted = await install();
      if (accepted) {
        setDrawerOpen(false);
        return;
      }
    }
    setDrawerOpen(false);
    setInstallGuideOpen(true);
  }

  async function handleCopyAppLink() {
    try {
      await navigator.clipboard.writeText(window.location.origin);
      setCopiedUrl(true);
      window.setTimeout(() => setCopiedUrl(false), 2000);
    } catch {
      // ignore clipboard restriction
    }
  }

  const activeApps = apps.filter((a) => a.is_active);
  const navRoutes = [
    { label: 'Home', path: '/', icon: Home },
    { label: 'GB STREAM', path: '/gb-stream', icon: GbStreamIcon },
    { label: 'Coming Soon', path: '/soon', icon: Clock3 },
    { label: 'Owner', path: '/owner', icon: UserCheck },
  ];

  return (
    <>
      <div className="fixed top-4 left-4 z-[50]">
        <motion.button
          type="button"
          whileHover={{ scale: 1.05 }}
          whileTap={{ scale: 0.95 }}
          onClick={() => setDrawerOpen(true)}
          aria-label="Open Navigation Menu"
          className="p-3 bg-[#0a0a0a]/90 backdrop-blur-md border border-emerald-500/20 rounded-xl text-emerald-400 hover:bg-emerald-500/10 hover:border-emerald-500/40 shadow-[0_4px_20px_rgba(0,0,0,0.5)] transition-colors cursor-pointer"
        >
          <Menu size={24} />
        </motion.button>
      </div>

      <div className="fixed top-4 right-4 z-[50]">
        <motion.div whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }}>
          <Link
            to="/gb-stream"
            aria-label="Open GB STREAM"
            title="GB STREAM"
            className="relative inline-flex items-center gap-2 px-3.5 py-2.5 bg-[#0a0a0a]/90 backdrop-blur-md border border-emerald-500/25 rounded-xl text-emerald-400 hover:bg-emerald-500/10 hover:border-emerald-500/45 shadow-[0_4px_20px_rgba(0,0,0,0.5)] transition-colors text-xs font-bold tracking-wider"
          >
            <GbStreamIcon size={18} />
            <span>GB STREAM</span>
            <span className="relative flex h-2 w-2" aria-hidden="true">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-80" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-500 shadow-[0_0_8px_#10b981]" />
            </span>
          </Link>
        </motion.div>
      </div>

      <AnimatePresence>
        {drawerOpen && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              onClick={() => setDrawerOpen(false)}
              className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[60]"
              style={{ willChange: 'opacity' }}
            />
            <motion.aside
              initial={{ x: '-100%' }}
              animate={{ x: 0 }}
              exit={{ x: '-100%' }}
              transition={{ type: 'spring', damping: 25, stiffness: 300 }}
              className="fixed top-0 left-0 bottom-0 w-full max-w-[300px] bg-[#0a0a0a] border-r border-emerald-500/10 z-[70] shadow-[20px_0_60px_rgba(0,0,0,0.8)] flex flex-col"
              style={{ willChange: 'transform' }}
              aria-label="Sidebar Navigation"
            >
              <div className="p-6 flex items-center justify-between border-b border-white/5">
                <button
                  type="button"
                  onClick={triggerTap}
                  className="flex items-center gap-3 cursor-pointer bg-transparent border-0 p-0 text-left"
                  aria-label="GB STUDY"
                >
                  <div className="w-11 h-11 rounded-xl bg-black border border-[#2AABEE]/35 flex items-center justify-center overflow-hidden shadow-[0_0_15px_rgba(42,171,238,0.22)]">
                    <img
                      src={GB_EMBLEM_URL}
                      alt="GB STUDY"
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <span className="font-black text-2xl text-white tracking-tight">
                    GB <span className="text-emerald-400">STUDY</span>
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => setDrawerOpen(false)}
                  aria-label="Close Menu"
                  className="p-2 rounded-full bg-white/5 hover:bg-white/10 text-zinc-400 hover:text-white transition-colors active:scale-90 cursor-pointer"
                >
                  <X size={20} />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto py-6 space-y-2 px-4 custom-scrollbar">
                {navRoutes.map((route) => {
                  const isActive = pathname === route.path;
                  const Icon = route.icon;
                  return (
                    <div key={route.path} className="flex flex-col gap-2">
                      <Link
                        to={route.path}
                        onClick={() => setDrawerOpen(false)}
                        className="block"
                      >
                        <div
                          className={`group flex items-center gap-4 px-4 py-3.5 rounded-xl border transition-all duration-300 font-bold text-[0.95rem] ${
                            isActive
                              ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-400 shadow-[0_0_15px_rgba(16,185,129,0.05)]'
                              : 'bg-transparent border-transparent text-zinc-400 hover:bg-white/5 hover:text-white'
                          }`}
                        >
                          <Icon
                            size={22}
                            className={
                              isActive
                                ? 'text-emerald-400'
                                : 'text-zinc-500 group-hover:text-zinc-300'
                            }
                          />
                          <span className="pointer-events-none">{route.label}</span>
                        </div>
                      </Link>
                      <div className="w-[70%] ml-[68px] h-[1px] bg-gradient-to-r from-zinc-800 via-zinc-800/40 to-transparent" />
                    </div>
                  );
                })}

                {onOpenMessages && (
                  <div className="flex flex-col gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setDrawerOpen(false);
                        onOpenMessages();
                      }}
                      className="w-full text-left block cursor-pointer"
                    >
                      <div className="group flex items-center gap-4 px-4 py-3.5 rounded-xl border bg-transparent border-transparent text-zinc-400 hover:bg-white/5 hover:text-white transition-all duration-300 font-bold text-[0.95rem]">
                        <MessageCircleHeart
                          size={22}
                          className="text-emerald-400/80 group-hover:text-emerald-400"
                        />
                        <span className="pointer-events-none flex-1">Student Messages</span>
                        {messages.length > 0 && (
                          <span className="px-2 py-0.5 rounded-md bg-emerald-500/15 text-emerald-400 text-xs font-extrabold tabular-nums">
                            {messages.length}
                          </span>
                        )}
                      </div>
                    </button>
                    {activeApps.length > 0 && (
                      <div className="w-[70%] ml-[68px] h-[1px] bg-gradient-to-r from-zinc-800 via-zinc-800/40 to-transparent" />
                    )}
                  </div>
                )}

                {activeApps.map((app, index) => {
                  const path = `/app/${encodeURIComponent(app.id)}`;
                  const isActive = pathname === path;
                  const cover = resolveCoverStyle(app.ring_color, index);
                  const anyAppUrl = getDirectAppUrl(app);
                  const directUrl = shouldOpenDirectlyInNewTab(app) ? anyAppUrl : null;
                  const rowInner = (
                    <div
                      className={`group flex items-center gap-4 px-4 py-3.5 rounded-xl border transition-all duration-300 font-bold text-[0.95rem] ${
                        isActive
                          ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-400 shadow-[0_0_15px_rgba(16,185,129,0.05)]'
                          : 'bg-transparent border-transparent text-zinc-400 hover:bg-white/5 hover:text-white'
                      }`}
                    >
                      <div
                        style={{ background: cover.background }}
                        className={`relative w-8 h-8 rounded-lg p-[1.5px] flex-shrink-0 transition-all duration-300 ${
                          isActive
                            ? 'shadow-[0_0_10px_rgba(16,185,129,0.4)]'
                            : 'opacity-90 group-hover:opacity-100 group-hover:scale-105'
                        }`}
                      >
                        <div className="relative z-10 w-full h-full bg-black rounded-[6.5px] overflow-hidden flex items-center justify-center">
                          <SafeAppLogo
                            src={app.logo_url}
                            alt={app.name}
                            name={app.name}
                            className="w-full h-full bg-black object-cover"
                          />
                        </div>
                      </div>
                      <span className="pointer-events-none truncate">{app.name}</span>
                    </div>
                  );

                  return (
                    <div key={app.id} className="flex flex-col gap-2">
                      {!anyAppUrl ? (
                        <button
                          type="button"
                          onClick={() => {
                            setDrawerOpen(false);
                            if (onOpenMaintenance) {
                              onOpenMaintenance(app);
                            } else {
                              setLocalMaintenanceApp(app);
                            }
                          }}
                          className="block w-full text-left cursor-pointer border-0 bg-transparent p-0"
                        >
                          {rowInner}
                        </button>
                      ) : directUrl ? (
                        <a
                          href={directUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={() => {
                            setDrawerOpen(false);
                            void api.assignAppLink(app.id).catch(() => undefined);
                          }}
                          className="block"
                        >
                          {rowInner}
                        </a>
                      ) : (
                        <Link
                          to={path}
                          onClick={() => setDrawerOpen(false)}
                          className="block"
                        >
                          {rowInner}
                        </Link>
                      )}
                      {index !== activeApps.length - 1 && (
                        <div className="w-[70%] ml-[68px] h-[1px] bg-gradient-to-r from-zinc-800 via-zinc-800/40 to-transparent" />
                      )}
                    </div>
                  );
                })}
              </div>

              <div className="mt-auto p-5 border-t border-white/5 bg-[#111]">
                <div className="flex items-center justify-between gap-2.5 bg-[#0a0a0a] border border-emerald-500/20 p-3 rounded-2xl">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-10 h-10 flex-shrink-0 rounded-full flex items-center justify-center bg-emerald-500/15 border border-emerald-500/30 text-emerald-400">
                      {isInstalled && !apkHref ? <CheckCircle2 size={20} /> : <Smartphone size={19} />}
                    </div>
                    <div className="min-w-0">
                      <div className="text-[0.65rem] font-black tracking-wider uppercase text-emerald-400 leading-tight">
                        INSTALL GB STUDY APP
                      </div>
                      <div className="text-zinc-200 font-bold text-xs mt-0.5 truncate">
                        {apkHref
                          ? 'Direct APK Download'
                          : isInstalled
                            ? 'App Installed'
                            : 'Phone App Install'}
                      </div>
                    </div>
                  </div>
                  {apkHref ? (
                    <a
                      href={apkHref}
                      download="GB-STUDY.apk"
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={() => setDrawerOpen(false)}
                      className="shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 bg-emerald-500 text-black hover:bg-emerald-400 rounded-lg text-xs font-extrabold transition-all shadow-[0_0_12px_rgba(16,185,129,0.25)]"
                    >
                      <Download size={13} strokeWidth={2.5} />
                      <span>APK</span>
                    </a>
                  ) : isInstalled ? (
                    <span className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1.5 bg-emerald-500/10 text-emerald-400 border border-emerald-500/25 rounded-lg text-[11px] font-bold">
                      <Check size={13} />
                      <span>Active</span>
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => void handleInstallClick()}
                      className="shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 bg-emerald-500 text-black hover:bg-emerald-400 rounded-lg text-xs font-extrabold transition-all cursor-pointer shadow-[0_0_12px_rgba(16,185,129,0.25)]"
                    >
                      <Download size={13} strokeWidth={2.5} />
                      <span>Install</span>
                    </button>
                  )}
                </div>
              </div>
            </motion.aside>
          </>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {installGuideOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[100] flex items-center justify-center bg-black/75 backdrop-blur-sm p-4"
            onClick={() => setInstallGuideOpen(false)}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.94, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.94, y: 12 }}
              transition={{ duration: 0.18 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-sm rounded-3xl bg-[#0a0f0d] border border-emerald-500/30 p-5 shadow-[0_20px_60px_rgba(0,0,0,0.85)] text-white"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <img
                    src="/pwa-192x192.png"
                    alt="GB STUDY App"
                    className="w-12 h-12 rounded-2xl border border-emerald-500/35 object-cover bg-black"
                  />
                  <div>
                    <h3 className="text-base font-black tracking-tight text-white">
                      INSTALL GB STUDY APP
                    </h3>
                    <p className="text-xs text-emerald-400 font-semibold">
                      Direct Mobile App (WebAPK)
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setInstallGuideOpen(false)}
                  aria-label="Close install guide"
                  className="p-1.5 rounded-full bg-white/5 hover:bg-white/10 text-zinc-400 hover:text-white cursor-pointer"
                >
                  <X size={16} />
                </button>
              </div>

              <div className="mt-4 space-y-2.5 text-xs text-zinc-300">
                {isIOS ? (
                  <>
                    <div className="flex items-start gap-2.5 rounded-2xl bg-white/5 border border-white/10 p-3">
                      <Share2 size={16} className="text-emerald-400 shrink-0 mt-0.5" />
                      <p>
                        <strong className="text-white">Step 1:</strong> Safari me neeche{' '}
                        <strong className="text-emerald-400">Share</strong> button dabao.
                      </p>
                    </div>
                    <div className="flex items-start gap-2.5 rounded-2xl bg-white/5 border border-white/10 p-3">
                      <Smartphone size={16} className="text-emerald-400 shrink-0 mt-0.5" />
                      <p>
                        <strong className="text-white">Step 2:</strong> Neeche scroll karke{' '}
                        <strong className="text-emerald-400">Add to Home Screen</strong> dabao —
                        GB STUDY app install ho jayega.
                      </p>
                    </div>
                  </>
                ) : isInAppBrowser ? (
                  <>
                    <div className="flex items-start gap-2.5 rounded-2xl bg-white/5 border border-white/10 p-3">
                      <MoreVertical size={16} className="text-emerald-400 shrink-0 mt-0.5" />
                      <p>
                        <strong className="text-white">Step 1:</strong> Upar{' '}
                        <strong className="text-emerald-400">⋮ Menu</strong> dabao aur{' '}
                        <strong className="text-emerald-400">Open in Chrome</strong> select karo.
                      </p>
                    </div>
                    <div className="flex items-start gap-2.5 rounded-2xl bg-white/5 border border-white/10 p-3">
                      <Download size={16} className="text-emerald-400 shrink-0 mt-0.5" />
                      <p>
                        <strong className="text-white">Step 2:</strong> Chrome me{' '}
                        <strong className="text-emerald-400">Install</strong> dabate hi GB STUDY
                        phone me app ki tarah download/install ho jayega.
                      </p>
                    </div>
                  </>
                ) : (
                  <>
                    <div className="flex items-start gap-2.5 rounded-2xl bg-white/5 border border-white/10 p-3">
                      <MoreVertical size={16} className="text-emerald-400 shrink-0 mt-0.5" />
                      <p>
                        <strong className="text-white">Step 1:</strong> Chrome browser me upar right
                        corner par <strong className="text-emerald-400">⋮ Menu</strong> dabao.
                      </p>
                    </div>
                    <div className="flex items-start gap-2.5 rounded-2xl bg-white/5 border border-white/10 p-3">
                      <Download size={16} className="text-emerald-400 shrink-0 mt-0.5" />
                      <p>
                        <strong className="text-white">Step 2:</strong>{' '}
                        <strong className="text-emerald-400">Install app</strong> ya{' '}
                        <strong className="text-emerald-400">Add to Home screen</strong> par tap
                        karo — phone me full app install ho jayega.
                      </p>
                    </div>
                  </>
                )}
              </div>

              <div className="mt-4 flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => void handleCopyAppLink()}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl bg-white/10 hover:bg-white/15 border border-white/10 py-2.5 text-xs font-bold text-zinc-100 transition cursor-pointer"
                >
                  {copiedUrl ? <Check size={14} className="text-emerald-400" /> : <Copy size={14} />}
                  <span>{copiedUrl ? 'Link Copied' : 'Copy Chrome Link'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setInstallGuideOpen(false)}
                  className="px-4 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-black text-xs font-extrabold transition cursor-pointer"
                >
                  OK
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
      <PlatformMaintenanceModal
        app={localMaintenanceApp}
        onClose={() => setLocalMaintenanceApp(null)}
      />
    </>
  );
}
