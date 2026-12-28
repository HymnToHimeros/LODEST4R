import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import type { Host, OverlayMode } from "../core/host";

const fail = (e: unknown) => {
  throw e instanceof Error ? e : new Error(String(e));
};

export const shellHost: Host = {
  load: () => invoke("load_state"),
  save: (text, baseRev) => invoke<boolean>("save_state", { text, baseRev }).catch(fail),
  onOtherSave: (cb) => void listen("state-changed", cb),
  setTitles: (titles, onDesktop) => invoke("set_titles", { titles, onDesktop }),
  setHotkeys: (keys) => invoke<void>("set_hotkeys", { keys }).catch(fail),
  openLogin: (browser, plan) => invoke<void>("login_open", { browser, page: plan.page }).catch(fail),
  lookLogin: (browser, key, plan) => invoke<"closed" | "waiting" | "same" | "new">("login_look", { browser, key, page: plan.page, hosts: plan.hosts, open: plan.open ?? [], cookies: plan.cookies }).catch(fail),
  closeLogin: () => invoke<void>("login_close").catch(fail),
  ask: (key, a) => invoke<string>("login_ask", { key, ask: a }).catch(fail),
  signIn: (key, plan, values) => {
    const { ask, typed, start } = plan.typed!.ask(values);
    return invoke<string>("login_typed", { key, hosts: plan.hosts, open: plan.open ?? [], start, typed, ask }).catch(fail);
  },
  forgetLogin: (key) => invoke<void>("login_forget", { key }).catch(fail),
  askOpen: (hosts, a) => invoke<string>("open_ask", { hosts, ask: a }).catch(fail),
  kept: async (name, url, days) => new TextDecoder().decode(await invoke<ArrayBuffer>("kept", { name, url, days }).catch(fail)),
  startHelper: (name) => invoke<void>("helper_start", { name }).catch(fail),
  lookHelper: () => invoke<{ state: string; text: string; data: unknown }>("helper_look").catch(fail),
  stopHelper: () => invoke<void>("helper_stop").catch(fail),
  remind: (title, text) => invoke<void>("remind", { title, text }).catch(fail),
  setLink: (on, views) => invoke<void>("link_set", { on, views }).catch(fail),
  forgetBrowser: (browser) => invoke<void>("browser_forget", { browser }).catch(fail),
};

export const overlayMode = {
  now: () => invoke<OverlayMode>("overlay_mode_now"),
  onChange: (cb: (m: OverlayMode) => void) => void listen<OverlayMode>("overlay-mode", (e) => cb(e.payload)),
  done: () => invoke<void>("overlay_done"),
};
