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

All in `connections/wuthering`. None of it needs a login.

- **Convene history.** The game writes a link to it into its own log file, `Client\Saved\Logs\Client.log` in the game's folder, once the history was opened. The person picks that file or pastes the link. LODEST4R looks for no file and opens none by itself. Newer versions of the game write the log scrambled, so it is unscrambled first. The game's history server was asked with a made-up link and answered in the expected shape. **No real link or log was tried.** The numbers of the Reverb banners, 12 and 13, come from [an open tool](https://github.com/GoneTone/wuthering-waves-convene-gacha-analyzer/pull/51).
- The history has no numbers for its pulls. One is known by its second and its place in that second, so reading it twice adds nothing twice.
- **What goals need, Echoes and pictures** come from [Nanoka](https://nanoka.cc), a fan website, only from the version it marks as live. Read for real: 209 Echoes, and the materials of one Resonator and one weapon.
- **Banners and events** come from [tide-tracker-data](https://github.com/ethanxiang6/tide-tracker-data) by ethanxiang6 (CC BY-SA 3.0). It also holds leaks and guesses. Only what it marks as confirmed is shown. On 28 December that was nothing for version 4.0 yet.

## Decided here

- **No live Waveplates.** The only way found needs the email and password of the game, and copies the game's own launcher to sign in. That is a much bigger risk than everything else here, so it isn't built. Typing the number in once is enough, and it counts up from there.
- **No reading of owned Resonators.** The one tool for it listens to the network with an extra Windows part. They are typed in.
- Not counted in goals: experience items, the Shell Credits for levels and the small bonuses beside the skills.
- Where a material comes from is told from the game's own item numbers.

Kuro's rules for fan works leave out software, so this app has no permission from them. Wuthering Waves belongs to Kuro Games. This is free, non-commercial and unofficial.
