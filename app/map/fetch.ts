import { invoke } from "@tauri-apps/api/core";
import { fetcher } from "../ui/fetcher";
import { nameOf } from "./look";
import type { Get } from "./source";

const kept = async (name: string, url: string, days: number, form = false) => {
  if (fetcher.by) return fetcher.by.kept(name, url, days, form);
  if (!("__TAURI_INTERNALS__" in globalThis)) throw new Error("The map needs the Windows program. It can't load in this preview.");
  return invoke<ArrayBuffer>("kept", { name, url, days, form }).catch((e: unknown) => { throw new Error(String(e)); });
};

export const getText: Get = async (name, url, days, form) => new TextDecoder().decode(await kept(name, url, days, form));

const MOST = 600;
const pictures = new Map<string, Promise<string>>();

/** A picture's address inside this window. The oldest are let go once there are many. */
export function getPicture(url: string): Promise<string> {
  if (fetcher.by?.tile) return Promise.resolve(fetcher.by.tile(url));
  const have = pictures.get(url);
  if (have) {
    pictures.delete(url);
    pictures.set(url, have);
    return have;
  }
  const job = kept(nameOf(url), url, 365).then((b) => URL.createObjectURL(new Blob([b])));
  pictures.set(url, job);
  job.catch(() => pictures.delete(url));
  if (pictures.size > MOST) {
    const [oldest, was] = pictures.entries().next().value!;
    pictures.delete(oldest);
    void was.then(URL.revokeObjectURL, () => {});
  }
  return job;
}
