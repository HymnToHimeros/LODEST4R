import { Dial } from "./Orbit";
import { Head, Panel, Sure, type PageProps } from "./parts";

export function Team({ game }: PageProps) {
  const { skin: { Mark }, content: { team: t } } = game;
  if (!t) return null;
  return (
    <><Head title="Team" /><div class="panels">
      <section class="panel wide squad">
        <div class="squad-score"><Dial share={t.score / 100}><b>{t.score}</b><span>percent</span></Dial></div>
        <div class="squad-text">
          <h2>{t.name}</h2>
          <Sure>Estimated</Sure>
          <ul>{t.good.map((x) => <li key={x} class="good">{x}</li>)}{t.weak.map((x) => <li key={x} class="weak">{x}</li>)}</ul>
        </div>
        <ul class="slots">
          {t.slots.map((s, i) => (
            <li key={i} style={{ "--tone": s.tone }}><span class="plate"><Mark /></span><h3>{s.role}</h3><small>{s.kind}</small><small>{s.level}</small></li>
          ))}
          {t.helper && <li class="helper"><span class="plate"><Mark /></span><h3>{t.helper}</h3><small>Helper</small></li>}
        </ul>
      </section>
      <Panel title="Other teams you can build" side="Best first" wide>
        <ol class="last">{t.others.map((o) => <li key={o.name}><span>{o.name}</span><span class="track" style={{ "--at": o.score / 100 }} /><strong>{o.score}%</strong></li>)}</ol>
      </Panel>
    </div></>
  );
}
