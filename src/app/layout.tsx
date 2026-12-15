import type { Metadata } from "next";
import type { ReactNode } from "react";
import "./globals.css";
import "./mobile-overrides.css";

export const metadata: Metadata = {
  title: "Impulze - Intelligence beyond the charts",
  description: "Solana blockchain intelligence, analytics and investigation platform.",
};

const themeBootstrap = `(()=>{try{const p=JSON.parse(localStorage.getItem("impulze:preferences:v1")||"{}");document.documentElement.dataset.theme=p.theme==="light"?"light":"dark"}catch{document.documentElement.dataset.theme="dark"}})()`;

export default function RootLayout({ children }: { children: ReactNode }) {
  return (<html lang="en" suppressHydrationWarning><head><script dangerouslySetInnerHTML={{ __html: themeBootstrap }} /></head><body>{children}</body></html>);
}
