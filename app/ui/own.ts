import type { GameContent, GuideView, Print } from "../../design/screens/types";
import { comesBack, duration } from "../core/calc";
import type { Pictures } from "../core/pictures";
import { plainName } from "../core/state";
import type { AccountData, Certainty, GamePack, GuideDef, Kept, Recipe } from "../core/types";
import { codeTrouble, powerOf, readCodes, readParts, writeParts } from "../core/prints";
import { allSteps, lineFor, totals, type Step } from "../core/works";

// The pages only some games have. A game piece says which ones it wants, and nothing here knows which game that is.

const SURE: Record<Certainty, string> = { exact: "Exact", estimated: "Estimated", "rule of thumb": "Rule of thumb" };
const num = (n: number) => n.toLocaleString("en-GB", { maximumFractionDigits: n < 10 ? 1 : 0 });
const listOf = (d: AccountData, page: string): Kept[] => d.lists[page] ?? [];
const text = (k: Kept, field: string) => String(k[field] ?? "");
const same = (a: string, b: string) => plainName(a) === plainName(b);

/** What a piece on the list takes: known from the game's recipes, or typed in with it. */
export function needsOf(d: AccountData, item: Kept): [string, number][] {
  const typed = [1, 2, 3].flatMap((i): [string, number][] => (item[`need${i}`] && Number(item[`count${i}`]) ? [[text(item, `need${i}`), Number(item[`count${i}`])]] : []));
  return typed.length ? typed : (d.about.makes?.find((m) => same(m.name, item.name))?.needs ?? []);
}

/** Recipes typed in by hand come first, so they win over the ones from a connection. */
export function recipesOf(d: AccountData): Recipe[] {
  const typed = listOf(d, "recipes").map((r): Recipe => ({
    machine: text(r, "machine") || "Machine", power: Number(r.power) || 0, seconds: 60, out: [r.name, Number(r.rate) || 1],
    in: [1, 2].flatMap((i): [string, number][] => (r[`in${i}`] ? [[text(r, `in${i}`), Number(r[`count${i}`]) || 1]] : [])),
  }));
  return [...typed, ...(d.about.recipes ?? [])];
}
export const choicesOf = (d: AccountData) => [...new Set(recipesOf(d).map((r) => r.out[0]))].sort((a, b) => a.localeCompare(b));

/** A blueprint as it was kept, made ready to show. */
function printOf(pack: GamePack, d: AccountData, x: Kept, server: string, pics?: Pictures): Print {
  const def = pack.pages?.works?.prints;
  const parts = readParts(text(x, "parts")).map((p) => {
    const id = plainName(p.name);
    return { ...p, id, placed: Math.min(p.count || 1, d.own[`print/${x.id}/${id}`] ?? 0), pic: pics?.thing(p.name) };
  });
  const from = pack.servers.find((s) => s.id === x.server);
  const drawn = Number(x.power) || undefined;
  const sum = powerOf(parts, d.about.machines);
  const [w, h] = [Number(x.width), Number(x.height)];
  const typed = Object.fromEntries(Object.entries(x).filter(([k]) => k !== "id").map(([k, v]) => [k, String(v)]));
  return {
    id: x.id, name: x.name, note: text(x, "note"), typed, parts,
    codes: readCodes(text(x, "code"), def?.code).map((code) => ({ code, trouble: codeTrouble(code, def?.code) })),
    ...(from && { server: from.name }),
    ...(from && def?.perServer && from.id !== server && { foreign: `This one is from ${from.name}. The game only takes codes from your own server, so build it by looking.` }),
    ...(w > 0 && h > 0 && { size: [w, h] as [number, number] }),
    ...(x.makes && { makes: `${text(x, "makes")}${Number(x.rate) ? `, ${num(Number(x.rate))} a minute` : ""}` }),
    ...(drawn ? { power: { value: num(drawn), sure: x.from === "plan" ? "Worked out from the recipes" : "As typed in" } } : sum !== undefined && { power: { value: num(sum), sure: "Added up from the machines on the list" } }),
    ...(x.pic && { pic: text(x, "pic") }), ...(x.by && { by: text(x, "by") }), ...(x.link && { link: text(x, "link") }),
    placed: parts.reduce((n, p) => n + p.placed, 0), of: parts.reduce((n, p) => n + (p.count || 1), 0),
  };
}

/** What a planned line has to be built from, to keep it as a blueprint. */
export function printOfLine(d: AccountData, name: string, rate: number): Record<string, string> {
  const t = totals(lineFor(recipesOf(d), name, rate));
  return {
    name: `${name}, ${num(rate)} a minute`, makes: name, rate: String(rate), power: String(t.power), parts: writeParts(t.placed), from: "plan",
    note: t.raw.length ? `Bring in every minute: ${t.raw.map(([n, k]) => `${num(k)} ${n}`).join(", ")}. Belts and pylons aren't counted.` : "",
  };
}

