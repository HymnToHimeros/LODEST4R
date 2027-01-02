import type { ComponentChildren } from "preact";
import { useContext, useState } from "preact/hooks";
import { Nothing } from "./Ground";
import { Crumbs, Glyph, Sure, Token } from "./parts";
import { Picture } from "./Picture";
import { ToolsHere } from "./Prints";
import type { Game, GiftView, KnownFrom, LongList, PartView } from "./types";

// What things give, drawn the same way everywhere: as tiles where there is room, and as an amount with its sign at the end of a line.

const join = (all: string[]) => (all.length < 2 ? all.join("") : `${all.slice(0, -1).join(", ")} and ${all.at(-1)}`);
/** "420 Primogems", also for whoever hears the page instead of seeing it. */
export const inWords = (g: GiftView) => (g.much ? `${g.much} ${g.name}` : g.name);
const told = (g: GiftView) => (g.much ? inWords(g) : `${g.name}, nobody says how many`);
const drawn = (g: GiftView) => Boolean(g.sign || g.pic);

/** The thing itself, on a tile. */
const Thing = ({ game, g, size }: { game: Game; g: GiftView; size: number }) => (g.sign ? <span class="token"><Glyph game={game} of={g.sign} size={Math.round(size * 0.62)} /></span> : <Token game={game} of={g.pic} size={size} />);

/** What somebody gets, as things: each on its tile, and below it how many. Where there is room, `named` says what it is as well. `sure` says how far the numbers can be trusted. */
export function Tiles({ game, of, most = 5, named, sure }: { game: Game; of: GiftView[]; most?: number; named?: boolean; sure?: string }) {
  const [all, show] = useState(false);
  const tiles = named ? of : of.filter(drawn), shown = all ? tiles : tiles.slice(0, most);
  const rest = named ? [] : [...tiles.slice(most), ...of.filter((g) => !drawn(g))], more = named ? tiles.length - shown.length : 0;
  return (
    <>
      {shown.length > 0 && <ul class={`tiles ${named ? "named" : ""}`}>{shown.map((g, i) => (
        <li key={`${g.name}${i}`} title={told(g)}><Thing game={game} g={g} size={64} /><b>{g.much ?? "?"}</b>{named ? <span>{g.name}</span> : <span class="unseen">{g.name}</span>}</li>
      ))}</ul>}
      {(rest.length > 0 || sure) && <p class="and-more">{rest.length > 0 && <>{shown.length ? (rest.length > 2 ? `and ${rest.length} more things` : `and ${join(rest.map(inWords))}`) : join([...rest.slice(0, 3).map(inWords), ...(rest.length > 3 ? [`${rest.length - 3} more`] : [])])}. </>}{sure && <Sure>{sure}</Sure>}</p>}
      {more > 0 && <button type="button" class="link" onClick={() => show(true)}>Show {more} more</button>}
    </>
  );
}

/** How much of one thing, with its sign: the end of a line. */
export const Coin = ({ game, g, size = 26 }: { game: Game; g: GiftView; size?: number }) => (
  <span class="coin" title={told(g)}><b>{g.much ?? "?"}</b>{g.sign ? <Glyph game={game} of={g.sign} size={size} /> : g.pic ? <Picture of={g.pic} width={size * 2} /> : null}<small class={drawn(g) ? "unseen" : ""}>{g.name}</small></span>
);
/** The first few things something gives. What can be pulled with stands first already. */
export const Coins = ({ game, of, most = 1, size }: { game: Game; of: GiftView[]; most?: number; size?: number }) => (of.length ? <span class="coins">{of.slice(0, most).map((g, i) => <Coin key={i} game={game} g={g} size={size} />)}</span> : null);

/** One line of a list. Pressing it lays it into the clock beside the list. */
export function Line({ game, id, name, note, gives, pic, thing, here, pick, mark, children }: { game: Game; id: string; name: string; note?: ComponentChildren; gives: GiftView[]; /** Stands before the name, where the thing itself matters. */ pic?: string; thing?: boolean; here?: boolean; pick: (id: string) => void; /** It was ticked off. */ mark?: boolean; children?: ComponentChildren }) {
  return (
    <li class={`${mark ? "is-done" : ""} ${children ? "with-tick" : ""}`}>
      <button type="button" class="line-of" data-id={id} aria-current={here ? "true" : undefined} onClick={() => pick(id)}>
        {thing && <Token game={game} of={pic} size={52} />}
        <span class="what"><strong>{name}</strong>{note && <small>{note}</small>}</span>
        <Coins game={game} of={gives} />
      </button>
      {children}
    </li>
  );
}

