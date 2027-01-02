import { comesBack, dropHeard, isHeard, nextReset, countOf, mergePulls, runKey, runOf, staminaNow, staminaOf, withCaps } from "./calc";
import { changeMap, withFreshCounts, withoutAuto, type MapChange } from "./map";
import { dayOf } from "./days";
import { chains, clash, dayStart, isDay } from "./services";
import { addGains, amountsIn, eventGains, flowOf, helpEnds, helpOver, offsetOf, recordGains, resetOf } from "./flow";
import { gainsOf, lookNow, play, settled } from "./journal";
import { plainName } from "./names";
import { checkPack, isNewer } from "./pack";
import { addKnown, addPlay, movesIn, type Watch } from "./plays";
import { addLook } from "./rounds";
import { learn, startsGame } from "./route";
import { takenBy } from "./keys";
import { remember } from "./lookup";
import { STYLE_IDS } from "./types";
import { addWaste, gameDate } from "./waste";
import type { Find, About, Account, BannerDef, ArtChoice, AccountData, AppState, BagPiece, CardId, Earned, GamePack, Goal, Kept, Leak, LinkGrant, Need, Owned, PullRecord, Route, Session, Settings, StaminaEntry, CameIn, Certainty, Help, Redeemed, SafeLogin, Tempo } from "./types";

/** Shorter than this isn't being away. */
export const AWAY = 3 * 3_600_000;

export const emptyData = (): AccountData => ({ stamina: {}, caps: {}, capsRead: {}, own: {}, lists: {}, typedPieces: [], checks: {}, counts: {}, counters: {}, guaranteed: {}, wallet: {}, walletRead: {}, walletPending: {}, pending: {}, pulls: {}, about: {}, aboutAt: {}, counted: {}, countPending: {}, goals: [], wants: {}, plan: { until: "", from: [], extra: 0 } });

export function newState(): AppState {
  return {
    schema: 1,
    rev: 0,
    packs: {},
    accounts: [],
    active: {},
    data: {},
    connections: {},
    leaks: [],
    grants: [],
    art: {},
    gallery: [],
    settings: {
      style: "own",
      link: false, phone: false, showLeaks: false, keepLogins: false,
      bar: true,
      solid: { over: 84, art: 100 },
      cards: {
        stamina: { on: true, x: 0.02, y: 0.14 },
        checklist: { on: true, x: 0.02, y: 0.66 },
        resets: { on: true, x: 0.98, y: 0.14 },
        pulls: { on: false, x: 0.98, y: 0.72 },
        print: { on: true, x: 0.98, y: 0.94 },
      },
      size: { over: 100, app: 100 }, motion: "full", opening: true, start: "home",
      onDesktop: false,
      reminders: { on: false, stamina: true, hours: 1, daily: true, ending: true, away: false, left: true },
      pictures: true,
      versions: true,
      server: true,
      hotkeys: { deck: "Alt+1", overlay: "Alt+2", move: "Alt+3", map: "Alt+4", desk: "Alt+5", look: "Alt+6", find: "Alt+7", play: "Alt+8", back: "Alt+9", voice: "Alt+0" },
      guide: { x: 0.6, y: 0.1, width: 0.38, height: 0.5, solid: 100, on: "videos" },
      voice: { speed: 100, loud: 80, keep: true, who: {} },
    },
  };
}

export type Action =
  | { do: "addPack"; pack: GamePack; server?: string }
  | { do: "updatePack"; pack: GamePack }
  | { do: "togglePack"; packId: string; on: boolean }
  | { do: "removePack"; packId: string; data: "keep" | "delete" }
  | { do: "addAccount"; account: Account }
  | { do: "useAccount"; packId: string; accountId: string }
  | { do: "editAccount"; accountId: string; name: string; server: string; uid?: string; level?: number; heardAs?: string }
  /** What the game itself says about whose account it is. */
  | { do: "importWho"; accountId: string; who: { uid?: string; name?: string; level?: number } }
  | { do: "removeAccount"; accountId: string }
  | { do: "typeStamina"; accountId: string; staminaId: string; value: number }
  | { do: "spendStamina"; accountId: string; staminaId: string; amount: number }
  | { do: "importStamina"; accountId: string; staminaId: string; value: number; at: number; watch?: Watch }
  | { do: "setCap"; accountId: string; staminaId: string; cap: number }
  | { do: "importCap"; accountId: string; staminaId: string; cap: number }
  | { do: "importDone"; accountId: string; itemId: string; count: number; /** The connection that looked. */ by?: string; watch?: Watch }
  /** Pulls seen while they were made. */
  | { do: "hearPulls"; accountId: string; banner: string; pulls: { at: number; name: string; rarity: number }[]; watch?: Watch }
  /** Listening read something. `lost` are pulls whose banner nobody can tell. */
  | { do: "heard"; accountId: string; lost?: { at: number }[] }
  | { do: "importPulls"; accountId: string; banner: string; records: PullRecord[]; watch?: Watch }
  | { do: "importCount"; accountId: string; key: string; found: { since: number; sure?: boolean } }
  | { do: "importWallet"; accountId: string; currency: string; amount: number }
  | { do: "settleWallet"; accountId: string; currency: string; take: "mine" | "import" }
  | { do: "settleCounter"; accountId: string; key: string; take: "mine" | "import" }
  | { do: "importAbout"; accountId: string; about: About; /** Only some of what the account owns, so nothing missing is taken away. */ some?: boolean; watch?: Watch }
  | { do: "want"; accountId: string; who: string; stats: string[] }
  | { do: "addOwned"; accountId: string; owned: Omit<Owned, "typed"> }
  | { do: "removeOwned"; accountId: string; id: string }
  | { do: "setArea"; accountId: string; name: string; share: number }
  | { do: "removeArea"; accountId: string; id: string }
  | { do: "setGoal"; accountId: string; goal: Goal }
  | { do: "removeGoal"; accountId: string; id: string }
  | { do: "addNeed"; accountId: string; need: Omit<Need, "typed" | "id"> }
  | { do: "gotNeed"; accountId: string; id: string; count: number }
  | { do: "setPlan"; accountId: string; change: Partial<AccountData["plan"]> }
  | { do: "setArt"; packId: string; key: string; choice: ArtChoice | null }
  | { do: "keepArt"; address: string }
  | { do: "dropArt"; address: string }
  | { do: "setWish"; accountId: string; key: string; copies: number }
  /** Who the savings are for. `key` is the banner to pull on, one copy if nothing else was said. */
  | { do: "setAim"; accountId: string; aim: NonNullable<AccountData["aim"]> | null; key?: string }
  /** Somebody looks at the program, or has read what happened in between. */
  | { do: "visit" }
  | { do: "caughtUp" }
  | { do: "importBack"; accountId: string; itemId: string; at: number; watch?: Watch }
  | { do: "importPlayed"; accountId: string; from: number; to: number; sign: string; watch?: Watch }
  | { do: "told"; keys: string[] }
  | { do: "settlePending"; accountId: string; staminaId: string; take: "mine" | "import" }
  | { do: "check"; accountId: string; itemId: string; count: number; /** What it brings is in the savings already. */ had?: boolean }
  /** Somebody else looks after the account, or no longer does. */
  /** `begin` is the first day, written like 2027-01-31. Without it, a new service begins now and a running one keeps its first day. */
  | { do: "setHelp"; accountId: string; help: (Omit<Help, "from" | "to"> & { begin?: string }) | null }
  /** A service that is over, typed in afterwards. `was` is the one it takes the place of, and nothing in `help` only takes it away. */
  | { do: "pastHelp"; accountId: string; was?: number; help: (Omit<Help, "from" | "to" | "gives"> & { begin: string }) | null }
  /** Whether the savings keep count by themselves. */
  | { do: "keepCount"; accountId: string; on: boolean }
  | { do: "setCounter"; accountId: string; key: string; pulls: number }
  | { do: "setGuarantee"; accountId: string; key: string; on: boolean }
  | { do: "hit"; accountId: string; key: string; featured: boolean }
  /** Pulls made on a banner. They count for everything that is counted there. */
  | { do: "pull"; accountId: string; banner: string; count: number }
  | { do: "newBanner"; accountId: string; banner: string }
  /** `under` takes away everything that is kept below that key as well. */
  | { do: "own"; accountId: string; key: string; value: number; under?: true }
  | { do: "keep"; accountId: string; list: string; item: Kept }
  | { do: "drop"; accountId: string; list: string; id: string }
  /** What an event gave is put into the savings, or with nothing taken out again. */
  | { do: "addEvent"; accountId: string; id: string; name: string; gives: Record<string, number> | null; sure: Certainty }
  | { do: "typePiece"; accountId: string; piece: BagPiece & { id: string } }
  | { do: "dropPiece"; accountId: string; id: string }
  | { do: "setWallet"; accountId: string; currency: string; amount: number }
  | { do: "connect"; accountId: string; connectionId: string; warningAccepted: boolean; /** The account whose sign-in it uses. */ via?: string; /** The person said that it is the right one here too. */ agreed?: boolean }
  /** The person said that the sign-in these live from is the right one for this account. */
  | { do: "agree"; accountId: string; connectionIds: string[] }
  /** A sign-in belonged to somebody else, and the right one is there now. What was read about the other one goes, and what the person typed stays. `was` is what the other one is called, and `since` when it came. */
  | { do: "otherAccount"; accountId: string; who: { uid?: string; name?: string; level?: number }; was?: string; since?: number }
  | { do: "disconnect"; accountId: string; connectionId: string }
  /** What this PC notes about its logins. Nothing in the place of something takes it away. */
  | { do: "noteLogin"; device?: string; again?: [browser: string, is: { at: number; over?: true } | null]; mark?: [slot: string, is: { safe?: string; given?: string } | null]; keep?: true }
  /** Puts a locked login into the account, or takes it out. */
  | { do: "safeLogin"; slot: string; is: SafeLogin | null }
  | { do: "map"; accountId: string; change: MapChange }
  | { do: "redeemed"; accountId: string; code: string; what: Omit<Redeemed, "at"> }
  | { do: "importEarned"; accountId: string; months: Record<string, Earned[]> }
  /** Pulls that came in or went out in a month, typed by hand. Null takes it back. */
  | { do: "typeLog"; accountId: string; month: string; what: "earned" | "spent"; pulls: number | null }
  /** How much of a game somebody wants to do from now on. */
  | { do: "tempo"; packId: string; tempo: Tempo }
  /** Sets out on a way through the games, or puts it away. */
  | { do: "route"; route: Route | null }
  /** The step one is on is done, or left out. */
  | { do: "step"; how: "yes" | "left" }
  /** The game was in front for so many minutes between two moments. */
  | { do: "played"; packId: string; from: number; to: number; minutes: number }
  /** Closes the times played long enough ago for everything about them to have arrived. */
  | { do: "settleJournal" }
  | { do: "writeJournal"; session: Pick<Session, "packId" | "accountId" | "from" | "minutes"> & { note?: string } }
  | { do: "noteJournal"; id: string; note: string }
  | { do: "dropJournal"; id: string }
  | { do: "setLeaks"; leaks: Leak[] }
  | { do: "settings"; change: Partial<Settings> }
  /** A page was opened over a game, or its video went on. */
  | { do: "found"; find: Find }
  | { do: "forgetFinds" }
  | { do: "card"; card: CardId; change: Partial<Settings["cards"][CardId]> }
  | { do: "grant"; grant: LinkGrant }
  | { do: "revoke"; grantId: string };

