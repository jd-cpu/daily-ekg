"use client";

import { motion } from "framer-motion";

type Props = {
  options: string[];
  correctAnswer: string;
  selected: string | null;
  onSelect: (option: string) => void;
};

export default function OptionButtons({
  options,
  correctAnswer,
  selected,
  onSelect,
}: Props) {
  return (
    <div className="grid grid-cols-2 gap-2.5">
      {options.map((option, i) => {
        const isSelected = selected === option;
        const isCorrect = option === correctAnswer;
        const isAnswered = selected !== null;

        let bgClass =
          "bg-zinc-800/80 border-zinc-700 text-zinc-100 hover:bg-zinc-700/80 active:scale-95";

        if (isAnswered) {
          if (isCorrect) {
            bgClass =
              "bg-emerald-500/20 border-emerald-500 text-emerald-300 shadow-[0_0_12px_rgba(16,185,129,0.3)]";
          } else if (isSelected && !isCorrect) {
            bgClass = "bg-red-500/20 border-red-500 text-red-300";
          } else {
            bgClass = "bg-zinc-800/40 border-zinc-800 text-zinc-500";
          }
        }

        return (
          <motion.button
            key={option}
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: i * 0.07, type: "spring", stiffness: 280, damping: 22 }}
            onClick={() => !isAnswered && onSelect(option)}
            disabled={isAnswered}
            className={`
              relative w-full py-3.5 px-3 rounded-xl border text-sm font-medium
              text-center leading-snug transition-all duration-200
              ${bgClass}
              ${!isAnswered ? "cursor-pointer" : "cursor-default"}
            `}
          >
            {isAnswered && isCorrect && (
              <motion.span
                initial={{ scale: 0 }}
                animate={{ scale: 1 }}
                transition={{ type: "spring", stiffness: 400, damping: 16 }}
                className="absolute -top-2 -right-2 w-5 h-5 bg-emerald-500 rounded-full flex items-center justify-center text-white text-xs"
              >
                ✓
              </motion.span>
            )}
            {isAnswered && isSelected && !isCorrect && (
              <motion.span
                initial={{ scale: 0 }}
                animate={{ scale: 1 }}
                transition={{ type: "spring", stiffness: 400, damping: 16 }}
                className="absolute -top-2 -right-2 w-5 h-5 bg-red-500 rounded-full flex items-center justify-center text-white text-xs"
              >
                ✕
              </motion.span>
            )}
            {option}
          </motion.button>
        );
      })}
    </div>
  );
}
