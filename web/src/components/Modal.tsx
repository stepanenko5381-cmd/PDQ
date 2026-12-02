"use client";
import { useRef } from "react";
import { Icon } from "./Icon";

/** Small info button that opens a modal with an explanation. Keeps explanations out of the main page flow. */
export function Info({ title, label, children, text }: { title: string; label?: string; text?: boolean; children: React.ReactNode }) {
  const d = useRef<HTMLDialogElement>(null);
  return <>
    <button type="button" className={text ? "infolink" : "info"} aria-label={label ?? title} title={label ?? title} onClick={() => d.current?.showModal()}>
      {text ? <>{label ?? title}</> : <span aria-hidden="true">i</span>}
    </button>
    <dialog ref={d} onClick={e => { if (e.target === d.current) d.current?.close(); }}>
      <div className="dh"><h3>{title}</h3><button className="x" aria-label="Close" onClick={() => d.current?.close()}><Icon n="x" /></button></div>
      <div className="db modal-body">{children}</div>
    </dialog>
  </>;
}
