import type { ComponentChildren } from "preact";
import { useEffect, useState } from "preact/hooks";
import { ChangeArt } from "./ArtPicker";
import { Away } from "./Away";
import { FirstHome, openTodos } from "./First";
import { Icon } from "./Icons";
import { Launch, LaunchNote } from "./Launch";
import { calm, move } from "./move";
import { Star } from "./Orbit";
import { Clock, Cover, Glyph, Scene, useKept, useWarm } from "./parts";
import type { AwayView, Energy, Game, GameContent } from "./types";

/** What to spend before a break of so many hours, so that nothing is lost while nobody plays. */
export const spendFirst = (e: Energy, hours: number) => (e.now === null || !e.fills ? 0 : Math.min(e.now, Math.max(0, Math.ceil((hours - e.fills.hours) * e.fills.perHour - 1e-6))));

const BREAKS = [4, 8, 10, 12, 24];
/** Nobody can spend 19 where a run costs 40, so it is always whole runs. */
const whole = (spend: number, e: Energy) => { const least = Math.min(...e.spends); if (!Number.isFinite(least)) return { all: spend }; const n = Math.ceil(spend / least); return { all: n * least, runs: n === 1 ? "in one go" : `${n} times ${least}` }; };
/** For the moment before bed or work: which game still needs a visit. */
function Break({ games }: { games: Game[] }) {
  const [hours, set] = useKept("home/break", 8);
  const all = games.flatMap((game) => game.content.energies.filter((e) => e.fills).slice(0, 1).map((e) => ({ game, e, spend: spendFirst(e, hours) }))).sort((a, b) => b.spend / b.e.cap - a.spend / a.e.cap);
  if (!all.length) return null;
  const busy = all.filter((x) => x.spend > 0), back = new Date(Date.now() + hours * 3600e3).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });
  return (
    <section class="leave">
      <header>
        <h2>Before a break</h2>
        <div class="tabs" role="group" aria-label="How long you are away">{BREAKS.map((h) => <button key={h} type="button" aria-pressed={h === hours} onClick={() => set(h)}>{h} h</button>)}</div>
        <p>{busy.length ? <>Spend this first, and nothing is lost until <b>{back}</b>.</> : <>Nothing fills up before <b>{back}</b>. You can go.</>}</p>
      </header>
      {busy.length > 0 && <ul>{busy.map(({ game, e, spend }) => { const { all, runs } = whole(spend, e); return (
        <li key={game.content.id} class={`skin-${game.skin.id}`} title={game.content.name}><Glyph game={game} of={e.id} size={40} /><p><b>{all}</b> {e.short}{runs && <small>{runs}</small>}</p></li>
      ); })}</ul>}
    </section>
  );
}

const ON_PATH = 7;

