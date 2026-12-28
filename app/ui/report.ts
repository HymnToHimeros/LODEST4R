import type { ReportView } from "../../design/screens/types";
import { duration, staminaOf, withCaps } from "../core/calc";
import { helpEnds, helpNow, offsetOf, resetOf } from "../core/flow";
import { reportOf, type Mark, type Row } from "../core/report";
import type { Account, AccountData, GamePack } from "../core/types";

// How the account manager is doing, in words, and the list to send them.

const DAY = 86_400_000;
const amount = (n: number) => n.toLocaleString("en-GB");
const count = (n: number, one: string, many: string) => `${amount(n)} ${n === 1 ? one : many}`;
const date = (x: string, how: Intl.DateTimeFormatOptions) => new Date(`${x}T12:00:00Z`).toLocaleDateString("en-GB", { ...how, timeZone: "UTC" });
const at = (t: number) => new Date(t).toLocaleString("en-GB", { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
const day = (t: number) => new Date(t).toLocaleDateString("en-GB", { day: "numeric", month: "long" });
const list = (all: string[]) => (all.length < 2 ? all.join("") : `${all.slice(0, -1).join(", ")} or ${all.at(-1)}`);

const SAID = { done: "Done", missed: "Not done", unknown: "Nobody saw it", open: "Still open", none: "Not theirs" } as const;
function title(m: Mark, name: string) {
  const s = m.seen;
  const how = !s ? "" : s.by === "me" ? (m.state === "done" ? "You ticked it off" : "") : `${s.of > 1 ? `${s.done} of ${s.of}, ` : ""}last seen ${at(s.at)}`;
  return `${name}: ${SAID[m.state]}${how && m.state !== "none" ? `. ${how}` : ""}`;
}

export function reportView(pack: GamePack, account: Account, d: AccountData, now: number): ReportView | undefined {
  const r = reportOf(pack, account, d, now);
  if (!r) return undefined;
  const offset = offsetOf(pack, account), help = helpNow(pack, offset, d, now);
  const who = (help ?? d.help?.at(-1))?.who || "Your account manager";
  const days = r.dates.map((x) => ({ id: x, name: date(x, { weekday: "long", day: "numeric", month: "long" }), short: date(x, { day: "numeric" }) }));
  const row = (x: Row, name: (m: Mark, i: number) => string) => ({ id: x.id, name: x.name, done: x.done, of: x.of, marks: x.marks.map((m, i) => ({ id: `${m.ends}`, state: m.state, title: title(m, name(m, i)) })) });
  const known = r.done + r.missed;
  const worst = [...r.days, ...r.rounds].map((x) => ({ x, n: x.of - x.done })).sort((a, b) => b.n - a.n)[0];
  return {
    who, days,
    rows: r.days.map((x) => row(x, (_, i) => days[i]!.name)),
    rounds: r.rounds.map((x) => row(x, (m) => `Until ${day(m.ends)}`)),
    verdict: !known ? "Nothing seen yet" : !r.missed ? (r.unknown > known ? "Too little seen to tell" : "Nothing missed") : `${count(r.missed, "thing", "things")} missed`,
    more: [
      known ? `${amount(r.done)} of ${amount(known)} that could be checked ${r.done === 1 ? "was" : "were"} done.` : "It fills by itself once a login or listening reads what was done. Turn one on under Connections.",
      worst && worst.n > 1 && `Missed most: ${worst.x.name}.`,
      known > 0 && r.unknown > 0 && `${count(r.unknown, "more was", "more were")} never looked at, so nobody can say.`,
    ].filter(Boolean).join(" "),
    waste: r.waste.map((w) => ({ name: w.name, all: w.all, days: w.days.map((n, i) => ({ id: r.dates[i]!, n })) })),
    letter: help ? letterOf(pack, account, d, now) : "",
  };
}

/** Everything somebody has to know to look after the account, ready to be sent. */
export function letterOf(pack: GamePack, account: Account, d: AccountData, now: number): string {
  const offset = offsetOf(pack, account), h = helpNow(pack, offset, d, now);
  if (!h) return "";
  const ends = helpEnds(pack, offset, h);
  const jobs = h.does.flatMap((id) => { const reset = resetOf(pack, id), c = pack.checklist.find((x) => x.id === id); return c && reset ? [{ name: c.times ? `${c.name}, ${c.times} times` : c.name, reset }] : []; });
  const part = (head: string, lines: string[]) => (lines.length ? `${head}\n${lines.map((l) => `- ${l}`).join("\n")}` : "");
  const inside = (t: number) => t > now && t - now < 45 * DAY && t <= ends + DAY;
  const main = pack.stamina[0], full = main && withCaps(pack.stamina, d.caps)[0]!, live = main && staminaOf(pack.stamina, d.stamina, main.id, now);
  const needs = (d.about.needs ?? []).filter((n) => n.left > 0 && n.from).slice(0, 5);
  const events = h.does.includes("events") ? (d.about.events ?? []).filter((e) => !e.done && inside(e.ends)).sort((a, b) => a.ends - b.ends) : [];
  return [
    `Hi${h.who ? ` ${h.who}` : ""}, this is what I'd like done in ${pack.name}${h.until ? `, up to and including ${day(Date.parse(`${h.until}T12:00:00`))}` : ""}. Thank you!`,
    part("Every day", jobs.filter((j) => j.reset.every === "day").map((j) => j.name)),
    part("Every week", jobs.filter((j) => j.reset.every === "week").map((j) => j.name)),
    part("Once per round", jobs.filter((j) => j.reset.every !== "day" && j.reset.every !== "week").map((j) => j.name)),
    part("Events, whatever ends first comes first", events.map((e) => `${e.name}, until ${day(e.ends)}`)),
    main && full ? part(main.name, [
      `Please don't let it stand at ${amount(full.cap)}. It fills in ${duration(full.cap * full.secondsPerPoint * 1000)}${live && !live.full ? `, next on ${at(live.fullAt)}` : ""}`,
      ...(needs.length ? [`Spend it on: ${needs.map((n) => `${n.name} (${amount(n.left)} to go, ${n.from})`).join("; ")}`] : []),
    ]) : "",
    `Please don't spend any ${list(pack.currencies.map((c) => c.name))}, and don't make any ${pack.pullWords[1].toLowerCase()}.`,
  ].filter(Boolean).join("\n\n");
}
