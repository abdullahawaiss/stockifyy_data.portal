"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { LayoutGrid, Globe, TrendingUp, BookMarked, Activity, Grid2x2, SlidersHorizontal, Newspaper, Moon, Sun, LogOut, Menu, X, User, TrendingDown } from "lucide-react";
import { useApi } from "./ui";
import { num, sign, type Quote } from "@/lib/market";

const NAV = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutGrid },
  { href: "/macro", label: "Macro Dashboard", icon: Globe },
  { href: "/stocks", label: "Stocks", icon: TrendingUp },
  { href: "/watchlist", label: "Watchlist", icon: BookMarked },
  { href: "/indices", label: "Indices", icon: Activity },
  { href: "/heatmap", label: "Heatmap", icon: Grid2x2 },
  { href: "/screener", label: "Screener", icon: SlidersHorizontal },
  { href: "/news", label: "News", icon: Newspaper },
];

const DISCLAIMER = "Stockifyy (Pvt.) Ltd. reserves the right to determine the criteria under which users may access its platform and services. Stockifyy and its owners/affiliates shall not be liable for any damages arising from performance failures, errors, omissions, interruptions, delays, computer viruses, communication failures, or unauthorized access to user accounts. Users are solely responsible for maintaining the confidentiality of their credentials; Stockifyy is not responsible for any loss or misuse resulting from compromised passwords. All content, data, and analysis presented on this platform represent informational views only and should not be construed as investment advice. Users are advised to exercise independent judgment when making investment decisions — investments discussed may not be suitable for all investors. Stockifyy does not warrant the timeliness, accuracy, or completeness of data, nor does it guarantee any specific investment outcome, profit, or protection from loss. Stockifyy reserves the right to suspend or terminate accounts of users who violate its terms of service or proprietary rights, in addition to pursuing any necessary legal remedies.";


function TickerBar() {
  const { data } = useApi<{ quotes: Quote[] }>("/api/market/quotes", 120_000);
  // Actively traded KSE-100 stocks, alphabetically
  const list = (data?.quotes ?? []).filter((q) => q.volume > 0 && q.indexKeys.includes("KSE100")).sort((a, b) => a.symbol.localeCompare(b.symbol));
  return (
    <div className="flex h-14 min-w-0 flex-1 items-center overflow-hidden">
      <span className="flex h-full shrink-0 items-center gap-1.5 px-3 text-[11px] font-bold up" style={{ borderRight: "1px solid var(--bg-border)" }}>
        <span className="h-1.5 w-1.5 animate-pulse rounded-full" style={{ background: "var(--up)" }} />LIVE
      </span>
      <div className="relative min-w-0 flex-1 overflow-hidden">
        <div className="ticker flex w-max">
          {[...list, ...list].map((t, i) => (
            <Link key={i} href={`/stocks/${t.symbol}`} className="flex shrink-0 items-center gap-2 px-4 text-[12px]" style={{ borderRight: "1px solid var(--bg-border)" }}>
              <b>{t.symbol}</b><span className="sec">{num(t.price)}</span>
              <span className={`inline-flex items-center gap-0.5 font-semibold ${t.change < 0 ? "down" : "up"}`}>
                {t.change < 0 ? <TrendingDown size={11} /> : <TrendingUp size={11} />}
                {sign(t.change)} ({sign(t.changePct * 100)}%)
              </span>
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
}

export default function Shell({ email, children }: { email: string; children: React.ReactNode }) {
  const path = usePathname();
  const [dark, setDark] = useState(false);
  const [open, setOpen] = useState(false);
  useEffect(() => setDark(document.documentElement.classList.contains("dark")), []);
  useEffect(() => setOpen(false), [path]);

  const toggle = () => {
    const d = !dark; setDark(d);
    document.documentElement.classList.toggle("dark", d);
    try { localStorage.setItem("theme", d ? "dark" : "light"); } catch {}
  };
  const logout = async () => {
    await fetch("/api/auth", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ action: "logout" }) });
    location.href = "/login";
  };

  const sidebar = (
    <aside className="flex h-full w-[224px] shrink-0 flex-col" style={{ background: "var(--bg-sidebar)", borderRight: "1px solid var(--bg-border)" }}>
      <Link href="/dashboard" className="flex h-14 items-center px-5" style={{ borderBottom: "1px solid var(--bg-border)" }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/logo.svg" alt="Stockifyy" width={96} height={27} />
      </Link>
      <nav className="flex-1 space-y-1 overflow-y-auto p-2">
        {NAV.map(({ href, label, icon: Icon }) => {
          const on = path === href || path.startsWith(href + "/");
          return (
            <Link key={href} href={href} className={`flex items-center gap-3 rounded-lg px-3 py-2.5 text-[15px] font-medium ${on ? "grad shadow" : "sec hover:bg-[var(--bg-hover)]"}`}>
              <Icon size={17} />{label}
            </Link>
          );
        })}
      </nav>
      <div className="space-y-1 p-2" style={{ borderTop: "1px solid var(--bg-border)" }}>
        <button onClick={toggle} className="sec flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-[15px] font-medium hover:bg-[var(--bg-hover)]">
          {dark ? <Sun size={17} /> : <Moon size={17} />}{dark ? "Light Mode" : "Dark Mode"}
        </button>
        <div className="flex items-center gap-3 rounded-lg px-3 py-2.5">
          <span className="grad flex h-6 w-6 items-center justify-center rounded-full"><User size={13} /></span>
          <span className="min-w-0 flex-1">
            <span className="block text-[15px] font-medium">My Account</span>
            <span className="muted block truncate text-[11px]">{email}</span>
          </span>
          <button onClick={logout} title="Sign out" className="sec hover:text-[var(--down)]"><LogOut size={16} /></button>
        </div>
      </div>
    </aside>
  );

  return (
    <div className="flex h-screen overflow-hidden">
      <div className="hidden lg:block">{sidebar}</div>
      {open && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          {sidebar}
          <button className="flex-1 bg-black/40" aria-label="Close menu" onClick={() => setOpen(false)}><X className="ml-auto m-4 text-white" /></button>
        </div>
      )}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex items-center" style={{ background: "var(--bg-card)", borderBottom: "1px solid var(--bg-border)" }}>
          <button className="px-4 lg:hidden" aria-label="Open menu" onClick={() => setOpen(true)}><Menu size={20} /></button>
          <TickerBar />
        </header>
        <main className="min-w-0 flex-1 overflow-y-auto">
          <div className="mx-auto max-w-[1600px] p-4 lg:p-4">{children}</div>
          <footer className="mt-4 px-4 py-5 text-[11px]" style={{ borderTop: "1px solid var(--bg-border)" }}>
            <p className="sec pb-3" style={{ borderBottom: "1px solid var(--bg-border)" }}>
              Market data from <a href="https://dps.psx.com.pk" target="_blank" rel="noreferrer" className="brand underline">Pakistan Stock Exchange</a> (may be delayed). News from Business Recorder and Dawn. Data is for informational purposes only.
            </p>
            <p className="label mt-3 !text-[11px]">Disclaimer</p>
            <p className="sec mt-1.5 leading-relaxed">{DISCLAIMER}</p>
          </footer>
        </main>
      </div>
    </div>
  );
}
