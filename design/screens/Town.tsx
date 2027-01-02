import { Ground, Hall } from "./Ground";
import { Amount, Panel, Sure, type PageProps } from "./parts";

/** What a slow stamina is worth, what earns by itself, and how well known somebody is in the city. */
export function Town({ game, offer }: PageProps) {
  const { town: t, energies } = game.content;
  if (!t) return null;
  const { act } = game;
  const e = energies.find((x) => x.id === t.energy);
  const { standing: s } = t, has = e?.now ?? 0;
  return (
    <>
      <Ground game={game} place="town" />
      <Hall game={game} title={t.name} share={e ? has / e.cap : 0} now={e?.now ?? "–"} of={e && `of ${e.cap}`} sign={t.energy}>
        <p class="say"><strong>{t.worth}</strong> {t.unit}</p>
        <p>{t.note} <Sure>{t.sure}</Sure></p>
      </Hall>
      {offer}
      <ul class="tickets" aria-label={`Ways to spend ${e?.name ?? "it"}`}>
        {t.ways.map((w) => (
          <li key={w.name} class={has < w.cost ? "out-of-reach" : ""}>
            <p class="cost"><b>{w.cost}</b></p>
            <div><h3>{w.name}</h3><p>{w.note}</p></div>
            <footer><p><strong>{w.gain}</strong><small>{w.times}</small></p><button type="button" class="quiet small" disabled={has < w.cost} onClick={() => act.spend(t.energy, w.cost)}>Did it</button></footer>
          </li>
        ))}
      </ul>
      <Panel title="Property" side={t.waiting.value !== "0" ? undefined : t.waiting.note}>
        {t.waiting.value !== "0" && <div class="waiting"><p class="say"><strong>{t.waiting.value}</strong> {t.waiting.what}</p><p>{t.waiting.note}</p><button type="button" onClick={() => act.own?.("town", "collected", 1)}>Collected</button></div>}
        <ul class="ledger">{t.owned.map((o) => <li key={o.id} class={o.own ? "" : "not-yet"}><p><strong>{o.name}</strong><small>{o.note}</small></p><b>{o.earns}</b><button type="button" class="quiet small" aria-pressed={o.own} onClick={() => act.own?.("town", o.id, o.own ? 0 : 1)}>{o.own ? "Yours" : "I have it"}</button></li>)}</ul>
      </Panel>
      <Panel title={s.name} side={`Level ${s.level}`}>
        {s.next !== undefined && <span class="track" style={{ "--at": s.now / s.next }} />}
        <p class="note">{s.next !== undefined && <><b>{s.now.toLocaleString("en-GB")}</b> of {s.next.toLocaleString("en-GB")} to level {s.level + 1}. </>}{s.note}</p>
        <details class="by-hand"><summary>Type in what you have</summary><div class="wallet"><Amount id="town-points" label="Coins earned so far, all levels together" value={s.now} set={(n) => act.own?.("town", "points", n)} /></div></details>
      </Panel>
    </>
  );
}
