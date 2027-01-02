import type { Settings } from "./types";

// Shortcuts as Windows takes them, such as "Ctrl+Shift+F2", from the keys somebody really presses.

const PLAIN = /^(?:Key([A-Z])|Digit(\d)|(F(?:[1-9]|1\d|2[0-4]))|(Numpad\d)|(Space|Insert|Delete|Home|End|PageUp|PageDown|ArrowUp|ArrowDown|ArrowLeft|ArrowRight))$/;

/** What nearly every program uses. Taken from Windows, it would stop working everywhere while a game is in front. */
const EVERYDAY = /^Ctrl\+[ACKSVXYZ]$/;

export interface Pressed { code: string; /** Windows' own number of the key. It goes by the letter printed on it, where `code` goes by its place on an American keyboard. */ keyCode?: number; ctrlKey: boolean; altKey: boolean; shiftKey: boolean; metaKey: boolean }

/** The key by its number, because on a Swiss or German keyboard Z and Y have changed places. */
function printed(n: number): string | undefined {
  if (n >= 65 && n <= 90) return `Key${String.fromCharCode(n)}`;
  if (n >= 48 && n <= 57) return `Digit${n - 48}`;
  if (n >= 96 && n <= 105) return `Numpad${n - 96}`;
  if (n >= 112 && n <= 135) return `F${n - 111}`;
  return { 16: "Shift", 17: "Control", 18: "Alt" }[n];
}

/** The shortcut these keys make, or why they don't make one. Nothing at all while only Ctrl, Alt or Shift is held. */
export function shortcutOf(e: Pressed): { keys: string } | { no: string } | null {
  const code = printed(e.keyCode ?? 0) ?? e.code;
  if (/^(Control|Alt|Shift|Meta|OS)/.test(code)) return null;
  if (e.metaKey) return { no: "Windows keeps shortcuts with its own key for itself." };
  const m = PLAIN.exec(code), key = m && (m[1] ?? m[2] ?? m[3] ?? m[4] ?? m[5]);
  if (!key) return { no: "That key can't be used. Take a letter, a number or an F key." };
  // A key on its own would be taken away from the game and from everything else.
  if (!e.ctrlKey && !e.altKey && !m[3]) return { no: "Hold Ctrl or Alt with it, or the game would lose that key." };
  if (e.altKey && !e.ctrlKey && key === "F4") return { no: "Alt+F4 closes programs." };
  if (e.altKey && e.ctrlKey && key === "Delete") return { no: "Windows keeps Ctrl+Alt+Delete for itself." };
  const keys = [e.ctrlKey && "Ctrl", e.altKey && "Alt", e.shiftKey && "Shift", key].filter(Boolean).join("+");
  if (EVERYDAY.test(keys)) return { no: `${keys} is used for something else nearly everywhere.` };
  return { keys };
}

const plain = (keys: string) => keys.toLowerCase().split("+").map((k) => k.trim().replace(/^control$/, "ctrl").replace(/^(key|digit)(?=.$)/, "")).sort().join("+");

/** Which other view already has this shortcut. */
export const takenBy = (all: Settings["hotkeys"], id: keyof Settings["hotkeys"], keys: string) => (Object.keys(all) as (typeof id)[]).find((k) => k !== id && plain(all[k]) === plain(keys));
