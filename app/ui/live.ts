import type { Host, Store } from "../core/host";
import { askFor, haveOf, lineOf, mergeLive, openFile, pieceFile, SERVER, withFacts, type Live } from "../core/live";
import { checkPack, isNewer } from "../core/pack";

// Asks the LODEST4R server what is new in the games that are switched on. It hears which game it is about and what the app has already, and nothing else.
// A copy stays on this PC, so without the server the app only misses what came after that.

const MINUTE = 60_000;
/** The server itself looks around once or twice an hour. */
const EVERY = 60 * MINUTE;
const KEY = "lodest4r-live-";
/** A clock that is wrong by more than this makes every timer wrong. */
const OFF = 2 * MINUTE;

export class Content {
  /** When to ask about a game again, and how long the wait after a failure is. */
  private next = new Map<string, { at: number; wait: number }>();
  private live: Record<string, Live> = {};
  private busy = false;
  private warned = false;
  /** Why the last question got no answer. */
  trouble = "";

  constructor(private store: Store, private host: Pick<Host, "askOpen">, private shelf: Pick<Storage, "getItem" | "setItem" | "removeItem"> | undefined = globalThis.localStorage,
    /** What to say about a clock that is wrong by so many minutes. */
    private aboutClock = (by: number, slow: boolean) => `This PC's clock is ${by} minutes ${slow ? "slow" : "fast"}, so every timer here is off by as much. Windows can set it right under Settings, Time and language, Date and time, Sync now.`) {}

  /** Brings back the copies on this PC. Another window of the app that gets something new tells this one. */
  open() {
    for (const id of Object.keys(this.store.state.packs)) this.take(id);
    this.tell();
    const heard = (e: StorageEvent) => { if (e.key?.startsWith(KEY)) { this.take(e.key.slice(KEY.length)); this.tell(); } };
    globalThis.addEventListener?.("storage", heard);
    return () => globalThis.removeEventListener?.("storage", heard);
  }

  private take(id: string) {
    try {
      const l = JSON.parse(this.shelf?.getItem(KEY + id) ?? "null") as Live | null;
      if (l?.stamps && typeof l.at === "number") this.live = { ...this.live, [id]: l };
      else this.drop(id);
    } catch { this.drop(id); }
  }
  private drop(id: string) { const { [id]: _, ...rest } = this.live; this.live = rest; }
  private tell() { this.store.tellLive(this.store.state.settings.server ? this.live : {}); }

  /** Looked at once a minute. */
  async tick(now = Date.now()) {
    const { packs, settings } = this.store.state;
    // Switched off or on again: what is there goes out of sight or comes back at once.
    if (settings.server === !this.store.state.live && Object.keys(this.live).length) this.tell();
    if (!settings.server || this.busy) return;
    this.busy = true;
    try {
      for (const { pack, enabled } of Object.values(packs)) if (enabled && !pack.madeUp && (this.next.get(pack.id)?.at ?? 0) <= now) await this.ask(pack.id, now);
    } finally { this.busy = false; }
  }

  private async ask(id: string, now: number) {
    try {
      const before = this.live[id], got = mergeLive(before, await this.host.askOpen([SERVER], askFor(id, haveOf(before))), Date.now());
      this.live = { ...this.live, [id]: got };
      this.next.set(id, { at: now + EVERY, wait: 0 });
      this.trouble = "";
      // No room for it on this PC only means that it is asked for again next time.
      try { this.shelf?.setItem(KEY + id, JSON.stringify(got)); } catch { /* as above */ }
      this.tell();
      this.clock(got.late ?? 0);
      // The piece that is there keeps working. It is tried again with the next question.
      await this.renew(id, got).catch(() => {});
    } catch (e) {
      const wait = Math.min(EVERY, (this.next.get(id)?.wait || 2.5 * MINUTE) * 2);
      this.next.set(id, { at: now + wait, wait });
      this.trouble = (e as Error).message;
    }
  }

  /** Takes a newer piece of the game, with the dates of versions, rewards and banners in it. Nothing the person saved changes. */
  private async renew(id: string, live: Live) {
    const has = this.store.state.packs[id]?.pack, line = has && lineOf(has.version), offer = live.pieces?.find((p) => p.id === line);
    if (!has || !line || !offer || !isNewer(offer.name, has.version)) return;
    const got = checkPack(JSON.parse(await this.host.askOpen([SERVER], { method: "GET", url: openFile(pieceFile(id, line)), headers: {} })));
    if (!("pack" in got) || got.pack.id !== id || got.pack.version !== offer.name) return;
    const both = checkPack(withFacts(has, got.pack));
    if ("pack" in both) await this.store.do({ do: "updatePack", pack: both.pack });
  }

  /** Says once if the clock here is wrong. */
  private clock(late: number) {
    if (this.warned || Math.abs(late) < OFF) return;
    this.warned = true;
    this.store.say(this.aboutClock(Math.round(Math.abs(late) / MINUTE), late > 0));
  }
}
