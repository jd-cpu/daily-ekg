"use client";

import { useState, useCallback, useEffect } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Sparkles, ChevronRight, ChevronLeft, Shuffle, CheckCircle, Trash2 } from "lucide-react";

import { mockEKGCards, type EKGCard } from "@/lib/ekgData";
import EKGCardComponent from "@/components/EKGCard";
import OptionButtons from "@/components/OptionButtons";
import AIBottomSheet from "@/components/AIBottomSheet";
import TopBar from "@/components/TopBar";

// ── localStorage ────────────────────────────────────────────────────────────
const LS_KEY = "daily-ekg-wrong-ids";
function loadWrongIds(): Set<string> {
  if (typeof window === "undefined") return new Set();
  try {
    const raw = localStorage.getItem(LS_KEY);
    return raw ? new Set(JSON.parse(raw) as string[]) : new Set();
  } catch { return new Set(); }
}
function persistWrongIds(ids: Set<string>) {
  if (typeof window !== "undefined")
    localStorage.setItem(LS_KEY, JSON.stringify([...ids]));
}
function shuffled<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

type Mode = "all" | "wrong";

export default function Home() {
  const [mode, setMode]           = useState<Mode>("all");
  const [deck, setDeck]           = useState<EKGCard[]>([...mockEKGCards]);
  const [cardIndex, setCardIndex] = useState(0);
  const [selected, setSelected]   = useState<string | null>(null);
  const [streak, setStreak]       = useState(0);
  const [showAI, setShowAI]       = useState(false);
  const [exitDir, setExitDir]     = useState<1 | -1>(1);
  const [isExiting, setIsExiting] = useState(false);
  const [wrongIds, setWrongIds]   = useState<Set<string>>(new Set());

  useEffect(() => { setWrongIds(loadWrongIds()); }, []);

  const card       = deck[cardIndex];
  const isAnswered = selected !== null;
  const isCorrect  = selected === card?.correctAnswer;
  const isFirst    = cardIndex === 0;
  const isLast     = cardIndex === deck.length - 1;
  const isFinished = deck.length > 0 && cardIndex >= deck.length;
  const wrongEmpty = mode === "wrong" && deck.length === 0;

  // ── navigate: "next" or "prev" ─────────────────────────────────────────────
  const navigate = useCallback(
    (dir: "next" | "prev") => {
      if (isExiting) return;
      if (dir === "prev" && cardIndex <= 0) return;
      if (dir === "next" && cardIndex >= deck.length) return;

      // next: current exits left  (-300), incoming enters from right (+300) → exitDir=1
      // prev: current exits right (+300), incoming enters from left  (-300) → exitDir=-1
      setExitDir(dir === "next" ? 1 : -1);
      setIsExiting(true);
      setTimeout(() => {
        setCardIndex((i) => (dir === "next" ? i + 1 : i - 1));
        setSelected(null);
        setShowAI(false);
        setIsExiting(false);
      }, 300);
    },
    [isExiting, cardIndex, deck.length]
  );

  // swipe left = next card  |  swipe right = previous card
  const handleSwipe = useCallback(
    (dir: "left" | "right") => navigate(dir === "left" ? "next" : "prev"),
    [navigate]
  );

  // ── mode / shuffle ──────────────────────────────────────────────────────────
  function switchMode(next: Mode) {
    if (next === mode) return;
    setMode(next);
    setCardIndex(0);
    setSelected(null);
    setShowAI(false);
    setDeck(next === "all"
      ? [...mockEKGCards]
      : mockEKGCards.filter((c) => wrongIds.has(c.id)));
  }

  function handleShuffle() {
    setDeck((d) => shuffled(d));
    setCardIndex(0);
    setSelected(null);
    setShowAI(false);
  }

  function handleClearWrong() {
    const empty = new Set<string>();
    persistWrongIds(empty);
    setWrongIds(empty);
    if (mode === "wrong") switchMode("all");
  }

  // ── answer ──────────────────────────────────────────────────────────────────
  function handleSelect(option: string) {
    if (isAnswered || !card) return;
    setSelected(option);
    if (option === card.correctAnswer) {
      setStreak((s) => s + 1);
    } else {
      setStreak(0);
      setWrongIds((prev) => {
        const next = new Set(prev).add(card.id);
        persistWrongIds(next);
        return next;
      });
    }
  }

  // ── "Got it" in wrong mode ──────────────────────────────────────────────────
  function handleGotIt() {
    if (!card) return;
    setWrongIds((prev) => {
      const next = new Set(prev);
      next.delete(card.id);
      persistWrongIds(next);
      return next;
    });
    setDeck((d) => d.filter((c) => c.id !== card.id));
    setSelected(null);
    setShowAI(false);
  }

  // ── edge screens ────────────────────────────────────────────────────────────
  if (wrongEmpty) return <EmptyWrongScreen onSwitch={() => switchMode("all")} />;

  if (isFinished) {
    return (
      <FinishedScreen
        mode={mode} streak={streak}
        total={deck.length || cardIndex}
        onRestart={() => {
          setCardIndex(0); setStreak(0); setSelected(null);
          setDeck(mode === "wrong"
            ? mockEKGCards.filter((c) => wrongIds.has(c.id))
            : [...mockEKGCards]);
        }}
        onSwitchMode={() => switchMode("all")}
      />
    );
  }

  return (
    <main className="bg-zinc-950 select-none md:h-dvh md:overflow-hidden md:flex md:flex-col md:items-center">
      <div className="w-full max-w-5xl mx-auto flex flex-col px-3 py-3 gap-2.5 md:h-full md:overflow-hidden">

        <TopBar
          difficultyClass={card.difficultyClass}
          streak={streak}
          cardIndex={cardIndex + 1}
          total={deck.length}
        />

        {/* Mode toggle + shuffle */}
        <div className="flex items-center gap-2 px-1">
          <div className="flex flex-1 bg-zinc-900 rounded-xl p-0.5 gap-0.5">
            <button onClick={() => switchMode("all")}
              className={`flex-1 py-1.5 text-xs font-semibold rounded-[10px] transition-all ${
                mode === "all" ? "bg-zinc-100 text-zinc-900 shadow" : "text-zinc-500 hover:text-zinc-300"
              }`}>
              All ({mockEKGCards.length})
            </button>
            <button onClick={() => switchMode("wrong")}
              className={`flex-1 py-1.5 text-xs font-semibold rounded-[10px] transition-all ${
                mode === "wrong" ? "bg-red-500 text-white shadow" : "text-zinc-500 hover:text-zinc-300"
              }`}>
              Wrong ({wrongIds.size})
            </button>
          </div>
          {mode === "wrong" && wrongIds.size > 0 && (
            <button onClick={handleClearWrong} title="Clear wrong list"
              className="w-9 h-9 rounded-xl bg-zinc-800 border border-zinc-700 flex items-center justify-center text-red-400 hover:text-red-300 active:scale-90 transition-all">
              <Trash2 size={15} />
            </button>
          )}
          <button onClick={handleShuffle} title="Shuffle"
            className="w-9 h-9 rounded-xl bg-zinc-800 border border-zinc-700 flex items-center justify-center text-zinc-400 hover:text-zinc-100 active:scale-90 transition-all">
            <Shuffle size={15} />
          </button>
        </div>

        {/* ECG card */}
        <div className="relative w-full overflow-hidden rounded-2xl aspect-[10/7] md:aspect-auto md:flex-1 md:min-h-0">
          <AnimatePresence mode="popLayout" initial={false}>
            <motion.div
              key={card.id}
              className="absolute inset-0"
              initial={{ x: exitDir * 300, opacity: 0, scale: 0.93, rotate: exitDir * 4 }}
              animate={{ x: 0, opacity: 1, scale: 1, rotate: 0 }}
              exit={{ x: exitDir * -300, opacity: 0, scale: 0.93, rotate: exitDir * -4 }}
              transition={{ type: "spring", stiffness: 300, damping: 28 }}
            >
              <EKGCardComponent
                card={card}
                onSwipe={handleSwipe}
                answered={isAnswered}
                isFirst={isFirst}
                isLast={isLast}
              />
            </motion.div>
          </AnimatePresence>

          {!isAnswered && (
            <motion.p
              initial={{ opacity: 0 }} animate={{ opacity: 1 }}
              transition={{ delay: 1.5 }}
              className="absolute bottom-2 left-1/2 -translate-x-1/2 text-[11px] text-zinc-500 pointer-events-none whitespace-nowrap z-20"
            >
              {isFirst ? "← answer first" : isLast ? "→ or answer to finish" : "← → swipe to navigate"}
            </motion.p>
          )}
        </div>

        {/* Options */}
        <div className="shrink-0 flex flex-col gap-2.5 pb-3 md:pb-1">
          <OptionButtons
            options={card.options}
            correctAnswer={card.correctAnswer}
            selected={selected}
            onSelect={handleSelect}
          />

          {/* Action row — always in DOM when answered, no AnimatePresence flicker */}
          {isAnswered && (
            <motion.div
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ type: "spring", stiffness: 320, damping: 26 }}
              className="flex items-center gap-2"
            >
              {/* ← prev */}
              {!isFirst && (
                <button onClick={() => navigate("prev")}
                  className="w-10 h-10 rounded-xl bg-zinc-800 border border-zinc-700 flex items-center justify-center text-zinc-400 hover:text-zinc-100 active:scale-90 transition-all shrink-0">
                  <ChevronLeft size={16} />
                </button>
              )}

              {/* Verdict */}
              <div className={`flex-1 min-w-0 rounded-xl py-2.5 text-sm font-semibold text-center border px-2 truncate ${
                isCorrect
                  ? "bg-emerald-500/10 border-emerald-700/60 text-emerald-300"
                  : "bg-red-500/10 border-red-700/60 text-red-300"
              }`}>
                {isCorrect ? "Correct!" : `✕ ${card.correctAnswer}`}
              </div>

              {/* Got it — wrong mode only */}
              {mode === "wrong" && (
                <button onClick={handleGotIt}
                  className="flex items-center gap-1 bg-zinc-800 border border-zinc-700 text-zinc-300 text-xs font-semibold px-2.5 py-2.5 rounded-xl hover:bg-zinc-700 hover:text-white active:scale-95 transition-all shrink-0">
                  <CheckCircle size={13} />
                  Got it
                </button>
              )}

              {/* AI explain */}
              <button onClick={() => setShowAI(true)}
                className="flex items-center gap-1 bg-violet-600/20 border border-violet-600/50 text-violet-300 text-xs font-semibold px-2.5 py-2.5 rounded-xl hover:bg-violet-600/30 active:scale-95 transition-all shrink-0">
                <Sparkles size={13} />
                Explain
              </button>

              {/* Next / Finish */}
              <button onClick={() => navigate("next")}
                className="flex items-center gap-0.5 bg-zinc-100 text-zinc-900 text-sm font-semibold px-3.5 py-2.5 rounded-xl hover:bg-white active:scale-95 transition-all shrink-0">
                {isLast ? "Finish" : "Next"}<ChevronRight size={15} />
              </button>
            </motion.div>
          )}
        </div>
      </div>

      <AIBottomSheet
        isOpen={showAI}
        diagnosis={card.correctAnswer}
        difficultyClass={card.difficultyClass}
        selected={selected}
        isCorrect={isCorrect}
        onClose={() => setShowAI(false)}
      />
    </main>
  );
}

