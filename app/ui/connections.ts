import type { Host, Store, TopSeen } from "../core/host";
import { comesBack, isHeard, staminaNow, staminaOf, withCaps } from "../core/calc";
import { codesToTry } from "../core/codes";
import { LinkOver, NeedsPerson, OtherAccount, whoIn, WrongSignIn, type Connection, type Job, type LiveWho, type LoginPlan, type Reading, type Theirs } from "../core/connection";
import { sharesIn, STRANGER, surely, uidIn } from "../core/panel";
import type { Watch } from "../core/plays";
import { emptyData, isOn } from "../core/state";
import type { Account, AppState, GamePack } from "../core/types";
import { connectionModule } from "./catalog";
import { listenReport, type Went } from "./listened";

type Find = (id: string) => Connection | undefined;
const loginKey = (account: Account, loginId: string) => `${account.id}_${loginId}`;
/** The Windows side ends its message like this when nothing answered at all. */
const offline = (e: Error) => e.message.endsWith("Are you online?");
const MINUTE = 60_000;
/** The newest pulls can take an hour to show up in a game's own history. */
const LATE = 65 * MINUTE;
interface Past {
  begun?: true;
  /** When it is read again, whatever else happens. */
  due: number[];
  /** Every link that was found so far. A new one means that the person opened the history in the game. */
  seen: Set<string>;
  /** When to look for a new link again, and when the website was asked last. */
  look: number; asked: number;
  /** Whether the link works. "none" if the game never left one, "" as long as nobody knows. */
  link: "" | "good" | "over" | "other" | "none";
  read?: number;
  trouble?: string;
}
const wait = (ms: number) => new Promise<unknown>((r) => setTimeout(r, ms));

/** What is saved from a sign-in, and for whom. */
export interface Slip { pack: GamePack; account: Account; plan: LoginPlan }
/** The name a login is saved under. */
export const keyOf = (s: Pick<Slip, "account" | "plan">) => loginKey(s.account, s.plan.part);
/** A connection that is on, and the account whose sign-in it lives from. */
export interface Use extends Slip { id: string; holder: string; /** Said to be the right one here, although it is another game's. */ agreed?: true }
/** Nothing is wrong. It only has to wait for a moment. */
export class Busy extends Error {}

/** Whatever gets a login without anybody signing in (see logins.ts). */
export interface Renewal {
  /** The login of this one ran out. True once there is a new one in its place. Throws if that could only not be asked right now. */
  back(x: Use): Promise<boolean>;
  /** The login of this one worked just now. */
  good(x: Use): Promise<void>;
  /** Switches these on with what waits for them in the person's account, as far as there is anything. */
  bring(wanted: (Slip & { id: string })[]): Promise<void>;
  /** A saved login was erased. */
  gone(slot: string): Promise<void>;
  /** Whether the server has a copy of the sign-in in this browser. */
  copied(browser: string): boolean;
  /** Nothing lives from the sign-in in this browser any more. */
  left(browser: string): Promise<void>;
  /** Waits until nothing is being replaced or erased. */
  quiet(): Promise<unknown>;
  tick(): Promise<void>;
}
/** An account, and which of its connections are meant. */
export interface Target { pack: GamePack; account: Account; ids: string[] }
/** What is wrong with a connection. `person` means that trying again by itself would not help. */
export interface Trouble { text: string; signIn: boolean; person?: boolean; /** The sign-in belongs to somebody else, so the same one again wouldn't help. */ other?: true }
/** A sign-in that is there already and knows this game too, and who that is in it. */
export interface Lend { holder: string; of: Use[]; who: Theirs }
/** Something about a sign-in that only the person can say. Nothing is ever taken for granted here, because many people have an account of its own for each game. */
export interface Choice {
  pack: GamePack; account: Account; site: string;
  /** Sign-ins that could do for this game too. */
  lends?: Lend[];
  /** Who signed in, where another UID stands here. */
  other?: Theirs[];
}
/** What the game's own screen showed last. */
export interface Shown { at: number; value: number; of: number }
const CLOSED = "The window was closed before you were signed in.", LEFT = "You left it out.";
/** So long a website may still tell an older number than the one that stood on the screen. */
const BEHIND = 10 * MINUTE;

/** Runs the connections a person switched on. It knows no game and no website by name. */
export class Connector {
  /** When each one may run by itself again. */
  private next = new Map<string, number>();
  private busy = new Map<string, Promise<void>>();
  /** What is wrong right now, by account and connection, so the screen can keep showing it. */
  readonly trouble = new Map<string, Trouble>();
  /** What is being switched on right now, by account and connection. Whoever does that also asks it, in the right order. */
  readonly held = new Set<string>();
  /** The connection whose helper is running, and how that is going. */
  listening = "";
  hearing = "";
  /** What came in so far, in numbers. */
  heardSoFar = "";
  /** How the last listening to each game went, and what became of reading its history again. */
  readonly went = new Map<string, Went>();
  /** A sign-in is going on, in a window or in a form. There is never more than one. */
  signingIn = false;
  renewal?: Renewal;
  private store: Store;
  /** The goals each connection last worked with. */
  private goals = new Map<string, string>();
  /** What connections wrote down for their next run, by saved login. */
  private memos = new Map<string, Map<string, string>>();
  /** How often each saved login was replaced since LODEST4R was started. */
  private turns = new Map<string, number>();
  /** When each one last answered while the app was running. */
  private answered = new Map<string, number>();
  private host: Host;
  private find: Find;

  constructor(store: Store, host: Host, find: Find = connectionModule, private pause = wait) {
    this.store = store;
    this.host = host;
    this.find = find;
  }

  /** Another connection of this account that already uses the same saved login. */
  private sharing(state: AppState, pack: GamePack, account: Account, id: string) {
    const part = this.find(id)?.login?.part;
    return pack.connections.some((c) => c.id !== id && isOn(state, account.id, c.id) && part !== undefined && this.find(c.id)?.login?.part === part);
  }

  private mine(pack: GamePack, account: Account, part: string) {
    return pack.connections.filter((c) => isOn(this.store.state, account.id, c.id) && this.find(c.id)?.login?.part === part);
  }

  /** Everything that is switched on and needs a login, in any game. Or only for one website. */
  on(site?: string): Use[] {
    const { state } = this.store;
    return state.accounts.flatMap((account) => (state.packs[account.packId]?.pack.connections ?? []).flatMap(({ id }) => {
      const plan = this.find(id)?.login, pack = state.packs[account.packId]!.pack;
      return plan && (!site || plan.id === site) && isOn(state, account.id, id) ? [{ pack, account, plan, id, holder: state.connections[`${account.id}/${id}`]!.via ?? account.id, ...(state.connections[`${account.id}/${id}`]!.agreed && { agreed: true as const }) }] : [];
    }));
  }
  /** Lives from another account's sign-in, and nobody ever said that this is right. */
  unsure(account: Account, id: string) { const x = this.on().find((x) => x.account.id === account.id && x.id === id); return Boolean(x?.plan.whose && x.holder !== account.id && !x.agreed); }
  /** The person says that it is. */
  agree(account: Account, site: string) { return this.store.do({ do: "agree", accountId: account.id, connectionIds: this.on(site).filter((x) => x.account.id === account.id).map((x) => x.id) }); }
  /** The account whose sign-in this one lives from. One sign-in can serve several games, and the browser it happened in is named after the first. */
  private holder(account: Account, site: string) { return this.on(site).find((x) => x.account.id === account.id)?.holder; }
  /** The browser that holds an account's sign-in. What has the same one lives from the same sign-in. */
  browser(account: Account, id: string) { const site = this.find(id)?.login?.id ?? ""; return `${this.holder(account, site) ?? account.id}_${site}`; }
  /** Everything that lives from the same sign-in as this one, itself included. */
  mates(account: Account, id: string) { const me = this.on().find((x) => x.account.id === account.id && x.id === id); return me ? this.using(me.holder, me.plan.id) : []; }
  using(holder: string, site: string) { return this.on(site).filter((x) => x.holder === holder); }
  /** Tidying up. Files that are still in use go the next time LODEST4R starts, which is no reason for anything else to fail. */
  private async erase(holder: string, site: string) { await this.host.forgetBrowser(`${holder}_${site}`).catch(() => {}); }
  private async eraseUnused(holder: string, site: string) { if (!this.using(holder, site).length) { await this.erase(holder, site); await this.renewal?.left(`${holder}_${site}`); } }
  /** Erases the logins of an account that is gone from here without anybody having pressed it on this PC. `taken` says that another game account has its name now, and what the person's account holds is that one's. */
  async orphaned(pack: GamePack, account: Account, taken: boolean) {
    if (!taken) return this.forgetAll(pack, [account]);
    const logins = pack.connections.flatMap((c) => this.find(c.id)?.login ?? []), slots = new Set(logins.map((l) => loginKey(account, l.part)));
    for (const slot of slots) await this.host.forgetLogin(slot);
    this.replaced(slots);
    for (const site of new Set(logins.map((l) => l.id))) if (!this.using(account.id, site).length) await this.erase(account.id, site);
  }
  /** Forgets a saved login, and whatever was made of it. */
  private async forget(slot: string) { this.memos.delete(slot); await this.host.forgetLogin(slot); await this.renewal?.gone(slot); }
  /** Other logins stand under these names now. What had lost its own is asked again with the next tick. */
  replaced(slots: Iterable<string>) {
    const all = new Set(slots);
    for (const slot of all) { this.memos.delete(slot); this.turns.set(slot, (this.turns.get(slot) ?? 0) + 1); }
    for (const x of this.on()) if (all.has(keyOf(x)) && this.trouble.get(`${x.account.id}/${x.id}`)?.signIn) { this.wrong(x.account, x.id, null); this.next.delete(`${x.account.id}/${x.id}`); }
  }

