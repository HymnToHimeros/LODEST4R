import { useEffect, useState } from "preact/hooks";
import type { Host } from "../core/host";
import type { Advisor } from "../ui/advisor";
import { far } from "../ui/far";
import { useStore } from "../ui/hooks";
import { listen, type Standing } from "./line";
import { Door, Pages } from "./Pages";
import type { FarStore } from "./store";

/** A phone beside the PC. Everything it shows comes from there, and it opens the game that is being played by itself. */
export function Phone({ store, host, advisor }: { store: FarStore; host: Host; advisor: Advisor }) {
  const state = useStore(store);
  const [standing, stand] = useState<Standing>("opening");
  const [title, front] = useState<string | null>(null);
  useEffect(() => listen(far!, (n) => { if (n.state) store.show(n.state, n.made); front(n.front); }, stand), [store]);

  if (standing === "refused" || !far!.key) return <Door title="Scan the code again" text="This page isn't connected to your PC any more. Open LODEST4R there, then Settings, Your phone." state={state} />;
  if (!state.accounts.length) return standing === "open"
    ? <Door title="Nothing to show yet" text="Add your first game in LODEST4R on your PC. It then appears here by itself." state={state} />
    : <Door title={standing === "lost" ? "Your PC isn't answering" : "Finding your PC"} text={standing === "lost" ? "LODEST4R has to be running there, and this phone has to be on the same Wi-Fi. It keeps trying." : ""} state={state} busy />;
  return <Pages store={store} host={host} advisor={advisor} title={title} lost={standing === "lost" ? "Your PC isn't answering. This is how things stood last. It keeps trying." : undefined} />;
}
