import { useLayoutEffect, useState } from "preact/hooks";
import type { Host, Store } from "../../core/host";
import { shortcutOf, takenBy } from "../../core/keys";
import { newState } from "../../core/state";
import type { AppState, Settings } from "../../core/types";

type Id = keyof Settings["hotkeys"];
const GROUPS: [string, [Id, string, string][]][] = [
  ["Pages and cards", [
    ["deck", "Full-screen view", "All pages of the game you are in"],
    ["overlay", "Show or hide the overlay", "The thin bar and the cards"],
    ["move", "Move the cards", "Drag them, then press it again"],
    ["map", "Exploration map", "Over the game's own map"],
    ["desk", "Guide and blueprints", "Beside the running game"],
    ["look", "Gear at a glance", "With a piece open in the game: what it is worth, and for whom. It takes the stamina along if it can see it"],
  ]],
  ["Looking things up", [
    ["find", "Look something up", "Press any words in the game, and a video or the wiki opens in a small window"],
    ["play", "Pause that video", "And go on again. On a page it scrolls down"],
    ["back", "Ten seconds back", "On a page it scrolls up"],
  ]],
  ["The story", [["voice", "Read the story aloud", "On until you press it again"]]],
];
const VIEWS = GROUPS.flatMap(([, l]) => l);

/** A shortcut as keys to look at. */
const Caps = ({ keys }: { keys: string }) => <span class="caps">{keys.split("+").map((k) => <kbd key={k}>{k.replace(/^Arrow/, "").replace(/^Numpad/, "Num ").replace("Backquote", "`").replace("Minus", "-").replace("Equal", "=")}</kbd>)}</span>;

export function Keys({ host, store, state }: { host: Host; store: Store; state: AppState }) {
  const { hotkeys } = state.settings;
  const [asking, ask] = useState<Id | null>(null);
  const [says, say] = useState("");
  const first = newState().settings.hotkeys;
  const set = (change: Partial<Settings["hotkeys"]>) => { store.say(""); void store.do({ do: "settings", change: { hotkeys: { ...hotkeys, ...change } } }); };
  // Windows hands these keys to the overlay before any window hears them, so it lets go of them while one is being chosen.
  useLayoutEffect(() => {
    if (!asking) return;
    void host.setHotkeys(null).catch(() => {});
    return () => void host.setHotkeys(store.state.settings.hotkeys).catch((e: Error) => store.say(e.message));
  }, [asking, host, store]);
  useLayoutEffect(() => {
    if (!asking) return;
    const down = (e: KeyboardEvent) => {
      if (e.key === "Tab") return ask(null);
      e.preventDefault();
      e.stopPropagation();
      if (e.key === "Escape") return ask(null);
      const got = shortcutOf(e);
      if (!got) return;
      if ("no" in got) return say(got.no);
      const other = takenBy(hotkeys, asking, got.keys);
      if (other) return say(`${got.keys} already opens "${VIEWS.find(([id]) => id === other)![1]}".`);
      set({ [asking]: got.keys });
      ask(null);
    };
    addEventListener("keydown", down, true);
    return () => removeEventListener("keydown", down, true);
  }, [asking, hotkeys]);
  return (
    <>
      <p class="lede">They work while a game is in front, and leave every other program alone. Press one here, then the keys you want instead.</p>
      {GROUPS.map(([title, list]) => (
        <section key={title}>
          <h2>{title}</h2>
          <ul class="rows keys">
            {list.map(([id, name, what]) => (
              <li key={id}>
                <span>{name}<small>{asking === id && says ? <em role="alert">{says}</em> : what}</small></span>
                <button type="button" class={`press ${asking === id ? "asking" : ""}`} aria-label={`${name}: ${hotkeys[id]}. Change it`} onClick={() => { say(""); ask(asking === id ? null : id); }} onBlur={() => asking === id && ask(null)}>
                  {asking === id ? "Press the keys…" : <Caps keys={hotkeys[id]} />}
                </button>
              </li>
            ))}
          </ul>
        </section>
      ))}
      <p class="note">In this window, Ctrl+K searches everything.{VIEWS.some(([id]) => hotkeys[id] !== first[id]) && <> <button type="button" class="link" onClick={() => set(first)}>Back to Alt and a number</button></>}</p>
    </>
  );
}
