import type { Store } from "../host";
import type { AppState, Clash } from "../types";
import type { Came } from "./account";
import { callIt, keysOf, random, readPaper, toBytes, toText, writePaper, type Keys } from "./locks";
import { merge, oddOf, valuesOf, type Merged, type Note } from "./merge";
import { accountPiece, clashPiece, join, readOf, same, split, type Shelf, type Values } from "./pieces";
import { leave, Line, ServerNo, SignedOut, type Session, type Way } from "./server";

// Keeps this device and the account in step. It asks what is new, brings both together and sends what is new here.
// What is saved on the device comes first: it is always complete, and everything works the same while nobody answers.

/** Who is signed in on this device. On a PC the key itself is kept too, locked by Windows, because a PC hands out codes for phones. */
export interface Kept { name: string; session: Session; data?: string; keys?: Keys }
/** What an account needs from where it runs. */
export interface Ground {
  way: Way;
  /** Locks it away, or forgets it. */
  keep(it: Kept | null): Promise<void>;
  kept(): Promise<Kept | null>;
  /** What was agreed on last, by paper. Nothing forgets it. */
  note(of: string, text: string | null): Promise<void>;
  notes(): Promise<Record<string, string>>;
}

/** Goes up when an older LODEST4R would damage what a newer one writes. */
const FORM = 1;
const SECOND = 1000, MINUTE = 60 * SECOND;
/** Waits for the end of typing, but not forever. */
const SETTLED = 4 * SECOND, AT_LATEST = 20 * SECOND;
const OTHER_ANSWERS = 200;

/** The one note that isn't about a paper. `mark` belongs to the account's key, `sign` stands in what is saved as well. */
interface Me { mark: string; sign: string; /** When something was changed here that the account doesn't know yet. */ touched?: Record<string, number> }
const ME = "me";
interface Wrote extends Note { call: string }
type Changed = { at: number; to?: unknown };

/** Something that isn't the network's fault. Its words are meant for the person. */
class Trouble extends Error {}
function read<T>(text?: string): T | null { try { return text ? (JSON.parse(text) as T) : null; } catch { return null; } }

export class Keeper {
  /** Whose account it is. Empty if nobody is signed in here. */
  name = "";
  /** Why the last try didn't work. */
  trouble = "";
  /** How often in a row nobody answered at all. Once is nothing: a phone that was put away lets go of every line. */
  missed = 0;
  /** Another device signed this one out, or the account is gone. */
  thrownOut = false;
  /** Since when something was changed here that the account never got, because this device was signed out first. */
  unsent = 0;
  /** It is known whether somebody is signed in here. */
  opened = false;
  /** When both were the same last. */
  last = 0;
  busy = false;
  line?: Line;
  private kept?: Kept;
  private keys?: Keys;
  /** Stands in what is saved as well. Where it is missing, nobody knows what was thrown away there. */
  private me: Me = { mark: "", sign: "" };
  private had = new Map<string, Wrote>();
  /** Papers that were thrown away before this device ever saw them, with their numbers. */
  private gone = new Map<string, number>();
  private touched = new Map<string, Changed>();
  /** The state that was looked at last, and when it changed first and last since the account knew everything. */
  private rev = -1;
  private done = -1;
  private first = 0;
  private latest = 0;
  private next = 0;
  private wait = 0;
  private heard = new Set<() => void>();

  /** `every` says how long it may go without asking what is new. */
  constructor(private store: Store, readonly ground: Ground, private shelf: Shelf, private every: () => number = () => MINUTE) {
    store.subscribe(() => {
      if (!this.name || store.state.rev === this.rev) return;
      this.rev = store.state.rev;
      this.latest = Date.now();
      this.first ||= this.latest;
      // While nobody answers, it waits for its turn.
      if (!this.wait) this.next = Math.min(this.latest + SETTLED, this.first + AT_LATEST);
    });
  }
  subscribe(cb: () => void) { this.heard.add(cb); return () => void this.heard.delete(cb); }
  private tell() { for (const h of this.heard) h(); }

  /** Something changed here that the account doesn't know yet. */
  get waiting() { return this.first > 0 || this.touched.size > 0; }
  /** Whether something that belongs in the account is only here, looked at just now. */
  changed(): boolean {
    this.look(split(this.store.state, this.shelf), this.store.state.sync === this.me.sign, this.latest || Date.now());
    return this.touched.size > 0;
  }
  /** The key, for a code that lets a phone in. */
  get data() { return this.kept?.data ? toBytes(this.kept.data) : undefined; }

