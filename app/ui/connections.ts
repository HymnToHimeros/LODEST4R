import type { Host, Store } from "../core/host";
import { comesBack } from "../core/calc";
import { NeedsPerson, type Connection } from "../core/connection";
import { isOn } from "../core/state";
import type { Account, AppState, GamePack } from "../core/types";
import { connectionModule } from "./catalog";

type Find = (id: string) => Connection | undefined;
const loginKey = (account: Account, loginId: string) => `${account.id}_${loginId}`;

/** Runs the connections a person switched on. It knows no game and no website by name. */
export class Connector {
  /** When each one may run by itself again. */
  private next = new Map<string, number>();
  private busy = new Set<string>();
  private store: Store;
  private host: Host;
  private find: Find;

  constructor(store: Store, host: Host, find: Find = connectionModule) {
    this.store = store;
    this.host = host;
    this.find = find;
  }

  /** Another connection of this account that already uses the same login. */
  private sharing(state: AppState, pack: GamePack, account: Account, id: string) {
    const login = this.find(id)?.login?.id;
    return pack.connections.some((c) => c.id !== id && isOn(state, account.id, c.id) && login !== undefined && this.find(c.id)?.login?.id === login);
  }

  async turnOn(pack: GamePack, account: Account, id: string) {
    const c = this.find(id);
    if (!c) throw new Error("This version of LODEST4R doesn't include it.");
    if (c.login && !this.sharing(this.store.state, pack, account, id)) await this.host.signIn(loginKey(account, c.login.id), c.login);
    await this.store.do({ do: "connect", accountId: account.id, connectionId: id, warningAccepted: true });
    this.next.delete(`${account.id}/${id}`);
  }

  async turnOff(pack: GamePack, account: Account, id: string) {
    const login = this.find(id)?.login;
    if (login && !this.sharing(this.store.state, pack, account, id)) await this.host.forgetLogin(loginKey(account, login.id));
    await this.store.do({ do: "disconnect", accountId: account.id, connectionId: id });
  }

  /** Erases every login of a game that is being taken out. */
  async forgetAll(pack: GamePack, accounts: Account[]) {
    for (const a of accounts) for (const id of new Set(pack.connections.flatMap((c) => this.find(c.id)?.login?.id ?? []))) await this.host.forgetLogin(loginKey(a, id));
  }

  async run(pack: GamePack, account: Account, id: string) {
    const key = `${account.id}/${id}`;
    const c = this.find(id);
    if (!c) throw new Error("This version of LODEST4R doesn't include it.");
    if (this.busy.has(key)) return;
    this.busy.add(key);
    this.next.set(key, Date.now() + c.everyMinutes * 60_000);
    try {
      const got = await c.run(pack, account.server, (a) => {
        if (!c.login) throw new Error("This connection has no login to ask with.");
        return this.host.ask(loginKey(account, c.login.id), a);
      });
      // Switched off while it was asking: the answer no longer counts.
      if (!isOn(this.store.state, account.id, id)) return;
      await this.store.do(
        ...(got.stamina ?? []).map((r) => ({ do: "importStamina" as const, accountId: account.id, ...r })),
        ...(got.done ?? []).map((r) => ({ do: "importDone" as const, accountId: account.id, ...r })),
      );
    } catch (e) {
      // Wait an hour after a hiccup. If only the person can fix it, stop asking until they do.
      this.next.set(key, e instanceof NeedsPerson ? Infinity : Date.now() + 3_600_000);
      throw e;
    } finally {
      this.busy.delete(key);
    }
  }

  /** Runs whatever is due. Called again and again while the app is open. */
  async tick(now = Date.now()) {
    const { state } = this.store;
    for (const { pack, enabled } of Object.values(state.packs)) {
      if (!enabled) continue;
      for (const account of state.accounts.filter((a) => a.packId === pack.id)) {
        for (const def of pack.connections) {
          const c = this.find(def.id);
          if (!c || !isOn(state, account.id, def.id) || (this.next.get(`${account.id}/${def.id}`) ?? 0) > now) continue;
          const item = pack.checklist.find((x) => x.id === c.untilDone);
          const at = item && state.data[account.id]?.checks[item.id];
          const offset = (pack.servers.find((s) => s.id === account.server) ?? pack.servers[0]!).utcOffset;
          if (item && at !== undefined && comesBack(item, pack.resets, offset, at) > now) continue;
          await this.run(pack, account, def.id).catch((e: Error) => this.store.say(`${def.name} for ${account.name}: ${e.message}`));
        }
      }
    }
  }
}
