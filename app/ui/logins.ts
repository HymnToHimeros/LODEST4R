import type { Again, Ask, LoginPlan, Person } from "../core/connection";
import type { Host, Store } from "../core/host";
import { DOOR } from "../core/live";
import type { Keeper } from "../core/sync/keeper";
import type { AppState, LoginNotes } from "../core/types";
import type { Look } from "./account";
import { Busy, keyOf, type Connector, type Renewal, type Slip, type Use } from "./connections";

// Gets a new login without anybody signing in: with a key that the website gave for it, or out of the person's account, where another PC of theirs left a newer one.
// Every new login is tried beside the old one first, so that nothing that works is ever lost. It knows no game and no website by name, and never sees a login.

const MINUTE = 60_000;
/** How the Windows side calls a key, and a login that is only being tried (app/shell/src/login.rs). */
const KEY = "-again", NEXT = "-next";

/** One sign-in on a website, and everything that lives from it. */
export interface SignIn {
  holder: string;
  /** The browser it happened in, "account_website". */
  browser: string;
  plan: LoginPlan;
  uses: Use[];
  /** Since when it has been getting its new logins by itself. Missing if it doesn't. */
  again?: LoginNotes["again"][string];
  /** What the server can do with a copy of it: the saved login to leave there, and the server's name for the website. */
  away?: { slot: string; site: string };
}

const browserOf = (x: Pick<Use, "holder" | "plan">) => `${x.holder}_${x.plan.id}`;
/** One saved login can serve several connections. */
const slotsOf = (uses: Use[]) => new Map(uses.map((x) => [keyOf(x), x]));
const LETTERS = "abcdefghijklmnopqrstuvwxyz0123456789";
const newName = () => Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => LETTERS[b % LETTERS.length]).join("");

export class Logins implements Renewal {
  private going = new Map<string, Promise<Set<string>>>();
  /** When a key brought nothing last, by browser. */
  private failed = new Map<string, number>();
  /** Logins out of the account that don't work here, by their marks. */
  private dead = new Map<string, string>();

  private erasing: Promise<unknown> = Promise.resolve();

  constructor(private store: Store, private host: Host, private connector: Connector, private keeper?: Keeper) {
    connector.renewal = this;
    if (keeper) keeper.dropped = (before, ids) => { this.erasing = this.erasing.then(() => this.dropped(before, ids)).catch((e: Error) => store.say(`A game account is gone from here, but its login couldn't be erased. ${e.message}`)); };
  }
  /** Game accounts that are gone from here because of another device. Their logins must not stay behind. */
  private async dropped(before: AppState, ids: string[]) {
    for (const id of ids) {
      const account = before.accounts.find((a) => a.id === id), pack = account && before.packs[account.packId]?.pack;
      if (!pack) continue;
      const taken = this.store.state.accounts.some((a) => a.id === id);
      if (taken) for (const k of new Set([...Object.keys(this.notes.again), ...Object.keys(this.notes.marks)])) if (k.startsWith(`${id}_`)) {
        if (this.notes.again[k]) { await this.host.forgetLogin(k + KEY); await this.store.do({ do: "noteLogin", again: [k, null] }); }
        if (this.notes.marks[k]) await this.store.do({ do: "noteLogin", mark: [k, null] });
      }
      await this.connector.orphaned(pack, account, taken);
      // Whatever it lived from together with others goes once nobody needs it any more.
      for (const [k, { via }] of Object.entries(before.connections)) if (via && k.startsWith(`${id}/`)) {
        const site = this.connector.kind(k.slice(k.indexOf("/") + 1)).login;
        if (site && !this.connector.using(via, site).length) { await this.left(`${via}_${site}`); await this.host.forgetBrowser(`${via}_${site}`); }
      }
    }
  }