/** Every change to saved data goes through here. The old state is never altered. */
export function act(old: AppState, a: Action, now: number): AppState {
  const s = structuredClone(old);
  const data = (id: string): AccountData => (s.data[id] ??= emptyData());
  const packOf = (accountId: string) => {
    const acc = s.accounts.find((x) => x.id === accountId);
    return acc && s.packs[acc.packId]?.pack;
  };
  const staminasOf = (accountId: string) => withCaps(packOf(accountId)?.stamina ?? [], s.data[accountId]?.caps);
  // Savings from before they could keep count begin to do so now.
  for (const d of Object.values(s.data)) for (const c of Object.keys(d.wallet)) if (d.walletAt?.[c] === undefined) d.walletAt = { ...d.walletAt, [c]: now };
  const flowNow = (accountId: string) => { const p = packOf(accountId), acc = s.accounts.find((x) => x.id === accountId); return p && acc ? flowOf(p, offsetOf(p, acc), data(accountId), now) : undefined; };
  /** Something on the checklist is done, or isn't after all. `paid` says whether what it brings has to be added. */
  const tickReward = (accountId: string, id: string, done: boolean, paid: boolean) => {
    const p = packOf(accountId), acc = s.accounts.find((x) => x.id === accountId), r = p?.rewards?.find((x) => x.id === id), reset = p && resetOf(p, id);
    if (!p || !acc || !r || !reset) return;
    const d = data(accountId), round = (at: number) => nextReset(reset, offsetOf(p, acc), at);
    const before = d.gains?.find((g) => g.id === id && round(g.at) === round(now));
    if (done && before) return;
    d.gains = done ? addGains(d.gains, [{ at: now, id, name: r.name, by: "done", gives: paid ? r.gives : {}, sure: r.sure } satisfies CameIn], now) : d.gains?.filter((g) => g !== before);
  };
  /** Writes down how far something on the checklist is in this round. */
  const sawRound = (accountId: string, id: string, done: number, by: string) => {
    const p = packOf(accountId), acc = s.accounts.find((x) => x.id === accountId), item = p?.checklist.find((x) => x.id === id), reset = item?.reset && p?.resets.find((r) => r.id === item.reset);
    if (!p || !acc || !item || !reset) return;
    const d = data(accountId);
    d.rounds = { ...d.rounds, [id]: addLook(d.rounds?.[id], { ends: nextReset(reset, offsetOf(p, acc), now), at: now, done, of: item.times ?? 1, by }) };
  };
  /** Holds on to what has filled so far behind a stamina that is about to change. */
  const settleAfter = (accountId: string, staminaId: string) => {
    const d = data(accountId);
    const defs = staminasOf(accountId);
    for (const def of defs.filter((x) => x.after === staminaId)) {
      const e = d.stamina[def.id];
      const live = staminaOf(defs, d.stamina, def.id, now);
      if (e && live) d.stamina[def.id] = { ...e, value: live.value, at: now };
    }
  };
  const dropAccount = (id: string) => {
    s.accounts = s.accounts.filter((x) => x.id !== id);
    s.journal = s.journal?.filter((x) => x.accountId !== id);
    if (s.route?.steps.some((x) => x.accountId === id)) delete s.route;
    delete s.data[id];
    for (const k of Object.keys(s.connections)) if (k.startsWith(`${id}/`)) delete s.connections[k];
    for (const [p, active] of Object.entries(s.active)) {
      if (active !== id) continue;
      const next = s.accounts.find((x) => x.packId === p);
      if (next) s.active[p] = next.id;
      else delete s.active[p];
    }
  };

  switch (a.do) {
    case "addPack": {
      if (s.packs[a.pack.id]) return old;
      s.packs[a.pack.id] = { pack: a.pack, enabled: true };
      // Data kept from an earlier removal comes straight back.
      if (!s.accounts.some((x) => x.packId === a.pack.id)) {
        const id = `${a.pack.id}-main`;
        s.accounts.push({ id, packId: a.pack.id, name: "Main", server: a.server ?? a.pack.servers[0]!.id });
        s.active[a.pack.id] = id;
      }
      break;
    }
    case "updatePack": {
      const slot = s.packs[a.pack.id];
      if (!slot || !isNewer(a.pack.version, slot.pack.version)) return old;
      slot.pack = a.pack;
      break;
    }
    case "togglePack": {
      const slot = s.packs[a.packId];
      if (!slot) return old;
      slot.enabled = a.on;
      break;
    }
    case "removePack": {
      delete s.packs[a.packId];
      for (const acc of s.accounts.filter((x) => x.packId === a.packId)) {
        if (a.data === "delete") dropAccount(acc.id);
        // Kept data stays, but no connection survives its game being removed.
        else for (const k of Object.keys(s.connections)) if (k.startsWith(`${acc.id}/`)) delete s.connections[k];
      }
      for (const g of s.grants) g.packIds = g.packIds.filter((p) => p !== a.packId);
      break;
    }
    case "addAccount":
      if (s.accounts.some((x) => x.id === a.account.id)) return old;
      s.accounts.push(a.account);
      s.active[a.account.packId] = a.account.id;
      break;
    case "useAccount":
      if (!s.accounts.some((x) => x.id === a.accountId && x.packId === a.packId)) return old;
      s.active[a.packId] = a.accountId;
      break;
    case "editAccount": {
      const acc = s.accounts.find((x) => x.id === a.accountId);
      if (!acc) return old;
      acc.name = a.name;
      acc.server = a.server;
      if (a.uid !== undefined) acc.uid = a.uid;
      if (a.heardAs !== undefined) acc.heardAs = a.heardAs;
      if (a.level !== undefined) acc.level = a.level || undefined;
      break;
    }
    case "importWho": {
      const acc = s.accounts.find((x) => x.id === a.accountId);
      if (!acc) return old;
      const { uid, name, level } = a.who;
      // Whatever the person typed stays. "Main" is only what stands there until somebody gives it a name.
      const next = {
        ...(uid && !acc.uid && { uid }),
        ...(name && acc.name === "Main" && !s.accounts.some((x) => x !== acc && x.packId === acc.packId && x.name === name) && { name }),
        // It only ever grows.
        ...(level && level > (acc.level ?? 0) && { level }),
      };
      if (!Object.keys(next).length) return old;
      Object.assign(acc, next);
      break;
    }
    case "removeAccount":
      dropAccount(a.accountId);
      break;
    case "typeStamina": {
      const d = data(a.accountId);
      settleAfter(a.accountId, a.staminaId);
      d.stamina[a.staminaId] = { value: Math.max(0, Math.round(a.value)), at: now, source: "typed" };
      delete d.pending[a.staminaId];
      break;
    }
    case "spendStamina": {
      const d = data(a.accountId);
      const defs = staminasOf(a.accountId);
      const def = defs.find((x) => x.id === a.staminaId);
      const e = d.stamina[a.staminaId];
      const live = staminaOf(defs, d.stamina, a.staminaId, now);
      if (!def || !e || !live || live.value < a.amount) return old;
      settleAfter(a.accountId, a.staminaId);
      // Keeps the part of the next point that has already ticked by.
      const step = def.secondsPerPoint * 1000;
      const at = live.full || def.after ? now : now - ((now - e.at) % step);
      d.stamina[a.staminaId] = { value: live.value - a.amount, at, source: "typed" };
      delete d.pending[a.staminaId];
      break;
    }
    case "importStamina": {
      const d = data(a.accountId);
      const entry: StaminaEntry = { value: a.value, at: a.at, source: "imported" };
      // Something typed by hand is never replaced without asking, unless both say the same.
      const defs = staminasOf(a.accountId);
      const def = defs.find((x) => x.id === a.staminaId);
      if (!def) return old;
      const mine = d.stamina[a.staminaId];
      const at = (e: StaminaEntry | undefined) => e && staminaOf(defs, { ...d.stamina, [a.staminaId]: e }, a.staminaId, now)?.value, was = at(mine), is = at(entry);
      // Nobody types in how far the next point was, so it may be there already.
      const same = was === is || (mine?.source === "typed" && was !== undefined && was < def.cap && is === was + 1);
      // Less than it should have grown to: some was spent since the last reading. One point can be a matter of rounding.
      const expected = mine?.source === "imported" && !def.after && staminaNow(def, mine, a.at)?.value;
      if (expected && expected - a.value > 1) d.plays = addPlay(d.plays, mine.at, a.at, `${def.shortName ?? def.name} was spent`, a.watch);
      if (same) delete d.pending[a.staminaId];
      // Still full: what fills behind it keeps going.
      if (mine && same && was! >= def.cap) {
        d.stamina[a.staminaId] = { ...mine, source: "imported" };
        break;
      }
      if (mine?.source === "typed" && !same) d.pending[a.staminaId] = entry;
      else {
        settleAfter(a.accountId, a.staminaId);
        d.stamina[a.staminaId] = entry;
      }
      break;
    }
    case "setCap":
    case "importCap": {
      const d = data(a.accountId);
      const def = packOf(a.accountId)?.stamina.find((x) => x.id === a.staminaId);
      if (!def?.grows || a.cap < 1) return old;
      const typed = d.caps[def.id] !== undefined && !d.capsRead[def.id];
      // One typed by hand stays, unless it is less than what the account is known to have: a maximum only ever grows.
      if (a.do === "importCap" && typed && d.caps[def.id]! >= a.cap) return old;
      // What has filled so far was counted with the old maximum.
      const live = staminaNow(withCaps([def], d.caps)[0]!, d.stamina[def.id], now);
      if (live?.full) d.stamina[def.id] = { ...d.stamina[def.id]!, value: live.value, at: now };
      d.caps[def.id] = Math.min(def.cap, Math.round(a.cap));
      if (a.do === "importCap") d.capsRead[def.id] = true;
      else delete d.capsRead[def.id];
      break;
    }
    case "importDone": {
      const d = data(a.accountId);
      const pack = packOf(a.accountId);
      const item = pack?.checklist.find((x) => x.id === a.itemId);
      const server = pack?.servers.find((x) => x.id === s.accounts.find((y) => y.id === a.accountId)!.server) ?? pack?.servers[0];
      if (!pack || !item || !server) return old;
      sawRound(a.accountId, item.id, Math.max(0, a.count), a.by ?? "read");
      const at = d.checks[item.id];
      // Only what was still open at a look after the savings were typed in is surely not in them yet.
      const coin = pack.banners[0]?.pays[0]?.currency;
      if (a.count >= (item.times ?? 1)) tickReward(a.accountId, item.id, true, a.watch?.from !== undefined && coin !== undefined && a.watch.from >= (d.walletAt?.[coin] ?? Infinity));
      const had = at !== undefined && comesBack(item, pack.resets, server.utcOffset, at) > now ? (d.counts[item.id] ?? item.times ?? 1) : 0;
      // It only ever adds ticks. One made by hand stays.
      if (a.count <= had) break;
      if (a.watch?.from) d.plays = addPlay(d.plays, a.watch.from, now, `${item.name} moved on`, a.watch);
      d.checks[item.id] = now;
      d.counts[item.id] = Math.min(item.times ?? 1, a.count);
      break;
    }
    case "settlePending": {
      const d = data(a.accountId);
      const entry = d.pending[a.staminaId];
      if (entry && a.take === "import") {
        settleAfter(a.accountId, a.staminaId);
        d.stamina[a.staminaId] = entry;
      }
      delete d.pending[a.staminaId];
      break;
    }
    case "check": {
      const d = data(a.accountId);
      delete d.backRead?.[a.itemId];
      sawRound(a.accountId, a.itemId, a.count, "me");
      tickReward(a.accountId, a.itemId, a.count >= (packOf(a.accountId)?.checklist.find((c) => c.id === a.itemId)?.times ?? 1), !a.had);
      if (a.count > 0) {
        d.checks[a.itemId] = now;
        d.counts[a.itemId] = a.count;
      } else {
        delete d.checks[a.itemId];
        delete d.counts[a.itemId];
      }
      break;
    }
    case "importPulls": {
      const d = data(a.accountId);
      const banner = packOf(a.accountId)?.banners.find((b) => b.id === a.banner);
      if (!banner) return old;
      const newest = d.pulls[a.banner]?.at(-1)?.[1] ?? 0;
      const all = (d.pulls[a.banner] = dropHeard(mergePulls(d.pulls[a.banner] ?? [], a.records), now));
      // The one sign where the game itself says when.
      const last = all.at(-1)?.[1] ?? 0;
      if (last > newest && last <= now) d.plays = addPlay(d.plays, last, last, "something was pulled", a.watch);
      if (!all.length) break;
      for (const c of banner.counters) {
        const key = `${banner.id}/${c.id}`;
        offerCount(d, key, countOf(c, all));
      }
      if (banner.run) offerCount(d, runKey(banner), runOf(banner, all));
      break;
    }
    case "hearPulls": {
      const d = data(a.accountId);
      const banner = packOf(a.accountId)?.banners.find((b) => b.id === a.banner);
      // They are told again and again, so only what came after the last one is new.
      const last = d.heard?.pulls?.[a.banner] ?? 0;
      const fresh = a.pulls.filter((p) => p.at > last);
      if (!banner || !fresh.length) return old;
      const had = d.pulls[banner.id] ?? [];
      const told = fresh.map((p, i): PullRecord => [`heard-${p.at}-${i}`, p.at, p.name, p.rarity]);
      // The history may have been read before this was told. What it has already isn't counted again.
      const all = (d.pulls[banner.id] = dropHeard(mergePulls(had, told), now)), left = new Set(all);
      const more = told.filter((r) => left.has(r));
      const at = told.at(-1)![1];
      d.heard = { ...d.heard, at: now, pulls: { ...d.heard?.pulls, [banner.id]: at } };
      d.plays = addPlay(d.plays, at, at, "something was pulled", a.watch);
      const known = had.some((r) => !isHeard(r));
      for (const c of banner.counters) {
        const key = `${banner.id}/${c.id}`;
        const typed = d.counters[key] !== undefined && !d.counted[key];
        if (typed || !known) countOn(d, key, c, more, typed);
        // With the whole history there, it knows better than counting on does.
        if (known) offerCount(d, key, countOf(c, all));
      }
      if (banner.run) d.counters[runKey(banner)] = (d.counters[runKey(banner)] ?? 0) + more.length;
      break;
    }
    case "heard": {
      const d = data(a.accountId);
      const last = d.heard?.pulls?.[""] ?? 0;
      const lost = (a.lost ?? []).filter((p) => p.at > last);
      // Once a minute is often enough to say when.
      if (!lost.length && d.heard && now - d.heard.at < 60_000) return old;
      d.heard = { ...d.heard, at: now, ...(lost.length && { lost: (d.heard?.lost ?? 0) + lost.length, pulls: { ...d.heard?.pulls, "": Math.max(...lost.map((p) => p.at)) } }) };
      break;
    }
    case "importCount": {
      const known = packOf(a.accountId)?.banners.some((b) => b.counters.some((c) => `${b.id}/${c.id}` === a.key));
      if (!known) return old;
      offerCount(data(a.accountId), a.key, a.found);
      break;
    }
    case "importWallet": {
      if (!packOf(a.accountId)?.currencies.some((c) => c.id === a.currency)) return old;
      const d = data(a.accountId);
      const mine = d.wallet[a.currency];
      // Agreeing with what was counted since is no reason to ask.
      if (mine !== undefined && (flowNow(a.accountId)?.wallet[a.currency] ?? mine) !== a.amount && !d.walletRead[a.currency]) d.walletPending[a.currency] = a.amount;
      else useWallet(d, a.currency, a.amount, now);
      break;
    }
    case "settleWallet": {
      const d = data(a.accountId);
      const found = d.walletPending[a.currency];
      if (found !== undefined && a.take === "import") useWallet(d, a.currency, found, now);
      delete d.walletPending[a.currency];
      break;
    }
    case "settleCounter": {
      const d = data(a.accountId);
      const found = d.countPending[a.key];
      if (found && a.take === "import") useCount(d, a.key, found);
      delete d.countPending[a.key];
      break;
    }
    case "importAbout": {
      const d = data(a.accountId);
      for (const k of Object.keys(a.about) as (keyof About)[]) d.aboutAt[k] = now;
      // Whatever was typed in by hand stays, and wins over the same one from outside.
      const { owned, areas, needs, marks } = d.about;
      const { watch } = a;
      if (watch?.from) for (const sign of movesIn(d.about, a.about, a.some)) d.plays = addPlay(d.plays, watch.from, now, sign, watch);
      const pack = packOf(a.accountId), acc = s.accounts.find((x) => x.id === a.accountId);
      if (a.about.events && pack && acc) d.gains = addGains(d.gains, eventGains(pack, offsetOf(pack, acc), { ...d, aboutAt: old.data[a.accountId]?.aboutAt ?? {} }, a.about.events, now), now);
      d.about = { ...d.about, ...a.about };
      if (a.about.marks) d.about.marks = { ...marks, ...a.about.marks };
      if (a.about.owned) d.about.owned = joinOwned(owned, a.about.owned, a.some);
      if (a.about.needs) d.about.needs = keepTyped(needs, a.about.needs);
      if (a.about.areas) d.about.areas = keepTyped(areas, a.about.areas);
      break;
    }
    case "addOwned": {
      const d = data(a.accountId);
      d.about.owned = keepTyped([...(d.about.owned ?? []).filter((o) => o.typed && !sameName(o, a.owned)), { ...a.owned, typed: true }], (d.about.owned ?? []).filter((o) => !o.typed));
      break;
    }
    case "want":
      data(a.accountId).wants[a.who] = a.stats;
      break;
    case "setGoal": {
      const d = data(a.accountId);
      d.goals = [...d.goals.filter((g) => g.id !== a.goal.id), a.goal];
      break;
    }
    case "removeGoal": {
      const d = data(a.accountId);
      d.goals = d.goals.filter((g) => g.id !== a.id);
      break;
    }
    case "addNeed": {
      const d = data(a.accountId);
      d.about.needs = keepTyped([...(d.about.needs ?? []).filter((n) => n.typed && !sameName(n, a.need)), { ...a.need, id: `typed-${a.need.name.toLowerCase()}`, typed: true }], (d.about.needs ?? []).filter((n) => !n.typed));
      break;
    }
    case "gotNeed": {
      const d = data(a.accountId);
      // Only ones typed by hand can be counted by hand. The others are counted by their connection.
      d.about.needs = (d.about.needs ?? []).flatMap((n) => (n.id !== a.id || !n.typed ? [n] : n.left > a.count ? [{ ...n, left: n.left - a.count }] : []));
      break;
    }
    case "setPlan": {
      const d = data(a.accountId);
      d.plan = { ...d.plan, ...a.change };
      break;
    }
    case "setArt": {
      const { [a.key]: _, ...rest } = s.art[a.packId] ?? {};
      s.art[a.packId] = a.choice ? { ...rest, [a.key]: a.choice } : rest;
      break;
    }
    case "keepArt":
      s.gallery = [a.address, ...s.gallery.filter((x) => x !== a.address)];
      break;
    case "dropArt":
      s.gallery = s.gallery.filter((x) => x !== a.address);
      // A cut-out made from it is a picture of its own and stays.
      s.art = Object.fromEntries(Object.entries(s.art).map(([id, all]) => [id, Object.fromEntries(Object.entries(all).filter(([, c]) => c.pic !== a.address))]));
      break;
    case "setWish":
      data(a.accountId).wish = { ...data(a.accountId).wish, [a.key]: Math.max(0, Math.round(a.copies)) };
      break;
    case "setAim": {
      const d = data(a.accountId);
      if (!a.aim) { delete d.aim; break; }
      // Somebody else begins anew. More copies, or something from another banner as well, are chosen afterwards.
      if (a.key && a.aim.name !== d.aim?.name) d.wish = { [a.key]: 1 };
      d.aim = a.aim;
      break;
    }
    case "visit": {
      const last = s.visit?.last;
      const from = s.visit?.from ?? (last !== undefined && now - last >= AWAY ? last : undefined);
      s.visit = { last: now, ...(from !== undefined && { from }) };
      break;
    }
    case "caughtUp":
      if (s.visit?.from === undefined) return old;
      s.visit = { last: now };
      break;
    case "importPlayed":
      if (!(a.from > 0 && a.to >= a.from && a.to <= now + 300_000)) return old;
      data(a.accountId).plays = addKnown(data(a.accountId).plays, a.from, a.to, a.sign, a.watch);
      break;
    case "importBack": {
      const item = packOf(a.accountId)?.checklist.find((x) => x.id === a.itemId);
      if (!item?.cooldownHours) return old;
      const d = data(a.accountId);
      const at = d.checks[item.id];
      // One ticked by hand stays until it has run out. Only a moment read earlier may change or go away.
      if (at !== undefined && !d.backRead?.[item.id] && at + item.cooldownHours * 3_600_000 > now) return old;
      if (a.watch?.from && at !== undefined && d.backRead?.[item.id] && a.at > at + item.cooldownHours * 3_600_000 + 300_000) d.plays = addPlay(d.plays, a.watch.from, now, `${item.name} started again`, a.watch);
      if (a.at > now) {
        d.checks[item.id] = a.at - item.cooldownHours * 3_600_000;
        d.counts[item.id] = item.times ?? 1;
        d.backRead = { ...d.backRead, [item.id]: true };
      } else if (d.backRead?.[item.id]) {
        delete d.checks[item.id];
        delete d.counts[item.id];
        delete d.backRead[item.id];
      } else return old;
      break;
    }
    case "told":
      if (JSON.stringify(s.told ?? []) === JSON.stringify(a.keys)) return old;
      s.told = a.keys;
      break;
    case "setArea": {
      const d = data(a.accountId);
      const old = d.about.areas?.find((x) => sameName(x, a));
      d.about.areas = keepTyped([{ id: `typed-${a.name.toLowerCase()}`, ...old, name: a.name, share: Math.min(1, Math.max(0, a.share)), typed: true }, ...(d.about.areas ?? []).filter((x) => x.typed && !sameName(x, a))], (d.about.areas ?? []).filter((x) => !x.typed));
      break;
    }
    case "removeArea": {
      const d = data(a.accountId);
      d.about.areas = (d.about.areas ?? []).filter((o) => o.id !== a.id || !o.typed);
      break;
    }
    case "removeOwned": {
      const d = data(a.accountId);
      d.about.owned = (d.about.owned ?? []).filter((o) => o.id !== a.id || !o.typed);
      break;
    }
    case "setCounter": {
      const d = data(a.accountId);
      d.counters[a.key] = Math.max(0, Math.round(a.pulls));
      typedCount(d, a.key);
      break;
    }
    case "setGuarantee": {
      const d = data(a.accountId);
      d.guaranteed[a.key] = a.on;
      d.counters[a.key] ??= 0;
      typedCount(d, a.key);
      break;
    }
    case "hit": {
      const d = data(a.accountId);
      const banner = packOf(a.accountId)?.banners.find((b) => a.key.startsWith(`${b.id}/`));
      const c = banner?.counters.find((x) => `${banner.id}/${x.id}` === a.key);
      d.counters[a.key] = 0;
      d.guaranteed[a.key] = !a.featured && !c?.featured?.within;
      typedCount(d, a.key);
      if (banner && c?.featured?.within && a.featured) {
        d.guaranteed[runKey(banner)] = true;
        typedCount(d, runKey(banner));
      }
      break;
    }
    case "pull": {
      const d = data(a.accountId);
      const banner = packOf(a.accountId)?.banners.find((b) => b.id === a.banner);
      if (!banner) return old;
      d.noted = [...(d.noted ?? []).filter((n) => now - n.at < 400 * 86_400_000), { at: now, banner: banner.id, count: a.count }];
      for (const c of banner.counters) {
        const key = `${banner.id}/${c.id}`;
        d.counters[key] = Math.min(c.hard - 1, (d.counters[key] ?? 0) + a.count);
        typedCount(d, key);
      }
      if (banner.run) {
        d.counters[runKey(banner)] = (d.counters[runKey(banner)] ?? 0) + a.count;
        typedCount(d, runKey(banner));
      }
      break;
    }
    case "newBanner": {
      const d = data(a.accountId);
      d.counters[`${a.banner}/run`] = 0;
      d.guaranteed[`${a.banner}/run`] = false;
      typedCount(d, `${a.banner}/run`);
      for (const c of packOf(a.accountId)?.banners.find((b) => b.id === a.banner)?.counters ?? []) {
        if (!c.fresh) continue;
        d.counters[`${a.banner}/${c.id}`] = 0;
        typedCount(d, `${a.banner}/${c.id}`);
      }
      break;
    }
    case "own": {
      const d = data(a.accountId);
      if (a.under) for (const k of Object.keys(d.own)) if (k.startsWith(`${a.key}/`)) delete d.own[k];
      if (a.value) d.own[a.key] = a.value;
      else {
        delete d.own[a.key];
        // Not used after all: then it may be tried again.
        if (a.key.startsWith("codes/") && d.redeemed) delete d.redeemed[a.key.slice(6)];
      }
      break;
    }
    case "keep": {
      const d = data(a.accountId);
      d.lists[a.list] = [...(d.lists[a.list] ?? []).filter((x) => x.id !== a.item.id), a.item];
      break;
    }
    case "drop": {
      const d = data(a.accountId);
      d.lists[a.list] = (d.lists[a.list] ?? []).filter((x) => x.id !== a.id);
      break;
    }
    case "addEvent": {
      const d = data(a.accountId), had = d.gains?.some((g) => g.by === "event" && g.id === a.id);
      if (!a.gives) { if (had) d.gains = d.gains!.filter((g) => g.by !== "event" || g.id !== a.id); }
      // It is never counted twice.
      else if (!had) d.gains = addGains(d.gains, [{ at: now, id: a.id, name: a.name, by: "event", gives: a.gives, sure: a.sure }], now);
      break;
    }
    case "typePiece": {
      const d = data(a.accountId);
      d.typedPieces = [...d.typedPieces.filter((p) => p.id !== a.piece.id), a.piece];
      break;
    }
    case "dropPiece": {
      const d = data(a.accountId);
      d.typedPieces = d.typedPieces.filter((p) => p.id !== a.id);
      break;
    }
    case "setWallet": {
      const d = data(a.accountId);
      d.wallet[a.currency] = Math.max(0, Math.round(a.amount));
      d.walletAt = { ...d.walletAt, [a.currency]: now };
      delete d.walletRead[a.currency];
      delete d.walletPending[a.currency];
      break;
    }
    case "keepCount": {
      const d = data(a.accountId);
      if (!a.on) {
        // What was counted so far stays, and becomes the number that no longer moves.
        d.wallet = flowNow(a.accountId)?.wallet ?? d.wallet;
        d.still = true;
      } else delete d.still;
      for (const c of Object.keys(d.wallet)) d.walletAt = { ...d.walletAt, [c]: now };
      break;
    }
    case "setHelp": {
      const d = data(a.accountId), pack = packOf(a.accountId), acc = s.accounts.find((x) => x.id === a.accountId);
      if (!pack || !acc) return old;
      const offset = offsetOf(pack, acc), last = d.help?.at(-1);
      const list = [...(d.help ?? [])];
      const going = last && !helpOver(pack, offset, last, now);
      const daily = pack.resets.find((r) => r.every === "day");
      const { begin, ...help } = a.help ?? { until: "", does: [] };
      if (going) {
        // Only another task or another amount changes what was counted so far. A name or a last day belongs to the whole of it.
        const same = a.help && [last.does, last.gives ?? {}].every((x, i) => JSON.stringify(x) === JSON.stringify([help.does, help.gives ?? {}][i]));
        // Changed before a single day was over, it is still the same agreement.
        const fresh = !daily || last.from > now || nextReset(daily, offset, last.from) > now;
        list.pop();
        if (!fresh && !same) list.push({ ...last, to: now });
        if (a.help) list.push({ ...help, from: fresh || same ? last.from : now });
      } else if (a.help) {
        // Begun again with the first day the last one had, it is the same service going on.
        const again = last && begin !== undefined && begin < gameDate(pack, offset, now) && begin === gameDate(pack, offset, chains(list).at(-1)![0]!.from);
        const from = again ? Math.min(now, helpEnds(pack, offset, last)) : now;
        if (again) list[list.length - 1] = { ...last, to: from };
        list.push({ ...help, from });
      }
      // Another first day moves the beginning of the whole service.
      const own = a.help && chains(list).at(-1);
      if (own && begin && isDay(begin) && begin !== gameDate(pack, offset, own[0]!.from)) {
        const from = dayStart(pack, offset, begin), end = own.at(-1)!;
        // Two can't look after the same days.
        if (clash(pack, offset, d, from, helpEnds(pack, offset, end), now, going ? own[0]!.from : undefined)) return old;
        const rest = own.filter((h) => h === own.at(-1) || h.to! > from);
        list.splice(list.length - own.length, own.length, { ...rest[0]!, from }, ...rest.slice(1));
      }
      d.help = list.sort((x, y) => x.from - y.from);
      break;
    }
    case "pastHelp": {
      const d = data(a.accountId), pack = packOf(a.accountId), acc = s.accounts.find((x) => x.id === a.accountId);
      if (!pack || !acc) return old;
      const offset = offsetOf(pack, acc);
      const list = chains(d.help).filter((c) => a.was === undefined || c[0]!.from !== a.was).flat();
      if (a.help) {
        const { begin, ...help } = a.help;
        if (!isDay(begin) || !isDay(help.until) || begin > help.until) return old;
        const h: Help = { ...help, from: dayStart(pack, offset, begin) };
        if (helpEnds(pack, offset, h) > now || clash(pack, offset, d, h.from, helpEnds(pack, offset, h), now, a.was)) return old;
        list.push(h);
      }
      d.help = list.sort((x, y) => x.from - y.from);
      break;
    }
    case "connect": {
      const known = packOf(a.accountId)?.connections.some((c) => c.id === a.connectionId);
      // Off by default, and only ever on after its own warning was accepted.
      if (!known || !a.warningAccepted) return old;
      s.connections[`${a.accountId}/${a.connectionId}`] = { on: true, warningAcceptedAt: now, ...(a.via && a.via !== a.accountId && { via: a.via, ...(a.agreed && { agreed: true as const }) }) };
      break;
    }
    case "agree":
      for (const id of a.connectionIds) { const c = s.connections[`${a.accountId}/${id}`]; if (c?.via) c.agreed = true; }
      break;
    case "otherAccount": {
      const acc = s.accounts.find((x) => x.id === a.accountId), { uid, name, level } = a.who;
      if (!acc) return old;
      const free = name && !s.accounts.some((x) => x !== acc && x.packId === acc.packId && x.name === name);
      // A name the person gave it stays.
      if (acc.name === "Main" || (a.was && acc.name === a.was)) acc.name = free ? name : "Main";
      acc.uid = uid;
      acc.level = level;
      delete acc.heardAs;
      s.data[acc.id] = withoutRead(data(acc.id), a.since);
      s.journal = s.journal?.map((x) => (x.accountId === acc.id && !x.typed && (x.was || x.from >= (a.since ?? Infinity)) ? { ...x, was: undefined, got: [] } : x));
      break;
    }
    case "disconnect":
      delete s.connections[`${a.accountId}/${a.connectionId}`];
      break;
    case "noteLogin": {
      const { device, again = {}, marks = {}, keep } = s.logins ?? {}, name = a.device ?? device;
      const put = <T,>(all: Record<string, T>, [k, is]: [string, T | null]) => { const next = { ...all }; if (is) next[k] = is; else delete next[k]; return next; };
      s.logins = { ...(name && { device: name }), again: a.again ? put(again, a.again) : again, marks: a.mark ? put(marks, a.mark) : marks, ...((a.keep || keep) && s.settings.keepLogins && { keep: true }) };
      break;
    }
    case "safeLogin": {
      // Never without the person's switch, whatever was on its way when they turned it off.
      if (a.is && !s.settings.keepLogins) return old;
      const { [a.slot]: _, ...rest } = s.safe ?? {}, next = a.is ? { ...rest, [a.slot]: a.is } : rest;
      if (Object.keys(next).length) s.safe = next; else delete s.safe;
      break;
    }
    case "map": {
      const d = data(a.accountId);
      d.map = changeMap(d.map, a.change);
      break;
    }
    case "redeemed": {
      const d = data(a.accountId);
      d.redeemed = { ...d.redeemed, [a.code]: { ...a.what, at: now } };
      if (a.what.how === "done" || a.what.how === "had") d.own[`codes/${a.code}`] = 1;
      const pack = packOf(a.accountId);
      if (a.what.how === "done" && pack) d.gains = addGains(d.gains, [{ at: now, id: `code-${a.code}`, name: a.code, by: "code", gives: amountsIn(pack, d.about.codes?.find((c) => c.code === a.code)?.gives ?? []), sure: "estimated" }], now);
      break;
    }
    case "importEarned": {
      const d = data(a.accountId);
      const { gains, seen } = recordGains(d, a.months, now);
      d.gains = addGains(d.gains, gains, now);
      d.seen = seen;
      for (const [month, read] of Object.entries(a.months)) d.log = { ...d.log, [month]: { ...d.log?.[month], read } };
      break;
    }
    case "typeLog": {
      const d = data(a.accountId);
      const { [a.what]: _, ...rest } = d.log?.[a.month] ?? {};
      d.log = { ...d.log, [a.month]: a.pulls === null ? rest : { ...rest, [a.what]: Math.max(0, Math.round(a.pulls)) } };
      break;
    }
    case "tempo": {
      const { [a.packId]: _, ...rest } = s.tempo ?? {};
      s.tempo = a.tempo.how === "all" ? rest : { ...rest, [a.packId]: a.tempo };
      break;
    }
    case "route":
      if (a.route) s.route = a.route;
      else delete s.route;
      break;
    case "step": {
      const r = s.route;
      const step = r?.steps[r.at];
      if (!r || !step || r.ended) return old;
      const took = (now - r.since) / 60_000 - (startsGame(r, r.at) ? s.packs[step.packId]?.pack.time?.start ?? 0 : 0);
      step.done = a.how;
      if (a.how === "yes") {
        step.took = Math.max(0, took);
        s.pace = learn(s.pace, step, took);
      }
      r.at++;
      r.since = now;
      if (r.at >= r.steps.length) r.ended = now;
      if (a.how === "left") break;
      const d = data(step.accountId);
      // A number a connection reads is left to the connection, or it would count as typed in.
      if (step.what === "stamina" && step.spends) {
        const id = step.id.slice("stamina-".length);
        if (d.stamina[id]?.source !== "typed") break;
        const live = staminaOf(staminasOf(step.accountId), d.stamina, id, now);
        const amount = Math.min(step.spends * step.count, live?.value ?? 0);
        return { ...act(s, { do: "spendStamina", accountId: step.accountId, staminaId: id, amount }, now), rev: old.rev + 1 };
      }
      if (step.what === "item") {
        const pack = packOf(step.accountId);
        const item = pack?.checklist.find((c) => c.id === step.id);
        if (!pack || !item) break;
        const server = pack.servers.find((x) => x.id === s.accounts.find((y) => y.id === step.accountId)!.server) ?? pack.servers[0]!;
        const at = d.checks[item.id];
        const had = at !== undefined && comesBack(item, pack.resets, server.utcOffset, at) > now ? d.counts[item.id] ?? item.times ?? 1 : 0;
        return { ...act(s, { do: "check", accountId: step.accountId, itemId: item.id, count: Math.min(item.times ?? 1, had + step.count) }, now), rev: old.rev + 1 };
      }
      if (step.what === "codes") for (const code of [...(d.about.codes ?? []).map((c) => c.code), ...(d.lists.codes ?? []).map((c) => c.name)]) d.own[`codes/${code}`] = 1;
      break;
    }
    case "played": {
      const account = activeAccount(s, a.packId);
      const pack = s.packs[a.packId]?.pack;
      if (!account || !pack || !(a.minutes > 0)) return old;
      s.journal = play(s.journal, { packId: a.packId, accountId: account.id, from: a.from, to: a.to, minutes: a.minutes }, lookNow(data(account.id)), (x) => gainsOf(x, pack, data(x.accountId)));
      break;
    }
    case "settleJournal": {
      const next = settled(s.journal, now, (x) => { const pack = packOf(x.accountId); return pack ? gainsOf(x, pack, data(x.accountId)) : []; });
      if (!next) return old;
      s.journal = next;
      break;
    }
    case "writeJournal": {
      const { packId, accountId, from, minutes, note } = a.session;
      if (!(minutes > 0) || !(from > 0)) return old;
      s.journal = [...(s.journal ?? []), { id: `typed-${now}`, packId, accountId, from, to: from + minutes * 60_000, minutes, typed: true as const, ...(note && { note }) }].sort((x, y) => x.from - y.from);
      break;
    }
    case "noteJournal": {
      const x = s.journal?.find((y) => y.id === a.id);
      if (!x) return old;
      if (a.note.trim()) x.note = a.note.trim();
      else delete x.note;
      break;
    }
    case "dropJournal":
      s.journal = (s.journal ?? []).filter((x) => x.id !== a.id);
      break;
    case "setLeaks":
      s.leaks = a.leaks;
      break;
    case "found": {
      const list = s.finds ?? [], next = remember(list, a.find);
      if (next === list) return old;
      s.finds = next;
      break;
    }
    case "forgetFinds":
      delete s.finds;
      break;
    case "settings":
      s.settings = { ...s.settings, ...a.change };
      if (!s.settings.keepLogins) { delete s.safe; if (s.logins?.keep) { const { keep: _, ...rest } = s.logins; s.logins = rest; } }
      break;
    case "card":
      s.settings.cards[a.card] = { ...s.settings.cards[a.card], ...a.change };
      break;
    case "grant":
      s.grants = [...s.grants.filter((g) => g.id !== a.grant.id), a.grant];
      break;
    case "revoke":
      s.grants = s.grants.filter((g) => g.id !== a.grantId);
      break;
  }
  if ("accountId" in a && old.data[a.accountId] && s.data[a.accountId]) {
    const pack = packOf(a.accountId), acc = s.accounts.find((x) => x.id === a.accountId);
    const wasted = pack && acc && addWaste(pack, acc, old.data[a.accountId]!, s.data[a.accountId]!, now);
    if (wasted) s.data[a.accountId]!.wasted = wasted;
  }
  // The savings of each day, so the months can be compared later.
  if ("accountId" in a && s.data[a.accountId]) {
    const d = s.data[a.accountId]!, was = old.data[a.accountId];
    const pack = packOf(a.accountId), acc = s.accounts.find((x) => x.id === a.accountId);
    // What was counted up to here would be forgotten with a new starting point.
    if (was && pack && acc && JSON.stringify(d.walletAt) !== JSON.stringify(was.walletAt)) d.purse = { ...d.purse, ...flowOf(pack, offsetOf(pack, acc), was, now).days };
    if (JSON.stringify(d.wallet) !== JSON.stringify(old.data[a.accountId]?.wallet ?? {})) d.purse = { ...d.purse, [dayOf(now)]: { ...d.wallet } };
  }
  s.rev = old.rev + 1;
  return s;
}

