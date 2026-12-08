import { useEffect, useMemo, useState } from 'react';
import { motion } from 'motion/react';
import { Clock3 } from 'lucide-react';
import type { PublicBootstrapResponse } from '../lib/api';
import { api, subscribeLiveUpdates } from '../lib/api';
import type { AdminMessage, AppItem, SocialLinksMap } from '../lib/types';
import { SafeAppLogo } from '../components/BrandLogo';
import { SocialJoinGateModal } from '../components/SocialJoinGateModal';
import { StudentMessagesModal } from '../components/StudentMessagesModal';
import { SidebarNav } from '../components/SidebarNav';
import { resolveCoverStyle } from '../lib/coverColors';

export function SoonPage({ initialData }: { initialData: PublicBootstrapResponse | null }) {
  const [apps, setApps] = useState<AppItem[]>(initialData?.apps ?? []);
  const [socialLinks, setSocialLinks] = useState<SocialLinksMap>(initialData?.socialLinks ?? {});
  const [messages, setMessages] = useState<AdminMessage[]>(initialData?.messages ?? []);
  const [messagesOpen, setMessagesOpen] = useState(false);
  const [bootstrapReady, setBootstrapReady] = useState<boolean>(Boolean(initialData));

  useEffect(() => {
    document.title = 'Coming Soon Apps — GB STUDY';
  }, []);

  useEffect(() => {
    let active = true;
    const sync = (forceFresh = false) => {
      api
        .getBootstrap(forceFresh)
        .then((res) => {
          if (!active) return;
          setApps(res.apps);
          setSocialLinks(res.socialLinks);
          setMessages(res.messages ?? []);
          setBootstrapReady(true);
        })
        .catch(() => undefined);
    };
    sync(false);
    const unsubscribe = subscribeLiveUpdates(() => sync(true));
    return () => {
      active = false;
      unsubscribe();
    };
  }, []);

  const upcomingApps = useMemo(() => apps.filter((app) => !app.is_active), [apps]);

  return (
    <div className="relative min-h-screen bg-black font-sans text-white overflow-x-hidden selection:bg-green-500/30">
      <SidebarNav
        apps={apps}
        socialLinks={socialLinks}
        messages={messages}
        onOpenMessages={() => setMessagesOpen(true)}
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

        <div className="relative z-10 flex flex-col items-center justify-center pt-16 md:pt-12 px-4 pb-12">
          <motion.header
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, ease: 'easeOut' }}
            className="text-center mb-10 max-w-2xl flex flex-col items-center w-full"
          >
            <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-xs font-bold uppercase tracking-widest mb-4">
              <Clock3 size={14} /> Coming Soon
            </div>
            <h1 className="text-4xl md:text-6xl font-black tracking-tight text-white">
              Upcoming{' '}
              <span className="text-transparent bg-clip-text bg-gradient-to-r from-green-400 via-emerald-300 to-green-500 drop-shadow-[0_0_15px_rgba(34,197,94,0.4)]">
                Platforms
              </span>
            </h1>
            <p className="mt-3 text-sm text-zinc-400">
              Naye study platforms jaldi hi GB STUDY par add kiye ja rahe hain.
            </p>
          </motion.header>

          {upcomingApps.length === 0 ? (
            <div className="rounded-3xl bg-zinc-900/40 backdrop-blur-md border border-white/5 px-8 py-12 text-center max-w-md w-full">
              <Clock3 size={28} className="mx-auto mb-3 text-emerald-400" />
              <p className="text-sm font-bold text-zinc-200">Abhi koi upcoming app nahi hai.</p>
              <p className="mt-1 text-xs text-zinc-500">Saare apps abhi live aur active hain!</p>
            </div>
          ) : (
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
              {upcomingApps.map((app, idx) => {
                const cover = resolveCoverStyle(app.ring_color, idx);
                return (
                <motion.article
                  key={app.id}
                  variants={{
                    hidden: { opacity: 0, y: 20 },
                    visible: { opacity: 1, y: 0 },
                  }}
                  whileHover={{ y: -6, scale: 1.02 }}
                  className="w-[calc(50%-0.5rem)] sm:w-[180px] lg:w-[210px] flex"
                >
                  <div className="group relative flex flex-col items-center p-5 md:p-6 bg-zinc-900/40 backdrop-blur-md border border-white/5 hover:border-green-500/30 rounded-3xl transition-all duration-300 overflow-hidden w-full">
                    <span className="absolute top-2.5 right-2.5 px-2 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-[9px] font-bold uppercase tracking-wider flex items-center gap-1">
                      <Clock3 size={9} /> Soon
                    </span>
                    <div
                      style={{ background: cover.background, boxShadow: cover.boxShadow }}
                      className="relative w-20 h-20 mb-5 rounded-2xl p-[2px] shadow-lg"
                    >
                      <div className="relative z-10 w-full h-full bg-black rounded-[14px] overflow-hidden flex items-center justify-center">
                        <SafeAppLogo
                          src={app.logo_url}
                          alt={`${app.name} Icon`}
                          name={app.name}
                          loading={idx < 8 ? 'eager' : 'lazy'}
                        />
                      </div>
                    </div>
                    <span className="text-zinc-200 font-bold text-sm md:text-base text-center">
                      {app.name}
                    </span>
                  </div>
                </motion.article>
                );
              })}
            </motion.div>
          )}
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

      <SocialJoinGateModal socialLinks={socialLinks} ready={bootstrapReady} />
    </div>
  );
}
