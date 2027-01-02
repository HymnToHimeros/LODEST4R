import { useEffect, useMemo, useState } from "preact/hooks";
import { nameKey, speaking, voiceFor, type Voice } from "../../core/dialogue";
import type { Host, StoryDay, Store } from "../../core/host";
import type { AppState, Settings } from "../../core/types";
import { Glyph } from "../../../design/screens/parts";
import type { Game } from "../../../design/screens/types";
import { Pick, Slide, Switch } from "../../ui/parts";

const plainName = (v: Voice) => `${v.name.replace(/^Microsoft\s+/, "")} (${v.kind}, ${v.language})`;

/** Reading the story aloud, and looking things up over the game. */
export function Stories({ host, store, state, games }: { host: Host; store: Store; state: AppState; games: Game[] }) {
  const { voice: v, guide: g, hotkeys } = state.settings, { speaker } = host;
  const [voices, have] = useState<Voice[]>([]);
  const [id, look] = useState("");
  const [days, got] = useState<StoryDay[]>([]);
  const with_ = games.filter((x) => state.packs[x.content.id]?.pack.dialogue), game = with_.find((x) => x.content.id === id) ?? with_[0], gameId = game?.content.id ?? "";
  useEffect(() => { void speaker?.voices().then(have, () => {}); }, [speaker]);
  useEffect(() => { got([]); if (gameId) void speaker?.story(gameId).then(got, () => {}); }, [speaker, gameId]);
  const people = useMemo(() => {
    const all = new Map<string, { name: string; lines: number; last: string }>();
    // Oldest first, so that the last thing somebody said is the newest.
    for (const d of [...days].reverse()) for (const l of d.lines) if (l?.who) { const k = nameKey(l.who), p = all.get(k); all.set(k, { name: l.who, lines: (p?.lines ?? 0) + 1, last: l.text }); }
    return [...all].sort((a, b) => b[1].lines - a[1].lines).slice(0, 60);
  }, [days]);
  const set = (change: Partial<Settings["voice"]>) => void store.do({ do: "settings", change: { voice: { ...v, ...change } } });
  const guide = (change: Partial<Settings["guide"]>) => void store.do({ do: "settings", change: { guide: { ...g, ...change } } });
  const chosen = v.who[gameId] ?? {};
  const give = (key: string, to: string) => { const { [key]: _, ...rest } = chosen; set({ who: { ...v.who, [gameId]: to === "" ? rest : { ...rest, [key]: to === "off" ? { off: true } : { voice: to } } } }); };
  const hear = (who: string, text: string) => { const how = voiceFor(who, voices, chosen[nameKey(who)]); if (how) void speaker?.say(text.slice(0, 240), { ...how, speed: v.speed / 100, volume: v.loud / 100 }).catch((e: Error) => store.say(e.message)); };
  const mine = speaking(voices);
  const finds = state.finds?.length ?? 0;
  return (
    <>
      <section>
        <h2>Reading the story aloud</h2>
        <p class="lede">Press <b>{hotkeys.voice}</b> in the game. The lines on the screen are read by the voices of Windows, everybody with one of their own, until you press it again.</p>
        {speaker ? (
          <>
            <ul class="rows">
              <li><span>Keep every line<small>They are in the Journal, under Story, only on this computer</small></span><Switch id="story-keep" on={v.keep} label="Keep every line" onChange={(keep) => set({ keep })} /></li>
            </ul>
            <Slide id="voice-speed" label="Speed" from={60} to={200} step={10} value={v.speed} says={(n) => `${n}%`} now={() => {}} set={(speed) => set({ speed })} />
            <Slide id="voice-loud" label="Loudness" from={10} to={100} value={v.loud} says={(n) => `${n}%`} now={() => {}} set={(loud) => set({ loud })} />
            <p><button type="button" class="quiet" onClick={() => hear("", "This is how a story sounds from now on.")}>Let me hear it</button></p>
            {voices.length > 0 && !mine[0]!.language.toLowerCase().startsWith("en") && <p class="note">Windows has no English voice on this computer yet. You can add one in Windows' own settings, under Time & language, Speech.</p>}
          </>
        ) : <p class="note">This works in the Windows app only.</p>}
      </section>
      {speaker && game && people.length > 0 && (
        <section>
          <h2>Who sounds how</h2>
          {with_.length > 1 && <div class="which" role="group" aria-label="Voices of">{with_.map((x) => <button key={x.content.id} type="button" aria-pressed={x === game} title={x.content.name} aria-label={x.content.name} onClick={() => look(x.content.id)}><Glyph game={x} of="game" size={34} /></button>)}</div>}
          <ul class="rows voices">{people.map(([key, p]) => (
            <li key={key}>
              <span>{p.name}<small>{p.lines} {p.lines === 1 ? "line" : "lines"}</small></span>
              <select aria-label={`Voice of ${p.name}`} value={chosen[key]?.off ? "off" : chosen[key]?.voice ?? ""} onChange={(e) => give(key, e.currentTarget.value)}>
                <option value="">Chosen by LODEST4R</option>
                {mine.map((o) => <option key={o.id} value={o.id}>{plainName(o)}</option>)}
                <option value="off">Silent</option>
              </select>
              <button type="button" class="quiet small" disabled={chosen[key]?.off} aria-label={`Hear ${p.name}`} onClick={() => hear(p.name, p.last)}>Hear</button>
            </li>
          ))}</ul>
        </section>
      )}
      <section>
        <h2>Looking things up over the game</h2>
        <p class="lede">Press <b>{hotkeys.find}</b>, then any words on the screen. A video or the wiki opens in a small window that stays while you play.</p>
        <ul class="rows">
          <li><span>Look here first<small>You can change over in the game at any time</small></span><Pick label="Look here first" of={[["videos", "Videos"], ["wiki", "Wiki"]]} at={g.on} set={(on) => guide({ on })} /></li>
          <li><span>What you looked up<small>{finds ? `${finds} ${finds === 1 ? "page" : "pages"}, each with the place in its video` : "Nothing yet"}</small></span><button type="button" class="quiet" disabled={!finds} onClick={() => void store.do({ do: "forgetFinds" })}>Forget them</button></li>
          {host.forgetGuide && <li><span>What those websites remember<small>Their cookies and answers. They have a browser of their own, apart from your logins here</small></span><button type="button" class="quiet" onClick={() => void host.forgetGuide!().then(() => store.say("The websites in the small window know nothing any more."), (e: Error) => store.say(e.message))}>Clear</button></li>}
        </ul>
        <Slide id="guide-solid" label="How solid the window is" note="While you play" from={30} to={100} value={g.solid} says={(n) => `${n}%`} now={() => {}} set={(solid) => guide({ solid })} />
      </section>
    </>
  );
}
