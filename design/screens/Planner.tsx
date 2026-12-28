
import { useState } from "preact/hooks";
import { move } from "./move";
import { an, Doors, Head, Sure, TypeIn, type Door, type PageProps } from "./parts";
import { Picture } from "./Picture";
import type { Game, NeedView, Planner as Data } from "./types";

/** Whoever something is for: their faces, or their names where there is no picture. */
function For({ who }: { who: NonNullable<NeedView["who"]> }) {
  const faces = who.filter((w) => w.face);
  return <span class="for" title={who.map((w) => w.name).join(", ")} aria-label={`For ${who.map((w) => w.name).join(", ")}`} role="img">{faces.slice(0, 3).map((w) => <Picture key={w.name} of={w.face} width={34} class="round" />)}{who.length > 3 && <small>+{who.length - 3}</small>}</span>;
}

/** Things to farm. One typed in by hand can be counted down here. */
export function Needs({ game, items }: { game: Game; items: NeedView[] }) {
  const [counting, count] = useState("");
  return (
    <ul class="needs">
      {items.map((n) => {
        const seen = n.who?.some((w) => w.face);
        const names = !seen && n.who?.length ? `for ${n.who.map((w) => w.name).join(", ")}` : "";
        return (
          <li key={n.id}>
            {n.pic ? <Picture of={n.pic} width={60} class="tile" /> : <span class="picture tile plain"><game.skin.Mark /></span>}
            <p><strong>{n.name}</strong><small>{[n.note, names, n.cost].filter(Boolean).join(", ")}</small>{n.of && <span class="track" style={{ "--at": 1 - n.left / n.of }} />}</p>
            {seen && <For who={n.who!} />}
            {n.typed ? <button type="button" class="quiet small" aria-label={`Got some ${n.name}, ${n.left} left`} onClick={() => count(counting === n.id ? "" : n.id)}>{n.left}</button> : <b>{n.left.toLocaleString("en-GB")}{n.of && <small>of {n.of.toLocaleString("en-GB")}</small>}</b>}
            {counting === n.id && <TypeIn label="How many did you get?" max={99999} set={(x) => game.act.gotNeed(n.id, x)} close={() => count("")} />}
          </li>
        );
      })}
    </ul>
  );
}

/** The week in one row. A day shows how many of the needed things are open on it. */
function Week({ game, p }: { game: Game; p: Data }) {
  const week = p.week!;
  const [day, pick] = useState(() => week.find((d) => d.today)?.day ?? week[0]!.day);
  const tied = p.groups.flatMap((g) => g.items).filter((n) => n.on);
  const open = (d: number) => tied.filter((n) => n.on!.includes(d));
  const at = week.find((d) => d.day === day)!;
  return (
    <>
      <div class="week" role="group" aria-label="Pick a day">
        {week.map((d) => (
          <button key={d.day} type="button" class={d.today ? "today" : ""} aria-pressed={d.day === day} aria-label={`${d.name}${d.today ? ", today" : ""}, ${open(d.day).length} open`} onClick={() => pick(d.day)}>
            <span>{d.name.slice(0, 3)}</span><b>{open(d.day).length || "–"}</b><small>{d.today ? "today" : ""}</small>
          </button>
        ))}
      </div>
      {open(day).length ? <Needs game={game} items={open(day)} /> : <p class="note">Nothing you need is open on {at.name}.</p>}
    </>
  );
}

function ByHand({ game, p }: { game: Game; p: Data }) {
  return (
    <form class="boxes" onSubmit={(e) => {
      e.preventDefault();
      const f = new FormData(e.currentTarget);
      game.act.addNeed(String(f.get("name")).trim(), Number(f.get("count")), String(f.get("days")));
      e.currentTarget.reset();
    }}>
      <div class="long"><label for="need-name">Material</label><input id="need-name" name="name" required maxLength={60} /></div>
      <div><label for="need-count">How many</label><input id="need-count" name="count" type="number" inputMode="numeric" min="1" max="99999" required /></div>
      <div class="long"><label for="need-days">When</label><select id="need-days" name="days">{p.days.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}</select></div>
      <button type="submit">Add</button>
    </form>
  );
}

/** Whoever is being raised stands on top. What they still need is behind one door for each time it can be had. */
export function Planner({ game, go, offer }: PageProps) {
  const { name, planner: p, roster: r } = game.content;
  if (!p) return null;
  const { act } = game;
  const groups = p.week ? p.groups.map((g) => ({ ...g, items: g.items.filter((n) => !n.on) })).filter((g) => g.items.length) : p.groups;
  const things = (n: number) => `${n} ${n === 1 ? "thing" : "things"}`;
  const today = p.week?.find((d) => d.today)?.day;
  const open = p.groups.flatMap((g) => g.items).filter((n) => today !== undefined && n.on?.includes(today)).length;
  const doors: Door[] = [
    ...(p.week ? [{ id: "week", name: "Only on certain days", note: open ? `${things(open)} today` : "Nothing today", room: () => <Week game={game} p={p} /> }] : []),
    ...groups.map((g) => ({ id: g.name, name: g.name, note: things(g.items.length), room: () => <Needs game={game} items={g.items} /> })),
    { id: "own", name: "Your own list", note: "Add a material by hand", room: () => <ByHand game={game} p={p} /> },
  ];
  return (
    <>
      <Head title="Planner">
        {r && p.goals.length > 0 && <button type="button" class="quiet" onClick={() => move(() => go("people"))}>Add a goal</button>}
      </Head>
      {offer}
      {p.goals.length === 0 && r && (
        <section class="start">
          <h2>Nobody to raise yet</h2>
          <p>Pick {an(r.one)} and say how far you want to take them. What they still need is gathered here.</p>
          <button type="button" onClick={() => move(() => go("people"))}>Pick {an(r.one)}</button>
        </section>
      )}
      {p.goals.length > 0 && (
        <ul class="goals">
          {p.goals.map((g) => (
            <li key={g.id} style={{ "--tone": g.tone }}>
              <Picture of={g.face} width={220} class="bust" />
              <div>
                <strong>{g.name}</strong>
                {g.steps?.length ? (
                  <dl>{g.steps.map((s) => <div key={s.name} class={s.now >= s.to ? "there" : ""}><dt>{s.name}</dt><dd>{s.now >= s.to ? s.now : <>{s.now}<i>to</i>{s.to}</>}</dd><span class="track" style={{ "--at": Math.min(1, s.now / s.to) }} /></div>)}</dl>
                ) : <small>{g.text}</small>}
              </div>
              <button type="button" class="link aside" aria-label={`Remove the goal for ${g.name}`} onClick={() => act.setGoal(g.id, null)}>Remove</button>
            </li>
          ))}
        </ul>
      )}
      {p.effort && (
        <section class="effort">
          <p class="huge">{p.effort.days}<span>{p.effort.days === 1 ? "day" : "days"} of {p.effort.unit} for all of it</span></p>
          <p>About <strong>{p.effort.amount} {p.effort.unit}</strong>. You get {p.effort.daily} a day. {p.effort.left} <Sure>Rule of thumb</Sure></p>
        </section>
      )}
      <Doors id={`${name}/planner`} label="What is still needed" doors={doors} />
      {p.groups.length > 0 && <p class="note">{p.read ?? "Typed in by hand."}</p>}
    </>
  );
}
