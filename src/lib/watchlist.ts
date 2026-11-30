"use client";
import { useCallback, useEffect, useState } from "react";

// Watchlist saved in this browser (localStorage) — private to the user, no server needed.
export type WItem = { symbol: string; added_price: number; added_at: string };
const KEY = "sfy_watchlist";
const read = (): WItem[] => { try { return JSON.parse(localStorage.getItem(KEY) || "[]"); } catch { return []; } };
const write = (v: WItem[]) => { try { localStorage.setItem(KEY, JSON.stringify(v)); window.dispatchEvent(new Event(KEY)); } catch {} };

export function useWatchlist() {
  const [items, setItems] = useState<WItem[]>([]);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const sync = () => setItems(read());
    sync(); setReady(true);
    window.addEventListener(KEY, sync); window.addEventListener("storage", sync);
    return () => { window.removeEventListener(KEY, sync); window.removeEventListener("storage", sync); };
  }, []);
  const add = useCallback((symbol: string, price: number) => { if (!read().some((i) => i.symbol === symbol)) write([{ symbol, added_price: price, added_at: new Date().toISOString() }, ...read()]); }, []);
  const remove = useCallback((symbol: string) => write(read().filter((i) => i.symbol !== symbol)), []);
  return { items, ready, add, remove, has: (s: string) => items.some((i) => i.symbol === s) };
}
