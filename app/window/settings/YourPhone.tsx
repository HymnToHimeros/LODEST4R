import { useEffect, useState } from "preact/hooks";
import { encode } from "uqr";
import type { Host, PhoneHere, Store } from "../../core/host";
import type { AppState } from "../../core/types";
import { Dialog, Switch } from "../../ui/parts";

/** The address as a pattern a phone's camera can read. Always dark on light, because many cameras need it so. */
export function Code({ text }: { text: string }) {
  const { data, size } = encode(text, { ecc: "M", border: 3 });
  const path = data.map((row, y) => row.map((on, x) => (on ? `M${x} ${y}h1v1h-1z` : "")).join("")).join("");
  return <svg class="phone-code" viewBox={`0 0 ${size} ${size}`} role="img" aria-label="Code for your phone's camera" shapeRendering="crispEdges"><rect width={size} height={size} fill="#f6f1ea" /><path d={path} fill="#17131c" /></svg>;
}

/** The door for the person's own phone. Off until they open it, and shut again with one press. */
export function YourPhone({ host, store, state }: { host: Host; store: Store; state: AppState }) {
  const { phone } = host, on = state.settings.phone;
  const [warned, warn] = useState(false);
  const [showing, show] = useState(false);
  const [here, set] = useState<PhoneHere | null>(null);
  const [way, take] = useState(0);
  useEffect(() => {
    if (!phone || !on) return set(null);
    const look = () => void phone.look().then(set, () => {});
    look();
    const t = setInterval(look, 2000);
    return () => clearInterval(t);
  }, [phone, on]);
  const near = here?.seen != null && here.seen < 40;
  const link = here?.links[way] ?? here?.links[0];
  const connected = near && showing;
  return (
    <>
      <section>
        <h2>Your phone</h2>
        <p class="lede">Lay your phone beside the keyboard and it shows LODEST4R there: stamina, checklist, characters, guide and the map. It opens the game you are playing by itself, and what you tick off on one shows on the other.</p>
        {phone ? (
          <ul class="rows">
            <li><span>Show LODEST4R on my phone<small>{!on ? "Off. Nothing on this computer can be reached from outside" : near ? "Your phone is connected" : "On. No phone is looking right now"}</small></span><Switch id="phone-on" on={on} label="Show LODEST4R on my phone" onChange={(to) => (to ? warn(true) : void store.do({ do: "settings", change: { phone: false } }))} /></li>
            {on && <li><span>Connect a phone<small>It needs no app, only its camera, and the same Wi-Fi as this computer</small></span><button type="button" onClick={() => show(true)}>Show the code</button></li>}
            {on && <li><span>Shut out every phone<small>The code changes, and whoever has the old one sees nothing any more</small></span><button type="button" class="quiet" onClick={() => void phone.renew().then((h) => { set(h); store.say("There is a new code. Phones with the old one are shut out."); }, (e: Error) => store.say(e.message))}>New code</button></li>}
          </ul>
        ) : <p class="note">This works in the Windows app only.</p>}
      </section>
      <section>
        <h2>Good to know</h2>
        <ul class="plain-list">
          <li>On an iPhone, press Share and then "Add to Home Screen". It then opens like an app of its own.</li>
          <li>The phone goes dark by itself after a while. Its own settings for the display say when.</li>
          <li>Logins, connections and settings stay on this computer. The phone can't see or change them.</li>
        </ul>
      </section>
      {warned && (
        <Dialog title="Before you turn it on" onClose={() => warn(false)}>
          <p>Whoever has the code and is on the same Wi-Fi can see what LODEST4R knows about your games, and tick things off. What goes to your phone isn't locked on the way, so use this at home and not on a public Wi-Fi.</p>
          <p>Windows may ask once whether LODEST4R may be reached from your network. Allow it for private networks, or your phone can't find this computer.</p>
          <div class="buttons"><button type="button" onClick={() => { warn(false); show(true); void store.do({ do: "settings", change: { phone: true } }); }}>Turn it on</button><button type="button" class="quiet" onClick={() => warn(false)}>Cancel</button></div>
        </Dialog>
      )}
      {showing && on && (
        <Dialog title={connected ? "Your phone is connected" : "Point your phone's camera here"} onClose={() => show(false)}>
          {link ? (
            <>
              <Code text={link} />
              <p class="phone-link">{link.split("#")[0]}</p>
              <p class="note">{connected ? "You can close this. The phone keeps the address." : "Then press the link that appears. If the page doesn't open, check that the phone is on the same Wi-Fi, and that Windows was allowed to let it in."}</p>
              {here!.links.length > 1 && <p class="note">This computer has {here!.links.length} addresses. <button type="button" class="link" onClick={() => take((way + 1) % here!.links.length)}>Try the next one</button></p>}
            </>
          ) : <p>{here ? "This computer isn't on a home network right now, so no phone can find it." : "One moment."}</p>}
          <div class="buttons">{link && <button type="button" class="quiet" onClick={() => void host.copy(link).then(() => store.say("The address is copied."), (e: Error) => store.say(e.message))}>Copy the address</button>}<button type="button" onClick={() => show(false)}>Done</button></div>
        </Dialog>
      )}
    </>
  );
}
