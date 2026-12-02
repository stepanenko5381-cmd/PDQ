const P: Record<string, string> = {
  up: "M8 12.5v-9M4.5 7L8 3.5 11.5 7", down: "M8 3.5v9M4.5 9L8 12.5 11.5 9", check: "M3.5 8.5l3 3 6-7", x: "M4.5 4.5l7 7M11.5 4.5l-7 7",
  chev: "M6 4l4 4-4 4", minus: "M4 8h8", ext: "M9 3.5h3.5V7M12.5 3.5L7 9M11 9.5v3H3.5V5h3", bolt: "M9 2.5L4 9h4l-1 4.5L12 7H8z",
  feed: "M3.5 3.5a9 9 0 0 1 9 9M3.5 7a5.5 5.5 0 0 1 5.5 5.5", copy: "M5.5 5.5h7v7h-7zM3.5 10.5v-7h7",
};
const EXTRA: Record<string, React.ReactNode> = {
  lock: <><rect x="3.5" y="7" width="9" height="6.5" rx="1.5" /><path d="M5.5 7V5a2.5 2.5 0 0 1 5 0v2" /></>,
  wallet: <><rect x="2.5" y="4.5" width="11" height="8" rx="1.5" /><path d="M10.5 8.5h3M4.5 4.5l6-2v2" /></>,
  shield: <><path d="M8 2.5l4.5 1.5v4c0 3-2 4.8-4.5 5.5C5.5 12.8 3.5 11 3.5 8V4z" /><path d="M6 8l1.5 1.5L10.5 6.5" /></>,
  layers: <><path d="M8 2.5l5.5 3L8 8.5 2.5 5.5z" /><path d="M2.5 8.5L8 11.5l5.5-3" /></>,
  clock: <><circle cx="8" cy="8" r="5.5" /><path d="M8 5v3l2 1.5" /></>,
  sun: <><circle cx="8" cy="8" r="3" /><path d="M8 1.5v1.5M8 13v1.5M1.5 8H3M13 8h1.5M3.4 3.4l1 1M11.6 11.6l1 1M3.4 12.6l1-1M11.6 4.4l1-1" /></>,
  moon: <path d="M13 9.5A5.5 5.5 0 0 1 6.5 3a5.5 5.5 0 1 0 6.5 6.5z" />,
};
export function Icon({ n, s = 16, className = "ic" }: { n: string; s?: number; className?: string }) {
  return (
    <svg className={className} width={s} height={s} viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {EXTRA[n] ?? <path d={P[n]} />}
    </svg>
  );
}
