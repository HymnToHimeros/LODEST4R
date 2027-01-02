import { useState } from "preact/hooks";
import type { Store } from "../core/host";
import { checkPack } from "../core/pack";
import { isOn } from "../core/state";
import type { AppState, FeatureId, GamePack } from "../core/types";
import { available, homeServer } from "../ui/catalog";
import type { Connector } from "../ui/connections";
import type { Starts } from "../ui/starts";
import { ChangeArt } from "../../design/screens/ArtPicker";
import { move } from "../../design/screens/move";
import { useKept } from "../../design/screens/parts";
import type { Game } from "../../design/screens/types";
import { Picture } from "../../design/screens/Picture";
import { skinFor } from "../../design/skins";
import { Dialog, Pick, Switch } from "../ui/parts";
import { AccountsOf } from "./settings/Accounts";

const NAMES: Record<FeatureId, string> = { stamina: "stamina", checklist: "checklist", resets: "reset timers", pulls: "pull counter" };
const and = (l: string[]) => (l.length < 2 ? l.join("") : `${l.slice(0, -1).join(", ")} and ${l.at(-1)}`);
const first = (s: string) => s.slice(0, 1).toUpperCase() + s.slice(1);

/** A game's own icon, or its letter without one. */
const Badge = ({ pack, icon, size = 60 }: { pack: GamePack; icon?: string; size?: number }) => <span class="badge">{icon ? <Picture of={icon} width={size} /> : pack.badge}</span>;

/** Which games are slotted in, and everything there is to set for the one that is picked. */
export function Games({ store, state, connector, icons, games, starts, manage, wires }: { store: Store; state: AppState; connector: Connector; starts?: Starts; icons: (id: string) => string | undefined; games: Game[]; /** Opens a game's account manager. */ manage: (gameId: string) => void; /** Opens a game's connections. */ wires: (gameId: string) => void }) {
  const [at, pick] = useKept("settings/game", "");
  const [removing, setRemoving] = useState<GamePack | null>(null);
  const slots = Object.values(state.packs).sort((a, b) => skinFor(a.pack.id).order - skinFor(b.pack.id).order), slot = slots.find((s) => s.pack.id === at) ?? slots[0];
  // The made-up games are for trying things out while building, and never reach the finished program.
  const rest = available.filter((p) => !state.packs[p.id] && (!p.madeUp || (import.meta.env.DEV && location.hash === "#test"))).sort((a, b) => Number(a.madeUp ?? false) - Number(b.madeUp ?? false) || skinFor(a.id).order - skinFor(b.id).order);
  const trying = (what: string, job: Promise<unknown>) => job.catch((e: Error) => store.say(`${what} ${e.message}`));

  async function remove(pack: GamePack, data: "keep" | "delete") {
    setRemoving(null);
    await trying("A login couldn't be erased.", connector.forgetAll(pack, state.accounts.filter((a) => a.packId === pack.id)));
    await store.do({ do: "removePack", packId: pack.id, data });
  }

  return (
    <>
      {slots.length > 1 && <div class="which-game" role="group" aria-label="Which game">{slots.map(({ pack, enabled }) => <button key={pack.id} type="button" class={enabled ? "" : "off"} aria-pressed={pack.id === slot!.pack.id} title={pack.name} aria-label={pack.name} onClick={() => move(() => pick(pack.id))}><Badge pack={pack} icon={icons(pack.id)} /></button>)}</div>}
      {slot && <OneGame key={slot.pack.id} {...{ store, state, connector, starts, manage, wires, slot }} game={games.find((g) => g.content.id === slot.pack.id)} remove={() => setRemoving(slot.pack)} />}

      <section class="shelf">
        {rest.length > 0 && <h2>Ready to slot in</h2>}
        {rest.map((p) => (
          <div class="connection" key={p.id}>
            <Badge pack={p} icon={icons(p.id)} />
            <div><strong>{p.name}</strong><p>{p.madeUp ? "A made-up game for testing." : `Game data ${p.version}`}</p></div>
            <button type="button" onClick={() => { void store.do({ do: "addPack", pack: p, server: homeServer(p) }); pick(p.id); }}>Add</button>
          </div>
        ))}
        <label class="file" for="pack-file">Add a game from a file
          <input id="pack-file" type="file" accept=".json,application/json" onChange={async (e) => {
            const box = e.currentTarget;
            const f = box.files?.[0];
            if (!f) return;
            let raw: unknown = null;
            try { raw = JSON.parse(await f.text()); } catch { /* checkPack explains it */ }
            const r = checkPack(raw);
            box.value = "";
            if ("problems" in r) store.say(`That game wasn't added. ${r.problems.join(" ")}`);
            else if (store.state.packs[r.pack.id]) await store.do({ do: "updatePack", pack: r.pack });
            else await store.do({ do: "addPack", pack: r.pack, server: homeServer(r.pack) });
          }} />
        </label>
      </section>

      {removing && (
        <Dialog title={`Remove ${removing.name}?`} onClose={() => setRemoving(null)}>
          <p>Your other games stay as they are. Any saved login for this game is erased. If you use a LODEST4R account, deleting everything deletes it on your other devices too. Keeping it only takes the game off this computer.</p>
          <div class="buttons column">
            <button type="button" onClick={() => remove(removing, "keep")}>Remove, but keep what I saved</button>
            <button type="button" class="danger" onClick={() => remove(removing, "delete")}>Remove and delete everything</button>
            <button type="button" class="quiet" onClick={() => setRemoving(null)}>Cancel</button>
          </div>
        </Dialog>
      )}
    </>
  );
}

