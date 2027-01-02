import type { StartView } from "../../design/screens/types";
import type { FoundGame, Host, Store, Versions } from "../core/host";
import type { GamePack } from "../core/types";

// The start button of every game: where the game is on this PC, whether an update waits, and how far the starting is.
// The Windows side does the finding and the starting. What runs is only known by the names of the open windows.

const HOUR = 3_600_000;
/** After this long without a window something went wrong, or the person changed their mind. */
const LONGEST = 4 * 60_000;

/** -1 if the first is the older one. */
export function compare(a: string, b: string): number {
  const [x, y] = [a, b].map((v) => v.split(".").map(Number)) as [number[], number[]];
  for (let i = 0; i < Math.max(x.length, y.length); i++) if ((x[i] ?? 0) !== (y[i] ?? 0)) return Math.sign((x[i] ?? 0) - (y[i] ?? 0));
  return 0;
}

export class Starts {
  readonly found = new Map<string, FoundGame>();
  readonly newest = new Map<string, Versions>();
  private asked = new Map<string, number>();
  private begun = new Map<string, { at: number; by?: FoundGame["by"] }>();
  private open: string[] = [];

  constructor(private store: Store, private host: Host) {}

  /** Looks where a game is. Again after something was chosen, installed or updated. */
  async look(ids: string[]) {
    if (!this.host.findGame) return;
    for (const id of ids) {
      const found = await this.host.findGame(id).catch(() => undefined);
      if (found) this.found.set(id, found);
    }
    this.store.refresh();
    const packs = this.store.state.packs;
    await this.host.setTray?.(ids.filter((id) => this.found.get(id)?.by && packs[id]).map((id) => [id, packs[id]!.pack.name])).catch(() => {});
  }

  /** Asks which version is the newest, for the games whose own version can be read. A few times a day is plenty. */
  async check(now = Date.now()) {
    if (!this.host.newestGame || !this.store.state.settings.versions) return;
    for (const [id, f] of this.found) {
      if (!f.version || f.by === "steam" || f.by === "epic" || now - (this.asked.get(id) ?? 0) < 6 * HOUR) continue;
      this.asked.set(id, now);
      const v = await this.host.newestGame(id).catch(() => undefined);
      if (v) this.newest.set(id, v);
      // Without an answer it is tried again in half an hour.
      else if (v === undefined) this.asked.set(id, now - 5.5 * HOUR);
    }
    this.store.refresh();
  }

  /** The open windows have changed. Whatever was updated meanwhile is looked at again. */
  opened(titles: string[]) {
    const before = this.open;
    this.open = titles;
    const closed: string[] = [];
    for (const { pack, enabled } of Object.values(this.store.state.packs)) {
      const is = pack.windowTitles.some((t) => titles.includes(t));
      if (is) this.begun.delete(pack.id);
      else if (enabled && pack.windowTitles.some((t) => before.includes(t))) closed.push(pack.id);
    }
    this.store.refresh();
    if (closed.length) void this.look(Object.values(this.store.state.packs).filter((p) => p.enabled).map((p) => p.pack.id));
  }

  get playing() { return this.open.length > 0; }
  isOpen = (pack: GamePack) => pack.windowTitles.some((t) => this.open.includes(t));

  /** `through` opens the makers' launcher instead of the game. */
  async start(id: string, through = false) {
    const pack = this.store.state.packs[id]?.pack;
    if (!pack || !this.host.startGame || (!through && (this.isOpen(pack) || this.begun.has(id)))) return;
    const begun: { at: number; by?: FoundGame["by"] } = { at: Date.now() };
    if (!through) this.begun.set(id, begun);
    if (this.store.notice) this.store.say(""); else this.store.refresh();
    try {
      begun.by = (await this.host.startGame(id, through)) as FoundGame["by"];
      if (!through) setTimeout(() => { if (this.begun.get(id) === begun) { this.begun.delete(id); this.store.refresh(); } }, LONGEST);
      this.store.refresh();
      // With that first yes the others are allowed too.
      if (this.found.get(id)?.rights === "once") void this.look([...this.found.keys()]);
    } catch (e) {
      this.begun.delete(id);
      this.store.say((e as Error).message);
      // It may have been moved or taken out.
      await this.look([id]);
    }
  }

  async choose(id: string) {
    try {
      if (await this.host.chooseGame?.(id)) await this.look(this.ids(id));
    } catch (e) { this.store.say((e as Error).message); }
  }
  async forget(id: string) {
    await this.host.unchooseGame?.(id).catch((e: Error) => this.store.say(e.message));
    await this.look(this.ids(id));
  }
  /** Takes back the yes to start games without being asked. */
  async askAgain() {
    await this.host.askAgain?.().catch((e: Error) => this.store.say(e.message));
    await this.look([...this.found.keys()]);
  }
  /** Turns starting a game without its launcher on or off. */
  async direct(id: string, on: boolean) {
    await this.host.setDirect?.(id, on).catch((e: Error) => this.store.say(e.message));
    await this.look([id]);
  }
  private ids = (id: string) => [...new Set([...Object.values(this.store.state.packs).filter((p) => p.enabled).map((p) => p.pack.id), id])];

  /** Nothing where games can't be started, or before anybody looked. */
  view(pack: GamePack, now = Date.now()): StartView | undefined {
    const f = this.found.get(pack.id), name = pack.shortName ?? pack.name;
    if (!f) return undefined;
    const begun = this.begun.get(pack.id), through = () => void this.start(pack.id, true);
    if (this.isOpen(pack)) return { state: "open", label: "Running", go: () => {} };
    if (begun && now - begun.at < LONGEST) return { state: "starting", label: "Starting", go: () => {}, ...(begun.by === "maker" && { note: `${upper(f.maker ?? "Its launcher")} is open. Press Start there.` }), ...(f.rights === "once" && begun.by === undefined && { note: "Windows asks for your yes, this one time." }) };
    if (!f.by) return { state: "missing", label: "Find the game", go: () => void this.choose(pack.id), note: `LODEST4R couldn't find ${name} on this PC. Choose the file you start it with, once.` };
    const n = this.store.state.settings.versions && f.version ? this.newest.get(pack.id) : undefined;
    const go = () => void this.start(pack.id);
    if (n && f.version && f.maker && compare(f.version, n.now) < 0) return { state: "update", label: "Update", go: through, note: `Version ${short(n.now)} is out, and you have ${short(f.version)}. This opens ${f.maker}.`, other: { label: "Start anyway", go } };
    return {
      state: "ready", label: "Start", go,
      ...(f.by === "maker" && { note: `Opens ${f.maker}, because the game only starts from there.` }),
      ...(n?.soon && f.version && f.maker && compare(f.version, n.soon) < 0 && { note: `Version ${short(n.soon)} can be downloaded ahead.`, other: { label: `Open ${f.maker}`, go: through }, news: true }),
    };
  }
}

const upper = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);
/** 7.4.0 is 7.4 to everybody. */
const short = (v: string) => v.replace(/^(\d+\.\d+)\.0$/, "$1");
