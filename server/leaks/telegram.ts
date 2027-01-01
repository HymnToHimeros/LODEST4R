// Reads a public Telegram channel from the page everybody can open in a browser (https://t.me/s/<channel>). No login, and nothing is sent along.

export interface Post {
  channel: string;
  id: number;
  at: string;
  /** The channel it was passed on from, as that one calls itself. */
  of?: string;
  of_url?: string;
  words: string;
  /** Addresses of the pictures, and of a still from each video. They stay on Telegram's own servers. */
  pictures: string[];
  videos: number;
}

const ENTITIES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " " };
const plain = (html: string): string =>
  html.replace(/<br\s*\/?>/g, "\n").replace(/<[^>]+>/g, "")
    .replace(/&(#x?[0-9a-f]+|\w+);/gi, (all, e: string) => (e[0] === "#" ? String.fromCodePoint(e[1]!.toLowerCase() === "x" ? parseInt(e.slice(2), 16) : Number(e.slice(1))) : ENTITIES[e] ?? all))
    .replace(/[ \t\u00a0]+/g, " ").replace(/ ?\n ?/g, "\n").trim();

/** Only Telegram's own servers, so nothing else can slip into the app as a picture. */
const PICTURE = /background-image:url\('(https:\/\/cdn\d*\.(?:telesco\.pe|cdn-telegram\.org)\/file\/[\w.-]+)'\)/;

export function readPosts(html: string, channel: string): Post[] {
  return html.split('<div class="tgme_widget_message_wrap').slice(1).flatMap((part) => {
    const id = new RegExp(`data-post="${channel}/(\\d+)"`, "i").exec(part)?.[1];
    const at = /<time datetime="([^"]+)"[^>]*class="time"/.exec(part)?.[1];
    if (!id || !at || Number.isNaN(Date.parse(at))) return [];
    const from = /tgme_widget_message_forwarded_from_name"([^>]*)>([\s\S]*?)<\/(?:a|span)>/.exec(part);
    const of = from && plain(from[2]!), link = from && /href="(https:\/\/t\.me\/[\w/]+)"/.exec(from[1]!)?.[1];
    const text = /<div class="tgme_widget_message_text js-message_text"[^>]*>([\s\S]*?)<\/div>/.exec(part)?.[1];
    const seen = part.match(/tgme_widget_message_(?:photo_wrap|video_thumb)[^>]*>/g) ?? [];
    return [{
      channel, id: Number(id), at: new Date(at).toISOString(), ...(of && { of }), ...(link && { of_url: link }),
      words: text ? plain(text).slice(0, 3000) : "",
      pictures: [...new Set(seen.flatMap((s) => PICTURE.exec(s)?.[1] ?? []))],
      videos: (part.match(/<a class="tgme_widget_message_video_player/g) ?? []).length,
    }];
  });
}

/** The page before this one, going back in time. */
export const pageOf = (channel: string, before?: number): string => `https://t.me/s/${channel}${before ? `?before=${before}` : ""}`;
