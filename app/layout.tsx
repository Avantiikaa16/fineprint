import type { Metadata, Viewport } from "next";
import { Archivo, Source_Serif_4 } from "next/font/google";
import type { ReactNode } from "react";
import summary from "@/lib/summary.json";
import { BASE, REPO, SITE, SPEEDRUN } from "@/lib/site.ts";
import "./globals.css";

const sans = Archivo({ subsets: ["latin"], axes: ["wdth"], variable: "--sans", display: "swap" });
const serif = Source_Serif_4({ subsets: ["latin"], axes: ["opsz"], style: ["normal", "italic"], variable: "--serif", display: "swap" });

const title = "Fineprint: how many open roles are open to you?";
const description = `We read the fine print in ${summary.total.toLocaleString("en-US")} job posts so you can skip the ones that would turn you down.`;
export const metadata: Metadata = {
  metadataBase: new URL(SITE),
  title: { default: title, template: "%s | Fineprint" },
  description,
  icons: { icon: `${BASE}/icon.svg` },
  openGraph: { title, description, images: [{ url: `${BASE}/og.png`, width: 1200, height: 630 }], type: "website" },
  twitter: { card: "summary_large_image", title, description, images: [`${BASE}/og.png`] },
};
export const viewport: Viewport = { themeColor: "#ffffff" };

export default function Layout({ children }: { children: ReactNode }) {
  const read = new Date(summary.readAt).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric", timeZone: "America/Los_Angeles" });
  return (
    <html lang="en" className={`${sans.variable} ${serif.variable}`}>
      <body>
        <a className="skip" href="#main">Skip to content</a>
        <header className="top">
          {/* Plain links: next/link prefetches files that static hosts can't serve from an export. */}
          <a href={`${BASE}/`} className="word">Fineprint</a>
          <nav aria-label="Main"><a href={`${BASE}/check/`}>Check a post</a><a href={`${BASE}/why/`}>Why I built it</a></nav>
        </header>
        <main id="main">{children}</main>
        <footer className="foot">
          <p className="foot-cta">Rather have someone ask for you? <a href={`${SPEEDRUN}/?utm_source=fineprint&utm_medium=referral`} target="_blank" rel="noreferrer">Join the Speedrun talent network</a>. It’s free, and they make the introduction.</p>
          <div>
            <p>Roles come from the public a16z Speedrun jobs API, last read {read}. Fineprint is an independent project and isn’t affiliated with a16z. It can misread a post, and none of this is legal or immigration advice, so check the original before you decide.</p>
            <p><a href={REPO} target="_blank" rel="noreferrer">Source code</a></p>
          </div>
        </footer>
      </body>
    </html>
  );
}
