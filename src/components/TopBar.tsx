"use client";

import { motion, AnimatePresence } from "framer-motion";
import { Activity, Zap } from "lucide-react";
import { difficultyLabel } from "@/lib/mockData";

type Props = {
  difficultyClass: number;
  streak: number;
  cardIndex: number;
  total: number;
};

export default function TopBar({
  difficultyClass,
  streak,
  cardIndex,
  total,
}: Props) {
  const label = difficultyLabel[difficultyClass] ?? `Class ${difficultyClass}`;

  const classColor: Record<number, string> = {
    1: "text-emerald-400 border-emerald-800 bg-emerald-950/60",
    2: "text-amber-400 border-amber-800 bg-amber-950/60",
    3: "text-red-400 border-red-800 bg-red-950/60",
  };

  const color = classColor[difficultyClass] ?? classColor[1];

  return (
    <div className="flex items-center justify-between px-4 py-3">
      {/* Logo */}
      <div className="flex items-center gap-2">
        <div className="w-7 h-7 rounded-lg bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center">
          <Activity size={14} className="text-emerald-400" />
        </div>
        <span className="text-sm font-bold tracking-tight text-zinc-100">
          Daily EKG
        </span>
      </div>

      {/* Centre — difficulty badge */}
      <motion.div
        key={difficultyClass}
        initial={{ opacity: 0, scale: 0.85 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ type: "spring", stiffness: 320, damping: 22 }}
        className={`px-2.5 py-1 rounded-full border text-xs font-semibold ${color}`}
      >
        {label}
      </motion.div>

      {/* Streak */}
      <div className="flex items-center gap-1.5">
        <AnimatePresence mode="popLayout">
          {streak > 0 && (
            <motion.div
              key={streak}
              initial={{ opacity: 0, scale: 0.5, y: -8 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.5 }}
              transition={{ type: "spring", stiffness: 400, damping: 18 }}
              className="flex items-center gap-1 bg-amber-500/15 border border-amber-700/60 rounded-full px-2 py-0.5"
            >
              <Zap size={11} className="text-amber-400 fill-amber-400" />
              <span className="text-xs font-bold text-amber-300">{streak}</span>
            </motion.div>
          )}
        </AnimatePresence>
        <span className="text-xs text-zinc-500 tabular-nums">
          {cardIndex}/{total}
        </span>
      </div>
    </div>
  );
}
