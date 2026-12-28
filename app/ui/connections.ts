import type { Host, Store } from "../core/host";
import { comesBack } from "../core/calc";
import { codesToTry } from "../core/codes";
import { NeedsPerson, type Connection, type Job, type LoginPlan, type Reading } from "../core/connection";
import type { Watch } from "../core/plays";
import { emptyData, isOn } from "../core/state";
import type { Account, AppState, GamePack } from "../core/types";
import { connectionModule } from "./catalog";

type Find = (id: string) => Connection | undefined;
const loginKey = (account: Account, loginId: string) => `${account.id}_${loginId}`;
/** The Windows side ends its message like this when nothing answered at all. */
const offline = (e: Error) => e.message.endsWith("Are you online?");
const wait = (ms: number) => new Promise<unknown>((r) => setTimeout(r, ms));

/** Runs the connections a person switched on. It knows no game and no website by name. */
export class Connector {
  /** When each one may run by itself again. */
  private next = new Map<string, number>();
  private busy = new Set<string>();
  /** What is wrong right now, by account and connection, so the screen can keep showing it. */
  readonly trouble = new Map<string, { text: string; signIn: boolean }>();
  /** The connection whose helper is running. */
  listening = "";
  private signingIn = false;
  private store: Store;
  /** The goals each connection last worked with. */
  private goals = new Map<string, string>();
  /** What connections wrote down for their next run, by saved login. */
  private memos = new Map<string, Map<string, string>>();
  /** When each one last answered while the app was running. */
  private answered = new Map<string, number>();
  private host: Host;
  private find: Find;

  constructor(store: Store, host: Host, find: Find = connectionModule, private pause = wait) {
    this.store = store;
    this.host = host;
    this.find = find;
  }

  /** Another connection of this account that already uses the same saved login, or at least the same browser. */
  private sharing(state: AppState, pack: GamePack, account: Account, id: string, what: "part" | "id") {
    const login = this.find(id)?.login?.[what];
    return pack.connections.some((c) => c.id !== id && isOn(state, account.id, c.id) && login !== undefined && this.find(c.id)?.login?.[what] === login);
  }

  private mine(pack: GamePack, account: Account, part: string) {
    return pack.connections.filter((c) => isOn(this.store.state, account.id, c.id) && this.find(c.id)?.login?.part === part);
  }

  /** What else is switched on and saved from the same website, but under another name. */
  private others(pack: GamePack | undefined, account: Account, login: LoginPlan) {
    const all = (pack?.connections ?? []).filter((c) => isOn(this.store.state, account.id, c.id)).flatMap((c) => this.find(c.id)?.login ?? []);
    return [...new Map(all.filter((l) => l.id === login.id && l.part !== login.part).map((l) => [l.part, l])).values()];
  }

  private wrong(account: Account, id: string, what: { text: string; signIn: boolean } | null) {
    if (what) this.trouble.set(`${account.id}/${id}`, what);
    else this.trouble.delete(`${account.id}/${id}`);
    this.store.refresh();
  }


  /** What has to be typed in to switch this on or to sign in anew. Nothing if a website does the asking, or if the login is there already. */
  toType(pack: GamePack, account: Account, id: string) {
    const login = this.find(id)?.login;
    return login?.typed && !this.sharing(this.store.state, pack, account, id, "part") ? login.typed.fields : undefined;
  }

