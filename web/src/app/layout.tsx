import type { Metadata, Viewport } from "next";
import Footer from "@/components/Footer";
import Header from "@/components/Header";
import Providers from "@/components/Providers";
import "./globals.css";

// Fonts load from Google Fonts at runtime (next/font fetch fails in the Railway build).
const FONTS = "https://fonts.googleapis.com/css2?family=Red+Hat+Display:wght@400;500&family=Red+Hat+Mono:wght@400;500&display=swap";

export const metadata: Metadata = {
  title: "PDQ · AI Bitcoin Forecasting",
  description: "AI-powered Bitcoin forecasting for perpetual futures markets. An hourly direction forecast, publicly verifiable on Solana, with advanced model analytics and live Solana perps data.",
};
export const viewport: Viewport = { width: "device-width", initialScale: 1 };

// Theme before first paint: saved choice, else the system setting.
const themeScript = `(()=>{let t;try{t=localStorage.getItem("pdq-theme")}catch(e){}document.documentElement.dataset.theme=t||(matchMedia("(prefers-color-scheme: light)").matches?"light":"dark")})()`;

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" data-theme="dark" suppressHydrationWarning>
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        <link rel="stylesheet" href={FONTS} />
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body>
        <Providers><Header />{children}<Footer /></Providers>
      </body>
    </html>
  );
}
