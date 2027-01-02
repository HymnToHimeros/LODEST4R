import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import type { Voice } from "../core/dialogue";
import type { FoundGame, Glanced, GuideNow, GuideWindow, HelperLook, Host, Newer, OverlayMode, PhoneHere, Reader, Speaker, StoryDay, TopSeen, Versions } from "../core/host";
import { OWN } from "./pictures";

const fail = (e: unknown) => {
  throw e instanceof Error ? e : new Error(String(e));
};

/** Hears one kind of event until the returned function is called. */
const hear = <T>(name: string, cb: (v: T) => void) => { const off = listen<T>(name, (e) => cb(e.payload)); return () => void off.then((f) => f()); };

export const speaker: Speaker = {
  voices: () => invoke<Voice[]>("voices").catch(fail),
  say: (text, how) => invoke<number>("say", { text, how: { ...how, voice: how.voice ?? null } }).catch(fail),
  hush: () => void invoke("hush"),
  watch: (part, cb, failed) => {
    const off = [hear("story-words", cb), hear("story-trouble", failed)];
    void invoke("look_story", { part });
    return () => { void invoke("look_story", { part: null }); for (const o of off) o(); };
  },
  keep: (game, day, line) => invoke<void>("story_keep", { game, day, line }).catch(fail),
  story: (game) => invoke<StoryDay[]>("story_read", { game }).catch(fail),
  drop: (game, day) => invoke<void>("story_drop", { game, day }).catch(fail),
};

/** The page may stay open while the overlay draws nothing, so what it said last is kept. */
let newest: GuideNow | null = null, listens = false;

export const guideWindow: GuideWindow = {
  words: () => invoke<Glanced>("look_words").catch(fail),
  open: (url, from, at, solid) => invoke<void>("guide_open", { url, from: from ?? null, at, solid }).catch(fail),
  place: (at, solid) => void invoke("guide_place", { at, solid }),
  tell: (what) => void invoke("guide_do", { what }),
  close: () => void invoke("guide_close"),
  type: (on) => void invoke("overlay_type", { on }),
  watch: (cb) => {
    if (!listens) { listens = true; hear<GuideNow | null>("guide-now", (n) => { newest = n; }); }
    cb(newest);
    return hear<GuideNow | null>("guide-now", cb);
  },
};

