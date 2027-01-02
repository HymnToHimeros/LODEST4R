import { createContext, type ComponentChildren } from "preact";
import { useContext, useRef, useState } from "preact/hooks";
import { Picture } from "./Picture";
import { move } from "./move";
import { Crumbs } from "./parts";
import type { Game, Print, PrintFind, WorksView } from "./types";

/** What only whoever shows a screen can do. Anything missing isn't offered. */
export interface Tools {
  copy?(text: string): Promise<void>;
  openPage?(url: string): void;
  /** Keeps a picture of the person's own, and gives back the address to show it by. */
  savePicture?(picture: Blob): Promise<string>;
  dropPicture?(address: string): void;
  /** Puts a finished picture into the Pictures folder, and says where. */
  saveImage?(picture: Blob, name: string): Promise<string>;
  copyImage?(picture: Blob): Promise<void>;
  /** A website with blueprints of others. */
  found?: { site: string; host: string; open(): void; things(): Promise<{ id: string; name: string }[]>; find(thing: string, server: string): Promise<{ total: number; found: PrintFind[] }> };
}
export const ToolsHere = createContext<Tools>({});

/** The layout on squared paper, with its measures along the edges like a surveyor's sheet. Without a picture the machines it needs lie on it. */
export function Sheet({ game, print: p, width, plain }: { game: Game; print: Pick<Print, "name" | "pic" | "size"> & { parts?: Print["parts"] }; width: number; /** Without the measures. */ plain?: boolean }) {
  const { Mark } = game.skin, [w, d] = p.size ?? [], machines = p.pic ? [] : (p.parts ?? []).filter((x) => x.pic).slice(0, plain ? 3 : 4);
  return (
    <figure class={`plan-sheet ${p.pic ? "" : "bare"}`} style={{ "--across": w ?? 24, "--deep": d ?? 14 }}>
      {w && !plain && <figcaption class="mark-wide"><span>{w}</span></figcaption>}
      {d && !plain && <figcaption class="mark-deep"><span>{d}</span></figcaption>}
      <div class="paper">
        {p.pic ? <Picture of={p.pic} width={width} height={0} class="whole" alt={`Picture of ${p.name}`} /> : machines.length > 0 ? <span class="machines" aria-hidden="true">{machines.map((x) => <Picture key={x.id} of={x.pic} width={plain ? 52 : 84} />)}</span> : <span class="pin"><Mark /></span>}
      </div>
    </figure>
  );
}

const left = (p: Print) => (!p.of ? "" : p.placed >= p.of ? "All placed" : `${p.of - p.placed} left to place`);
const facts = (p: Print) => [p.by && `By ${p.by}`, p.makes, p.size && `${p.size[0]} by ${p.size[1]} tiles`, p.server].filter(Boolean).join(", ");

/** What floats over the game while building. It only shows: every tap goes to the game. */
export function PrintCard({ game }: { game: Game }) {
  const w = game.content.works;
  const p = w?.pinned;
  if (!w || !p) return null;
  const open = p.parts.filter((x) => x.placed < (x.count || 1));
  return (
    <div class="print-card">
      <Sheet game={game} print={p} width={[260, 360, 520][w.wide - 1] ?? 360} />
      <h2>{p.name}</h2>
      {p.of > 0 && <p class="left"><b>{left(p)}</b></p>}
      {open.length > 0 && <ul class="todo">{open.slice(0, 6).map((x) => <li key={x.id}>{x.name}{x.count > 0 && <b>{x.count - x.placed}</b>}</li>)}{open.length > 6 && <li class="rest">and {open.length - 6} more kinds</li>}</ul>}
    </div>
  );
}

function Code({ code, trouble }: Print["codes"][number]) {
  const { copy } = useContext(ToolsHere);
  const [said, say] = useState("");
  return (
    <li>
      <code>{code}</code>
      {copy && <button type="button" class="quiet small" onClick={() => copy(code).then(() => say("Copied"), () => say("Couldn't copy it"))}>{said || "Copy"}</button>}
      {trouble && <small class="wrong">{trouble}</small>}
    </li>
  );
}

