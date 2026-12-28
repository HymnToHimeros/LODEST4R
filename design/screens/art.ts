import type { ArtChoice, Cover, GameContent, Person, Place } from "./types";

/** Where a picture stands in its place: which point of it, in percent, and how large. At 1 all of it is in sight. */
export const PLACES: { id: Place; name: string }[] = [{ id: "start", name: "the opening page" }, { id: "today", name: "Today" }, { id: "pulls", name: "the counter" }];

const plain = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");
/** The key a character's own picture is kept under. Their name decides, so an import can never lose it. */
export const artOf = (part: "art" | "face", name: string) => `${part}/${plain(name)}`;

/** Puts everything the person chose in place of the game's own pictures. What isn't chosen stays as it is. */
export function dressed(c: GameContent, choices: Record<string, ArtChoice> = {}): GameContent {
  const face = (name: string) => choices[artOf("face", name)]?.pic;
  const dress = <P extends { name: string; art?: string; card?: string; face?: string; tone?: string }>(p: P): P & Pick<Person, "artAt" | "gameArt" | "gameFace"> => {
    const a = choices[artOf("art", p.name)], f = face(p.name);
    return { ...p, ...(a && { art: a.pic ?? p.art, card: a.pic ?? p.card, artAt: a.at, gameArt: p.art }), ...(f && { face: f, gameFace: p.face }) };
  };
  const people = c.roster?.people.map(dress);
  const anyone = c.anyone?.map(dress);
  const look = (name: string): Cover | undefined => {
    const p = [...(people ?? []), ...(anyone ?? [])].find((x) => plain(x.name) === plain(name));
    return p && { name: p.name, art: p.art, card: p.card, face: "gameFace" in p && p.gameFace ? p.gameFace : p.face, tone: p.tone, at: p.artAt };
  };
  const cover = (place: Place): Cover | undefined => {
    const w = choices[place] ?? choices.all;
    if (w?.none) return undefined;
    if (w?.pic) return { name: "", art: w.pic, tone: c.cover?.tone, at: w.at };
    const who = w?.who ?? c.cover?.name;
    const found = who === undefined ? undefined : look(who) ?? (w ? undefined : c.cover);
    return found && { ...found, at: w?.at ?? found.at };
  };
  const front = plain(choices.all?.who ?? c.cover?.name ?? "");
  const icon = choices.icon?.pic;
  return {
    ...c, choices, ...(anyone && { anyone }), covers: { start: cover("start"), today: cover("today"), pulls: cover("pulls") }, cover: cover("today"),
    ...(icon && { signs: { ...c.signs, game: icon } }),
    ...(c.roster && { roster: { ...c.roster, people: people!.map((p) => ({ ...p, cover: !choices.all?.pic && !choices.all?.none && plain(p.name) === front })) } }),
    ...(c.planner && { planner: {
      ...c.planner, goals: c.planner.goals.map((g) => ({ ...g, face: face(g.name) ?? g.face })),
      groups: c.planner.groups.map((g) => ({ ...g, items: g.items.map((n) => ({ ...n, who: n.who?.map((w) => ({ ...w, face: face(w.name) ?? w.face })) })) })),
    } }),
  };
}
