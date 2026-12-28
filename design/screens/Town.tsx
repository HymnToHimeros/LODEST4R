import { Amount, Head, Panel, Sure, type PageProps } from "./parts";


/** What a slow stamina is worth, what earns by itself, and how well known somebody is in the city. */
export function Town({ game, offer }: PageProps) {
  const { town: t, energies } = game.content;
  if (!t) return null;
  const { act } = game;
  const e = energies.find((x) => x.id === t.energy);
  const { standing: s } = t;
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
                <button type="button" class="quiet small" disabled={(e?.now ?? 0) < w.cost} onClick={() => act.spend(t.energy, w.cost)}>Did it</button></li>
            ))}
          </ul>
        </section>
        <Panel title="Property">
          {t.waiting.value !== "0" && <p class="big">{t.waiting.value}<span class="unit">{t.waiting.what}</span></p>}
          <p class="note">{t.waiting.note}</p>
          {t.waiting.value !== "0" && <button type="button" class="quiet small" onClick={() => act.own?.("town", "collected", 1)}>Collected</button>}
          <ul class="rows owned">{t.owned.map((o) => <li key={o.id} class={o.own ? "" : "not-yet"}><span>{o.name}<small>{o.note}</small></span><strong>{o.earns}</strong><button type="button" class="quiet small" aria-pressed={o.own} onClick={() => act.own?.("town", o.id, o.own ? 0 : 1)}>{o.own ? "Yours" : "I have it"}</button></li>)}</ul>
        </Panel>
        <Panel title={s.name}>
          <p class="big">{s.level}<span class="unit">level</span></p>
          {s.next !== undefined && <span class="track" style={{ "--at": s.now / s.next }} />}
          <p class="note">{s.next !== undefined && <><b>{s.now.toLocaleString("en-GB")}</b> of {s.next.toLocaleString("en-GB")} to level {s.level + 1}. </>}{s.note}</p>
          <div class="wallet"><Amount id="town-points" label="Coins earned so far, all levels together" value={s.now} set={(n) => act.own?.("town", "points", n)} /></div>
        </Panel>
      </div>
    </>
  );
}
