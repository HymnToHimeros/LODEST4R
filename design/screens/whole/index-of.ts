import type { Game } from "../types";
import { pagesOf } from "../GamePage";

/** Something that can be found. `opens` are the drawers to have open on that page. */
export interface Found { name: string; what: string; game?: Game; page: string; opens?: [string, string][]; pic?: string; icon?: string; words?: string }

const plain = (s: string) => s.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "").replace(/[^\p{L}\p{N}]+/gu, " ").trim();

/** Everything in every game, by its name. */
export function everything(games: Game[], own: { id: string; name: string; what?: string; opens?: [string, string][]; icon?: string }[]): Found[] {
  return [
    ...own.map((o): Found => ({ name: o.name, what: o.what ?? "All games", page: o.id, opens: o.opens, icon: o.icon ?? o.id })),
    ...games.flatMap((game): Found[] => {
      const c = game.content, n = c.name;
      const it = (name: string, what: string, page: string, more: Partial<Found> = {}): Found => ({ name, what, page, game, ...more });
      return [
        it(n, "Game", "today", { icon: "game", words: c.short }),
        ...pagesOf(game).flatMap((p) => [p, ...(p.rooms ?? [])]).map((p) => it(p.name, "Page", p.id, { icon: p.id })),
        ...(c.pulls ? [["past", "history"], ["save", "the way to somebody"], ["next", "coming up"], ["try", "rehearsal"]].map(([id, name]) => it(`${c.pulls!.many}, ${name}`, "Page", "pulls", { icon: "pulls", opens: [[`${n}/pulls`, id!]] })) : []),
        ...(c.team?.teams.length ? [["all", "All teams"], ...(c.team.pair ? [["two", "Two teams at once"]] : []), ...(c.team.wished.length ? [["get", "Who to get"]] : [])].map(([id, name]) => it(name!, "Team", "team", { icon: "team", opens: [[`${n}/team-room`, id!]], words: "builder best" })) : []),
        ...(c.team?.fighters ?? []).flatMap((f) => (f.best ? [it(`Best team for ${f.name}`, `With ${f.best.with.map((m) => m.name).join(", ")}`, "team", { icon: "team", opens: [[`${n}/team-room`, "own"], [`${n}/fighter`, f.id]], pic: f.face })] : [])),
        ...(c.roster?.people ?? []).map((p) => it(p.name, `${c.roster!.one}, level ${p.level}, ${p.rank}`, "people", { opens: [[`${n}/person`, p.id]], pic: p.face, words: `${p.kind} ${p.gear?.name ?? ""} ${p.sets.join(" ")}` })),
        ...(c.pulls?.running ?? []).flatMap((r) => r.prizes.map((x) => it(x.name, `${r.name}, ${r.ends}`, "pulls", { opens: [[`${n}/pulls`, "now"]], pic: x.pic ?? x.card, words: "banner" }))),
        ...(c.planner?.goals ?? []).map((g) => it(g.name, `Goal: ${g.text}`, "planner", { pic: g.face })),
        ...(c.planner?.groups ?? []).flatMap((g) => g.items.map((i) => it(i.name, `${i.left.toLocaleString("en-GB")} still needed`, "planner", { pic: i.pic }))),
        ...(c.bag?.weapons ?? []).map((w) => it(w.name, `${c.bag!.gear}, ${w.note}`, "bag", { opens: [[`${n}/bag`, "gear"]], pic: w.pic })),
        ...(c.bag?.things ?? []).map((t) => it(t.name, `${t.count.toLocaleString("en-GB")} in the ${c.bag!.name.toLowerCase()}`, "bag", { opens: [[`${n}/bag`, "things"]], pic: t.pic })),
        ...(c.bag?.sets ?? []).map((s) => it(s, c.bag!.pieces, "bag", { opens: [[`${n}/bag`, `pieces/set:${s}`]], pic: c.bag!.items.find((i) => i.set === s)?.pic })),
        ...(c.helper ? [it("Account manager", c.report?.verdict ?? "Page", "manager", { icon: "manager", words: "report somebody else missed list to send" })] : []),
        ...(c.codes ? [it("Gift codes", "Page", "today", { icon: "add", opens: [[`${c.id}/door`, "codes"]] })] : []),
        ...(c.codes?.open ?? []).map((x) => it(x.code, `Gift code. ${x.gives}`, "today", { icon: "add", opens: [[`${c.id}/door`, "codes"]], words: "code" })),
        ...(c.guide?.topics ?? []).flatMap((t) => t.notes.map((x) => it(x.title, `${c.guide!.name}, ${t.name}`, "guide", { icon: "guide", opens: [[`${n}/guide`, t.id]], words: x.text }))),
        ...(c.lists ?? []).flatMap((l) => l.items.map((i) => it(i.name, l.name, "today", { icon: "today" }))),
        ...(c.backlog?.areas ?? []).map((a) => it(a.name, a.tally ? `${a.tally[0]} of ${a.tally[1]} parts explored` : `${Math.floor(a.share * 100)}% explored`, "explore", { icon: "explore", opens: [[`${n}/explore`, "areas"]] })),
        ...(c.events
          ? c.events.rooms.flatMap((r) => r.shelves.flatMap((s) => s.items.map((e) => it(e.name, `${e.kind}, ${e.left}`, "events", { icon: "events", opens: [[`${n}/events`, r.id], [`${n}/event-open`, e.id]], words: "event" }))))
          : (c.backlog?.events ?? []).map((e) => it(e.name, `Event, ${e.ends}`, "today", { icon: "calendar" }))),
        ...(c.rewards?.once ?? []).map((f) => it(f.name, `Rewards, ${f.pulls || f.money}`, "rewards", { icon: "rewards", opens: [[`${n}/rewards`, `once/${f.id}`]], words: "reward once" })),
        ...[...(c.rewards?.again ?? []).flatMap((g) => g.items), ...(c.rewards?.passes ?? []).flatMap((g) => g.items)].map((p) => it(p.name, `Reward, ${p.often.toLowerCase()}, ${p.money || p.other || "see what it gives"}`, "rewards", { icon: "rewards", opens: [[`${n}/rewards`, ""], [`${n}/rewards-room`, c.rewards!.passes.some((g) => g.items.includes(p)) ? "passes" : "again"], [`${n}/reward`, p.id]], words: "reward gives" })),
        ...(c.album?.items ?? []).map((a) => it(a.name, `${c.album!.name}, ${a.have ? "found" : "missing"}`, "album", { icon: "album", pic: a.pic })),
      ];
    }),
  ];
}