  /** Who can sign in for this account with a login that has `theirs`, and why not. `clash` says that only the UID that stands here is in the way. */
  private judge(theirs: Theirs[], { pack, account, plan }: Slip): { free: Theirs[]; why?: string; clash?: true } {
    const mine = this.store.state.accounts.filter((a) => a.packId === pack.id), me = mine.find((a) => a.id === account.id) ?? account, game = pack.shortName ?? pack.name;
    const own = [me.uid?.trim(), me.heardAs].filter((x) => x), taken = mine.filter((a) => a.id !== me.id && theirs.some((t) => t.uid === a.uid?.trim()));
    const free = theirs.filter((t) => !taken.some((a) => a.uid!.trim() === t.uid));
    if (!theirs.length) return { free, why: `This ${plan.name} sign-in has no ${game} account.` };
    if (theirs.some((t) => own.includes(t.uid))) return { free };
    if (!free.length) return { free, why: `${theirs.length > 1 ? `All ${game} accounts of this ${plan.name} sign-in are` : `The ${game} account of this ${plan.name} sign-in is`} here already, as ${taken.map((a) => a.name).join(" and ")}.` };
    return own.length ? { free, clash: true, why: `This ${plan.name} sign-in belongs to ${game} UID ${theirs.map((t) => t.uid).join(" and ")}, but ${me.name} has UID ${own[0]} here.` } : { free };
  }
  private async theirs(key: string, { plan }: Slip) { return plan.whose!((a) => this.host.ask(key, a)); }
  /** Why an account can't use the login that was saved under `key`. Nothing if its game is in there. */
  private async unfit(key: string, slip: Slip): Promise<string | undefined> { return slip.plan.whose && this.judge(await this.theirs(key, slip), slip).why; }

  private wrong(account: Account, id: string, what: Trouble | null) {
    if (what) this.trouble.set(`${account.id}/${id}`, what);
    else this.trouble.delete(`${account.id}/${id}`);
    this.store.refresh();
  }

  /** What has to be typed in to switch this on or to sign in anew. Nothing if a website does the asking, or if the login is there already. */
  toType(pack: GamePack, account: Account, id: string) {
    const login = this.find(id)?.login;
    return login?.typed && !this.sharing(this.store.state, pack, account, id) ? login.typed.fields : undefined;
  }

  /** Signs in with what was typed. It is handed on once and kept nowhere. */
  private async typed(pack: GamePack, account: Account, login: LoginPlan, values: Record<string, string>) {
    if (this.signingIn) throw new Error("A sign-in is already going on.");
    this.signingIn = true;
    const key = loginKey(account, login.part);
    this.memos.delete(key);
    try {
      await this.renewal?.quiet();
      login.typed!.read(await this.host.signIn(key, login, values));
      const good = await login.works((a) => this.host.ask(key, a)).catch(() => false);
      if (good) return true;
      // Nothing uses it yet, so it isn't left lying around.
      if (!this.mine(pack, account, login.part).length) await this.host.forgetLogin(key);
      throw new Error(`${login.name} took the login, but gave no way in. Try again later.`);
    } finally {
      this.signingIn = false;
    }
  }

  /** The same for a connection that is on, when its login stopped working. */
  async signInAgain(pack: GamePack, account: Account, id: string, values: Record<string, string>) {
    const login = this.find(id)?.login;
    if (!login?.typed || !isOn(this.store.state, account.id, id)) throw new Error("It is switched off.");
    await this.typed(pack, account, login, values);
    await this.run(pack, account, id);
  }

  /** Switches a connection on. Its warning was accepted before. */
  async connect(account: Account, id: string, via?: string, agreed?: boolean) {
    await this.store.do({ do: "connect", accountId: account.id, connectionId: id, warningAccepted: true, via, agreed });
    this.wrong(account, id, null);
    this.next.delete(`${account.id}/${id}`);
  }

  /** What only the person can say right now. */
  choice: Choice | null = null;
  private said: ((what: string | null) => void) | null = null;
  /** Their answer: the sign-in to use, "" for one of its own (or for "yes, this is the right one"), or nothing at all. */
  choose(what: string | null) { this.said?.(what); }
  private async asked(what: Choice): Promise<string | null> {
    if (this.choice || this.signingIn) throw new Error("A sign-in is already going on.");
    this.choice = what;
    try { return await new Promise<string | null>((done) => { this.said = done; this.store.refresh(); }); } finally { this.choice = this.said = null; this.store.refresh(); }
  }

  /** Every other sign-in on the same website that knows this game too. With `anew` the UID that stands here is in nobody's way. */
  private async lends(slip: Slip, anew: boolean): Promise<Lend[]> {
    const { plan, account } = slip, now = this.holder(account, plan.id), me = this.store.state.accounts.find((a) => a.id === account.id) ?? account, found: Lend[] = [];
    for (const holder of new Set(this.on(plan.id).map((x) => x.holder))) {
      const of = this.using(holder, plan.id), works = of.find((x) => !this.trouble.get(`${x.account.id}/${x.id}`)?.signIn);
      if (holder === now || !works) continue;
      const theirs = await this.theirs(keyOf(works), slip).catch(() => []), { free, why, clash } = this.judge(theirs, slip);
      const who = theirs.find((t) => t.uid === me.uid?.trim() || t.uid === me.heardAs) ?? [...free].sort((a, b) => (b.level ?? 0) - (a.level ?? 0))[0];
      if (who && (!why || (anew && clash))) found.push({ holder, of, who });
    }
    return found;
  }
  /** What to call the browser for a sign-in of this account's own. Other games may still live from the one that has its name. */
  private room(account: Account, site: string) {
    let name = account.id;
    for (let i = 2; this.using(name, site).length; i++) name = `${account.id}-${i}`;
    return name;
  }

  async turnOn(pack: GamePack, account: Account, id: string, values?: Record<string, string>) {
    const c = this.find(id);
    if (!c) throw new Error("This version of LODEST4R doesn't include it.");
    const plan = c.login;
    if (plan && !plan.typed) {
      const why = (await this.signInFor([{ pack, account, ids: [id] }])).get(`${account.id}/${id}`);
      if (why) throw new Error(why);
    } else {
      if (plan && (!this.sharing(this.store.state, pack, account, id) || this.mine(pack, account, plan.part).some((x) => this.trouble.get(`${account.id}/${x.id}`)?.signIn))) await this.typed(pack, account, plan, values ?? {});
      await this.connect(account, id);
    }
    if (c.needs && !isOn(this.store.state, account.id, c.needs)) await this.turnOn(pack, account, c.needs);
    if (c.helper) await this.allow().catch((e: Error) => this.store.say(`It is on, but it can't start by itself yet. ${e.message}`));
    if (c.screen) await this.watchTops();
    // What it lives from comes first.
    if (c.needs) await this.run(pack, account, c.needs).catch(() => {});
  }

