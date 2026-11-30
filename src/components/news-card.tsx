"use client";
import { useState } from "react";
import { Newspaper } from "lucide-react";
import { ago } from "@/lib/market";

export type Article = { title: string; description: string; link: string; image?: string; source: string; date: string };

export function NewsCard({ a }: { a: Article }) {
  const [bad, setBad] = useState(false);
  return (
    <a href={a.link} target="_blank" rel="noopener noreferrer" className="card flex gap-4 p-3 transition hover:shadow-md">
      <span className="flex h-[104px] w-32 shrink-0 items-center justify-center overflow-hidden rounded-lg" style={{ background: "var(--bg-hover)" }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {a.image && !bad ? <img src={a.image} alt="" className="h-full w-full object-cover" onError={() => setBad(true)} /> : <Newspaper size={22} className="sec" />}
      </span>
      <span className="min-w-0 py-1">
        <b className="line-clamp-2 text-[15px] leading-snug">{a.title}</b>
        <span className="sec mt-1 line-clamp-2 text-[13px]">{a.description}</span>
        <span className="mt-1.5 block text-xs"><span className="brand font-semibold">{a.source}</span><span className="muted"> · {ago(a.date)}</span></span>
      </span>
    </a>
  );
}