export { plainName };

/** New facts about characters, on top of what an earlier place knew and this one leaves out. */
function joinOwned(old: Owned[] = [], fresh: Owned[], some = false): Owned[] {
  const before = new Map(old.map((o) => [plainName(o.name), o]));
  const now = new Map(fresh.map((f) => [plainName(f.name), f]));
  const joined = fresh.map((f) => {
    const o = before.get(plainName(f.name));
    if (!o || o.typed) return o ?? f;
    return { ...o, ...f, ...(!f.rarity && { rarity: o.rarity }), ...(f.id.startsWith("name-") && { id: o.id, name: o.name }) };
  });
  return [...joined, ...old.filter((o) => (o.typed || some) && !now.has(plainName(o.name)))];
}

const sameName = (a: { name: string }, b: { name: string }) => a.name.toLowerCase() === b.name.toLowerCase();

/** The typed ones from `old`, then everything from `fresh` that wasn't typed. */
function keepTyped<T extends { name: string; typed?: true }>(old: T[] = [], fresh: T[]): T[] {
  const mine = old.filter((o) => o.typed);
  return [...mine, ...fresh.filter((f) => !mine.some((m) => sameName(m, f)))];
}

/** Goes on from a counter with pulls that were just made. One the person typed stays theirs. */
function countOn(d: AccountData, key: string, c: BannerDef["counters"][number], more: PullRecord[], typed: boolean) {
  let since = d.counters[key] ?? 0;
  for (const [i, r] of more.entries()) {
    since = Math.min(c.hard - 1, since + 1);
    if (r[3] !== (c.rarity ?? 5) || c.ignores?.includes(r[2])) continue;
    since = 0;
    // Whether this one was featured decides about the next.
    const wasSure = d.guaranteed[key];
    const { sure } = countOf(c, [more[i]!]);
    if (sure !== undefined) d.guaranteed[key] = wasSure ? false : sure;
  }
  d.counters[key] = since;
  if (!typed) d.counted[key] = true;
}