/** Best first: the whole name, then a beginning, then the beginning of a word, then anywhere. */
export function search(all: Found[], text: string, most = 24): Found[] {
  const words = plain(text).split(" ").filter(Boolean);
  if (!words.length) return [];
  const whole = words.join(" ");
  const seen = new Set<string>();
  return all.map((f) => {
    const name = plain(f.name), rest = plain(`${f.what} ${f.game ? `${f.game.content.name} ${f.game.content.short}` : ""} ${f.words ?? ""}`);
    if (!words.every((w) => name.includes(w) || rest.includes(w))) return { f, n: 0 };
    const inName = words.filter((w) => name.includes(w)).length / words.length;
    const n = name === whole ? 100 : name.startsWith(whole) ? 80 : ` ${name}`.includes(` ${whole}`) ? 60 : inName === 1 ? 40 : inName ? 20 : f.icon === "guide" ? 4 : 6;
    return { f, n: n - Math.min(9, name.length / 10) + (f.what === "Page" || f.what === "Game" ? 3 : 0) };
  }).filter((x) => x.n > 0).sort((a, b) => b.n - a.n).map((x) => x.f)
    .filter((f) => { const k = `${f.game?.content.id} ${f.name}`; return !seen.has(k) && Boolean(seen.add(k)); }).slice(0, most);
}
