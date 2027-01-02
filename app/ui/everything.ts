import type { Host, Store } from "../core/host";
import { isOn, type Action } from "../core/state";
import type { Account, ConnectionDef, GamePack, Risk } from "../core/types";
import type { Connector, Target } from "./connections";

// One press that switches on whatever can fill the games by itself. The person signs in once for each website, and the rest happens without them.
// It knows no game and no website by name.

export interface Who { pack: GamePack; account: Account }
export interface Part extends Who { def: ConnectionDef }
/** Where numbers come from. Everything of one kind is switched on together, and asks the person for one thing at most. */
export type Way = "site" | "typed" | "history" | "screen" | "open" | "listen";
export interface Group { /** The website's id, or the way itself. */ id: string; way: Way; site?: string; once?: { does: string; wrong: string }; risk: Risk; parts: Part[] }
/** What only the person can do about a connection. */
export type Fix = "whose" | "sign in" | "type" | "website" | "allow" | "numbers" | "history" | "uid" | "cap";
/** How a connection is doing. "next" and "now" only happen while many are switched on, "you" waits for the person, and "wrong" is tried again by itself. */
export interface Stand { at: "off" | "next" | "now" | "good" | "you" | "wrong"; text?: string; fix?: Fix }
/** One thing the person can do, and everything that it helps. */
export interface Wait { key: string; fix: Fix; site?: string; text?: string; /** What the accounts say, where the person typed something else. */ says?: string[]; parts: Part[] }
/** How all of it stands. */
export interface View {
  parts: (Part & { stand: Stand; on: boolean })[];
  on: number;
  waits: Wait[];
  /** What stayed off although it was wanted, and what is tried again by itself, sorted by why. */
  apart: { text: string; parts: Part[] }[];
  wrong: { text: string; parts: Part[] }[];
}
/** What is asked of the person right now. */
export type Asks =
  | { way: "site"; site: string; parts: Part[] }
  | { way: "typed"; site: string; part: Part; fields: { name: string; label: string; secret?: true }[]; /** Why the last try didn't work. */ wrong?: string; sending?: true }
  | { way: "listen"; parts: Part[] };

const RISKS: Risk[] = ["low", "medium", "high"];
/** What helps most comes first. */
const FIRST: Fix[] = ["whose", "sign in", "type", "allow", "website", "numbers", "history", "cap", "uid"];
/** What needs nobody comes first here, and what the person is most careful with comes last. */
const ORDER: Way[] = ["site", "history", "screen", "open", "typed", "listen"];
const keyOf = (p: Part) => `${p.account.id}/${p.def.id}`;
const byAccount = (parts: Part[]): Target[] => [...new Map(parts.map((p) => [p.account.id, p])).values()].map(({ pack, account }) => ({ pack, account, ids: parts.filter((p) => p.account.id === account.id).map((p) => p.def.id) }));

export class Everything {
  going = false;
  asks: Asks | null = null;
  /** How many times the person is asked for something in all, and which of them it is now. */
  steps = 0;
  step = 0;
  /** How many pages show right now how it is going. */
  watched = 0;
  /** Why something stayed off, by account and connection. */
  readonly stayed = new Map<string, string>();
  /** What is still to come. */
  private todo = new Set<string>();
  private answer: ((values: Record<string, string> | null) => void) | null = null;
  private connector: Connector;
  private store: Store;
  private host: Host;

  constructor(connector: Connector, store: Store, host: Host) {
    this.connector = connector;
    this.store = store;
    this.host = host;
  }

  /** Every connection of these games that this version of LODEST4R knows. */
  private parts(of: Who[]): Part[] {
    return of.flatMap(({ pack, account: old }) => {
      // The account may have got its number since somebody asked.
      const account = this.store.state.accounts.find((a) => a.id === old.id) ?? old;
      return pack.connections.filter((def) => this.connector.kind(def.id).known).map((def) => ({ pack, account, def }));
    });
  }

  /** What is off in these games, sorted by where it comes from. */
  ways(of: Who[], only?: Way[]): Group[] {
    const groups = new Map<string, Group>();
    for (const { pack, account, def } of this.parts(of)) {
      const k = this.connector.kind(def.id);
      if (isOn(this.store.state, account.id, def.id)) continue;
      const way: Way = k.typed ? "typed" : k.login ? "site" : k.helper ? "listen" : k.trail ? "history" : k.screen ? "screen" : "open";
      if (only && !only.includes(way)) continue;
      const id = k.login ?? way, g = groups.get(id) ?? { id, way, site: k.site, once: k.once, risk: "low", parts: [] };
      g.parts.push({ pack, account, def });
      if (RISKS.indexOf(def.risk) > RISKS.indexOf(g.risk)) g.risk = def.risk;
      groups.set(id, g);
    }
    return [...groups.values()].sort((a, b) => ORDER.indexOf(a.way) - ORDER.indexOf(b.way));
  }

