import type { ComponentChildren } from "preact";
import { useEffect, useRef, useState } from "preact/hooks";

export function Switch({ on, label, onChange, id }: { on: boolean; label: string; onChange: (on: boolean) => void; id: string }) {
  return <button id={id} type="button" role="switch" aria-checked={on} aria-label={label} class="switch" onClick={() => onChange(!on)}><i /></button>;
}

/** One of a few, side by side, with the light gliding to whichever is chosen. */
export function Pick<T extends string | number>({ label, of, at, set }: { label: string; of: [value: T, name: string][]; at: T; set: (v: T) => void }) {
  const n = Math.max(0, of.findIndex(([v]) => v === at));
  const step = (e: KeyboardEvent) => {
    const by = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
    if (!by) return;
    e.preventDefault();
    const to = (n + by + of.length) % of.length;
    set(of[to]![0]);
    (e.currentTarget as HTMLElement).querySelectorAll("button")[to]?.focus();
  };
  return (
    <div class="one-of-few" role="radiogroup" aria-label={label} style={{ "--n": of.length, "--k": n }} onKeyDown={step}>
      {of.map(([v, name], i) => <button key={v} type="button" role="radio" aria-checked={i === n} tabIndex={i === n ? 0 : -1} onClick={() => set(v)}>{name}</button>)}
    </div>
  );
}

/** A share to drag. It shows at once, and is kept when let go. */
export function Slide({ id, label, note, value, from = 0, to = 100, step = 5, says, now, set }: { id: string; label: string; note?: string; value: number; from?: number; to?: number; step?: number; says: (n: number) => string; /** While it is still being dragged. */ now: (n: number) => void; set: (n: number) => void }) {
  const [at, move] = useState(value);
  useEffect(() => move(value), [value]);
  return (
    <div class="solid">
      <label for={id}>{label}{note && <small>{note}</small>}</label><output for={id}>{says(at)}</output>
      <input id={id} type="range" min={from} max={to} step={step} value={at} style={{ "--at": (at - from) / (to - from) }} onInput={(e) => { const n = Number(e.currentTarget.value); move(n); now(n); }} onChange={(e) => set(Number(e.currentTarget.value))} />
    </div>
  );
}

export function Dialog({ title, kind, onClose, children }: { title: string; kind?: string; onClose: () => void; children: ComponentChildren }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (!ref.current?.open) ref.current?.showModal();
    // The first button gets the keyboard, but reading begins at the title.
    ref.current?.scrollTo(0, 0);
  }, []);
  return (
    <dialog ref={ref} class={kind} aria-label={title} onCancel={(e) => { e.preventDefault(); onClose(); }}>
      <h2>{title}</h2>
      {children}
    </dialog>
  );
}