/** Takes over a counter from outside, or asks first if the person typed another one. */
function offerCount(d: AccountData, key: string, found: { since: number; sure?: boolean }) {
  const typed = d.counters[key] !== undefined && !d.counted[key];
  const same = d.counters[key] === found.since && (found.sure === undefined || found.sure === (d.guaranteed[key] ?? false));
  if (typed && !same) d.countPending[key] = found;
  else useCount(d, key, found);
}

function useWallet(d: AccountData, currency: string, amount: number, now: number) {
  d.wallet[currency] = amount;
  d.walletAt = { ...d.walletAt, [currency]: now };
  d.walletRead[currency] = true;
  delete d.walletPending[currency];
}

function useCount(d: AccountData, key: string, found: { since: number; sure?: boolean }) {
  d.counters[key] = found.since;
  if (found.sure !== undefined) d.guaranteed[key] = found.sure;
  d.counted[key] = true;
  delete d.countPending[key];
}

/** From here on this counter is the person's own. */
function typedCount(d: AccountData, key: string) {
  delete d.counted[key];
  delete d.countPending[key];
}

/** What is left of an account's data without anything a website said about it. Pulls stay: they come from the game on this PC, and nobody gets old ones back. So does the bag, for the same reason.
 *  Days and guesses don't say where they come from, so those go that are younger than `since`. */
