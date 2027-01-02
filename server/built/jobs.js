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
	whose: async (ask) => (await roles$1(ask)).flatMap((r) => r.game_biz === biz ? [{
		uid: r.game_uid,
		...r.nickname && { name: r.nickname },
		...r.level && { level: r.level }
	}] : []),
	once: {
		does: "You sign in on HoYoLAB's own page, once for each game, so each can have an account of its own. Where two games share one, a button does it. LODEST4R never sees your password. From then on it reads your account there, presses the daily check-in for you, redeems new gift codes, and switches Real-Time Notes on if it is off.",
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
async function read$6(ask, a) {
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
	const got = await read$6(ask, post(`${ACCOUNT}/user/oauth2/v2/grant`, {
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
	const got = await read$6(ask, post(`${SKPORT}/web/v1/user/auth/generate_cred_by_code`, {
		kind: 1,
		code
	}, { platform: "3" }));
	const { cred, token = "" } = got.data ?? {};
	if (got.code !== 0 || !cred) throw new Error(`SKPORT gave no pass (${got.code}${got.message ? `, ${got.message}` : ""}).`);
	const fresh = {
		cred,
		token: token || (await read$6(ask, {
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
		const got = await read$6(job.ask, {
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
var plain$2 = (v) => {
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
	const body = theirs && a.body ? Object.entries(cookies).reduce((text, [name, v]) => text.replaceAll(`{{cookie:${name}}}`, () => JSON.stringify(plain$2(v)).slice(1, -1)), a.body) : a.body;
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
// server/words.ts
/** A name as an id: "The Wind's Refrain" is "the-winds-refrain". */
var slug = (text) => text.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/['’]/g, "").replace(/[^\p{L}\p{N}]+/gu, "-").replace(/^-|-$/g, "");
// server/notices.ts
var SIGNS = {
	amp: "&",
	lt: "<",
	gt: ">",
	quot: "\"",
	apos: "'",
	nbsp: " ",
	ndash: "–",
	mdash: "—",
	hellip: "…",
	lsquo: "‘",
	rsquo: "’",
	ldquo: "“",
	rdquo: "”",
	times: "×",
	middot: "·",
	bull: "•"
};
var unpacked = (t) => t.replace(/&(#x[\da-f]+|#\d+|[a-z]+);/gi, (all, k) => k[0] === "#" ? String.fromCodePoint(/^#x/i.test(k) ? parseInt(k.slice(2), 16) : Number(k.slice(1))) : SIGNS[k.toLowerCase()] ?? all);
/** Some boards pack their text twice. */
var open = (html) => /&lt;\/?\w/.test(html) ? unpacked(html) : html;
/** A notice line by line, without its marks. A time with a mark of its own gets the name of its clock in words. */
var rows = (html) => unpacked(open(html).replace(/<t class="t_(lc|gl)"[^>]*>([^<]*)<\/t>/g, (_, clock, when) => `${when.trim()} (${clock === "lc" ? "server time" : "UTC+8"})`).replace(/<\/(?:p|h\d|li|tr|td|th|div|ul|ol)>|<br\s*\/?>/gi, "\n").replace(/<[^>]+>/g, "")).split("\n").map((l) => l.replace(/\s+/g, " ").trim()).filter(Boolean);
var line = (html) => rows(html).join(" ");
var pictureIn = (html) => /<img[^>]+src="(https:\/\/[^"\s]+)"/i.exec(open(html))?.[1];
var OWN = /^https:\/\/(?:act\.hoyoverse\.com|[\w-]+\.kurogames?-global\.com|[\w-]+\.gryphline\.com)\//;
/** The page of an event that takes place on the web. Only the makers' own, and without what the game adds to it about the player. */
function linkIn(html) {
	const at = [...unpacked(unpacked(html)).matchAll(/https:\/\/[^\s'"<>)]+/g)].map((m) => m[0]).find((u) => OWN.test(u) && !/\.(?:png|jpe?g|webp|gif)\b|\{/.test(u));
	if (!at) return void 0;
	const u = new URL(at), biz = u.searchParams.get("game_biz");
	return `${u.origin}${u.pathname}${biz ? `?game_biz=${biz}` : ""}`;
}
/** A notice in pieces, by its headings. What stands before the first heading is under "". */
function pieces(lines, heading) {
	const all = /* @__PURE__ */ new Map([["", []]]);
	let at = "";
	for (const l of lines) {
		const [, name, rest] = heading.exec(l) ?? [];
		if (name === void 0) {
			all.get(at).push(l);
			continue;
		}
		at = name.toLowerCase().trim();
		all.set(at, [...all.get(at) ?? [], ...rest?.trim() ? [rest.trim()] : []]);
	}
	return all;
}
/** The first piece whose heading fits. */
var under = (p, heading) => [...p].find(([name]) => heading.test(name))?.[1] ?? [];
var MONTHS$1 = [
	"jan",
	"feb",
	"mar",
	"apr",
	"may",
	"jun",
	"jul",
	"aug",
	"sep",
	"oct",
	"nov",
	"dec"
];
var WHEN = /(?:(\d{4})[/-](\d{1,2})[/-](\d{1,2})|\b([A-Z][a-z]{2})[a-z]*\.? (\d{1,2}), (\d{4}))(?:(?: at)? ?(\d{1,2}):(\d{2})(?::\d{2})?)?(?: ?\((server time|(?:UTC|GMT) ?[+-] ?\d+)\))?/gi;
var two = (n) => String(n).padStart(2, "0");
/** The same moment everywhere, written down for a clock so many hours ahead of Greenwich. */
var everywhere = (ms) => `${new Date(ms).toISOString().slice(0, 16)}:00Z`;
/** In which order moments come. A game server's own clock counts as Greenwich here, which is close enough for that. */
var order = (m) => Date.parse(m.endsWith("Z") ? m : `${m}Z`);
/** All moments in a line, in the order they stand there. Where only the last one names its clock, the others mean the same one. */
function momentsIn(text) {
	const all = [...text.matchAll(WHEN)].flatMap((m) => {
		const month = m[4] ? MONTHS$1.indexOf(m[4].toLowerCase()) + 1 : Number(m[2]);
		return month ? [{
			y: Number(m[1] ?? m[6]),
			mo: month,
			d: Number(m[3] ?? m[5]),
			h: Number(m[7] ?? 0),
			mi: Number(m[8] ?? 0),
			clock: m[9]?.replace(/ /g, "")
		}] : [];
	});
	return all.map((t, i) => {
		const clock = t.clock ?? all.slice(i).find((x) => x.clock)?.clock, ahead = /[+-]\d+/.exec(clock ?? "")?.[0];
		return ahead ? everywhere(Date.UTC(t.y, t.mo - 1, t.d, t.h - Number(ahead), t.mi)) : `${t.y}-${two(t.mo)}-${two(t.d)}T${two(t.h)}:${two(t.mi)}`;
	});
}
/** Lines beside the real time: when something is judged, shown afterwards, no longer sold or gets its next part. */
var BESIDE = /judging|announcement period|showcase|preparation|purchas|unlock on|opens? on|speed up|update time|^※/i;
var SINCE = /\bafter\b[^–—~\n]*\bversion\b[^–—~\n]*\bupdate|^\s*version [\d.]+ update|(?:during|throughout) the\b[^–—~\n]*\bversion\b/im;
var TILL = /\bend of (?:the )?version ([\d.]+x?)|\bbefore (?:the )?(?:next )?(?:version )?[\d.]* ?(?:version )?update|\bbefore version [^–—~\n]* ends|(?:during|throughout) the\b[^–—~\n]*\bversion\b|until the next version/i;
/** When something runs, from the lines that say so. */
function span(lines, v) {
	const told = lines.filter((l) => !BESIDE.test(l)), text = told.join("\n");
	const times = told.flatMap(momentsIn).sort((a, b) => order(a) - order(b));
	const since = SINCE.exec(text)?.[0], named = since && /version ([\d.]+\d)/i.exec(since)?.[1];
	const from = since ? !named || named === v.name ? v.from : void 0 : times[0];
	const start = {
		...from && { from },
		...named && { named }
	};
	if (/\bpermanent|^long-term$/im.test(text)) return {
		...start,
		stays: true
	};
	const last = since ? times.at(-1) : times.length > 1 ? times.at(-1) : void 0;
	if (last) return {
		...start,
		until: last
	};
	const till = TILL.exec(text);
	if (!till) return start;
	const now = v.name ?? "this", which = till[1] ?? now;
	return {
		...start,
		...which === now && v.until ? { until: v.until } : { ends: which }
	};
}
/** What counts toward pulls, as the notices call it: how its name begins, its real name and its id in the game's own file. */
var MONEY = {
	genshin: [
		["Primogem", "primogems"],
		["Intertwined Fate", "intertwined"],
		["Acquaint Fate", "acquaint"]
	],
	"star-rail": [
		["Stellar Jade", "jade"],
		["Star Rail Special Pass", "special-pass"],
		["Star Rail Pass", "pass"]
	],
	zenless: [
		["Polychrome", "polychromes"],
		["Encrypted Master Tape", "encrypted-tapes"],
		["Master Tape", "master-tapes"],
		["Boopon", "boopons"]
	],
	"wuthering-waves": [
		["Astrite", "astrite"],
		["Radiant Tide", "radiant"],
		["Forging Tide", "forging"],
		["Lustrous Tide", "lustrous"]
	],
	endfield: [
		["Oroberyl", "oroberyl"],
		["Chartered HH Permit", "chartered-permit"],
		["Basic HH Permit", "basic-permit"],
		["New Horizons HH Permit", "new-permit"],
		["Arsenal Ticket", "arsenal"]
	],
	"silver-palace": [
		["Reactor Crystal", "crystals"],
		["Judgement Shot", "judgement"],
		["Deduction Shot", "deduction"],
		["Simulation Shot", "simulation"]
	]
};
/** One or many: "Passes" and "Pass", "Polychromes" and "Polychrome", "Marks of Honor" and "Mark of Honor" are the same. */
var root = (name) => name.normalize("NFKC").toLowerCase().replace(/(?:e?s|e)+\b/g, "");
/** One gift under its real name. */
function gift(game, name, amount) {
	const [real, currency] = MONEY[game].find(([n]) => root(name) === root(n)) ?? [];
	return {
		name: real ?? name,
		amount,
		...currency && { currency }
	};
}
var COUNTED = /(\[[^\]]+\]|[\p{Lu}\d][\p{L}\d'’.&-]*:?(?: (?:[\p{Lu}\dⅠ-Ⅻ][\p{L}\d'’.&-]*:?|of|the|in|to|for|at|on|from|by|a|an|-|–))*)(?: \([^)]*\))? ?[×x*] ?(\d[\d,]*)/gu;
var VERBS = /^(?:Receive|Obtain|Claim|Get|Earn|Win|Collect|Day \d+|(?:\w+ )*(?:Compensation|Rewards?)):? (?=[\p{Lu}[])/u;
/** Where a sentence comes to what there is to get. "To earn" only counts where no "including" follows. */
var GETS = [/\b(?:includ(?:e|es|ing)|such as)\b:?/i, /\bto (?:earn|receive|claim|obtain|get)\b|\brewards?:/i];
/** "Primogems ×400, Mora ×20,000" or "[Oroberyl]×500". With `loose`, names in brackets without a number count too, where the sentence speaks of rewards: there is some of it, but nobody says how much. */
function giftsIn(game, text, loose = false) {
	const found = [...text.matchAll(COUNTED)].map((m) => gift(game, m[1].replace(/^\[|\]$/g, "").replace(VERBS, "").trim(), Number(m[2].replaceAll(",", ""))));
	const told = loose ? text.split(/(?<=[.!])\s/).flatMap((s) => {
		const at = GETS.map((g) => g.exec(s)).find(Boolean);
		return at ? [s.slice(at.index + at[0].length)] : [];
	}) : [];
	const token = (name) => text.includes(`spend [${name}]`) || text.includes(`[${name}] can be spent`);
	return agree(found, told.flatMap((s) => [...s.matchAll(/(operator )?\[([^\]]+)\](?! ?[×x*] ?\d)/g)].filter((m) => !token(m[2])).map((m) => gift(game, m[2], m[1] ? 1 : 0)))) ?? [];
}
/** Everything of a list that names some things more than once, such as the seven days of a login. */
function addUp(gifts) {
	const by = /* @__PURE__ */ new Map();
	for (const g of gifts) {
		const had = by.get(g.name);
		by.set(g.name, had ? {
			...had,
			amount: had.amount + g.amount
		} : g);
	}
	return agree([...by.values()]);
}
/** Rewards that are told day by day ("Day 1", and below it what there is) or stage by stage ("First stage: ..."). Everything together, and each part by itself. */
function inParts(game, lines) {
	const parts = [];
	let day = "";
	for (const l of lines) {
		const only = /^(?:Login )?(Day \d+)\b[:：]?(.*)$/i.exec(l), [, stage, rest] = /^((?:(?! ?[x×*] ?\d)[^:]){3,60}): (.+)$/.exec(l) ?? [];
		if (only) day = only[1];
		const gives = giftsIn(game, only ? only[2] : stage && !day ? rest : l);
		if (gives.length) parts.push({
			name: day || stage || "",
			gives
		});
	}
	return tidy({
		gives: addUp(parts.flatMap((p) => p.gives)),
		parts: parts.length > 1 && parts.every((p) => p.name) ? parts : void 0
	});
}
var SOMEBODY = /(?:obtain|claim|receive|invite|get) (?:the |a |an )?(?:(?:limited|new|S-Rank|A-Rank|[45]-star|collaboration|Agent|character|Resonator) )*"?(?:[^"]+" )?([\p{Lu}][\p{L}'’.•-]*(?: [\p{Lu}•][\p{L}'’.•-]*)*)(?= \(| and receive|[!.])/u;
/** Somebody who joins for free: "invite “Swift-Striding Hound” Alyosha (Electro)". Only asked where the words speak of a character. */
function joins(text) {
	const name = /\b(?:agent|character|resonator|operator|invite)\b/i.test(text) ? SOMEBODY.exec(text)?.[1] : void 0;
	return name ? [{
		name,
		amount: 1
	}] : [];
}
/** What counts toward pulls and is only mentioned: "complete them to obtain Polychromes and more". */
var mentioned = (game, text) => MONEY[game].filter(([n]) => new RegExp(`\\b(?:obtain|earn|receive|claim|get|rewards?)\\b[^.!]*\\b${n.replace(/e?s$/, "")}`, "i").test(text)).map(([name, currency]) => ({
	name,
	amount: 0,
	currency
}));
/** Puts together what several places say about the same gifts. The first one that names an amount is right, and what counts toward pulls stands in front. */
function agree(...all) {
	const by = /* @__PURE__ */ new Map();
	for (const g of all.flatMap((l) => l ?? [])) {
		const key = root(g.name), had = by.get(key), name = had && had.name.length < g.name.length ? had.name : g.name;
		if (!had) by.set(key, g);
		else by.set(key, {
			...!had.amount && g.amount ? g : had,
			name
		});
	}
	return by.size ? [...by.values()].sort((a, b) => Number(!!b.currency) - Number(!!a.currency)) : void 0;
}
/** So much of a text as fits, in whole sentences. Greetings and footnotes are left out. */
function short(lines, most = 280) {
	const text = lines.filter((l) => !/^(?:※|\*|dear )|^[A-Z][\w ]{2,30}:$/i.test(l)).map((l) => l.replace(/^(?:[●•·○◆■▼>\s-]+|\(?\d+[.)] ?)+/, "").replace(/^and (.)/i, (_, c) => c.toUpperCase()).replace(/\[([^\]]+)\]/g, "$1")).filter(Boolean).map((l) => /[.!?…:;,](?:["”)\]])?$/.test(l) ? l : `${l}.`).join(" ");
	if (text.length <= most) return text || void 0;
	const cut = text.slice(0, most), end = Math.max(...[
		". ",
		"! ",
		"? ",
		".” ",
		".\" "
	].map((s) => {
		const at = cut.lastIndexOf(s);
		return at < 0 ? -1 : at + s.length - 1;
	}));
	return end > most / 3 ? cut.slice(0, end).trim() : `${cut.slice(0, cut.lastIndexOf(" "))} …`;
}
/** A name without the quotes or brackets around it. */
var nameOf = (text) => {
	const t = text.replace(/\\n|\s+/g, " ").trim(), inner = /^(?:["“](.+)["”]|\[(.+)\])$/.exec(t), n = inner?.[1] ?? inner?.[2];
	return n && !/["“”\][]/.test(n) ? n : t;
};
/** Stays the same however often it is read: the name, and the version or the day it began with. */
var idOf = (name, when) => [slug(name), when.named?.replaceAll(".", "-") ?? when.from?.slice(0, 10)].filter(Boolean).join("-");
/** What kind of thing a notice speaks about, by its words. */
var kindOf$1 = (name, text) => /battle pass|nameless honor|city fund|podcast|protocol pass/i.test(name) ? "pass" : /\bweb(?:site|page)? event\b|event page below|click to (?:take part|go)/i.test(text) ? "web" : /\blog(?:ging)? ?in\b(?! within)[^.]{0,60}\b(?:\d+|three|five|seven)[ -]days?\b|\b\d+-day (?:login|sign-in)|sign-in event|\blog in(?:to the game)? every day\b/i.test(`${name}. ${text}`) ? "login" : "event";
/** What is over for more than a day is of no use to anybody. */
var running = (now) => (f) => !f.until || order(f.until) > now - 864e5;
/** Throws away what is empty, so that nothing overwrites what another place knows. */
var tidy = (x) => Object.fromEntries(Object.entries(x).filter(([, v]) => v !== void 0 && v !== "" && !(Array.isArray(v) && !v.length)));
var OPEN = "https://hydvptmlrpbrufzwyxss.supabase.co/storage/v1/object/public/open";
/** The game's own tables as Claude read them for this version, by name. They know every single gift, but not when something runs. Without them it goes on. */
async function tablesOf(ask, game) {
	try {
		return new Map(JSON.parse(await ask(`${OPEN}/lists/${game}-events.json`)).map((p) => [slug(p.name), p]));
	} catch {
		return /* @__PURE__ */ new Map();
	}
}
var board = (name, url) => ({
	name,
	url
});
// server/sources/check-in-gifts.ts
var check_in_gifts_exports = /* @__PURE__ */ __exportAll({ default: () => check_in_gifts_default });
var MONTHS = [
	"January",
	"February",
	"March",
	"April",
	"May",
	"June",
	"July",
	"August",
	"September",
	"October",
	"November",
	"December"
];
/** Zenless writes "23,000 Dennies" where the game itself calls the thing "Denny". */
var one = (name) => name.replace(/ies$/, "y").replace(/(?<!s)s$/, "");
var calendar$1 = (game) => {
	const [base, event, sign] = CHECK_IN[game];
	return {
		id: `check-in-gifts-${game}`,
		game,
		everyHours: 24,
		from: {
			name: "HoYoLAB's own calendar",
			url: "https://www.hoyolab.com"
		},
		async read(ask, now) {
			const got = JSON.parse(await ask(`${base}/home?${event}`, { headers: { "x-rpc-signgame": sign } })), { month, awards } = got.data ?? {};
			if (got.retcode || !month || !awards?.length) throw new Error("HoYoLAB's calendar of gifts is empty.");
			const parts = awards.map((a, i) => ({
				name: `Day ${i + 1}`,
				gives: [gift(game, game === "zenless" ? one(a.name) : a.name, Number(a.cnt))]
			}));
			return { gives: [{
				id: "check-in",
				group: "version",
				name: "HoYoLAB check-in",
				how: `Press the button there every day. These are the gifts of ${MONTHS[month - 1]}.`,
				every: "month",
				parts,
				gives: addUp(parts.flatMap((p) => p.gives)),
				sure: "exact",
				sources: [this.from],
				seen: new Date(now).toISOString().slice(0, 10)
			}] };
		}
	};
};
var check_in_gifts_default = [
	calendar$1("genshin"),
	calendar$1("star-rail"),
	calendar$1("zenless")
];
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
// server/sources/events-endfield.ts
var events_endfield_exports = /* @__PURE__ */ __exportAll({
	default: () => source$5,
	read: () => read$5
});
var LIST$1 = "https://game-hub.gryphline.com/bulletin/v2/aggregate?lang=en-us&platform=Windows&channel=6&type=0&code=endfield_U35PW8&hideDetail=0&server=3";
var FROM$6 = board("Endfield's notice board", LIST$1), G$5 = "endfield";
var plain$1 = (t) => t.replace(/\\n|\s+/g, " ").trim();
/** Some events begin and end at other times on each server. Who plays in Europe plays on the one for America and Europe. */
var mine = (lines) => {
	const at = lines.findIndex((l) => /^(?:· ?)?Americas \/ Europe Server:?/i.test(l));
	return at < 0 ? lines : lines.slice(at);
};
function entries(lines) {
	const all = [];
	let parent = "", field;
	for (const l of lines) {
		const [, no, name, kind] = /^(\d+\. ?|○ ?|)\[([^\]]+)\] ?(.*)$/.exec(l) ?? [];
		if (name && (no || /^limited-time/i.test(kind))) {
			if (/^\d/.test(no)) parent = name;
			all.push({
				name,
				kind,
				under: parent === name ? "" : parent,
				fields: /* @__PURE__ */ new Map()
			});
			field = void 0;
			continue;
		}
		const [, label, rest] = /^· ?([\w&' ]{3,40}): ?(.*)$/.exec(l) ?? [];
		if (label) {
			field = rest ? [rest] : [];
			all.at(-1)?.fields.set(label.toLowerCase(), field);
		} else if (!l.startsWith("※")) field?.push(l);
	}
	return all;
}
/** Of several times after each other the one that runs or comes next. */
function current(lines, now) {
	const times = lines.filter((l) => momentsIn(l).length === 2);
	return times.length > 1 ? [times.find((l) => order(momentsIn(l)[1]) > now) ?? times.at(-1)] : lines;
}
/** "Star of Tomorrow (Handcannon)" is Star of Tomorrow. */
var short_ = (g) => ({
	...g,
	name: g.name.replace(/ \((?:sword|greatsword|polearm|handcannon|arts unit)\)$/i, "")
});
var fieldOf = (e, is) => [...e.fields].find(([k]) => is.test(k))?.[1] ?? [];
/** When the update was over, and when the next one begins: at the same hour of the day on which the page about the next version stops taking names. */
function versionOf$1(text, all) {
	const [began, over] = momentsIn(text.slice(text.findIndex((l) => /update & maintenance time/i.test(l))).find((l) => /^Americas \/ Europe Server/i.test(l)) ?? "");
	if (!began || !over) throw new Error("The update notes don't say when the version began.");
	const guide = all.find((n) => /^new version guide/i.test(n.title) && (n.startAt ?? 0) * 1e3 > order(over)), last = guide && momentsIn(rows(guide.data?.html ?? "").find((l) => /period/i.test(l) && momentsIn(l).length) ?? "").at(-1);
	if (!last) return { from: over };
	const day = 864e5;
	return {
		from: over,
		until: everywhere(order(last) + ((order(began) - order(last)) % day + day) % day)
	};
}
async function read$5(ask, now) {
	const [answer, tables] = await Promise.all([ask(LIST$1), tablesOf(ask, G$5)]), all = (JSON.parse(answer).data?.list ?? []).map((n) => ({
		...n,
		title: plain$1(n.title),
		header: plain$1(n.header ?? "")
	}));
	const notes = all.find((n) => n.tab === "updates" && /update notes/i.test(n.title));
	if (!notes?.data?.html) throw new Error("The notes about the running version are missing.");
	const text = rows(notes.data.html), v = versionOf$1(text, all), part = (is) => under(pieces(text, /^[■▼](?:\/\/)? ?(.+)$/), is);
	const found = [];
	for (const l of part(/bug fix compensation details/)) {
		const [, what, gives] = /^· ?([\w& ]*Compensation): ?(.*\d)$/.exec(l) ?? [], name = `${notes.header}: ${what}`;
		if (what && v.from) found.push(tidy({
			id: idOf(what, { from: v.from }),
			name,
			kind: "gift",
			from: v.from,
			...v.until ? { until: v.until } : { ends: "this" },
			how: "Waits in the game's mail.",
			gives: giftsIn(G$5, gives),
			sure: "exact"
		}));
	}
	for (const e of entries(part(/new headhunting/))) {
		const { named, ...when } = span(fieldOf(e, /^availability/), v), up = [...(fieldOf(e, /details$/).join(" ").split(/\. /)[0] ?? "").matchAll(/6★ (?:operator|weapon) \[(.+?)\]/g)].map((m) => m[1].replace(/ \([^)]*\)$/, ""));
		const own = all.find((n) => n !== notes && (n.header + n.title).includes(`[${e.name}]`))?.data?.html ?? "", at = own.search(new RegExp(`▼[^<]*\\[${e.name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\]`));
		if (up.length) found.push(tidy({
			id: idOf(e.name, {
				...when,
				named
			}),
			name: e.name,
			kind: "banner",
			...when,
			up,
			how: when.until || when.ends ? void 0 : short(fieldOf(e, /^availability/)),
			picture: pictureIn(own.slice(Math.max(0, at))),
			sure: "exact"
		}));
	}
	const by = /* @__PURE__ */ new Map();
	for (const e of [...entries(part(/^new events/)), ...entries(part(/gameplay updates/))]) {
		const when = current(mine(fieldOf(e, /^(?:event time|season update|availability|update time)/)), now), { named, ...runs } = span(when, v), details = fieldOf(e, /^(?:event details|update notes)/), said = details.join(" ");
		if (!when.length) continue;
		const season = /season update/.test([...e.fields.keys()].join()), name = season ? e.under : e.name;
		by.set(slug(season ? `${name} ${e.name}` : name), tidy({
			id: idOf(season ? `${name} ${e.name}` : name, {
				...runs,
				named
			}),
			name,
			kind: season ? "challenge" : kindOf$1(name, `${e.kind}. ${said}`),
			...runs,
			...!runs.until && !runs.ends && { stays: true },
			how: short(season ? [`${e.name}.`, ...details] : details),
			gives: agree(giftsIn(G$5, said, true), joins(said)),
			sure: "exact"
		}));
	}
	for (const n of all) {
		const html = n.data?.html ?? "", lines = rows(html);
		if (n === notes || n.tab === "news" || !html || /calendar|headhunting|known issues|patch notes|bundles|policy|fair play/i.test(n.title)) continue;
		const p = pieces(lines, /^▼\/\/ ?(.+)$/), post = lines.find((l) => /distribution period:/i.test(l)), guide = /^new version guide/i.test(n.title);
		const when = current(mine(post ? [post] : guide ? lines.filter((l) => /period:/i.test(l)) : under(p, /^(?:event time|(?:season )?availability|time available)/)), now);
		if (guide && (n.startAt ?? 0) * 1e3 < order(v.from)) continue;
		const { named, ...runs } = span(when, v), told = [...under(p, /rewards/), ...under(p, /details/)].join(" "), all_ = lines.join(" ");
		const inside = /\[(.+?)\]/.exec(n.header)?.[1], pass = /^protocol pass/i.test(n.title), name = guide ? `New Version Guide: ${inside}` : pass && inside ? inside : nameOf(n.title.replace(/ now available$/i, ""));
		const key = slug(name), names = [name, n.header.split(" - ")[0]].map(slug), same = [...by.keys()].find((k) => names.includes(k)) ?? [...by.keys()].find((k) => k.length > 8 && names.some((x) => x.length > 8 && (k.startsWith(x) || x.startsWith(k)))), had = same ? by.get(same) : void 0;
		if (!had && !when.length) continue;
		const details = under(p, /^(?:event|gameplay|season update|protocol pass) details/), sort = pass ? "pass" : post ? "gift" : guide ? "web" : void 0;
		const fresh = tidy({
			...had,
			id: had?.id ?? idOf(name, {
				...runs,
				named
			}),
			name: had?.name ?? name,
			kind: sort ?? had?.kind ?? kindOf$1(name, `${n.header}. ${all_}`),
			...had?.from ? {} : runs,
			...!had && /is a permanent/i.test(all_) && { stays: true },
			how: post ? "Waits in the game's mail." : had?.kind === "challenge" ? had.how : short(details.length ? details : guide ? under(p, /claiming instructions/) : p.get("")) ?? had?.how,
			needs: short(under(p, /^(?:participation|reward requirements)/), 200),
			picture: pictureIn(html),
			link: linkIn(html),
			...!pass && { gives: agree(giftsIn(G$5, post || guide ? all_ : told, !post && !guide), joins(told), had?.gives, mentioned(G$5, all_)) },
			sure: "exact"
		});
		by.set(same ?? key, fresh);
	}
	for (const n of all) if (n.tab === "news" && /oroberyl/i.test(n.title) && n.data?.url) {
		const name = nameOf(n.title.replace(/^\[Oroberyl Rewards?\] | now open$/gi, "")), from = n.startAt ? everywhere(n.startAt * 1e3) : void 0, to = /redirectUrl=([^&]+)/.exec(n.data.link ?? "")?.[1], link = to ? decodeURIComponent(to) : void 0;
		found.push(tidy({
			id: idOf(name, { from }),
			name,
			kind: "web",
			from,
			how: /discord/i.test(n.data.link ?? "") ? "On the game's Discord." : "On SKPORT, the game's community.",
			gives: mentioned(G$5, `obtain ${n.title}`),
			picture: n.data.url,
			link: link?.startsWith("https://www.skport.com/") ? link : void 0,
			sure: "exact"
		}));
	}
	for (const f of by.values()) {
		f.gives = f.gives?.map(short_);
		const t = tables.get(slug(f.name)) ?? tables.get(`${slug(f.name)}-sign-in`);
		if (!t || f.kind === "pass" || f.kind === "challenge") continue;
		f.gives = agree(f.gives, t.gives);
		if (t.parts?.length || t.steps) f.tasks = t.id;
	}
	return [...found, ...by.values()].map(tidy).filter(running(now));
}
var source$5 = {
	id: "events-endfield",
	game: G$5,
	from: FROM$6,
	everyHours: 3,
	rank: 20,
	read: async (ask, now) => ({ happenings: await read$5(ask, now) })
};
// server/hoyo-board.ts
/** The whole board: what hangs there, each with its text. */
async function notes(ask, list, texts) {
	const [all, said] = await Promise.all([list, texts].map(async (u) => JSON.parse(await ask(u)).data));
	if (!all?.list?.length || !said?.list?.length) throw new Error("The game's notice board is empty.");
	const text = new Map([...said.list, ...said.pic_list ?? []].map((t) => [t.ann_id, t.content ?? ""]));
	return [...all.list, ...(all.pic_list ?? []).flatMap((p) => p.type_list ?? [])].flatMap((g) => g.list ?? []).map((a) => {
		const html = text.get(a.ann_id) ?? "", picture = a.banner || pictureIn(html);
		return {
			title: line(a.title),
			short: line(a.subtitle ?? ""),
			label: a.type_label ?? "",
			...picture?.startsWith("https://") && { picture },
			until: a.end_time ?? "",
			lines: rows(html),
			html
		};
	});
}
var HOURS = {
	three: 3,
	four: 4,
	five: 5,
	six: 6
};
/** Which version the big notice after an update speaks about, when that update was over and when the next one begins. */
function versionIn(note, until) {
	const name = /version (\d+\.\d+)/i.exec(note.title)?.[1], text = note.lines.slice(0, 40).join("\n");
	const began = momentsIn(/(?:begins?|update start time|update time)\b[^]{0,80}/i.exec(text)?.[0] ?? "")[0], took = /(?:take|approximately|about) (?:about |approximately )?(\w+) hours/i.exec(text)?.[1];
	const ends = until ?? momentsIn(/(?:\buntil\b|ending on)[^.\n]{0,60}/i.exec(text.replace(/claimed until[^.]*\./gi, ""))?.[0] ?? "")[0];
	return tidy({
		name,
		from: began && everywhere(Date.parse(began) + (HOURS[took ?? ""] ?? (Number(took) || 5)) * 36e5),
		until: ends
	});
}
/** What waits in the mail after an update, each with the day it goes away. */
function mailIn(game, note, v) {
	const top = note.lines.slice(0, 20), gifts = [], days = [];
	top.forEach((l, i) => {
		const gives = giftsIn(game, l), label = /^(?!compensation)([^:]*compensation)/i.exec(l)?.[1] ?? top[i - 1]?.replace(/^\W+/, "");
		if (gives.length && /compensation/i.test(l)) gifts.push({
			name: label ?? "Compensation",
			gives
		});
		else if (/claim/i.test(l) && (/end of version/i.test(l) || momentsIn(l).length)) days.push(momentsIn(l)[0] ?? v.until);
	});
	return gifts.map((g, i) => {
		const name = `Version ${v.name}: ${g.name}`;
		return tidy({
			id: idOf(name, {}),
			name,
			kind: "gift",
			from: v.from,
			until: days[i],
			how: "Waits in the game's mail.",
			gives: g.gives,
			version: v.name,
			sure: "exact"
		});
	});
}
/** Without it the events only lack some of their amounts, so nothing stops if it is down. */
async function calendar(ask, name) {
	try {
		return JSON.parse(await ask(`https://api.ennead.cc/mihoyo/${name}/calendar`));
	} catch {
		return {};
	}
}
/** At these times of day something begins or ends on each game server by its own clock. Everything else is one moment for everybody. */
var USUAL = /* @__PURE__ */ new Set([
	"04:00",
	"10:00",
	"12:00",
	"18:00",
	"03:59",
	"11:59",
	"14:59",
	"17:59"
]);
/** The calendar counts in seconds, for the server of the person who asked. Seasons begin at four in the morning there, which tells whose clock it is. */
function clockOf(c) {
	const starts = (c.challenges ?? []).flatMap((x) => x.start_time ? [x.start_time] : []);
	const fits = (ahead) => starts.filter((s) => (s / 3600 + ahead) % 24 === 4).length, ahead = [
		8,
		1,
		-5
	].reduce((a, b) => fits(b) > fits(a) ? b : a);
	return (seconds) => {
		if (!seconds) return void 0;
		const there = (/* @__PURE__ */ new Date((seconds + ahead * 3600) * 1e3)).toISOString().slice(0, 16);
		return USUAL.has(there.slice(11)) ? there : everywhere(seconds * 1e3);
	};
}
/** The calendar's own pictures lie at the games' fan wikis. */
var pictureOf = (x) => x?.image_url?.startsWith("https://static.wikia.nocookie.net/") ? x.image_url : void 0;
/** What the calendar says something gives. An amount of 0 means that it doesn't say. */
var gifts = (game, x) => [...x.polychrome ? [gift(game, "Polychrome", x.polychrome)] : [], ...[...x.special_reward ? [x.special_reward] : [], ...x.rewards ?? []].flatMap((g) => g.name ? [gift(game, g.name, Number(g.amount) || 0)] : [])];
/** Who stands on a banner of the calendar: the rare ones, and who else comes more often. Its names for Zenless's W-Engines aren't the game's own, so they are left out. */
function onBanner(b) {
	const all = [
		...b.characters ?? [],
		...b.agents ?? [],
		...b.weapons ?? [],
		...b.light_cones ?? []
	].filter((x) => x.name);
	const rare = (x) => String(x.rarity) === "5" || x.rarity === "S";
	return {
		up: all.filter(rare).map((x) => x.name),
		also: all.filter((x) => !rare(x)).map((x) => x.name)
	};
}
// server/sources/events-genshin.ts
var events_genshin_exports = /* @__PURE__ */ __exportAll({
	default: () => source$4,
	read: () => read$4
});
var BOARD$2 = "https://sg-hk4e-api.hoyoverse.com/common/hk4e_global/announcement/api/getAnnList", TEXTS$2 = "https://sg-hk4e-api-static.hoyoverse.com/common/hk4e_global/announcement/api/getAnnContent";
var WHO$2 = "?game=hk4e&game_biz=hk4e_global&bundle_id=hk4e_global&region=os_euro&lang=en&platform=pc&level=60&uid=100000000";
var FROM$5 = board("Genshin Impact's notice board", `${BOARD$2}${WHO$2}`), G$4 = "genshin";
/** "“Clamor Within” Nicole (Pyro)" is Nicole. */
var who$1 = (l) => l.replace(/^["“][^"”]+["”] /, "").replace(/ \([^)]*\)$/, "");
function banner(n, v) {
	const at = n.lines.findIndex((l) => /^(?:event wish duration)/i.test(l)), stop = n.lines.findIndex((l, i) => i > at && l.startsWith("●"));
	if (at < 0 || stop < 0) return void 0;
	const head = n.lines.slice(at + 1, stop), last = head.findLastIndex((l) => momentsIn(l).length), { named, ...when } = span([head.slice(0, last + 1).join(" ")], v);
	const names = head.slice(last + 1).map(who$1), rare = n.lines[stop], up = names.filter((x) => rare.includes(x)), name = nameOf(n.short.replace(/^Event Wish /, ""));
	return tidy({
		id: idOf(name, {
			...when,
			named
		}),
		name,
		kind: "banner",
		...when,
		up,
		also: names.filter((x) => !up.includes(x)),
		picture: n.picture,
		version: v.name,
		sure: "exact"
	});
}
async function read$4(ask, now) {
	const [all, cal, tables] = await Promise.all([
		notes(ask, FROM$5.url, TEXTS$2 + WHO$2),
		calendar(ask, "genshin"),
		tablesOf(ask, G$4)
	]);
	const news = all.find((n) => /^version [\d.]+ .*update details/i.test(n.title));
	if (!news) throw new Error("The notice about the running version is missing.");
	const v = versionIn(news, momentsIn(`${news.until} (UTC+8)`)[0]), clock = clockOf(cal), known = new Map((cal.events ?? []).map((e) => [slug(e.name), e]));
	const found = [...mailIn(G$4, news, v)];
	for (const n of all) {
		if (n === news || !n.lines.length) continue;
		if (/^event wish/i.test(n.short)) {
			const b = banner(n, v);
			if (b) found.push(b);
			continue;
		}
		const p = pieces(n.lines, /^〓(.+?)〓(.*)$/), time = under(p, /duration|survey period|quest start time/), text = n.lines.join(" ");
		const survey = /survey/i.test(n.title);
		if (!time.length || n.label === "Game" && !survey) continue;
		const name = nameOf(survey ? n.title : /^"Genius Invokation TCG" (.+)$/.exec(n.title)?.[1] ?? n.short.replace(/ Is Now Open!$/i, "")), { named, ...when } = span(time, v), e = known.get(slug(name)), t = tables.get(slug(name));
		known.delete(slug(name));
		const kind = survey ? "web" : name === "Stygian Onslaught" ? "challenge" : /battle pass/i.test(text) && /gnostic/i.test(text) ? "pass" : /^wonderland treasures/i.test(name) ? "shop" : kindOf$1(name, text);
		const said = [
			...p.get("") ?? [],
			...under(p, /reward/),
			...under(p, /details/)
		].filter((l) => /receive|obtain|reward|claim|×/i.test(l) && !/purchas|price|cost/i.test(l)).join(" ");
		found.push(tidy({
			id: idOf(name, {
				...when,
				named
			}),
			name,
			kind,
			...when,
			picture: n.picture,
			link: kind === "web" ? linkIn(n.html) : void 0,
			version: v.name,
			sure: "exact",
			how: short(under(p, /details|description/).length ? under(p, /details|description/) : p.get("")),
			needs: short(under(p, /eligibility|criteria/), 200),
			gives: kind === "pass" || kind === "shop" ? void 0 : agree(giftsIn(G$4, said), joins(text), e && gifts(G$4, e), e?.rewards?.length ? t?.gives?.filter((g) => e.rewards.some((r) => r.name === g.name)) : t?.gives, mentioned(G$4, said)),
			tasks: t?.parts?.length || t?.steps ? t.id : void 0
		}));
	}
	for (const e of known.values()) {
		const from = clock(e.start_time), name = nameOf(e.name), t = tables.get(slug(name));
		if (from) found.push(tidy({
			id: idOf(name, { from }),
			name,
			kind: "event",
			from,
			until: clock(e.end_time),
			how: short([e.description?.replace(/\\n/g, " ") ?? ""]),
			picture: pictureOf(e),
			gives: agree(gifts(G$4, e), t?.gives),
			tasks: t?.parts?.length || t?.steps ? t.id : void 0,
			version: v.name,
			sure: "exact"
		}));
	}
	for (const c of cal.challenges ?? []) {
		const from = clock(c.start_time), name = c.type_name === "ActTypeTower" ? "Spiral Abyss" : c.name;
		if (from) found.push(tidy({
			id: idOf(name, { from }),
			name,
			kind: "challenge",
			from,
			until: clock(c.end_time),
			how: name === c.name ? void 0 : c.name,
			gives: agree(gifts(G$4, c)),
			version: v.name,
			sure: "exact"
		}));
	}
	const banners = found.filter((f) => f.kind === "banner");
	for (const b of cal.banners ?? []) {
		const { up, also } = onBanner(b);
		if (up.length && b.start_time && !banners.some((f) => up.every((x) => f.up?.includes(x)))) found.push(tidy({
			id: idOf(up.join(" "), { from: everywhere(b.start_time * 1e3) }),
			name: up.join(", "),
			kind: "banner",
			from: clock(b.start_time),
			until: clock(b.end_time),
			up,
			also,
			version: b.version,
			sure: "exact"
		}));
	}
	return found.filter(running(now));
}
var source$4 = {
	id: "events-genshin",
	game: G$4,
	from: FROM$5,
	everyHours: 3,
	rank: 20,
	read: async (ask, now) => ({ happenings: await read$4(ask, now) })
};
// server/sources/events-silver-palace.ts
var events_silver_palace_exports = /* @__PURE__ */ __exportAll({
	default: () => source$3,
	read: () => read$3
});
var DATA$2 = "https://raw.githubusercontent.com/ken-zy/silver-palace-launch-data/main/data", G$3 = "silver-palace";
var FROM$4 = {
	...board("Silver Palace Lab", "https://silverpalacelab.com/events/"),
	licence: "MIT"
};
var at$1 = (t) => t && Number.isFinite(Date.parse(t)) ? everywhere(Math.ceil(Date.parse(t) / 6e4) * 6e4) : void 0;
async function read$3(ask, now) {
	const version = async () => JSON.parse(await ask(`${DATA$2}/events-calendar-1.0.json`));
	const [list, tables] = await Promise.all([version(), tablesOf(ask, G$3)]);
	if (!list.events?.length) throw new Error("The list of Silver Palace's events is empty.");
	return list.events.flatMap((e) => {
		const full = e.names?.en, { starts = e.starts, ends = e.ends } = e.claim_window ?? {}, until = at$1(ends) ?? e.ends_server_time?.slice(0, 16), from = at$1(starts);
		if (!full || !until) return [];
		const [, name = full, inside] = /^(.*?) \(([^)]*)\)$/.exec(full) ?? [], banner = /^banner-/.test(e.id), t = tables.get(slug(name));
		return [tidy({
			id: idOf(name, { from }),
			name,
			kind: banner ? "banner" : /pass|warrant/i.test(e.id) ? "pass" : /web/i.test(e.id) ? "web" : "event",
			from,
			until,
			how: e.claim_window?.note ?? e.f2p_note,
			up: banner && inside ? [inside] : void 0,
			gives: giftsIn(G$3, e.reward_summary ?? "").length ? giftsIn(G$3, e.reward_summary) : t?.gives,
			tasks: t?.parts?.length || t?.steps ? t.id : void 0,
			version: list.version,
			sure: "exact"
		})];
	}).sort((a, b) => order(a.until) - order(b.until)).filter(running(now));
}
var source$3 = {
	id: "events-silver-palace",
	game: G$3,
	from: FROM$4,
	everyHours: 12,
	rank: 20,
	read: async (ask, now) => ({ happenings: await read$3(ask, now) })
};
// server/sources/events-star-rail.ts
var events_star_rail_exports = /* @__PURE__ */ __exportAll({
	default: () => source$2,
	read: () => read$2
});
var BOARD$1 = "https://sg-hkrpg-api.hoyoverse.com/common/hkrpg_global/announcement/api/getAnnList", TEXTS$1 = "https://sg-hkrpg-api-static.hoyoverse.com/common/hkrpg_global/announcement/api/getAnnContent";
var WHO$1 = "?game=hkrpg&game_biz=hkrpg_global&bundle_id=hkrpg_global&region=prod_official_eur&lang=en&platform=pc&level=60&uid=100000000";
var FROM$3 = board("Star Rail's notice board", `${BOARD$1}${WHO$1}`), G$2 = "star-rail";
/** The names of the modes in the calendar. */
var MODES = {
	ChallengeTypeBoss: "Apocalyptic Shadow",
	ChallengeTypeStory: "Pure Fiction",
	ChallengeTypeChasm: "Memory of Chaos",
	ChallengeTypePeak: "Anomaly Arbitration"
};
/** "Ellen (Destruction: Ice)" is Ellen. */
var who = (l) => l.replace(/ \([^)]*\)$/, "");
/** The warps of a notice. Each begins with a sentence about it, and a small table follows: when, who, and who else. */
function warps(lines, picture, v) {
	return lines.flatMap((l, i) => {
		const name = /^During the "(.+?)" (?:Character|Light Cone)/.exec(l)?.[1], at = lines.findIndex((x, n) => n > i && n < i + 8 && momentsIn(x).length);
		if (!name || at < 0) return [];
		const { named, ...when } = span([lines[at]], v), names = [];
		for (let n = at + 1; n < lines.length && / \([^)]+\)$/.test(lines[n]); n++) names.push(who(lines[n]));
		const rare = l.split(/4-star/)[0], up = names.filter((x) => rare.includes(x));
		return up.length ? [tidy({
			id: idOf(name, {
				...when,
				named
			}),
			name: name.replace(/^Brilliant Fixation: /, ""),
			kind: "banner",
			...when,
			up,
			also: names.filter((x) => !up.includes(x)),
			picture,
			version: v.name,
			sure: "exact"
		})] : [];
	});
}
async function read$2(ask, now) {
	const [all, cal, tables] = await Promise.all([
		notes(ask, FROM$3.url, TEXTS$1 + WHO$1),
		calendar(ask, "starrail"),
		tablesOf(ask, G$2)
	]);
	const news = all.find((n) => /^version [\d.]+ .*update details/i.test(n.title));
	if (!news) throw new Error("The notice about the running version is missing.");
	const v = versionIn(news), clock = clockOf(cal), known = new Map((cal.events ?? []).map((e) => [slug(e.name), e]));
	const found = [...mailIn(G$2, news, v)];
	const from = news.lines.findIndex((l) => /^\d+\. New Events/i.test(l)), to = news.lines.findIndex((l, i) => i > from && /^\d+\. \D/.test(l));
	const blocks = [];
	for (const l of from < 0 ? [] : news.lines.slice(from + 1, to < 0 ? void 0 : to)) /^■/.test(l) ? blocks.push([l]) : blocks.at(-1)?.push(l);
	for (const [head, ...lines] of blocks) {
		const field = (is) => lines.filter((l) => is.test(l)).map((l) => l.replace(/^[^:]+: ?/, ""));
		const name = nameOf(head.replace(/^■ ?/, "")), { named, ...when } = span(field(/^event period/i), v), text = lines.join(" ");
		const names = [name, ...[...text.matchAll(/"([^"]+?)[.,]?"/g)].map((m) => m[1])].map(slug), e = names.map((x) => known.get(x)).find(Boolean), t = names.map((x) => tables.get(x)).find(Boolean);
		if (e) known.delete(slug(e.name));
		const about = lines.filter((l) => !/^(?:event period|requirement)/i.test(l));
		const own = all.find((n) => n !== news && n.picture && (n.title + n.lines.slice(0, 40).join(" ")).includes(name)), picture = own?.picture, kind = kindOf$1(name, text);
		found.push(tidy({
			id: idOf(name, {
				...when,
				named
			}),
			name,
			kind,
			...when,
			how: short(about),
			needs: short(field(/^requirement/i), 200),
			picture: picture ?? pictureOf(e),
			link: kind === "web" && own ? linkIn(own.html) : void 0,
			version: v.name,
			sure: "exact",
			gives: agree(giftsIn(G$2, about.join(" ")), e && gifts(G$2, e), t?.gives, mentioned(G$2, text)),
			tasks: t?.parts?.length || t?.steps ? t.id : void 0
		}));
	}
	const season = new RegExp(`^(${Object.values(MODES).join("|")}): (.+)$`);
	news.lines.forEach((l, i) => {
		const [, mode, called] = season.exec(l) ?? [], when = mode && news.lines[i + 1] ? span([news.lines[i + 1]], v) : void 0;
		if (mode && when?.from && when.until) found.push({
			id: idOf(mode, when),
			name: mode,
			kind: "challenge",
			from: when.from,
			until: when.until,
			how: called,
			sure: "exact"
		});
	});
	for (const c of cal.challenges ?? []) {
		const mode = MODES[c.type_name ?? ""], begins = clock(c.start_time);
		if (!mode || !begins) continue;
		const had = found.find((f) => f.id === idOf(mode, { from: begins })), gives = agree(gifts(G$2, c));
		if (had) had.gives = gives;
		else found.push(tidy({
			id: idOf(mode, { from: begins }),
			name: mode,
			kind: "challenge",
			from: begins,
			until: clock(c.end_time),
			how: c.name,
			gives,
			sure: "exact"
		}));
	}
	for (const n of all) if (/event warp|warp details/i.test(n.title)) found.push(...warps(n.lines, n.picture, v));
	else if (/survey/i.test(n.title)) found.push(tidy({
		id: "survey",
		name: "Player survey",
		kind: "web",
		stays: true,
		how: "Answer a few questions about the game.",
		gives: giftsIn(G$2, n.title),
		picture: n.picture,
		sure: "exact"
	}));
	else if (/"nameless honor"/i.test(n.title)) {
		const at = n.lines.findIndex((l) => /^start date|^event period/i.test(l)), { named, ...when } = span(n.lines.slice(at + 1, at + 2), v), needs = n.lines.findIndex((l) => /^participation requirement/i.test(l));
		found.push(tidy({
			id: idOf("Nameless Honor", {
				...when,
				named
			}),
			name: "Nameless Honor",
			kind: "pass",
			...when,
			how: short(n.lines.slice(0, at), 280),
			needs: needs < 0 ? void 0 : short([n.lines[needs + 1]], 200),
			picture: n.picture,
			version: v.name,
			sure: "exact"
		}));
	}
	const banners = found.filter((f) => f.kind === "banner");
	for (const b of cal.banners ?? []) {
		const { up, also } = onBanner(b), begins = clock(b.start_time), rest = up.filter((x) => !banners.some((f) => f.up?.includes(x)));
		if (rest.length && begins) found.push(tidy({
			id: idOf(rest.join(" "), { from: begins }),
			name: rest.join(", "),
			kind: "banner",
			from: begins,
			until: clock(b.end_time),
			up: rest,
			also,
			version: b.version,
			sure: "exact"
		}));
	}
	for (const e of known.values()) {
		const begins = clock(e.start_time), name = nameOf(e.name), t = tables.get(slug(name));
		if (begins) found.push(tidy({
			id: idOf(name, { from: begins }),
			name,
			kind: "event",
			from: begins,
			until: clock(e.end_time),
			how: short([e.description ?? ""]),
			picture: pictureOf(e),
			gives: agree(gifts(G$2, e), t?.gives),
			tasks: t?.parts?.length || t?.steps ? t.id : void 0,
			version: v.name,
			sure: "exact"
		}));
	}
	return found.filter(running(now));
}
var source$2 = {
	id: "events-star-rail",
	game: G$2,
	from: FROM$3,
	everyHours: 3,
	rank: 20,
	read: async (ask, now) => ({ happenings: await read$2(ask, now) })
};
// server/sources/events-wuthering-waves.ts
var events_wuthering_waves_exports = /* @__PURE__ */ __exportAll({
	default: () => source$1,
	read: () => read$1
});
var LIST = "https://aki-gm-resources-back.aki-game.net/gamenotice/G153/6eb2a235b30d05efd77bedb5cf60999e/notice.json";
var NEWS = "https://hw-media-cdn-mingchao.kurogame.com/akiwebsite/website2.0/json/G152/en";
var FROM$2 = board("Wuthering Waves' notice board", LIST), G$1 = "wuthering-waves";
/** Notices that aren't about anything to do. */
var SKIP = /patch notes|known issue|policy|community information|bundle|limited-time offer|outfit|top-?up|system version|fix schedule|pioneer experience|download|maintenance/i;
var HEADING$1 = /^✦([^✦:]+)✦(.*)$/;
/** "[Name] Kind of Event", "The "Name" web event is live now!" */
function called(title) {
	const t = title.replace(/\s+/g, " ").trim(), [, name, kind] = /^\[(.+?)\] ?(.*)$/.exec(t) ?? /^(?:The )?["“](.+?)["”] (.+)$/.exec(t) ?? [];
	return name ? {
		name,
		kind
	} : {
		name: nameOf(t.replace(/^Wuthering Waves /, "").replace(/ (?:is )?(?:now )?live(?: now)?!?$/i, "")),
		kind: ""
	};
}
var sortOf = (name, kind, text) => /endstate matrix|challenge cycle/i.test(`${name} ${kind}`) ? "challenge" : /login event/i.test(kind) ? "login" : /content submission/i.test(name) ? "web" : kindOf$1(name, `${kind}. ${text}`);
/** The events as the patch notes list them: "[Name] Kind", a few words, and when. */
function announced(lines, v) {
	const found = [];
	let at;
	const done = () => {
		if (!at) return;
		const when = at.lines.filter((l) => /^✦Duration/i.test(l)).map((l) => l.replace(/^✦[^:]+: ?/, "")), { named, ...runs } = span(when, v), about = at.lines.filter((l) => !/^✦/.test(l));
		if (when.length) found.push(tidy({
			id: idOf(at.name, {
				...runs,
				named
			}),
			name: at.name,
			kind: sortOf(at.name, at.kind, about.join(" ")),
			...runs,
			how: short(about),
			version: v.name,
			sure: "exact"
		}));
	};
	for (const l of lines) {
		const [, name, kind] = /^\[(.+?)\] (.*event.*)$/i.exec(l) ?? [];
		if (name) {
			done();
			at = {
				name,
				kind,
				lines: []
			};
		} else at?.lines.push(l);
	}
	done();
	return found;
}
/** What waits in the mail after the update. */
var mail = (lines, v) => lines.slice(0, 12).flatMap((l) => {
	const [, what, gives] = /^✦([\w ]*Compensation):? (.*[×x]\d.*)$/.exec(l) ?? [], name = `Version ${v.name}: ${what}`;
	return what ? [{
		id: idOf(name, {}),
		name,
		kind: "gift",
		from: v.from,
		until: v.until,
		how: "Waits in the game's mail.",
		gives: giftsIn(G$1, gives),
		version: v.name,
		sure: "exact"
	}] : [];
});
var people = (list) => list.split(/,? and |, /).map((x) => x.trim()).filter(Boolean);
/** The banners of a phase as the website tells them, each with the picture below it. */
function convenes(html, v) {
	const lines = rows(html.replace(/<img[^>]+src="(https:[^"]+)"[^>]*>/g, "<br>§$1<br>")), heads = lines.flatMap((l, i) => /^\[.+\] Featured \w+ Convene$/.test(l) ? [i] : []);
	return heads.flatMap((i, k) => {
		const mine = lines.slice(i + 1, heads[k + 1]), name = nameOf(lines[i].replace(/ Featured \w+ Convene$/, "")), when = span(under(pieces(mine, HEADING$1), /duration/), v);
		const [, up, also] = /5-Star \w+: (.+?), 4-Star \w+: (.+?) receive/.exec(mine.join(" ")) ?? [], { named, ...runs } = when;
		return up ? [tidy({
			id: idOf(name, when),
			name,
			kind: "banner",
			...runs,
			up: people(up),
			also: people(also),
			picture: mine.find((l) => l.startsWith("§"))?.slice(1),
			version: v.name,
			sure: "exact"
		})] : [];
	});
}
/** Without the website only the banners are missing. */
async function banners(ask, news, v) {
	const found = [];
	try {
		const phases = JSON.parse(await ask(`${NEWS}/ArticleMenu.json`)).filter((a) => a.articleTitle.startsWith(`[Version ${v.name} Featured`));
		for (const t of await Promise.all(phases.map((a) => ask(`${NEWS}/article/${a.articleId}.json`)))) found.push(...convenes(JSON.parse(t).articleContent, v));
	} catch {
		return found;
	}
	const ends = found.map((f) => f.until).filter((x) => x !== void 0).sort((a, b) => order(a) - order(b)).at(-1);
	news.forEach((l, i) => {
		const who = /^5-Star (?:Resonator|Weapon): (.+?) \(/.exec(l)?.[1], name = /^※Obtainable through the \[(.+?)\]/.exec(news.slice(i + 1, i + 6).find((x) => /^※Obtainable/.test(x)) ?? "")?.[1];
		if (!who || !name || !ends || found.some((f) => f.up?.includes(who))) return;
		const from = new Date(order(ends) + 6e4).toISOString().slice(0, 16) + (ends.endsWith("Z") ? ":00Z" : "");
		found.push(tidy({
			id: idOf(name, { from }),
			name,
			kind: "banner",
			from,
			ends: v.name,
			up: [who],
			version: v.name,
			sure: "estimated"
		}));
	});
	return found;
}
async function read$1(ask, now) {
	const all = JSON.parse(await ask(LIST)), sheets = [...all.game ?? [], ...all.activity ?? []].filter((s) => s.startTimeMs <= now);
	const textOf = async (s) => JSON.parse(await ask(`${s.contentPrefix[0]}en.json`));
	const notes = sheets.find((s) => /^patch notes for version/i.test(s.tabTitle.en ?? ""));
	if (!notes) throw new Error("The patch notes of the running version are missing.");
	const news = rows((await textOf(notes)).textContent ?? ""), began = momentsIn(news.find((l) => /^✦Maintenance Time/i.test(l)) ?? "").at(-1);
	const v = tidy({
		name: /version ([\d.]+\d)/i.exec(notes.tabTitle.en)?.[1],
		from: began,
		until: everywhere(Math.ceil(notes.endTimeMs / 6e4) * 6e4)
	});
	const [tables, who, ...texts] = await Promise.all([
		tablesOf(ask, G$1),
		banners(ask, news, v),
		...sheets.filter((s) => s !== notes && !SKIP.test(s.tabTitle.en ?? "")).map(async (s) => ({
			s,
			t: await textOf(s)
		}))
	]);
	const by = /* @__PURE__ */ new Map();
	for (const f of announced(under(pieces(news, HEADING$1), /new events/), v)) by.set(slug(f.name), f);
	for (const { s, t } of texts) {
		const { name, kind } = called(s.tabTitle.en), lines = rows(t.textContent ?? ""), p = pieces(lines, HEADING$1), text = lines.join(" "), post = /in-game mail/i.test(p.get("").join(" "));
		const duration = under(p, /duration/), { named, ...when } = duration.length ? span(duration, v) : post ? {
			from: v.from,
			until: v.until,
			named: v.name
		} : tidy({
			from: void 0,
			until: momentsIn(lines.find((l) => /deadline/i.test(l)) ?? "")[0],
			named: v.name
		});
		if (!when.from && !when.until && !("stays" in when)) continue;
		const sort = post ? "gift" : sortOf(name, kind, text), rules = [...under(p, /rules|details|instructions|permanent event/)], had = by.get(slug(name));
		const told = under(p, /rewards/), once = told.findIndex((l) => /^●.*cycle rewards/i.test(l)), { gives, parts } = inParts(G$1, once < 0 ? told : told.slice(0, once));
		by.set(slug(name), tidy({
			...had,
			id: had?.id ?? idOf(name, {
				...when,
				named
			}),
			name,
			kind: sort,
			...when,
			how: post ? "Waits in the game's mail." : short(rules.length ? rules : p.get("")) ?? had?.how,
			needs: short(under(p, /eligibility/), 200),
			picture: t.banner,
			...sort !== "pass" && {
				gives: gives ?? agree(giftsIn(G$1, text), mentioned(G$1, text)),
				parts
			},
			link: linkIn(t.textContent ?? ""),
			version: v.name,
			sure: "exact"
		}));
	}
	for (const f of by.values()) {
		const t = tables.get(slug(f.name));
		if (!t || f.kind === "pass") continue;
		f.gives = agree(f.gives, (f.stays && !f.id.endsWith(slug(v.name)) ? void 0 : t.parts?.find((p) => p.name === "While the event is new")?.gives) ?? t.gives);
		if (t.parts?.length || t.steps) f.tasks = t.id;
	}
	return [
		...mail(news, v),
		...who,
		...by.values()
	].map(tidy).filter(running(now));
}
var source$1 = {
	id: "events-wuthering-waves",
	game: G$1,
	from: FROM$2,
	everyHours: 3,
	rank: 20,
	read: async (ask, now) => ({ happenings: await read$1(ask, now) })
};
// server/sources/events-zenless.ts
var events_zenless_exports = /* @__PURE__ */ __exportAll({
	default: () => source,
	read: () => read
});
var BOARD = "https://sg-announcement-api.hoyoverse.com/common/nap_global/announcement/api/getAnnList", TEXTS = "https://sg-announcement-static.hoyoverse.com/common/nap_global/announcement/api/getAnnContent";
var WHO = "?game=nap&game_biz=nap_global&bundle_id=nap_global&region=prod_gf_eu&lang=en&platform=pc&level=60&uid=100000000";
var FROM$1 = board("Zenless Zone Zero's notice board", `${BOARD}${WHO}`), G = "zenless";
var WIKI = "https://zenless-zone-zero.fandom.com/api.php?action=query&prop=revisions&rvprop=content&rvslots=main&format=json&formatversion=2&redirects=1&titles=";
var HEADING = /^(event duration|requirements|event rewards|event details|gameplay details|permanent event details|availability|\[survey duration\]|\[survey completion reward\])$()/i;
/** Which things an event gives, by the wiki's page about it: {{Card List|Polychrome; Boopon; Denny}}. */
async function cards(ask, names) {
	try {
		const got = JSON.parse(await ask(WIKI + encodeURIComponent(names.map((n) => n.replace(/[[\]{}|#<>]/g, "")).join("|"))));
		return new Map((got.query?.pages ?? []).map((p) => {
			const list = /\{\{Card List\|([^}]+)\}\}/.exec(p.revisions?.[0]?.slots?.main?.content ?? "")?.[1] ?? "";
			return [slug(p.title), list.split(";").map((x) => x.trim().replace(/^Title\*/, "").split(/[*~|]/)[0].trim()).filter((x) => x && x !== "Title")];
		}));
	} catch {
		return /* @__PURE__ */ new Map();
	}
}
async function read(ask, now) {
	const [all, cal] = await Promise.all([notes(ask, FROM$1.url, TEXTS + WHO), calendar(ask, "zenless")]);
	const news = all.find((n) => /^version [\d.]+ .*update (?:announcement|details)/i.test(n.title));
	if (!news) throw new Error("The notice about the running version is missing.");
	const v = versionIn(news), clock = clockOf(cal), known = new Map((cal.events ?? []).map((e) => [slug(e.name), e]));
	const found = [...mailIn(G, news, v)], events = /* @__PURE__ */ new Map();
	let part = "", block = [];
	const blocks = [];
	for (const l of news.lines) if (/^\d+\. [A-Z]/.test(l)) {
		part = l;
		block = [];
	} else if (/new events|new gameplay/i.test(part) && /^• [^.]{2,70}$/.test(l)) blocks.push(block = [l.slice(2)]);
	else block.push(l);
	for (const [head, ...lines] of blocks) {
		const time = lines.filter((l) => /^event duration:/i.test(l)).map((l) => l.replace(/^[^:]+: ?/, "")), name = nameOf(head), { named, ...when } = span(time, v), text = lines.join(" ");
		if (time.length) events.set(slug(name), tidy({
			id: idOf(name, {
				...when,
				named
			}),
			name,
			kind: kindOf$1(name, text),
			...when,
			how: short(lines.filter((l) => !/^(?:event duration|requirements):/i.test(l))),
			needs: short(lines.filter((l) => /^requirements:/i.test(l)).map((l) => l.replace(/^[^:]+: ?/, "")), 200),
			gives: agree(giftsIn(G, text), joins(text), mentioned(G, text)),
			version: v.name,
			sure: "exact"
		}));
	}
	for (const n of all) {
		if (n === news || !n.lines.length) continue;
		if (/limited-time channels/i.test(n.title)) {
			const heads = n.lines.flatMap((l, i) => / Signal Search Details$/.test(l) ? [i] : []), whole = n.lines.find((l) => /period is as follows/i.test(l));
			for (const [k, i] of heads.entries()) {
				const mine = n.lines.slice(i + 1, heads[k + 1] ?? i + 5), time = mine.find((l) => /^event duration/i.test(l)) ?? whole;
				const up = [...mine.filter((l) => /reception rate/i.test(l)).join(" ").matchAll(/S-Rank (?:Agent|W-Engine)s? (.+?) \(/g)].map((m) => m[1]), name = nameOf(n.lines[i].replace(/ Signal Search Details$/, ""));
				if (!time || !up.length) continue;
				const { named, ...when } = span([time], v);
				found.push(tidy({
					id: idOf(name, {
						...when,
						named
					}),
					name,
					kind: "banner",
					...when,
					up,
					picture: n.picture,
					version: v.name,
					sure: "exact"
				}));
			}
			continue;
		}
		const p = pieces(n.lines, HEADING), survey = /survey/i.test(n.title), pass = /city fund/i.test(n.title), time = under(p, /duration/);
		if (!time.length || !/event details|survey|city fund/i.test(n.title)) continue;
		const name = survey ? "Player survey" : pass ? "New Eridu City Fund" : nameOf(n.title.replace(/ Event Details$/i, "")), { named, ...when } = span(time.slice(0, 1), v), text = n.lines.join(" "), details = [...under(p, /^event details|gameplay details/)], had = events.get(slug(name));
		const kind = survey ? "web" : pass ? "pass" : /purchasing Monochromes/i.test(text) ? "shop" : kindOf$1(name, text);
		events.set(slug(name), tidy({
			...had,
			id: idOf(name, {
				...when,
				named
			}),
			name,
			kind,
			...when,
			how: survey ? "Answer a few questions about the game." : short(details.length ? details : p.get("")) ?? had?.how,
			needs: short(under(p, /requirements/), 200) ?? had?.needs,
			gives: kind === "pass" || kind === "shop" ? void 0 : agree(giftsIn(G, [...details, ...under(p, /completion reward/)].join(" ")), joins(details.join(" ")), had?.gives),
			picture: n.picture,
			link: kind === "web" ? linkIn(n.html) : void 0,
			version: v.name,
			sure: "exact"
		}));
	}
	const wiki = await cards(ask, [...events.values()].filter((e) => e.kind === "event" || e.kind === "login").map((e) => e.name));
	for (const [key, e] of events) {
		const c = known.get(key), things = e.kind === "pass" || e.kind === "shop" ? [] : wiki.get(key) ?? [];
		known.delete(key);
		found.push(tidy({
			...e,
			gives: agree(e.gives, c && gifts(G, c), things.map((t) => gift(G, t, 0))),
			picture: e.picture ?? pictureOf(c)
		}));
	}
	for (const e of known.values()) {
		const from = clock(e.start_time), name = nameOf(e.name);
		if (from) found.push(tidy({
			id: idOf(name, { from }),
			name,
			kind: "event",
			from,
			until: clock(e.end_time),
			gives: agree(gifts(G, e)),
			picture: pictureOf(e),
			version: v.name,
			sure: "exact"
		}));
	}
	for (const c of cal.challenges ?? []) {
		const from = clock(c.start_time), until = clock(c.end_time);
		if (from && until) found.push({
			id: idOf(c.name, { from }),
			name: c.name,
			kind: "challenge",
			from,
			until,
			sure: "exact"
		});
	}
	const banners = found.filter((f) => f.kind === "banner");
	for (const b of cal.banners ?? []) {
		const { up, also } = onBanner(b), from = clock(b.start_time);
		for (const f of banners) if (also.length && f.up?.some((x) => up.includes(x))) f.also = also;
		const rest = up.filter((x) => !banners.some((f) => f.up?.includes(x)));
		if (rest.length && from) found.push(tidy({
			id: idOf(rest.join(" "), { from }),
			name: rest.join(", "),
			kind: "banner",
			from,
			until: clock(b.end_time),
			up: rest,
			also,
			version: b.version,
			sure: "exact"
		}));
	}
	return found.filter(running(now));
}
var source = {
	id: "events-zenless",
	game: G,
	from: FROM$1,
	everyHours: 3,
	rank: 20,
	read: async (ask, now) => ({ happenings: await read(ask, now) })
};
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
	"./sources/check-in-gifts.ts": check_in_gifts_exports,
	"./sources/codes.ts": codes_exports,
	"./sources/events-endfield.ts": events_endfield_exports,
	"./sources/events-genshin.ts": events_genshin_exports,
	"./sources/events-silver-palace.ts": events_silver_palace_exports,
	"./sources/events-star-rail.ts": events_star_rail_exports,
	"./sources/events-wuthering-waves.ts": events_wuthering_waves_exports,
	"./sources/events-zenless.ts": events_zenless_exports,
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
