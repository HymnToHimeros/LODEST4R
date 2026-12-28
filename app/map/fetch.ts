import { invoke } from "@tauri-apps/api/core";
import type { Get } from "./source";

const kept = (name: string, url: string, days: number) =>
  invoke<ArrayBuffer>("kept", { name, url, days }).catch((e: unknown) => { throw new Error(String(e)); });

export const getText: Get = async (name, url, days) => new TextDecoder().decode(await kept(name, url, days));

const MOST = 600;
const pictures = new Map<string, Promise<string>>();

const nameOf = (url: string) => new URL(url).pathname.toLowerCase().replace(/[^a-z0-9.]+/g, "-").slice(-110).replace(/^[-.]+/, "");

/** A picture's address inside this window. The oldest are let go once there are many. */
export function getPicture(url: string): Promise<string> {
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