  /** One sign-in for accounts that share one already, or for a single one. Switches on everything that is wanted and that the sign-in covers, and gives back why the rest stayed off.
   *  With `anew` a single account leaves the sign-in it has for another one, and may turn out to be somebody else in the game. Until that one works, nothing changes. */
  async signInFor(wanted: Target[], anew = false): Promise<Map<string, string>> {
    const off = new Map<string, string>(), planOf = (id: string) => this.find(id)!.login!;
    const { id: site, name } = planOf(wanted[0]!.ids[0]!);
    // Whoever has this part of the login already needs nobody's help.
    const ready = (t: Target, id: string) => !anew && this.mine(t.pack, t.account, planOf(id).part).some((x) => !this.trouble.get(`${t.account.id}/${x.id}`)?.signIn);
    if (!anew) await this.renewal?.bring(wanted.flatMap((t) => t.ids.filter((id) => !ready(t, id)).map((id) => ({ pack: t.pack, account: t.account, plan: planOf(id), id }))));
    const todo = wanted.filter((t) => t.ids.some((id) => !ready(t, id)));
    const why = new Map<string, string>();
    let holder: string | undefined, saved: Set<string> | null = null, agreed: boolean | undefined, closed = CLOSED;
    /** Who the account turns out to be, if it isn't the one whose UID stands here. */
    let other: Theirs[] | undefined, was: string | undefined;
    if (todo.length) {
      // Everything an account needs, also what was on before, so that nobody is left with two sign-ins.
      const all = (t: Target) => [...t.ids.map(planOf), ...this.on(site).filter((x) => x.account.id === t.account.id).map((x) => x.plan)].map((plan): Slip => ({ ...t, plan }));
      // A browser where somebody is signed in already comes first.
      const lead = todo.find((t) => this.holder(t.account, site)) ?? todo[0]!, first = all(lead).find((s) => !s.plan.runsOut) ?? all(lead)[0]!;
      let from = anew ? undefined : this.holder(lead.account, site);
      if (!from && first.plan.whose) {
        was = await this.called(first);
        // Another game's sign-in may be the right one here too, but only the person knows.
        const lends = await this.lends(first, anew), said = lends.length ? await this.asked({ pack: lead.pack, account: lead.account, site: name, lends }) : "";
        if (said === null) closed = LEFT;
        else if (said) { from = said; agreed = true; }
      }
      if (closed !== LEFT) {
        // A sign-in of its own starts on an empty page, whoever was there before.
        if (!from) { from = this.room(lead.account, site); agreed = true; if (first.plan.whose) await this.erase(from, site); }
        holder = from;
        // Whoever else lives from that browser comes along.
        const others = [...new Map(this.using(from, site).map((x) => [x.account.id, x])).values()].filter((x) => !todo.some((t) => t.account.id === x.account.id)).map((x): Target => ({ ...x, ids: [] }));
        for (let takes = anew, again: Theirs[] | undefined; ; again = undefined) {
          saved = await this.window(from, first.plan, async (key) => {
            const fits: Slip[] = [];
            other = undefined;
            for (const t of [...todo, ...others]) {
              const slip = all(t)[0]!, uid = this.store.state.accounts.find((a) => a.id === t.account.id)?.uid?.trim();
              // Without an answer nobody knows. Whoever signed in for this account is believed then, and the connection itself says what is wrong.
              const theirs = await (slip.plan.whose ? this.theirs(key, slip) : Promise.resolve(null)).catch((e: Error) => e.message);
              const judged = Array.isArray(theirs) ? this.judge(theirs, slip) : undefined;
              let no = judged ? judged.why : theirs && t !== lead ? (theirs as string) : undefined;
              if (t === lead && judged?.clash) { if (takes) no = undefined; else if (todo.length + others.length === 1) again = judged.free; }
              if (t === lead && takes && !no && uid && Array.isArray(theirs) && !theirs.some((x) => x.uid === uid)) other = judged!.free;
              if (no) why.set(t.account.id, no);
              else { why.delete(t.account.id); fits.push(...all(t)); }
            }
            return fits;
          }, { again: !anew && !takes && todo.some((t) => t.ids.some((id) => planOf(id).runsOut && this.trouble.get(`${t.account.id}/${id}`)?.signIn)) });
          // Another UID stands here, which may have come from a wrong sign-in or from a slip while typing.
          if (!again || saved?.size || (await this.asked({ pack: lead.pack, account: lead.account, site: name, other: again })) === null) break;
          takes = true;
        }
        // Somebody else signed in there, which helps nobody here. The next one has to find an empty page.
        if (saved && !saved.size) await this.erase(from, site);
        else if (!saved) await this.eraseUnused(from, site);
      }
    }
    const since = Math.min(...this.on(site).filter((x) => x.account.id === wanted[0]!.account.id).map((x) => this.store.state.connections[`${x.account.id}/${x.id}`]!.warningAcceptedAt ?? Infinity));
    for (const t of wanted) {
      const old = this.holder(t.account, site), moves = Boolean(holder && saved?.size && todo.includes(t) && !why.has(t.account.id));
      const has = (id: string) => moves && saved!.has(loginKey(t.account, planOf(id).part));
      if (moves && old && old !== holder) {
        const before = this.using(old, site).filter((x) => x.account.id === t.account.id);
        // What the server and the other PCs have of it is the old one. A part that didn't come along must not go on with that either.
        for (const slot of new Set(before.map(keyOf))) { await this.renewal?.gone(slot); if (!saved!.has(slot)) await this.forget(slot); }
        for (const x of before) await this.connect(t.account, x.id, holder, agreed);
      }
      for (const id of t.ids) {
        if (has(id)) await this.connect(t.account, id, holder, agreed ?? this.on(site).find((x) => x.account.id === t.account.id && x.holder === holder)?.agreed);
        else if (ready(t, id)) await this.connect(t.account, id, old, this.on(site).find((x) => x.account.id === t.account.id)?.agreed);
        else off.set(`${t.account.id}/${id}`, !saved ? closed : why.get(t.account.id) ?? `${name} didn't hand out the part of the login that this needs. Switch it on by itself and sign in there once more.`);
      }
      if (old && old !== holder && moves) await this.eraseUnused(old, site);
    }
    if (other && saved?.size) {
      const { pack, account } = wanted[0]!;
      // With several of them, the server that is picked here says which one is meant, as with every first sign-in.
      await this.store.do({ do: "otherAccount", accountId: account.id, who: other.length === 1 ? other[0]! : {}, was, ...(since < Infinity && { since }) });
      this.newcomer(pack, account);
    }
    if (holder && saved) this.replaced(saved);
    return off;
  }
  /** What the account with the UID that stands here is called on the website, as far as any sign-in knows it. */
  private async called(slip: Slip): Promise<string | undefined> {
    const uid = this.store.state.accounts.find((a) => a.id === slip.account.id)?.uid?.trim();
    for (const x of uid ? new Map(this.on(slip.plan.id).map((x) => [x.holder, x])).values() : []) { const it = (await this.theirs(keyOf(x), slip).catch(() => [])).find((t) => t.uid === uid); if (it) return it.name; }
    return undefined;
  }
  /** Everything about this account is asked anew, because it is another one in the game now. */
  private newcomer(pack: GamePack, account: Account) {
    for (const { id } of pack.connections) { const key = `${account.id}/${id}`; this.next.delete(key); this.goals.delete(key); this.answered.delete(key); this.trouble.delete(key); }
    for (const x of pack.stamina) this.tops.delete(`${account.id}/${x.id}`);
    this.strangers.delete(pack.id);
    const p = this.pastOf(pack.id);
    [p.link, p.trouble] = ["", undefined];
    p.due.push(Date.now());
  }

  /** Gives an account another sign-in than the one it lives from, and leaves that one to whoever else uses it. True once it is there. */
  async another(pack: GamePack, account: Account, id: string): Promise<boolean> {
    const site = this.find(id)?.login;
    if (!site?.whose) return false;
    const ids = this.on(site.id).filter((x) => x.account.id === account.id).map((x) => x.id), old = this.browser(account, id), game = pack.shortName ?? pack.name;
    if (!ids.length) throw new Error("It is switched off.");
    const copy = this.renewal?.copied(old), off = await this.signInFor([{ pack, account, ids }], true), why = [...off.values()][0];
    if (off.size === ids.length) { if (why === CLOSED || why === LEFT) return false; throw new Error(why); }
    const me = this.store.state.accounts.find((a) => a.id === account.id)!;
    this.store.say(`${game} has the other ${site.name} sign-in now${me.uid ? `, with UID ${me.uid}` : ""}.${copy ? " The daily check-in with this computer off is a switch of its own for it, in Settings under Game logins." : ""}`);
    for (const x of ids) await this.run(pack, me, x).catch(() => { /* What is wrong stands beside it. */ });
    // The rest goes by the number that came along just now.
    void this.tick();
    return true;
  }

