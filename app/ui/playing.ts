import type { Host, Store } from "../core/host";
import { activeAccount } from "../core/state";
import type { Connector } from "./connections";

// Notices that somebody plays, only from which window is in front, and tells the journal how long.

const SAVE = 5 * 60_000;
/** Out of sight for so long means the game was left. */
const LEFT = 3 * 60_000;
/** A gap longer than this was a sleeping computer, not a game. */
const MOST = 90_000;

export class Playing {
  private looked = 0;
  private open = new Map<string, { from: number; to: number; ms: number; saved: number }>();

  constructor(private store: Store, private host: Host, private connector: Pick<Connector, "soon">) {}

  async tick(now = Date.now()) {
    const seen = await this.host.seen?.().catch(() => undefined);
    const before = this.looked;
    this.looked = now;
    if (!seen || !before) return;
    for (const { pack, enabled } of Object.values(this.store.state.packs)) {
      if (!enabled) continue;
      const last = Math.max(0, ...pack.windowTitles.map((t) => seen.titles[t] ?? 0));
      let one = this.open.get(pack.id);
      if (last > before) {
        const more = Math.min(MOST, last - before);
        one ??= { from: last - more, to: last, ms: 0, saved: 0 };
        one.ms += more;
        one.to = last;
        this.open.set(pack.id, one);
      }
      if (!one) continue;
      const left = now - one.to > LEFT;
      // The first minute already counts, so the journal knows what the account looked like before.
      if (one.ms > 0 && (left || !one.saved || now - one.saved > SAVE) && one.ms >= 30_000) {
        const { from, to, ms } = one;
        one.ms = 0;
        one.from = to;
        one.saved = now;
        await this.store.do({ do: "played", packId: pack.id, from, to, minutes: Math.round(ms / 6000) / 10 });
      }
      if (left) {
        this.open.delete(pack.id);
        const account = activeAccount(this.store.state, pack.id);
        // Whatever can be read about this account is read again now, because something will have changed.
        if (one.saved && account) this.connector.soon(pack, account, now);
      }
    }
    await this.store.do({ do: "settleJournal" });
  }
}
