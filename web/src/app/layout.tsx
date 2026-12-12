import type { Metadata, Viewport } from "next";

// The site itself is served by src/app/route.ts. This layout only wraps Next's own pages (404).
export const metadata: Metadata = { title: "PDQ · Neural Bitcoin Forecasts" };
export const viewport: Viewport = { width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body style={{ margin: 0, minHeight: "100vh", display: "grid", placeItems: "center", background: "#0c0a09", color: "#f5efe6", font: "16px/1.5 system-ui, sans-serif" }}>
        <main style={{ textAlign: "center" }}>{children}<p><a href="/" style={{ color: "#ffae42" }}>PDQ home ↗</a></p></main>
      </body>
    </html>
  );
}