function EmptyWrongScreen({ onSwitch }: { onSwitch: () => void }) {
  return (
    <main className="min-h-dvh bg-zinc-950 flex flex-col items-center justify-center gap-6 px-8">
      <div className="text-5xl">🎉</div>
      <div className="text-center space-y-2">
        <h1 className="text-xl font-bold text-zinc-100">No wrong answers</h1>
        <p className="text-zinc-400 text-sm">You&apos;ve cleared your review list.</p>
      </div>
      <button onClick={onSwitch}
        className="bg-zinc-100 text-zinc-950 font-semibold px-7 py-3 rounded-2xl text-sm hover:bg-white active:scale-95 transition-all">
        Back to All
      </button>
    </main>
  );
}

function FinishedScreen({ mode, streak, total, onRestart, onSwitchMode }: {
  mode: Mode; streak: number; total: number;
  onRestart: () => void; onSwitchMode: () => void;
}) {
  return (
    <main className="min-h-dvh bg-zinc-950 flex flex-col items-center justify-center gap-7 px-8">
      <motion.div initial={{ scale: 0.7, opacity: 0 }} animate={{ scale: 1, opacity: 1 }}
        transition={{ type: "spring", stiffness: 260, damping: 20 }} className="text-6xl">
        🫀
      </motion.div>
      <div className="text-center space-y-2">
        <h1 className="text-2xl font-bold text-zinc-100">
          {mode === "wrong" ? "Review Complete" : "Session Complete"}
        </h1>
        <p className="text-zinc-400 text-sm">
          {mode === "wrong" ? `Reviewed all ${total} wrong answers.` : `Went through all ${total} strips.`}
        </p>
        {streak > 0 && (
          <p className="text-amber-400 text-sm font-semibold">
            {streak} correct in a row ⚡
          </p>
        )}
      </div>
      <div className="flex gap-3">
        <button onClick={onRestart}
          className="bg-zinc-100 text-zinc-950 font-semibold px-6 py-3 rounded-2xl text-sm hover:bg-white active:scale-95 transition-all">
          Repeat
        </button>
        {mode === "wrong" && (
          <button onClick={onSwitchMode}
            className="bg-zinc-800 border border-zinc-700 text-zinc-200 font-semibold px-6 py-3 rounded-2xl text-sm hover:bg-zinc-700 active:scale-95 transition-all">
            All cards
          </button>
        )}
      </div>
    </main>
  );
}