const MINE = "mine";
function guideOf(def: GuideDef, d: AccountData): GuideView {
  const texts = d.about.texts ?? [];
  const fits = (title: string) => def.topics.find((t) => t.also?.some((w) => title.toLowerCase().includes(w.toLowerCase()))) ?? def.topics.at(-1)!;
  const mine = listOf(d, "notes").map((n) => ({ id: n.id, title: n.name, text: text(n, "text"), sure: "Your own note", mine: true }));
  return {
    name: def.name, links: def.links,
    topics: [
      ...def.topics.map((t) => ({
        id: t.id, name: t.name,
        notes: [
          ...t.notes.map((n) => ({ id: `${t.id}-${plainName(n.title)}`, title: n.title, text: n.text, sure: `${SURE[n.sure]}. ${n.from}` })),
          ...texts.filter((x) => fits(x.title) === t).map((x) => ({ id: `game-${plainName(x.title)}`, title: x.title, text: x.text, sure: "The game's own words" })),
        ],
      })).filter((t) => t.notes.length > 0),
      ...(mine.length ? [{ id: MINE, name: "My notes", notes: mine }] : []),
    ],
  };
}

export function ownPages(pack: GamePack, d: AccountData, server: string, offset: number, now: number, energy: (id: string) => number | null, pics?: Pictures): Pick<GameContent, "album" | "workshop" | "works" | "guide" | "records" | "town"> {
  const p = pack.pages;
  if (!p) return {};
  const own = (page: string, id: string) => d.own[`${page}/${id}`] ?? 0;
  const out: ReturnType<typeof ownPages> = {};
  const people = (d.about.owned ?? []).map((o) => o.name).sort((a, b) => a.localeCompare(b));

  if (p.album) {
    const { luck, ...def } = p.album;
    const typed = listOf(d, "album").filter((t) => !d.about.album?.some((a) => same(a.name, t.name)));
    // What a connection saw counts, unless the person said otherwise.
    const got = new Set((d.about.got ?? []).map(plainName));
    const has = (name: string) => own("album", name) > 0 || (own("album", name) === 0 && got.has(plainName(name)));
    const items = [
      ...(d.about.album ?? []).map((a) => ({ ...a, have: has(a.name), pic: pics?.thing(a.name) })),
      ...typed.map((t) => ({ name: t.name, kind: text(t, "kind"), have: has(t.name), ...(t.where && { where: text(t, "where") }), pic: pics?.thing(t.name), typed: true })),
    ];
    const item = luck && pack.checklist.find((c) => c.id === luck.item);
    const at = item && d.checks[item.id];
    const times = item?.times ?? 1;
    const used = item && at !== undefined && comesBack(item, pack.resets, offset, at) > now ? (d.counts[item.id] ?? times) : 0;
    out.album = {
      ...def, items, found: items.filter((i) => i.have).length, of: items.length,
      ...(luck && item && { luck: { id: item.id, name: luck.name, left: times - used, of: times, note: luck.note } }),
    };
  }

  if (p.workshop) {
    const w = p.workshop;
    const make = listOf(d, "makes").map((m) => {
      const known = d.about.makes?.find((x) => same(x.name, m.name));
      return {
        id: m.id, name: m.name, note: [known?.slot, known?.set, m.who && `for ${m.who}`].filter(Boolean).join(", "), pic: pics?.piece(known?.set ?? "", m.name),
        needs: needsOf(d, m).map(([name, need]) => ({ name, need, have: own("stock", name), pic: pics?.thing(name) })),
      };
    });
    const all = new Map<string, number>();
    for (const m of make) for (const n of m.needs) all.set(n.name, (all.get(n.name) ?? 0) + n.need);
    const missing = [...all].map(([name, need]) => [name, need - own("stock", name)] as const).filter(([, n]) => n > 0);
    const traits = (weapon: string) => Object.entries(d.about.traits ?? {}).find(([name]) => same(name, weapon))?.[1] ?? [];
    const weapons = new Map<string, { who: string; typed?: Kept }>();
    for (const o of d.about.owned ?? []) if (o.gear) weapons.set(o.gear.name, { who: o.name });
    for (const t of listOf(d, "weapons")) weapons.set(t.name, { who: text(t, "who"), typed: t });
    const wanted = [...weapons].flatMap(([name, { who, typed }]) => {
      const known = d.about.matches?.find((m) => same(m.name, name));
      const wants = known?.wants ?? [1, 2, 3].flatMap((i) => (typed?.[`want${i}`] ? [text(typed, `want${i}`)] : []));
      if (!wants.length && !typed) return [];
      return [{ name, id: typed?.id, who, places: known?.where ?? [], wants: wants.map((x) => ({ name: x, have: traits(name).some((t) => same(t, x)) || own("trait", `${name}/${x}`) > 0 })) }];
    });
    const open = wanted.filter((x) => x.wants.some((y) => !y.have));
    const serves = (place: string) => open.filter((x) => x.places.includes(place)).length;
    out.workshop = {
      name: w.name, make, known: (d.about.makes ?? []).map((m) => m.name), people,
      stock: [...all.keys()].sort((a, b) => a.localeCompare(b)).map((name) => ({ name, have: own("stock", name) })),
      ...(make.length > 0 && { short: missing.length ? `Everything together still needs ${missing.map(([name, n]) => `${num(n)} ${name}`).join(", ")}.` : "You have enough for all of them." }),
      kinds: Object.keys(w.steps), raiseSure: SURE[w.stepsSure],
      raise: listOf(d, "raises").map((r) => {
        const steps = w.steps[text(r, "kind")] ?? Object.values(w.steps)[0]!;
        const step = own("step", r.id);
        const tries = own("tries", r.id);
        const sure = Math.max(1, (steps[step] ?? 1) - tries);
        return { id: r.id, name: r.name, note: r.who ? `For ${r.who}` : "", stat: text(r, "stat"), step, of: steps.length, next: step >= steps.length ? "Finished" : `${tries ? `${tries} ${tries === 1 ? "try" : "tries"} failed. ` : ""}Certain within ${sure} more` };
      }),
      ...(w.matches && {
        matches: {
          ...w.matches, known: (d.about.matches ?? []).map((m) => m.name),
          items: wanted.map((x) => {
            const done = x.wants.length > 0 && x.wants.every((y) => y.have);
            const best = [...x.places].sort((a, b) => serves(b) - serves(a))[0];
            const n = best ? serves(best) : 0;
            return { name: x.name, id: x.id, typed: x.id !== undefined, who: x.who, pic: pics?.gear(x.name), wants: x.wants, where: done ? "Complete. Nothing left to farm." : best ? `Best place: ${best}.${n > 1 ? ` It serves ${n} of your weapons.` : ""}` : "" };
          }).sort((a, b) => Number(a.wants.every((y) => y.have)) - Number(b.wants.every((y) => y.have))),
        },
      }),
    };
  }

  if (p.works) {
    const recipes = recipesOf(d);
    const choices = choicesOf(d);
    const each = (n: number) => `${num(n)} a minute`;
    const step = (s: Step) => ({ name: s.machine ? `${Math.ceil(s.machines - 1e-9)} × ${s.machine}` : s.item, note: s.machine ? `${s.item}, ${each(s.perMinute)}` : each(s.perMinute), pic: pics?.thing(s.item) });
    /** One row from each raw material up to where it meets a row already drawn. */
    const rows = (end: Step) => {
      const drawn = new Set<Step>();
      const row = (path: Step[]): Step[][] => {
        const here = path.at(-1)!;
        if (here.from.length) return here.from.flatMap((x) => row([...path, x]));
        const fresh = path.slice(1).filter((x) => !drawn.has(x));
        fresh.forEach((x) => drawn.add(x));
        return fresh.length ? [fresh.reverse()] : [];
      };
      return row([end]);
    };
    const lines = listOf(d, "lines").map((l) => ({ l, end: lineFor(recipes, l.name, Number(l.rate) || 1) }));
    const sum = lines.map((x) => totals(x.end)).reduce((a, b) => ({ power: a.power + b.power, machines: a.machines + b.machines }), { power: 0, machines: 0 });
    const limit = own("works", "power");
    const kept = listOf(d, "plan")[0];
    const want = kept && choices.includes(kept.name) ? kept.name : choices[0];
    const rate = Number(kept?.rate) || 6;
    const end = want ? lineFor(recipes, want, rate) : undefined;
    const t = end && totals(end);
    const prints = listOf(d, "prints").map((x) => printOf(pack, d, x, server, pics));
    out.works = {
      name: p.works.name, power: limit,
      sums: [
        { name: "Power", value: num(sum.power), ...(limit > 0 && { of: num(limit), share: Math.min(1, sum.power / limit) }), note: !limit ? "Type in what you have to compare" : sum.power > limit ? `${num(sum.power - limit)} too much` : `${num(limit - sum.power)} to spare` },
        { name: "Machines", value: num(sum.machines), note: "In all the lines below" },
        { name: "Lines", value: `${lines.length}`, note: "Only the ones you added" },
      ],
      lines: lines.map(({ l, end }) => {
        const t = totals(end);
        const chain = [...new Map(allSteps(end).reverse().map((s) => [s.item, s])).values()];
        return { id: l.id, name: l.name, rate: each(Number(l.rate) || 1), each: String(Number(l.rate) || 1), wrong: !end.machine, note: end.machine ? `${num(t.machines)} ${t.machines === 1 ? "machine" : "machines"}, ${num(t.power)} power` : "No recipe is known for this", steps: chain.map(step) };
      }),
      typed: listOf(d, "recipes").map((r) => ({ id: r.id, name: r.name, note: `${each(Number(r.rate) || 1)} from one ${text(r, "machine") || "machine"}` })),
      ...(end && t && want && { plan: {
        want, rate, choices, branches: rows(end).map((b) => b.map(step)), end: step(end), sure: p.works.sure,
        totals: [{ name: "Machines", value: num(t.machines) }, { name: "Power", value: num(t.power) }, ...t.raw.slice(0, 4).map(([name, n]) => ({ name: `${name} a minute`, value: num(n) }))],
      } }),
      prints, pinned: prints.find((x) => x.id === listOf(d, "pinned")[0]?.name), wide: own("print", "wide") || 2, solid: own("print", "solid") || 85,
      ...(p.works.prints && { sharing: { how: p.works.prints.how, servers: pack.servers.map(({ id, name }) => ({ id, name })), mine: server } }),
    };
  }

  if (p.guide) out.guide = guideOf(p.guide, d);

  if (p.records) {
    const typed = listOf(d, "records");
    const read = (d.about.records ?? []).filter((g) => !g.ends || g.ends > now);
    const names = [...new Set([...read.map((g) => g.group), ...p.records.groups.map((g) => g.name)])];
    out.records = {
      name: p.records.name,
      groups: names.map((name) => {
        const r = read.find((g) => g.group === name);
        const items = [...(r?.items ?? []), ...typed.filter((x) => x.group === name).map((x) => ({ id: x.id, name: x.name, note: text(x, "note"), done: false, typed: true }))];
        const cleared = (i: (typeof items)[number]) => i.done || own("records", i.id) > 0;
        return {
          id: name, name, note: r?.note ?? p.records!.groups.find((g) => g.name === name)?.note ?? "", ends: r?.ends ? `ends in ${duration(r.ends - now)}` : undefined,
          cleared: items.filter(cleared).length, of: items.length,
          items: items.filter((i) => !cleared(i)).map((i) => ({ id: i.id, name: i.name, note: i.note ?? "", worth: "", typed: "typed" in i })),
          back: items.filter((i) => !i.done && own("records", i.id) > 0).map(({ id, name }) => ({ id, name })),
        };
      }),
    };
  }

  if (p.town) {
    const t = p.town;
    const have = energy(t.stamina) ?? 0;
    const mine = t.owned.filter((o) => own("town", o.id));
    const perMinute = mine.reduce((n, o) => n + o.perMinute, 0);
    const since = own("town", "collected");
    const { levels } = t.standing;
    const points = own("town", "points");
    const level = levels.findLastIndex((n) => points >= n);
    const next = levels[level + 1];
    const enough = next !== undefined && have * t.perPoint >= next - points;
    out.town = {
      name: t.name, energy: t.stamina, worth: num(have * t.perPoint), unit: t.unit, note: t.note, sure: `${SURE[t.certainty]}, ${t.from}`,
      ways: t.ways.map((w) => ({ name: w.name, note: w.note, cost: w.cost, gain: num(w.cost * t.perPoint), times: have >= w.cost ? `${Math.floor(have / w.cost)} ${have < 2 * w.cost ? "time" : "times"}` : "Not enough yet" })),
      waiting: since && perMinute
        ? { value: num(Math.floor((now - since) / 60_000) * perMinute), what: "waiting", note: `${perMinute} a minute since you last collected, ${duration(now - since)} ago. Estimated.` }
        : { value: num(perMinute), what: "a minute", note: perMinute ? "Tap Collected each time you collect, and this counts what is waiting." : "Tick the places you have." },
      owned: t.owned.map((o) => ({ id: o.id, name: o.name, own: own("town", o.id) > 0, earns: `${o.perMinute} a minute`, note: o.note })),
      standing: { name: t.standing.name, level: level + 1, now: points, ...(next !== undefined && { next }), note: next === undefined ? "That is the highest level." : enough ? "What you have to spend now would take you there." : "" },
    };
  }
  return out;
}
