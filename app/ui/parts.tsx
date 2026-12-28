import type { ComponentChildren } from "preact";
import { useEffect, useRef } from "preact/hooks";

export function Switch({ on, label, onChange, id }: { on: boolean; label: string; onChange: (on: boolean) => void; id: string }) {
  return <button id={id} type="button" role="switch" aria-checked={on} aria-label={label} class="switch" onClick={() => onChange(!on)}><i /></button>;
}

export function Dialog({ title, onClose, children }: { title: string; onClose: () => void; children: ComponentChildren }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (!ref.current?.open) ref.current?.showModal();
    // The first button gets the keyboard, but reading begins at the title.
    ref.current?.scrollTo(0, 0);
  }, []);
  return (
    <dialog ref={ref} aria-label={title} onCancel={(e) => { e.preventDefault(); onClose(); }}>
      <h2>{title}</h2>
      {children}
    </dialog>
  );
}
