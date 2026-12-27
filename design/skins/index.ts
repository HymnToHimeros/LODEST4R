import type { Skin } from "../screens/types";

/** Finds every skin by itself. Adding or deleting a folder is all it takes. */
export const skins = Object.values(import.meta.glob<{ skin: Skin }>("./*/skin.tsx", { eager: true })).map((m) => m.skin).sort((a, b) => a.order - b.order);
