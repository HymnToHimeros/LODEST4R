import "../../design/look/style.css";
import "../../design/screens/screens.css";
import { render } from "preact";
import { Store } from "../core/host";
import { beside } from "../ui/advisor.beside";
import { shellHost } from "../ui/shell";
import { App } from "./App";

const store = new Store(shellHost);
await store.start();
render(<App store={store} host={shellHost} advisor={beside()} />, document.getElementById("root")!);