/** Every game stands side by side with the next day below. The first press opens one of them into its rundown, the second goes all the way in. */
export function Home({ games, day, date, open: enter, route, away, hint, read, children }: { games: Game[]; day: string; date: string; open: (id: string, page?: string) => void; /** Opens the way through all games. `going` if one was begun. */ route?: { open: () => void; going: boolean }; /** What happened since somebody last looked. */ away?: AwayView; /** One thing worth knowing, where there is nothing to tell yet. */ hint?: { text: string; name: string; go: () => void; later: () => void }; read?: () => void; children?: ComponentChildren }) {
  const [id, look] = useState("");
  // Whoever was open last, so that poster is the one the picture shrinks back into.
  const [last, was] = useState("");
  const [lit, light] = useState("");
  const next = games.flatMap((game) => game.content.next.map((n) => ({ ...n, game }))).sort((a, b) => a.hours - b.hours);
  const open = openTodos(games), first = open[0];
  const g = games.find((x) => x.content.id === id);
  const show = (to: string, from?: Element | null) => move(() => { was(id || to); look(to); }, from, to && id ? undefined : to ? "poster" : "poster-back");
  useEffect(() => {
    if (!g || games.length < 2) return;
    const back = (e: KeyboardEvent) => { if (e.key === "Escape" && !document.querySelector("dialog[open]")) show(""); };
    addEventListener("keydown", back);
    return () => removeEventListener("keydown", back);
  });
  if (g) return <Rundown key="rundown" game={g} games={games} look={show} enter={enter} back={games.length > 1 ? () => show("") : undefined} />;
  return (
    <div class="home-page">
      <div class={`wall ${away || hint ? "with-news" : ""}`}>
        <header class="day">
          <h1>{day}<small>{date}</small></h1>
          {route && <button type="button" class="quiet with-time" onClick={() => move(route.open)}><Icon of="route" />{route.going ? "Go on with my route" : "I have 20 minutes"}</button>}
        </header>
        {away ? <Away away={away} games={games} read={() => read?.()} open={(to) => enter(to)} /> : hint && <div class="away-line hint"><Star /><strong>{hint.text}</strong><button type="button" class="link" onClick={hint.go}>{hint.name}</button><button type="button" class="link" onClick={hint.later}>Not now</button></div>}
        <div class={`worlds n${games.length}`} style={{ "--n": games.length }}>
          {games.map((x, i) => {
            const { skin, content: { id: one, name, energies: [energy], headline, pulls, covers, cover } } = x;
            const b = pulls?.banners[0];
            return (
              <div key={one} class={`world skin-${skin.id} ${skin.standing ? "stands" : ""} ${one === last ? "last" : ""} ${lit && lit !== one ? "dim" : ""}`} style={{ "--tone": (covers ? covers.start : cover)?.tone, "--at": energy ? Math.min(1, (energy.now ?? 0) / energy.cap) : 0, "--i": i }}>
                <Scene game={x} />
                <Cover game={x} place="start" />
                <button type="button" class="world-open" onClick={(e) => show(one, e.currentTarget.closest(".world"))}><span class="world-text">
                  <span class="world-name">{name}</span>
                  {energy && <span class="world-now"><Glyph game={x} of={energy.id} size={34} /><b>{energy.now ?? "–"}</b><i>/{energy.cap}</i></span>}
                  {energy && <span class="fill" />}
                  {energy && <span>{energy.now === null ? "Not typed in yet" : energy.full ? <>Full in <strong>{energy.full}</strong></> : energy.now < energy.cap ? "Not filling yet" : <strong class="now-full">{energy.short} full</strong>}</span>}
                  <span class="world-more">{(x.tempo?.how === "rest" ? [headline] : [headline, b && b.saved > 0 && `${b.saved} ${(b.saved === 1 ? pulls!.one : pulls!.many).toLowerCase()} saved`]).filter(Boolean).map((t) => <span key={String(t)}>{t}</span>)}</span>
                </span></button>
                <Launch game={x} as="poster" />
              </div>
            );
          })}
        </div>
        <NextDay all={next.slice(0, ON_PATH)} light={light} open={(to) => show(to)}>
          {first ? <button type="button" class="first-line" onClick={() => document.getElementById("first")?.scrollIntoView({ behavior: calm() ? "auto" : "smooth" })}><Glyph game={first.game} of="game" size={30} /><span>First <strong>{first.name}</strong></span><Icon of="on" /></button> : <p>Everything is done</p>}
        </NextDay>
      </div>
      {children}
      <FirstHome games={games} go={(to, page) => move(() => enter(to, page))}><Break games={games} /></FirstHome>
    </div>
  );
}

