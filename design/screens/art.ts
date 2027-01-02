import type { ArtChoice, Cover, GameContent, Person, Place, Side } from "./types";

/** Where a picture stands in its place: which point of it, in percent, and how large. At 1 all of it is in sight. */
const PLACES: Partial<Record<Place, string>> = { start: "the opening page", today: "Today", pulls: "the counter", planner: "the Planner", world: "World", guide: "the guide", connections: "Connections", manager: "the account manager", bag: "the bag" };
export const placeName = (p: Place) => PLACES[p] ?? "this page";
/** In this order everybody gets their page. */
const SIDES: Side[] = ["planner", "world", "workshop", "album", "works", "town", "records", "guide", "connections", "manager", "team", "bag"];

const plain = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");
/** The key a character's own picture is kept under. Their name decides, so an import can never lose it. */
export const artOf = (part: "art" | "face", name: string) => `${part}/${plain(name)}`;

/**
 * A place set by hand belongs to the picture it was set on. If the game's own picture is another one by now, the face decides again.
 * Until 1.5.0 every choice was saved with a place, also when nobody had moved anything, so one without `from` says nothing.
 */
export const still = (c: ArtChoice | undefined, art?: string) => (c?.at && (c.pic || c.from === art) ? c.at : undefined);

/** The same number for the same name every time, so nobody changes places. */
const spread = (name: string) => [...name].reduce((n, x) => (n * 31 + x.charCodeAt(0)) % 9973, 7);

/** Somebody of this game, ready to stand behind a page. */
export function coverOf(c: Pick<GameContent, "roster" | "anyone">, name: string): Cover | undefined {
  const p = [...(c.roster?.people ?? []), ...(c.anyone ?? [])].find((x) => plain(x.name) === plain(name)) as Partial<Person> & { name: string } | undefined;
  return p && { name: p.name, art: p.art, card: p.card, face: p.gameFace ?? p.face, tone: p.tone, at: p.artAt };
}

/** Gives somebody the pictures the person chose for them. What isn't chosen stays as it is. */
export const dresser = (choices: Record<string, ArtChoice>) => <P extends { name: string; art?: string; card?: string; face?: string; tone?: string }>(p: P): P & Pick<Person, "artAt" | "gameArt" | "gameFace"> => {
  const a = choices[artOf("art", p.name)], f = choices[artOf("face", p.name)]?.pic;
  return { ...p, ...(a && { art: a.pic ?? p.art, card: a.pic ?? p.card, artAt: still(a, p.art), gameArt: p.art }), ...(f && { face: f, gameFace: p.face }) };
};

/** Puts everything the person chose in place of the game's own pictures. What isn't chosen stays as it is. */
export function dressed(c: GameContent, choices: Record<string, ArtChoice> = {}): GameContent {
  const face = (name: string) => choices[artOf("face", name)]?.pic;
  const dress = dresser(choices);
  const people = c.roster?.people.map(dress);
  const anyone = c.anyone?.map(dress);
  const look = (name: string) => coverOf({ ...(c.roster && { roster: { ...c.roster, people: people! } }), anyone }, name);
  const cover = (place: Place): Cover | undefined => {
    const w = choices[place] ?? choices.all;
    if (w?.none) return undefined;
    if (w?.pic) return { name: "", art: w.pic, tone: c.cover?.tone, at: w.at };
    // Beside the counter somebody who isn't on the running banner would look as if they were.
    const prizes = place === "pulls" && !w ? c.pulls?.running?.flatMap((r) => r.prizes) ?? [] : [];
    const now = prizes.map((x) => look(x.name)).find((x) => x?.art);
    if (prizes.length) return now;
    const who = w?.who ?? c.cover?.name;
    const found = who === undefined ? undefined : look(who) ?? (w ? undefined : c.cover);
    return found && { ...found, at: still(w, found.art) ?? found.at };
  };
  const front = plain(choices.all?.who ?? c.cover?.name ?? "");
  const icon = choices.icon?.pic;
  // Every other page gets somebody else: whoever is being raised stands on the Planner, then the account's own people, those raised the most first. Where there are too few, others of the game fill in.
  const goal = c.planner?.goals.map((g) => g.name).find((g) => look(g)?.art);
  const own = (people ?? []).filter((p) => p.art), rest = (anyone ?? []).filter((p) => p.art).sort((a, b) => (b.rarity ?? 0) - (a.rarity ?? 0) || spread(a.name) - spread(b.name));
  const cast = [...new Set([...own, ...rest].map((p) => p.name))].filter((n) => plain(n) !== front && n !== goal);
  const sides = Object.fromEntries(SIDES.map((id, i): [Side, Cover | undefined] => {
    const free = !choices[id] && !choices.all, who = id === "planner" && goal ? goal : cast[i % Math.max(1, cast.length)];
    return [id, free && who ? look(who) : cover(id)];
  }));
  return {
    ...c, choices, ...(anyone && { anyone }), covers: { start: cover("start"), today: cover("today"), pulls: cover("pulls"), ...sides }, cover: cover("today"),
    ...(icon && { signs: { ...c.signs, game: icon } }),
    ...(c.roster && { roster: { ...c.roster, people: people!.map((p) => ({ ...p, cover: !choices.all?.pic && !choices.all?.none && plain(p.name) === front })) } }),
    ...(c.planner && { planner: {
      ...c.planner, goals: c.planner.goals.map((g) => ({ ...g, face: face(g.name) ?? g.face })),
      groups: c.planner.groups.map((g) => ({ ...g, items: g.items.map((n) => ({ ...n, who: n.who?.map((w) => ({ ...w, face: face(w.name) ?? w.face })) })) })),
    } }),
  };
}
