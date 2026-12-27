import type { Skin } from "../screens/types";

const all = Object.values(import.meta.glob<{ skin: Skin }>("./*/skin.tsx", { eager: true })).map((m) => m.skin).sort((a, b) => a.order - b.order);

export const plain = all.find((s) => s.id === "plain")!;
/** The skins that belong to a game. Adding or deleting a folder is all it takes. */
export const skins = all.filter((s) => s !== plain);
/** A game without a skin still looks like LODEST4R. */
export const skinFor = (id: string) => skins.find((s) => s.id === id) ?? plain;
