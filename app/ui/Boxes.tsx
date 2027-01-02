import type { ComponentChildren } from "preact";
import { useEffect, useRef, useState } from "preact/hooks";

/** What browsers say when nothing got through, each in its own words. */
const LOST = /^(Failed to fetch|Load failed|NetworkError|The operation timed out|signal timed out)/i;
export const messageOf = (e: unknown) => { const m = e instanceof Error ? e.message : String(e); return LOST.test(m) ? "There is no connection right now." : m; };
/** Something the person waits for, and what went wrong with it. */
export function useJob() {
  const [busy, set] = useState(false), [wrong, tell] = useState("");
  const run = async (job: () => Promise<void>) => {
    if (busy) return;
    set(true);
    tell("");
    try { await job(); } catch (e) { tell(messageOf(e)); } finally { set(false); }
  };
  return { busy, wrong, tell, run };
}

export interface Field { name: string; label: string; note?: string; secret?: "new" | "old"; code?: true; first?: string; /** Somebody else's login. Nothing may offer to remember it. */ off?: boolean }
/** A few boxes. What was typed stays there until it worked. */
export function Boxes({ id, fields, button, wait, busy, wrong, danger, send, children }: { id: string; fields: Field[]; button: string; /** What stands on the button meanwhile. */ wait: string; busy: boolean; wrong: string; danger?: boolean; send: (v: Record<string, string>) => void; children?: ComponentChildren }) {
  const [shown, show] = useState(false), first = useRef<HTMLInputElement>(null);
  useEffect(() => first.current?.focus(), []);
  return (
    <form class="door-in" onSubmit={(e) => { e.preventDefault(); send(Object.fromEntries([...new FormData(e.currentTarget)].map(([k, v]) => [k, String(v)]))); }}>
      {fields.map((f, i) => (
        <div key={f.name}>
          <label for={`${id}-${f.name}`}>{f.label}</label>
          <span class="box">
            <input ref={i === 0 ? first : undefined} id={`${id}-${f.name}`} name={f.name} type={(f.secret && !shown ? "password" : "text") as "text"} required defaultValue={f.first} spellcheck={false} autocapitalize={f.code ? "characters" : "none"} autocomplete={f.off ? "off" : f.secret ? (f.secret === "new" ? "new-password" : "current-password") : f.code ? "off" : "username"} aria-describedby={f.note ? `${id}-${f.name}-note` : undefined} disabled={busy} />
            {f.secret && <button type="button" class="link" aria-pressed={shown} onClick={() => show(!shown)}>{shown ? "Hide" : "Show"}</button>}
          </span>
          {f.note && <small id={`${id}-${f.name}-note`}>{f.note}</small>}
        </div>
      ))}
      {wrong && <p class="wrong" role="alert">{wrong}</p>}
      <div class="buttons"><button type="submit" class={danger ? "danger" : ""} disabled={busy}>{busy ? wait : button}</button>{children}</div>
    </form>
  );
}