function withoutRead(d: AccountData, since = Infinity): AccountData {
  const keep = <T,>(all: Record<string, T> | undefined, ok: (k: string, v: T) => unknown) => Object.fromEntries(Object.entries(all ?? {}).filter(([k, v]) => ok(k, v)));
  const day = since < Infinity ? new Date(since).toISOString().slice(0, 10) : "9999", typed = <T extends { typed?: true }>(all?: T[]) => all?.filter((x) => x.typed);
  // Whoever looked last at a task says whose tick it is.
  const theirs = new Set([...Object.keys(d.backRead ?? {}), ...Object.entries(d.rounds ?? {}).flatMap(([k, all]) => { const last = all.at(-1); return last && last.by !== "me" ? [k] : []; })]), mine = (k: string) => !theirs.has(k);
  const { owned, areas, needs, events: _1, trials: _2, running: _3, marks: _4, got: _5, ...rest } = d.about, used = Object.entries(d.redeemed ?? {}).flatMap(([code, r]) => (r.how === "done" || r.how === "had" ? [`codes/${code}`] : []));
  const about = { ...rest, ...Object.fromEntries(Object.entries({ owned: typed(owned), areas: typed(areas), needs: typed(needs) }).filter(([, v]) => v?.length)) };
  return {
    ...d, about, aboutAt: keep(d.aboutAt as Record<string, number>, (k) => k in rest),
    stamina: keep(d.stamina, (_, e) => e.source === "typed"), pending: {}, caps: keep(d.caps, (k) => !d.capsRead[k]), capsRead: {},
    wallet: keep(d.wallet, (k) => !d.walletRead[k]), walletAt: keep(d.walletAt, (k) => !d.walletRead[k]), walletRead: {}, walletPending: {},
    checks: keep(d.checks, mine), counts: keep(d.counts, mine), backRead: {}, rounds: Object.fromEntries(Object.entries(d.rounds ?? {}).map(([k, all]) => [k, all.filter((r) => r.by === "me")]).filter(([, all]) => all!.length)),
    own: keep(d.own, (k) => !used.includes(k)), redeemed: {}, seen: {},
    gains: d.gains?.filter((g) => g.by === "done" && mine(g.id)), plays: d.plays?.filter((p) => p.to < since),
    log: Object.fromEntries(Object.entries(d.log ?? {}).flatMap(([m, { read: _, ...l }]) => (Object.keys(l).length ? [[m, l]] : []))),
    wasted: Object.fromEntries(Object.entries(d.wasted ?? {}).map(([k, days]) => [k, keep(days, (x) => x < day)])), purse: Object.fromEntries(Object.entries(d.purse ?? {}).flatMap(([x, had]) => { const left = x < day ? had : keep(had, (k) => !d.walletRead[k]); return Object.keys(left).length ? [[x, left]] : []; })),
  };
}