  /** Goes on where this device stopped. */
  async open() {
    const kept = await this.ground.kept();
    if (kept) await this.begin(kept, kept.keys ?? (await keysOf(toBytes(kept.data!))));
    this.opened = true;
    this.tell();
  }
  /** Signs this device in. With `only`, nobody can read the key out of it again, for a device that hands out no codes. */
  async come({ name, session, data }: Came, only = false) {
    const keys = await keysOf(data), kept: Kept = { name, session, ...(only ? { keys } : { data: toText(data) }) };
    await this.ground.keep(kept);
    await this.begin(kept, keys);
  }
  /** Goes on with another session of the same account, such as after a new password. */
  async renew(session: Session) {
    if (!this.kept || !this.keys) return;
    const old = this.kept.session, kept = { ...this.kept, session };
    await this.ground.keep(kept);
    await this.begin(kept, this.keys);
    await leave(this.ground.way, old);
  }
  private async begin(kept: Kept, keys: Keys) {
    const notes = await this.ground.notes(), me = read<Me>(notes[ME]), mark = await callIt(keys, ME);
    this.had.clear(); this.gone.clear(); this.touched.clear();
    if (me?.mark === mark) {
      // The same account as before goes on where it stopped.
      this.me = me;
      for (const [of, text] of Object.entries(notes)) { const n = of === ME ? null : read<Wrote>(text); if (n) this.had.set(of, n); }
      for (const [k, at] of Object.entries(me.touched ?? {})) this.touched.set(k, { at });
    } else {
      // Another one starts anew. Whatever is on this device stays, and comes together with what the account holds.
      await this.forget();
      this.me = { mark, sign: toText(random(12)) };
      await this.write(ME, this.me);
    }
    const line: Line = new Line(this.ground.way, kept.session, async (session) => {
      if (this.line !== line || !this.kept) return;
      this.kept = { ...this.kept, session };
      await this.ground.keep(this.kept);
    });
    [this.kept, this.keys, this.line, this.name] = [kept, keys, line, kept.name];
    [this.thrownOut, this.unsent, this.trouble, this.missed, this.next, this.wait, this.rev, this.done] = [false, 0, "", 0, 0, 0, this.store.state.rev, -1];
    this.tell();
  }

  /** Signs this device out. What is saved on it stays. With `all`, what it agreed on with the account is forgotten too. */
  async out(all = false) {
    const { kept, thrownOut } = this;
    [this.kept, this.keys, this.line, this.name, this.first, this.latest] = [undefined, undefined, undefined, "", 0, 0];
    await this.ground.keep(null);
    if (all) await this.forget();
    this.touched.clear();
    this.tell();
    if (kept && !thrownOut) await leave(this.ground.way, kept.session);
  }
  private async forget() {
    for (const of of Object.keys(await this.ground.notes())) await this.ground.note(of, null);
    this.had.clear();
    this.last = 0;
    // Logins that were locked for this account can't be opened in another one. Those that this PC itself uses stay.
    await this.store.join((s) => (s.safe || s.settings.keepLogins || s.logins ? { ...s, safe: undefined, logins: s.logins && { ...s.logins, marks: {} }, settings: { ...s.settings, keepLogins: false }, rev: s.rev + 1 } : s));
  }
  private write(of: string, what: unknown) { return this.ground.note(of, JSON.stringify(what)); }
  /** So that a change made without the internet still counts from when it was made. */
  private remember() {
    const touched = Object.fromEntries([...this.touched].map(([k, { at }]) => [k, at]));
    if (!this.touched.size && !this.me.touched) return Promise.resolve();
    this.me = { mark: this.me.mark, sign: this.me.sign, ...(this.touched.size && { touched }) };
    return this.write(ME, this.me);
  }

