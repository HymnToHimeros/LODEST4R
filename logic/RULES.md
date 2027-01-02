# How the core reasons

These rules hold for every game. What differs per game stands in that game's own folder.

## Finding teams

1. **Understand, don't copy.** Known teams teach the core and check it. They are the base, and the core looks for something better on top of them.
2. **Learn from trying.** Play thousands of teams, most put together at random, in quick fights under equal conditions. Learn from them what each partner adds to each main fighter, which pairs lift each other, and which mixes work.
3. **Think, play, learn again.** Put together the teams that should be best, play them, learn from the result. Stop when a whole round finds no fighter a better team.
4. **Fight the best ones out in full** before calling them a find. An idea that wasn't fought out stays marked as an idea and gets the measured discount.
5. **Popularity is a fact to show, never a reason to rank higher.**

6. **The guides' teams are the base.** (`fits` in `core/teams.ts`) Decided by the owner on 31 December 2026: Prydwen's teams are the floor for every character in every game. A team of the core's own that is worse than them is wrong and comes off. A guide team with somebody unreleased only counts as the floor for teams with that same person.
7. **The calculator alone never overrules them.** A team of the core's own stays only when all of this holds:
   - It is at least as strong as the best known team of that main fighter which the account can play.
   - It has at least as much healing and shielding as the best known team. The fights here can't show how hard it is to survive without, so a gain from leaving the healer out doesn't count.
   - Guides back it: every partner stands in some known team of that fighter, or it is a known team with one person changed, and that person makes the main fighter hit at least as hard as before.
   - The main fighter does the most in it. Phainon beside Aventurine Waveflair isn't a Phainon team, however strong it looks.
   - Every partner is worth more there than an ordinary character would be.
   - Somebody leaked or just released, whom no guide has a team for yet, does without the guides' part. That ends as soon as a guide names one.
8. **Look for the mistake in the calculator first,** when it puts a known team low or one of its own far above. Read the kits of whoever makes the difference. If the text doesn't explain it, fix the calculator, never a single pair by hand. A team of its own that comes out more than 15% above the best known one is held back until that is explained: the tools list them as "too good to believe".

   What was found out goes into the game's `reasons.json`, with the guide page that backs it: why a big gain is real, or that a guide says outright that two characters don't help each other (`against`). Nothing goes in there without such a page.

   Known teams count for the character whose guide page lists them, not only for whoever does the most in our numbers.

   A released character without a single known team gets none of the core's own: there is nothing to measure them against.

   Only an account that can't play a single known team gets ideas without this base, because an empty page helps nobody.

## Judging fairly

9. **Same conditions for everybody:** same level, same talent levels, same number of good rolls, their own weapon once or the best one that is easy to have, limited 5-star characters without copies, standard ones with two, 4-star characters complete. Genshin still fights with 4-star weapons and without any copies of 5-star characters. Battle pass weapons count once, because nobody gets more than one without paying for months.
   - **Gear is found by the calculator itself,** never copied from a guide. A new piece only stays if it makes the eight strongest known teams of that character stronger on average, together with everything else that stays (`settle` in `tools/turns.ts`).
   - **What suits somebody depends on the team.** In Genshin every team tries out sets, weapons and timing for itself (`tools/suit.ts`), and a change only stays when it brings more than 1.5%. In Star Rail everybody's speed is tuned to the team.
   - **The same effort for everybody.** The best way to play a team is found by trying, and that can settle for something much worse than what is possible. So the guides' teams and the core's own get the same search, and every listed team a thorough one. An idea that is played on the spot gets what the thorough search adds on average.
   - **The best of many tries is partly the luckiest.** So what counts is an average: over several lengths of fight, and where people swap all the time also over playing a little faster or slower.
   - **The main fighter of a team** is whoever deals the most when it is played the best way. Nobody counts as the main fighter while somebody else deals more than twice as much (`whose` in `core/dress.ts`).
10. **Staying alive counts.** A team without healing or shields keeps 80%, one with a little keeps 95%. Both are rules of thumb.
11. **Close is equal.** Teams within 8% are not told apart.
   - **Percentages follow real results, not damage.** Real results lie closer together: roughly the cube root of damage in Zenless, its power of 0.4 in Star Rail, both estimated from real runs. The other games use 0.4 as a rule of thumb.
   - **A helper is measured against the best team** of the one they help, never against the best team that helper is in.
12. **The account decides.** Only owned characters, with their copies. A small account gets ideas made for it, never an empty page.

## Characters

13. **A character is worth what they add to one account:** how much stronger its two best teams get together. Never one number for everybody.
14. **Several builds, never one best build.** A build that only works with one partner is tied to that partner. In games with characters made for one single unit, the pair is judged as a pair.
15. **Read a kit twice.** Every number comes from the kit text. Write down what the text leaves open and which reading was chosen. Then compare with known teams before trusting it.
16. **Leaked characters are treated like all others,** built from the test version's kit, always marked as leaked, with the version noted. They are redone when the kit changes.
17. **Missing is not new.** If a simulator lacks a character, say that it lacks them, and work them out.

## Being honest

18. Every number says what it is: exact, estimated, or a rule of thumb.
19. Hold teams back that the core hasn't seen, and measure how often it is right about them. Do it again after every big change.
20. Compare the order of teams with real results where there are any, and with the guides. Look into every big disagreement: either the kit, the way of playing, or the conditions differ.
   - **Tune like this:** first set whole main characters aside, a third of them. Tune only with the others, and only fix causes that hold for everybody: an ability that was misread, a wrong time, a boost that counted twice. Never a number for one team. Look at the ones set aside at the end.
   - **Know when to stop:** the results of one game mode can't predict those of another perfectly. When ours predict them as well as that, more tuning would only learn chance.
   - **Say how many, and which not.** After tuning, every known team that still comes out low goes into `MISSES.md` with the reason. Nothing is forced.
   - **Look for somebody else's calculator.** An independent one that plays fights out move by move finds doubled and missing boosts faster than any guide.
21. A gain from short fights is not a result. Only full fights are told as one.
22. Say what is not covered, for example groups of enemies.

## What may lie where

23. In this public repository: names, who is in a team, links to the source, and numbers we worked out. Nothing written by somebody else, no guide's percentages, no game files.
24. In the project's private files: collected guides, kits, raw results, and characters written on top of another program's code.
