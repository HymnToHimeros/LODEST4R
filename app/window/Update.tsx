import { version } from "../../package.json";
import { duration } from "../core/calc";
import { named, type Updates } from "../ui/update";

/** What is new, one thing on each line. */
const News = ({ notes }: { notes: string }) => { const all = notes.split("\n").map((n) => n.trim()).filter(Boolean); return all.length ? <ul class="news">{all.map((n) => <li key={n}>{n}</li>)}</ul> : null; };

/** One quiet line at the foot of every page, once there is a newer version. */
export function UpdateLine({ updates: u, about }: { updates: Updates; /** Opens the page that says what is new. */ about: () => void }) {
  if (u.share !== null) return <div class="notice update" role="status"><p>{u.share < 100 ? `Fetching the update, ${u.share}%` : "LODEST4R closes now and opens again by itself"}<i class="how-far" style={{ "--at": u.share / 100 }} /></p></div>;
  if (!u.found || u.later) return null;
  return (
    <div class="notice update" role="status">
      <p>{u.trouble || `LODEST4R ${named(u.found.version)} is ready.`}</p>
      <div class="buttons"><button type="button" onClick={() => void u.go()}>{u.trouble ? "Try again" : "Update now"}</button>{!u.trouble && u.found.notes && <button type="button" class="link" onClick={about}>What is new</button>}<button type="button" class="link" onClick={() => u.leave()}>Later</button></div>
    </div>
  );
}

/** In Settings, About. */
export function UpdateHere({ updates: u, now = Date.now() }: { updates: Updates; now?: number }) {
  if (!u.here) return null;
  const going = u.share !== null, ago = now - u.looked;
  return (
    <section class="own-update">
      <h2>{u.found ? `${named(u.found.version)} is ready` : "Updates"}</h2>
      {u.found ? <News notes={u.found.notes} /> : <p class="lede">LODEST4R looks for a newer version when it opens and a few times a day, never while a game is open. Nothing is changed until you press the button.</p>}
      <div class="buttons">
        {u.found ? <button type="button" disabled={going} onClick={() => void u.go()}>{going ? `Fetching, ${u.share}%` : "Update now"}</button>
          : <button type="button" class="quiet" disabled={u.looking} onClick={() => void u.look()}>{u.looking ? "Looking…" : "Look for a newer version"}</button>}
      </div>
      <p class="note" role="status">{u.trouble || (u.found ? "It closes for a moment and opens again by itself. Your games, numbers and logins stay as they are." : u.looked ? `You have the newest one, ${named(version)}. Looked ${ago < 60_000 ? "just now" : `${duration(ago)} ago`}.` : "")}</p>
    </section>
  );
}
