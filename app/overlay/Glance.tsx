import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "preact/hooks";
import { Glance as Card, GlanceHint } from "../../design/screens/Glance";
import type { Game, GlanceView } from "../../design/screens/types";
import type { Glanced, Reader, Store } from "../core/host";
import { panelsIn, staminaIn, type Panel } from "../core/panel";
import { statKey, withCaps } from "../core/calc";
import type { AccountData, AppState, CollectionDef, GamePack } from "../core/types";
import { worthOf, type Worth } from "../core/worth";

const whole = (n: number) => Math.round(n * 100);
const list = (names: string[]) => (names.length > 1 ? `${names.slice(0, -1).join(", ")} and ${names.at(-1)}` : names[0] ?? "");
const bare = (k: string) => k.replace(/%$/, "");

/** The verdict in words. */
export function viewOf(p: Panel, w: Worth, col: CollectionDef): GlanceView {
  const { best, mine, tone, ups } = w, beats = Math.min(99, whole(best.beats)), who = best.who?.name;
  const max = col.pieceLevels?.max ?? 20;
  const gains = who && !mine;
  const title = mine ? `${mine} wears this one` : gains ? (ups ? `Raise it for ${who}` : best.worn ? `Better for ${who}` : `${who} could wear it`) : tone === "good" ? (ups ? "Worth raising" : "Keep this one") : tone === "fair" ? "Decent, no hurry" : "Nothing special";
  const wanted = list([...new Set(best.wants.filter((x) => col.rolls?.again || x !== statKey(...p.main)).map(bare))].slice(0, 3));
  return {
    tone, title, beats, now: whole(best.now), likely: whole(best.likely),
    note: `${ups ? "Will probably beat" : "Beats"} about ${beats} of 100 like it`,
    ...(ups > 0 && { end: `At +${max}` }),
    ...(best.worn && !mine && { worn: { name: `${who} now`, at: whole(best.worn.likely) } }),
    stats: p.subs.map(([n, v]) => ({ name: `${n} ${v}`, good: best.wants.includes(statKey(n, v)) })).concat(p.unread ? [{ name: `${p.unread} ?`, good: false }] : []),
    ...(p.unread ? { warn: `The value of ${p.unread} couldn't be read, so this one may be worth more.` } : best.breaks && { warn: `It would break ${who}'s ${best.worn!.piece.set} set.` }),
    ...(!who && { also: `Judged for somebody who wants ${wanted}.` }),
    ...(who && w.also.length > 0 && { also: `Would help ${list(w.also.map((f) => f.who!.name))} too.` }),
  };
}

const HINT = "Open a piece of gear, and its worth shows beside it.";
const LOST = "No piece found. All of its stats must be in sight, and the game in English.";

/** Stands beside the piece that lies open in the game, for as long as the person looks at pieces. */
export function Glance({ game, store, state, reader, keys }: { game: Game & { pack: GamePack; account: { id: string } }; store: Store; state: AppState; reader: Reader; keys: string }) {
  const col = game.pack.collection, id = game.account.id;
  const [seen, see] = useState<{ all: Panel[]; width: number; height: number } | null>(null);
  const [hint, say] = useState(HINT);
  const card = useRef<HTMLDivElement>(null);
  const [place, put] = useState<{ x: number; y: number } | null>(null);
  const data = state.data[id] as AccountData | undefined;
  const sets = useMemo(() => [...new Set([...(data?.about.owned ?? []).flatMap((o) => o.pieces ?? []), ...(data?.about.bag?.pieces ?? [])].map((p) => p.set).filter(Boolean))], [data?.about]);
  useEffect(() => {
    let empty = 0;
    if (!col?.panel) return;
    const got = (g: Glanced) => {
      const all = panelsIn(g.words, col, sets);
      if (g.all) {
        const d = store.state.data[id], first = game.pack.stamina[0], def = first && withCaps([first], d?.caps)[0];
        // It stands at the right end of the top in every game.
        const now = def && staminaIn(g.words.filter((w) => w.x > g.width / 2), def.cap, g.height);
        if (def && now !== null && now !== undefined) void store.do({ do: "importStamina", accountId: id, staminaId: def.id, value: now, at: Date.now() });
      }
      if (all.length) {
        empty = 0;
        see({ all, width: g.width, height: g.height });
        const x = Math.min(...all.map((p) => p.box.x)), y = Math.min(...all.map((p) => p.box.y)), tall = g.height * 0.07;
        reader.at({ x: x - tall, y: y - tall, width: Math.max(...all.map((p) => p.box.x + p.box.w)) - x + 2 * tall, height: Math.max(...all.map((p) => p.box.y + p.box.h)) - y + 3 * tall });
      } else {
        reader.at(null);
        // Where the piece was there is none now. All of the screen is read before the card goes away.
        if (g.all) { see(null); if (++empty > 2) say(LOST); }
      }
    };
    const off = reader.watch(got, say);
    return () => { off(); reader.at(null); };
  }, [col, id, sets, reader, store]);

  const looked = useMemo(() => {
    if (!seen || !col || !data) return null;
    const rated = seen.all.map((p) => ({ p, w: worthOf(p, col, data) }));
    // Beside the one somebody wears, the other one is in question.
    const at = rated.find((r) => r.w && !r.w.mine) ?? rated.at(-1);
    return at?.w ? viewOf(at.p, at.w, col) : null;
  }, [seen, col, data?.about, data?.wants]);

  useLayoutEffect(() => {
    if (!seen || !looked || !card.current) return put(null);
    const over = card.current.parentElement!.getBoundingClientRect(), own = card.current.getBoundingClientRect(), by = over.width / seen.width, gap = 18;
    const left = Math.min(...seen.all.map((p) => p.box.x)) * by, right = Math.max(...seen.all.map((p) => p.box.x + p.box.w)) * by, top = Math.min(...seen.all.map((p) => p.box.y)) * by;
    // The names of the stats often have small signs before them, so a little more room is left there.
    const x = left - own.width - 3 * gap >= 8 ? left - own.width - 3 * gap : right + gap + own.width <= over.width - 8 ? right + gap : 8;
    const size = own.width / card.current.offsetWidth || 1;
    put({ x: x / size, y: Math.max(8, Math.min(top, over.height - own.height - 8)) / size });
  }, [seen, looked]);

  if (!col?.panel) return <GlanceHint text={`Gear in ${game.content.name} always has the same stats, so there is nothing to compare.`} keys={keys} />;
  if (!looked) return <GlanceHint text={seen ? "None of the stats you look for can be on this one." : hint} keys={keys} />;
  return <div ref={card} class="glance-at" style={place ? { left: `${place.x}px`, top: `${place.y}px` } : { visibility: "hidden" }}><Card key={JSON.stringify([looked.title, looked.stats])} game={game} view={looked} /></div>;
}