  /** Opens the website again, to sign in anew or to change something there. Then everything that uses the login runs again. */
  async openSite(pack: GamePack, account: Account, id: string) {
    const plan = this.find(id)?.login;
    if (!plan) return;
    if (this.trouble.get(`${account.id}/${id}`)?.other) return void (await this.another(pack, account, id));
    const lost = (x: { account: Account; id: string }) => this.trouble.get(`${x.account.id}/${x.id}`)?.signIn ?? false;
    const again = async (all: (Slip & { id: string })[]) => { for (const x of all) await this.run(x.pack, x.account, x.id).catch((e: Error) => this.store.say(`${x.pack.connections.find((c) => c.id === x.id)!.name}: ${e.message}`)); };
    if (lost({ account, id })) {
      // Whatever lived from the same sign-in comes back with one. Whoever has another one is asked for that by itself.
      const all = this.using(this.holder(account, plan.id) ?? account.id, plan.id).filter((x) => lost(x) && !this.trouble.get(`${x.account.id}/${x.id}`)?.other).sort((a, b) => Number(b.account.id === account.id) - Number(a.account.id === account.id));
      const off = await this.signInFor([...new Map(all.map((x) => [x.account.id, x])).values()].map((t): Target => ({ pack: t.pack, account: t.account, ids: all.filter((x) => x.account.id === t.account.id).map((x) => x.id) })));
      const why = off.get(`${account.id}/${id}`);
      if (why && why !== CLOSED) this.store.say(why);
      return again(all.filter((x) => !off.has(`${x.account.id}/${x.id}`)));
    }
    // Opened to change something there. Whoever signs in as somebody else meanwhile doesn't replace what is saved.
    const from = this.holder(account, plan.id) ?? account.id;
    const saved = await this.window(from, plan, async (key) => {
      const no = new Map<string, string | undefined>(), all = this.using(from, plan.id);
      for (const x of all) if (!no.has(x.account.id)) no.set(x.account.id, await this.unfit(key, x).catch((e: Error) => e.message));
      if (no.get(account.id)) this.store.say(no.get(account.id)!);
      return all.filter((x) => !no.get(x.account.id));
    }, { stay: true });
    if (saved?.size) await again(this.using(from, plan.id).filter((x) => (x.account.id === account.id && x.plan.part === plan.part) || lost(x)));
  }

  /**
   * Waits at the website's window until somebody is signed in there, and then saves the login for everything that `rest` names, because one sign-in is enough for all that uses the website.
   * With `stay` the person closes the window. Without it every part of the login has to be there, or the person signs in anew. Gives back what was saved, or nothing if nobody signed in.
   */
  private async window(holder: string, login: LoginPlan, rest: (key: string) => Promise<Slip[]>, how: { stay?: boolean; /** Whoever is signed in there from before is of no use. */ again?: boolean }): Promise<Set<string> | null> {
    if (this.signingIn) throw new Error("A sign-in window is already open. Close it first.");
    this.signingIn = true;
    // What comes in is tried under a name of its own, so that a wrong sign-in never replaces a right one.
    const browser = `${holder}_${login.id}`, key = `${browser}-new`;
    let saved: Set<string> | null = null;
    try {
      await this.renewal?.quiet();
      // If its files are still in use, the page opens as it is, and whoever sees it is told to log out there.
      const empty = () => this.host.forgetBrowser(browser).then(() => true, () => false);
      // The page may still look signed in although this login has run out. Only a new sign-in brings a new one.
      let fresh = Boolean(!how.stay && how.again) && (await empty());
      await this.host.openLogin(browser, login);
      // A saved login that no longer works must not count as signed in, so each one is tried on the website once.
      let tried = false;
      const anew = async () => {
        fresh = true;
        tried = false;
        await this.host.closeLogin();
        await empty();
        await this.host.openLogin(browser, login);
      };
      let looks = 0, silent = 0;
      for (;;) {
        await this.pause(1500);
        const now = await this.host.lookLogin(browser, key, login);
        if (now === "closed") return saved;
        // Nobody was signed in when the window opened, so whoever signs in now brings everything along.
        if (now === "waiting" && looks > 2) fresh = true;
        // Signed in from before, but the website no longer holds everything this needs.
        if (now === "waiting" && ++looks === 20) this.store.say(`Still waiting for the ${login.name} sign-in. If Google turns you away in that window, use your email and password. If you are already signed in there, log out and sign in again.`);
        if (now === "waiting" || (now === "same" && tried)) continue;
        let good: boolean;
        try {
          good = await login.works((a) => this.host.ask(key, a));
          tried = true;
          silent = 0;
        } catch (e) {
          // No answer. Try again in a moment, but don't leave the person guessing for long.
          tried = false;
          if (++silent === 3) this.store.say(`You are signed in, but ${login.name} doesn't answer LODEST4R yet. It keeps trying. ${(e as Error).message}`);
          continue;
        }
        if (!good) saved = null;
        // Whoever was signed in there from before is of no use, so the page opens anew, and nobody has to find out how to log out.
        if (!good && !fresh && (login.runsOut || !how.stay)) { await anew(); continue; }
        if (!good) {
          this.store.say(`${login.name} doesn't accept this sign-in any more. Log out in that window and sign in again.`);
          continue;
        }
        saved = new Set();
        let whole = true;
        for (const [k, s] of new Map((await rest(key)).map((s) => [keyOf(s), s]))) {
          let got = await this.host.lookLogin(browser, k, s.plan).catch(() => "waiting" as const);
          // The parts of a login don't all arrive at the same moment.
          for (let turn = 0; got === "waiting" && !how.stay && turn < 3; turn++) { await this.pause(1500); got = await this.host.lookLogin(browser, k, s.plan).catch(() => "waiting" as const); }
          this.memos.delete(k);
          if (got === "closed") return saved;
          // Without an answer nobody knows, and the connection says so itself if the login is over.
          if (got !== "waiting" && (how.stay || !s.plan.runsOut || (await s.plan.works((a) => this.host.ask(k, a)).catch(() => true)))) saved.add(k);
          else whole = false;
        }
        if (!how.stay && !whole && !fresh) { await anew(); continue; }
        if (!how.stay) {
          await this.host.closeLogin();
          return saved;
        }
      }
    } finally {
      this.signingIn = false;
      await this.host.forgetLogin(key).catch(() => {});
    }
  }

  async turnOff(pack: GamePack, account: Account, id: string) {
    if (this.listening === `${account.id}/${id}`) await this.host.stopHelper();
    const { helper, screen, login } = this.find(id) ?? {};
    const holder = login && this.holder(account, login.id);
    if (login && !this.sharing(this.store.state, pack, account, id)) await this.forget(loginKey(account, login.part));
    if (login && holder && this.using(holder, login.id).length < 2) {
      await this.renewal?.left(`${holder}_${login.id}`);
      await this.host.forgetBrowser(`${holder}_${login.id}`).catch((e: Error) => this.store.say(`The login is erased. ${e.message}`));
    }
    await this.store.do({ do: "disconnect", accountId: account.id, connectionId: id });
    this.wrong(account, id, null);
    if (screen) await this.watchTops();
    if (this.question?.id === id && this.question.account.id === account.id) this.question = null;
    // Without anybody listening to any game, the permission goes too.
    if (helper && !this.listens().length) {
      await this.lookAllowed();
      if (this.allowed !== "no") await this.allow(false).catch((e: Error) => { throw new Error(`It is off, but Windows still has the permission. ${e.message}`); });
    }
  }

  /** Erases every login of a game that is being taken out. */
  async forgetAll(pack: GamePack, accounts: Account[]) {
    const logins = pack.connections.flatMap((c) => this.find(c.id)?.login ?? []), going = new Set(accounts.map((a) => a.id));
    for (const a of accounts) {
      for (const part of new Set(logins.map((l) => l.part))) await this.forget(loginKey(a, part));
      // A browser that other games live from stays.
      for (const site of new Set(logins.map((l) => l.id))) for (const holder of new Set([a.id, this.holder(a, site) ?? a.id])) if (this.using(holder, site).every((x) => going.has(x.account.id))) {
        await this.renewal?.left(`${holder}_${site}`);
        await this.host.forgetBrowser(`${holder}_${site}`);
      }
    }
  }