  private get notes(): LoginNotes { return this.store.state.logins ?? { again: {}, marks: {} }; }
  private markOf(slot: string) { return this.notes.marks[slot] ?? {}; }
  private note(slot: string, change: LoginNotes["marks"][string]) {
    const { safe, given } = { ...this.markOf(slot), ...change };
    return this.store.do({ do: "noteLogin", mark: [slot, safe || given ? { ...(safe && { safe }), ...(given && { given }) } : null] });
  }

  /** Every sign-in that something lives from. */
  signIns(): SignIn[] {
    const all = new Map<string, SignIn>();
    for (const x of this.connector.on()) {
      const browser = browserOf(x), s = all.get(browser) ?? { holder: x.holder, browser, plan: x.plan, uses: [], again: this.notes.again[browser] };
      s.uses.push(x);
      const { away } = this.connector.kind(x.id);
      if (away && (!s.away || this.markOf(keyOf(x)).given)) s.away = { slot: keyOf(x), site: away };
      all.set(browser, s);
    }
    return [...all.values()];
  }

  // ------------------------------------------------------------------ a login ran out

  async back(x: Use): Promise<boolean> {
    const browser = browserOf(x), job = this.going.get(browser) ?? this.anew(x).finally(() => this.going.delete(browser));
    this.going.set(browser, job);
    return (await job).has(keyOf(x));
  }
  quiet() { return Promise.allSettled([...this.going.values(), this.erasing]); }

  /** Gives back the saved logins that were replaced. */
  private async anew(x: Use): Promise<Set<string>> {
    if (this.connector.signingIn) throw new Busy("Somebody is signing in right now, so this waits a moment.");
    const uses = slotsOf(this.connector.using(x.holder, x.plan.id)), got = new Set<string>();
    let silent: Error | undefined;
    for (const [slot, u] of uses) if (await this.take(slot, u).catch((e: Error) => { silent ??= e; return false; })) got.add(slot);
    // Another PC of theirs gave this game a sign-in of its own meanwhile.
    for (const slot of got) { const { via, agreed } = this.store.state.safe?.[slot] ?? {}; if (via && via !== x.holder) await this.moved(slot, x, via, agreed); }
    if (!got.has(keyOf(x))) await this.renew(x, uses, got).catch((e: Error) => { silent ??= e; });
    await this.replaced(got, uses);
    if (silent && !got.has(keyOf(x))) throw silent;
    return got;
  }

  private async moved(slot: string, { holder, plan }: Use, via: string, agreed?: true) {
    for (const u of this.connector.using(holder, plan.id)) if (keyOf(u) === slot) await this.connector.connect(u.account, u.id, via, agreed);
    if (!this.connector.using(holder, plan.id).length) { await this.left(`${holder}_${plan.id}`); await this.host.forgetBrowser(`${holder}_${plan.id}`).catch(() => {}); }
  }
  /** Lets the key bring new logins for everything that lives from this sign-in. */
  private async renew(x: Use, uses: Map<string, Use>, got: Set<string>) {
    const browser = browserOf(x), { again } = x.plan;
    await this.takeKey(browser);
    if (!again || !this.notes.again[browser] || Date.now() - (this.failed.get(browser) ?? 0) < 60 * MINUTE) return;
    const { works, over } = await this.use(browser + KEY, again, uses);
    for (const slot of works) got.add(slot);
    if (works.length) this.failed.delete(browser); else this.failed.set(browser, Date.now());
    // Given up meanwhile? Then nothing is noted.
    const had = this.notes.again[browser];
    if (had && (works.length || over)) await this.store.do({ do: "noteLogin", again: [browser, { at: works.length ? Date.now() : had.at, ...(over && { over }) }] });
  }