export const isOn = (s: AppState, accountId: string, connectionId: string) =>
  s.connections[`${accountId}/${connectionId}`]?.on === true;

/** Leaks that may be shown. Empty when the switch is off, everywhere in the app. */
export function visibleLeaks(s: AppState): Leak[] {
  if (!s.settings.showLeaks) return [];
  const told = Object.entries(s.live ?? {}).flatMap(([packId, l]) => [
    ...(l.newcomers ?? []).map(({ id, name, kind, version, about, face, art, since, sources }): Leak => ({ id, packId, kind: kind === "character" ? "Character" : "Weapon", name, note: "", source: sources?.[0]?.name ?? "", url: sources?.[0]?.url, fetched: since ?? "", version, about, face, art })),
    ...(l.leaks ?? []).map(({ at, by, version, since: _, ...x }): Leak => ({ ...x, packId, source: by ?? x.id.split("/")[0]!.replaceAll("_", " "), fetched: at, version: version ?? "" })),
  ]);
  return [...s.leaks, ...told].filter((l) => s.packs[l.packId]?.enabled);
}

export function activeAccount(s: AppState, packId: string): Account | undefined {
  return s.accounts.find((a) => a.id === s.active[packId]) ?? s.accounts.find((a) => a.packId === packId);
}

/**
 * What a connected app may read. Built from nothing, adding only what was granted,
 * so logins and switches can never slip through.
 */