  /** Saves what a connection found. */
  private async keep(pack: GamePack, account: Account, id: string, got: Reading, live = false) {
    // Switched off while it was asking: the answer no longer counts.
    if (!isOn(this.store.state, account.id, id)) return;
    if (got.server) {
      const name = pack.servers.find((x) => x.id === got.server)?.name ?? got.server;
      await this.store.do({ do: "editAccount", accountId: account.id, name: this.store.state.accounts.find((a) => a.id === account.id)?.name ?? account.name, server: got.server });
      this.store.say(`Your account is on ${name}, so the server was changed to that.`);
    }
    // Two answers of the same place can be compared. A file may be old, so it says nothing about when, and spoils the next comparison.
    const key = `${account.id}/${id}`;
    const from = live ? this.answered.get(key) : undefined;
    if (live) this.answered.set(key, Date.now());
    else for (const k of [...this.answered.keys()]) if (k.startsWith(`${account.id}/`)) this.answered.delete(k);
    const front = await this.host.seen?.().catch(() => undefined);
    const watch: Watch = { from, since: front?.since, last: Math.max(0, ...pack.windowTitles.map((t) => front?.titles[t] ?? 0)) };
    // Something LODEST4R does by itself, such as a check-in, is no sign of anybody playing.
    const own = new Set(pack.connections.map((x) => this.find(x.id)?.untilDone));
    await this.store.do(
      ...(got.who ? [{ do: "importWho" as const, accountId: account.id, who: got.who }] : []),
      // The pulls come before the savings, which have them paid for already.
      ...Object.entries(got.heard ?? {}).map(([banner, pulls]) => ({ do: "hearPulls" as const, accountId: account.id, banner, pulls, watch })),
      ...Object.entries(got.caps ?? {}).map(([staminaId, cap]) => ({ do: "importCap" as const, accountId: account.id, staminaId, cap })),
      ...(got.stamina ?? []).map((r) => ({ do: "importStamina" as const, accountId: account.id, ...r, watch })),
      ...Object.entries(got.pulls ?? {}).map(([banner, records]) => ({ do: "importPulls" as const, accountId: account.id, banner, records, watch })),
      ...Object.entries(got.counts ?? {}).map(([key, found]) => ({ do: "importCount" as const, accountId: account.id, key, found })),
      ...Object.entries(got.wallet ?? {}).map(([currency, amount]) => ({ do: "importWallet" as const, accountId: account.id, currency, amount })),
      ...(got.found?.length ? [{ do: "map" as const, accountId: account.id, change: { map: "saw" as const, ids: got.found } }] : []),
      ...(got.earned && Object.keys(got.earned).length ? [{ do: "importEarned" as const, accountId: account.id, months: got.earned }] : []),
      ...(got.about ? [{ do: "importAbout" as const, accountId: account.id, about: got.about, some: got.some, watch }] : []),
      ...(got.played ? [{ do: "importPlayed" as const, accountId: account.id, ...got.played, watch }] : []),
      ...(got.back ?? []).map((r) => ({ do: "importBack" as const, accountId: account.id, ...r, watch })),
      ...(got.done ?? []).map((r) => ({ do: "importDone" as const, accountId: account.id, by: id, ...r, ...(!own.has(r.itemId) && { watch }) })),
    );
  }

  /** What the app needs to know to draw a connection's buttons, and to switch on many at once. */
  kind(id: string) {
    const c = this.find(id), { login } = c ?? {};
    return {
      known: Boolean(c), site: login?.name, login: login?.id, /** One sign-in there can serve several games. */ shared: Boolean(login?.whose), once: login?.once, typed: Boolean(login?.typed),
      file: Boolean(c?.readFile && !c.helper), files: c?.files ?? ".json", bytes: Boolean(c?.bytes), paste: c?.paste, trail: Boolean(c?.trail), helper: c?.helper, screen: Boolean(c?.screen),
      away: c?.away, /** It can get its new logins by itself. */ again: Boolean(login?.again && this.host.renewing), runsOut: Boolean(login?.runsOut), asks: Boolean(c?.run), needs: c?.needs, needsUid: Boolean(c?.needsUid), forCodes: Boolean(c?.forCodes),
    };
  }

  async readFile(pack: GamePack, account: Account, id: string, text: string) {
    const c = this.find(id);
    if (!c?.readFile || !isOn(this.store.state, account.id, id)) throw new Error("It is switched off.");
    await this.keep(pack, account, id, await c.readFile(text, this.job(pack, account, c)));
  }

  /** The account whose history is being read right now, and through what. */
  reading = "";
  /** Finds the link to the pull history that the game left on this PC, and reads the history behind it. Gives back how many pulls are new. */
  async readTrail(pack: GamePack, account: Account, id: string, text?: string): Promise<number> {
    const c = this.find(id);
    if (!c?.trail || !isOn(this.store.state, account.id, id)) throw new Error("It is switched off.");
    if (!this.host.findHistory) throw new Error("This only works in the Windows app.");
    if (this.reading) throw new Error("A history is being read already.");
    const count = () => Object.values(this.dataOf(account).pulls).reduce((n, p) => n + p.length, 0);
    const before = count();
    this.reading = `${account.id}/${id}`;
    this.store.refresh();
    const p = this.pastOf(pack.id);
    p.asked = Date.now();
    try {
      await this.readFile(pack, account, id, text ?? await this.host.findHistory(c.trail));
      [p.link, p.read, p.trouble] = ["good", Date.now(), undefined];
      this.wrong(account, id, null);
      return count() - before;
    } catch (e) {
      if (e instanceof LinkOver || e instanceof OtherAccount) [p.link, p.trouble] = [e instanceof LinkOver ? "over" : "other", e.message];
      throw e;
    } finally {
      this.reading = "";
      this.store.refresh();
    }
  }

  /** Something was heard, and only the person can say which account it belongs to. Nothing of it is saved until then. */
  question: { pack: GamePack; account: Account; id: string; uid?: string; name?: string; level?: number; live: unknown; file?: unknown } | null = null;

  /** The account the game is signed in to, or nothing if only the person can tell. */
  private whose(pack: GamePack, account: Account, id: string, who: LiveWho | undefined): Account | undefined {
    const mine = this.store.state.accounts.filter((a) => a.packId === pack.id);
    const now = mine.find((a) => a.id === account.id) ?? account;
    // This game never says it.
    if (!who) return now;
    const uid = who.uid ? String(who.uid) : undefined;
    if (!uid) return mine.length < 2 ? now : undefined;
    const right = mine.find((a) => a.uid?.trim() === uid) ?? mine.find((a) => a.heardAs === uid);
    if (right) return right.id === now.id || isOn(this.store.state, right.id, id) ? right : undefined;
    return now.uid || mine.length > 1 ? undefined : now;
  }

  /** The person says whose account was heard: one that is there, or a new one. What was heard so far is saved then, and listening goes on. */
  async settle(accountId: string | null) {
    const q = this.question, { state } = this.store;
    if (!q) return;
    const c = this.find(q.id);
    let to = state.accounts.find((a) => a.id === accountId);
    if (accountId && !to) return;
    if (!to) {
      const names = state.accounts.filter((a) => a.packId === q.pack.id).map((a) => a.name), name = q.name && !names.includes(q.name) ? q.name : `UID ${q.uid ?? names.length + 1}`;
      to = { id: `${q.pack.id}-${Date.now().toString(36)}`, packId: q.pack.id, name, server: q.account.server, ...(q.uid && { uid: q.uid }), ...(q.level && { level: q.level }) };
      await this.store.do({ do: "addAccount", account: to });
    } else if (q.uid && to.uid?.trim() !== q.uid) {
      // The UID that stands there stays. It is only remembered what the game calls this account, so nobody is asked twice.
      await this.store.do({ do: "editAccount", accountId: to.id, name: to.name, server: to.server, ...(to.uid ? { heardAs: q.uid } : { uid: q.uid }) });
    }
    // The warning for this was accepted already, and the button says that it is listened for.
    if (!isOn(this.store.state, to.id, q.id)) await this.store.do({ do: "connect", accountId: to.id, connectionId: q.id, warningAccepted: true });
    this.answer = { uid: q.uid, accountId: to.id };
    this.question = null;
    this.store.refresh();
    if (c) await this.takeLive(q.pack, to, c, q.live);
    if (c?.readFile && q.file) await this.takeFile(q.pack, to, c, q.file);
    this.store.say(`Saved for ${to.name}.`);
  }
  /** What the person said, for as long as this listening goes on. */
  private answer: { uid?: string; accountId: string } | null = null;
  private saidFor(uid?: string) {
    const a = this.answer;
    return a && a.uid === uid ? this.store.state.accounts.find((x) => x.id === a.accountId) : undefined;
  }

  private async takeLive(pack: GamePack, account: Account, c: Connection, live: unknown) {
    const got = c.readLive?.(live, this.job(pack, account, c)) ?? {};
    await this.keep(pack, account, c.id, got);
    await this.store.do({ do: "heard", accountId: account.id, lost: got.lost });
    this.lookAgain(account, Math.max(got.pulled ?? 0, ...Object.values(got.heard ?? {}).flat().map((p) => p.at), ...(got.lost ?? []).map((p) => p.at)));
  }

  /** The last pull the history was read again for. */
  private lastPull = new Map<string, number>();
  /** Somebody pulled. The game's own history knows best what came out, but only after a while, so it is read soon and once more an hour later. */
  private lookAgain(account: Account, pull: number) {
    if (!pull || (this.lastPull.get(account.id) ?? 0) >= pull) return;
    this.lastPull.set(account.id, pull);
    this.pastOf(account.packId).due.push(pull + 2 * MINUTE, pull + LATE);
  }

  /** What is known about the pull history of each game. */
  private pasts = new Map<string, Past>();
  private pastOf(packId: string) {
    let p = this.pasts.get(packId);
    if (!p) this.pasts.set(packId, (p = { due: [], seen: new Set(), look: 0, asked: 0, link: "" }));
    return p;
  }
  /** How the pull history of a game is doing: when it was read last, and whether the person has to open it in the game for a new link. */
  past(pack: GamePack): Readonly<Pick<Past, "link" | "read" | "trouble">> { return this.pastOf(pack.id); }

