import { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import { ArrowUpRight, BadgeCheck, BellRing, Globe, ShieldCheck, Users, Zap } from 'lucide-react';
import type { PublicBootstrapResponse } from '../lib/api';
import { api, subscribeLiveUpdates } from '../lib/api';
import { normalizeExternalUrl } from '../lib/storage';
import type { AdminMessage, AppItem, SocialLinksMap, SocialPlatform } from '../lib/types';
import { GB_EMBLEM_URL } from '../components/BrandLogo';
import { InstagramIcon, TelegramIcon, WhatsAppIcon, YouTubeIcon } from '../components/SocialIcons';
import { SocialJoinGateModal } from '../components/SocialJoinGateModal';
import { StudentMessagesModal } from '../components/StudentMessagesModal';
import { SidebarNav } from '../components/SidebarNav';

const SOCIAL_ITEMS: Array<{
  platform: SocialPlatform;
  label: string;
  fallbackHref: string;
  icon: typeof TelegramIcon;
  accent: string;
}> = [
  {
    platform: 'telegram',
    label: 'Telegram',
    fallbackHref: 'https://t.me/gbstudy',
    icon: TelegramIcon,
    accent: 'text-[#2AABEE] border-[#2AABEE]/30 bg-[#2AABEE]/10',
  },
  {
    platform: 'youtube',
    label: 'YouTube',
    fallbackHref: 'https://youtube.com/@gbstudy',
    icon: YouTubeIcon,
    accent: 'text-rose-400 border-rose-500/30 bg-rose-500/10',
  },
  {
    platform: 'whatsapp',
    label: 'WhatsApp',
    fallbackHref: 'https://whatsapp.com/',
    icon: WhatsAppIcon,
    accent: 'text-emerald-400 border-emerald-500/30 bg-emerald-500/10',
  },
  {
    platform: 'instagram',
    label: 'Instagram',
    fallbackHref: 'https://instagram.com/gbstudy',
    icon: InstagramIcon,
    accent: 'text-pink-400 border-pink-500/30 bg-pink-500/10',
  },
];

const STATS = [
  { value: '25+', label: 'Platforms', highlight: false },
  { value: '50K+', label: 'Total Users', highlight: true },
  { value: '3 Yrs', label: 'Experience', highlight: false },
  { value: '100%', label: 'Always Free', highlight: false },
];

const VALUES = [
  {
    icon: ShieldCheck,
    title: 'Free Forever',
    text: 'Koi paywall nahi, koi subscription nahi. Premium apps sabke liye — yeh haq hai, privilege nahi.',
  },
  {
    icon: Users,
    title: 'Student-First',
    text: 'Har design decision, har feature — student ke liye bana, investor ke liye nahi.',
  },
  {
    icon: Zap,
    title: 'Speed & Access',
    text: 'Low-end devices aur slow connections ke liye optimised. 2G pe chale, tabhi ship hota hai.',
  },
  {
    icon: Globe,
    title: 'Pan-India Reach',
    text: 'Metro se gaon tak — students aur success ke beech ka har barrier todna hai.',
  },
];

const QUOTES = [
  {
    text: 'The best investment you can make is in yourself and the people around you.',
    author: 'Warren Buffett',
  },
  {
    text: 'Knowledge should be free. Every student deserves a fair shot — regardless of their wallet.',
    author: 'Sarvottam',
  },
];

export function OwnerPage({ initialData }: { initialData: PublicBootstrapResponse | null }) {
  const [apps, setApps] = useState<AppItem[]>(initialData?.apps ?? []);
  const [socialLinks, setSocialLinks] = useState<SocialLinksMap>(initialData?.socialLinks ?? {});
  const [messages, setMessages] = useState<AdminMessage[]>(initialData?.messages ?? []);
  const [messagesOpen, setMessagesOpen] = useState(false);
  const [bootstrapReady, setBootstrapReady] = useState<boolean>(Boolean(initialData));

  useEffect(() => {
    document.title = 'Owner — GB STUDY';
  }, []);

  useEffect(() => {
    let active = true;
    const sync = () => {
      api
        .getBootstrap()
        .then((res) => {
          if (!active) return;
          setApps(res.apps);
          setSocialLinks(res.socialLinks);
          setMessages(res.messages ?? []);
          setBootstrapReady(true);
        })
        .catch(() => undefined);
    };
    sync();
    const unsubscribe = subscribeLiveUpdates(sync);
    return () => {
      active = false;
      unsubscribe();
    };
  }, []);

  return (
    <div className="relative min-h-screen bg-black font-sans text-white overflow-x-hidden selection:bg-green-500/30">
      <SidebarNav
        apps={apps}
        socialLinks={socialLinks}
        messages={messages}
        onOpenMessages={() => setMessagesOpen(true)}
      />

      <main className="relative w-full bg-black font-sans text-white overflow-hidden selection:bg-green-500/30 min-h-screen">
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

        <div className="relative z-10 mx-auto max-w-3xl px-4 pt-20 pb-16 space-y-5">
          <motion.section
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5 }}
            className="text-center flex flex-col items-center"
          >
            <div className="flex items-center justify-center gap-3 mb-5">
              {SOCIAL_ITEMS.map(({ platform, fallbackHref, icon: Icon, label, accent }) => {
                const href = normalizeExternalUrl(socialLinks[platform]) || fallbackHref;
                return (
                  <motion.a
                    key={platform}
                    href={href}
                    target="_blank"
                    rel="noreferrer"
                    aria-label={label}
                    whileHover={{ scale: 1.12, y: -2 }}
                    whileTap={{ scale: 0.92 }}
                    className={`w-11 h-11 rounded-2xl border flex items-center justify-center transition-colors ${accent}`}
                  >
                    <Icon className="w-5 h-5" />
                  </motion.a>
                );
              })}
            </div>

            <div className="relative w-24 h-24 rounded-3xl bg-gradient-to-br from-emerald-400 to-green-600 p-[2px] shadow-[0_0_30px_rgba(34,197,94,0.3)] mb-4">
              <div className="w-full h-full bg-black rounded-[22px] overflow-hidden flex items-center justify-center">
                <img
                  src={GB_EMBLEM_URL}
                  alt="GB STUDY icon"
                  className="w-full h-full object-cover"
                  referrerPolicy="no-referrer"
                />
              </div>
              <span className="absolute -bottom-2 -right-2 w-8 h-8 rounded-full bg-emerald-500 border-2 border-black flex items-center justify-center text-black shadow-lg">
                <BadgeCheck size={18} strokeWidth={2.5} />
              </span>
            </div>

            <h1 className="text-3xl md:text-4xl font-black tracking-tight text-white">
              SARVOTTAM{' '}
              <span className="text-transparent bg-clip-text bg-gradient-to-r from-green-400 to-emerald-400">
                ✦
              </span>
            </h1>
            <p className="mt-2 text-sm text-zinc-400 max-w-md leading-relaxed">
              Founder of <strong className="text-emerald-400">GB STUDY</strong> — students tak free,
              high-quality apps aur education pahunchana, poore India mein.
            </p>
          </motion.section>

          <section className="grid grid-cols-2 sm:grid-cols-4 gap-3" aria-label="Stats">
            {STATS.map((stat, idx) => (
              <motion.div
                key={stat.label}
                initial={{ opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: idx * 0.05 }}
                whileHover={{ y: -4 }}
                className={`p-4 rounded-3xl bg-zinc-900/40 backdrop-blur-md border text-center ${
                  stat.highlight ? 'border-emerald-500/40' : 'border-white/5'
                }`}
              >
                <strong
                  className={`block text-2xl font-black ${
                    stat.highlight ? 'text-emerald-400' : 'text-white'
                  }`}
                >
                  {stat.value}
                </strong>
                <span className="block mt-1 text-[10px] font-bold uppercase tracking-widest text-zinc-500">
                  {stat.label}
                </span>
              </motion.div>
            ))}
          </section>

          <section className="p-6 rounded-3xl bg-zinc-900/40 backdrop-blur-md border border-emerald-500/20">
            <div className="inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 mb-3">
              <BellRing size={22} />
            </div>
            <h2 className="text-xl font-black text-white">“Sabko Free, High-Quality Apps.”</h2>
            <p className="mt-2 text-sm text-zinc-400 leading-relaxed">
              Koi bhi student paise ki wajah se peeche na rahe. Main aise free platforms banata hoon
              jo India ke har aspirant — sheher se gaon tak — ko wahi quality dete hain jo pehle
              hazaaron mein milti thi.
            </p>
          </section>

          <section className="grid grid-cols-1 sm:grid-cols-2 gap-3" aria-label="Values">
            {VALUES.map(({ icon: Icon, title, text }) => (
              <article
                key={title}
                className="p-5 rounded-3xl bg-zinc-900/40 backdrop-blur-md border border-white/5 hover:border-green-500/30 transition-colors"
              >
                <Icon size={22} className="text-emerald-400 mb-3" />
                <h3 className="text-base font-bold text-white">{title}</h3>
                <p className="mt-1.5 text-xs text-zinc-400 leading-relaxed">{text}</p>
              </article>
            ))}
          </section>

          {QUOTES.map((q) => (
            <section
              key={q.author}
              className="p-6 rounded-3xl bg-zinc-900/40 backdrop-blur-md border border-white/5"
            >
              <p className="text-sm italic text-zinc-200 leading-relaxed">“{q.text}”</p>
              <p className="mt-2 text-xs font-bold text-emerald-400">— {q.author}</p>
            </section>
          ))}

          <section className="space-y-2.5" aria-label="Social links">
            {SOCIAL_ITEMS.map(({ platform, label, fallbackHref, icon: Icon, accent }) => {
              const href = normalizeExternalUrl(socialLinks[platform]) || fallbackHref;
              return (
                <motion.a
                  key={platform}
                  href={href}
                  target="_blank"
                  rel="noreferrer"
                  whileHover={{ x: 4 }}
                  whileTap={{ scale: 0.98 }}
                  className="flex items-center gap-3.5 p-4 rounded-2xl bg-zinc-900/40 hover:bg-zinc-800/60 backdrop-blur-md border border-white/5 hover:border-green-500/30 transition-colors"
                >
                  <span className={`w-10 h-10 rounded-xl border flex items-center justify-center ${accent}`}>
                    <Icon className="w-5 h-5" />
                  </span>
                  <span className="font-bold text-sm text-zinc-100 flex-1">{label}</span>
                  <ArrowUpRight size={18} className="text-zinc-500" />
                </motion.a>
              );
            })}
          </section>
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