  /** Switches these on, one thing at a time for the person and everything else beside it. Gives back how many came on. */
  async start(groups: Group[]): Promise<number> {
    const all = groups.flatMap((g) => g.parts);
    if (this.going || !all.length) return 0;
    this.going = true;
    for (const p of all) {
      this.todo.add(keyOf(p));
      this.stayed.delete(keyOf(p));
      this.connector.held.add(keyOf(p));
    }
    this.store.refresh();
    const of = (...ways: Way[]) => groups.filter((g) => ways.includes(g.way));
    const lanes: Promise<void>[] = [];
    try {
      const easy = of("screen", "open", "history").flatMap((g) => g.parts);
      for (const p of easy) await this.on(p);
      const past = of("history").flatMap((g) => g.parts);
      if (past.length) lanes.push(this.connector.readPasts([...new Set(past.map((p) => p.pack.id))]).finally(() => past.forEach((p) => this.ready(p))));
      // Each game's lists on their own, so that a slow website holds up nobody else.
      for (const { account } of byAccount(easy)) lanes.push(this.fill(easy.filter((p) => p.account.id === account.id && !past.includes(p))));

      // Each game is asked for its own sign-in, by its name. Only those that share one already need it once.
      const sites = of("site").flatMap((g) => { const all = new Map<string, Part[]>(); for (const p of g.parts) { const k = this.connector.browser(p.account, p.def.id); all.set(k, [...(all.get(k) ?? []), p]); } return [...all.values()]; });
      const forms = of("typed").flatMap((g) => g.parts), ears = of("listen").flatMap((g) => g.parts);
      this.steps = sites.length + forms.length + (ears.length ? 1 : 0);
      for (const parts of sites) {
        this.ask({ way: "site", site: this.connector.kind(parts[0]!.def.id).site!, parts });
        const off = await this.connector.signInFor(byAccount(parts)).catch((e: Error) => new Map(parts.map((p) => [keyOf(p), e.message])));
        for (const p of parts) if (off.has(keyOf(p))) this.stay(p, off.get(keyOf(p))!);
        lanes.push(this.fill(parts.filter((p) => !off.has(keyOf(p)))));
      }
      for (const p of forms) {
        const ask = { way: "typed" as const, site: this.connector.kind(p.def.id).site!, part: p, fields: this.connector.toType(p.pack, p.account, p.def.id) ?? [] };
        this.ask(ask);
        for (;;) {
          const values = await new Promise<Record<string, string> | null>((done) => { this.answer = done; });
          this.answer = null;
          if (!values) { this.stay(p, "You left it out."); break; }
          this.show({ ...ask, sending: true });
          const wrong = await this.connector.turnOn(p.pack, p.account, p.def.id, values).then(() => "", (e: Error) => e.message);
          if (!wrong) { lanes.push(this.fill([p])); break; }
          this.show({ ...ask, wrong });
        }
      }
      // Windows asks for this in a window of its own, so it never comes while something is being typed.
      if (ears.length) {
        this.ask({ way: "listen", parts: ears });
        const why = await this.connector.allow().then(() => (this.connector.allowed === "yes" ? "" : "Windows wasn't told that it may listen."), (e: Error) => e.message);
        for (const p of ears) if (why) this.stay(p, why); else { await this.on(p); this.ready(p); }
      }
      this.show(null);
      await Promise.all(lanes);
      // These go by the account's number, which may have come along just now.
      for (const p of all) if (this.todo.has(keyOf(p))) await this.fetch(p);
    } finally {
      for (const p of all) { this.todo.delete(keyOf(p)); this.connector.held.delete(keyOf(p)); }
      this.going = false;
      this.steps = this.step = 0;
      this.show(null);
    }
    return all.filter((p) => isOn(this.store.state, p.account.id, p.def.id)).length;
  }

  /** What was typed into the form. It is handed on once and kept nowhere. */
  typed(values: Record<string, string>) { this.answer?.(values); }
  /** Leaves out what is being asked right now. The rest goes on. */
  async skip() {
    if (this.connector.choice) this.connector.choose(null);
    else if (this.asks?.way === "site") await this.host.closeLogin();
    else this.answer?.(null);
  }

