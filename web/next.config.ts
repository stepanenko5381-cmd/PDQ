import type { NextConfig } from "next";

// The site is one page with hash routes; old paths land on their new sections.
const HASH: Record<string, string> = {
  account: "portfolio", terminal: "archive", v2: "home", terms: "terms", privacy: "privacy", risk: "risk", refunds: "refunds", cookies: "cookies", verification: "verification",
  archive: "archive", method: "method", login: "login", register: "register", faq: "faq", portfolio: "portfolio",
};

const nextConfig: NextConfig = {
  async redirects() {
    return [
      ...Object.entries(HASH).map(([from, to]) => ({ source: `/${from}`, destination: `/#${to}`, permanent: false })),
      { source: "/portfolio/:tab", destination: "/#portfolio/:tab", permanent: false },
    ];
  },
};

export default nextConfig;
