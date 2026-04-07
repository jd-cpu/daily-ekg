"use client";

import { useState } from "react";
import { motion, useMotionValue, useTransform, PanInfo } from "framer-motion";
import Image from "next/image";
import { EKGCard as EKGCardType } from "@/lib/ekgData";

type Props = {
  card: EKGCardType;
  onSwipe: (direction: "left" | "right") => void;
  answered: boolean;
  isFirst: boolean;
  isLast: boolean;
};

export default function EKGCard({ card, onSwipe, isFirst, isLast }: Props) {
  const [imgLoaded, setImgLoaded] = useState(false);
  const x = useMotionValue(0);
  const rotate        = useTransform(x, [-200, 200], [-8, 8]);
  const opacity       = useTransform(x, [-260, -80, 0, 80, 260], [0, 1, 1, 1, 0]);
  // left drag  = next  (always allowed)
  // right drag = prev  (blocked on first card)
  const leftOpacity   = useTransform(x, [-130, -40], [1, 0]);
  const rightOpacity  = useTransform(x, [40, 130],   [0, isFirst ? 0 : 1]);

  function handleDragEnd(_: unknown, info: PanInfo) {
    if (info.offset.x < -100)  onSwipe("left");   // left  = next
    else if (info.offset.x > 100 && !isFirst) onSwipe("right"); // right = prev
  }

  return (
    <motion.div
      className="absolute inset-0 cursor-grab active:cursor-grabbing"
      style={{ x, rotate, opacity }}
      drag="x"
      dragConstraints={{ left: 0, right: 0 }}
      dragElastic={isFirst ? { left: 0.75, right: 0.05 } : 0.75}
      onDragEnd={handleDragEnd}
      whileTap={{ scale: 0.99 }}
    >
      {/* NEXT label — left drag → next card */}
      <motion.div
        className={`absolute top-3 right-3 z-20 text-white text-xs font-bold px-2.5 py-1 rounded-lg border rotate-[10deg] pointer-events-none shadow ${
          isLast ? "bg-amber-500/90 border-amber-400" : "bg-emerald-600/90 border-emerald-400"
        }`}
        style={{ opacity: leftOpacity }}
      >
        {isLast ? "FINISH" : "NEXT"}
      </motion.div>

      {/* BACK label — right drag → prev card (hidden on first) */}
      <motion.div
        className="absolute top-3 left-3 z-20 bg-zinc-700/90 text-white text-xs font-bold px-2.5 py-1 rounded-lg border border-zinc-500 rotate-[-10deg] pointer-events-none shadow"
        style={{ opacity: rightOpacity }}
      >
        BACK
      </motion.div>

      {/* Image area — white ECG paper background */}
      <div className="absolute inset-0 bg-[#f5f5f0]">
        {!imgLoaded && (
          <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
            <ECGPlaceholder />
          </div>
        )}
        <Image
          src={card.imageUrl}
          alt="ECG strip"
          fill
          className="object-contain z-10"
          draggable={false}
          priority
          onLoad={() => setImgLoaded(true)}
          onError={(e) => { (e.currentTarget as HTMLImageElement).style.display = "none"; }}
        />
      </div>

      {/* Subtle border */}
      <div className="absolute inset-0 rounded-2xl ring-1 ring-zinc-300/40 pointer-events-none z-30" />
    </motion.div>
  );
}

function ECGPlaceholder() {
  const pts = generateECGPath();
  return (
    <svg viewBox="0 0 500 180" className="w-full h-full" preserveAspectRatio="xMidYMid meet">
      <rect width="500" height="180" fill="#ffffff" />
      {Array.from({ length: 101 }).map((_, i) => (
        <line key={`mv${i}`} x1={i*5} y1={0} x2={i*5} y2={180} stroke="#ffd0d0" strokeWidth="0.4" />
      ))}
      {Array.from({ length: 37 }).map((_, i) => (
        <line key={`mh${i}`} x1={0} y1={i*5} x2={500} y2={i*5} stroke="#ffd0d0" strokeWidth="0.4" />
      ))}
      {Array.from({ length: 21 }).map((_, i) => (
        <line key={`Mv${i}`} x1={i*25} y1={0} x2={i*25} y2={180} stroke="#e89090" strokeWidth="0.9" />
      ))}
      {Array.from({ length: 8 }).map((_, i) => (
        <line key={`Mh${i}`} x1={0} y1={i*25} x2={500} y2={i*25} stroke="#e89090" strokeWidth="0.9" />
      ))}
      <polyline points={pts} fill="none" stroke="#cc0000" strokeWidth="1.6"
                strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function generateECGPath(): string {
  const base = 90, bw = 500 / 3;
  const pts: [number, number][] = [];
  for (let b = 0; b < 3; b++) {
    const ox = b * bw;
    pts.push(
      [ox,             base],
      [ox + bw * 0.10, base],
      [ox + bw * 0.15, base - 8],
      [ox + bw * 0.20, base],
      [ox + bw * 0.28, base],
      [ox + bw * 0.30, base + 6],
      [ox + bw * 0.33, base - 46],
      [ox + bw * 0.36, base + 9],
      [ox + bw * 0.40, base],
      [ox + bw * 0.50, base],
      [ox + bw * 0.58, base - 14],
      [ox + bw * 0.66, base],
      [ox + bw * 0.90, base],
    );
  }
  return pts.map(([x, y]) => `${x},${y}`).join(" ");
}