  /** These games with every account in them, also those that nobody is looking at. */
  everybody(of: Who[]): Who[] { return of.flatMap(({ pack }) => this.store.state.accounts.filter((a) => a.packId === pack.id).map((account) => ({ pack, account }))); }

  /** Switches everything off in these games, for every account in them, and erases the logins. */
  async off(of: Who[]) {
    let wrong: Error | undefined;
    for (const { pack, account } of this.everybody(of)) for (const def of pack.connections) if (isOn(this.store.state, account.id, def.id)) await this.connector.turnOff(pack, account, def.id).catch((e: Error) => { wrong ??= e; });
    this.stayed.clear();
    if (wrong) throw wrong;
  }

  private ask(what: Asks) { this.step++; this.show(what); }
  private show(what: Asks | null) { this.asks = what; this.store.refresh(); }
  private ready(p: Part) { this.todo.delete(keyOf(p)); this.store.refresh(); }
  private stay(p: Part, why: string) { this.stayed.set(keyOf(p), why); this.ready(p); }
  private on(p: Part) { return this.connector.turnOn(p.pack, p.account, p.def.id).catch((e: Error) => this.stay(p, e.message)); }

  /** Fetches what was just switched on, one after another. Redeeming takes a while for each code, so it waits for the rest. */
  private async fill(parts: Part[]) {
    const late = (p: Part) => Number(this.connector.kind(p.def.id).forCodes);
    for (const p of [...parts].sort((a, b) => late(a) - late(b))) if (!this.connector.kind(p.def.id).needsUid) await this.fetch(p);
  }
  private async fetch(p: Part) {
    const { connector } = this, { needs, asks, needsUid } = connector.kind(p.def.id), now = () => this.store.state.accounts.find((a) => a.id === p.account.id) ?? p.account;
    if (isOn(this.store.state, p.account.id, p.def.id)) {
      if (needs) {
        if (!isOn(this.store.state, p.account.id, needs)) await connector.turnOn(p.pack, now(), needs).catch(() => {});
        if (!connector.ran(p.account, needs) || connector.isBusy(p.account, needs)) await connector.run(p.pack, now(), needs).catch(() => {});
      }
      // What goes wrong stands beside the connection, and is tried again by itself.
      if (asks && (!needsUid || now().uid)) await connector.run(p.pack, now(), p.def.id).catch(() => {});
    }
    this.ready(p);
  }

  /** How a connection is doing, in words where there is something to say. */
  stand({ pack, account, def }: Part): Stand {
    const key = `${account.id}/${def.id}`, { state } = this.store, { connector } = this, k = connector.kind(def.id), game = pack.shortName ?? pack.name;
    if (!isOn(state, account.id, def.id)) return this.todo.has(key) ? { at: "next" } : { at: "off", text: this.stayed.get(key) };
    if (connector.isBusy(account, def.id)) return { at: "now" };
    const wrong = connector.trouble.get(key);
    if (wrong) return { text: wrong.text, ...(wrong.signIn ? { at: "you", fix: k.typed ? "type" : "sign in" } : wrong.person ? { at: "you", fix: "website" } : { at: "wrong" }) };
    if (this.todo.has(key)) return { at: "next" };
    if (k.helper && connector.allowed !== "yes") return { at: "you", fix: "allow", text: "Windows has to allow it once." };
    if (k.screen && connector.blind) return { at: "wrong", text: `The screen can't be read here. ${connector.blind}` };
    const grows = k.screen && connector.capless(pack, account);
    if (grows) return { at: "you", fix: "cap", text: `Your highest ${grows} grows with your account, so it has to be known first.` };
    const past = k.trail ? connector.past(pack) : undefined;
    if (past?.link === "other") return { at: "you", fix: "history", text: past.trouble };
    // What was read once stays, so a link that ran out is no reason to send anybody anywhere.
    if (past && (past.link === "none" || past.link === "over") && !Object.values(state.data[account.id]?.pulls ?? {}).some((p) => p.length)) return { at: "you", fix: "history", text: `Open the ${pack.pullWords[0]} history in ${game} once. LODEST4R notices and reads it.` };
    if (k.needsUid && !account.uid) return { at: "you", fix: "uid", text: "It needs your UID." };
    return { at: "good" };
  }