  /** Called every few seconds. It only does something when it is time. */
  async tick(now = Date.now()) {
    if (!this.name || this.busy) return;
    if (now >= this.next) return this.turn();
    // Nobody answers right now, but it is written down when something was changed.
    if (this.latest && now >= this.latest + SETTLED) {
      this.look(split(this.store.state, this.shelf), this.store.state.sync === this.me.sign, this.latest);
      this.latest = 0;
      await this.remember().catch(() => {});
    }
  }
  /** Brings both together now. */
  async turn(): Promise<void> {
    if (!this.name || this.busy) return;
    this.busy = true;
    this.tell();
    try {
      // Another device may be faster than this one. Then it is done again with what came from there.
      for (let tries = 0; await this.once(); tries++) if (tries > 5) throw new Trouble("Another device keeps changing things. This is tried again in a moment.");
      if (this.store.state.rev === this.done) { this.first = 0; this.latest = 0; this.touched.clear(); await this.remember(); }
      [this.trouble, this.missed, this.wait, this.last] = ["", 0, 0, Date.now()];
      this.next = Date.now() + (this.first ? SETTLED : this.every());
    } catch (e) {
      if (e instanceof SignedOut) { this.unsent = this.changed() ? this.first || Date.now() : 0; this.thrownOut = true; await this.out(); this.trouble = e.message; }
      else if (this.name) {
        const said = e instanceof ServerNo || e instanceof Trouble;
        this.trouble = said ? e.message : "The LODEST4R server can't be reached. Everything stays here until it answers.";
        this.missed = said ? 0 : this.missed + 1;
        this.wait = Math.min(15 * MINUTE, (this.wait || (said ? 15 : 2) * SECOND) * 2);
        this.next = Date.now() + this.wait;
        await this.remember().catch(() => {});
      }
    } finally {
      this.busy = false;
      this.tell();
    }
  }

  /** How everything stood when that day began, in the place of what is here now. From here it goes to the account like anything else that is changed. Logins stay as they are, because an old one only is a dead one. */
  async back(day: string) {
    const { keys, line } = this, papers: Record<string, Values> = {};
    if (!keys || !line) return;
    for (const [call, { version, body }] of Object.entries(await line.door<Record<string, { version: number; body?: string | null }>>("papers_then", { day }))) {
      if (!body) continue;
      const p = await readPaper(keys, call, version, body);
      papers[p.of] = valuesOf(p.pieces);
    }
    const { self } = papers, stays = (k: string) => k.startsWith("safe/") || k === "settings/keepLogins";
    if (!self) throw new Trouble("Nothing was kept for that day.");
    const only = (v: Values, which: (k: string) => boolean) => Object.fromEntries(Object.entries(v).filter(([k]) => which(k)));
    if (!(await this.store.join((s) => ({ ...join(s, { ...papers, self: { ...only(self, (k) => !stays(k)), ...only(split(s, this.shelf).self!, stays) } }, this.shelf), rev: s.rev + 1 })))) throw new Trouble("This device couldn't save it.");
    await this.turn();
  }

  /** What was changed here since both agreed, and when. */
  private look(mine: Record<string, Values>, signed: boolean, at: number) {
    const seen = new Set<string>();
    for (const [of, values] of Object.entries(mine)) {
      const note = signed ? this.had.get(of) : undefined;
      for (const [key, to] of Object.entries(values)) {
        if (note && same(to, note.odd && Object.hasOwn(note.odd, key) ? note.odd[key] : note.pieces[key]?.[1])) continue;
        const k = `${of} ${key}`, was = this.touched.get(k);
        seen.add(k);
        // On a device that is new to the account, nobody knows when something was typed. What the account holds counts then.
        if (!was || (was.to !== undefined && !same(was.to, to))) this.touched.set(k, { at: signed ? at : 0, to });
        else was.to = to;
      }
    }
    for (const k of this.touched.keys()) if (!seen.has(k)) this.touched.delete(k);
  }

  /** Gets what is new in the account, and opens it. */
  private async fetch(keys: Keys, line: Line) {
    const calls = new Map([...this.had].map(([of, n]) => [n.call, of])), fresh = new Map<string, Wrote>();
    const got = await line.door<Record<string, { version: number; body?: string | null }>>("papers_get", { known: Object.fromEntries([...this.had.values()].map((n) => [n.call, n.version])) });
    if ([...calls].some(([call, of]) => !(call in got) || got[call]!.version < this.had.get(of)!.version)) throw new Trouble("The account holds something older than this device saw before. Nothing was changed here. Sign out and in again to bring both together.");
    for (const [call, { version, body }] of Object.entries(got)) {
      const of = calls.get(call);
      if (body === undefined) continue;
      if (body === null) { if (of) fresh.set(of, { call, version, pieces: {} }); else this.gone.set(call, version); continue; }
      const p = await readPaper(keys, call, version, body).catch(() => { throw new Trouble("Something in the account can't be opened. Nothing was changed here."); });
      if (p.form > FORM) throw new Trouble("Another device has a newer LODEST4R. Once the newest one is here too, it goes on.");
      fresh.set(p.of, { call, version, pieces: p.pieces });
    }
    return fresh;
  }