/** The tick-off list. One tap for each machine placed. */
function Parts({ game, print: p }: { game: Game; print: Print }) {
  const { prints } = game.content.works ? game.act : {};
  return (
    <section class="placing">
      <header><h3>What to place</h3><p>{left(p)}</p>{p.placed > 0 && <button type="button" class="link" onClick={() => prints?.again(p.id)}>Start over</button>}</header>
      <span class="track" style={{ "--at": p.of ? p.placed / p.of : 0 }} />
      <ul>
        {p.parts.map((x) => {
          const most = x.count || 1;
          const done = x.placed >= most;
          return (
            <li key={x.id} class={done ? "done" : ""}>
              <button type="button" class="tick" aria-pressed={done} aria-label={`${x.name}, ${x.placed} of ${most} placed. Tap for one more.`} onClick={() => prints?.place(p.id, x.id, done ? 0 : x.placed + 1)}>
                <Picture of={x.pic} width={38} class="tile" /><span>{x.name}</span>
                {x.count > 0 ? <b>{x.placed}<i>/{x.count}</i></b> : <small>{done ? "Placed" : "Count not given"}</small>}
              </button>
              {x.count > 1 && <button type="button" class="quiet less" disabled={!x.placed} aria-label={`One ${x.name} less`} onClick={() => prints?.place(p.id, x.id, x.placed - 1)}>−</button>}
              {x.count > 1 && !done && <button type="button" class="quiet less" aria-label={`All ${x.count} ${x.name} placed`} onClick={() => prints?.place(p.id, x.id, x.count)}>All</button>}
            </li>
          );
        })}
      </ul>
    </section>
  );
}

/** One blueprint with everything known about it. */
export function PrintPage({ game, works: w, print: p, back, edit }: { game: Game; works: WorksView; print: Print; back: () => void; edit?: () => void }) {
  const { prints } = game.act;
  const { openPage } = useContext(ToolsHere);
  const pinned = w.pinned?.id === p.id;
  return (
    <article class={`print ${pinned ? "is-over" : ""}`}>
      <Crumbs of={[["All blueprints", back]]} />
      <div class="print-look">
        <Sheet game={game} print={p} width={620} />
        <div class="over-game">
          <button type="button" class={pinned ? "quiet" : ""} aria-pressed={pinned} onClick={() => prints?.pin(pinned ? "" : p.id)}>{pinned ? "Take it off the game" : "Show it over the game"}</button>
          {pinned && (
            <>
              <div class="chips" role="group" aria-label="Its size over the game">{["Small", "Medium", "Large"].map((n, i) => <button key={n} type="button" aria-pressed={w.wide === i + 1} onClick={() => prints?.look({ wide: i + 1 })}>{n}</button>)}</div>
              <label>See-through<input type="range" min="0" max="80" step="5" value={100 - w.solid} onChange={(e) => prints?.look({ solid: 100 - Number(e.currentTarget.value) })} /></label>
            </>
          )}
        </div>
      </div>
      <div class="print-facts">
        <h1>{p.name}</h1>
        {(p.by || p.link) && <p class="note">{p.by && `By ${p.by}. `}{p.link && (openPage ? <button type="button" class="link" onClick={() => openPage(p.link!)}>{p.typed.site ? `See it on ${p.typed.site}` : "Open its page"}</button> : p.typed.site && `From ${p.typed.site}.`)}</p>}
        <dl class="print-of">
          {p.makes && <div><dt>Makes</dt><dd>{p.makes}</dd></div>}
          {p.size && <div><dt>Size</dt><dd>{p.size[0]} by {p.size[1]} tiles</dd></div>}
          {p.power && <div><dt>Power</dt><dd>{p.power.value}<small>{p.power.sure}</small></dd></div>}
          {p.server && <div><dt>Made on</dt><dd>{p.server}</dd></div>}
        </dl>
        {p.foreign && <p class="wrong">{p.foreign}</p>}
        {p.codes.length > 0 && <ul class="codes">{p.codes.map((c) => <Code key={c.code} {...c} />)}</ul>}
        {p.codes.length > 0 && !p.foreign && w.sharing && <p class="note">{w.sharing.how}</p>}
        {p.note && <p class="say">{p.note}</p>}
        {p.parts.length > 0 ? <Parts game={game} print={p} /> : <p class="note">{edit ? "Nobody has written down what it needs. Tap Change and type the machines in, and you can tick them off here." : "Nobody has written down what it needs. You can type that in, in the LODEST4R window."}</p>}
        {edit && <div class="buttons"><button type="button" class="quiet small" onClick={edit}>Change</button><button type="button" class="quiet small" onClick={() => { prints?.drop(p.id); back(); }}>Remove</button></div>}
      </div>
    </article>
  );
}