  /** Reads the pull history of every game by itself, for as long as the link the game left still works: when LODEST4R opens, when the person opens the
   *  history in the game, now and then while the game runs, when it is closed, and an hour after that, because the newest pulls arrive late there. */
  private async histories(now: number) {
    if (!this.host.findHistory || this.looking) return;
    this.looking = true;
    try { await this.lookAtHistories(now); } finally { this.looking = false; }
  }
  private looking = false;
  /** The same for these games right now, whatever is due. */
  async readPasts(packIds: string[]) {
    const now = Date.now();
    for (const id of packIds) { const p = this.pastOf(id); if (!p.begun) p.due.push(now + LATE); p.begun = true; p.due.push(now); }
    await this.histories(now);
  }
  private async lookAtHistories(now: number) {
    for (const { pack, enabled } of Object.values(this.store.state.packs)) {
      const def = enabled ? pack.connections.find((d) => this.find(d.id)?.trail && this.store.state.accounts.some((a) => a.packId === pack.id && isOn(this.store.state, a.id, d.id))) : undefined;
      if (!def || this.reading) continue;
      const p = this.pastOf(pack.id);
      if (!p.begun) { p.begun = true; p.due.push(now, now + LATE); }
      const due = p.due.some((t) => t <= now), open = this.isOpen(pack);
      if (!due && !(open && now >= p.look)) continue;
      p.look = now + 2 * MINUTE;
      let text: string;
      try { text = await this.host.findHistory!(this.find(def.id)!.trail!, !due); } catch (e) {
        // Between two looks a file may just be busy. Only a real look says that there is nothing.
        if (due) { p.due = p.due.filter((t) => t > now); if (p.link !== "good") { p.link = "none"; p.trouble = (e as Error).message; } this.store.refresh(); }
        continue;
      }
      const lines = text.split("\n"), fresh = lines.some((l) => !p.seen.has(l));
      for (const l of lines) p.seen.add(l);
      p.due = p.due.filter((t) => t > now);
      if (!fresh && (p.link === "over" || p.link === "other" || !(due || now - p.asked >= 10 * MINUTE))) continue;
      const ready = this.store.state.accounts.filter((a) => a.packId === pack.id && isOn(this.store.state, a.id, def.id));
      let account = ready.find((a) => a.id === this.store.state.active[pack.id]) ?? ready[0]!;
      const went = this.went.get(pack.id);
      for (let turn = 0; turn < 2; turn++) {
        try {
          const n = await this.readTrail(pack, account, def.id, text);
          if (went) went.again = "The history was read.";
          if (n) this.store.say(`${n.toLocaleString("en-GB")} new ${pack.pullWords[n === 1 ? 0 : 1]} from the ${pack.shortName ?? pack.name} history.`);
        } catch (e) {
          if (went) went.again = (e as Error).message;
          // The person plays with another account of theirs than the one they look at.
          const right = e instanceof OtherAccount ? ready.find((a) => a.uid?.trim() === e.uid && a.id !== account.id) : undefined;
          if (right && !turn) { account = right; continue; }
          // The website may be down for a moment. The link is still good then.
          if (!(e instanceof LinkOver || e instanceof OtherAccount)) p.due.push(now + (offline(e as Error) ? 5 : 30) * MINUTE);
        }
        break;
      }
    }
  }
  /** What each game's own screen showed last, by account and stamina. */
  private tops = new Map<string, Shown>();
  shown(account: Account, staminaId: string): Shown | undefined { return this.tops.get(`${account.id}/${staminaId}`); }
  /** The stamina whose maximum grows with the account and isn't known yet. Nothing on the screen can be told apart before that. */
  capless(pack: GamePack, account: Account) { const { caps } = this.dataOf(account); return pack.stamina.find((x) => x.grows && !caps[x.id])?.name; }
  /** Games whose screen named another account than any of these. */
  readonly strangers = new Set<string>();
  /** Why Windows can't read the screen, and when that is tried again. */
  blind = "";
  private looksAt = "";
  private again = 0;
  private hears = false;
  private screens(pack: GamePack) {
    const def = pack.connections.find((d) => this.find(d.id)?.screen);
    return { def, ready: def ? this.store.state.accounts.filter((a) => a.packId === pack.id && isOn(this.store.state, a.id, def.id)) : [] };
  }

  /** Tells Windows at which games it may look. It does so itself from then on, and only while one of them is in front. */
  private async watchTops(now = Date.now()) {
    if (!this.host.watchTop || !this.host.onTop) return;
    const titles = Object.values(this.store.state.packs).flatMap(({ pack, enabled }) => (enabled && this.screens(pack).ready.length ? pack.windowTitles : []));
    const wanted = titles.join("\n");
    if (wanted === this.looksAt || (this.blind && wanted && now < this.again)) return;
    if (!this.hears) {
      this.hears = true;
      this.host.onTop((seen) => void this.takeTop(seen), (why) => { [this.blind, this.looksAt, this.again] = [why, "", Date.now() + 60 * MINUTE]; this.store.refresh(); });
    }
    this.looksAt = wanted;
    await this.host.watchTop(titles).catch((e: Error) => { [this.blind, this.looksAt, this.again] = [e.message, "", now + 60 * MINUTE]; });
  }

  /** Something that looks like a stamina stood at the top right of a game. It is this account's only if both readings say so. */
  private async takeTop(seen: TopSeen) {
    const { state } = this.store;
    const pack = Object.values(state.packs).find((p) => p.enabled && p.pack.windowTitles.includes(seen.title))?.pack;
    if (!pack) return;
    const { def, ready } = this.screens(pack), all = state.accounts.filter((a) => a.packId === pack.id);
    const uid = uidIn(seen.foot, all.flatMap((a) => [a.uid?.trim(), a.heardAs].filter((x) => x !== undefined && x !== "") as string[]));
    const named = uid === STRANGER ? ready.filter((a) => !a.uid) : uid ? ready.filter((a) => a.uid?.trim() === uid || a.heardAs === uid) : ready;
    // Two accounts without a number look the same.
    const account = named.find((a) => a.id === state.active[pack.id]) ?? (uid === STRANGER && named.length > 1 ? undefined : named[0]);
    if (this.strangers.has(pack.id) !== (uid === STRANGER && !account)) { if (account) this.strangers.delete(pack.id); else this.strangers.add(pack.id); this.store.refresh(); }
    if (!def || !account) return;
    const d = this.dataOf(account), defs = withCaps(pack.stamina, d.caps), now = Date.now(), { width, height } = seen;
    const stamina = defs.flatMap((x, i) => {
      // One that grows with the account means nothing before its maximum is known.
      if (x.grows && !d.caps[x.id]) return [];
      // LODEST4R's own bar stands in the middle of the top. Its first number is left of that, and the others can reach further to the right.
      const from = i && state.settings.bar ? 0.72 : 0.6;
      const there = surely(sharesIn(seen.words, x.cap, width, height), sharesIn(seen.again, x.cap, width, height)).filter((p) => p.x > from);
      const expected = staminaOf(defs, d.stamina, x.id, now)?.value;
      // Of two different ones, the one LODEST4R expects may be its own.
      const value = (there.find((p) => p.value !== expected) ?? there[0])?.value, mine = d.stamina[x.id];
      if (value === undefined) return [];
      this.tops.set(`${account.id}/${x.id}`, { at: now, value, of: x.cap });
      if (value !== expected) return [{ staminaId: x.id, value, at: now }];
      // Both say the same. The minutes until the next point stay as they are, and a number typed by hand now counts as read.
      return mine?.source === "typed" ? [{ staminaId: x.id, value: mine.value, at: mine.at }] : [];
    });
    this.blind = "";
    if (stamina.length) await this.keep(pack, account, def.id, { stamina }, true);
    else this.store.refresh();
  }

  /** Whether a website still tells what was before the number on the game's own screen: more than there can be by now. */
  private behind(pack: GamePack, account: Account, r: NonNullable<Reading["stamina"]>[number], now = Date.now()) {
    const top = this.shown(account, r.staminaId), def = withCaps(pack.stamina, this.dataOf(account).caps).find((x) => x.id === r.staminaId);
    const at = (e: { value: number; at: number }) => staminaNow(def!, { ...e, source: "imported" }, now)!.value;
    return Boolean(top && def && now - top.at < BEHIND && at(r) > at(top) + 1);
  }

  /** What can be handed on when listening doesn't work as it should. */
  report(pack: GamePack) {
    const w = this.went.get(pack.id);
    return w && listenReport(pack, w);
  }
  private async takeFile(pack: GamePack, account: Account, c: Connection, file: unknown) {
    await this.keep(pack, account, c.id, await c.readFile!(JSON.stringify(file), this.job(pack, account, c)));
    await this.store.do({ do: "heard", accountId: account.id });
  }

  private hear(text: string) {
    if (this.hearing === text) return;
    this.hearing = text;
    this.store.refresh();
  }
  private isOpen = (pack: GamePack) => this.open?.some((t) => pack.windowTitles.includes(t)) ?? false;

