import { useState } from "preact/hooks";
import type { Store } from "../core/host";
import type { Keeper } from "../core/sync/keeper";
import type { AppState } from "../core/types";
import { version } from "../../package.json";
import { Head } from "../../design/screens/parts";
import { Star } from "../../design/screens/Orbit";
import { Devices, standsOf, useLook } from "../ui/AccountParts";
import { useJob } from "../ui/Boxes";
import { Dialog } from "../ui/parts";
import { TwoAnswers } from "../ui/TwoAnswers";
import { named } from "../ui/update";

/** The one page about this phone: how it stands with the account, where two devices disagree, and the way out. */
export function ThisPhone({ keeper, store, state, out }: { keeper: Keeper; store: Store; state: AppState; /** Signs out and erases everything here. */ out: () => Promise<void> }) {
  const [asking, ask] = useState(false), [stuck, stick] = useState(false), { look, wrong, fresh } = useLook(keeper), { busy, run } = useJob();
  const leave = () => void run(async () => {
    // What was typed a moment ago goes to the account first.
    if (!stuck && keeper.changed()) {
      await keeper.turn();
      // It may have been on its way already, without the last thing typed.
      if (keeper.changed()) await keeper.turn();
      if (keeper.changed()) return stick(true);
    }
    await out();
  });
  return (
    <div class="settings">
      <Head title="Your account" />
      <div class="leaf">
        <section class="whose-account">
          <div class="sign" aria-hidden="true"><i /><Star /></div>
          <div><h2>{keeper.name}</h2><p class={keeper.trouble ? "wrong" : "lede"} role="status">{standsOf(keeper)}</p></div>
        </section>
        <TwoAnswers store={store} state={state} />
        <Devices {...{ keeper, look, wrong, fresh }} say={(t) => store.say(t)} />
        <section>
          <h2>This phone</h2>
          <ul class="rows">
            <li><span>Sign out here<small>Your games are erased on this phone and stay in your account</small></span><button type="button" class="quiet" onClick={() => { stick(false); ask(true); }}>Sign out</button></li>
          </ul>
        </section>
        <section>
          <h2>Good to know</h2>
          <ul class="plain-list">
            <li>Without the internet everything still opens, and what you type is sent once there is a connection.</li>
            <li>Game logins, connections and the overlay stay on your computer. Your password and the way back to an earlier day are there too, under Settings, Your account.</li>
            <li>The games, their characters and their pictures belong to the companies that make them. None of them has anything to do with LODEST4R, which is free and for nobody's profit. Version {named(version)}.</li>
          </ul>
        </section>
      </div>
      {asking && (
        <Dialog title="Sign out on this phone?" onClose={() => busy || ask(false)}>
          <p>Your games are erased here. They stay in your account and on your other devices, and a new code brings them back.</p>
          {stuck && <p class="wrong" role="alert">Something you changed here couldn't be sent to your account, and would be lost. It is sent by itself once there is a connection.</p>}
          <div class="buttons"><button type="button" class="quiet" autofocus disabled={busy} onClick={() => ask(false)}>Stay signed in</button><button type="button" disabled={busy} onClick={leave}>{busy ? "Signing out…" : stuck ? "Sign out anyway" : "Sign out"}</button></div>
        </Dialog>
      )}
    </div>
  );
}
