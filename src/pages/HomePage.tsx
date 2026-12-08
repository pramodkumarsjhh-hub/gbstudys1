import { useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'motion/react';
import { History, Send } from 'lucide-react';
import { Link } from '../lib/router';
import type { PublicBootstrapResponse } from '../lib/api';
import { api, subscribeLiveUpdates } from '../lib/api';
import { normalizeExternalUrl } from '../lib/storage';
import type { AdminMessage, AppItem, SocialLinksMap, TelegramStats } from '../lib/types';
import { getDirectAppUrl, shouldOpenDirectlyInNewTab } from '../lib/appOpen';
import { GB_EMBLEM_URL, SafeAppLogo } from '../components/BrandLogo';
import { useSecretAdminTrigger } from '../components/SecretAdminBrand';
import { SocialJoinGateModal } from '../components/SocialJoinGateModal';
import { PlatformMaintenanceModal } from '../components/PlatformMaintenanceModal';
import { StudentMessagesModal } from '../components/StudentMessagesModal';
import { SidebarNav } from '../components/SidebarNav';
import { resolveCoverStyle } from '../lib/coverColors';

const LAST_PLATFORM_STORAGE_KEY = 'gb_last_platform_id';

function toCleanBrandLabel(raw?: string | null): string {
  const val = (raw || '').trim();
  if (!val || val === '𝐆𝐁 𝐒𝐓𝐔𝐃𝐘') return 'GB STUDY';
  return val;
}

export function HomePage({ initialData }: { initialData: PublicBootstrapResponse | null }) {
  const [apps, setApps] = useState<AppItem[]>(initialData?.apps ?? []);
  const [socialLinks, setSocialLinks] = useState<SocialLinksMap>(initialData?.socialLinks ?? {});
  const [headerTitle, setHeaderTitle] = useState(initialData?.headerTitle || 'GB STUDY');
  const [messages, setMessages] = useState<AdminMessage[]>(initialData?.messages ?? []);
  const [messagesOpen, setMessagesOpen] = useState(false);
  const [maintenanceApp, setMaintenanceApp] = useState<AppItem | null>(null);
  const [bootstrapReady, setBootstrapReady] = useState<boolean>(Boolean(initialData));
  const [telegramStats, setTelegramStats] = useState<TelegramStats | null>(
    initialData?.telegramStats ?? null,
  );
  const [lastPlatformId, setLastPlatformId] = useState<string | null>(() => {
    try {
      return window.localStorage.getItem(LAST_PLATFORM_STORAGE_KEY);
    } catch {
      return null;
    }
  });
  const lastSignatureRef = useRef('');
  const { triggerTap } = useSecretAdminTrigger();

  useEffect(() => {
    document.title = 'GB STUDY — Education Must Be Free For Everyone';
  }, []);

  useEffect(() => {
    let active = true;
    const syncBootstrap = (forceFresh = false) => {
      api
        .getBootstrap(forceFresh)
        .then((res) => {
          if (!active) return;
          const nextMessages = res.messages ?? [];
          const sig = JSON.stringify({
            a: res.apps,
            l: res.socialLinks,
            h: res.headerTitle,
            m: nextMessages,
            t: res.telegramStats,
          });
          if (sig !== lastSignatureRef.current) {
            lastSignatureRef.current = sig;
            setApps(res.apps);
            setSocialLinks(res.socialLinks);
            setHeaderTitle(res.headerTitle || 'GB STUDY');
            setMessages(nextMessages);
            if (res.telegramStats) setTelegramStats(res.telegramStats);
          }
          setBootstrapReady(true);
        })
        .catch(() => undefined);
    };

    const syncTelegramStats = () => {
      api
        .getTelegramStats()
        .then((res) => {
          if (active && res.telegramStats) {
            setTelegramStats(res.telegramStats);
          }
        })
        .catch(() => undefined);
    };

    syncBootstrap(false);
    syncTelegramStats();
    const unsubscribe = subscribeLiveUpdates(() => {
      syncBootstrap(true);
      syncTelegramStats();
    });
    const tgTimer = window.setInterval(() => {
      if (!document.hidden) syncTelegramStats();
    }, 60_000);
    return () => {
      active = false;
      unsubscribe();
      window.clearInterval(tgTimer);
    };
  }, []);

  const visibleApps = useMemo(() => apps.filter((app) => app.is_active), [apps]);
  const telegramUrl = normalizeExternalUrl(socialLinks.telegram) || 'https://t.me/gbstudy';
  const brandTitle = toCleanBrandLabel(headerTitle);

  const handlePlatformSelect = (appId: string) => {
    setLastPlatformId(appId);
    try {
      window.localStorage.setItem(LAST_PLATFORM_STORAGE_KEY, appId);
    } catch {
      // Ignore storage errors in private mode
    }
  };

  return (
    <div className="relative min-h-screen bg-black font-sans text-white overflow-x-hidden selection:bg-green-500/30">
      <SidebarNav
        apps={apps}
        socialLinks={socialLinks}
        messages={messages}
        onOpenMessages={() => setMessagesOpen(true)}
        onOpenMaintenance={(app) => setMaintenanceApp(app)}
      />

      <main className="relative w-full bg-black font-sans text-white overflow-hidden selection:bg-green-500/30 min-h-screen flex flex-col justify-center">
        <div
          className="absolute inset-0 z-0 pointer-events-none"
          style={{
            background: `
              radial-gradient(circle at 15% 15%, rgba(20, 83, 45, 0.25) 0%, transparent 45%),
              radial-gradient(circle at 85% 85%, rgba(6, 78, 59, 0.25) 0%, transparent 45%),
              radial-gradient(circle at 50% 45%, rgba(54, 83, 20, 0.12) 0%, transparent 50%)
            `,
          }}
        />

        <div className="relative z-10 flex flex-col items-center justify-center pt-14 md:pt-8 px-4 pb-12">
          <motion.header
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.05, ease: 'easeOut' }}
            className="text-center mb-10 md:mb-14 max-w-3xl flex flex-col items-center w-full"
          >
            <motion.button
              type="button"
              onClick={triggerTap}
              aria-label="GB STUDY"
              initial={{ scale: 0, rotate: -10 }}
              animate={{ scale: 1, rotate: 0 }}
              whileHover={{ scale: 1.07 }}
              whileTap={{ scale: 0.94 }}
              transition={{ type: 'spring', stiffness: 220, damping: 16, delay: 0.08 }}
              className="w-24 h-24 md:w-28 md:h-28 mx-auto mb-3 rounded-[24px] overflow-hidden border border-[#2AABEE]/40 shadow-[0_10px_28px_rgba(37,99,235,0.4)] cursor-pointer bg-black p-0 flex items-center justify-center"
            >
              <img
                src={GB_EMBLEM_URL}
                alt="GB STUDY"
                className="w-full h-full object-cover"
              />
            </motion.button>

            <h1 className="text-5xl md:text-7xl font-black tracking-tight mb-3">
              Welcome to <br />
              <span className="text-transparent bg-clip-text bg-gradient-to-r from-green-400 via-emerald-300 to-green-500 drop-shadow-[0_0_15px_rgba(34,197,94,0.4)]">
                {brandTitle}
              </span>
            </h1>

            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.25 }}
              className="mt-3 relative flex justify-center w-full"
            >
              <div className="absolute inset-0 bg-green-500/20 blur-xl rounded-full" />
              <h2 className="relative font-bold tracking-wide text-zinc-100 whitespace-nowrap text-[clamp(12px,3.8vw,24px)] drop-shadow-[0_0_8px_rgba(255,255,255,0.4)]">
                Education Must Be{' '}
                <span className="text-transparent bg-clip-text bg-gradient-to-r from-green-300 via-emerald-400 to-green-500 drop-shadow-[0_0_15px_rgba(34,197,94,0.9)]">
                  Free
                </span>{' '}
                For Everyone
              </h2>
            </motion.div>

            <motion.a
              href={telegramUrl}
              target="_blank"
              rel="noopener noreferrer"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.35 }}
              whileHover={{ scale: 1.015 }}
              whileTap={{ scale: 0.985 }}
              className="mt-5 w-full max-w-md flex items-center justify-between gap-3 px-4 py-2.5 rounded-2xl bg-zinc-900/75 hover:bg-zinc-900 border border-[#2AABEE]/30 hover:border-[#2AABEE]/60 backdrop-blur-md shadow-[0_6px_24px_rgba(42,171,238,0.12)] transition-colors group"
            >
              <div className="flex items-center gap-3 min-w-0 text-left">
                <div className="w-9 h-9 rounded-xl bg-[#2AABEE]/15 border border-[#2AABEE]/30 flex items-center justify-center shrink-0 text-[#2AABEE]">
                  <Send size={17} />
                </div>
                <div className="min-w-0">
                  <p className="text-xs sm:text-sm font-bold text-white truncate">
                    Join Official Telegram
                  </p>
                  <div className="flex items-center gap-1.5 mt-0.5">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 shrink-0 animate-pulse" />
                    <span className="text-[11px] text-zinc-400 font-medium truncate">
                      {telegramStats?.formatted ? (
                        <>
                          <strong className="text-emerald-300 font-bold tabular-nums">
                            {telegramStats.formatted} Subscribers
                          </strong>
                          {' '}• Backup &amp; Updates
                        </>
                      ) : (
                        <>Active Community • Backup &amp; Updates</>
                      )}
                    </span>
                  </div>
                </div>
              </div>
              <span className="shrink-0 px-3.5 py-1.5 rounded-xl bg-[#2AABEE] group-hover:bg-[#2298d6] text-white text-[11px] font-black uppercase tracking-wider transition-colors">
                Join
              </span>
            </motion.a>
          </motion.header>

          <motion.div
            initial="hidden"
            animate="visible"
            variants={{
              hidden: { opacity: 0 },
              visible: {
                opacity: 1,
                transition: { staggerChildren: 0.05 },
              },
            }}
            className="flex flex-wrap justify-center gap-4 md:gap-6 w-full max-w-6xl mx-auto"
          >
            {visibleApps.map((app, idx) => {
              const isRecent = lastPlatformId === app.id;
              const cover = resolveCoverStyle(app.ring_color, idx);
              const anyAppUrl = getDirectAppUrl(app);
              const directUrl = shouldOpenDirectlyInNewTab(app) ? anyAppUrl : null;
              const cardClass = `group relative flex flex-col items-center p-5 md:p-6 bg-zinc-900/40 hover:bg-zinc-800/60 backdrop-blur-md border ${
                isRecent ? 'border-green-500/35' : 'border-white/5'
              } hover:border-green-500/30 rounded-3xl transition-all duration-300 overflow-hidden w-full cursor-pointer`;

              const cardInner = (
                <>
                  <div className="absolute inset-0 bg-gradient-to-b from-transparent to-green-500/5 opacity-0 group-hover:opacity-100 transition-opacity duration-300" />
                  {isRecent && (
                    <span className="absolute top-2.5 right-2.5 px-2 py-0.5 rounded-full bg-green-500/20 border border-green-500/40 text-green-300 text-[9px] font-bold uppercase tracking-wider flex items-center gap-1">
                      <History size={9} /> Recent
                    </span>
                  )}
                  <div
                    style={{ background: cover.background, boxShadow: cover.boxShadow }}
                    className="relative w-20 h-20 mb-5 rounded-2xl p-[2px] shadow-lg transition-all duration-300"
                  >
                    <div className="relative z-10 w-full h-full bg-black rounded-[14px] overflow-hidden flex items-center justify-center">
                      <SafeAppLogo
                        src={app.logo_url}
                        alt={`${app.name} Icon`}
                        name={app.name}
                        loading={idx < 8 ? 'eager' : 'lazy'}
                        fetchPriority={idx < 4 ? 'high' : 'auto'}
                      />
                    </div>
                  </div>
                  <span className="text-zinc-200 font-bold text-sm md:text-base text-center group-hover:text-green-400 transition-colors duration-300 pointer-events-none">
                    {app.name}
                  </span>
                </>
              );

              return (
                <motion.div
                  key={app.id}
                  variants={{
                    hidden: { opacity: 0, y: 20 },
                    visible: { opacity: 1, y: 0 },
                  }}
                  whileHover={{ y: -8, scale: 1.02 }}
                  whileTap={{ scale: 0.95 }}
                  className="w-[calc(50%-0.5rem)] sm:w-[180px] lg:w-[210px] flex"
                >
                  {!anyAppUrl ? (
                    <button
                      type="button"
                      onClick={() => {
                        handlePlatformSelect(app.id);
                        setMaintenanceApp(app);
                      }}
                      className={cardClass}
                    >
                      {cardInner}
                    </button>
                  ) : directUrl ? (
                    <a
                      href={directUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={() => {
                        handlePlatformSelect(app.id);
                        void api.assignAppLink(app.id).catch(() => undefined);
                      }}
                      className={cardClass}
                    >
                      {cardInner}
                    </a>
                  ) : (
                    <Link
                      to={`/app/${encodeURIComponent(app.id)}`}
                      onClick={() => handlePlatformSelect(app.id)}
                      className={cardClass}
                    >
                      {cardInner}
                    </Link>
                  )}
                </motion.div>
              );
            })}
          </motion.div>
        </div>
      </main>

      <StudentMessagesModal
        open={messagesOpen}
        onClose={() => setMessagesOpen(false)}
        messages={messages}
        onMessageUpdated={(updated) =>
          setMessages((prev) => prev.map((m) => (m.id === updated.id ? updated : m)))
        }
        onMessagesSynced={setMessages}
      />

      <PlatformMaintenanceModal
        app={maintenanceApp}
        onClose={() => setMaintenanceApp(null)}
      />

      <SocialJoinGateModal socialLinks={socialLinks} ready={bootstrapReady} />
    </div>
  );
}
