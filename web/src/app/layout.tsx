import type { Metadata, Viewport } from "next";
import { Red_Hat_Display, Red_Hat_Mono } from "next/font/google";
import Footer from "@/components/Footer";
import Header from "@/components/Header";
import Providers from "@/components/Providers";
import "./globals.css";

const display = Red_Hat_Display({ subsets: ["latin"], weight: ["400", "500"], variable: "--f-display" });
const mono = Red_Hat_Mono({ subsets: ["latin"], weight: ["400", "500"], variable: "--f-mono" });

export const metadata: Metadata = {
  title: "PDQ · Every hour, logged",
  description: "One AI heading for Bitcoin every hour, recorded on Solana and scored in public. Built for Solana perps.",
};
export const viewport: Viewport = { width: "device-width", initialScale: 1 };

// Theme before first paint: saved choice, else the system setting.
const themeScript = `(()=>{let t;try{t=localStorage.getItem("pdq-theme")}catch(e){}document.documentElement.dataset.theme=t||(matchMedia("(prefers-color-scheme: light)").matches?"light":"dark")})()`;

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" data-theme="dark" className={`${display.variable} ${mono.variable}`} suppressHydrationWarning>
      <head><script dangerouslySetInnerHTML={{ __html: themeScript }} /></head>
      <body>
        <Providers><Header />{children}<Footer /></Providers>
      </body>
    </html>
  );
}
