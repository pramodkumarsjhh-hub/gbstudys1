import { Fragment, useEffect, useState, type ReactNode } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Heart, MessageCircleHeart, Pin, Sparkles, X } from 'lucide-react';
import { api } from '../lib/api';
import {
  getLastSeenMessageId,
  getLikedMessageIds,
  getOrCreateVisitorId,
  setLastSeenMessageId,
  setLikedMessageIds,
} from '../lib/storage';
import type { AdminMessage } from '../lib/types';

function formatMessageDate(iso: string): string {
  try {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return '';
    return d.toLocaleString('en-IN', {
      day: '2-digit',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return '';
  }
}

function renderFormattedText(text: string): ReactNode {
  const parts = text.split(/(\*\*[^*\n]+\*\*|\*[^*\n]+\*)/g);
  return parts.map((part, idx) => {
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return (
        <strong key={idx} className="font-bold text-white">
          {part.slice(2, -2)}
        </strong>
      );
    }
    if (part.startsWith('*') && part.endsWith('*') && part.length > 2) {
      return (
        <em key={idx} className="italic text-emerald-300">
          {part.slice(1, -1)}
        </em>
      );
    }
    return <Fragment key={idx}>{part}</Fragment>;
  });
}

export function HeaderMessageButton({
  messages,
  onClick,
}: {
  messages: AdminMessage[];
  onClick: () => void;
}) {
  const [seenId, setSeenId] = useState<string | null>(() => getLastSeenMessageId());
  const latestId = messages[0]?.id ?? null;
  const hasUnread = Boolean(latestId && latestId !== seenId);

  useEffect(() => {
    setSeenId(getLastSeenMessageId());
  }, [latestId]);

  return (
    <motion.button
      type="button"
      whileHover={{ scale: 1.05 }}
      whileTap={{ scale: 0.95 }}
      onClick={() => {
        if (latestId) {
          setLastSeenMessageId(latestId);
          setSeenId(latestId);
        }
        onClick();
      }}
      aria-label="Open admin messages"
      title="Admin Messages"
      className="relative inline-flex items-center gap-2 px-3.5 py-2.5 bg-[#0a0a0a]/90 backdrop-blur-md border border-emerald-500/20 rounded-xl text-emerald-400 hover:bg-emerald-500/10 hover:border-emerald-500/40 shadow-[0_4px_20px_rgba(0,0,0,0.5)] transition-colors text-xs font-bold tracking-wider cursor-pointer"
    >
      <motion.span
        animate={hasUnread ? { rotate: [0, -10, 10, -6, 0] } : undefined}
        transition={{ duration: 1.6, repeat: Infinity, repeatDelay: 2.5 }}
        className="inline-flex"
      >
        <MessageCircleHeart size={18} strokeWidth={2.2} />
      </motion.span>
      <span>MSG</span>
      {messages.length > 0 && (
        <span className="inline-flex min-w-[18px] items-center justify-center rounded-md bg-emerald-500/20 px-1.5 py-0.5 text-[10px] font-black text-emerald-300 tabular-nums">
          {messages.length}
        </span>
      )}
      {hasUnread && (
        <span className="absolute -right-1 -top-1 flex h-2.5 w-2.5" aria-hidden="true">
          <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-80" />
          <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-emerald-500 shadow-[0_0_8px_#10b981]" />
        </span>
      )}
    </motion.button>
  );
}

export function StudentMessagesModal({
  open,
  onClose,
  messages,
  onMessageUpdated,
  onMessagesSynced,
}: {
  open: boolean;
  onClose: () => void;
  messages: AdminMessage[];
  onMessageUpdated: (updated: AdminMessage) => void;
  onMessagesSynced?: (messages: AdminMessage[]) => void;
}) {
  const [likedIds, setLikedIdsState] = useState<string[]>(() => getLikedMessageIds());
  const [busyId, setBusyId] = useState<string | null>(null);
  const [likeError, setLikeError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    if (messages[0]?.id) {
      setLastSeenMessageId(messages[0].id);
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, messages, onClose]);

  useEffect(() => {
    if (!open) return;
    let active = true;
    const visitorId = getOrCreateVisitorId();
    const refreshLiveMessages = () => {
      api
        .getMessages(visitorId)
        .then((res) => {
          if (!active) return;
          onMessagesSynced?.(res.messages);
          if (Array.isArray(res.likedIds)) {
            setLikedIdsState(res.likedIds);
            setLikedMessageIds(res.likedIds);
          }
        })
        .catch(() => undefined);
    };
    refreshLiveMessages();
    const timer = window.setInterval(() => {
      if (!document.hidden) refreshLiveMessages();
    }, 2500);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, [open, onMessagesSynced]);

  async function handleToggleLike(msg: AdminMessage) {
    if (busyId === msg.id) return;
    const prevLiked = likedIds;
    const isLiked = likedIds.includes(msg.id);
    const action = isLiked ? 'unlike' : 'like';
    const nextLiked = isLiked
      ? likedIds.filter((id) => id !== msg.id)
      : [...likedIds, msg.id];

    setLikeError(null);
    setLikedIdsState(nextLiked);
    setLikedMessageIds(nextLiked);
    onMessageUpdated({
      ...msg,
      likes: Math.max(0, (msg.likes || 0) + (isLiked ? -1 : 1)),
    });

    setBusyId(msg.id);
    try {
      const visitorId = getOrCreateVisitorId();
      const res = await api.toggleMessageLike(msg.id, visitorId, action);
      onMessageUpdated(res.message);
      if (Array.isArray(res.likedIds)) {
        setLikedIdsState(res.likedIds);
        setLikedMessageIds(res.likedIds);
      }
    } catch {
      setLikedIdsState(prevLiked);
      setLikedMessageIds(prevLiked);
      onMessageUpdated(msg);
      setLikeError('Like save nahi ho paya, internet check karke dobara tap karein.');
    } finally {
      setBusyId(null);
    }
  }

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          className="fixed inset-0 z-[100] flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-label="Admin messages for students"
          onClick={onClose}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.9, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.92, y: 16 }}
            transition={{ type: 'spring', stiffness: 320, damping: 26 }}
            className="relative flex max-h-[84vh] w-full max-w-md flex-col overflow-hidden rounded-3xl border border-emerald-500/30 bg-[#0a0a0a]/95 text-zinc-100 shadow-[0_24px_80px_rgba(0,0,0,0.9),0_0_40px_rgba(16,185,129,0.16)]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-white/5 bg-gradient-to-r from-emerald-500/15 via-emerald-500/5 to-transparent px-5 py-4">
              <div className="flex items-center gap-3">
                <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-emerald-500/30 bg-emerald-500/15 text-emerald-400">
                  <MessageCircleHeart size={20} />
                </span>
                <div>
                  <h2 className="text-sm font-black tracking-wide text-white">
                    ADMIN MESSAGES
                  </h2>
                  <p className="text-[11px] text-zinc-400">
                    Students ke liye important updates &amp; notices
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close messages"
                className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-white/5 text-zinc-400 transition hover:bg-white/10 hover:text-white cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>

            {likeError && (
              <div className="border-b border-rose-500/30 bg-rose-500/10 px-4 py-2 text-xs font-medium text-rose-300">
                {likeError}
              </div>
            )}

            <div className="flex-1 space-y-3 overflow-y-auto p-4 custom-scrollbar">
              {messages.length === 0 ? (
                <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-emerald-500/20 bg-zinc-900/40 px-4 py-10 text-center">
                  <Sparkles size={24} className="mb-2 text-emerald-400" />
                  <p className="text-sm font-semibold text-zinc-200">
                    Abhi koi message nahi hai
                  </p>
                  <p className="mt-1 text-xs text-zinc-500">
                    Admin jab naya message bhejega to sabse pehle yahin dikhega.
                  </p>
                </div>
              ) : (
                messages.map((msg, idx) => {
                  const isLiked = likedIds.includes(msg.id);
                  const dateLabel = msg.is_permanent ? '' : formatMessageDate(msg.created_at);
                  return (
                    <motion.article
                      key={msg.id}
                      initial={{ opacity: 0, y: 12 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.3, delay: Math.min(idx * 0.05, 0.2) }}
                      className={`rounded-2xl border p-4 ${
                        msg.is_permanent
                          ? 'border-emerald-500/35 bg-zinc-900/80 shadow-[0_0_24px_rgba(16,185,129,0.08)]'
                          : 'border-white/10 bg-zinc-900/50'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <h3 className="text-sm font-bold text-emerald-300">
                          {msg.title || 'GB STUDY Notice'}
                        </h3>
                        {msg.is_permanent ? (
                          <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-emerald-500/35 bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold tracking-wide text-emerald-300">
                            <Pin size={10} /> PINNED
                          </span>
                        ) : (
                          dateLabel && (
                            <span className="shrink-0 text-[10px] font-medium text-zinc-500">
                              {dateLabel}
                            </span>
                          )
                        )}
                      </div>
                      <p className="mt-2.5 whitespace-pre-wrap text-[13px] leading-relaxed text-zinc-200">
                        {renderFormattedText(msg.body)}
                      </p>
                      <div className="mt-3 flex items-center justify-between border-t border-white/5 pt-2.5">
                        <span className="text-[11px] font-medium text-zinc-500">
                          GB STUDY Admin
                        </span>
                        <motion.button
                          type="button"
                          whileHover={{ scale: 1.05 }}
                          whileTap={{ scale: 0.9 }}
                          disabled={busyId === msg.id}
                          onClick={() => void handleToggleLike(msg)}
                          aria-label={isLiked ? 'Unlike message' : 'Like message'}
                          className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-bold transition-colors cursor-pointer ${
                            isLiked
                              ? 'border-rose-500/60 bg-rose-500/20 text-rose-200 shadow-[0_0_16px_rgba(244,63,94,0.25)]'
                              : 'border-white/10 bg-white/5 text-zinc-300 hover:border-rose-500/40 hover:text-rose-200'
                          }`}
                        >
                          <Heart
                            size={14}
                            className={isLiked ? 'fill-rose-500 text-rose-400' : ''}
                          />
                          <span className="tabular-nums">{msg.likes || 0}</span>
                          <span>{isLiked ? 'Liked' : 'Like'}</span>
                        </motion.button>
                      </div>
                    </motion.article>
                  );
                })
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
