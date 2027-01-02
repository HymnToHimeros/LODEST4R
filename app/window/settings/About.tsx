import type { Host, Store } from "../../core/host";
import { version } from "../../../package.json";
import { Star } from "../../../design/screens/Orbit";
import { available } from "../../ui/catalog";
import { named, type Updates } from "../../ui/update";
import { UpdateHere } from "../Update";

const HOME = "https://github.com/HymnToHimeros/LODEST4R";

export function About({ host, store, updates }: { host: Host; store: Store; updates?: Updates }) {
  const go = (url: string) => void host.openPage(url).catch((e: Error) => store.say(e.message));
  return (
    <>
      <section class="colophon">
        <div class="sign" aria-hidden="true"><i /><Star /></div>
        <h2>LODEST4R</h2>
        <p>Version {named(version)}, by HymnToHimeros</p>
        <div class="buttons"><button type="button" class="quiet" onClick={() => go(HOME)}>The project's page</button><button type="button" class="quiet" onClick={() => go(`${HOME}/issues`)}>Report a fault</button></div>
      </section>
      {updates && <UpdateHere updates={updates} />}
      <section>
        <h2>Unofficial, free and for nobody's profit</h2>
        <p class="lede">The games, their characters and their pictures belong to the companies that make them. None of them has anything to do with LODEST4R. The program brings no picture of theirs along. It fetches them to your computer when they are shown.</p>
        <ul class="rows plain">{available.filter((p) => !p.madeUp && p.notice).map((p) => <li key={p.id}><span>{p.name}<small>{p.notice}</small></span></li>)}</ul>
      </section>
      <section>
        <h2>Made with</h2>
        <p class="lede">The lettering is Marcellus by Astigmatic and Ysabeau Office by the Ysabeau Project Authors, both under the SIL Open Font License. LODEST4R's own code belongs to everybody.</p>
      </section>
    </>
  );
}
