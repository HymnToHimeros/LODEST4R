import "../../design/look/style.css";
import "../../design/screens/screens.css";
import { render } from "preact";
import { useEffect, useState } from "preact/hooks";
import { Store, type OverlayMode } from "../core/host";
import { beside } from "../ui/advisor.beside";
import { Lists } from "../ui/lists";
import { Content } from "../ui/live";
import { guideWindow, overlayMode, reader, shellHost, speaker } from "../ui/shell";
import { Teams } from "../ui/teams";
import { Overlay } from "./Overlay";

const store = new Store(shellHost);
// By itself it only gives a first, quick answer, because a game is running.
const teams = new Teams(store, shellHost, beside(), true), lists = new Lists(store, shellHost);

function Root() {
  const [mode, setMode] = useState<OverlayMode>({ game: null, deck: false, moving: false, map: false, desk: false, look: false, find: false, voice: false, bare: false });
  useEffect(() => {
    overlayMode.onChange(setMode);
    void overlayMode.now().then(setMode);
  }, []);
  return <Overlay store={store} mode={mode} done={() => void overlayMode.done()} copy={shellHost.copy} reader={reader} guide={guideWindow} speaker={speaker} teams={teams} lists={lists} inGame />;
}

await store.start();
// The window asks the LODEST4R server. This layer only reads the copy it leaves on this PC.
new Content(store, shellHost).open();
render(<Root />, document.getElementById("root")!);
