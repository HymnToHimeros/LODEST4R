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
// app/core/connection.ts
/** Only the person can fix this. Trying again by itself would not help. */
var NeedsPerson = class extends Error {
	/** "sign in" when the login stopped working, "website" when something has to be done on the website. */
	where;
	constructor(message, where) {
		super(message);
		this.where = where;
	}
};
// app/core/md5.ts
/** MD5 of plain text. Some websites ask for it as a stamp on each request. It protects nothing here. */
function md5(text) {
	const bytes = new TextEncoder().encode(text);
	const words = new Uint32Array(((bytes.length + 8 >> 6) + 1) * 16);
	bytes.forEach((b, i) => {
		words[i >> 2] |= b << i % 4 * 8;
	});
	words[bytes.length >> 2] |= 128 << bytes.length % 4 * 8;
	words[words.length - 2] = bytes.length * 8;
	const turns = [
		[
			7,
			12,
			17,
			22
		],
		[
			5,
			9,
			14,
			20
		],
		[
			4,
			11,
			16,
			23
		],
		[
			6,
			10,
			15,
			21
		]
	];
	let [a0, b0, c0, d0] = [
		0x67452301,
		0xefcdab89,
		0x98badcfe,
		271733878
	];
	for (let at = 0; at < words.length; at += 16) {
		let [a, b, c, d] = [
			a0,
			b0,
			c0,
			d0
		];
		for (let i = 0; i < 64; i++) {
			const round = i >> 4;
			const [f, g] = round === 0 ? [b & c | ~b & d, i] : round === 1 ? [d & b | ~d & c, (5 * i + 1) % 16] : round === 2 ? [b ^ c ^ d, (3 * i + 5) % 16] : [c ^ (b | ~d), 7 * i % 16];
			const sum = a + f + Math.floor(Math.abs(Math.sin(i + 1)) * 2 ** 32) + words[at + g] | 0;
			const by = turns[round][i % 4];
			[a, d, c, b] = [
				d,
				c,
				b,
				b + (sum << by | sum >>> 32 - by) | 0
			];
		}
		a0 = a0 + a | 0;
		b0 = b0 + b | 0;
		c0 = c0 + c | 0;
		d0 = d0 + d | 0;
	}
	return [
		a0,
		b0,
		c0,
		d0
	].map((n) => [
		0,
		8,
		16,
		24
	].map((s) => (n >>> s & 255).toString(16).padStart(2, "0")).join("")).join("");
}
// connections/hoyolab/again.ts
var HOST$1 = "sg-public-api.hoyoverse.com", ROOT = `https://${HOST$1}/account`;
var APP = {
	"x-rpc-app_id": "c9oqaq3s3gu8",
	"x-rpc-client_type": "2",
	"content-type": "application/json"
};
var PHONE = {
	...APP,
	"x-rpc-aigis_v4": "true",
	"x-rpc-app_version": "4.8.0",
	"x-rpc-sdk_version": "2.2.0"
};
/** These belong to the phone app and are the same for everybody. */
var SALT$1 = "IZPgfb0dRPtBeLuFkdDznSZ6f4wWt6y2";
var LOCK = "4PMS2JVMwBsOIrYWRluYwEiFZL7Aphtm9z5Eu/anzJ09nB00uhW+ScrDWFECPwpQto/GlOJYCUwVM/raQpAj/xvcjK5tNVzzK94mhk+j9RiQ+aWHaTXmOgurhxSp3YbwlRDvOgcq5yPiTz0+kSeKZJcGeJ95bvJ+hJ/UMP0Zx2qB5PElZmiKvfiNqVUk8A8oxLJdBB5eCpqWV6CUqDKQKSQP4sM0mZvQ1Sr4UcACVcYgYnCbTZMWhJTWkrNXqI8TMomekgny3y+d6NX/cFa66jozFIF4HCX5aW8bp8C8vq2tFvFbleQ/Q3CU56EWWKMrOcpmFtRmC18s9biZBVR/8Q==";
var big = (b) => b.reduce((n, x) => n << 8n | BigInt(x), 0n);
/** Locks a text so that only HoYoverse can read it (RSA, PKCS#1 v1.5). `lock` is their public key. */
function seal(text, lock = LOCK) {
	const n = Uint8Array.from(atob(lock), (c) => c.charCodeAt(0)), said = new TextEncoder().encode(text);
	if (said.length > n.length - 11) throw new Error("That is too long for a login.");
	const all = new Uint8Array(n.length), dust = crypto.getRandomValues(new Uint8Array(n.length));
	for (let i = 2; i < n.length - said.length - 1; i++) all[i] = dust[i] % 255 + 1;
	all[1] = 2;
	all.set(said, n.length - said.length);
	const mod = big(n);
	let base = big(all), out = base;
	for (let i = 0; i < 16; i++) base = base * base % mod;
	out = out * base % mod;
	return btoa(out.toString(16).padStart(n.length * 2, "0").replace(/../g, (h) => String.fromCharCode(parseInt(h, 16))));
}
var LETTERS$1 = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";
/** The phone app's stamp. With a body it covers that too. */
function stampOf(body, now = Date.now()) {
	const t = Math.floor(now / 1e3), r = Array.from({ length: 6 }, () => LETTERS$1[Math.floor(Math.random() * 62)]).join("");
	return `${t},${r},${md5(`salt=${SALT$1}&t=${t}&r=${r}${body === void 0 ? "" : `&b=${body}&q=`}`)}`;
}
var HUMAN = -3101, MAIL = -3239, WRONG_CODE = -3205, OVER = [-100, 10001];
var REFUSALS = {
	[-3004]: "The email or the password isn't right.",
	[-3208]: "The email or the password isn't right.",
	[-3203]: "HoYoverse knows no account with that email or name.",
	[-3202]: "HoYoverse has locked this account for now, after too many wrong tries. Wait a while, or ask for a new password there.",
	[-3206]: "HoYoverse has sent too many codes today. Try again tomorrow.",
	[-3102]: "HoYoverse didn't accept the check. Try once more.",
	[-3006]: "HoYoverse asked to slow down. Try again in a few minutes."
};
var refusal = ({ retcode, message }) => new Error(REFUSALS[retcode] ?? `HoYoverse said no (${retcode}${message ? `, ${message}` : ""}). Your login wasn't kept.`);
function readSaid(text) {
	let got;
	try {
		got = JSON.parse(text);
	} catch {
		throw new Error("HoYoverse sent something unreadable. It may be down for maintenance.");
	}
	if (typeof got?.retcode !== "number") throw new Error("HoYoverse sent something unexpected.");
	return got;
}
/** The check that came with an answer, and what it is called over there. */
function checkIn$1({ head }) {
	const { session_id: session, data } = JSON.parse(head?.["x-rpc-aigis"] ?? "{}");
	const d = typeof data === "string" ? JSON.parse(data) : data;
	if (!session || !d?.gt) throw new Error("HoYoverse wants to check that you are human, in a way LODEST4R can't show. Sign in on HoYoLAB's own page instead.");
	return {
		session,
		puzzle: d.use_v4 ? {
			kind: 4,
			options: {
				captchaId: d.gt,
				riskType: d.risk_type,
				userInfo: JSON.stringify({ session_id: session }),
				apiServers: ["gcaptcha4.captchami.com"]
			}
		} : {
			kind: 3,
			options: {
				gt: d.gt,
				challenge: d.challenge,
				new_captcha: d.new_captcha,
				api_server: "api-na.geetest.com",
				https: true
			}
		}
	};
}
var PROOF = [
	"captcha_id",
	"lot_number",
	"pass_token",
	"gen_time",
	"captcha_output",
	"geetest_challenge",
	"geetest_validate",
	"geetest_seccode"
];
/** Asks, and shows the person a check where HoYoverse wants one first. */
async function asked(ask, prove) {
	let got = readSaid(await ask({}));
	for (let tries = 0; got.retcode === HUMAN && tries < 3; tries++) {
		const { session, puzzle } = checkIn$1(got), said = await prove(puzzle);
		got = readSaid(await ask({ "x-rpc-aigis": `${session};${btoa(JSON.stringify(Object.fromEntries(PROOF.flatMap((k) => said[k] === void 0 ? [] : [[k, said[k]]]))))}` }));
	}
	return got;
}
var post$1 = (path, headers, what) => ({
	method: "POST",
	url: `${ROOT}/${path}`,
	headers,
	body: JSON.stringify(what)
});
var again$1 = {
	fields: [{
		name: "email",
		label: "Email or user name of your HoYoverse account"
	}, {
		name: "password",
		label: "Password",
		secret: true
	}],
	why: "HoYoverse ends part of this sign-in every few days. Type your login in once, and LODEST4R gets a new one by itself whenever that happens.",
	keeps: "Your password goes to HoYoverse once, locked so that only they can read it, and is never saved. A key they give for it is kept, encrypted on this computer.",
	wrong: "It is the way HoYoLAB's phone app signs in, not an official way in for others, so it can break, and HoYoverse could object to it. Whoever stole that key from this computer could use your HoYoverse account until you change your password there.",
	hint: "You sign in with Google, Apple or the like? Then set a password in your HoYoverse account first.",
	hosts: [HOST$1],
	async begin({ email = "", password = "" }, { device, key, open, prove, code }) {
		const enter = (verified) => asked((more) => {
			const a = post$1("ma-passport/api/appLoginByPassword", PHONE, {
				account: seal(email.trim()),
				password: seal(password)
			});
			return key({
				...a,
				headers: {
					...a.headers,
					"x-rpc-device_id": device,
					ds: stampOf(a.body),
					...verified,
					...more
				},
				show: ["x-rpc-aigis", "x-rpc-verify"],
				keep: {
					stoken: ["data/token/token"],
					mid: ["data/user_info/mid"],
					aid: ["data/user_info/aid"]
				}
			});
		}, prove);
		let got = await enter({});
		if (got.retcode === MAIL) {
			const { risk_ticket, verify_str } = JSON.parse(got.head?.["x-rpc-verify"] ?? "{}");
			const { ticket, verify_type } = (typeof verify_str === "string" ? JSON.parse(verify_str) : verify_str) ?? {};
			if (!ticket) throw refusal(got);
			const what = {
				action_type: "verify_for_component",
				action_ticket: ticket
			};
			const sent = await asked((more) => open({
				...post$1("ma-verifier/api/createEmailCaptchaByActionTicket", {
					...APP,
					...more
				}, what),
				show: ["x-rpc-aigis"]
			}), prove);
			if (sent.retcode !== 0) throw refusal(sent);
			for (let wrong;;) {
				const typed = (await code("HoYoverse sent a code to your email, because it doesn't know this computer yet.", wrong)).replace(/\s/g, "");
				const said = readSaid(await open(post$1("ma-verifier/api/verifyActionTicketPartly", APP, {
					...what,
					email_captcha: typed,
					verify_method: 2
				})));
				if (said.retcode === 0) break;
				if (said.retcode !== WRONG_CODE) throw refusal(said);
				wrong = "That wasn't the code. Look at the newest mail.";
			}
			got = await enter({ "x-rpc-verify": JSON.stringify({
				risk_ticket,
				verify_str: JSON.stringify({
					ticket,
					verify_type
				})
			}) });
		}
		if (got.retcode !== 0) throw refusal(got);
	},
	ask: () => ({
		...post$1("ma-passport/token/getBySToken", {
			"x-rpc-app_id": APP["x-rpc-app_id"],
			"content-type": APP["content-type"],
			ds: stampOf()
		}, { dst_token_types: [2, 4] }),
		cookies: ["stoken", "mid"],
		keep: {
			ltoken: ["data/tokens/[token_type=2]/token"],
			cookie: ["data/tokens/[token_type=4]/token"]
		}
	}),
	parts: {
		ltoken_v2: "ltoken",
		ltuid_v2: "aid",
		ltmid_v2: "mid",
		cookie_token_v2: "cookie",
		account_id_v2: "aid",
		account_mid_v2: "mid"
	},
	whose: {
		cookies: [
			"ltuid_v2",
			"ltuid",
			"account_id_v2"
		],
		part: "aid"
	},
	read(answer) {
		const { retcode, message } = readSaid(answer);
		if (retcode === 0) return true;
		if (OVER.includes(retcode)) return false;
		throw new Error(`HoYoverse gave no new login (${retcode}${message ? `, ${message}` : ""}).`);
	}
};
// connections/hoyolab/site.ts
var works = (ask) => roles$1(ask).then(() => true, (e) => {
	if (e instanceof NeedsPerson) return false;
	throw e;
});
/** The sign-in for a game: the page to open, and the websites that may be sent the login besides the two every game needs. */
var loginFor = (biz, page, hosts) => ({
	id: "hoyolab",
	part: "hoyolab",
	name: "HoYoLAB",
	page,
	hosts: [
		"api-os-takumi.mihoyo.com",
		"bbs-api-os.hoyolab.com",
		...hosts
	],
	cookies: [[
		"ltoken_v2",
		"ltuid_v2",
		"ltmid_v2"
	], ["ltoken", "ltuid"]],
	again: again$1,
	works,
	whose: async (ask) => (await roles$1(ask)).flatMap((r) => r.game_biz === biz ? [r.game_uid] : []),
	once: {
		does: "You sign in once, on HoYoLAB's own page, and it counts for all of their games. LODEST4R never sees your password. From then on it reads your account there, presses the daily check-in for you, redeems new gift codes, and switches Real-Time Notes on if it is off.",
		wrong: "It isn't an official way in, so it can break or ask whether you are human, and HoYoverse could object to it. A redeemed code can't be given back. Whoever stole the saved login from this computer could use your account. HoYoverse ends the part for gift codes every few days. Then you sign in once more, or you let LODEST4R do that by itself, which is a switch of its own."
	}
});
var SALT = "6s25p5ox5y14umn1p61aqyyvbvvl3lrt";
var LETTERS = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz";
function stamp$1(now, random = Math.random) {
	const t = Math.floor(now / 1e3);
	const r = Array.from({ length: 6 }, () => LETTERS[Math.floor(random() * 52)]).join("");
	return `${t},${r},${md5(`salt=${SALT}&t=${t}&r=${r}`)}`;
}
var SIGN_IN$1 = [
	-100,
	10001,
	10103
];
var TOO_FAST = -110;
var PROVE_HUMAN = [
	1034,
	5003,
	10035,
	10041
];
/** Turns HoYoLAB's number codes into plain words. */
function trouble(code, message = "") {
	if (/^authkey/i.test(message)) return /* @__PURE__ */ new Error(`The history didn't take the key HoYoLAB gave for it (${code}, ${message}). LODEST4R tries again in an hour with a new one.`);
	if (SIGN_IN$1.includes(code)) return new NeedsPerson("Your HoYoLAB login has stopped working. Sign in again.", "sign in");
	if (PROVE_HUMAN.includes(code)) return new NeedsPerson("HoYoLAB wants to check that you're human. Open HoYoLAB here, look at your Battle Chronicle, and do the check it shows.", "website");
	if (code === 10102) return new NeedsPerson("Real-Time Notes is switched off in HoYoLAB. Open HoYoLAB here and switch it on.", "website");
	if (code === TOO_FAST) return /* @__PURE__ */ new Error("HoYoLAB asked to slow down. LODEST4R tries again in an hour.");
	return /* @__PURE__ */ new Error(`HoYoLAB answered with a problem (${code}${message ? `, ${message}` : ""}).`);
}
async function get$1(ask, a, fine = [0]) {
	const text = await ask(a);
	let answer;
	try {
		answer = JSON.parse(text);
	} catch {
		throw new Error("HoYoLAB sent something unreadable. It may be down for maintenance.");
	}
	if (typeof answer?.retcode !== "number") throw new Error("HoYoLAB sent something unexpected.");
	if (!fine.includes(answer.retcode)) throw trouble(answer.retcode, answer.message);
	return answer;
}
var stamped = () => ({
	"x-rpc-app_version": "1.5.0",
	"x-rpc-client_type": "5",
	"x-rpc-language": "en-us",
	"x-rpc-lang": "en-us",
	ds: stamp$1(Date.now())
});
/** Every game account that belongs to the login. */
var roles$1 = async (ask) => (await get$1(ask, {
	method: "GET",
	url: "https://api-os-takumi.mihoyo.com/binding/api/getUserGameRolesByCookie",
	headers: stamped()
})).data?.list ?? [];
var ALREADY = -5003;
/** Each game's own check-in page, and what it calls itself there. The server uses them too, for whoever left a login there. */
var CHECK_IN = {
	genshin: [
		"https://sg-hk4e-api.hoyolab.com/event/sol",
		"act_id=e202102251931481&lang=en-us",
		"hk4e"
	],
	"star-rail": [
		"https://sg-public-api.hoyolab.com/event/luna/hkrpg/os",
		"act_id=e202303301540311&lang=en-us",
		"hkrpg"
	],
	zenless: [
		"https://sg-public-api.hoyolab.com/event/luna/zzz/os",
		"act_id=e202406031448091&lang=en-us",
		"zzz"
	]
};
/** Presses the daily check-in button once a day. `base` and `event` are the game's own check-in page. */
var checkInFor = (login, base, event, sign) => ({
	id: "hoyolab-check-in",
	login,
	away: "hoyolab",
	everyMinutes: 60,
	untilDone: "check-in",
	async run({ ask }) {
		const headers = {
			"x-rpc-signgame": sign,
			referer: "https://act.hoyolab.com/"
		};
		const done = { done: [{
			itemId: "check-in",
			count: 1
		}] };
		if ((await get$1(ask, {
			method: "GET",
			url: `${base}/info?${event}`,
			headers
		})).data?.is_sign) return done;
		if ((await get$1(ask, {
			method: "POST",
			url: `${base}/sign?${event}`,
			headers
		}, [0, ALREADY])).data?.gt_result?.is_risk) throw trouble(1034);
		return done;
	}
});
// connections/skport/site.ts
var ACCOUNT = "https://as.gryphline.com";
var SKPORT = "https://zonai.skport.com";
var BINDING = "https://binding-api-account-prod.gryphline.com";
var HISTORY = "https://ef-webview.gryphline.com";
/** What the website calls itself, and what the history page does. */
var WEBSITE = "6eb76d4e13aa36e6";
var VERSION = "1.0.0";
/** Its numbers for a login that ended. */
var ENDED = [
	1e4,
	10001,
	10002,
	10003
];
var again = () => new NeedsPerson("Your SKPORT login has stopped working. Sign in again.", "sign in");
var host = (url) => new URL(url).host;
var login = {
	id: "skport",
	part: "skport",
	name: "SKPORT",
	page: "https://game.skport.com/endfield/sign-in",
	at: "https://web-api.skport.com/cookie_store/account_token",
	hosts: [host(ACCOUNT)],
	open: [
		host(SKPORT),
		host(BINDING),
		host(HISTORY)
	],
	cookies: [["ACCOUNT_TOKEN"]],
	works: (ask) => grant(ask, WEBSITE, 0).then(() => true, (e) => {
		if (e instanceof NeedsPerson) return false;
		throw e;
	}),
	once: {
		does: "You sign in once, on SKPORT's own page. LODEST4R never sees your password. From then on it reads your Endfield account there and presses the daily sign-in for you.",
		wrong: "In March 2026 Gryphline told players not to sign in through unofficial tools, and this is one, so it is at your own risk. Nobody is known to have been punished for it, but that proves nothing. Whoever stole the saved login from this computer could use your Gryphline account."
	}
};
async function read(ask, a) {
	const text = await ask(a);
	try {
		return JSON.parse(text);
	} catch {
		throw new Error("SKPORT sent something unreadable. It may be down for maintenance.");
	}
}
var post = (url, body, headers = {}) => ({
	method: "POST",
	url,
	headers: {
		"content-type": "application/json",
		...headers
	},
	body: JSON.stringify(body)
});
var refused = (e, codes = "401") => new RegExp(`error (${codes})\\.`).test(e.message);
/** The one question the login itself goes along with. The shell puts it in, so it is never seen here. */
async function grant(ask, appCode, type) {
	const got = await read(ask, post(`${ACCOUNT}/user/oauth2/v2/grant`, {
		token: "{{cookie:ACCOUNT_TOKEN}}",
		appCode,
		type
	})).catch((e) => {
		throw refused(e, "400|401") ? again() : e;
	});
	if (got.status !== 0 || !got.data) throw again();
	return got.data;
}
async function stamp(path, sent, key, now) {
	const timestamp = String(Math.floor(now / 1e3));
	const head = {
		platform: "3",
		timestamp,
		dId: "",
		vName: VERSION
	};
	const bytes = (s) => new TextEncoder().encode(s);
	const secret = await crypto.subtle.importKey("raw", bytes(key), {
		name: "HMAC",
		hash: "SHA-256"
	}, false, ["sign"]);
	const mac = await crypto.subtle.sign("HMAC", secret, bytes(path + sent + timestamp + JSON.stringify(head)));
	return {
		...head,
		sign: md5([...new Uint8Array(mac)].map((b) => b.toString(16).padStart(2, "0")).join(""))
	};
}
/** A pass for the website, good for a while. It is kept only while the app runs, so signing in isn't repeated every few minutes. */
async function pass({ ask, memo }) {
	const known = memo.get("skport");
	if (known) return JSON.parse(known);
	const { code } = await grant(ask, WEBSITE, 0);
	const got = await read(ask, post(`${SKPORT}/web/v1/user/auth/generate_cred_by_code`, {
		kind: 1,
		code
	}, { platform: "3" }));
	const { cred, token = "" } = got.data ?? {};
	if (got.code !== 0 || !cred) throw new Error(`SKPORT gave no pass (${got.code}${got.message ? `, ${got.message}` : ""}).`);
	const fresh = {
		cred,
		token: token || (await read(ask, {
			method: "GET",
			url: `${SKPORT}/web/v1/auth/refresh`,
			headers: {
				cred,
				platform: "3"
			}
		})).data?.token || ""
	};
	if (!fresh.token) throw new Error("SKPORT gave no pass.");
	memo.set("skport", JSON.stringify(fresh));
	return fresh;
}
/** Asks SKPORT. A pass that ran out is replaced once. `fine` are number codes besides 0 that count as an answer. */
async function get(job, path, { query = {}, body, role, fine = [] } = {}) {
	for (let attempt = 0;; attempt++) {
		const { cred, token } = await pass(job);
		const q = new URLSearchParams(query).toString();
		const sent = body ? JSON.stringify(body) : "";
		const headers = {
			cred,
			...await stamp(path, body ? sent : q, token, Date.now()),
			"sk-language": "en",
			origin: "https://game.skport.com",
			referer: "https://game.skport.com/",
			...body && { "content-type": "application/json" },
			...role && { "sk-game-role": `3_${role.roleId}_${role.serverId}` }
		};
		const got = await read(job.ask, {
			method: body ? "POST" : "GET",
			url: SKPORT + path + (q && `?${q}`),
			headers,
			...body && { body: sent }
		}).catch((e) => {
			if (refused(e)) return { code: ENDED[0] };
			throw e;
		});
		const code = got.code ?? -1;
		if (code === 0 || fine.includes(code)) return {
			code,
			data: got.data
		};
		if (!ENDED.includes(code)) throw new Error(`SKPORT answered with a problem (${code}${got.message ? `, ${got.message}` : ""}).`);
		job.memo.delete("skport");
		if (attempt) throw again();
	}
}
/** Every Endfield account that belongs to the login. */
async function roles(job) {
	const { data } = await get(job, "/api/v1/game/player/binding");
	return (data?.list ?? []).filter((a) => a.appCode === "endfield").flatMap((a) => a.bindingList ?? []).flatMap((b) => b.roles ?? []);
}
var SIGN_IN = "/web/v1/game/endfield/attendance";
/** Takes today's sign-in reward for one account. */
async function signInToday(job, role) {
	const { data } = await get(job, SIGN_IN, { role });
	if (!data?.calendar) throw new Error("SKPORT didn't show its sign-in page.");
	if (data.calendar.some((x) => x.available && !x.done)) await get(job, SIGN_IN, {
		body: {},
		role
	});
}
// server/check-in.ts
var HOYOLAB = loginFor("", "", Object.values(CHECK_IN).map(([base]) => new URL(base).host));
/** What HoYoLAB calls the games. */
var GAMES = {
	hk4e_global: ["Genshin Impact", CHECK_IN.genshin],
	hkrpg_global: ["Honkai: Star Rail", CHECK_IN["star-rail"]],
	nap_global: ["Zenless Zone Zero", CHECK_IN.zenless]
};
/** So many people at a time. */
var AT_ONCE$1 = 3;
var plain$1 = (v) => {
	try {
		return decodeURIComponent(v);
	} catch {
		return v;
	}
};
/** Asks a website in the name of a login, by the same rules as the app on Windows: only its own websites get it, no redirect is followed, and no error repeats an address or a login. */
var askAs = (cookies, { hosts, open = [] }) => async (a) => {
	const url = new URL(a.url), theirs = hosts.includes(url.host);
	if (url.protocol !== "https:" || !(theirs || open.includes(url.host))) throw new Error("This login may not be sent there.");
	const body = theirs && a.body ? Object.entries(cookies).reduce((text, [name, v]) => text.replaceAll(`{{cookie:${name}}}`, () => JSON.stringify(plain$1(v)).slice(1, -1)), a.body) : a.body;
	const r = await fetch(url, {
		method: a.method,
		redirect: "manual",
		signal: AbortSignal.timeout(25e3),
		...body !== void 0 && { body },
		headers: {
			"user-agent": "Mozilla/5.0 (compatible; reader/1.0)",
			...a.headers,
			...theirs && { cookie: Object.entries(cookies).map(([name, v]) => `${name}=${v}`).join("; ") }
		}
	}).catch(() => {
		throw new Error("It couldn't be reached.");
	});
	if (!r.ok) {
		await r.body?.cancel();
		throw new Error(`It answered with error ${r.status}.`);
	}
	return r.text();
};
/** Checks in everywhere the login has an account. One game that fails doesn't cost the others theirs. */
async function checkInWith({ site, cookies }) {
	const wrong = [];
	let done = 0;
	const one = async (name, run) => {
		try {
			await run();
			done++;
		} catch (e) {
			if (e instanceof NeedsPerson && e.where === "sign in") throw e;
			wrong.push(`${name}: ${e.message}`);
		}
	};
	if (site === "hoyolab") {
		const ask = askAs(cookies, HOYOLAB), mine = new Set((await roles$1(ask)).map((r) => r.game_biz));
		for (const [biz, [name, page]] of Object.entries(GAMES)) if (mine.has(biz)) await one(name, () => checkInFor(HOYOLAB, ...page).run({ ask }));
	} else if (site === "skport") {
		const job = {
			ask: askAs(cookies, login),
			memo: /* @__PURE__ */ new Map()
		};
		for (const r of await roles(job)) await one("Arknights: Endfield", () => signInToday(job, r));
	} else throw new Error(`There is no check-in for ${site}.`);
	if (wrong.length) throw new Error(wrong.join(" "));
	return done;
}
async function checkIn({ store, until }) {
	const all = await store.call("logins_for", { what: "check-in" }), queue = [...all];
	let done = 0, failed = 0;
	const one = async (l) => {
		let trouble = null;
		try {
			done += await checkInWith(l);
		} catch (e) {
			failed++;
			trouble = String(e.message).slice(0, 300);
		}
		await store.call("login_said", {
			id: l.id,
			ok: trouble === null,
			trouble
		});
	};
	await Promise.all(Array.from({ length: AT_ONCE$1 }, async () => {
		while (queue.length && Date.now() < until) await one(queue.shift());
	}));
	return {
		logins: all.length,
		done,
		failed,
		later: queue.length
	};
}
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
	doors,
	"check-in": checkIn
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