/** All blueprints as small sheets side by side. */
export function PrintTray({ game, list, open }: { game: Game; list: Print[]; open: (id: string) => void }) {
  const pinned = game.content.works?.pinned?.id;
  return (
    <ul class="print-tray">
      {list.map((p) => (
        <li key={p.id}>
          <button type="button" class={p.id === pinned ? "pinned" : ""} onClick={() => open(p.id)}>
            <Sheet game={game} print={p} width={240} plain />
            <strong>{p.name}</strong>
            <small>{p.id === pinned ? "Over the game now" : facts(p) || (p.codes.length ? "Code kept" : "")}</small>
          </button>
        </li>
      ))}
    </ul>
  );
}

const BOXES: [name: string, label: string, max?: number][] = [["makes", "Makes"], ["rate", "Every minute", 9999], ["power", "Power it draws", 99999], ["width", "Tiles wide", 200], ["height", "Tiles deep", 200]];

/** Everything about a blueprint can be typed in. A code alone is enough. */
export function PrintForm({ works: w, print: p, makes, done }: { works: WorksView; print?: Print; /** Names to pick from. */ makes: string[]; done: (typed?: Record<string, string>) => void }) {
  const tools = useContext(ToolsHere);
  const [pic, setPic] = useState(p?.pic ?? "");
  const [said, say] = useState("");
  const take = (file?: Blob | null) => {
    if (!file || !tools.savePicture) return;
    say("One moment.");
    tools.savePicture(file).then((x) => { setPic(x); say(""); }, (e: Error) => say(e.message));
  };
  const pasted = (e: ClipboardEvent) => {
    const file = [...(e.clipboardData?.files ?? [])].find((f) => f.type.startsWith("image/"));
    if (file) { e.preventDefault(); take(file); }
  };
  return (
    <form class="print-form boxes" onPaste={pasted} onSubmit={(e) => {
      e.preventDefault();
      const typed = Object.fromEntries([...new FormData(e.currentTarget)].map(([k, v]) => [k, String(v).trim()]));
      if (!typed.name && !typed.code && !typed.parts && !pic) return say("Paste a code, give it a name or choose a picture first.");
      done({ ...p?.typed, ...typed, pic });
    }}>
      <div class="full"><label for="print-code">Code. You can paste the whole message somebody sent you, and the codes are picked out of it</label><input id="print-code" name="code" maxLength={3000} defaultValue={p?.codes.map((c) => c.code).join(" ")} autocomplete="off" spellcheck={false} /></div>
      <div class="long"><label for="print-name">Name</label><input id="print-name" name="name" maxLength={90} defaultValue={p?.name} autocomplete="off" /></div>
      <div class="long"><label for="print-by">From whom</label><input id="print-by" name="by" maxLength={60} list="print-people" defaultValue={p?.by} autocomplete="off" /><datalist id="print-people">{[...new Set(w.prints.flatMap((x) => x.by ?? []))].map((n) => <option key={n} value={n} />)}</datalist></div>
      {w.sharing && <div class="pick"><label for="print-server">Made on</label><select id="print-server" name="server" defaultValue={p?.typed.server ?? w.sharing.mine}>{w.sharing.servers.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select></div>}
      {BOXES.map(([name, label, max]) => <div key={name} class={max ? "" : "long makes"}><label for={`print-${name}`}>{label}</label>{max ? <input id={`print-${name}`} name={name} type="number" inputMode="decimal" step="any" min="0" max={max} defaultValue={p?.typed[name]} /> : <><input id={`print-${name}`} name={name} maxLength={90} list="print-makes" defaultValue={p?.typed[name]} autocomplete="off" /><datalist id="print-makes">{makes.map((m) => <option key={m} value={m} />)}</datalist></>}</div>)}
      <div class="full"><label for="print-parts">What to place, one on each line</label><textarea id="print-parts" name="parts" rows={5} placeholder={"4 Name of a machine\n2 Name of another"} defaultValue={p?.typed.parts} /></div>
      <div class="full"><label for="print-note">Note</label><textarea id="print-note" name="note" rows={2} defaultValue={p?.note} /></div>
      {tools.savePicture && (
        <div class="full own-picture">
          <span class="file"><label for="print-picture">{pic ? "Choose another picture" : "Choose a picture"}</label><input id="print-picture" type="file" accept="image/*" onChange={(e) => take(e.currentTarget.files?.[0])} /></span>
          <small role="status">{said || (pic ? "It has a picture." : "Or take one in the game with Windows, Shift and S, and paste it here with Ctrl and V. It stays on this computer.")}</small>
          {pic && <button type="button" class="link" onClick={() => setPic("")}>Leave the picture out</button>}
        </div>
      )}
      <div class="buttons full"><button type="submit">{p ? "Save" : "Add"}</button><button type="button" class="quiet" onClick={() => done()}>Cancel</button></div>
    </form>
  );
}

/** Looks through a website where others share theirs. It is only asked when the button is pressed. */
export function PrintSearch({ game, works: w, open }: { game: Game; works: WorksView; open: (id: string) => void }) {
  const { found } = useContext(ToolsHere);
  const [things, setThings] = useState<{ id: string; name: string }[]>();
  const [got, set] = useState<{ total: number; found: PrintFind[]; thing: string }>();
  const [said, say] = useState("");
  const asking = useRef(0);
  if (!found || !w.sharing) return null;
  const { site, host } = found;
  const ready = () => { if (!things) found.things().then(setThings, (e: Error) => say(e.message)); };
  const keep = (f: PrintFind) => {
    const id = game.act.prints!.save({
      name: f.name.slice(0, 90), code: f.codes.join(" "), server: f.server, makes: f.makes.slice(0, 3).join(", "), width: String(f.size?.[0] ?? ""), height: String(f.size?.[1] ?? ""),
      parts: f.machines.join("\n"), pic: f.pic ?? "", by: f.by, link: f.link, site, note: f.codes.length ? "" : "Its code is written on its page.",
    });
    open(id);
  };
  return (
    <section class="print-search">
      <p class="note">Players share theirs on {site}. Pressing Look asks {host} for the most liked ones, and tells it only what you want to make and your server. Nothing is kept until you pick one.</p>
      <form class="wanted" onFocusCapture={ready} onSubmit={(e) => {
        e.preventDefault();
        const name = String(new FormData(e.currentTarget).get("thing")).trim().toLowerCase();
        const thing = things?.find((x) => x.name.toLowerCase() === name) ?? things?.find((x) => x.name.toLowerCase().includes(name));
        if (!thing) return say(things ? "Nothing with that name can be made in a factory." : "One moment, the list of names is still on its way.");
        const turn = ++asking.current;
        say("Looking.");
        found.find(thing.id, w.sharing!.mine).then((x) => { if (turn === asking.current) { set({ ...x, thing: thing.name }); say(x.found.length ? "" : `Nobody has shared one for ${thing.name} on your server yet.`); } }, (x: Error) => turn === asking.current && say(x.message));
      }}>
        <label for="print-find">One that makes</label>
        <input id="print-find" name="thing" required list="print-things" autocomplete="off" /><datalist id="print-things">{things?.map((x) => <option key={x.id} value={x.name} />)}</datalist>
        <button type="submit">Look</button>
      </form>
      {said && <p class="note" role="status">{said}</p>}
      {got && got.found.length > 0 && (
        <>
          <p class="note">{got.total > got.found.length ? `The ${got.found.length} most liked of ${got.total}` : got.total === 1 ? "The only one" : `All ${got.total}`} for {got.thing}. <button type="button" class="link" onClick={found.open}>See more on {site}</button></p>
          <ul class="print-tray">{got.found.map((f) => (
            <li key={f.id}><button type="button" onClick={() => keep(f)}><Sheet game={game} print={{ name: f.name, size: f.size, pic: f.small ?? f.pic }} width={240} plain /><strong>{f.name}</strong><small>{[f.by && `By ${f.by}`, f.size && `${f.size[0]} by ${f.size[1]} tiles`, `${f.likes} likes`, !f.codes.length && "code on its page"].filter(Boolean).join(", ")}</small></button></li>
          ))}</ul>
        </>
      )}
    </section>
  );
}

/** The blueprints page in the app window, where there is a keyboard. */
export function Prints({ game, at, open: turn }: { game: Game; /** Which one is open. */ at: string; open: (id: string) => void }) {
  const w = game.content.works!;
  const { prints } = game.act;
  const { found, dropPicture } = useContext(ToolsHere);
  const [doing, set] = useState<"" | "add" | "edit" | "look">("");
  const [find, setFind] = useState("");
  const print = w.prints.find((p) => p.id === at);
  const makes = w.plan?.choices ?? [];
  const open = (id: string) => { turn(id); document.querySelector("main")?.scrollTo(0, 0); }, go = (id: string) => move(() => { set(""); open(id); });
  const kept = (typed?: Record<string, string>) => {
    if (typed && prints) {
      const id = prints.save(typed, doing === "edit" ? print?.id : undefined);
      if (print?.pic && doing === "edit" && typed.pic !== print.pic) dropPicture?.(print.pic);
      open(id);
    }
    set("");
  };
  if (doing === "add" || (doing === "edit" && print)) return <PrintForm key={doing} works={w} print={doing === "edit" ? print : undefined} makes={makes} done={kept} />;
  if (print) return <PrintPage game={game} works={w} print={print} back={() => go("")} edit={() => set("edit")} />;
  const plain = (s: string) => s.toLowerCase();
  const shown = w.prints.filter((p) => plain([p.name, p.by, p.makes, p.note, ...p.parts.map((x) => x.name)].join(" ")).includes(plain(find)));
  return (
    <>
      <div class="print-bar">
        {w.prints.length > 5 && <input type="search" aria-label="Find a blueprint" placeholder="Find a blueprint" value={find} onInput={(e) => setFind(e.currentTarget.value)} />}
        <button type="button" onClick={() => set("add")}>Add a blueprint</button>
        {found && <button type="button" class="quiet" aria-pressed={doing === "look"} onClick={() => set(doing === "look" ? "" : "look")}>Look for shared ones</button>}
      </div>
      {doing === "look" && <PrintSearch game={game} works={w} open={go} />}
      {shown.length ? <PrintTray game={game} list={shown} open={go} /> : <Empty>{w.prints.length ? "None of yours fits that." : "No blueprints yet. Add one by its code, with a picture or by hand, or plan a line and keep it from there."}</Empty>}
    </>
  );
}
const Empty = ({ children }: { children: ComponentChildren }) => <p class="note">{children}</p>;
