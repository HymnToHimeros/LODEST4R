// \0rolldown/runtime.js
var __defProp = Object.defineProperty;
var __exportAll = (all, flags) => {
	let target = Object.setPrototypeOf({}, null);
	for (var name in all) __defProp(target, name, {
		get: all[name],
		enumerable: true
	});
	if (!(flags & 1)) __defProp(target, Symbol.toStringTag, { value: "Module" });
	return flags & 2 ? target : Object.preventExtensions(target);
};
// connections/codes/index.ts
/** Rewards nobody has a name for yet come as long numbers. Those say nothing to a person. */
var readCodes = (list) => list.filter((c) => /^[\w-]{3,40}$/.test(c.code)).map((c) => {
	const named = (c.rewards ?? []).filter((r) => !r.startsWith("Unknown reward"));
	return {
		code: c.code,
		gives: named.map((r) => r.replace(/ x(\d+)$/, (_, n) => `, ${Number(n).toLocaleString("en-GB")}`)),
		...!named.length && { note: "Rewards not named yet" }
	};
});
var readReported = (list) => list.filter((c) => c.status !== "expired" && /^[\w-]{3,40}$/.test(c.code)).map((c) => ({
	code: c.code,
	gives: c.rewards_en ? [c.rewards_en.replace(/ ×(\d+)/g, ", $1")] : [],
	...c.status === "reported" && { note: "Reported by players, may be over" }
}));
// server/sources/codes.ts
var codes_exports = /* @__PURE__ */ __exportAll({
	default: () => codes_default,
	readPairs: () => readPairs
});
var gacha = (game, name) => ({
	id: `open-gacha-codes-${game}`,
	game,
	from: {
		name: "Open Gacha Codes",
		url: `https://api.ennead.cc/codes/${name}`
	},
	everyHours: 1,
	mayBeEmpty: ["codes"],
	rank: 12,
	async read(ask) {
		const list = JSON.parse(await ask(this.from.url));
		if (!Array.isArray(list)) throw new Error("This isn't a list of codes.");
		return { codes: readCodes(list).map(({ code, gives, note = "" }) => ({
			id: code.toUpperCase(),
			name: code,
			gives,
			note,
			sources: [this.from]
		})) };
	}
});
/** "Primogem*60;Mora*20,000", or just a sentence. */
var readPairs = (text) => {
	return text.split(";").map((r) => r.trim()).filter(Boolean).map((r) => {
		const [, name, n] = /^"?(.+?)"?\*([\d,]+)$/.exec(r) ?? [];
		return name ? `${name}, ${Number(n.replaceAll(",", "")).toLocaleString("en-GB")}` : r;
	});
};
var hoyo = (game, name) => ({
	id: `hoyo-codes-${game}`,
	game,
	from: {
		name: "Hoyo Codes",
		url: `https://hoyo-codes.seria.moe/codes?game=${name}`
	},
	everyHours: 1,
	async read(ask) {
		const got = JSON.parse(await ask(this.from.url));
		if (!Array.isArray(got.codes)) throw new Error("This isn't a list of codes.");
		return { codes: got.codes.filter((c) => c.status === "OK" && /^[\w-]{3,40}$/.test(c.code)).map((c) => ({
			id: c.code.toUpperCase(),
			name: c.code,
			gives: readPairs(c.rewards ?? ""),
			note: "Only on one list, may be over",
			sources: [this.from]
		})) };
	}
});
var codes_default = [
	{
		id: "silver-palace-lab-codes",
		game: "silver-palace",
		from: {
			name: "Silver Palace Lab",
			url: "https://raw.githubusercontent.com/ken-zy/silver-palace-launch-data/main/data/redeem-codes.json",
			licence: "MIT"
		},
		everyHours: 6,
		async read(ask) {
			const got = JSON.parse(await ask(this.from.url));
			if (!Array.isArray(got.codes)) throw new Error("This isn't a list of codes.");
			return { codes: readReported(got.codes).map(({ code, gives, note = "" }) => ({
				id: code.toUpperCase(),
				name: code,
				gives,
				note,
				sources: [{
					name: "Silver Palace Lab",
					url: "https://silverpalacelab.com"
				}]
			})) };
		}
	},
	gacha("genshin", "genshin"),
	gacha("star-rail", "starrail"),
	gacha("zenless", "zenless"),
	gacha("wuthering-waves", "wuwa"),
	gacha("endfield", "endfield"),
	hoyo("genshin", "genshin"),
	hoyo("star-rail", "hkrpg"),
	hoyo("zenless", "nap")
];
// connections/names/zenless.ts
var ELEMENTS$1 = {
	200: "Physical",
	201: "Fire",
	202: "Ice",
	203: "Electric",
	204: "Wind",
	205: "Ether",
	300: "Lumiflux"
};
var SPECIALTIES = {
	1: "Attack",
	2: "Stun",
	3: "Anomaly",
	4: "Support",
	5: "Defense",
	6: "Rupture",
	7: "Armorer"
};
var DATA$1 = `https://static.nanoka.cc`;
/** The lists name a picture by its place in the game's files: "/Game/Aki/UI/Some/Place/Name.Name". */
var picture = (path) => {
	const m = path?.match(/^\/Game\/Aki\/UI\/([\w/-]+)\.[\w-]+$/);
	return m ? `${DATA$1}/assets/ww/${m[1]}.webp` : void 0;
};
var ELEMENTS = [
	"",
	"Glacio",
	"Fusion",
	"Electro",
	"Aero",
	"Spectro",
	"Havoc"
];
var WEAPONS$1 = [
	"",
	"Broadblade",
	"Sword",
	"Pistols",
	"Gauntlets",
	"Rectifier"
];
// server/sources/nanoka.ts
var nanoka_exports = /* @__PURE__ */ __exportAll({
	ABOUT: () => ABOUT,
	default: () => nanoka_default,
	newIn: () => newIn,
	versionOf: () => versionOf
});
var DATA = "https://static.nanoka.cc";
var FROM = {
	name: "Nanoka",
	url: "https://nanoka.cc"
};
/** The games' own paths, as they are written inside Star Rail's files. */
var PATHS = {
	Warrior: "Destruction",
	Rogue: "Hunt",
	Mage: "Erudition",
	Shaman: "Harmony",
	Warlock: "Nihility",
	Knight: "Preservation",
	Priest: "Abundance",
	Memory: "Remembrance",
	Elation: "Elation",
	Finality: "Finality"
};
var WEAPONS = {
	WEAPON_SWORD_ONE_HAND: "Sword",
	WEAPON_CLAYMORE: "Claymore",
	WEAPON_POLE: "Polearm",
	WEAPON_CATALYST: "Catalyst",
	WEAPON_BOW: "Bow"
};
/** What kind of somebody it is, in the game's own words. Whatever isn't known is left out. */
var ABOUT = {
	gi: (r) => [
		r.rank === "QUALITY_ORANGE" || r.rank === 5 ? "5-star" : r.rank === "QUALITY_PURPLE" || r.rank === 4 ? "4-star" : void 0,
		r.element ? String(r.element) : void 0,
		WEAPONS[String(r.weapon ?? r.type)]
	],
	hsr: (r) => [
		/(\d)$/.exec(String(r.rank))?.[1]?.concat("-star"),
		r.damageType === "Thunder" ? "Lightning" : r.damageType,
		PATHS[r.baseType ?? ""]
	],
	ww: (r) => [
		typeof r.rank === "number" ? `${r.rank}-star` : void 0,
		ELEMENTS[Number(r.element)],
		WEAPONS$1[Number(r.weapon ?? r.type)]
	],
	zzz: (r) => [
		r.rank === 4 ? "S-rank" : r.rank === 3 ? "A-rank" : void 0,
		ELEMENTS$1[Number(r.element)],
		SPECIALTIES[Number(r.type)]
	].map((x) => x && String(x))
};
/** Where Nanoka has the pictures: the small one, and the large one if there is any. Only file names that look like one are used. */
var at = (key, file) => /^[\w/]+$/.test(file) ? `${DATA}/assets/${key}/${file}.webp` : void 0;
var PICTURES = {
	gi: (kind, _, { icon = "" }) => [at("gi", icon), kind === "character" ? at("gi", icon.replace("UI_AvatarIcon_", "UI_Gacha_AvatarImg_")) : void 0],
	hsr: (kind, id) => (kind === "character" ? ["avatarroundicon", "avatardrawcard"] : ["lightconemediumicon", "lightconemaxfigures"]).map((folder) => at("hsr", `${folder}/${id}`)),
	zzz: (kind, _, { icon = "" }) => kind === "character" ? [at("zzz", icon.replace("IconRole", "IconRoleCircle")), at("zzz", icon)] : [at("zzz", icon)],
	ww: (_, __, r) => [picture(r.icon), picture(r.background)]
};
/** Somebody without a name of their own yet, or the hero who is called what the player is called. */
var nameless = (n) => !n || n === "..." || /[{}]/.test(n);
function newIn(test, live, key, kind, version) {
	return Object.entries(test).filter(([id, r]) => !live[id] && !nameless(r.en) && r.skin !== true).map(([id, r]) => {
		const [face, art] = PICTURES[key](kind, id, r);
		return {
			id: `${kind}-${id}`,
			kind,
			name: r.en,
			version,
			about: ABOUT[key](r).filter((x) => Boolean(x)),
			...face && { face },
			...art && art !== face && { art },
			sources: [FROM]
		};
	});
}
/** "7.3.52" is a test of what comes after 7.3. Zenless writes the coming version itself: "3.5.12". */
var versionOf = (test, live) => {
	const [a, b] = [test, live].map((v) => v.split("+")[0].split(".").slice(0, 2).join("."));
	return a === b ? `after ${b}` : a;
};
var game = (id, key, weapons) => ({
	id: `nanoka-${id}`,
	game: id,
	from: FROM,
	everyHours: 3,
	mayBeEmpty: ["newcomers"],
	async read(ask) {
		const { live, latest } = JSON.parse(await ask(`${DATA}/manifest.json`))[key] ?? {};
		if (!live || !latest || ![live, latest].every((v) => /^[\w.+]{1,40}$/.test(v))) throw new Error("Nanoka doesn't say which version is live.");
		const found = {
			version: [{
				id: "live",
				name: live.split(".").slice(0, 2).join("."),
				sources: [FROM]
			}],
			newcomers: []
		};
		if (live === latest) return found;
		const list = async (version, what) => JSON.parse(await ask(`${DATA}/${key}/${encodeURIComponent(version)}/${what}.json`));
		for (const [what, kind] of [["character", "character"], [weapons, "weapon"]]) found.newcomers.push(...newIn(await list(latest, what), await list(live, what), key, kind, versionOf(latest, live)));
		return found;
	}
});
var nanoka_default = [
	game("genshin", "gi", "weapon"),
	game("star-rail", "hsr", "lightcone"),
	game("zenless", "zzz", "weapon"),
	game("wuthering-waves", "ww", "weapon")
];
// server/gather.ts
var files = /* #__PURE__ */ Object.assign({
	"./sources/codes.ts": codes_exports,
	"./sources/nanoka.ts": nanoka_exports
});
var SOURCES = Object.keys(files).sort().flatMap((f) => files[f].default);
var AT_ONCE = 5;
async function gather({ store, ask, now, until, more }) {
	const only = Array.isArray(more.only) ? more.only.map(String) : void 0;
	const tried = new Map((await store.read("sources", "select=id,tried")).map((s) => [s.id, s.tried ? Date.parse(s.tried) : 0]));
	const due = SOURCES.filter((s) => only ? only.includes(s.id) : now - (tried.get(s.id) ?? 0) >= s.everyHours * 36e5 - 3e5).sort((a, b) => (tried.get(a.id) ?? 0) - (tried.get(b.id) ?? 0));
	const queue = [...due], told = {};
	let failed = 0;
	const one = async (s) => {
		try {
			const found = await s.read(ask, now), lists = Object.entries(found).filter(([, items]) => items);
			await store.call("heard", {
				source: s.id,
				called: s.from.name,
				url: s.from.url,
				trouble: null,
				rank: s.rank ?? 10
			});
			for (const [list, items] of lists) told[`${s.id} ${list}`] = items.length ? {
				all: items.length,
				...await store.call("put", {
					game: s.game,
					list,
					by: s.id,
					items,
					whole: true
				})
			} : {
				all: 0,
				gone: s.mayBeEmpty?.includes(list) ? await store.call("take_out", {
					game: s.game,
					list,
					by: s.id
				}) : 0
			};
		} catch (e) {
			failed++;
			const trouble = String(e instanceof Error ? e.message : e).slice(0, 300);
			told[s.id] = trouble;
			await store.call("heard", {
				source: s.id,
				called: s.from.name,
				url: s.from.url,
				trouble,
				rank: s.rank ?? 10
			});
		}
	};
	await Promise.all(Array.from({ length: AT_ONCE }, async () => {
		while (queue.length && Date.now() < until) await one(queue.shift());
	}));
	return {
		due: due.length,
		failed,
		later: queue.length,
		told
	};
}
// server/leaks/sort.ts
/** How the channels tag their posts. */
var TAGS = [
	[/^(gi|genshin|genshin impact|原神)$/i, "genshin"],
	[/^(hsr|sr|star ?rail|崩坏：?星穹铁道|星穹铁道)$/i, "star-rail"],
	[/^(zzz|zenless|绝区零)$/i, "zenless"],
	[/^(ww|wuwa|wuthering|鸣潮)$/i, "wuthering-waves"],
	[/^(ef|ake|akef|endfield|终末地)$/i, "endfield"],
	[/^(sp|silver ?palace|白银之城)$/i, "silver-palace"],
	[/^(hi3|hi3rd|hna|hyg|nte|ba|ak|pgr|varsapura|petit planet|nexus anima|崩坏3|星布谷地|崩坏：?因缘精灵)$/i, null]
];
var NUMBER = /(\d{1,2}\.[\dx])(?!\d)/i;
/** `near` are the versions each game is about to have. They tell whom a bare number belongs to. */
function sortPost(words, near) {
	const text = words.trim();
	const [all = "", inside = ""] = /^[「\[【(『]\s*([^」\]】)』\n]{1,40})\s*[」\]】)』]/.exec(text) ?? [];
	const rest = text.slice(all.length).trim();
	const version = NUMBER.exec(inside)?.[1]?.toLowerCase();
	const name = inside.replace(/(^|[\s:–-])v?\d{1,2}\.[\dx].*$/i, "").replace(/\s*\bbeta\b.*$/i, "").replace(/[\s:–-]+$/, "").trim();
	for (const [tag, game] of TAGS) if (name && tag.test(name)) return game ? {
		game,
		ours: true,
		rest,
		...version && { version }
	} : {
		ours: false,
		rest
	};
	const [front = "", word = "", number = ""] = /^([A-Za-z]{2,5}) (\d{1,2}\.\d)(?:v\d)?(?=\s|$)/.exec(text) ?? [];
	for (const [tag, game] of TAGS) if (word && tag.test(word)) return game ? {
		game,
		ours: true,
		rest: text.slice(front.length).trim(),
		version: number
	} : {
		ours: false,
		rest: text
	};
	const title = /《([^》]{2,12})》/.exec(text)?.[1];
	for (const [tag, game] of TAGS) if (title && tag.test(title)) return game ? {
		game,
		ours: true,
		rest: text,
		...NUMBER.test(text) && { version: NUMBER.exec(text)[1] }
	} : {
		ours: false,
		rest: text
	};
	const bare = (name ? void 0 : version) ?? /^(?:new |second |first )?(\d{1,2}\.\d)(?=\s|v\d|$)/i.exec(text)?.[1] ?? /\b(?:in|for) (\d{1,2}\.\d)\b/i.exec(text)?.[1];
	const whose = bare ? Object.keys(near).filter((g) => near[g].includes(bare)) : [];
	if (bare && whose.length === 1) return {
		game: whose[0],
		ours: true,
		version: bare,
		rest: version ? rest : text
	};
	return { rest: text };
}
var KINDS = [
	[/\b(boss|enem(y|ies)|elite|weekly)\b/i, "Enemy"],
	[/\b(stygian|abyss|spire|theater|moc|pf|as|aa|endgames?|memory of chaos|pure fiction|apocalyptic|anomaly|deadly assault|shiyu)\b/i, "Challenge"],
	[/\b(primos?|primogems?|jades?|polychromes?|codes?|rewards?|selector|free)\b/i, "Rewards"],
	[/\b(light ?cones?|w-?engines?|weapons?|signature)\b/i, "Weapon"],
	[/\b(relics?|artifacts?|disks?|drives?|sets?)\b/i, "Gear"],
	[/\b(banners?|reruns?|gacha)\b/i, "Banner"],
	[/\b(story|quests?|wq|aq|cutscenes?|plot|patch name)\b/i, "Story"],
	[/\b(events?|mini-?games?|music game)\b/i, "Event"],
	[/\b(maps?|areas?|regions?|murals?|npcs?)\b/i, "World"],
	[/\b(kits?|skills?|sfx|animations?|renders?|skins?|outfits?|characters?|splash|ult(imate)?|eidolons?|constellations?|mindscapes?)\b/i, "Character"]
];
var kindOf = (words) => KINDS.find(([r]) => r.test(words))?.[1] ?? "Leak";
/** A series is one post and the ones right behind it that have no words of their own. */
var SERIES = 24e4;
/** Puts posts that belong together in one series. They have to come in the order they were written. */
function seriesOf(posts, near) {
	const all = [];
	for (const p of posts) {
		const last = all.at(-1), before = last?.posts.at(-1);
		if (last && before && !p.words && p.channel === before.channel && p.of === before.of && Date.parse(p.at) - Date.parse(before.at) <= SERIES) last.posts.push(p);
		else all.push({
			posts: [p],
			sorted: sortPost(p.words, near)
		});
	}
	return all;
}
var count = (n, one) => n === 1 ? `1 ${one}` : `${n} ${one}s`;
var latin = (s) => !/[\u3000-\u9fff\uac00-\ud7af\u0400-\u04ff]/.test(s);
/** However they spell it: "(Spolier)". */
var SPOILER = /[（(]?\s*\bspo[il]{2,3}ers?\b\s*[）)]?/i;
var clean = (s) => s.replace(SPOILER, "").replace(/#\S+/g, "").replace(/\s+/g, " ").trim();
/** What can be shown right away. Nothing if the words need somebody who can read them first. */
function shown({ posts, sorted }) {
	const first = posts[0], { game, version } = sorted;
	if (!game || !latin(sorted.rest)) return void 0;
	const pictures = posts.reduce((n, p) => n + p.pictures.length, 0), videos = posts.reduce((n, p) => n + p.videos, 0);
	const lines = sorted.rest.split("\n").map(clean).filter(Boolean);
	const what = [videos && count(videos, "video"), pictures > videos && count(pictures - videos, "picture")].filter(Boolean).join(" and ");
	const [head = "", ...more] = lines;
	const long = head.length > 90;
	const name = long ? `${head.slice(0, 80).replace(/\s\S*$/, "")} …` : head || what;
	if (!name) return void 0;
	const id = `${first.channel}/${first.id}`;
	return {
		id,
		game,
		name: name[0].toUpperCase() + name.slice(1),
		kind: kindOf(sorted.rest),
		note: (long ? lines : more).join(" ").slice(0, 600),
		...version && { version },
		at: first.at,
		...first.of && { by: first.of },
		url: `https://t.me/${id}`,
		...videos && { videos },
		plain: true,
		series: posts.map((p) => `${p.channel}/${p.id}`),
		...SPOILER.test(sorted.rest) && { spoiler: true }
	};
}
// server/leaks/telegram.ts
var ENTITIES = {
	amp: "&",
	lt: "<",
	gt: ">",
	quot: "\"",
	apos: "'",
	nbsp: " "
};
var plain = (html) => html.replace(/<br\s*\/?>/g, "\n").replace(/<[^>]+>/g, "").replace(/&(#x?[0-9a-f]+|\w+);/gi, (all, e) => e[0] === "#" ? String.fromCodePoint(e[1].toLowerCase() === "x" ? parseInt(e.slice(2), 16) : Number(e.slice(1))) : ENTITIES[e] ?? all).replace(/[ \t\u00a0]+/g, " ").replace(/ ?\n ?/g, "\n").trim();
/** Only Telegram's own servers, so nothing else can slip into the app as a picture. */
var PICTURE = /background-image:url\('(https:\/\/cdn\d*\.(?:telesco\.pe|cdn-telegram\.org)\/file\/[\w.-]+)'\)/;
function readPosts(html, channel) {
	return html.split("<div class=\"tgme_widget_message_wrap").slice(1).flatMap((part) => {
		const id = new RegExp(`data-post="${channel}/(\\d+)"`, "i").exec(part)?.[1];
		const at = /<time datetime="([^"]+)"[^>]*class="time"/.exec(part)?.[1];
		if (!id || !at || Number.isNaN(Date.parse(at))) return [];
		const from = /tgme_widget_message_forwarded_from_name"([^>]*)>([\s\S]*?)<\/(?:a|span)>/.exec(part);
		const of = from && plain(from[2]), link = from && /href="(https:\/\/t\.me\/[\w/]+)"/.exec(from[1])?.[1];
		const text = /<div class="tgme_widget_message_text js-message_text"[^>]*>([\s\S]*?)<\/div>/.exec(part)?.[1];
		const seen = part.match(/tgme_widget_message_(?:photo_wrap|video_thumb)[^>]*>/g) ?? [];
		return [{
			channel,
			id: Number(id),
			at: new Date(at).toISOString(),
			...of && { of },
			...link && { of_url: link },
			words: text ? plain(text).slice(0, 3e3) : "",
			pictures: [...new Set(seen.flatMap((s) => PICTURE.exec(s)?.[1] ?? []))],
			videos: (part.match(/<a class="tgme_widget_message_video_player/g) ?? []).length
		}];
	});
}
/** The page before this one, going back in time. */
var pageOf = (channel, before) => `https://t.me/s/${channel}${before ? `?before=${before}` : ""}`;
// server/leaks/job.ts
/** How far back it goes at most in one go. A page is about 20 posts. */
var PAGES = 12;
/** Two or three versions ahead is how far leaks go. */
var nearOf = (live) => {
	const [a = 0, b = 0] = live.split(".").map(Number);
	return [
		live,
		...[
			1,
			2,
			3
		].map((n) => `${a}.${b + n}`),
		...[
			0,
			1,
			2
		].map((n) => `${a + 1}.${n}`)
	];
};
async function leaks({ store, ask, until, more }) {
	const channels = (await store.read("settings", "select=value&key=eq.leak%20channels"))[0]?.value ?? [];
	const live = await store.read("known", "select=game,data&list=eq.version&id=eq.live");
	const near = Object.fromEntries(live.map((l) => [l.game, nearOf(l.data.name)]));
	const pages = Number(more.pages) || PAGES, told = {}, trouble = [];
	for (const channel of channels.filter((c) => /^\w{4,40}$/.test(c))) try {
		const before = (await store.read("posts", `select=channel,id,at,of,words,first&channel=eq.${channel}&order=id.desc&limit=40`)).reverse();
		const last = before.at(-1)?.id ?? 0;
		const found = /* @__PURE__ */ new Map();
		for (let n = 0, from; n < (last ? pages : Math.min(pages, 20)) && Date.now() < until; n++) {
			const page = readPosts(await ask(pageOf(channel, from)), channel);
			for (const p of page) found.set(p.id, p);
			const oldest = Math.min(...page.map((p) => p.id));
			if (!page.length || oldest <= last || oldest === from) break;
			from = oldest;
		}
		if (!found.size) throw new Error(`${channel} shows nothing.`);
		const first = new Map(before.map((p) => [p.id, p.first]));
		const rows = seriesOf([...before.filter((p) => !found.has(p.id)).map((p) => ({
			channel,
			id: p.id,
			at: p.at,
			words: p.words,
			pictures: [],
			videos: 0,
			...p.of && { of: p.of }
		})), ...found.values()].sort((a, b) => a.id - b.id), near).flatMap((s) => {
			const head = first.get(s.posts[0].id) ?? s.posts[0].id, leak = shown(s);
			return s.posts.filter((p) => found.has(p.id)).map((p) => ({
				...p,
				first: first.get(p.id) ?? head,
				ours: s.sorted.ours ?? null,
				game: s.sorted.game ?? null,
				version: s.sorted.version ?? null,
				name: leak?.name ?? null,
				kind: leak?.kind ?? null,
				note: leak?.note ?? null,
				spoiler: Boolean(leak?.spoiler)
			}));
		});
		const done = await store.call("posts_in", { items: rows });
		told[channel] = {
			read: rows.length,
			new: done.new
		};
		await store.call("heard", {
			source: "telegram",
			called: "Leak channels on Telegram",
			url: pageOf(channel),
			trouble: null
		});
	} catch (e) {
		trouble.push(String(e instanceof Error ? e.message : e).slice(0, 300));
		await store.call("heard", {
			source: "telegram",
			called: "Leak channels on Telegram",
			url: pageOf(channel),
			trouble: trouble.at(-1)
		});
	}
	const stale = await store.call("posts_to_renew", { most: Number(more.renew) || 3 });
	let renewed = 0;
	for (const s of stale) {
		if (Date.now() > until) break;
		const page = readPosts(await ask(pageOf(s.channel, s.id + 1)), s.channel);
		renewed += await store.call("posts_renewed", {
			channel: s.channel,
			upto: s.id,
			items: page.map((p) => ({
				id: p.id,
				pictures: p.pictures
			}))
		});
	}
	return {
		...told,
		renewed,
		...trouble.length && { trouble: trouble.join(" ") }
	};
}
// server/store.ts
var Store = class Store {
	at;
	#key;
	constructor(at, key) {
		this.at = at;
		this.#key = key;
	}
	static from(env) {
		const key = env.SUPABASE_SERVICE_ROLE_KEY ?? JSON.parse(env.SUPABASE_SECRET_KEYS ?? "{}").default;
		if (!env.SUPABASE_URL || !key) throw new Error("The server's own key is missing.");
		return new Store(env.SUPABASE_URL, key);
	}
	async #ask(method, path, body, headers = {}) {
		const r = await fetch(`${this.at}${path}`, {
			method,
			signal: AbortSignal.timeout(3e4),
			...body !== void 0 && { body: JSON.stringify(body) },
			headers: {
				apikey: this.#key,
				...this.#key.startsWith("eyJ") && { authorization: `Bearer ${this.#key}` },
				"content-type": "application/json",
				...headers
			}
		});
		const text = await r.text();
		if (!r.ok) throw new Error(`The database said ${r.status}: ${text.slice(0, 300)}`);
		return text ? JSON.parse(text) : void 0;
	}
	/** One of the functions in server/database/. */
	call(name, args = {}) {
		return this.#ask("POST", `/rest/v1/rpc/${name}`, args);
	}
	read(table, query) {
		return this.#ask("GET", `/rest/v1/${table}?${query}`);
	}
	write(table, rows, also = "") {
		return this.#ask("POST", `/rest/v1/${table}${also && `?${also}`}`, rows, { prefer: `return=minimal${also ? ",resolution=merge-duplicates" : ""}` });
	}
	change(table, which, to) {
		return this.#ask("PATCH", `/rest/v1/${table}?${which}`, to, { prefer: "return=minimal" });
	}
	/** An address that one file may be written to for the next two hours. */
	async door(file) {
		const { url } = await this.#ask("POST", `/storage/v1/object/upload/sign/open/${file}`, {}, { "x-upsert": "true" });
		return `${this.at}/storage/v1${url}`;
	}
};
// server/jobs.ts
var MOST = 2e7;
var ask = async (url, { method = "GET", headers = {}, body } = {}) => {
	if (!url.startsWith("https://")) throw new Error("Only encrypted addresses are read.");
	const r = await fetch(url, {
		method,
		headers: {
			"user-agent": "Mozilla/5.0 (compatible; reader/1.0)",
			"accept-language": "en",
			...headers
		},
		...body !== void 0 && { body },
		signal: AbortSignal.timeout(25e3)
	});
	if (!r.ok) {
		await r.body?.cancel();
		throw new Error(`${new URL(url).host} answered ${r.status}.`);
	}
	if (Number(r.headers.get("content-length") ?? 0) > MOST) {
		await r.body?.cancel();
		throw new Error(`${new URL(url).host} sent far too much.`);
	}
	return r.text();
};
/** Hands out addresses for writing large files into the open folder. They are written down in the database, and only the server and Claude can read them there. */
var doors = async ({ store, now, more }) => {
	const files = (Array.isArray(more.files) ? more.files : []).filter((f) => typeof f === "string" && /^[a-z0-9-]+(\/[a-z0-9-]+)*\.(json|txt|webp|png|jpg)$/.test(f)).slice(0, 50);
	for (const file of files) await store.write("doors", {
		file,
		address: await store.door(file),
		until: new Date(now + 72e5).toISOString()
	}, "on_conflict=file");
	return { files: files.length };
};
var JOBS = {
	gather,
	leaks,
	doors
};
var answer = (status, said) => new Response(JSON.stringify(said), {
	status,
	headers: { "content-type": "application/json" }
});
var jobs = (env) => async (req) => {
	const key = req.headers.get("x-job-key") ?? "";
	if (req.method !== "POST" || !/^[0-9a-f]{64}$/.test(key)) return answer(404, {});
	const store = Store.from(env);
	if (!await store.call("is_clock", { key })) return answer(404, {});
	const more = await req.json().catch(() => ({})), job = String(more.job), now = Date.now();
	const run = JOBS[job];
	if (!run) return answer(400, { trouble: "There is no such job." });
	let ok = true, said = null, numbers = {};
	try {
		numbers = await run({
			store,
			ask,
			now,
			until: now + 1e5,
			more
		});
		if (typeof numbers.trouble === "string") said = numbers.trouble;
	} catch (e) {
		ok = false;
		said = String(e instanceof Error ? e.message : e).slice(0, 500);
	}
	await store.write("runs", {
		job,
		began: new Date(now).toISOString(),
		ended: (/* @__PURE__ */ new Date()).toISOString(),
		ok,
		said,
		numbers
	}).catch(() => void 0);
	return answer(ok ? 200 : 500, {
		ok,
		said,
		numbers
	});
};
export { JOBS, jobs };
