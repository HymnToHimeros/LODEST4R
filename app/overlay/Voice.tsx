import { useEffect, useRef, useState } from "preact/hooks";
import { dialogueIn, nameKey, speaking, Teller, voiceFor, type Voice as OneVoice } from "../core/dialogue";
import { dayOf } from "../core/days";
import type { Speaker, StoryLine } from "../core/host";
import type { GamePack, Settings } from "../core/types";

/** Reads the characters' lines aloud while a story runs, and writes them down. Nearly nothing of it is to be seen. */
export function Voice({ pack, speaker, settings }: { pack: GamePack; speaker: Speaker; settings: Settings }) {
  const [hint, say] = useState("");
  const now = useRef(settings);
  now.current = settings;
  // By what it says, because every save brings the same game along as a new object.
  const { id } = pack, where = JSON.stringify(pack.dialogue ?? null);
  useEffect(() => {
    const def = JSON.parse(where) as GamePack["dialogue"] | null;
    if (!def) return say(`Reading aloud doesn't know ${pack.name} yet.`);
    const teller = new Teller();
    let voices: OneVoice[] = [], timer = 0;
    const tell = (text: string, ms = 5000) => { say(text); clearTimeout(timer); timer = window.setTimeout(() => say(""), ms); };
    tell("Reading the story aloud. Lines that already have a voice are read too.");
    speaker.voices().then((v) => {
      voices = v;
      if (!v.length) tell("Windows has no voices on this computer, so nothing can be read aloud.", 9000);
      else if (!speaking(v)[0]!.language.toLowerCase().startsWith("en")) tell("Windows has no English voice yet. You can add one in Windows' settings, under Time & language, Speech.", 9000);
    }, (e: Error) => tell(e.message, 9000));
    const off = speaker.watch(def.part, (g) => {
      const got = teller.hear(dialogueIn(g.words, def, g.width, g.height), Date.now());
      if (!got) return;
      const { voice: v } = now.current, who = got.line.who;
      if (v.keep) {
        const line: StoryLine = { at: Date.now(), who, text: got.say };
        void speaker.keep(id, dayOf(line.at), line).catch((e: Error) => tell(e.message));
      }
      const how = voiceFor(who, voices, v.who[id]?.[nameKey(who)]);
      if (how) void speaker.say(got.say, { ...how, speed: v.speed / 100, volume: v.loud / 100 }).catch((e: Error) => tell(e.message));
      else speaker.hush();
    }, (why) => tell(why, 12000));
    return () => { off(); speaker.hush(); clearTimeout(timer); };
  }, [id, where, pack.name, speaker]);
  return hint ? <p class="glance-hint high" role="status">{hint}<kbd>{settings.hotkeys.voice}</kbd></p> : null;
}