  /** Signs in with what was typed. It is handed on once and kept nowhere. */
  private async typed(pack: GamePack, account: Account, login: LoginPlan, values: Record<string, string>) {
    if (this.signingIn) throw new Error("A sign-in is already going on.");
    this.signingIn = true;
    const key = loginKey(account, login.part);
    this.memos.delete(key);
    try {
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

  async turnOn(pack: GamePack, account: Account, id: string, values?: Record<string, string>) {
    const c = this.find(id);
    if (!c) throw new Error("This version of LODEST4R doesn't include it.");
    const broken = c.login && this.mine(pack, account, c.login.part).some((x) => this.trouble.get(`${account.id}/${x.id}`)?.signIn);
    if (c.login && (broken || !this.sharing(this.store.state, pack, account, id, "part")) && !(await (c.login.typed ? this.typed(pack, account, c.login, values ?? {}) : this.window(account, c.login, false, broken, pack)))) throw new Error("The window was closed before you were signed in.");
    await this.store.do({ do: "connect", accountId: account.id, connectionId: id, warningAccepted: true });
    this.wrong(account, id, null);
    this.next.delete(`${account.id}/${id}`);
    if (c.needs && !isOn(this.store.state, account.id, c.needs)) await this.turnOn(pack, account, c.needs);
    // What it lives from comes first.
    if (c.needs) await this.run(pack, account, c.needs).catch(() => {});
  }

  /** Opens the website again, to sign in anew or to change something there. Then everything that uses the login runs again. */
  async openSite(pack: GamePack, account: Account, id: string) {
    const login = this.find(id)?.login;
    if (!login) return;
    const signIn = this.trouble.get(`${account.id}/${id}`)?.signIn ?? false;
    if (!(await this.window(account, login, !signIn, signIn, pack))) return;
    // A new sign-in also brings back whatever else had lost its own part of it.
    const parts = [login, ...this.others(pack, account, login)];
    const again = parts.flatMap((l) => this.mine(pack, account, l.part).filter((c) => l === login || this.trouble.get(`${account.id}/${c.id}`)?.signIn));
    for (const c of again) await this.run(pack, account, c.id).catch((e: Error) => this.store.say(`${c.name}: ${e.message}`));
  }

  /** Waits at the website's window until a login works. With `stay` the person closes the window. */
  private async window(account: Account, login: LoginPlan, stay: boolean, again = false, pack?: GamePack): Promise<boolean> {
    if (this.signingIn) throw new Error("A sign-in window is already open. Close it first.");
    this.signingIn = true;
    const key = loginKey(account, login.part);
    const browser = loginKey(account, login.id);
    this.memos.delete(key);
    try {
      // The page may still look signed in although this login has run out. Only a new sign-in brings a new one.
      let fresh = Boolean(login.runsOut && !stay && again);
      if (fresh) await this.host.forgetBrowser(browser);
      await this.host.openLogin(browser, login);
      let good = false;
      // A saved login that no longer works must not count as signed in, so each one is tried on the website once.
      let tried = false;
      let looks = 0;
      for (;;) {
        await this.pause(1500);
        const now = await this.host.lookLogin(browser, key, login);
        if (now === "closed") return good;
        // Signed in from before, but the website no longer holds everything this needs.
        if (now === "waiting" && ++looks === 20) this.store.say(`Still waiting for the ${login.name} sign-in. If you are already signed in there, log out in that window and sign in again.`);
        if (now === "waiting" || (now === "same" && tried)) continue;
        try {
          good = await login.works((a) => this.host.ask(key, a));
          tried = true;
        } catch { tried = false; /* No answer. Try again in a moment. */ continue; }
        if (!good && login.runsOut && !fresh) {
          fresh = true;
          tried = false;
          await this.host.closeLogin();
          await this.host.forgetBrowser(browser);
          await this.host.openLogin(browser, login);
          continue;
        }
        if (!good) continue;
        // One sign-in is enough for everything that uses this website.
        for (const other of this.others(pack, account, login)) await this.host.lookLogin(browser, loginKey(account, other.part), other).catch(() => {});
        if (!stay) {
          await this.host.closeLogin();
          return true;
        }
      }
    } finally {
      this.signingIn = false;
    }
  }

  async turnOff(pack: GamePack, account: Account, id: string) {
    if (this.listening === `${account.id}/${id}`) await this.host.stopHelper();
    const login = this.find(id)?.login;
    const { state } = this.store;
    if (login && !this.sharing(state, pack, account, id, "part")) {
      this.memos.delete(loginKey(account, login.part));
      await this.host.forgetLogin(loginKey(account, login.part));
    }
    if (login && !this.sharing(state, pack, account, id, "id")) await this.host.forgetBrowser(loginKey(account, login.id));
    await this.store.do({ do: "disconnect", accountId: account.id, connectionId: id });
    this.wrong(account, id, null);
  }

  /** Erases every login of a game that is being taken out. */
  async forgetAll(pack: GamePack, accounts: Account[]) {
    const logins = pack.connections.flatMap((c) => this.find(c.id)?.login ?? []);
    for (const a of accounts) {
      for (const part of new Set(logins.map((l) => l.part))) {
        this.memos.delete(loginKey(a, part));
        await this.host.forgetLogin(loginKey(a, part));
      }
      for (const id of new Set(logins.map((l) => l.id))) await this.host.forgetBrowser(loginKey(a, id));
    }
  }

  /** Saves what a connection found. */
  private async keep(pack: GamePack, account: Account, id: string, got: Reading, live = false) {
    // Switched off while it was asking: the answer no longer counts.
    if (!isOn(this.store.state, account.id, id)) return;
    if (got.server) {
      const name = pack.servers.find((x) => x.id === got.server)?.name ?? got.server;
      await this.store.do({ do: "editAccount", accountId: account.id, name: account.name, server: got.server });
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
      ...(got.done ?? []).map((r) => ({ do: "importDone" as const, accountId: account.id, ...r, ...(!own.has(r.itemId) && { watch }) })),
    );
  }

  /** What only looks things up: no login, low risk, and nothing for the person to do. Several of these can be switched on in one go. */
  easy(pack: GamePack, account: Account) {
    return pack.connections.filter((def) => {
      const c = this.find(def.id);
      return c?.run && !c.login && !c.helper && def.risk === "low" && (!c.needsUid || account.uid) && !isOn(this.store.state, account.id, def.id);
    });
  }

  /** What the app needs to know to draw a connection's buttons. */
  kind(id: string) {
    const c = this.find(id);
    return { site: c?.login?.name, typed: Boolean(c?.login?.typed), file: Boolean(c?.readFile && !c.helper), files: c?.files ?? ".json", bytes: Boolean(c?.bytes), paste: c?.paste, helper: Boolean(c?.helper), asks: Boolean(c?.run), needsUid: Boolean(c?.needsUid) };
  }

  async readFile(pack: GamePack, account: Account, id: string, text: string) {
    const c = this.find(id);
    if (!c?.readFile || !isOn(this.store.state, account.id, id)) throw new Error("It is switched off.");
    await this.keep(pack, account, id, await c.readFile(text, this.job(pack, account, c)));
  }

  /** Starts a connection's helper and waits until it has everything, or the person stops it. `tell` says how it is going. */
  async listen(pack: GamePack, account: Account, id: string, tell: (text: string) => void) {
    const c = this.find(id);
    if (!c?.helper || !c.readFile || !isOn(this.store.state, account.id, id)) throw new Error("It is switched off.");
    await this.host.startHelper(c.helper);
    this.listening = `${account.id}/${id}`;
    try {
      for (;;) {
        const { state, text, data } = await this.host.lookHelper();
        if (state === "off") return false;
        if (state === "failed") throw new Error(text);
        if (state === "done") {
          await this.keep(pack, account, id, await c.readFile(JSON.stringify(data), this.job(pack, account, c)));
          return true;
        }
        tell(text || ({ preparing: "Getting ready. This can take a minute the first time.", asking: "Windows asks for your permission. Say yes to go on." }[state]
          ?? (data ? "It found part of your account. The rest comes in a moment." : `Listening. Start ${pack.name} now and enter the game. If it is already running, close it and start it again.`)));
        await this.pause(1000);
      }
    } finally {
      this.listening = "";
      await this.host.stopHelper();
    }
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
      pack, server: account.server, pause: this.pause, goals, owned: about?.owned ?? [], bag: about?.bag, uid: account.uid,
      newest: (b) => pulls?.[b]?.at(-1)?.[0],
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

  async run(pack: GamePack, account: Account, id: string) {
    const key = `${account.id}/${id}`;
    const c = this.find(id);
    if (!c?.run) throw new Error("This version of LODEST4R doesn't include it.");
    if (this.busy.has(key)) return;
    this.busy.add(key);
    this.next.set(key, Date.now() + c.everyMinutes * 60_000);
    const before = Date.now();
    try {
      const got = await c.run(this.job(pack, account, c));
      await this.keep(pack, account, id, got, true);
      this.wrong(account, id, null);
    } catch (e) {
      const signIn = e instanceof NeedsPerson && e.where === "sign in";
      this.wrong(account, id, { text: (signIn && c.login?.runsOut) || (e as Error).message, signIn });
      // Wait an hour after a hiccup, but only a little while offline. If only the person can fix it, stop asking until they do.
      this.next.set(key, e instanceof NeedsPerson ? Infinity : Date.now() + (offline(e as Error) ? 300_000 : 3_600_000));
      throw e;
    } finally {
      this.busy.delete(key);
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

  /** Runs whatever is due. Called again and again while the app is open. */
  async tick(now = Date.now()) {
    const { state } = this.store;
    const missed: { text: string; off: boolean }[] = [];
    for (const { pack, enabled } of Object.values(state.packs)) {
      if (!enabled) continue;
      for (const account of state.accounts.filter((a) => a.packId === pack.id)) {
        for (const def of pack.connections) {
          const c = this.find(def.id);
          const key = `${account.id}/${def.id}`;
          if (!c?.run || !isOn(state, account.id, def.id)) continue;
          const goals = c.forGoals ? JSON.stringify(state.data[account.id]?.goals ?? []) : c.forCodes ? codesToTry(this.dataOf(account), now).join() : "";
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
