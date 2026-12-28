import "../../design/map/map.css";
import "./map.css";
import { useEffect, useMemo, useRef, useState } from "preact/hooks";
import { live } from "../../design/map/live";
import { MapView } from "../../design/map/MapView";
import type { Store } from "../core/host";
import type { AppState } from "../core/types";
import { groundOf } from "./ground";
import { middle } from "./place";
import type { MapSource } from "./source";
import { useMap } from "./useMap";

/** The same pins and marks inside the app, on a map of its own. */
export function MapPage({ store, state, accountId, source }: { store: Store; state: AppState; accountId: string; source: MapSource }) {
  const [sheet, setSheet] = useState(source.sheets[0]!.id);
  const map = useMap(store, state, accountId, source, sheet);
  const frame = useRef<HTMLDivElement>(null);
  const [ready, setReady] = useState(false);
  useEffect(() => setReady(true), []);
  const { data } = map;
  const lay = useMemo(() => data && ready && live(middle(data, frame.current!.clientWidth, frame.current!.clientHeight)), [data, ready]);
  const ground = useMemo(() => data && groundOf(data.picture), [data]);
  return (
    <>
      <div class="map-frame" ref={frame}>
        {lay && ground ? (
          <MapView key={sheet} over={false} content={map.content} act={map.act} live={lay} sheets={source.sheets} sheet={sheet} setSheet={setSheet} more={map.more} picture={map.picture} autos={source.look ? ["follow", "collect"] : []} ground={ground} />
        ) : (
          <div class="map-wait" role="status">{map.problem ? <>{map.problem}<button type="button" onClick={map.retry}>Try again</button></> : "Fetching the pins. The first time takes a moment."}</div>
        )}
      </div>
      <p class="source">Pins, hints and map pictures come from {source.website} and belong to their owners. They are kept only on this PC.</p>
    </>
  );
}
