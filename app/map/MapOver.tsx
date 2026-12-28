import "../../design/map/map.css";
import "./map.css";
import { useEffect, useMemo, useState } from "preact/hooks";
import { live } from "../../design/map/live";
import { MapView, type Phase } from "../../design/map/MapView";
import type { Following, Lay, Sheet } from "../../design/map/types";
import type { Store } from "../core/host";
import type { AppState } from "../core/types";
import type { Region } from "../core/explored";
import { groundOf } from "./ground";
import { follow, hold, mouse, useWatching } from "./look";
import { middle } from "./place";
import { autosOf, type MapSource } from "./source";
import { useMap, useSheets } from "./useMap";

interface Props { store: Store; state: AppState; accountId: string; source: MapSource; /** The regions of the game, as its file gives them. */ regions?: Region[]; close: () => void }

/** The layer over the running game. The game's own map is underneath. */
export function MapOver(p: Props) {
  const { sheets, sheet, setSheet, fresh, problem, retry } = useSheets(p.store, p.state, p.accountId, p.source);
  return sheets && sheet ? <Over key={sheet} {...p} sheets={sheets} sheet={sheet} setSheet={setSheet} fresh={fresh} /> : <Waiting problem={problem} retry={retry} close={p.close} />;
}

function Over({ store, state, accountId, source, regions, close, sheets, sheet, setSheet, fresh }: Props & { fresh: boolean; sheets: Sheet[]; sheet: string; setSheet: (id: string) => void }) {
  const map = useMap(store, state, accountId, source, sheets, sheet, regions);
  const { data, marks, change } = map;
  const [phase, setPhase] = useState<Phase>("ready");
  const at = useMemo(() => data && live(marks.lay[sheet] ?? middle(data, innerWidth, innerHeight, map.own)), [data, sheet]);
  const ground = useMemo(() => data && groundOf(data.picture, true), [data]);
  const watching = useWatching();

  const { look } = source;
  const able = look?.sheet === sheet;
  const follows = Boolean(able && marks.auto.follow);
  const [how, setHow] = useState<Following>("looking");
  const [trouble, setTrouble] = useState("");
  const laying = phase === "lining";
  useEffect(() => {
    if (!follows || !look || !data || !at || laying) return;
    setHow("looking");
    setTrouble("");
    return follow(data, look, marks.lay[sheet] ?? null, (f) => {
      if (f.lay) at.put(f.lay);
      setHow(f.how);
    }, (e) => { setHow("waiting"); setTrouble(`Following didn't start. ${e}`); });
  }, [follows, look, data, at, laying]);

  // Remembered when it is laid by hand, and once at the end when following. Saving is too slow to do on every step.
  const keep = (lay: Lay) => void change({ map: "lay", sheet, lay });
  useEffect(() => {
    if (!at || !follows) return;
    let found = false;
    const off = at.watch(() => { found = true; });
    return () => { off(); if (found) keep(at.now()); };
  }, [at, follows]);
  const step = (p: Phase) => {
    if (phase === "lining" && p === "ready" && at) keep(at.now());
    setPhase(p);
  };

  if (!data || !at || !ground) return <Waiting problem={map.problem} retry={map.retry} close={close} />;
  const ask = able && !marks.asked && !marks.auto.follow ? (on: boolean) => {
    void change({ map: "set", change: { asked: true } });
    if (on) void change({ map: "auto", which: "follow", on: true });
  } : undefined;
  return (
    <>
      <MapView key={sheet} over content={map.content} act={map.act} live={at} close={close} shortcut={state.settings.hotkeys.map}
        sheets={sheets} sheet={sheet} setSheet={setSheet} choose={fresh} words={source.words} more={map.more} picture={map.picture} canType={false} watch={step} ground={ground}
        autos={autosOf(look)} following={follows ? how : undefined} watching={watching} ask={ask} mouse={mouse} hold={hold} />
      {trouble && follows && <p class="map-trouble" role="status">{trouble}</p>}
    </>
  );
}

function Waiting({ problem, retry, close }: { problem: string; retry: () => void; close: () => void }) {
  useEffect(() => { hold(true); return () => hold(false); }, []);
  return (
    <div class="map-wait" role="status">
      {problem ? <>{problem}<button type="button" onClick={retry}>Try again</button></> : "Fetching the pins. The first time takes a moment."}
      <button type="button" class="quiet" onClick={close}>Close</button>
    </div>
  );
}
