import { useEffect, useState } from "preact/hooks";
import type { Host, PhoneHere, Store } from "../../core/host";
import type { Keeper } from "../../core/sync/keeper";
import type { AppState } from "../../core/types";
import { enter } from "../../../design/screens/parts";
import { Dialog, Switch } from "../../ui/parts";
import { PAGE } from "../../ui/account";
import { Code } from "./Code";
import { PhoneIn } from "./YourAccount";

/** The ways onto the person's own phone: without an account over the Wi-Fi at home, and with one from anywhere, if there is a page for that. The door at home is off until they open it, and shut again with one press. */
export function YourPhone({ host, store, state, keeper }: { host: Host; store: Store; state: AppState; keeper?: Keeper }) {
  const { phone } = host, on = state.settings.phone;
  const [warned, warn] = useState(false);
  const [showing, show] = useState(false);
  const [here, set] = useState<PhoneHere | null>(null);
  const [way, take] = useState(0);
  const [inviting, invite] = useState(false);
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
      {PAGE && host.account && (
        <section>
          <h2>Anywhere</h2>
          <p class="lede">{keeper?.name ? "Your phone shows your games wherever you are, also while this computer is off. What you change on one is on the other a moment later." : "With a LODEST4R account your phone shows your games wherever you are, also while this computer is off."}</p>
          <div class="buttons">{keeper?.name ? <button type="button" onClick={() => invite(true)}>Show the code</button> : <button type="button" onClick={() => enter("settings", "account")}>To your account</button>}</div>
        </section>
      )}
      <section>
        <h2>Beside the keyboard</h2>
        <p class="lede">{PAGE ? "At home it also works without an account. Your phone then shows" : "Lay your phone beside the keyboard. Over your Wi-Fi at home it shows"} stamina, checklist, characters, guide and the map, and opens the game you are playing by itself.</p>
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
          <li>On an iPhone, press Share, which newer ones keep behind three dots, and then "Add to Home Screen". It then opens like an app of its own.</li>
          <li>The phone goes dark by itself after a while. Its own settings for the display say when.</li>
          <li>Logins and connections are a matter for this computer. No phone can see them or switch one on.</li>
        </ul>
      </section>
      {PAGE && inviting && keeper && <PhoneIn keeper={keeper} host={host} store={store} close={() => invite(false)} />}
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
