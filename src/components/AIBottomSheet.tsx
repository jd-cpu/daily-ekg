"use client";

import { useEffect, useRef, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { X, Sparkles } from "lucide-react";

type Props = {
  isOpen: boolean;
  diagnosis: string;
  difficultyClass: number;
  selected: string | null;
  isCorrect: boolean;
  onClose: () => void;
};

export default function AIBottomSheet({
  isOpen,
  diagnosis,
  difficultyClass,
  selected,
  isCorrect,
  onClose,
}: Props) {
  const [displayed, setDisplayed] = useState("");
  const [isTyping, setIsTyping] = useState(false);
  const [error, setError] = useState(false);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    if (!isOpen || !selected) return;

    // Cancel any in-flight request
    abortRef.current?.abort();
    const ctrl = new AbortController();
    abortRef.current = ctrl;

    setDisplayed("");
    setError(false);
    setIsTyping(true);

    (async () => {
      try {
        const res = await fetch("/api/explain", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ diagnosis, difficultyClass, selected, isCorrect }),
          signal: ctrl.signal,
        });

        if (!res.ok || !res.body) throw new Error("API error");

        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          setDisplayed((prev) => prev + decoder.decode(value, { stream: true }));
        }
      } catch (e) {
        if ((e as Error).name !== "AbortError") setError(true);
      } finally {
        setIsTyping(false);
      }
    })();

    return () => ctrl.abort();
  }, [isOpen, diagnosis, difficultyClass, selected, isCorrect]);

  // Reset when closed
  useEffect(() => {
    if (!isOpen) {
      abortRef.current?.abort();
      setDisplayed("");
      setIsTyping(false);
      setError(false);
    }
  }, [isOpen]);

  return (
    <AnimatePresence>
      {isOpen && (
        <>
          <motion.div
            key="backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="fixed inset-0 z-40"
            onClick={onClose}
          />

          <motion.div
            key="sheet"
            initial={{ y: "100%" }}
            animate={{ y: 0 }}
            exit={{ y: "100%" }}
            transition={{ type: "spring", stiffness: 340, damping: 32 }}
            className="fixed bottom-0 left-0 right-0 z-50 bg-zinc-900 border-t border-zinc-800 rounded-t-3xl max-h-[75dvh] flex flex-col"
          >
            {/* Handle */}
            <div className="flex justify-center pt-3 pb-1 shrink-0">
              <div className="w-10 h-1 rounded-full bg-zinc-700" />
            </div>

            {/* Header */}
            <div className="flex items-center justify-between px-5 py-3 shrink-0 border-b border-zinc-800">
              <div className="flex items-center gap-2">
                <div className="w-7 h-7 rounded-lg bg-violet-500/20 border border-violet-500/40 flex items-center justify-center">
                  <Sparkles size={14} className="text-violet-400" />
                </div>
                <span className="text-sm font-semibold text-zinc-100">
                  AI Interpretation
                </span>
                {isTyping && (
                  <span className="text-xs text-zinc-500 animate-pulse">
                    typing…
                  </span>
                )}
              </div>
              <button
                onClick={onClose}
                className="w-7 h-7 rounded-full bg-zinc-800 flex items-center justify-center text-zinc-400 hover:text-zinc-100 transition-colors"
              >
                <X size={14} />
              </button>
            </div>

            {/* Content */}
            <div className="overflow-y-auto px-5 py-4 flex-1">
              {error ? (
                <p className="text-red-400 text-sm">
                  Failed to load explanation. Check your API key in .env.local.
                </p>
              ) : !displayed && isTyping ? (
                <div className="flex items-center gap-2 text-zinc-500 text-sm">
                  <LoadingDots />
                  <span>Analysing strip…</span>
                </div>
              ) : (
                <p className="text-zinc-200 text-sm leading-relaxed font-mono">
                  {displayed}
                  {isTyping && (
                    <motion.span
                      animate={{ opacity: [1, 0] }}
                      transition={{ duration: 0.5, repeat: Infinity }}
                      className="inline-block w-0.5 h-4 bg-violet-400 ml-0.5 align-middle"
                    />
                  )}
                </p>
              )}
            </div>

            <div className="pb-6 shrink-0" />
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}

function LoadingDots() {
  return (
    <div className="flex gap-1">
      {[0, 1, 2].map((i) => (
        <motion.div
          key={i}
          className="w-1.5 h-1.5 rounded-full bg-violet-400"
          animate={{ opacity: [0.3, 1, 0.3], scale: [0.8, 1.1, 0.8] }}
          transition={{ duration: 1, repeat: Infinity, delay: i * 0.2 }}
        />
      ))}
    </div>
  );
}