  /** Once there and back. True if it has to be done again. */
  private async once(): Promise<boolean> {
    const keys = this.keys!, line = this.line!, fresh = await this.fetch(keys, line);
    if (!fresh.size && this.store.state.rev === this.done && this.store.state.sync === this.me.sign) return false;

    const merged = new Map<string, Merged>(), now = Date.now();
    let after: Record<string, Values> = {}, rev = -1;
    const saved = await this.store.join((s) => {
      const signed = s.sync === this.me.sign, mine = split(s, this.shelf), papers: Record<string, Values> = {}, clashes: Clash[] = [];
      this.look(mine, signed, this.latest || now);
      const one = (of: string) => {
        const note = signed ? this.had.get(of) : undefined, theirs = (fresh.get(of) ?? this.had.get(of))?.pieces ?? {};
        const m = merge(of, note, theirs, mine[of] ?? {}, (key) => this.touched.get(`${of} ${key}`)?.at ?? now, now);
        merged.set(of, m);
        return m;
      };
      const self = one("self");
      for (const of of new Set([...Object.keys(mine), ...fresh.keys(), ...this.had.keys()])) {
        if (of === "self") continue;
        const [, account] = readOf(of), m = one(of);
        // What belonged to an account that is gone goes with it.
        if (account && !(accountPiece(account) in self.pieces)) { m.news = Object.keys((fresh.get(of) ?? this.had.get(of))?.pieces ?? {}).length > 0; m.pieces = {}; m.clashes = []; }
        clashes.push(...m.clashes);
      }
      for (const c of clashes) self.pieces[clashPiece(c)] = [now, c];
      const answers = Object.entries(self.pieces).filter(([k]) => k.startsWith("clashes/")).sort(([, a], [, b]) => (b[1] as Clash).at - (a[1] as Clash).at);
      for (const [k] of answers.slice(OTHER_ANSWERS)) delete self.pieces[k];
      if (clashes.length) self.news = true;
      for (const [of, m] of merged) { const v = valuesOf(m.pieces); if (!same(v, mine[of] ?? {})) papers[of] = v; }
      const next: AppState = { ...join(s, papers, this.shelf, now), sync: this.me.sign }, quiet = same(next, s);
      after = quiet ? mine : split(next, this.shelf);
      rev = this.rev = quiet ? s.rev : s.rev + 1;
      return quiet ? s : { ...next, rev: s.rev + 1 };
    });
    if (!saved) throw new Trouble("This device couldn't save what came from the account.");

    // Only now, because what is saved here has to be at least as new as what is noted.
    for (const [of, f] of fresh) await this.agree(of, { ...f, odd: oddOf(merged.get(of)!.pieces, after[of] ?? {}) });
    const out: Record<string, { base: number; body: string | null }> = {}, sent = new Map<string, Wrote>();
    for (const [of, { news, pieces }] of merged) {
      const call = this.had.get(of)?.call ?? (await callIt(keys, of)), base = this.had.get(of)?.version ?? this.gone.get(call) ?? 0, empty = !Object.keys(pieces).length;
      if (!news || (empty && !base)) continue;
      out[call] = { base, body: empty ? null : await writePaper(keys, call, base + 1, { of, form: FORM, pieces }) };
      sent.set(of, { call, version: base + 1, pieces, odd: oddOf(pieces, after[of] ?? {}) });
    }
    let late = false;
    if (sent.size) {
      const said = await line.door<Record<string, { version: number; late?: true }>>("papers_put", { papers: out });
      for (const [of, n] of sent) if (said[n.call] && !said[n.call]!.late) await this.agree(of, n); else late = true;
    }
    if (!late) this.done = rev;
    return late;
  }
  private async agree(of: string, n: Wrote) {
    this.had.set(of, n);
    await this.write(of, n);
  }
}
