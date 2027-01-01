import type { Host, Store } from "../core/host";
import { comesBack, isHeard } from "../core/calc";
import { codesToTry } from "../core/codes";
import { LinkOver, NeedsPerson, OtherAccount, whoIn, type Connection, type Job, type LiveWho, type LoginPlan, type Reading } from "../core/connection";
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

/** Runs the connections a person switched on. It knows no game and no website by name. */
export class Connector {
  /** When each one may run by itself again. */
  private next = new Map<string, number>();
  private busy = new Set<string>();
  /** What is wrong right now, by account and connection, so the screen can keep showing it. */
  readonly trouble = new Map<string, { text: string; signIn: boolean }>();
  /** The connection whose helper is running, and how that is going. */
  listening = "";
  hearing = "";
  /** What came in so far, in numbers. */
  heardSoFar = "";
  /** How the last listening to each game went, and what became of reading its history again. */
  readonly went = new Map<string, Went>();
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
    if (c.helper) await this.allow().catch((e: Error) => this.store.say(`It is on, but it can't start by itself yet. ${e.message}`));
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
      let looks = 0, silent = 0;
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
          silent = 0;
        } catch (e) {
          // No answer. Try again in a moment, but don't leave the person guessing for long.
          tried = false;
          if (++silent === 3) this.store.say(`You are signed in, but ${login.name} doesn't answer LODEST4R yet. It keeps trying. ${(e as Error).message}`);
          continue;
        }
        if (!good && login.runsOut && !fresh) {
          fresh = true;
          tried = false;
          await this.host.closeLogin();
          await this.host.forgetBrowser(browser);
          await this.host.openLogin(browser, login);
          continue;
        }
        if (!good) {
          this.store.say(`${login.name} doesn't accept this sign-in any more. Log out in that window and sign in again.`);
          continue;
        }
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
    const { helper } = this.find(id) ?? {};
    const login = this.find(id)?.login;
    const { state } = this.store;
    if (login && !this.sharing(state, pack, account, id, "part")) {
      this.memos.delete(loginKey(account, login.part));
      await this.host.forgetLogin(loginKey(account, login.part));
    }
    if (login && !this.sharing(state, pack, account, id, "id")) await this.host.forgetBrowser(loginKey(account, login.id));
    await this.store.do({ do: "disconnect", accountId: account.id, connectionId: id });
    this.wrong(account, id, null);
    if (this.question?.id === id && this.question.account.id === account.id) this.question = null;
    // Without anybody listening to any game, the permission goes too.
    if (helper && !this.listens().length) {
      await this.lookAllowed();
      if (this.allowed !== "no") await this.allow(false).catch((e: Error) => { throw new Error(`It is off, but Windows still has the permission. ${e.message}`); });
    }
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
    return { site: c?.login?.name, typed: Boolean(c?.login?.typed), file: Boolean(c?.readFile && !c.helper), files: c?.files ?? ".json", bytes: Boolean(c?.bytes), paste: c?.paste, trail: Boolean(c?.trail), helper: c?.helper, asks: Boolean(c?.run), needsUid: Boolean(c?.needsUid) };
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
