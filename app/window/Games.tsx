import { useState } from "preact/hooks";
import type { Store } from "../core/host";
import { checkPack } from "../core/pack";
import type { AppState, FeatureId, GamePack } from "../core/types";
import { available, homeServer } from "../ui/catalog";
import type { Connector } from "../ui/connections";
import type { Starts } from "../ui/starts";
import { ChangeArt } from "../../design/screens/ArtPicker";
import type { Game } from "../../design/screens/types";
import { Picture } from "../../design/screens/Picture";
import { skinFor } from "../../design/skins";
import { Dialog, Switch } from "../ui/parts";

const NAMES: Record<FeatureId, string> = { stamina: "Stamina", checklist: "Checklist", resets: "Reset timers", pulls: "Pull counter" };

/** A game's own icon, or its letter without one. */
const Badge = ({ pack, icon }: { pack: GamePack; icon?: string }) => <span class="badge">{icon ? <Picture of={icon} width={60} /> : pack.badge}</span>;

/** Which games are slotted in. */
export function Games({ store, state, connector, icons, games, starts }: { store: Store; state: AppState; connector: Connector; starts?: Starts; icons: (id: string) => string | undefined; games: Game[] }) {
  const [removing, setRemoving] = useState<GamePack | null>(null);
  const slots = Object.values(state.packs);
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
      <div class="slots-in">{slots.map(({ pack, enabled }) => {
        const game = games.find((g) => g.content.id === pack.id);
        return (
          <section class={`slot ${enabled ? "" : "off"}`} key={pack.id} aria-label={pack.name}>
            <header>
              <Badge pack={pack} icon={icons(pack.id)} />
              <div><h2>{pack.name}</h2><p>{enabled ? "" : "Switched off. "}<small>Game data {pack.version}</small></p></div>
              <Switch id={`on-${pack.id}`} on={enabled} label={`${pack.name} on`} onChange={(on) => store.do({ do: "togglePack", packId: pack.id, on })} />
            </header>
            <p class="can">
              {(Object.keys(NAMES) as FeatureId[]).filter((f) => pack.features[f] !== "absent").map((f) => NAMES[f] + (pack.features[f] === "manual" ? " (you type it in)" : "")).join(", ")}
            </p>
            {enabled && game?.tempo && (
              <div class="tempo">
                <span>I want to do</span>
                <div class="chips" role="group" aria-label={`How much of ${pack.name} you want to do`}>{([["all", "Everything"], ["essentials", "The essentials"], ["rest", "Take a rest"]] as const).map(([how, name]) => <button key={how} type="button" aria-pressed={game.tempo!.how === how} onClick={() => game.tempo!.set(how)}>{name}</button>)}</div>
                {game.tempo.how !== "all" && <small>{game.tempo.how === "rest" ? `No list and no reminders${game.tempo.until ? ` until ${game.tempo.until}, when a new version begins` : ""}.` : "Daily things, stamina, events and codes. Weekly rounds and hard challenges stay out of your lists."}{game.tempo.missed && ` Leaves ${game.tempo.missed} behind, estimated.`}</small>}
              </div>
            )}
            {enabled && starts?.found.has(pack.id) && <Place pack={pack} starts={starts} />}
            <div class="buttons">
              {game && <ChangeArt game={game} spot={{ icon: true }} label="Change icon" />}
              <button type="button" class="quiet" onClick={() => setRemoving(pack)}>Remove</button>
            </div>
          </section>
        );
      })}</div>

      <section class="shelf">
        <h2>{rest.length ? "Ready to slot in" : "Everything is slotted in"}</h2>
        {rest.map((p) => (
          <div class="connection" key={p.id}>
            <Badge pack={p} icon={icons(p.id)} />
            <div><strong>{p.name}</strong><p>{p.madeUp ? "A made-up game for testing." : `Game data ${p.version}`}</p></div>
            <button type="button" onClick={() => store.do({ do: "addPack", pack: p, server: homeServer(p) })}>Add</button>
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
          <p>Your other games stay as they are. Any saved login for this game is erased.</p>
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

const BY = { chosen: "Starts with the file you chose", steam: "Starts through Steam", epic: "Starts through the Epic Games Store", game: "Found on this PC", maker: "Starts through its own launcher" } as const;

/** Where the game is on this PC, and choosing the file by hand. */
function Place({ pack, starts }: { pack: GamePack; starts: Starts }) {
  const f = starts.found.get(pack.id)!;
  return (
    <>
      <p class="place">
        <span>{f.by ? BY[f.by] : "Not found on this PC"}{f.by && f.version ? `, version ${f.version}` : ""}{f.path && <small title={f.path}>{f.path}</small>}</span>
        <button type="button" class="link" onClick={() => void starts.choose(pack.id)}>{f.by ? "Choose another file" : "Choose the file"}</button>
        {f.rights === "given" && <button type="button" class="link" title="It starts without Windows asking. This takes that back for all games." onClick={() => void starts.askAgain()}>Let Windows ask again</button>}
        {f.by === "chosen" && <button type="button" class="link" onClick={() => void starts.forget(pack.id)}>Find it by itself</button>}
      </p>
      {f.direct != null && (
        <div class="direct">
          <Switch id={`direct-${pack.id}`} on={f.direct} label={`Start ${pack.name} without its launcher`} onChange={(on) => void starts.direct(pack.id, on)} />
          <label for={`direct-${pack.id}`}>Start it without its launcher<small>One press runs the game straight away. The game's maker can ban an account for starting it this way. Off starts it the normal way.</small></label>
        </div>
      )}
    </>
  );
}
