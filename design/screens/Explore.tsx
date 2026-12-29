import { Dial } from "./Orbit";
import { Form, Head, Sure, useKept, type PageProps } from "./parts";

export function Explore({ game, map, offer }: PageProps) {
  const { name, backlog: b } = game.content;
  const [view, show] = useKept(`${name}/explore`, map ? "map" : "areas");
  if (!b) return map ? <><Head title="Explore" />{map()}</> : null;
  const { act } = game;
  return (
    <>
      <Head title="Explore" tabs={map && [["map", "Map"], ["areas", "Areas"]]} at={view} go={show} />
      {view === "map" && map ? map() : (
        <>
          {offer}
          {b.areas.length === 0 && <section class="start"><h2>No areas yet</h2><p>{map ? "Mark something on the map, or type an area in below." : "Type one in below."}</p></section>}
          {b.chests && <section class="effort"><p class="huge">{b.chests.pulls}<span>{(b.chests.pulls === 1 ? game.content.pulls?.one : game.content.pulls?.many)?.toLowerCase()} at least still {b.chests.pulls === 1 ? "lies" : "lie"} in chests</span></p><p>About <strong>{b.chests.worth}</strong>, counting the least each kind of chest gives, in the areas you have marked on the map. What quests give comes on top.{b.chests.best.length > 0 && <> Most is left in {b.chests.best.map((a, i) => <>{i > 0 && ", "}<strong>{a.name}</strong> ({a.worth})</>)}.</>} <Sure>Estimated</Sure></p></section>}
          <ul class="areas">
            {b.areas.map((a) => (
              <li key={a.id ?? a.name} class={a.full ? "whole" : ""}>
                <Dial share={a.share}>{a.tally ? <><b>{a.tally[0]}</b><span>of {a.tally[1]}</span></> : <><b>{Math.floor(a.share * 100)}</b><span>%</span></>}</Dial>
                <div><h2>{a.name}</h2><small>{a.note ?? "Explored"}</small>
                  {a.parts && <details class="area-parts"><summary>{a.parts.length} {a.parts.length === 1 ? "area" : "areas"}</summary><ul>{a.parts.map((p) => <li key={p.name} class={(p.share ?? 0) >= 1 ? "whole" : ""}><span>{p.name}</span><small>{p.note}</small></li>)}</ul></details>}
                </div>
                {a.typed && <button type="button" class="quiet small" aria-label={`Remove ${a.name}`} onClick={() => act.dropArea(a.id!)}>×</button>}
              </li>
            ))}
          </ul>
          <details class="by-hand"><summary>Type an area in</summary>
            <Form id="area" button="Set" fields={[{ name: "name", label: "Area" }, { name: "share", label: "Percent", max: 100 }]} send={(v) => act.setArea(v.name!, Number(v.share))} />
          </details>
          {b.read && <p class="note">{b.read}</p>}
        </>
      )}
    </>
  );
}