export function viewForApp(s: AppState, grantId: string) {
  const g = s.grants.find((x) => x.id === grantId);
  if (!g) return null;
  const games = g.packIds
    .filter((id) => s.packs[id]?.enabled)
    .map((id) => {
      const { pack } = s.packs[id]!;
      const accounts = s.accounts.filter((a) => a.packId === id).map((a) => {
        const d = s.data[a.id] ?? emptyData();
        return {
          name: a.name,
          server: a.server,
          ...(g.scopes.includes("stamina") && { stamina: d.stamina }),
          ...(g.scopes.includes("checklist") && { checklist: d.checks, counts: d.counts }),
          ...(g.scopes.includes("pulls") && { counters: d.counters, guaranteed: d.guaranteed, savings: d.wallet, history: d.pulls }),
          ...(g.scopes.includes("collection") && { characters: d.about.owned ?? [], bag: d.about.bag, areas: d.about.areas ?? [], events: d.about.events ?? [], challenges: d.about.trials ?? [] }),
          ...(g.scopes.includes("plans") && { goals: d.goals, needs: d.about.needs ?? [], saving: d.plan }),
        };
      });
      return { id, name: pack.name, ...(g.scopes.includes("resets") && { resets: pack.resets }), accounts };
    });
  const leaks = g.scopes.includes("leaks") ? visibleLeaks(s).filter((l) => g.packIds.includes(l.packId)) : [];
  return { games, leaks: leaks.map((l) => ({ ...l, status: "leaked, unconfirmed" })) };
}

