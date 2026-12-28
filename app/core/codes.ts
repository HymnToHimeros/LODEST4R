import type { AccountData, Redeemed } from "./types";

// Which gift codes are still worth trying. A code is only ever tried again if something about the account can change that.

const AGAIN = 20 * 3_600_000;

/** Nothing can change this any more. */
export const settledCode = (r?: Redeemed) => r !== undefined && r.how !== "later";

/** Every code known for an account, from a list or typed in, each once. */
export const codesOf = (d: AccountData): string[] => {
  const seen = new Set<string>();
  return [...(d.about.codes ?? []).map((c) => c.code), ...(d.lists.codes ?? []).map((c) => c.name)].filter((c) => { const k = c.toLowerCase(); return !seen.has(k) && Boolean(seen.add(k)); });
};

export const openCodes = (d: AccountData) => codesOf(d).filter((c) => !d.own[`codes/${c}`] && !settledCode(d.redeemed?.[c]));

/** Those to try now. One that didn't fit yet gets another chance the next day. */
export const codesToTry = (d: AccountData, now: number) => openCodes(d).filter((c) => { const r = d.redeemed?.[c]; return !r || now - r.at > AGAIN; });
