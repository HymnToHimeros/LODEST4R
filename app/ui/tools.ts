import type { Tools } from "../../design/screens/Prints";
import type { Host, Store } from "../core/host";
import type { PrintSource } from "../core/prints";
import { smaller } from "./smaller";

// What the app window can do for the screens that the overlay can't: ask a website, open one, and take in a picture.

const sources = Object.values(import.meta.glob<PrintSource>("../../connections/*/prints.ts", { eager: true, import: "default" }));

export function toolsFor(host: Host, store: Store, packId?: string): Tools {
  const from = sources.find((s) => s.packId === packId);
  const show = (url: string) => void host.openPage(url).catch((e: Error) => store.say(e.message));
  return {
    copy: host.copy,
    openPage: show,
    savePicture: async (picture) => host.savePicture(await smaller(picture)),
    dropPicture: (address) => void host.dropPicture(address).catch(() => { /* It only takes up a little room. */ }),
    ...(host.saveImage && { saveImage: (picture: Blob, name: string) => host.saveImage!(picture, name) }),
    copyImage: (picture) => navigator.clipboard.write([new ClipboardItem({ "image/png": picture })]).catch(() => { throw new Error("Windows didn't take the picture. Save it instead."); }),
    ...(from && { found: { site: from.site, host: from.hosts.join(", "), open: () => show(from.home), things: () => from.things(host.kept), find: (thing, server) => from.find(host.kept, thing, server) } }),
  };
}
