// Which games have a part here, and how a game's files travel: with the app, and from the server when there is something newer.

export const GAMES = ["genshin", "star-rail", "zenless", "wuthering-waves", "endfield", "silver-palace"];
/** Goes up whenever the files are written in a way an older calculator can't read. The app leaves files alone that need more than it has. */
export const READS = 1;

/** Everything of one game in one file: what its app.ts lists under FILES, by the names used there. */
export interface Pack { game: string; made: string; needs: number; sum: string; files: Record<string, unknown> }
/** What the server has of every game, without the files themselves. */
export type Shelf = Record<string, { made: string; needs: number; sum: string; bytes: number }>;

/** A short number for a long text, to see whether a file came whole and whether it is a new one. It protects nothing. (cyrb53, by bryc, public domain) */
export function sumOf(text: string): string {
  let a = 0xdeadbeef, b = 0x41c6ce57;
  for (let i = 0; i < text.length; i++) { const c = text.charCodeAt(i); a = Math.imul(a ^ c, 2654435761); b = Math.imul(b ^ c, 1597334677); }
  a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909); b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909);
  return (4294967296 * (2097151 & b) + (a >>> 0)).toString(36);
}
/** The same files always give the same number, in whatever order they are named. */
export const sumOfFiles = (files: Record<string, unknown>) => sumOf(JSON.stringify(Object.keys(files).sort().map((k) => [k, files[k]])));
