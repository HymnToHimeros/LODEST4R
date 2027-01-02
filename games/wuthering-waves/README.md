# Wuthering Waves

The numbers and names the app needs, as plain data. No code and no images. Looked up on 28 December 2026, during version 4.0.

| What | Value | How sure |
|---|---|---|
| Waveplates | 240 at most, 1 every 6 minutes | Several guides agree |
| Waveplate Crystals | 480 at most, 1 every 12 minutes, only while Waveplates are full | Several guides agree |
| Daily and weekly reset | 04:00 on the server's clock, weekly on Monday | Several guides agree |
| Server clocks | America UTC-5, Europe UTC+1, Asia, HMT and SEA UTC+8 | Several guides agree |
| Tower of Adversity | Every 28 days, counted from 7 December 2026 | The current dates are in the 4.0 event calendar. That it goes on like this is a rule of thumb |
| Whimpering Wastes | Every 28 days, counted from 21 December 2026 | Same |
| 5-star | 0.8%, certain at 80, featured Resonator 50%, then certain | Published by the game |
| Better odds from pull 66 | Estimated: 4 points more each pull to 70, 8 to 75, then 10 | Measured by players: GGanalysis and WutheringTools agree, and they fit what WuWa Tracker counted over 22 million pulls. One wiki says 8 up to the end, so above 75 sources disagree. It adds up to 1.85%, the game publishes 1.8% |
| Collab banners | Paid with Dreamcatcher Tides (Resonators) and Shadowforge Tides (weapons), counted apart and only within the same collab | Official: [Resonators](https://wutheringwaves.kurogames.com/en/main/news/detail/4836), [weapons](https://wutheringwaves.kurogames.com/en/main/news/detail/4844). 160 Astrite for one: wiki. That Resonators are 50/50 comes from guides, because Kuro points to the page in the game |
| Reverb banners | You pick the featured one yourself. Counted apart, and the count goes with you to the next Reverb banner. 50% on Resonators, then certain. Weapons are always the picked one | Official: [Resonators](https://wutheringwaves.kurogames.com/en/main/news/detail/5065), [weapons](https://wutheringwaves.kurogames.com/en/main/news/detail/5076). The last one ended on 21 December 2026, and none was announced for 4.0. Which Resonators can come instead isn't listed; the app takes the five standard ones |
| A lost chance | Calcharo, Encore, Jianxin, Lingyang, Verina | Guides agree |
| Daily activity 60 Astrite, Lunite Subscription 90 | | Guides agree |
| Highest extra stats of an Echo | | Guides |
| Coming versions | 4.0 from 22 December 2026, second half from 14 January 2027, 10:00 | [Announced](https://wutheringwaves.kurogames.com/en/main/news/detail/6037). After that every 42 days, a rule of thumb. The last 4.0 events end on 1 February, which fits 4.1 on 2 February |

## What is asked, and of whom

All in `connections/wuthering`. Only live Waveplates needs a login.

- **Convene history.** The game writes a link to it into its own log file, `Client\Saved\Logs\Client.log` in the game's folder, once the history was opened. The person picks that file or pastes the link. LODEST4R looks for no file and opens none by itself. Newer versions of the game write the log scrambled, so it is unscrambled first. The game's history server was asked with a made-up link and answered in the expected shape. **No real link or log was tried.** The numbers of the Reverb banners, 12 and 13, come from [an open tool](https://github.com/GoneTone/wuthering-waves-convene-gacha-analyzer/pull/51).
- The history has no numbers for its pulls. One is known by its second and its place in that second, so reading it twice adds nothing twice.
- **What goals need, Echoes and pictures** come from [Nanoka](https://nanoka.cc), a fan website, only from the version it marks as live. Read for real: 209 Echoes, and the materials of one Resonator and one weapon.
- **Banners and events** come from [tide-tracker-data](https://github.com/ethanxiang6/tide-tracker-data) by ethanxiang6 (CC BY-SA 3.0). It also holds leaks and guesses. Only what it marks as confirmed is shown. On 28 December that was nothing for version 4.0 yet.

## Live Waveplates

Kuro publishes no way to read them. This does what the game's own launcher does: it signs in with email and password, gets a login key back and asks for the numbers of the last save. How that works was learned from [WebsiteValdi](https://github.com/Valdi1111/WebsiteValdi) on 28 December 2026. Its code isn't free to use, so none of it is here.

- The password goes into one question, to Kuro's own sign-in server (`sdkapi.kurogame-service.com`), and is then forgotten. It is never saved and never written to a log. The login key is kept encrypted by Windows on the PC and only goes to that server and the launcher's (`pc-launcher-sdk-api.kurogame.net`).
- **Risk:** Kuro's terms forbid programs it hasn't approved. An account could be banned for it.
- It doesn't work for accounts that only use Google, Apple, Steam or PlayStation. If Kuro asks for a human check, it stops and says so. It never tries to get around one.
- While playing, the numbers can be some minutes behind.
- **Checked:** both servers answer this app, and refuse nonsense in the expected way. **Not checked:** a real sign-in, and the shape of real numbers. That project's author only saw it work for Europe.

## Decided here

- **Live Waveplates are off by default, marked as the highest risk and never the first thing offered.** Typing the number in once is still the normal way, and it counts up from there.
- **Nothing is ticked off from Kuro's numbers.** They are from the last save, so an old one could tick off a new day or week wrongly.
- **Owned Resonators, weapons and materials** can come from the files wavescan or WuWa Inventory Kamera write. LODEST4R doesn't listen to the game itself: its traffic is locked, and the known way in reads the game's memory.
- **Astrite in Supply Chests**, estimated: Basic 5, Standard 10, Advanced 20, Premium 40, from the wiki on wiki.gg and two guides.
- **Events** also come from the game's own notice board.
- Not counted in goals: experience items, the Shell Credits for levels and the small bonuses beside the skills.
- Where a material comes from is told from the game's own item numbers.

`time` says how many minutes things usually take, for "I have 20 minutes". These are our own guesses, a rule of thumb, until the app has seen how long the person takes. No monthly record of the game's own was found, so the savings log is worked out or typed in.

Kuro's rules for fan works leave out software, so this app has no permission from them. Wuthering Waves belongs to Kuro Games. This is free, non-commercial and unofficial.

## What things pay

For savings that keep count (`rewards`). Daily activity 60, Subscription 90, Thousand Gateways 160 a week, Tower and Wastes 800 each. From [GachaCalculator](https://gachacalculator.com/games/wuthering-waves/guides/astrite-per-version) and [tooltip.gg](https://tooltip.gg/wuthering-waves/endgame/), looked up on 28 December 2026. For the endgame it is what a full clear pays, a rule of thumb.

## What a piece of gear is worth

For "Gear at a glance" (`collection.panel`). The chances of each size are the makers' own, disclosed in Korean, from [the wiki](https://wutheringwaves.wiki.gg/wiki/Echo/Stats) and [wuwaecho.com](https://wuwaecho.com). The main stats are from [yuanaruru.com](https://yuanaruru.com). Looked up on 30 December 2026. What comes out of it is shown as a rule of thumb. The main stat can stand among the extra ones too, so it counts there (`collection.rolls.again`).

## Redeeming codes

Kuro takes them only inside the game, so they can't be redeemed for you.
