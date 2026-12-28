import { useEffect, useState } from "preact/hooks";
import type { Store } from "../core/host";
import { collect, nearest, say } from "./look";
import { load } from "./loaded";
import type { MapSource } from "./source";

/** Marks chests while the game is in front, for as long as the person has that switched on. Says so in a few words each time. */
export function Collect({ store, accountId, source }: { store: Store; accountId: string; source: MapSource }) {
  const on = Boolean(store.state.data[accountId]?.map?.auto.collect);
  const { look } = source;
  const [note, setNote] = useState("");
  useEffect(() => {
    if (!note) return;
    const t = setTimeout(() => setNote(""), note.length > 60 ? 9000 : 4000);
    return () => clearTimeout(t);
  }, [note]);
  useEffect(() => {
    if (!on || !look?.signs) return;
    const tell = (text: string, show = true) => { say(text); if (show) setNote(text); };
    const clock = () => new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
    return collect(() => load(source, look.sheet), look, (d, o) => {
      const m = store.state.data[accountId]?.map;
      // A place the person said is open may well be opened now, but their word stays theirs.
      const place = nearest(d, o, (p) => Boolean(m?.said[p.id] === "found" || m?.seen.includes(p.id)));
      if (!place) return tell(`${o.word} opened at ${clock()}, but no open pin fits. Nothing marked.`);
      void store.do({ do: "map", accountId, change: { map: "saw", ids: [place.id] } });
      tell(`${o.word} marked at ${clock()}.`);
    }, (s) => {
      if (s.step === "beside") tell(`Sees a ${s.word}. Waiting for you to open it.`, false);
      if (s.step === "left") tell(`Saw a ${s.word} at ${clock()}, but you walked on.`, false);
      if (s.step === "nowhere") tell(`${s.word} opened at ${clock()}, but the small round map didn't show clearly where you are. Nothing marked.`);
    }, (e) => {
      void store.do({ do: "map", accountId, change: { map: "auto", which: "collect", on: false } });
      tell(`"Mark what I open" was switched off. ${e}`);
    });
  }, [on, look, source, accountId, store]);
  return note ? <p class="map-trouble" role="status">{note}</p> : null;
}