  /** Starts a connection's helper and takes over whatever it hears, until the game is closed or the person stops it. True if it understood the account. */
  async listen(pack: GamePack, account: Account, id: string, quietly = false) {
    const c = this.find(id);
    if (!c?.helper || !c.readFile || !isOn(this.store.state, account.id, id)) throw new Error("It is switched off.");
    if (this.listening) throw new Error("It is already listening. Only one game can be listened to at a time.");
    this.listening = `${account.id}/${id}`;
    this.hear("Getting ready. This can take a minute the first time.");
    // What was told the last time says nothing about now.
    this.memos.delete(loginKey(account, c.id));
    this.wrong(account, id, null);
    this.answer = null;
    let files = 0, live = "", heard: unknown, waiting: unknown, there = false, gone = 0, understood = false;
    try {
      await this.host.startHelper(c.helper, quietly);
      for (;;) {
        const look = await this.host.lookHelper(files);
        if (look.state === "off") return understood;
        if (look.state === "failed") throw new Error(look.text);
        if (look.live) heard = look.live;
        const who = whoIn(heard), uid = who?.uid ? String(who.uid) : undefined;
        const right = this.saidFor(uid) ?? this.whose(pack, account, id, who);
        if (look.file) waiting = look.file;
        if (right) {
          if (this.question?.pack.id === pack.id) { this.question = null; this.store.refresh(); }
          if (right.id !== account.id) {
            this.listening = `${right.id}/${id}`;
            account = right;
          }
          const small = JSON.stringify(heard ?? null);
          if (heard && small !== live) {
            live = small;
            await this.takeLive(pack, account, c, heard);
          }
          if (waiting) {
            const file = waiting;
            waiting = undefined;
            understood = true;
            // One list that can't be read is no reason to miss the rest of the session.
            await this.takeFile(pack, account, c, file).then(() => this.wrong(account, id, null), (e: Error) => this.wrong(account, id, { text: `What you own couldn't be saved. ${e.message}`, signIn: false }));
          }
        } else if (heard) {
          const q = this.question;
          this.question = { pack, account, id, uid, ...(who?.name && { name: who.name }), ...(who?.level && { level: who.level }), live: heard, file: waiting };
          if (q?.uid !== uid || !q || q.name !== this.question.name) this.store.refresh();
        }
        if (look.file) files = look.files;
        const on = look.state === "on", n = look.path;
        if (n) this.went.set(pack.id, { again: this.went.get(pack.id)?.again, path: n, at: Date.now(), text: look.text });
        const soFar = n?.understood ? `${n.understood.toLocaleString("en-GB")} messages read${n.holes === null ? "" : n.holes ? `, with ${n.holes.toLocaleString("en-GB")} ${n.holes === 1 ? "gap" : "gaps"}` : " without a gap"}.` : "";
        if (soFar !== this.heardSoFar) { this.heardSoFar = soFar; this.store.refresh(); }
        const game = pack.shortName ?? pack.name;
        this.hear(look.text || (this.question?.pack.id === pack.id ? "Listening. Say whose account this is, and everything it heard is saved." : undefined) || ({ preparing: "Getting ready. This can take a minute the first time.", asking: quietly ? "Starting." : "Windows asks for your permission. Say yes to go on." }[look.state]
          ?? (on ? `Listening. Everything ${game} tells is written down as you play.` : understood || look.file ? "It found part of your account. The rest comes in a moment." : this.isOpen(pack) ? `Listening. Enter the game, and your account comes along.` : `Listening. Start ${game} now and enter the game.`)));
        // The game was there and is closed now. A window that is only being rebuilt comes back at once.
        if (this.isOpen(pack)) [there, gone] = [true, 0];
        else if (there && (++gone > 2 || this.waiting.size)) return understood;
        await this.pause(on ? 3000 : 1000);
      }
    } finally {
      this.listening = this.heardSoFar = "";
      this.hear("");
      await this.host.stopHelper();
      // A game that was started meanwhile is next.
      void this.follow();
    }
  }

  /** Every listening that is switched on, in any game. */
  private listens() {
    const { state } = this.store;
    return Object.values(state.packs).flatMap(({ pack, enabled }) => pack.connections.flatMap((d) => {
      const helper = this.find(d.id)?.helper;
      return enabled && helper && state.accounts.some((a) => a.packId === pack.id && isOn(state, a.id, d.id)) ? [helper] : [];
    }));
  }

  /** Whether games may be listened to without Windows asking. One permission is for all of them. Looked up when it is needed. */
  allowed: "yes" | "no" | "old" = "no";
  async lookAllowed() {
    const is = (await this.host.helperAllowed?.().catch(() => "no" as const)) ?? "no";
    if (this.allowed === is) return;
    this.allowed = is;
    this.store.refresh();
  }
  /** Asks Windows once, so that listening can start by itself from now on. */
  async allow(on = true) {
    if (!this.host.allowHelper) return;
    // Given already, for another game.
    if (on) { await this.lookAllowed(); if (this.allowed === "yes") return; }
    try { await this.host.allowHelper(on); } finally { await this.lookAllowed(); }
  }

  /** The games whose window is there. Missing until Windows said so for the first time. */
  private open?: string[];
  /** Games that were started while another one was being listened to. */
  private waiting = new Set<string>();
  /** Games that were running before LODEST4R was. Their sign-in is over, so there is nothing to understand until they start again. */
  readonly late = new Set<string>();

  /** A game was started or closed. What is switched on for it starts to listen by itself. */
  async opened(titles: string[]) {
    const before = this.open;
    let closed = false;
    this.open = titles;
    for (const { pack, enabled } of Object.values(this.store.state.packs)) {
      const was = before?.some((t) => pack.windowTitles.includes(t)) ?? false;
      if (!this.isOpen(pack)) {
        if (was && enabled) { const now = Date.now(); this.pastOf(pack.id).due.push(now, now + LATE); closed = true; }
        this.waiting.delete(pack.id);
        if (this.late.delete(pack.id)) this.store.refresh();
      } else if (!was && enabled) {
        if (before) this.waiting.add(pack.id);
        else this.late.add(pack.id);
      }
    }
    if (closed) void this.histories(Date.now());
    await this.follow();
  }

  private following = false;
  private async follow(): Promise<void> {
    if (this.listening || this.following) return;
    this.following = true;
    try { await this.nextGame(); } finally { this.following = false; }
  }
  private async nextGame(): Promise<void> {
    for (const packId of [...this.waiting]) {
      this.waiting.delete(packId);
      const pack = this.store.state.packs[packId]?.pack;
      const def = pack?.connections.find((d) => this.find(d.id)?.helper);
      if (!pack || !def) continue;
      const ready = this.store.state.accounts.filter((a) => a.packId === packId && isOn(this.store.state, a.id, def.id));
      const account = ready.find((a) => a.id === this.store.state.active[packId]) ?? ready[0];
      if (!account) continue;
      await this.lookAllowed();
      // Windows must not put a question in front of a game that is just starting.
      if (this.allowed !== "yes") continue;
      await this.listen(pack, account, def.id, true).catch((e: Error) => this.wrong(account, def.id, { text: e.message, signIn: false }));
      return this.nextGame();
    }
  }

  /** Lets the helpers in use fetch their lists, so a game that starts finds them ready. */
  async prepare() {
    for (const { pack } of Object.values(this.store.state.packs)) {
      const helper = pack.connections.flatMap((d) => this.find(d.id)?.helper ?? [])[0];
      const last = helper && (await this.host.lastHelper?.(helper).catch(() => null));
      if (last && !this.went.has(pack.id)) this.went.set(pack.id, { ...last, text: "" });
    }
    const all = this.listens();
    if (!all.length) return;
    await this.lookAllowed();
    // After an update Windows has to allow the new version. That is asked right away, but never in front of a game.
    if (this.allowed === "old" && !this.open?.length) {
      this.store.say("LODEST4R is new, so Windows asks once more whether it may listen. Say yes, and it starts with your games again.");
      await this.allow().catch((e: Error) => this.store.say(`Listening can't start by itself yet. ${e.message}`));
    }
    for (const helper of all) await this.host.readyHelper?.(helper).catch(() => {});
  }

  private dataOf = (account: Account) => this.store.state.data[account.id] ?? emptyData();

