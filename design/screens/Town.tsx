import { Head, Panel, Sure, type PageProps } from "./parts";
import "./own.css";

/** What a slow stamina is worth, what earns by itself, and how well known somebody is in the city. */
export function Town({ game, offer }: PageProps) {
  const { town: t, energies } = game.content;
  if (!t) return null;
  const e = energies.find((x) => x.id === t.energy);
  return (
    <>
      <Head title={t.name} side={e && `${e.now ?? "–"} ${e.name} to spend`} />
      {offer}
      <div class="panels">
        <section class="panel wide pity">
          <p class="huge worth">{t.worth}<span>{t.unit}</span></p>
          <p class="note">{t.note} <Sure>{t.sure}</Sure></p>
          <ul class="ways">
            {t.ways.map((w) => (
              <li key={w.name}><p class="big">{w.cost}</p><p><strong>{w.name}</strong><small>{w.note}</small></p><p><b>{w.gain}</b><small>{w.times}</small></p>
                <button type="button" class="quiet small" onClick={() => game.act.spend(t.energy, w.cost)}>Did it</button></li>
            ))}
          </ul>
        </section>
        <Panel title="Property">
          <p class="big">{t.waiting.value}<span class="unit">{t.waiting.what}</span></p>
          <p class="note">{t.waiting.note}</p>
          <ul class="rows owned">{t.owned.map((o) => <li key={o.name} class={o.own ? "" : "not-yet"}><span>{o.name}<small>{o.note}</small></span><strong>{o.earns}</strong></li>)}</ul>
        </Panel>
        <Panel title={t.standing.name}>
          <p class="big">{t.standing.level}<span class="unit">level</span></p>
          <span class="track" style={{ "--at": t.standing.now / t.standing.next }} />
          <p class="note"><b>{t.standing.now.toLocaleString("en-GB")}</b> of {t.standing.next.toLocaleString("en-GB")} to level {t.standing.level + 1}. {t.standing.note}</p>
        </Panel>
      </div>
    </>
  );
}