  /** Asks for new logins with a key, tries each of them, and puts those that work in the place of the old ones. */
  private async use(key: string, again: Again, uses: Map<string, Use>): Promise<{ works: string[]; /** How many came at all. */ came: number; /** The key no longer counts. */ over?: true }> {
    // The website hands out one kind of login by now, so the first set that the key can fill is the one.
    const cookies = ({ plan }: Use) => plan.cookies.find((set) => set.every((c) => c in again.parts)) ?? [];
    const { answer, slots } = await this.host.renewing!.renew(key, [...uses].map(([slot, x]) => [slot, cookies(x)]), again);
    if (!again.read(answer)) return { works: [], came: 0, over: true };
    const works: string[] = [];
    let silent: Error | undefined;
    for (const slot of slots) if (await this.tried(slot, uses.get(slot)!.plan, false, uses.get(slot)!.account.id).catch((e: Error) => { silent ??= e; return false; })) works.push(slot);
    if (silent && !works.length) throw silent;
    return { works, came: slots.length };
  }

  /** Tries the login that waits beside a saved one. It takes that place if the website accepts it, and is thrown away if not. */
  private async tried(slot: string, plan: LoginPlan, first = false, /** Whose it has to be. Another PC may still hold somebody else's. */ accountId?: string): Promise<boolean> {
    let good = false;
    const ask = (a: Ask) => this.host.ask(slot + NEXT, a), me = this.store.state.accounts.find((a) => a.id === accountId), own = [me?.uid?.trim(), me?.heardAs].filter((x) => x);
    try { good = (await plan.works(ask)) && (!plan.whose || !own.length || (await plan.whose(ask)).some((t) => own.includes(t.uid))); } finally { good = await this.host.renewing!.settle(slot, good, first); }
    return good;
  }

  private async replaced(slots: Iterable<string>, uses: Map<string, Use>) {
    this.connector.replaced(slots);
    for (const slot of slots) await this.good(uses.get(slot)!);
  }

  // ------------------------------------------------------------------ the key

  /** Swaps what the person typed for a key, and tries it at once. What they typed is kept nowhere. `code` asks them for what the website sent by mail, and `here` says whether they still want it. */
  async begin({ plan, holder, browser }: SignIn, typed: Record<string, string>, code: Person["code"], here = () => true) {
    const { renewing } = this.host, { again, name } = plan, key = browser + KEY;
    if (!again || !renewing) throw new Error("This version of LODEST4R can't do that.");
    if (this.connector.signingIn) throw new Error("A sign-in is already going on.");
    this.connector.signingIn = true;
    try {
      await this.quiet();
      const device = this.notes.device ?? newName();
      if (!this.notes.device) await this.store.do({ do: "noteLogin", device });
      await again.begin(typed, { device, code, key: (a) => renewing.swap(key + NEXT, again.hosts, a), open: (a) => this.host.askOpen(again.hosts, a), prove: (p) => renewing.prove(browser, p) });
      if (!here()) throw new Error("It was left out.");
      const uses = slotsOf(this.connector.using(holder, plan.id)), { works, came } = await this.use(key + NEXT, again, uses);
      if (!works.length) throw new Error(came ? `${name} gave a new login, but doesn't accept it. Nothing was changed.` : `That is another ${name} account than the one you are signed in with here. Nothing was changed.`);
      const stays = here();
      if (stays) {
        await renewing.settle(key, true, true);
        this.failed.delete(browser);
        await this.store.do({ do: "noteLogin", again: [browser, { at: Date.now() }] });
      }
      await this.replaced(works, uses);
      if (!stays) throw new Error("It was left out.");
    } finally {
      this.connector.signingIn = false;
      await this.host.forgetLogin(key + NEXT).catch(() => {});
    }
  }
  /** Erases the key. The login itself stays for as long as it lasts. */
  end({ browser }: SignIn) { return this.left(browser); }
  copied(browser: string) { return this.signIns().some((s) => s.browser === browser && s.uses.some((x) => this.markOf(keyOf(x)).given)); }

  async left(browser: string) {
    if (this.notes.again[browser]) {
      await this.host.forgetLogin(browser + KEY);
      await this.store.do({ do: "noteLogin", again: [browser, null] });
    }
    await this.gone(browser + KEY);
  }

  // ------------------------------------------------------------------ logins in the account, for the person's other PCs