/** What it takes, step by step, with what each step gives. */
export function Steps({ game, of, few = 12 }: { game: Game; of: PartView[]; few?: number }) {
  const [many, more] = useState(few);
  return (
    <>
      <ul class="steps">{of.slice(0, many).map((p, i) => (
        <li key={i}><p><strong>{p.name}</strong>{p.how && <span>{p.how}</span>}{p.needs && <small>{p.needs}</small>}</p><Coins game={game} of={p.gives} most={3} /></li>
      ))}</ul>
      {of.length > many && <div class="buttons"><button type="button" class="quiet" onClick={() => more(many + 30)}>Show {Math.min(30, of.length - many)} more</button></div>}
    </>
  );
}

/** How far it can be trusted, and the way to whoever says so. */
export function Origin({ of }: { of: KnownFrom }) {
  const { openPage } = useContext(ToolsHere);
  const from = of.from.map((s, i) => <span key={s.url}>{i > 0 && (i === of.from.length - 1 ? " and " : ", ")}{openPage && s.url.startsWith("https://") ? <button type="button" class="link" onClick={() => openPage(s.url)}>{s.name}</button> : s.name}</span>);
  return <p class="origin"><Sure>{of.sure}</Sure>{from.length > 0 && <span> from {from}</span>}{of.seen && <span>, looked up on {of.seen}</span>}</p>;
}

/** A list that comes from the server is on its way, or why it can't be had. */
export const Coming = ({ game, of }: { game: Game; of: Pick<LongList, "state" | "why"> }) => (of.state === "asking" ? <p class="note fetching" role="status">It is being fetched.</p> : of.state === "none" ? <Nothing game={game} title="Not here yet"><p>{of.why}</p></Nothing> : null);

/**
 * Everything about one thing, on a page of its own: its picture or the clock at the top, what it gives, what has to be done for it, and who says so.
 * `steps` are asked for when the page opens, because the long lists are only fetched then.
 */
export function About({ game, back, here, title, face, share, picture, say, facts, gives, costs, how, needs, who, steps, asking, known, children }: {
  game: Game; back: [name: string, go: () => void][]; here?: string; title: string; /** Stands in the clock. */ face: ComponentChildren; share: number; picture?: ComponentChildren; say?: string; facts?: string;
  gives: GiftView[]; costs?: GiftView[]; how?: string; needs?: string; who?: ComponentChildren; steps?: PartView[]; asking?: Pick<LongList, "state" | "why">; known: KnownFrom; children?: ComponentChildren;
}) {
  const { Dial } = game.skin;
  return (
    <>
      <Crumbs of={back} here={here} />
      <article class="about-it">
        <header class={picture ? "with-picture" : ""}>
          {picture}
          <div class="its-time"><Dial share={Math.max(0, Math.min(1, share))}>{face}</Dial></div>
          <div class="its-name">
            <h1>{title}</h1>
            {say && <p class="say">{say} <Sure>{known.sure}</Sure></p>}
            {facts && <p>{facts}</p>}
          </div>
          {children && <div class="its-doing">{children}</div>}
        </header>
        <div class="its-parts">
          {gives.length > 0 && <section><h2>What it gives</h2><Tiles game={game} of={gives} most={12} named /></section>}
          {costs && costs.length > 0 && <section><h2>What it costs</h2><Tiles game={game} of={costs} most={12} named /></section>}
          {(how || needs) && <section class="in-words">{how && <><h2>How it goes</h2><p>{how}</p></>}{needs && <><h2>What it takes to begin</h2><p>{needs}</p></>}</section>}
          {who}
          {(steps?.length || asking?.state === "asking") ? <section class="all-steps"><h2>Step by step</h2>{steps?.length ? <Steps game={game} of={steps} /> : <Coming game={game} of={asking!} />}</section> : null}
        </div>
        <Origin of={known} />
      </article>
    </>
  );
}
