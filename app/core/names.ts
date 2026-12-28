/** Places spell names differently: with spaces, without, or with a dash. */
export const plainName = (n: string) => n.toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");
