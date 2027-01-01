import "../../design/look/style.css";
import "../../design/screens/screens.css";
import "../phone/phone.css";
import "./web.css";
import { render } from "preact";
import { Door } from "../phone/Pages";
import { newState } from "../core/state";
import { fetcher } from "../ui/fetcher";
import { apple } from "./ComeIn";
import { webFetcher, webHost } from "./fetch";
import { ground } from "./ground";
import { clear } from "./shelf";
import { Web } from "./Web";

// The page a phone opens from the internet. It is the same program as on the PC, without anything that needs Windows.

const root = document.getElementById("root")!;
/** What the locks and the phone's own store need. Every phone of the last few years has it. */
const able = Boolean(globalThis.crypto?.subtle && globalThis.indexedDB && globalThis.caches && globalThis.CompressionStream && navigator.locks);

// Another website could lay itself over this page and have somebody press what they can't see.
if (top !== self) root.textContent = "LODEST4R only opens in a window of its own.";
else if (!able) render(<Door state={newState()} title="This browser is too old" text="LODEST4R needs a newer one. On an iPhone that is iOS 16.4 or later. Don't open it in a private window." />, root);
else {
  fetcher.by = webFetcher;
  // On Apple's phones this file would make the home screen forget the code in the address.
  if (!apple) document.head.append(Object.assign(document.createElement("link"), { rel: "manifest", href: "./app.webmanifest" }));
  render(<Web host={webHost} ground={ground} clear={clear} />, root);
  if (import.meta.env.PROD) void stay();
}

/** Keeps the page itself on the phone, so that it opens without the internet. A newer one is fetched beside it and takes over when nobody is looking. */
async function stay() {
  const workers = navigator.serviceWorker;
  if (!workers) return;
  const first = !workers.controller;
  let newer = false, touched = false;
  addEventListener("pointerdown", () => { touched = true; }, { once: true, capture: true });
  const change = () => { if (newer && (!touched || document.hidden)) location.reload(); };
  workers.addEventListener("controllerchange", () => { newer = !first || newer; change(); });
  document.addEventListener("visibilitychange", () => { change(); if (!document.hidden) void workers.getRegistration().then((r) => r?.update()).catch(() => {}); });
  await workers.register("./sw.js").catch(() => {});
}