/** Shortcuts that came with a newer version make room for the ones somebody had already chosen. */
function keysOf(fresh: Settings["hotkeys"], saved?: Partial<Settings["hotkeys"]>): Settings["hotkeys"] {
  const all = { ...fresh, ...saved };
  for (const k of Object.keys(fresh) as (keyof typeof fresh)[]) if (!saved?.[k] && takenBy(all, k, all[k])) all[k] = `Ctrl+${all[k]}`;
  return all;
}

/** Reads a saved file or backup. Refuses anything it doesn't understand. */
export function readState(text: string): AppState | null {
  try {
    const v = JSON.parse(text) as AppState;
    if (v?.schema !== 1 || !Array.isArray(v.accounts) || typeof v.packs !== "object" || !v.settings?.cards) return null;
    const fresh = newState();
    // A game piece from an older version that no longer fits is taken out. What was typed for it stays.
    const packs = Object.fromEntries(Object.entries(v.packs).filter(([, p]) => "pack" in checkPack(p?.pack)));
    const data = Object.fromEntries(Object.entries(v.data ?? {}).map(([id, d]) => [id, withFreshCounts({ ...emptyData(), ...d })]));
    // A look that no longer exists falls back to the standard one.
    const style = STYLE_IDS.includes(v.settings.style) ? v.settings.style : fresh.settings.style;
    const cards = { ...fresh.settings.cards, ...v.settings.cards };
    // Where it stood before 1.5, two kinds of stamina reached into it.
    if (cards.checklist.x === 0.02 && cards.checklist.y === 0.48) cards.checklist = { ...cards.checklist, y: fresh.settings.cards.checklist.y };
    // And before 2.0, a long list of resets lay under it.
    if (cards.pulls.x === 0.98 && cards.pulls.y === 0.55) cards.pulls = { ...cards.pulls, y: fresh.settings.cards.pulls.y };
    return { ...fresh, ...v, packs, data, settings: { ...fresh.settings, ...v.settings, style, reminders: { ...fresh.settings.reminders, ...v.settings.reminders }, hotkeys: keysOf(fresh.settings.hotkeys, v.settings.hotkeys), guide: { ...fresh.settings.guide, ...v.settings.guide }, voice: { ...fresh.settings.voice, ...v.settings.voice }, solid: { ...fresh.settings.solid, ...v.settings.solid }, size: { ...fresh.settings.size, ...v.settings.size }, cards } };
  } catch {
    return null;
  }
}

/** A backup never carries connection switches or logins, so restoring one can't turn anything on. What the server said isn't in it either, because it comes again by itself. */
export const backupText = (s: AppState) => JSON.stringify({ ...s, live: undefined, sync: undefined, clashes: undefined, safe: undefined, logins: undefined, settings: { ...s.settings, keepLogins: false }, data: Object.fromEntries(Object.entries(s.data).map(([id, d]) => [id, withoutAuto(d)])), connections: {}, grants: [] }, null, 2);
