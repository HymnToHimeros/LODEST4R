import type { Settings } from "./types";

// Shortcuts as Windows takes them, such as "Ctrl+Shift+F2", from the keys somebody really presses.

const PLAIN = /^(?:Key([A-Z])|Digit(\d)|(F(?:[1-9]|1\d|2[0-4]))|(Numpad\d)|(Space|Insert|Delete|Home|End|PageUp|PageDown|ArrowUp|ArrowDown|ArrowLeft|ArrowRight|Backquote|Minus|Equal))$/;

export interface Pressed { code: string; ctrlKey: boolean; altKey: boolean; shiftKey: boolean; metaKey: boolean }

/** The shortcut these keys make, or why they don't make one. Nothing at all while only Ctrl, Alt or Shift is held. */
export function shortcutOf(e: Pressed): { keys: string } | { no: string } | null {
  if (/^(Control|Alt|Shift|Meta|OS)/.test(e.code)) return null;
  if (e.metaKey) return { no: "Windows keeps shortcuts with its own key for itself." };
  const m = PLAIN.exec(e.code), key = m && (m[1] ?? m[2] ?? m[3] ?? m[4] ?? m[5]);
  if (!key) return { no: "That key can't be used. Take a letter, a number or an F key." };
  // A key on its own would be taken away from the game and from everything else.
  if (!e.ctrlKey && !e.altKey && !m[3]) return { no: "Hold Ctrl or Alt with it, or the game would lose that key." };
  if (e.altKey && !e.ctrlKey && key === "F4") return { no: "Alt+F4 closes programs." };
  return { keys: [e.ctrlKey && "Ctrl", e.altKey && "Alt", e.shiftKey && "Shift", key].filter(Boolean).join("+") };
}

const plain = (keys: string) => keys.toLowerCase().split("+").map((k) => k.trim().replace(/^control$/, "ctrl").replace(/^(key|digit)(?=.$)/, "")).sort().join("+");

/** Which other view already has this shortcut. */
export const takenBy = (all: Settings["hotkeys"], id: keyof Settings["hotkeys"], keys: string) => (Object.keys(all) as (typeof id)[]).find((k) => k !== id && plain(all[k]) === plain(keys));
