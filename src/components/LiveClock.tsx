"use client";
import { useMemo } from "react";
import { motion } from "framer-motion";
import { berlinTime, clockText } from "@/lib/time";
import { getSpecialDays } from "@/lib/special-days";
import { useClock } from "@/lib/use-clock";

export default function LiveClock() {
  const now = useClock("second");
  const day = now === null ? "" : berlinTime(now).day;
  const year = day.slice(0, 4);
  const specials = useMemo(() => year ? getSpecialDays(Number(year)) : null, [year]);
  const display = now === null ? null : clockText(now);
  return (
    <div className="flex flex-col items-end gap-0.5 min-w-0">
      <time className="text-2xl sm:text-3xl font-extralight tabular-nums tracking-tight opacity-90 leading-none">
        {display?.time ?? "--:--:--"}
      </time>
      <time dateTime={day || undefined} className="text-xs opacity-60 text-right leading-tight">
        {display?.date ?? " "}
      </time>
      {specials?.get(day)?.map(special => (
        <motion.div
          key={special.label}
          initial={{ opacity: 0, y: 4 }}
          animate={{ opacity: 1, y: 0 }}
          className={`mt-1 text-xs px-2 py-0.5 rounded-2xl font-semibold flex items-center gap-1 ${
            special.isHoliday
              ? "bg-emerald-500/15 text-emerald-300 border border-emerald-500/25"
              : "bg-white/5 text-white/60 border border-white/10"
          }`}
        >
          <span>{special.emoji}</span>
          <span>{special.label}</span>
        </motion.div>
      ))}
    </div>
  );
}