  /** What an account says otherwise than the person typed, and what takes it over. Nothing typed is replaced before they say so. */
  private differs({ pack, account: { id: accountId } }: Who): { says: string; take: Action }[] {
    const d = this.store.state.data[accountId], game = pack.shortName ?? pack.name, take = "import" as const;
    if (!d) return [];
    return [
      ...pack.stamina.flatMap((x) => { const found = d.pending[x.id]; return found ? [{ says: `${found.value} ${x.name} in ${game}`, take: { do: "settlePending" as const, accountId, staminaId: x.id, take } }] : []; }),
      ...pack.currencies.flatMap((c) => { const found = d.walletPending[c.id]; return found !== undefined ? [{ says: `${found.toLocaleString("en-GB")} ${c.name} in ${game}`, take: { do: "settleWallet" as const, accountId, currency: c.id, take } }] : []; }),
      ...Object.entries(d.countPending).flatMap(([key, { since, sure }]) => {
        const b = pack.banners.find((b) => key.startsWith(`${b.id}/`)), c = b?.counters.find((c) => key === `${b.id}/${c.id}`);
        if (!b) return [];
        // Several banners can count towards a prize of the same name.
        const prize = c && `${c.name}${pack.banners.filter((x) => x.counters.some((y) => y.name === c.name)).length > 1 ? ` on ${b.name}` : ""}`;
        const pulls = `${since.toLocaleString("en-GB")} ${pack.pullWords[since === 1 ? 0 : 1].toLowerCase()}`;
        const says = !c ? `${pulls} on ${b.name}` : since === d.counters[key] && sure !== undefined ? `${sure ? "a" : "no"} guaranteed ${prize} next` : `${pulls} since the last ${prize}`;
        return [{ says: `${says} in ${game}`, take: { do: "settleCounter" as const, accountId, key, take } }];
      }),
    ];
  }
  /** Takes over what these accounts say, where the person typed something else. */
  async settle(of: Who[]) { await this.store.do(...of.flatMap((w) => this.differs(w).map((x) => x.take))); }

  /** How all of it stands in these games. */
  view(of: Who[]): View {
    const parts = this.parts(of).map((p) => ({ ...p, stand: this.stand(p), on: isOn(this.store.state, p.account.id, p.def.id) })), waits = new Map<string, Wait>();
    const unsure = new Set<string>();
    for (const { stand: _1, on, ...p } of parts) {
      const k = this.connector.kind(p.def.id), key = `whose/${p.account.id}/${k.login}`, { other, text } = this.connector.trouble.get(keyOf(p)) ?? {};
      if (!on || !k.shared || !(other || this.connector.unsure(p.account, p.def.id))) continue;
      const w = waits.get(key) ?? { key, fix: "whose" as const, site: k.site, parts: [] };
      w.parts.push(p);
      if (other) w.text = text;
      waits.set(key, w);
      unsure.add(keyOf(p));
    }
    for (const { stand: { at, fix, text }, on: _, ...p } of parts) {
      // Whoever hasn't got the right sign-in yet needs nothing else from it.
      if (at !== "you" || !fix || (unsure.has(keyOf(p)) && (fix === "website" || this.connector.trouble.get(keyOf(p))?.other))) continue;
      const k = this.connector.kind(p.def.id), past = fix === "history" ? this.connector.past(p.pack).link : "";
      // One sign-in, one yes to Windows or one sentence is enough for all that wait for the same.
      const key = [fix, ...(fix === "sign in" ? [this.connector.browser(p.account, p.def.id)] : fix === "website" ? [this.connector.browser(p.account, p.def.id), text] : fix === "allow" || (past && past !== "other") ? [] : [p.account.id])].join("/");
      const w = waits.get(key) ?? { key, fix, site: k.site, text, parts: [] };
      w.parts.push(p);
      waits.set(key, w);
    }
    const other = of.flatMap((w) => { const p = parts.find((p) => p.on && p.account.id === w.account.id), says = p ? this.differs(w).map((x) => x.says) : []; return says.length ? [{ p: p!, says }] : []; });
    if (other.length) waits.set("numbers", { key: "numbers", fix: "numbers", says: other.flatMap((x) => x.says), parts: other.map((x) => x.p) });
    const why = (of: [text: string, p: Part][]) => { const all = new Map<string, Part[]>(); for (const [text, p] of of) all.set(text, [...(all.get(text) ?? []), p]); return [...all].map(([text, parts]) => ({ text, parts })); };
    return {
      parts, on: parts.filter((p) => p.on).length, waits: [...waits.values()].sort((a, b) => FIRST.indexOf(a.fix) - FIRST.indexOf(b.fix)),
      apart: why(parts.flatMap((p) => (p.stand.at === "off" && p.stand.text ? [[p.stand.text, p]] : []))),
      wrong: why(parts.flatMap((p) => (p.stand.at === "wrong" ? [[p.stand.text ?? "", p]] : []))),
    };
  }
}
