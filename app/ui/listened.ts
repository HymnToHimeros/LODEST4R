import { version } from "../../package.json";
import type { HelperLook } from "../core/host";
import type { GamePack } from "../core/types";

export interface Went { path: NonNullable<HelperLook["path"]>; at: number; text: string; again?: string }

/** In one or two sentences, how far listening got: the first step that failed, or what was heard. */
export function wentWell(pack: GamePack, { path }: Went): string {
  const n = path.notes, game = pack.shortName ?? pack.name, [one, many] = pack.pullWords;
  if (!path.packets) return `Nothing from ${game} has arrived yet.`;
  if (!path.understood) return `${game} was heard, but not understood, because its sign-in was missed.`;
  if (!n) return "";
  if (!n.signedIn && !n.bag) return `${game} was understood, but its sign-in and your bag were missed.`;
  const count = (k: number) => `${k} ${k === 1 ? one : many}`;
  if (n.missed) return `${count(n.pulls)} understood, ${n.missed} not.`;
  return n.pulls ? `${count(n.pulls)} heard and saved.` : `No ${one} heard yet.`;
}

/** Links, addresses and long numbers such as a UID never leave with a report. */
const clean = (text: string) => text.replace(/https?:\/\/\S+/g, "(link)").replace(/\S+@\S+/g, "(address)").replace(/\d{8,}/g, "(number)");

/** How listening went, to copy and hand on. Nothing in it says who is playing. */
export function listenReport(pack: GamePack, w: Went): string {
  const { path, text, again, at } = w, n = path.notes, yes = (b: boolean) => (b ? "yes" : "no");
  return clean([
    `LODEST4R ${version}, listening to ${pack.name}`,
    `Last word ${new Date(at).toISOString().slice(0, 16).replace("T", " ")} UTC`,
    wentWell(pack, w),
    `Packets: ${path.packets}, messages read: ${path.understood}, gaps: ${path.holes ?? "not counted"}, biggest packet: ${path.biggest}, way: ${path.way}`,
    ...(n ? [
      `Sign-in understood: ${yes(n.signedIn)}, things in the bag: ${n.bag}, characters: ${n.characters}`,
      `Paid for ${n.spent} ${pack.pullWords[1]}, understood ${n.pulls}, missed ${n.missed}`,
    ] : []),
    ...(n?.after ? [
      `After the bag was known: the bag changed ${n.after.things} times, your own numbers ${n.after.own} times. Left over from ${pack.pullWords[1]}: ${n.after.dust}`,
      `Not readable: ${n.after.unread}, packed or cut: ${n.after.packed}, conversations: ${n.after.talks}, things with another beginning: ${n.after.strange}`,
      `Kinds of messages: ${n.after.kinds || "none"}`,
    ] : []),
    ...(text ? [`It says: ${text}`] : []),
    ...(again ? [`Reading the history again: ${again}`] : []),
    ...(n?.like?.length ? [`Not recognised, but with something of a ${pack.pullWords[0]} in it:`, ...n.like] : n?.like ? [`Nothing else looked like a ${pack.pullWords[0]}.`] : []),
    ...(n?.messages.length ? ["How the messages around it were built:", ...n.messages] : []),
  ].join("\n"));
}
