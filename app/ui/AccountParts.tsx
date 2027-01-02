import { useEffect, useState } from "preact/hooks";
import { when } from "../core/days";
import type { Keeper } from "../core/sync/keeper";
import { deviceName, PAGE, type Look } from "./account";
import { messageOf } from "./Boxes";
import { Dialog } from "./parts";

/** What the account knows about its devices and days, asked when somebody opens the page. */
export function useLook(keeper?: Keeper) {
  const line = keeper?.line, [look, see] = useState<Look | null>(null), [wrong, tell] = useState("");
  const fresh = () => void line?.door<Look>("account_look").then((l) => { see(l); tell(""); }, (e) => tell(messageOf(e)));
  useEffect(fresh, [line]);
  return { look, wrong, fresh };
}

/** How this device and the account stand with each other. */
export const standsOf = (k: Keeper) => (k.busy && !k.last ? "Looking…" : k.trouble || (k.waiting ? "Something new goes to your account in a moment" : k.last ? "Everything here is in your account" : "Looking…"));

/** Every device that is signed in, and the way to sign another one out. */
export function Devices({ keeper, look, wrong, fresh, say }: { keeper: Keeper; look: Look | null; wrong: string; fresh: () => void; say: (text: string) => void }) {
  const [asking, ask] = useState<{ id: string; name: string } | null>(null);
  return (
    <section>
      <h2>Signed in</h2>
      {look ? (
        <ul class="rows">
          {look.devices.map((d) => { const name = deviceName(d.what); return <li key={d.id}><span>{name}<small>{d.here ? "This one" : `Seen ${when(Date.parse(d.seen))}`}</small></span>{!d.here && <button type="button" class="quiet small" aria-label={`Sign out ${name}`} onClick={() => ask({ id: d.id, name })}>Sign out</button>}</li>; })}
        </ul>
      ) : <p class={wrong ? "wrong" : "note"}>{wrong || "One moment."}</p>}
      {asking && (
        <Dialog title={`Sign out the ${asking.name}?`} onClose={() => ask(null)}>
          <p>It sees nothing new any more{PAGE && ", and a phone erases what it shows as soon as somebody opens it there"}. You can let it in again any time.</p>
          <div class="buttons"><button type="button" class="quiet" autofocus onClick={() => ask(null)}>Leave it in</button><button type="button" onClick={() => { const { id } = asking; ask(null); void keeper.line?.door("device_end", { device: id }).then(fresh, (e) => say(messageOf(e))); }}>Sign it out</button></div>
        </Dialog>
      )}
    </section>
  );
}
