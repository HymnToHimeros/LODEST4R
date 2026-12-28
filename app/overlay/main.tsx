import "../../design/look/style.css";
import "../../design/screens/screens.css";
import { render } from "preact";
import { useEffect, useState } from "preact/hooks";
import { Store, type OverlayMode } from "../core/host";
import { overlayMode, shellHost } from "../ui/shell";
import { Overlay } from "./Overlay";

const store = new Store(shellHost);

function Root() {
  const [mode, setMode] = useState<OverlayMode>({ game: null, deck: false, moving: false, map: false, passes: false });
  useEffect(() => {
    overlayMode.onChange(setMode);
    void overlayMode.now().then(setMode);
  }, []);
  return <Overlay store={store} mode={mode} done={() => void overlayMode.done()} letThrough={(on) => void overlayMode.letThrough(on)} />;
}

await store.start();
render(<Root />, document.getElementById("root")!);
