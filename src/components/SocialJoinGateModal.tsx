import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ExternalLink, X } from 'lucide-react';
import {
  isSocialGateUnlocked,
  normalizeExternalUrl,
  setSocialGateUnlocked,
} from '../lib/storage';
import type { SocialLinksMap } from '../lib/types';
import { GB_EMBLEM_URL } from './BrandLogo';
import { useSecretAdminTrigger } from './SecretAdminBrand';
import { TelegramIcon } from './SocialIcons';

const SESSION_DISMISS_KEY = 'gb_tg_popup_dismissed_v1';

function isSessionDismissed(): boolean {
  try {
    return typeof window !== 'undefined' && window.sessionStorage.getItem(SESSION_DISMISS_KEY) === '1';
  } catch {
    return false;
  }
}

function markSessionDismissed(): void {
  try {
    if (typeof window !== 'undefined') {
      window.sessionStorage.setItem(SESSION_DISMISS_KEY, '1');
    }
  } catch {
    // ignore storage errors
  }
}

export function SocialJoinGateModal({
  socialLinks,
  ready = true,
}: {
  socialLinks: SocialLinksMap;
  ready?: boolean;
}) {
  const { triggerTap } = useSecretAdminTrigger();
  const [dismissed, setDismissed] = useState<boolean>(
    () => isSocialGateUnlocked() || isSessionDismissed(),
  );

  const telegramUrl = normalizeExternalUrl(socialLinks.telegram) || 'https://t.me/gbstudy';
  const shouldShow = ready && !dismissed;

  useEffect(() => {
    if (!shouldShow) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        markSessionDismissed();
        setDismissed(true);
      }
    };
    window.addEventListener('keydown', onKeyDown);

    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [shouldShow]);

  function handleSkip() {
    markSessionDismissed();
    setDismissed(true);
  }

  function handleJoin() {
    setSocialGateUnlocked(true);
    markSessionDismissed();
    setDismissed(true);
  }

  return (
    <AnimatePresence>
      {shouldShow && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          onClick={handleSkip}
          className="fixed inset-0 z-[120] flex items-center justify-center bg-black/80 p-4 backdrop-blur-md"
          role="dialog"
          aria-modal="true"
          aria-labelledby="telegram-popup-title"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.94, y: 14 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 10 }}
            transition={{ duration: 0.22 }}
            onClick={(e) => e.stopPropagation()}
            className="relative w-full max-w-[355px] overflow-hidden rounded-[26px] border border-[#1d5478] bg-[#070f1a] px-6 pt-7 pb-6 text-center text-white shadow-[0_24px_70px_rgba(0,0,0,0.92),0_0_40px_rgba(38,165,228,0.18)]"
          >
            <div
              className="pointer-events-none absolute inset-0"
              style={{
                background:
                  'radial-gradient(circle at 50% -8%, rgba(42, 171, 238, 0.25) 0%, rgba(16, 68, 108, 0.1) 42%, transparent 72%)',
              }}
            />

            <button
              type="button"
              onClick={handleSkip}
              aria-label="Close popup"
              className="absolute top-4 right-4 z-20 flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border border-white/20 bg-white/[0.06] text-zinc-300 transition hover:bg-white/15 hover:text-white"
            >
              <X size={16} strokeWidth={2} />
            </button>

            <div className="relative z-10 flex flex-col items-center">
              <button
                type="button"
                onClick={triggerTap}
                aria-label="GB STUDY"
                className="flex h-16 w-16 cursor-pointer items-center justify-center overflow-hidden rounded-2xl border border-white/15 bg-black shadow-[0_8px_24px_rgba(0,0,0,0.65)]"
              >
                <img
                  src={GB_EMBLEM_URL}
                  alt="GB STUDY"
                  className="h-full w-full object-cover"
                />
              </button>

              <span className="mt-4 inline-flex items-center gap-1.5 rounded-full border border-[#2AABEE]/40 bg-[#2AABEE]/10 px-3 py-1 text-[10.5px] font-extrabold uppercase tracking-[0.06em] text-[#58c4f6]">
                <span className="flex h-3.5 w-3.5 items-center justify-center rounded-full bg-[#38BDF8] text-[#07111e]">
                  <TelegramIcon className="h-2.5 w-2.5" />
                </span>
                <span>GB STUDY OFFICIAL</span>
              </span>

              <h2
                id="telegram-popup-title"
                className="mt-3 text-[22px] font-black leading-tight tracking-tight text-white"
              >
                Join Our Telegram Channel
              </h2>

              <p className="mt-2.5 text-[12.5px] leading-relaxed text-zinc-400">
                Free batches, PDFs, notes &amp; backup links sabse pehle paane ke liye hamara
                official Telegram channel join karein.
              </p>

              <a
                href={telegramUrl}
                target="_blank"
                rel="noopener noreferrer"
                onClick={handleJoin}
                className="mt-6 flex w-full items-center justify-center gap-2.5 rounded-2xl bg-gradient-to-r from-[#2eb4f5] to-[#239ce0] px-5 py-3.5 text-[15px] font-extrabold text-white shadow-[0_6px_28px_rgba(42,171,238,0.45)] transition hover:brightness-110 active:scale-[0.98]"
              >
                <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-white text-[#239ce0]">
                  <TelegramIcon className="h-3 w-3" />
                </span>
                <span>Join Telegram Channel</span>
                <ExternalLink size={16} className="shrink-0 opacity-90" />
              </a>

              <button
                type="button"
                onClick={handleSkip}
                className="mt-4 inline-block cursor-pointer border-0 bg-transparent px-3 py-1 text-[12.5px] font-semibold text-zinc-400 transition hover:text-zinc-200"
              >
                Abhi Nahi (Skip)
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
