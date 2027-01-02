import { useEffect, useRef, useState } from "preact/hooks";
import type { Host, Store } from "../core/host";
import type { Logins, SignIn } from "../ui/logins";
import { Boxes, useJob } from "../ui/Boxes";
import { Dialog } from "../ui/parts";
import { RISK } from "./Everything";

/** What these pages need to let a sign-in renew itself. */
export interface Renew { logins: Logins; /** Opens the form for it. */ renew: (s: SignIn) => void }

/** The one time somebody types their login in, so that it signs itself back in from then on. It says first what becomes of it. */
export function SignBackIn({ s, logins, host, store, close }: { s: SignIn; logins: Logins; host: Host; store: Store; close: () => void }) {
  const again = s.plan.again!, { name } = s.plan, games = new Intl.ListFormat("en-GB").format([...new Set(s.uses.map((x) => x.pack.shortName ?? x.pack.name))]);
  const { busy, wrong, run } = useJob(), [asks, ask] = useState<{ said: string; wrong?: string } | null>(null);
  const answer = useRef<{ give: (code: string) => void; stop: () => void } | null>(null), here = useRef(true);
  const code = (said: string, wrong?: string) => new Promise<string>((give, no) => { answer.current = { give, stop: () => no(new Error("It was left out.")) }; ask({ said, wrong }); });
  const leave = () => { here.current = false; answer.current?.stop(); if (busy) void host.closeLogin(); close(); };
  // Whoever goes to another page meanwhile has left it out too.
  useEffect(() => () => answer.current?.stop(), []);
  const send = (typed: Record<string, string>) => void run(async () => {
    try { await logins.begin(s, typed, code, () => here.current); } finally { answer.current = null; ask(null); }
    store.say(`${name} signs itself back in from now on.`);
    if (here.current) close();
  });
  return (
    <Dialog kind="sign-back" title={asks ? "A code came by mail" : `Let ${name} sign itself back in`} onClose={leave}>
      {asks ? <>
        <p>{asks.said}</p>
        {/* Anew for every code, so that a wrong one doesn't stay in the box. */}
        <Boxes key={`${asks.wrong}`} id="mail" fields={[{ name: "code", label: "The code", code: true }]} button="Go on" wait="Looking…" busy={false} wrong={asks.wrong ?? ""} send={(v) => { const a = answer.current; ask(null); a?.give(v.code!); }}><button type="button" class="quiet" onClick={leave}>Cancel</button></Boxes>
      </> : null}
      <div hidden={Boolean(asks)}>
        <p class="risk high">{RISK.high}</p>
        {s.plan.whose && <p>This is for the account you use in {games}.</p>}
        <p>{again.why}</p>
        <dl>
          <dt>What becomes of it</dt><dd>{again.keeps}</dd>
          <dt>What could go wrong</dt><dd>{again.wrong}</dd>
          <dt>Without it</dt><dd>You sign in on {name}'s own page whenever it has run out.</dd>
        </dl>
        <Boxes id="again" fields={again.fields.map((f) => ({ name: f.name, label: f.label, off: true, ...(f.secret && { secret: "old" as const }) }))} button="I understand, sign in" wait="Signing in…" busy={busy} wrong={wrong} send={send}><button type="button" class="quiet" onClick={leave}>{busy ? "Cancel" : "Leave it off"}</button></Boxes>
        <p class="note" role="status">{busy ? `If ${name} wants to check that you are human, a window opens for it. That part is yours.` : again.hint}</p>
      </div>
    </Dialog>
  );
}