  /** Takes a login out of the account if it isn't the one this PC knows. Only with `first` there may be none here yet. */
  private async take(slot: string, { plan, account: { id } }: Slip, first = false): Promise<boolean> {
    const it = this.store.state.safe?.[slot], { account, renewing } = this.host;
    if (!it || !account || !renewing || this.dead.get(slot) === it.mark || (!first && this.markOf(slot).safe === it.mark)) return false;
    const good = await account.open(slot, it.text).then(() => true, () => false) && (await this.tried(slot, plan, first, id));
    if (good) await this.note(slot, { safe: it.mark }); else this.dead.set(slot, it.mark);
    return good;
  }
  /** The key of another PC does the same here. */
  private async takeKey(browser: string) {
    const slot = browser + KEY, it = this.store.state.safe?.[slot], { account, renewing } = this.host, mine = this.notes.again[browser];
    if (!it || !account || !renewing || (mine && !mine.over) || this.dead.get(slot) === it.mark || this.markOf(slot).safe === it.mark) return;
    if (!(await account.open(slot, it.text).then(() => renewing.settle(slot, true, true), () => false))) { this.dead.set(slot, it.mark); return; }
    this.failed.delete(browser);
    await this.note(slot, { safe: it.mark });
    await this.store.do({ do: "noteLogin", again: [browser, { at: it.at }] });
  }

  async bring(wanted: (Slip & { id: string })[]) {
    for (const [slot, x] of new Map(wanted.map((x) => [keyOf(x), x]))) {
      const it = this.store.state.safe?.[slot];
      if (!it || x.plan.alone) continue;
      let good = await this.take(slot, x, true).catch(() => false);
      const { account, renewing } = this.host, use: Use = { ...x, holder: it.via };
      if (!good && account && renewing) {
        // It ran out while it waited there. The key beside it may still bring a new one, and that needs to know whose it was.
        await this.takeKey(browserOf(use)).catch(() => {});
        const there = this.notes.again[browserOf(use)] && (await account.open(slot, it.text).then(() => renewing.settle(slot, true, true), () => false)), got = new Set<string>();
        if (there) await this.renew(use, new Map([[slot, use]]), got).catch(() => {});
        good = got.has(slot);
        if (there && !good) await this.host.forgetLogin(slot);
      }
      if (!good) continue;
      for (const w of wanted) if (keyOf(w) === slot) await this.connector.connect(w.account, w.id, it.via, it.agreed);
      await this.takeKey(browserOf(use)).catch(() => {});
      await this.replaced([slot], new Map([[slot, use]]));
    }
  }

  async good(x: Use) {
    const { account } = this.host, slot = keyOf(x), { given } = this.markOf(slot);
    if (!account || !this.keeper?.name || x.plan.typed || x.plan.alone || !(given || this.mayPut(slot))) return;
    await (async () => {
      if (this.mayPut(slot)) await this.put(x);
      if (given && given !== (await account.shut(slot))?.mark) {
        // Taken back on another device meanwhile? Then it stays away.
        const { logins } = await this.keeper!.line!.door<Look>("account_look"), left = logins.find((l) => l.slot === slot);
        if (left) await this.give(slot, left.site); else await this.note(slot, { given: undefined });
      }
    })().catch(() => {});
  }
  /** Whether the person said on this PC that its logins may go into their account. */
  get kept() { return this.store.state.settings.keepLogins && this.notes.keep === true; }
  /** One that came out of the account goes on being renewed there. */
  private mayPut(slot: string) { return this.kept || (this.store.state.settings.keepLogins && this.markOf(slot).safe !== undefined && this.store.state.safe?.[slot] !== undefined); }
  /** Puts a login into the account, and the key beside it, if either is another one than the last time. */
  private async put(x: Use) {
    const { account } = this.host, browser = browserOf(x);
    for (const slot of [keyOf(x), ...(this.notes.again[browser]?.over === undefined && this.notes.again[browser] ? [browser + KEY] : [])]) {
      const now = await account!.shut(slot), { state } = this.store;
      // Switched off meanwhile?
      if (!now || !this.connector.using(x.holder, x.plan.id).some((u) => u.id === x.id && u.account.id === x.account.id)) continue;
      if (state.safe?.[slot] && this.markOf(slot).safe === now.mark) continue;
      if (state.safe?.[slot]?.mark !== now.mark) await this.store.do({ do: "safeLogin", slot, is: { at: Date.now(), mark: now.mark, text: now.text, via: x.holder, ...(x.agreed && { agreed: true }) } });
      await this.note(slot, { safe: now.mark });
    }
  }

