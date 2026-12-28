import "../../design/map/map.css";
import "./map.css";
import { useEffect, useMemo, useRef, useState } from "preact/hooks";
import { MapView, type Phase } from "../../design/map/MapView";
import type { Lay } from "../../design/map/types";
import type { Store } from "../core/host";
import type { AppState } from "../core/types";
import { Ground } from "./Ground";
import { follow } from "./look";
import { middle } from "./place";
import type { MapSource } from "./source";
import { useMap } from "./useMap";

/** The layer over the running game. The game's own map is underneath. */
export function MapOver({ store, state, accountId, source, letThrough, passes, close }: { store: Store; state: AppState; accountId: string; source: MapSource; letThrough: (on: boolean) => void; passes: boolean; close: () => void }) {
  const [sheet, setSheet] = useState(source.sheets[0]!.id);
  const map = useMap(store, state, accountId, source, sheet);
  const [phase, setPhase] = useState<Phase>("ready");
  const saved = map.marks.lay[sheet];
  const [lay, setLay] = useState<Lay | null>(null);
  useEffect(() => setLay(null), [sheet]);
  const first = useMemo(() => map.data && middle(map.data, innerWidth, innerHeight), [map.data]);
  const at = lay ?? saved ?? first;

  // Saved a moment after the last move, not on every step of it.
  const { change } = map;
  const latest = useRef(change);
  latest.current = change;
  useEffect(() => {
    if (!lay) return;
    const t = setTimeout(() => void latest.current({ map: "lay", sheet, lay }), 600);
    return () => clearTimeout(t);
  }, [lay, sheet]);

  // The pins move with the game's map, except while they are laid by hand.
  const { look } = source;
  const able = look?.sheet === sheet;
  const follows = able && map.marks.auto.follow;
  const [lost, setLost] = useState(false);
  const [trouble, setTrouble] = useState("");
  const start = useRef<Lay | null>(null);
  start.current = lay ?? saved ?? null;
  useEffect(() => {
    if (!follows || !look || !map.data || phase === "lining") return;
    setLost(!start.current);
    setTrouble("");
    return follow(map.data, look, start.current, (f) => { setLost(f.lost); if (f.lay) setLay(f.lay); }, (e) => { setLost(true); setTrouble(`Following didn't start. ${e}`); });
  }, [follows, look, map.data, phase === "lining"]);
  const content = useMemo(() => (able ? map.content : { ...map.content, auto: { ...map.content.auto, follow: false } }), [able, map.content]);

  if (!map.data || !at) return (
    <div class="map-wait" role="status">
      {map.problem ? <>{map.problem}<button type="button" onClick={map.retry}>Try again</button></> : "Fetching the pins. The first time takes a moment."}
      <button type="button" class="quiet" onClick={close}>Close</button>
    </div>
  );
  return (
    <MapView key={sheet} over content={content} act={map.act} lay={at} setLay={setLay} letThrough={letThrough} close={close} shortcut={state.settings.hotkeys.map}
      sheets={source.sheets} sheet={sheet} setSheet={setSheet} more={map.more} picture={map.picture} canType={false} start={saved || follows ? "ready" : "lining"} passes={passes} lost={follows && lost} autos={able ? ["follow", "collect"] : []} watch={(p) => { setPhase(p); if (p === "ready" && !follows) void change({ map: "lay", sheet, lay: at }); }}>
      {phase === "lining" && <Ground picture={map.data.picture} lay={at} width={innerWidth} height={innerHeight} faint />}
      {trouble && follows && <p class="map-trouble" role="status">{trouble}</p>}
    </MapView>
  );
}
