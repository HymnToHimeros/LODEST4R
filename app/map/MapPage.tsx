import "../../design/map/map.css";
import "./map.css";
import { useEffect, useMemo, useRef, useState } from "preact/hooks";
import { live } from "../../design/map/live";
import { MapView } from "../../design/map/MapView";
import type { Sheet } from "../../design/map/types";
import type { Store } from "../core/host";
import type { AppState } from "../core/types";
import { groundOf } from "./ground";
import { middle } from "./place";
import { autosOf, type MapSource } from "./source";
import { useCounts, useMap, useSheets } from "./useMap";

interface Props { store: Store; state: AppState; accountId: string; source: MapSource }

/** The same pins and marks inside the app, on a map of its own. */
export function MapPage(p: Props) {
  const { sheets, sheet, setSheet, problem, retry } = useSheets(p.store, p.state, p.accountId, p.source);
  return (
    <>
      {sheets && sheet ? <Sheets {...p} sheets={sheets} sheet={sheet} setSheet={setSheet} /> : <div class="map-frame"><Wait problem={problem} retry={retry} /></div>}
      <p class="source">{p.source.website ? `Pins, hints and map pictures come from ${p.source.website} and belong to their owners. They are kept only on this PC.` : "Every pin on this map is your own."}{p.source.note && ` ${p.source.note}`}</p>
    </>
  );
}

function Sheets({ store, state, accountId, source, sheets, sheet, setSheet }: Props & { sheets: Sheet[]; sheet: string; setSheet: (id: string) => void }) {
  const map = useMap(store, state, accountId, source, sheets, sheet);
  useCounts(store, accountId, source, sheets);
  const frame = useRef<HTMLDivElement>(null);
  const [ready, setReady] = useState(false);
  useEffect(() => setReady(true), []);
  const { data } = map;
  const lay = useMemo(() => data && ready && live(middle(data, frame.current!.clientWidth, frame.current!.clientHeight, map.own)), [data, ready]);
  const ground = useMemo(() => data && groundOf(data.picture), [data]);
  return (
    <div class="map-frame" ref={frame}>
      {lay && ground ? (
        <MapView key={sheet} over={false} content={map.content} act={map.act} live={lay} sheets={sheets} sheet={sheet} setSheet={setSheet} words={source.words} more={map.more} picture={map.picture} autos={autosOf(source.look)} ground={ground} />
      ) : <Wait problem={map.problem} retry={map.retry} />}
    </div>
  );
}

const Wait = ({ problem, retry }: { problem: string; retry: () => void }) => (
  <div class="map-wait" role="status">{problem ? <>{problem}<button type="button" onClick={retry}>Try again</button></> : "Fetching the pins. The first time takes a moment."}</div>
);
