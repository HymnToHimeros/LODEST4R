import type { Host, Store } from "../core/host";

// The pictures somebody took inside a game, for the evening they were taken on. They stay where the game put them.

/** What the address of such a picture begins with. */
export const PHOTO = "photo:";
export interface Photo { name: string; at: number }

const FRESH = 60_000;

export class Photos {
  private lists = new Map<string, { at: number; since: number; list: Photo[] }>();
  constructor(private store: Store, private host: Host) {}

  /** The pictures from then on, as far as they are known by now. Asks for them once the page needs them. */
  of(packId: string, since: number, now = Date.now()): Photo[] {
    const had = this.lists.get(packId);
    if (this.host.photosOf && (!had || had.since > since || now - had.at > FRESH)) {
      this.lists.set(packId, { at: now, since, list: had?.list ?? [] });
      void this.host.photosOf(packId, since).then((list) => {
        const same = JSON.stringify(list) === JSON.stringify(had?.list ?? []);
        this.lists.set(packId, { at: now, since, list });
        if (!same) this.store.refresh();
      }, () => { /* The game or its folder is gone. */ });
    }
    return this.lists.get(packId)?.list ?? [];
  }
}

/** Those taken while somebody played. The game writes them a moment later. */
export const during = (all: Photo[], from: number, to: number) => all.filter((p) => p.at >= from - 60_000 && p.at <= to + 3 * 60_000);
