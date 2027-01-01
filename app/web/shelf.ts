// What a phone keeps for this page, in the browser's own store. It is there without the internet too, and gone once somebody signs out.

const NAME = "lodest4r", SHELF = "all", PICTURES = "lodest4r-pictures";
/** What belongs to this page alone in the one list that all pages of the same address share. */
const OURS = /^lodest4r-/;

let opened: Promise<IDBDatabase> | undefined;
const open = () => (opened ??= new Promise<IDBDatabase>((done, failed) => {
  const r = indexedDB.open(NAME, 1);
  r.onupgradeneeded = () => void r.result.createObjectStore(SHELF);
  r.onsuccess = () => {
    const db = r.result, over = () => { db.close(); opened = undefined; };
    db.onclose = over;
    db.onversionchange = over;
    done(db);
  };
  r.onerror = () => { opened = undefined; failed(r.error); };
}));

/** One step: all of it happens, or nothing. `job` hands over what it found with `give`. */
async function step<T>(mode: IDBTransactionMode, job: (s: IDBObjectStore, give: (v: T) => void) => void): Promise<T | undefined> {
  for (let again = false; ; again = true) {
    try {
      const db = await open();
      return await new Promise<T | undefined>((done, failed) => {
        let found: T | undefined;
        const t = db.transaction(SHELF, mode);
        t.oncomplete = () => done(found);
        t.onerror = t.onabort = () => failed(t.error ?? new Error("Your phone couldn't save it."));
        job(t.objectStore(SHELF), (v) => { found = v; });
      });
    } catch (e) {
      // A phone that was put away sometimes loses the way to its own store. Opened anew, it is there again.
      if (again) throw e;
      opened = undefined;
    }
  }
}

export const get = <T>(key: string) => step<T>("readonly", (s, give) => { const r = s.get(key); r.onsuccess = () => give(r.result as T); });
/** With nothing to keep, it is thrown away. */
export const put = (key: string, what: unknown): Promise<void> => step<void>("readwrite", (s) => void (what === null ? s.delete(key) : s.put(what, key)));
/** Everything whose name begins like this, by the rest of its name. */
export const all = async <T>(begins: string): Promise<Record<string, T>> => (await step<Record<string, T>>("readonly", (s, give) => {
  const out: Record<string, T> = {}, r = s.openCursor(IDBKeyRange.bound(begins, `${begins}\uffff`));
  r.onsuccess = () => { const c = r.result; if (!c) return give(out); out[String(c.key).slice(begins.length)] = c.value as T; c.continue(); };
})) ?? {};

const STATE = "state";
interface Saved { rev: number; text: string }
export const loadState = async () => (await get<Saved>(STATE))?.text ?? null;
/** False if something else was saved meanwhile. */
export const saveState = async (text: string, base: number): Promise<boolean> => Boolean(await step<boolean>("readwrite", (s, give) => {
  const r = s.get(STATE);
  r.onsuccess = () => {
    const had = r.result as Saved | undefined;
    if (had && had.rev !== base) return give(false);
    s.put({ rev: (JSON.parse(text) as { rev: number }).rev, text } satisfies Saved, STATE);
    give(true);
  };
}));

/** Pictures have a shelf of their own, because the browser may clear it whenever it needs the room. */
export const pictures = () => caches.open(PICTURES);

/** Nothing of the person's is left on this phone. */
export async function clear(): Promise<void> {
  await step("readwrite", (s) => void s.clear());
  await caches.delete(PICTURES).catch(() => {});
  for (const k of Object.keys(localStorage)) if (OURS.test(k)) localStorage.removeItem(k);
}