  /** Puts every login that works into the account, or takes all of them out again. */
  async keepAll(on: boolean) {
    await this.store.do({ do: "settings", change: { keepLogins: on } });
    if (!on) return;
    await this.store.do({ do: "noteLogin", keep: true });
    try {
      for (const { plan, uses } of this.signIns()) if (!plan.typed && !plan.alone) for (const x of slotsOf(uses).values()) if (!this.connector.trouble.get(`${x.account.id}/${x.id}`)?.signIn) await this.put(x);
    } catch (e) {
      await this.store.do({ do: "settings", change: { keepLogins: false } });
      throw e;
    }
  }

  // ------------------------------------------------------------------ a copy on the server, which checks in while this PC is off

  async leave({ away }: SignIn) { if (away) await this.give(away.slot, away.site); }
  private async give(slot: string, site: string) {
    const { account } = this.host, line = this.keeper?.line;
    if (!account || !line) throw new Error("Sign in to your LODEST4R account first.");
    const now = await account.shut(slot), { status, text } = await account.give(slot, site, { apikey: DOOR, authorization: `Bearer ${await line.pass()}` });
    if (status < 200 || status >= 300) throw new Error((JSON.parse(text || "{}") as { message?: string }).message ?? "The LODEST4R server doesn't answer properly right now.");
    await this.note(slot, { given: now?.mark });
  }
  async takeBack(slot: string) {
    const line = this.keeper?.line;
    if (!line) throw new Error("Sign in to your LODEST4R account first.");
    await line.door("login_take", { slot });
    await this.note(slot, { given: undefined });
  }

  async gone(slot: string) {
    if (this.store.state.safe?.[slot]) await this.store.do({ do: "safeLogin", slot, is: null });
    if (!this.notes.marks[slot]) return;
    await this.note(slot, { safe: undefined });
    if (!this.markOf(slot).given) return;
    // One copy does for every game of the sign-in, so another saved login of it goes on with that.
    const left = this.signIns().find((s) => s.uses.some((x) => keyOf(x) === slot))?.uses.find((x) => keyOf(x) !== slot && this.connector.kind(x.id).away);
    if (left) await this.give(keyOf(left), this.connector.kind(left.id).away!).catch(() => {});
    // If the server doesn't answer now, `tick` tries it again until it does.
    await this.takeBack(slot).catch(() => {});
  }

  async tick() {
    const all = this.signIns(), here = new Set(all.flatMap((s) => s.uses.map(keyOf)));
    for (const [slot, { given }] of Object.entries(this.notes.marks)) if (given && !here.has(slot)) await this.takeBack(slot).catch(() => {});
    for (const s of all) {
      const had = this.notes.again[s.browser];
      await this.takeKey(s.browser).catch(() => {});
      // What waits for the person here may have got a new login on another PC of theirs.
      for (const x of s.uses) {
        const slot = keyOf(x), it = this.store.state.safe?.[slot], newer = it && it.mark !== this.markOf(slot).safe && it.mark !== this.dead.get(slot);
        if (this.connector.trouble.get(`${x.account.id}/${x.id}`)?.signIn && (newer || this.notes.again[s.browser] !== had)) await this.back(x).catch(() => {});
      }
    }
  }
}
