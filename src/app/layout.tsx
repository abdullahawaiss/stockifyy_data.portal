import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter" });

export const metadata: Metadata = {
  title: { default: "Stockifyy — PSX Data Portal", template: "%s | Stockifyy" },
  description: "Live Pakistan Stock Exchange data: indices, stocks, heatmap, screener, macro and news.",
  icons: { icon: "/favicon-square.png" },
  robots: { index: false, follow: false },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={inter.variable} suppressHydrationWarning>
      <head><script src="/theme-init.js" /></head>
      <body className="antialiased">{children}</body>
    </html>
  );
}
