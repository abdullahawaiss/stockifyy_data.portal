"use client";
import { useEffect, useState } from "react";
import { Clock } from "lucide-react";
import { useApi } from "./ui";

export type Status = { isOpen: boolean; label: string; currentTime?: string };

export function useStatus() { return useApi<Status>("/api/market/status", 60_000).data; }

export function MarketClock() {
  const status = useStatus();
  const [now, setNow] = useState<Date | null>(null);
  useEffect(() => { setNow(new Date()); const id = setInterval(() => setNow(new Date()), 1000); return () => clearInterval(id); }, []);
  const t = now?.toLocaleTimeString("en-US", { timeZone: "Asia/Karachi", hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: true }) ?? "";
  const d = now?.toLocaleDateString("en-US", { timeZone: "Asia/Karachi", weekday: "short", day: "numeric", month: "short" }) ?? "";
  const [hms, ampm] = t.split(" ");
  return (
    <div className="card flex items-center overflow-hidden !rounded-full text-xs">
      <span className="flex items-center gap-2 px-3 py-1.5"><Clock size={13} className="up" />
        <b className="text-[13px] tabular-nums">{hms?.replaceAll(":", " : ")}</b><b className="text-[10px]">{ampm}</b><span className="muted text-[10px]">PKT · {d}</span>
      </span>
      {status && (
        <span className={`flex items-center gap-1.5 px-3 py-1.5 font-semibold ${status.isOpen ? "up" : "down"}`}
          style={{ background: status.isOpen ? "rgba(22,163,74,.1)" : "rgba(220,38,38,.1)", borderLeft: "1px solid var(--bg-border)" }}>
          <span className="h-2 w-2 rounded-full" style={{ background: "currentColor" }} />{status.label}
        </span>
      )}
    </div>
  );
}
