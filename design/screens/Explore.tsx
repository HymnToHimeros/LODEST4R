import { Ground, Hall } from "./Ground";
import { Form, Head, Sure, Tabs, useKept, type PageProps } from "./parts";
import type { Game, GameContent } from "./types";

type Area = NonNullable<GameContent["backlog"]>["areas"][number];

/** Every region on a small clock of its own. */
export function Regions({ game, areas, open }: { game: Game; areas: Area[]; open: (a: Area) => void }) {
  const { Dial } = game.skin;
  return (
    <ul class="regions">
      {areas.map((a) => (
        <li key={a.id ?? a.name}><button type="button" title={a.note} onClick={() => open(a)}>
          <Dial share={a.share}><b>{a.tally ? a.tally[0] : Math.floor(a.share * 100)}</b><span>{a.tally ? `of ${a.tally[1]}` : "%"}</span></Dial>
          <strong>{a.name}</strong>
        </button></li>
      ))}
    </ul>
  );
}

export function Explore({ game, map, offer }: PageProps) {
  const { name, backlog: b, pulls } = game.content;
  const [view, show] = useKept(`${name}/explore`, map ? "map" : "areas");
  const tabs: [string, string][] = [["map", "Map"], ["areas", "Areas"]];
  if (!b || (view === "map" && map)) return map ? <><Head title="Explore" tabs={b && tabs} at={view} go={show} />{map()}</> : null;
  const { act } = game, { Dial } = game.skin;
  const share = b.areas.reduce((n, a) => n + a.share, 0) / Math.max(1, b.areas.length), whole = b.areas.filter((a) => a.share >= 1).length;
  return (
    <>
      <Ground game={game} place="world" />
      <Hall game={game} title="Explore" share={share} now={`${Math.floor(share * 100)}%`} of="explored">
        {map && <Tabs label="Explore" of={tabs} at={view} go={show} />}
        {b.chests ? <p class="say">At least <strong>{b.chests.pulls} {(b.chests.pulls === 1 ? pulls?.one : pulls?.many)?.toLowerCase()}</strong> still {b.chests.pulls === 1 ? "lies" : "lie"} in chests.</p>
          : <p class="say">{b.areas.length === 0 ? "No areas yet." : whole === b.areas.length ? "Every area you have is finished." : b.areas.length === 1 ? "It isn't finished yet." : `${whole || "None"} of ${b.areas.length} areas ${whole === 1 ? "is" : "are"} finished.`}</p>}
        {b.areas.length === 0 && <p>{map ? "Mark something on the map, or type an area in below." : "Type one in below."}</p>}
      </Hall>
      {offer}
      {b.chests && <p class="lede">About <strong>{b.chests.worth}</strong>, counting the least each kind of chest gives, in the areas you have marked on the map. What quests give comes on top.{b.chests.best.length > 0 && <> Most is left in {b.chests.best.map((a, i) => <>{i > 0 && ", "}<strong>{a.name}</strong> ({a.worth})</>)}.</>} <Sure>Estimated</Sure></p>}
      <ul class="lands">
        {b.areas.map((a) => (
          <li key={a.id ?? a.name} class={a.full ? "whole" : ""}>
            <Dial share={a.share}><b>{a.tally ? a.tally[0] : Math.floor(a.share * 100)}</b><span>{a.tally ? `of ${a.tally[1]}` : "%"}</span></Dial>
            <div><h2>{a.name}</h2><p>{a.note ?? "Explored"}</p>
              {a.parts && <details class="area-parts"><summary>{a.parts.length} {a.parts.length === 1 ? "area" : "areas"}</summary><ul>{a.parts.map((p) => <li key={p.name} class={(p.share ?? 0) >= 1 ? "whole" : ""}><span>{p.name}</span><small>{p.note}</small></li>)}</ul></details>}
            </div>
            {a.typed && <button type="button" class="link" aria-label={`Remove ${a.name}`} onClick={() => act.dropArea(a.id!)}>Remove</button>}
          </li>
        ))}
      </ul>
      <details class="by-hand"><summary>Type an area in</summary>
        <Form id="area" button="Set" fields={[{ name: "name", label: "Area" }, { name: "share", label: "Percent", max: 100 }]} send={(v) => act.setArea(v.name!, Number(v.share))} />
      </details>
      {b.read && <p class="note">{b.read}</p>}
    </>
  );
}
