import Link from "next/link";
import { notFound } from "next/navigation";
import { LEGAL } from "@/lib/legal";

export function generateStaticParams() { return Object.keys(LEGAL).map(legal => ({ legal })); }
export const dynamicParams = false;
export async function generateMetadata({ params }: { params: Promise<{ legal: string }> }) {
  const { legal } = await params; return { title: `${LEGAL[legal]?.title ?? "Policy"} · PDQ` };
}

export default async function Page({ params }: { params: Promise<{ legal: string }> }) {
  const { legal } = await params; const doc = LEGAL[legal]; if (!doc) notFound();
  return (
    <main className="wrap legal">
      <nav>{Object.entries(LEGAL).map(([id, d]) => <Link key={id} href={`/${id}`} className={id === legal ? "on" : ""}>{d.title}</Link>)}</nav>
      <h1>{doc.title}</h1>
      <p className="meta">Version 0.1 · draft for the hackathon · 2 December 2026</p>
      <div className="tbd">Draft. The operating entity, contact address and governing law will be added before real payments are enabled.</div>
      {doc.items.map(([h, t]) => <section key={h} style={{ padding: 0, border: 0 }}><h3>{h}</h3><p>{t}</p></section>)}
    </main>
  );
}