  /** What a connection gets to work with. */
  private job(pack: GamePack, account: Account, c: Connection): Job {
    const { pulls, goals = [], about } = this.store.state.data[account.id] ?? {};
    const open = c.login?.open ?? c.open ?? [];
    const slip = loginKey(account, c.login?.part ?? c.id);
    if (!this.memos.has(slip)) this.memos.set(slip, new Map());
    return {
      memo: this.memos.get(slip)!,
      codes: () => codesToTry(this.dataOf(account), Date.now()),
      redeemed: async (code, what) => {
        const on = () => isOn(this.store.state, account.id, c.id);
        // It happened, so it is written down even if the switch was turned meanwhile.
        await this.store.do({ do: "redeemed", accountId: account.id, code, what });
        return on();
      },
      pack, server: account.server, pause: this.pause, goals, owned: about?.owned ?? [], bag: about?.bag, uid: account.uid, live: this.store.state.live?.[pack.id],
      others: this.store.state.accounts.flatMap((a) => (a.packId === pack.id && a.id !== account.id && a.uid?.trim()) || []),
      newest: (b) => pulls?.[b]?.findLast((r) => !isHeard(r))?.[0],
      list: async (name, url, days) => {
        if (!open.includes(new URL(url).host)) throw new Error("This connection may not ask there.");
        return this.host.kept(name, url, days);
      },
      ask: (a) => {
        if (!c.login) return this.host.askOpen(open, a);
        return this.host.ask(loginKey(account, c.login.part), a).catch((e: Error) => {
          // This is how the Windows side ends its message when the saved login is missing or damaged.
          throw e.message.endsWith("Sign in again.") ? new NeedsPerson(e.message, "sign in") : e;
        });
      },
    };
  }

  /** Asks a connection's website now. Whoever asks for it meanwhile waits for the same answer. */
  run(pack: GamePack, old: Account, id: string): Promise<void> {
    const account = this.store.state.accounts.find((a) => a.id === old.id) ?? old, key = `${account.id}/${id}`, going = this.busy.get(key);
    if (going) return going;
    const job = this.fetch(pack, account, id).finally(() => { this.busy.delete(key); this.store.refresh(); });
    this.busy.set(key, job);
    this.store.refresh();
    return job;
  }
  /** Whether it ran since LODEST4R was started. */
  ran(account: Account, id: string) { return this.next.has(`${account.id}/${id}`); }
  isBusy(account: Account, id: string) { return this.busy.has(`${account.id}/${id}`) || this.reading === `${account.id}/${id}`; }

  /** Nothing of somebody else's account may get in here, such as after the right sign-in came in on another PC of theirs. */
  private checkWho(pack: GamePack, account: Account, { name }: LoginPlan, who: Reading["who"]) {
    const me = this.store.state.accounts.find((a) => a.id === account.id), uid = me?.uid?.trim();
    if (who?.uid && uid && who.uid !== uid && who.uid !== me!.heardAs) throw new WrongSignIn(`This ${name} sign-in belongs to ${pack.shortName ?? pack.name} UID ${who.uid}, but ${me!.name} has UID ${uid} here.`);
  }

  /** Asks, and asks once more if the login had run out and a new one came without anybody. */
  private async answerOf(pack: GamePack, account: Account, c: Connection): Promise<Reading> {
    const use = () => this.on(c.login?.id).find((x) => x.id === c.id && x.account.id === account.id);
    const turn = () => this.turns.get(loginKey(account, c.login?.part ?? "")), before = turn();
    const ask = async () => { const got = await c.run!(this.job(pack, account, c)); if (c.login?.whose) this.checkWho(pack, account, c.login, got.who); return got; };
    let got: Reading;
    // Replaced while it was being asked: the answer may still be about somebody else.
    try { got = await ask(); if (c.login?.whose && turn() !== before) got = await ask(); } catch (e) {
      const x = e instanceof NeedsPerson && e.where === "sign in" && c.login ? use() : undefined;
      // It may have been replaced while this one still asked with the old one.
      if (!x || (turn() === before && !(await this.renewal?.back(x)))) throw e;
      got = await ask();
    }
    const x = c.login && this.renewal ? use() : undefined;
    if (x) await this.renewal!.good(x);
    return got;
  }

  private async fetch(pack: GamePack, account: Account, id: string) {
    const key = `${account.id}/${id}`;
    const c = this.find(id);
    if (!c?.run) throw new Error("This version of LODEST4R doesn't include it.");
    this.next.set(key, Date.now() + c.everyMinutes * 60_000);
    const before = Date.now();
    try {
      const got = await this.answerOf(pack, account, c);
      if (got.stamina) got.stamina = got.stamina.filter((r) => !this.behind(pack, account, r));
      await this.keep(pack, account, id, got, true);
      this.wrong(account, id, null);
    } catch (e) {
      const signIn = e instanceof NeedsPerson && e.where === "sign in";
      this.wrong(account, id, { text: (signIn && !(e instanceof WrongSignIn) && c.login?.runsOut) || (e as Error).message, signIn, ...(e instanceof WrongSignIn && { other: true as const }), ...(e instanceof NeedsPerson && { person: true }) });
      // Wait an hour after a hiccup, but only a little while offline. If only the person can fix it, stop asking until they do.
      this.next.set(key, e instanceof NeedsPerson ? Infinity : Date.now() + (e instanceof Busy ? MINUTE : offline(e as Error) ? 300_000 : 3_600_000));
      throw e;
    } finally {
      const fresh = Object.entries(this.dataOf(account).redeemed ?? {}).filter(([, r]) => c.forCodes && r.how === "done" && r.at >= before).map(([code]) => code);
      if (fresh.length) this.store.say(`${fresh.length === 1 ? `The code ${fresh[0]} was` : `${fresh.length} codes were`} redeemed for ${account.name} in ${pack.shortName ?? pack.name}. Look in the game's mail.`);
    }
  }

  /** Somebody just played, so everything about this account is asked again with the next tick. What waits for the person goes on waiting. */
  soon(pack: GamePack, account: Account, now = Date.now()) {
    for (const def of pack.connections) {
      const key = `${account.id}/${def.id}`;
      const at = this.next.get(key);
      // Websites need a few minutes until they know.
      if (at !== undefined && at < Infinity) this.next.set(key, Math.min(at, now + 5 * 60_000));
    }
  }

  /** Switches off what no longer exists, and erases the login that was only for it. */
  private async tidy(pack: GamePack, account: Account) {
    for (const { id } of pack.connections) {
      const old = this.find(id)?.replaces;
      if (!old || !isOn(this.store.state, account.id, old.id)) continue;
      if (old.part) await this.host.forgetLogin(loginKey(account, old.part)).catch(() => {});
      if (!pack.connections.some((c) => isOn(this.store.state, account.id, c.id) && this.find(c.id)?.login?.id === old.browser)) await this.host.forgetBrowser(loginKey(account, old.browser)).catch(() => {});
      await this.store.do({ do: "disconnect", accountId: account.id, connectionId: old.id });
    }
  }

  /** Runs whatever is due. Called again and again while the app is open. */
  async tick(now = Date.now()) {
    await this.renewal?.tick().catch(() => {});
    await this.watchTops(now);
    await this.histories(now);
    const { state } = this.store;
    const missed: { text: string; off: boolean }[] = [];
    for (const { pack, enabled } of Object.values(state.packs)) {
      if (!enabled) continue;
      for (const account of state.accounts.filter((a) => a.packId === pack.id)) {
        await this.tidy(pack, account);
        for (const def of pack.connections) {
          const c = this.find(def.id);
          const key = `${account.id}/${def.id}`;
          if (!c?.run || !isOn(state, account.id, def.id) || this.held.has(key)) continue;
          // Without the account's number there is nothing to ask yet. As soon as it is known, it is asked at once.
          const uid = state.accounts.find((a) => a.id === account.id)?.uid;
          if (c.needsUid && !uid) continue;
          const goals = c.forGoals ? JSON.stringify(state.data[account.id]?.goals ?? []) : c.forCodes ? codesToTry(this.dataOf(account), now).join() : c.needsUid ? uid : "";
          const changed = goals && this.goals.get(key) !== goals && !this.trouble.get(key)?.signIn;
          if (goals) this.goals.set(key, goals);
          if (!changed && (this.next.get(key) ?? 0) > now) continue;
          const item = pack.checklist.find((x) => x.id === c.untilDone);
          const at = item && state.data[account.id]?.checks[item.id];
          const offset = (pack.servers.find((s) => s.id === account.server) ?? pack.servers[0]!).utcOffset;
          if (item && at !== undefined && comesBack(item, pack.resets, offset, at) > now) continue;
          await this.run(pack, account, def.id).catch((e: Error) => missed.push({ text: `${def.name} for ${account.name}: ${e.message}`, off: offline(e) }));
        }
      }
    }
    // Without internet everything fails at once, and that is one thing to say.
    const other = missed.filter((m) => !m.off);
    if (other.length) this.store.say(other.length === 1 ? other[0]!.text : `${other.length} connections couldn't update. The Connections page says why.`);
    else if (missed.length === 1) this.store.say(missed[0]!.text);
    else if (missed.length) this.store.say("Nothing could be reached. If you are offline, everything you typed still counts on, and LODEST4R tries again in a few minutes.");
  }
}