export const shellHost: Host = {
  speaker,
  update: {
    look: () => invoke<Newer | null>("update_look").catch(fail),
    go: async (share) => { const off = hear<number>("update-share", share); try { await invoke<void>("update_go").catch(fail); } finally { off(); } },
    was: () => invoke<{ from: string; worked: boolean } | null>("update_was").catch(fail),
  },
  forgetGuide: () => invoke<void>("guide_forget").catch(fail),
  load: () => invoke("load_state"),
  save: (text, baseRev) => invoke<boolean>("save_state", { text, baseRev }).catch(fail),
  onOtherSave: (cb) => void listen("state-changed", cb),
  setTitles: (titles, onDesktop) => invoke("set_titles", { titles, onDesktop }),
  setHotkeys: (keys) => invoke<void>("set_hotkeys", { keys }).catch(fail),
  seen: () => invoke<{ since: number; titles: Record<string, number> }>("games_seen").catch(fail),
  onGame: (cb) => { let last: string | null = null; void listen<string | null>("game-in-front", (e) => { if (e.payload !== last) cb(last = e.payload); }); },
  openLogin: (browser, plan) => invoke<void>("login_open", { browser, page: plan.page }).catch(fail),
  lookLogin: (browser, key, plan) => invoke<"closed" | "waiting" | "same" | "new">("login_look", { browser, key, page: plan.at ?? plan.page, hosts: plan.hosts, open: plan.open ?? [], cookies: plan.cookies }).catch(fail),
  closeLogin: () => invoke<void>("login_close").catch(fail),
  ask: (key, a) => invoke<string>("login_ask", { key, ask: a }).catch(fail),
  signIn: (key, plan, values) => {
    const { ask, typed, start } = plan.typed!.ask(values);
    return invoke<string>("login_typed", { key, hosts: plan.hosts, open: plan.open ?? [], start, typed, ask }).catch(fail);
  },
  forgetLogin: (key) => invoke<void>("login_forget", { key }).catch(fail),
  renewing: {
    swap: (key, hosts, ask) => invoke<string>("login_typed", { key, hosts, open: [], start: {}, typed: {}, ask }).catch(fail),
    renew: (key, slots, { ask, parts, whose }) => invoke<{ answer: string; slots: string[] }>("login_renew", { key, ask: ask(), anew: { slots, parts, whose: [whose.cookies, whose.part] } }).catch(fail),
    settle: (slot, good, first = false) => invoke<boolean>("login_settle", { slot, good, first }).catch(fail),
    prove: async (browser, puzzle) => JSON.parse(await invoke<string>("login_prove", { browser, puzzle }).catch(fail)) as Record<string, string>,
  },
  askOpen: (hosts, a) => invoke<string>("open_ask", { hosts, ask: a }).catch(fail),
  kept: async (name, url, days) => new TextDecoder().decode(await invoke<ArrayBuffer>("kept", { name, url, days }).catch(fail)),
  savePicture: async (picture) => `${OWN}${await invoke<string>("own_picture", new Uint8Array(await picture.arrayBuffer())).catch(fail)}`,
  dropPicture: (name) => (name.startsWith(OWN) ? invoke<void>("own_picture_drop", { name: name.slice(OWN.length) }).catch(fail) : Promise.resolve()),
  saveImage: async (picture, name) => invoke<string>("save_image", new Uint8Array(await picture.arrayBuffer()), { headers: { name: encodeURIComponent(name) } }).catch(fail),
  wallpaper: async (picture) => invoke<void>("wallpaper", new Uint8Array(await picture.arrayBuffer())).catch(fail),
  copy: (text) => invoke<void>("copy_text", { text }).catch(fail),
  openPage: (url) => invoke<void>("open_page", { url }).catch(fail),
  findHistory: (game, quick) => invoke<string>("find_history", { game, quick }).catch(fail),
  startHelper: (name, quietly = false) => invoke<void>("helper_start", { name, quietly }).catch(fail),
  lookHelper: (known) => invoke<HelperLook>("helper_look", { known }).catch(fail),
  lastHelper: (name) => invoke<{ at: number; path: NonNullable<HelperLook["path"]> } | null>("helper_last", { name }).catch(fail),
  readyHelper: (name) => invoke<void>("helper_ready", { name }).catch(fail),
  helperAllowed: () => invoke<"yes" | "no" | "old">("helper_permitted").catch(fail),
  allowHelper: (on) => invoke<void>("helper_permit", { on }).catch(fail),
  onOpen: (cb) => { void invoke<string[]>("games_open").then(cb, () => {}); void listen<string[]>("games-open", (e) => cb(e.payload)); },
  watchTop: (titles) => invoke<void>("look_top", { titles }).catch(fail),
  onTop: (cb, failed) => { hear<TopSeen>("top-words", cb); hear<string>("top-trouble", failed); },
  findGame: (game) => invoke<FoundGame>("game_look", { game }).catch(fail),
  startGame: (game, through) => invoke<string>("game_start", { game, through }).catch(fail),
  chooseGame: (game) => invoke<boolean>("game_choose", { game }).catch(fail),
  unchooseGame: (game) => invoke<void>("game_unchoose", { game }).catch(fail),
  askAgain: () => invoke<void>("games_disallow").catch(fail),
  setDirect: (game, on) => invoke<void>("game_direct", { game, on }).catch(fail),
  newestGame: (game) => invoke<Versions | null>("game_newest", { game }).catch(fail),
  photosOf: (game, since) => invoke<{ name: string; at: number }[]>("game_photos", { game, since: Math.max(0, Math.round(since)) }).catch(fail),
  photoWallpaper: (game, name) => invoke<void>("photo_wallpaper", { game, name }).catch(fail),
  setTray: (games) => invoke<void>("set_tray", { games }).catch(fail),
  onTray: (cb) => void listen<string>("tray-start", (e) => cb(e.payload)),
  stopHelper: () => invoke<void>("helper_stop").catch(fail),
  zoom: (share) => invoke<void>("zoom", { share }).catch(fail),
  startsAlong: () => invoke<boolean>("starts_along").catch(fail),
  startAlong: (on) => invoke<void>("start_along", { on }).catch(fail),
  saveBackup: (text, name) => invoke<string>("save_backup", { text, name }).catch(fail),
  remind: (title, text) => invoke<void>("remind", { title, text }).catch(fail),
  setLink: (on, views, starts) => invoke<void>("link_set", { on, views, starts }).catch(fail),
  account: {
    way: (path, body, headers) => invoke<{ status: number; text: string }>("account_ask", { path, body: JSON.stringify(body), headers }).catch(fail),
    keep: (it) => invoke<void>("account_keep", { text: it && JSON.stringify(it) }).catch(fail),
    kept: async () => { const text = await invoke<string | null>("account_kept").catch(fail); return text ? JSON.parse(text) : null; },
    note: (of, text) => invoke<void>("account_note", { of, text }).catch(fail),
    notes: () => invoke<Record<string, string>>("account_notes").catch(fail),
    key: (data) => invoke<void>("account_key", { key: data }).catch(fail),
    shut: (slot) => invoke<{ text: string; mark: string } | null>("account_shut", { slot }).catch(fail),
    open: (slot, text) => invoke<string>("account_open", { slot, text }).catch(fail),
    give: (slot, site, headers) => invoke<{ status: number; text: string }>("account_give", { slot, site, headers }).catch(fail),
  },
  phone: {
    set: (on) => invoke<PhoneHere>("phone_set", { on }).catch(fail),
    renew: () => invoke<PhoneHere>("phone_renew").catch(fail),
    look: () => invoke<PhoneHere>("phone_look").catch(fail),
    tell: (text) => invoke<void>("phone_tell", { text }).catch(fail),
    onAsk: (cb) => { const off = listen<{ id: number; text: string }>("phone-asks", (e) => cb(e.payload.id, e.payload.text)); return () => void off.then((f) => f()); },
    done: (id, error) => invoke<void>("phone_done", { id, error }).catch(fail),
  },
  forgetBrowser: (browser) => invoke<void>("browser_forget", { browser }).catch(fail),
};

export const overlayMode = {
  now: () => invoke<OverlayMode>("overlay_mode_now"),
  onChange: (cb: (m: OverlayMode) => void) => void listen<OverlayMode>("overlay-mode", (e) => cb(e.payload)),
  done: () => invoke<void>("overlay_done"),
};

/** Reads the piece that lies open in the game. */
export const reader: Reader = {
  get dots() { return devicePixelRatio; },
  watch: (cb, failed) => {
    const off = [listen<Glanced>("glance", (e) => cb(e.payload)), listen<string>("glance-trouble", (e) => failed(e.payload))];
    return () => { for (const o of off) void o.then((f) => f()); };
  },
  at: (s) => void invoke("look_piece", { at: s && { x: Math.round(s.x), y: Math.round(s.y), width: Math.round(s.width), height: Math.round(s.height) } }),
};
