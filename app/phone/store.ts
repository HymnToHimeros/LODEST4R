import { Store, type Host } from "../core/host";
import { act, readState, type Action } from "../core/state";

/** The state as the PC last told it. Whatever is pressed shows at once, and the PC does it. */
export class FarStore extends Store {
  private going = 0;
  private least = 0;
  private late?: { state: unknown; made: number };

  constructor(host: Host, private send: (actions: Action[]) => Promise<number>) { super(host); }

  /** News from the PC. While something is on its way there, older news would take it back for a moment. */
  show(state: unknown, made: number) {
    if (this.going) { this.late = { state, made }; return; }
    if (made < this.least) return;
    this.least = made;
    const next = readState(JSON.stringify(state));
    if (!next) return;
    this.state = next;
    this.tell();
  }

  override async do(...actions: Action[]) {
    const before = this.state;
    try {
      const next = actions.reduce((s, a) => act(s, a, Date.now()), before);
      if (next !== before) { this.state = next; this.tell(); }
    } catch { /* The PC says what is wrong with it. */ }
    this.going++;
    try { this.least = Math.max(this.least, await this.send(actions)); } catch (e) {
      // It didn't happen, so it must not look as if it did.
      if (this.going === 1 && !this.late) this.state = before;
      this.say(`That wasn't saved. ${e instanceof Error ? e.message : String(e)}`);
    } finally {
      this.going--;
      const { late } = this;
      if (!this.going && late) { this.late = undefined; this.show(late.state, late.made); }
    }
  }
}
