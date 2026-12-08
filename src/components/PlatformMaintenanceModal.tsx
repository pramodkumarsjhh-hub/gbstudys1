import { useEffect } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { X } from 'lucide-react';
import type { AppItem } from '../lib/types';
import { SafeAppLogo } from './BrandLogo';

export function PlatformMaintenanceModal({
  app,
  onClose,
}: {
  app: AppItem | null;
  onClose: () => void;
}) {
  useEffect(() => {
    if (!app) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [app, onClose]);

  const cleanName = app?.name?.trim() || 'Platform';

  return (
    <AnimatePresence>
      {app && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          onClick={onClose}
          className="fixed inset-0 z-[130] flex items-center justify-center bg-black/80 p-4 backdrop-blur-md"
          role="dialog"
          aria-modal="true"
          aria-labelledby="maintenance-modal-title"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.94, y: 14 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 10 }}
            transition={{ duration: 0.22 }}
            onClick={(e) => e.stopPropagation()}
            className="relative w-full max-w-[390px] overflow-hidden rounded-[26px] border border-[#1d5478] bg-[#070f1a] px-6 pt-8 pb-6 text-center text-white shadow-[0_24px_70px_rgba(0,0,0,0.92),0_0_44px_rgba(42,171,238,0.2)]"
          >
            <div
              className="pointer-events-none absolute inset-0"
              style={{
                background:
                  'radial-gradient(circle at 50% -10%, rgba(42, 171, 238, 0.25) 0%, rgba(16, 68, 108, 0.1) 44%, transparent 74%)',
              }}
            />

            <button
              type="button"
              onClick={onClose}
              aria-label="Close maintenance popup"
              className="absolute top-4 right-4 z-20 flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border border-white/15 bg-white/[0.06] text-zinc-300 transition hover:bg-white/15 hover:text-white"
            >
              <X size={16} strokeWidth={2} />
            </button>

            <div className="relative z-10 flex flex-col items-center">
              <div className="flex h-20 w-20 items-center justify-center rounded-[20px] border-2 border-[#38BDF8] bg-[#050c17] p-1 shadow-[0_0_26px_rgba(56,189,248,0.35)]">
                <div className="flex h-full w-full items-center justify-center overflow-hidden rounded-[14px] bg-black">
                  <SafeAppLogo
                    src={app.logo_url}
                    alt={`${cleanName} Icon`}
                    name={cleanName}
                  />
                </div>
              </div>

              <span className="mt-4 inline-flex items-center justify-center rounded-full border border-[#2AABEE]/45 bg-[#0c2136] px-4 py-1 text-[11px] font-extrabold uppercase tracking-[0.08em] text-[#7dd3fc]">
                {cleanName}
              </span>

              <h2
                id="maintenance-modal-title"
                className="mt-3 font-serif text-[23px] font-bold leading-snug tracking-tight text-white sm:text-[25px]"
              >
                {cleanName} is under maintenance
              </h2>

              <p className="mt-2 text-[13.5px] font-medium text-zinc-300">
                We will fix it as soon as possible.
              </p>

              <div className="mt-5 inline-flex max-w-full items-center gap-2.5 rounded-full border border-[#1d5478] bg-[#0b1b2e]/90 px-4 py-2 text-[12px] font-semibold text-zinc-200">
                <span
                  className="h-2.5 w-2.5 shrink-0 rounded-full bg-[#38BDF8] shadow-[0_0_10px_#38BDF8]"
                  aria-hidden="true"
                />
                <span className="truncate">Scheduled Maintenance &amp; Server Upgrade</span>
              </div>

              <button
                type="button"
                onClick={onClose}
                className="mt-6 flex w-full cursor-pointer items-center justify-center rounded-2xl bg-gradient-to-r from-[#38BDF8] via-[#2AABEE] to-[#1D7FE2] px-5 py-3.5 text-[15px] font-extrabold text-white shadow-[0_8px_28px_rgba(42,171,238,0.42)] transition hover:brightness-110 active:scale-[0.98]"
              >
                Understood
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
