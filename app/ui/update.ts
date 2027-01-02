import type { Host, Newer, Store } from "../core/host";

// Newer versions of LODEST4R itself. It looks when it is opened and a few times a day after that, never while a game is open,
// and does nothing until the person presses the button.

const EVERY = 6 * 3_600_000;
const AGAIN = 15 * 60_000;

/** "1.0.3" counts on behind the name the version has for everybody: 1.0, update 3. */
export function named(version: string): string {
  const [big, small, count] = version.split(".");
  return !count || count === "0" ? `${big}.${small ?? 0}` : `${big}.${small}, update ${count}`;
}

export class Updates {
  found: Newer | null = null;
  /** How much of it is here, in percent, while it is being fetched. */
  share: number | null = null;
  trouble = "";
  looking = false;
  /** When somebody last got an answer. */
  looked = 0;
  /** Not now: it isn't offered again before the next start. Settings still has it. */
  later = false;
  private next = 0;
  /** It went wrong the last time, so what was found may be out of date. */
  private failed = false;

  constructor(private store: Store, private host: Pick<Host, "update">) {}

  get here() { return Boolean(this.host.update); }

  /** Says once how the last update went. */
  async begin() {
    const was = await this.host.update?.was().catch(() => null);
    if (was) this.store.say(was.worked ? "LODEST4R is up to date. Everything of yours is where it was." : "The update didn't go through, so this is still the version you had. You can try it again under Settings, About.");
  }

  /** Looked at once a minute. `playing` says whether a game is open. */
  async tick(playing: boolean, now = Date.now()) {
    // A game that stood in the way is closed by now.
    if (!playing && this.found && this.trouble) { this.trouble = ""; this.store.refresh(); }
    if (!this.here || playing || !this.store.state.settings.server || this.looking || this.share !== null || now < this.next) return;
    await this.look(now);
    // Nobody asked for it, so nobody has to hear that it didn't work.
    this.trouble = "";
    this.store.refresh();
  }

  async look(now = Date.now()) {
    if (!this.host.update || this.looking || this.share !== null) return;
    this.looking = true;
    this.trouble = "";
    this.store.refresh();
    try {
      this.found = await this.host.update.look();
      this.failed = false;
      this.looked = now;
      this.next = now + EVERY;
    } catch (e) {
      this.trouble = (e as Error).message;
      this.next = now + AGAIN;
    }
    this.looking = false;
    this.store.refresh();
  }

  /** If it works, this is the last thing this LODEST4R does. */
  async go() {
    if (!this.host.update || this.share !== null) return;
    if (this.failed) {
      await this.look();
      if (this.trouble || !this.found) return;
    }
    this.share = 0;
    this.trouble = "";
    this.store.refresh();
    try {
      // What was just typed has to be on the disk first.
      await this.store.settled();
      await this.host.update.go((share) => { this.share = share; this.store.refresh(); });
    } catch (e) { this.trouble = (e as Error).message; this.failed = true; }
    this.share = null;
    this.store.refresh();
  }

  leave() { this.later = true; this.trouble = ""; this.store.refresh(); }
}
