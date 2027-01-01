/** A name as an id: "The Wind's Refrain" is "the-winds-refrain". */
export const slug = (text: string) => text.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/['’]/g, "").replace(/[^\p{L}\p{N}]+/gu, "-").replace(/^-|-$/g, "");
/** Some events pay more while they are new than later, once they stay for good. The lists keep both under these names. */
export const FRESH = "While the event is new", LATER = "Later, now that it stays";
