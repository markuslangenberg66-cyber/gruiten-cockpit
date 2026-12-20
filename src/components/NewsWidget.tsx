"use client";
import { relativeTime } from "@/lib/time";
import { useResource } from "@/lib/use-resource";
import { feeds } from "@/lib/feeds";
import { LoadingCard, Retry } from "./WidgetState";
import { Rss, ExternalLink, Clock } from 'lucide-react';
import { motion } from 'framer-motion';

export default function NewsWidget({ now, today }: { now: number; today: string }) {
  const { data: news, loading, retry } = useResource(feeds.news, today);
  if (loading) return <LoadingCard />;

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.95 }}
      animate={{ opacity: 1, scale: 1 }}
      className="glass-panel p-6"
    >
      <h2 className="text-xs font-bold mb-4 opacity-80 uppercase tracking-widest font-mono flex items-center gap-2">
        <Rss className="w-4 h-4" /> Lokalnachrichten · Haan & Umgebung
      </h2>

      {!news ? (
        <Retry retry={retry}>Lokalnachrichten momentan nicht abrufbar.</Retry>
      ) : news.length === 0 ? (
        <p className="text-sm opacity-50">Keine Nachrichten verfügbar.</p>
      ) : (
        <div className="space-y-4">
          {news.map(item => {
            const age = relativeTime(item.pubDate, now);
            return (
              <a
                key={item.link}
                href={item.link}
                target="_blank"
                rel="noopener noreferrer"
                className="block group border-b border-white/10 pb-3 last:border-0 last:pb-0"
              >
                <h3 className="text-sm font-semibold leading-snug group-hover:text-sky-400 transition-colors line-clamp-2 flex gap-1 items-start">
                  <span className="flex-1">{item.title}</span>
                  <ExternalLink className="w-3 h-3 flex-shrink-0 mt-0.5 opacity-0 group-hover:opacity-60 transition-opacity" />
                </h3>
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1 mt-1">
                  <span className="text-xs opacity-60">{item.source}</span>
                  {age && (
                    <>
                      <span className="text-xs opacity-20">·</span>
                      <span className="text-xs opacity-60 flex items-center gap-1">
                        <Clock className="w-2.5 h-2.5" /> {age}
                      </span>
                    </>
                  )}
                </div>
              </a>
            );
          })}
        </div>
      )}
    </motion.div>
  );
}
