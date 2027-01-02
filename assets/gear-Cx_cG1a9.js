var e=`// Motives (weapons) and Implement sets (four pieces) with an Epiphany beside them, in the notation of the kits. "type" is who can hold a Motive, "for" what kind of fighter it helps.
// Every set has four fixed pieces, and "p.ignis=30" is a piece that only helps characters of that element. Pieces and Epiphanies are fully perfected.
// Five-star Motives count with one copy, four-star ones with five. "only" is an element it helps, or the one character it was made for: nobody else gets it (numbers as listed on silverpalace.life).
// "==" before a name means: the same gear on two people helps the team once. That is done when a team is dressed.

# peter-pan engine type=hero for=crit,res p.atkp=14 atk=498
on ta: +dmg 6 self 4s on=skill; +dmg 6 self 8s on=skill; +dmg 6 self 12s on=skill; +dmg 6 self 16s on=skill
# curiosity engine type=hero for=res,crit p.atkp=28 only=ignis atk=367
on skill: +dmg 36 self 16s on=ignis
# doppelganger engine type=hero for=crit only=detective p.atkp=16 atk=551
on ta: +dmg 10 self 16s on=gravitas
on skill: +dmg 5 self 8s x4
# ordinance engine type=hero for=res only=rex p.rcr=24 atk=525
on ta: +rcd 24 self 18s
always: +rcd 48 self if front
# stolen-silver engine type=hero for=res,crit p.atkp=28 atk=341
on ring: +dmg 36 self 10s if mine
# hunted-hunter engine type=hero for=res,crit p.atkp=28 atk=367
on basic: +dmg 36 self 5s
# hatching-fledgling engine type=hero for=crit,res p.atkp=28 atk=341
always: +dmg 50 self on=skill

# cinderellas-shoe engine type=guardian for=breaker,crit,res,aid,sustain p.atkp=14 atk=498
always: +dmg 10 self
# formalism engine type=guardian for=breaker p.be=28 atk=367
on dodge: +dmg 18 self 5s x2 on=fulmen
# unrecognised-gear engine type=guardian for=breaker only=tinsley p.be=20 atk=525
on charged: +be 10 self 20s
on skill: +dmg 27 self 5s on=alba
# chivalry engine type=guardian for=shield only=gratia p.hpp=16 atk=525
on shielded: +atk 5 all 50s if mine; +er 5 all 50s if mine
# entwined-fates engine type=guardian for=breaker,aid,sustain p.atkp=28 atk=367
on ta: +dmg 36 self 20s
# remembered-figure engine type=guardian for=breaker p.atkp=28 atk=341
on ta: +dmg 50.4 self 20s on=skill
# heart-rate engine type=guardian for=heal p.hpp=28 atk=367
on healed: +atk 6 all 50s if mine; +er 9.6 all 50s if mine
# wild-ones engine type=guardian for=shield p.er=42 atk=341
on shielded: +atk 10 all 50s if mine
# clever-tricks engine type=guardian for=shield p.defp=28 atk=367
on shielded: +atk 6 all 50s if mine
always: +er 8 all
# silent-rain engine type=guardian for=aid p.er=42 atk=367
on skill: +dmg 6 all 50s x2 on=gravitas
# conjuring engine type=guardian for=aid,breaker p.er=42 atk=341
on ult: +atk 36 self 16s

# little-red engine type=outlaw for=crit,res,aid p.atkp=14 atk=498
on ult: +atk 14 self 16s
# office engine type=outlaw for=res p.atkp=28 only=glacies atk=367
on skill: +dmg 12 self 10s x3 on=glacies
# burning-stone engine type=outlaw for=crit only=ashley p.cr=24 atk=525
on ult: stone=10; +dmg 2.4*stone self 6s on=ignis; +cd 33.6 self 6s if stone>=10
on basic: stone=min(10,stone+4); +dmg 2.4*stone self 6s on=ignis; +cd 33.6 self 6s if stone>=10
on leave: stone=0
# undying-flesh engine type=outlaw for=crit,res p.atkp=28 atk=367
on skill: +dmg 36 self 20s
# toiling-bees engine type=outlaw for=crit p.atkp=28 atk=341
on ult: +dmg 50.4 self 16s on=basic
# buried-coffin engine type=outlaw for=crit,res p.atkp=28 atk=341
on ult: +atk 36 self 16s
# mechanical-creations engine type=outlaw for=aid p.er=42 atk=341
on skill: +atk 10 all 50s
# scaled-sojourner engine type=outlaw for=aid p.er=42 only=radiatio atk=367
on ult: +dmg 12 all 50s on=radiatio

# little-mermaid engine type=victim for=aid p.er=21 atk=498
on ta: +atk 4 all 50s
on ult: +atk 4 all 50s
# love-and-death engine type=victim for=aid only=morgane p.er=30 atk=525
on ta: +dmg 10 self 16s on=ferrugo
on skill: +atk 2 all 50s x5
# prosperity engine type=victim for=aid,breaker p.er=42 atk=341
on act: +atk 10 all 50s
# adolescence engine type=victim for=breaker p.atkp=28 only=ignis atk=367
on dodge: +dmg 30 self 16s on=ignis
# wingbeats engine type=victim for=breaker p.atkp=28 atk=341
on skill: +dmg 50.4 self 20s on=charged
# rite-of-awakening engine type=victim for=breaker,aid p.er=42 atk=341
always: +dmg 36 self

# snow-white engine type=saviour for=aid,breaker p.er=21 atk=498
on ult: +atk 8 all 50s
# ivory-tower engine type=saviour for=aid,breaker p.er=42 atk=367
on ta: +atk 6 all 50s x2
on skill: +atk 6 all 50s x2
# would-be-adult engine type=saviour for=breaker p.be=28 atk=367
on charged: +dmg 36 self 5s on=radiatio
# empty-armour engine type=saviour for=aid p.er=42 atk=367
on any-ta: +atk 10 who 20s
# evermore engine type=saviour for=breaker p.atkp=28 atk=341
on basic: +dmg 50.4 self 16s on=charged
# mind-palace engine type=saviour for=breaker p.atkp=28 atk=341
on charged: +dmg 36 self 6s on=basic,skill

# sleeping-beauty engine type=witness for=aid p.er=21 atk=498
on ta: +dmg 8 allies 50s
# daydream engine type=witness for=aid only=cynthia-ii p.er=30 atk=525
on ta: +atk 10 self 16s
on ult: +atk 10 all 50s
# duplicity engine type=witness for=aid p.er=42 atk=367
on ult: +atk 12 all 50s
# flashbulb engine type=witness for=aid p.er=42 only=fulmen atk=367
on skill: +dmg 12 all 50s on=fulmen
# festival-drinks engine type=witness for=aid p.er=42 atk=341
on ult: +atk 10 all 50s
# soulless engine type=witness for=aid p.er=42 atk=367
on ally-ta: +atk 9 who 30s

# queens-divine-right set for=crit p.atkp=30 p.gravitas=30 p.cd=20
on ta: +dmg 15 self 16s on=skill; +dmg 12 self 16s if cr>=50
# embers-and-flame set for=crit p.atkp=30 p.ignis=30 p.cr=24
on ult: +cd 48 self 20s
# hunter-and-hunted set for=crit p.atkp=30 p.er=45 p.cd=20
always: +atk 12 self if er>=150
# to-serve-and-protect set for=res p.atkp=30 p.fulmen=30 p.rcr=24 p.rcd=28.8
on act: fury=1
always: +rcd 28.8 self if rcr>=50
# illusion-of-life set for=res p.atkp=60 p.rcd=48
on act: +rcd 13.5 self 16s x3
# cogs-of-the-city set for=breaker p.atkp=30 p.be=30 p.cr=24 p.expl=220
always: +be 8.4 self if expl>=500
# elitism set for=breaker p.atkp=30 p.be=30 p.rcd=48
on skill: +be 12 self 20s x2
# hey-jack set for=breaker p.atkp=30 p.be=30 p.gravitas=20
on skill: +be 8 self 5s x3
# centuries-of-wisdom set for=breaker only=alba p.atkp=30 p.be=30 p.alba=20
on skill: +be 24 self 20s
# silver-spoon set for=aid p.defp=30 p.er=63 p.alba=20
on ult: +atk 12 all 50s
# seance-whispers set for=aid p.hpp=50 p.er=45
on ta: +rcd 20.2 all 50s if er>=125
# pre-argent-light set for=aid p.hpp=50 p.er=45
on ta: +cd 20.2 all 50s if er>=125
# flora-and-fate set for=aid only=ignis p.atkp=50 p.er=45
on act: +atk 12 allies.ignis 50s if mine
# retainers-code set for=shield p.hpp=50 p.er=45
on ta: +er 10.5 all 50s; graced=1
on shielded: +atk 7 all 50s if mine&graced>0
# hippocratic-oath set for=heal p.hpp=30 p.er=45
on healed: +atk 7 all 50s if mine
on ult: +er 7 all 50s
# city-grime set for=shield only=glacies p.hpp=50 p.er=45
on shielded: +atk 10 all 50s if mine; +er 15 all 50s if mine

# white-beast epi for=crit p.atkp=10.5 p.er=18
on ult: +atk min(16,cr) self 16s
# last-leaf epi for=crit p.atkp=14 p.gravitas=16
on skill: +cd 57.6 self 8s
# cinderella-epi epi for=crit only=ignis p.atkp=14 p.ignis=16
on ult: +dmg 24 self 15s on=ignis
# till-death epi for=crit,res,breaker only=ignis p.atkp=14 p.ignis=16
on skill: +dmg 8 self 16s x3 on=ignis
# morgue-street epi for=crit only=gravitas p.atkp=14 p.gravitas=16
on ta: +dmg 10 self 16s on=gravitas
on skill/8: +dmg 7 self 16s x2 on=skill
on ult: +dmg 10 self 5s on=ult
# count-of-the-cavern epi for=res p.atkp=10.5 p.er=18
on ta: +rcr 19.2 self 16s
# cursed-hound epi for=res p.atkp=26 p.fulmen=16
start: fury=0
always: +dmg 12 self if fury>0&rcr>=50
# thunderous-strike epi for=res,breaker only=fulmen p.atkp=14 p.fulmen=16
on basic: +dmg 24 self 8s on=fulmen
# killing-love epi for=res only=glacies p.atkp=14 p.er=24
on basic: +dmg 3 self 16s x5 on=glacies; +dmg 8 self 16s
on skill: +dmg 6 self 16s x2 on=glacies
# resurrected-monstrosity epi for=breaker p.atkp=10.5 p.er=18 p.expl=200 p.cr=9.6
# bloodline-feud epi for=breaker p.atkp=10.5 p.er=18 p.expl=200 p.rcr=19.2
# song-of-the-paladin epi for=breaker only=alba p.atkp=14 p.alba=16
on skill: +dmg 24 self 10s on=alba
# flattery-and-honesty epi for=breaker,res,crit only=ignis p.be=14 p.ignis=16
on dodge: +dmg 24 self 16s on=ignis
# castaways-tale epi for=breaker only=radiatio p.atkp=14 p.radiatio=16
on charged: +dmg 24 self 5s on=radiatio
# priest-and-thief epi for=aid,sustain p.atkp=10.5 p.er=18 share=cd19.2
# tragedy-of-man epi for=aid p.er=33.8 share=rcd19.2
# frustrations epi for=aid only=gravitas p.er=21 p.atkp=16
always: +dmg min(12,atk/100) all on=gravitas
# villainous-crown epi for=aid only=radiatio p.atkp=14 p.er=24
always: +dmg 3*team.radiatio each.radiatio on=radiatio
# red-shoes epi for=aid only=ignis p.atkp=14 p.er=24
on ult: +dmg 12 all 50s on=ignis
# sword-in-silvernia epi for=aid only=alba p.er=21 p.defp=16
on act: +dmg 12 all 50s on=alba
# death-of-a-clerk epi for=aid only=fulmen p.hpp=14 p.er=24
on ult: +atk 12 all 50s
# metamorphosis epi for=aid only=alba p.atkp=14 p.er=24
on act: +atk 12 all 50s
# house-of-rot epi for=aid only=ferrugo p.hpp=14 p.er=24
on ult: +atk 12 all 50s
# barber-of-meadow epi for=aid,sustain only=glacies p.hpp=14 p.er=24
on ult: +atk 12 all 50s
# diamond-necklace epi for=shield p.defp=14 p.er=24
on ta: +er 10 all 50s
on shielded: +atk 10 all 50s if mine
# farewell-chivalrous-age epi for=shield p.atkp=14 p.er=24
on shielded: +atk 10 all 50s if mine
# return-from-the-underworld epi for=heal p.hpp=14 p.er=24
on ta: +er 15 all 50s
on healed: +atk 10 all 50s if mine
# safe-passage epi for=heal p.atkp=10.5 p.er=18
on healed: +cd 19.2 all 50s if mine&er>=140
# shoulder-blades epi for=heal p.hpp=10.5 p.er=18
on healed: +rcd 19.2 all 50s if mine&er>=140
`;export{e as default};