import { render } from "preact";
import { Store } from "../core/host";
import { shellHost } from "../ui/shell";
import "../../design/look/style.css";
import { App } from "./App";

const store = new Store(shellHost);
await store.start();
render(<App store={store} host={shellHost} />, document.getElementById("root")!);