function OneGame({ store, state, connector, starts, manage, wires, slot: { pack, enabled }, game, remove }: { store: Store; state: AppState; connector: Connector; starts?: Starts; manage: (gameId: string) => void; wires: (gameId: string) => void; slot: AppState["packs"][string]; game?: Game; remove: () => void }) {
  const has = (Object.keys(NAMES) as FeatureId[]).filter((f) => pack.features[f] !== "absent").map((f) => NAMES[f] + (pack.features[f] === "manual" ? " (you type it in)" : ""));
  const mine = state.accounts.filter((a) => a.packId === pack.id), on = pack.connections.filter((c) => mine.some((a) => isOn(state, a.id, c.id))).map((c) => c.name);
  return (
    <section class={`one-game ${enabled ? "" : "off"}`} aria-label={pack.name}>
      <header>
        <div><h2>{pack.name}</h2><p>{enabled ? `${first(and(has))}.` : "Switched off. What you saved is still here."}</p></div>
        <Switch id={`on-${pack.id}`} on={enabled} label={`${pack.name} on`} onChange={(on) => store.do({ do: "togglePack", packId: pack.id, on })} />
      </header>
      {enabled && <>
        <ul class="rows">
          {game?.tempo && (
            <li class="with-pick">
              <span>How much of it you want to do{game.tempo.how !== "all" && <small>{game.tempo.how === "rest" ? `No list and no reminders${game.tempo.until ? ` until ${game.tempo.until}, when a new version begins` : ""}.` : "Daily things, stamina, events and codes. Weekly rounds and hard challenges stay out of your lists."}{game.tempo.missed && ` Leaves ${game.tempo.missed} behind, estimated.`}</small>}</span>
              <Pick label={`How much of ${pack.name} you want to do`} of={[["all", "Everything"], ["essentials", "The essentials"], ["rest", "Take a rest"]]} at={game.tempo.how} set={(how) => game.tempo!.set(how)} />
            </li>
          )}
          {starts?.found.has(pack.id) && <Place pack={pack} starts={starts} />}
          <li><span>Where its numbers come from<small>{on.length ? on.join(", ") : "You type everything in"}</small></span><button type="button" class="quiet small" onClick={() => wires(pack.id)}>Connections</button></li>
        </ul>
        {game && <AccountsOf store={store} state={state} connector={connector} game={game} manage={manage} />}
      </>}
      <footer>
        {game && <ChangeArt game={game} spot={{ icon: true }} label="Change icon" />}
        <button type="button" class="link" onClick={remove}>Remove this game</button>
        <small>Game data {pack.version}</small>
      </footer>
    </section>
  );
}

const BY = { chosen: "With the file you chose", steam: "Through Steam", epic: "Through the Epic Games Store", game: "Found on this PC", maker: "Through its own launcher" } as const;

/** Where the game is on this PC, and choosing the file by hand. */
function Place({ pack, starts }: { pack: GamePack; starts: Starts }) {
  const f = starts.found.get(pack.id)!;
  return (
    <>
      <li class="place">
        <span>How it starts<small>{f.by ? BY[f.by] : "Not found on this PC"}{f.by && f.version ? `, version ${f.version}` : ""}</small>{f.path && <small class="path" title={f.path}>{f.path}</small>}</span>
        {f.rights === "given" && <button type="button" class="link" title="It starts without Windows asking. This takes that back for all games." onClick={() => void starts.askAgain()}>Let Windows ask again</button>}
        {f.by === "chosen" && <button type="button" class="link" onClick={() => void starts.forget(pack.id)}>Find it by itself</button>}
        <button type="button" class="quiet small" onClick={() => void starts.choose(pack.id)}>{f.by ? "Choose another file" : "Choose the file"}</button>
      </li>
      {f.direct != null && (
        <li class="direct">
          <span>Start it without its launcher<small>One press runs the game straight away. The game's maker can ban an account for starting it this way. Off starts it the normal way</small></span>
          <Switch id={`direct-${pack.id}`} on={f.direct} label={`Start ${pack.name} without its launcher`} onChange={(on) => void starts.direct(pack.id, on)} />
        </li>
      )}
    </>
  );
}