/** The coming day as a low orbit from now to the same time tomorrow. Every star stands at its true hour, with a line down to what happens then. */
function NextDay({ all, light, open, children }: { children: ComponentChildren; all: (GameContent["next"][number] & { game: Game })[]; light: (id: string) => void; open: (id: string) => void }) {
  const now = new Date();
  const first = 6 - ((now.getHours() + now.getMinutes() / 60) % 6);
  const hours = [0, 6, 12, 18].map((h) => first + h).filter((h) => h < 23);
  const x = (h: number) => 2 + (Math.min(24, h) / 24) * 96, y = (h: number) => 34 - 26 * (1 - (x(h) / 50 - 1) ** 2);
  // The words need room, so they stand evenly and the lines lead to the hour.
  const spot = (i: number) => ((i + 0.5) / all.length) * 100;
  return (
    <section class="ahead">
      <header><h2>{all.length ? "The next day" : "To begin with"}</h2>{children}</header>
      {all.length > 0 && <div class="sky">
        <svg viewBox="0 0 100 78" preserveAspectRatio="none" aria-hidden="true">
          <path class="way" pathLength="1" d={`M2 34Q50 -18 98 34`} />
          {all.map((n, i) => <path key={i} class={`lead skin-${n.game.skin.id}`} style={{ "--i": i }} d={`M${x(n.hours)} ${y(n.hours)}C${x(n.hours)} ${y(n.hours) + 24} ${spot(i)} ${y(n.hours) + 20} ${spot(i)} 78`} />)}
        </svg>
        {hours.map((h) => <span key={h} class="hour" style={{ left: `${x(h)}%`, top: `${y(h)}px` }}>{new Date(now.getTime() + h * 3600e3).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" }).slice(0, 2)}:00</span>)}
        <span class="now" style={{ left: "2%", top: "34px" }}><Star /></span>
        {all.map((n, i) => <i key={i} class={`bead skin-${n.game.skin.id}`} style={{ left: `${x(n.hours)}%`, top: `${y(n.hours)}px`, "--i": i }} />)}
      </div>}
      <ol>{all.map((n, i) => (
        <li key={n.game.content.id + n.what} class={`skin-${n.game.skin.id}`} style={{ "--i": i }}>
          <button type="button" title={n.game.content.name} onPointerEnter={() => light(n.game.content.id)} onPointerLeave={() => light("")} onFocus={() => light(n.game.content.id)} onBlur={() => light("")} onClick={() => open(n.game.content.id)}>
            <Glyph game={n.game} of={n.icon ?? "game"} size={36} /><time>{n.time}</time><span>{n.what}</span>
          </button>
        </li>
      ))}</ol>
    </section>
  );
}

/** One game in its own light: its clock, and the few things worth knowing before going in. */
function Rundown({ game: g, games, look, enter, back }: { game: Game; games: Game[]; look: (id: string) => void; enter: (id: string, page?: string) => void; back?: () => void }) {
  const { id, name, short, energies: [energy], pulls, lists, soon, challenges, timers } = g.content;
  useWarm(g);
  const cover = g.content.covers ? g.content.covers.start : g.content.cover;
  const today = lists.filter((l) => l.daily).flatMap((l) => l.items), open = today.filter((i) => (i.done ?? 0) < (i.times ?? 1));
  const b = pulls?.banners[0], ends = soon?.toSorted((x, y) => x.hours - y.hours)[0], hard = challenges?.find((c) => !c.ticked && c.left && !ends?.what.startsWith(c.name));
  const rows: { name: string; what: string; more?: string; page: string }[] = [
    ...(g.tempo?.how === "rest" ? [{ name: "Resting", what: g.tempo.until ? `until ${g.tempo.until}` : "for now", more: "No list and no reminders", page: "today" }] : today.length ? [{ name: "Today", what: open.length ? `${open.length} still to do` : "All done", more: open.slice(0, 2).map((i) => i.name).join(", "), page: "today" }] : []),
    ...(b ? [{ name: pulls!.title ?? pulls!.many, what: `${b.since} of ${b.hard}`, more: b.saved > 0 ? `${b.saved} saved` : b.name, page: "pulls" }] : []),
    ...(ends ? [{ name: "Ends first", what: ends.left, more: ends.what, page: "today" }] : []),
    ...(hard ? [{ name: "Challenge", what: hard.left, more: hard.name, page: "today" }] : timers[0] ? [{ name: timers[0].name, what: timers[0].left, page: "today" }] : []),
  ];
  const into = (page?: string) => move(() => enter(id, page));
  const step = (e: KeyboardEvent) => {
    const by = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
    if (!by) return;
    e.preventDefault();
    const n = (games.indexOf(g) + by + games.length) % games.length;
    look(games[n]!.content.id);
    (e.currentTarget as HTMLElement).querySelectorAll("button")[n]?.focus();
  };
  return (
    <div class={`home-page skin-${g.skin.id}`}>
      <section class="stage lobby" style={{ "--tone": cover?.tone }}>
        <Scene key={`scene ${id}`} game={g} />
        <Cover key={id} game={g} place="start" />
        <button type="button" class="through" tabIndex={-1} aria-hidden="true" title={`Open ${short}`} onClick={() => into()} />
        {back && <button type="button" class="back-home" onClick={back}><Icon of="back" />All games</button>}
        <div class="hall" key={`hall ${id}`}>
          {energy && <div class="wake" aria-hidden="true"><g.skin.Dial share={1} /></div>}
          {energy && <Clock game={g} energy={energy} />}
          <div class="hall-text">
            <h1>{name}</h1>
            {energy && <p class="say">{energy.now === null ? `${energy.short} not typed in yet` : energy.full ? <>{energy.short} full in <strong>{energy.full}</strong></> : energy.now < energy.cap ? "Not filling yet" : <strong class="now-full">{energy.short} full</strong>}</p>}
            {rows.length > 0 && <ul class="rundown">{rows.map((r) => (
              <li key={r.name}><button type="button" onClick={() => into(r.page)}><span>{r.name}</span><strong>{r.what}</strong>{r.more && <small>{r.more}</small>}</button></li>
            ))}</ul>}
            <div class="starts"><Launch game={g} as="full" /><button type="button" class={g.start ? "quiet" : "enter"} onClick={() => into()}>{g.start ? "Details" : `Open ${short}`}</button></div>
            <LaunchNote game={g} />
          </div>
        </div>
        <ChangeArt key={`change ${id}`} game={g} spot={{ place: "start" }} />
        {games.length > 1 && (
          <div class="pick-game" role="group" aria-label="Games" onKeyDown={step}>
            {games.map((x) => { const e = x.content.energies[0]; return (
              <button key={x.content.id} type="button" class={`skin-${x.skin.id}`} aria-pressed={x === g} aria-label={x.content.name} title={x.content.name} style={{ "--at": e ? Math.min(1, (e.now ?? 0) / e.cap) : 0 }} onClick={() => (x === g ? into() : look(x.content.id))}><Glyph game={x} of="game" size={52} /></button>
            ); })}
          </div>
        )}
      </section>
    </div>
  );
}
