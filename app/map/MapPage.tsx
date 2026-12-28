import "../../design/map/map.css";
import "./map.css";
import { useEffect, useRef, useState } from "preact/hooks";
import { MapView } from "../../design/map/MapView";
import type { Lay } from "../../design/map/types";
import type { Store } from "../core/host";
import type { AppState } from "../core/types";
import { Ground } from "./Ground";
import { middle } from "./place";
import type { MapSource } from "./source";
import { useMap } from "./useMap";

/** The same pins and marks inside the app, on a map of its own. */
export function MapPage({ store, state, accountId, source }: { store: Store; state: AppState; accountId: string; source: MapSource }) {
  const [sheet, setSheet] = useState(source.sheets[0]!.id);
  const map = useMap(store, state, accountId, source, sheet);
  const frame = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });
  const [lay, setLay] = useState<Lay | null>(null);
  useEffect(() => setLay(null), [sheet]);
  useEffect(() => {
    const look = new ResizeObserver(() => frame.current && setSize({ w: frame.current.clientWidth, h: frame.current.clientHeight }));
    look.observe(frame.current!);
    return () => look.disconnect();
  }, []);
  const at = lay ?? (map.data && size.w ? middle(map.data, size.w, size.h) : null);
  return (
    <>
      <div class="map-frame" ref={frame}>
        {map.data && at ? (
          <MapView key={sheet} over={false} content={map.content} act={map.act} lay={at} setLay={setLay} sheets={source.sheets} sheet={sheet} setSheet={setSheet} more={map.more} picture={map.picture} autos={source.look ? ["follow", "collect"] : []}>
            <Ground picture={map.data.picture} lay={at} width={size.w} height={size.h} />
          </MapView>
        ) : (
          <div class="map-wait" role="status">{map.problem ? <>{map.problem}<button type="button" onClick={map.retry}>Try again</button></> : "Fetching the pins. The first time takes a moment."}</div>
        )}
      </div>
      <p class="source">Pins, hints and map pictures come from {source.website} and belong to their owners. They are kept only on this PC.</p>
    </>
  );
}
