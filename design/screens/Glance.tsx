import { Star } from "./Orbit";
import type { Game, GlanceView } from "./types";

/** What a piece on the screen is worth, small enough to stand beside it. The clock says how many of a hundred pieces like it fall short of it. */
export function Glance({ game, view: v }: { game: Game; view: GlanceView }) {
  const { Dial } = game.skin;
  return (
    <section class={`glance is-${v.tone}`} aria-label={`${v.title}. ${v.note}`}>
      <header>
        <Dial share={v.beats / 100}><b>{v.beats}</b></Dial>
        <div><h2>{v.title}</h2><p>{v.note}</p></div>
      </header>
      <div class="reach" style={{ "--now": v.now / 100, "--likely": v.likely / 100, ...(v.worn && { "--worn": v.worn.at / 100 }) }} aria-hidden="true"><i class="may" /><i class="is" />{v.worn && <i class="worn" />}<Star /></div>
      <dl>
        <div><dt>Now</dt><dd>{v.now}%</dd></div>
        {v.end && <div><dt>{v.end}</dt><dd>~{v.likely}%</dd></div>}
        {v.worn && <div class="worn"><dt>{v.worn.name}</dt><dd>{v.worn.at}%</dd></div>}
      </dl>
      <p class="counts">{v.stats.map((s) => <span key={s.name} class={s.good ? "good" : ""}>{s.name}</span>)}</p>
      {v.warn && <p class="warn">{v.warn}</p>}
      {v.also && <p class="also">{v.also}</p>}
      <small class="certain">Rule of thumb</small>
    </section>
  );
}

/** While nothing is found yet. */
export const GlanceHint = ({ text, keys }: { text: string; keys: string }) => <p class="glance-hint" role="status">{text}<kbd>{keys}</kbd></p>;
