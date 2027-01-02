var e=`// Gear sets (three pieces) and weapons in the notation of the kits. "p." is what stands on the character's own page, "type" the kind of weapon, "ele" and "need" who can use it.
// Weapons are at level 90: five-star ones with all their copies, six-star ones with one. "only" says whose own weapon it is: nobody else may wear it.
// Numbers: measured tables of Andre's Bench (andresbench.moe) and the Endfield Talos Wiki (endfield.wiki.gg), told in our own words.
// Effects that count once each are written a little differently (19.2 and 1*19.2), because the same words in two lines mean the same boost.
// Factors in front are our guess of how often an effect is there.
# aethertech set for=lead need=physical p.atkp=8
on vuln: +dmg 8 self 15s x4 on=physical if mine; +dmg 16 self 10s on=physical if mine & n>=4
# bonekrusha set for=lead,help p.atkp=15
start: smash=0
on combo: smash=min(2,smash+1)
on skill: smash=0
always: +dmg 30*smash self on=skill
# deep-rampart set for=lead need=nature,cryo p.arts=16
on burst: +ap 16 self 20s x3 each if mine
# eternal-xiranite set for=help need=aids
on soften: +dmg 16 allies 15s if mine
on amped: +dmg 16 allies 15s if mine
on shielded: +dmg 16 allies 15s if mine
# frontiers set for=lead,help need=gives p.adv=15
on sp: +dmg 16 all 15s if mine
# grizzled-edge set for=lead need=physical p.atkp=8
on broken: +dmg 6*n*(1+0.5*max(open,soft.physical)) self 20s on=physical if mine
# hot-work set for=lead,help need=heat,nature p.ap=30
on react: +dmg 50 self 10s on=heat if mine & el.heat; +dmg 50 self 10s on=nature if mine & el.nature
# lynx set for=heal p.heal=20
always: +dmg 0 self
# mi-security set for=lead p.cr=5
always: +atk 25*min(0.9,cr0/60) self; +cr 5*min(0.8,cr0/80) self
# pulser-labs set for=lead,help need=electric,cryo p.ap=30
on react: +dmg 50 self 10s on=electric if mine & el.electric; +dmg 50 self 10s on=cryo if mine & el.cryo
# qingbo set for=lead,help p.adv=15
on combo: +dmg 20 self 15s x2 each on=skill,combo,ult
# swordmancer set for=lead,help need=physical p.daze=20
on state/15: atk 250 el=physical z10 as=blade if mine
# tide-surge set for=lead need=heat,cryo,nature,electric p.skills=20
on inflict: +dmg 35 self 15s on=arts if mine & n>=2
# type-50 set for=lead,help p.atkp=15
start: edge=0
on any-skill: edge=min(3,edge+1)
on combo: edge=0
always: +dmg 20*edge self on=combo
# xiranflow set for=lead need=electric,nature p.atkp=10
on took: +dmg 15 self 25s x3 each on=electric,nature if mine & el.shock+el.rot>0; +dmg 15 self 25s x3 each on=electric,nature if mine & el.shock+el.rot>0 & n>=2; +dmg 15 self 25s x3 each on=electric,nature if mine & el.shock+el.rot>0 & n>=3

// Swords
# forgeborn-scathe engine type=sword for=lead only=laevatain p.int=156 p.atkp=39 p.heat=25.6 atk=510
on ult: +dmg 120 self 20s on=basic
# grand-vision engine type=sword for=lead only=endministrator p.agi=156 p.atkp=39 p.ap=48 atk=500
start: sight=0
on sealed: sight=1 if mine
on react: sight=1 if mine & el.cryo
on skill: sight=0
on ult: sight=0
always: +dmg 57.6*sight self on=skill,ult
# lunar-calling engine type=sword for=lead only=argent-flow p.wil=156 p.atkp=39 p.ap=48 atk=505
on react: +atk 12 all 20s if mine & el.electric
on took: +dmg 19.2 self 20s on=electric if mine & el.heat+el.electric+el.cryo+el.nature>0
// Critical hits of her own build it up to 16. Then it is there in full for 20 seconds and starts again.
# lupine-scarlet engine type=sword for=lead only=rossi p.agi=156 p.cr=19.5 p.atkp=25.6 atk=505
start: blood=0; wild=0
on basic: blood=min(16,blood+5*min(1,cr/100))
on skill: blood=min(16,blood+3*min(1,cr/100))
on combo: blood=min(16,blood+2*min(1,cr/100))
on ult: blood=min(16,blood+30*min(1,cr/100))
on tick: blood=0 if wild==1; wild-1 if wild>0; wild=21 if wild==0 & blood>=16
always: +dmg 1.6*blood+38.4*(wild>0) self on=physical,heat
# never-rest engine type=sword for=lead,help only=pogranichnik p.wil=156 p.atkp=39 p.phys=25.6 atk=500
on sp: +dmg 8 self 30s x5 each on=physical if mine; +dmg 4 allies 30s x5 each on=physical if mine
# glorious-memory engine type=sword for=lead,help p.agi=156 p.cr=19.5 p.atkp=11.2 atk=490
start: glory=0
on vuln: glory=min(3,glory+1) if mine
on ult: glory=0
always: +dmg 19.2*glory self on=ult
# farsight engine type=sword for=lead,help p.main=132 p.ap=78 atk=500
start: +dmg 8 all 20s; +ap 16 all 20s
# rapid-ascent engine type=sword for=lead need=physical p.main=132 p.cr=19.5 atk=495
always: +dmg 24 self on=skill,ult; +dmg 56 self on=skill,ult if open
# eminent-repute engine type=sword for=lead,help p.main=132 p.phys=43.3 p.atkp=16 atk=490
on broken: +atk 8+4*n self 20s if mine; +atk 4+2*n allies 20s if mine
# thermite-cutter engine type=sword for=lead,help p.wil=156 p.atkp=55 atk=490
on sp: +atk 8 all 20s x2 each if mine
# white-night-nova engine type=sword for=lead,help p.main=132 p.ap=78 p.arts=19.2 atk=505
on react: +dmg 19.2 self 15s on=arts if mine & el.heat+el.electric>0; +ap 40 self 15s if mine & el.heat+el.electric>0
# umbral-torch engine type=sword for=lead need=heat p.int=156 p.heat=43.3 p.atkp=11.2 atk=490
on react: +dmg 12.8 self 20s x2 each on=heat,nature if el.heat+el.nature>0
# complexed-industry engine type=sword for=lead need=electric p.wil=156 p.electric=43.3 p.atkp=11.2 atk=490
on inflict: +ap 24 self 15s if mine & el.electric & by.combo; +dmg 12.8 self 15s on=electric if mine & el.electric & by.combo
# sundering-steel engine type=sword for=lead,help p.agi=124 p.phys=34.7 p.atkp=14 atk=411
on state: +atk 21 self 20s x2 each if mine
# fortmaker engine type=sword for=lead,help p.int=124 p.er=37.1 p.atkp=14 p.ap=70 atk=411
# edge-of-lightness engine type=sword for=lead,help p.agi=124 p.atkp=31.2 p.subp=14 atk=411
on sp: +dmg 8.4 all 20s x3 each on=heat,electric if mine
# twelve-questions engine type=sword for=lead,help p.agi=124 p.atkp=31.2 p.subp=14 atk=411
on took: +atk 21 self 20s x2 each if mine & el.burn+el.shock+el.freeze+el.rot>0
# aspirant engine type=sword for=lead need=physical p.agi=124 p.phys=34.7 p.ult=44.8 atk=411
start: lifts=0
on status: lifts=min(3,lifts+1) if mine & el.lift
on ult: lifts=0
always: +dmg 33.6*lifts self on=ult
# finchaser engine type=sword for=lead,help p.str=124 p.cryo=34.7 p.atkp=14 atk=411
on react: +final 19.6 all 15s on=cryo if mine & el.cryo & by.skill
# dessert-moment engine type=sword for=help need=heal p.str=124 p.hp=28 atk=411
on combo: +ap 14 front 20s; +dmg 9.8 front 20s on=arts

// Greatswords
# amaranthine-tassel engine type=greatsword for=lead only=mi-fu p.str=156 p.atkp=39 p.phys=25.6 atk=510
on soften: +ap 48 self 20s if mine & el.physical
on broken: +dmg 14.4+4.8*n self 30s on=physical if mine & el.crush
# jade-vessel engine type=greatsword for=lead only=si p.int=156 p.cryo=43.3 p.atkp=25.6 atk=500
start: jade=0
on react: +final 12 all 30s if mine & el.cryo; jade=1 if mine & el.cryo
on ult: jade=1
on combo: jade=0
always: +dmg 40*jade self on=combo
# khravengger engine type=greatsword for=lead only=last-rite p.str=156 p.atkp=39 p.skills=32 atk=505
on inflict: +dmg 16 self 15s on=cryo if mine & el.cryo
on combo: +dmg 32 self 15s on=cryo
# thunderberge engine type=greatsword for=heal only=ember p.str=156 p.hp=78 atk=495
# exemplar engine type=greatsword for=lead,help p.main=132 p.atkp=39 p.phys=16 atk=500
on skill: +dmg 16 self 30s x3 each on=physical
on ult: +dmg 16 self 30s x3 each on=physical
# sundered-prince engine type=greatsword for=lead p.str=156 p.cr=19.5 atk=490
on final: +atk 32 self 8s if mine
# former-finery engine type=greatsword for=heal p.wil=156 p.hp=78 p.heal=16 atk=495
# phantom-pain engine type=greatsword for=lead,help need=physical p.str=156 p.ap=78 p.phys=11.2 atk=490
on skill: +dmg 8.8 self 20s x3 each on=physical
on combo: +dmg 8.8 self 20s x3 each on=physical
# long-heritage engine type=greatsword for=lead,help need=cryo p.int=156 p.cryo=43.3 p.mainp=11.2 atk=485
on inflict: +dmg 9.6 self 20s on=cryo if mine & el.heat+el.cryo>0 & by.skill
on amped: +dmg 6.4 all 20s on=arts if mine & el.arts
# ancient-canal engine type=greatsword for=lead p.str=124 p.ap=90 atk=411
on broken: +dmg 14*n self 20s on=physical if mine
# finishing-call engine type=greatsword for=heal p.str=124 p.hp=62.4 p.subp=14 atk=411
# seeker engine type=greatsword for=lead,help p.str=124 p.er=37.1 p.mainp=14 atk=411
on burst: +atk 16.8 self 30s x3 each if mine

// Polearms
// All four attributes go up twice by 12.8%. For him that is about 8.5% more attack each time.
# mountain-bearer engine type=polearm for=lead only=lifeng p.agi=156 p.phys=43.3 atk=500
on vuln: +mult 8.5 self 15s if mine & by.skill
on soften: +mult 1*8.5 self 15s if mine & el.physical & by.skill
always: +dmg 32 self if foe.vuln>0
# night-debut engine type=polearm for=heal only=liino p.wil=156 p.heal=46.4 p.mainp=25.6 atk=500
on healed: +atk 5.6 all 20s x4 each if mine
# lustrous-carmine engine type=polearm for=lead,help only=camille p.agi=156 p.heat=43.3 p.er=28.8 atk=500
on sp: +atk 9.6 all 20s if mine
on inflict: +dmg 9.6 all 20s on=heat if mine & el.heat
# sweet-deal engine type=polearm for=lead,help only=kay p.str=156 p.nature=43.3 p.er=28.8 atk=500
on sp: +atk 3.2 all 30s x3 each if mine
on burst: +dmg 9.6 all 15s on=arts if mine
# beacon-of-duty engine type=polearm for=help need=heat p.agi=156 p.er=46.4 p.heat=11.2 atk=485
on inflict: +dmg 12.8 self 20s on=physical,heat if mine & el.heat
on soften: +dmg 6.4 all 30s on=physical,heat if mine & el.heat
# raid-comet engine type=polearm for=lead,help need=nature p.str=156 p.er=46.4 p.nature=11.2 atk=485
on burst: +dmg 19.2 self 20s on=nature if mine
on sp: +dmg 3.2 all 20s on=arts if mine
# golden-age engine type=polearm for=heal need=electric p.wil=156 p.heal=46 p.electric=9.6 atk=485
on combo: +dmg 8 all 20s on=arts
# jet engine type=polearm for=lead,help need=electric,nature,heat,cryo p.main=132 p.atkp=39 p.arts=19.2 atk=500
on skill: +dmg 19.2 self 15s on=arts
on combo: +dmg 1*19.2 self 15s on=arts
# valiant engine type=polearm for=lead,help p.agi=156 p.phys=43.3 p.atkp=16 atk=495
on state: atk 192 el=physical as=blade if mine
# chimeric-justice engine type=polearm for=lead,help p.str=124 p.er=37.1 p.cr=8.4 atk=411
on vuln: +atk 42 self 15s if mine & n==1
# cohesive-traction engine type=polearm for=lead need=electric p.wil=124 p.electric=34.7 p.combo=28 atk=411
start: pull=0
on combo: pull=min(3,pull+1)
on skill: pull=0
always: +dmg 28*pull self on=skill
# razorhorn engine type=polearm for=lead,help p.wil=124 p.phys=34.7 atk=411
always: +dmg 22.4 self if foe.cryo+foe.freeze>0
on took: +atk 33.6 self 15s if mine & el.freeze

// Handcannons
// Her critical hits with skills build it up to three.
# artzy-tyrannical engine type=handcannon for=lead only=yvonne p.int=156 p.cr=19.5 p.cryo=25.6 atk=505
start: art=0; rage=0
on skill: art=30; rage=min(3,rage+2*min(1,cr/100))
on combo: art=30; rage=min(3,rage+5*min(1,cr/100))
on tick: art-1 if art>0; rage=0 if art==0
always: +dmg 22.4*rage self on=cryo
# brigands-calling engine type=handcannon for=lead only=tangtang p.agi=156 p.atkp=39 p.cryo=25.6 atk=505
on inflict: +dmg 32 self 20s on=cryo if mine & el.cryo & by.skill+by.ult>0
on soften: +final 9.6 all 20s on=arts if mine & el.arts & by.skill+by.ult>0
# clannibal engine type=handcannon for=lead,help p.main=132 p.arts=62.5 atk=490
on took/25: +final 16 all 15s on=heat if mine & el.burn; +final 16 all 15s on=electric if mine & el.shock; +final 16 all 15s on=cryo if mine & el.freeze; +final 16 all 15s on=nature if mine & el.rot
# wedge engine type=handcannon for=lead,help p.main=132 p.cr=19.5 p.arts=19.2 atk=500
on skill: +dmg 12.8 self 15s on=arts
on react: +dmg 25.6 self 15s on=arts if mine & by.skill
# navigator engine type=handcannon for=lead,help need=cryo,nature p.int=156 p.cryo=43.3 p.cr=5.6 atk=490
on react: +dmg 5.6*(1+mine) self 15s on=cryo,nature if el.cryo+el.nature>0; +cr 3.2*(1+mine) self 15s if el.cryo+el.nature>0
# home-longing engine type=handcannon for=lead need=cryo p.agi=156 p.cryo=43.3 p.atkp=11.2 atk=490
start: home=0
on combo: home=min(2,home+1)
on skill: home=0
always: +dmg 12.8*home self on=skill
# opus-living engine type=handcannon for=lead,help p.agi=124 p.arts=34.7 p.cr=8.4 atk=411
on react: +atk 21 self 20s x2 each if mine
# velocitous engine type=handcannon for=lead,help p.agi=124 p.er=37.1 p.atkp=14 atk=411
on took: +dmg 14*n self 20s on=nature if mine & el.heat+el.cryo+el.nature+el.electric>0
# rational-farewell engine type=handcannon for=lead,help need=heat p.str=124 p.heat=34.7 p.skill=28 atk=411
on burst: +atk 44.8 self 15s if mine & by.combo
on react: +atk 44.8 self 15s if mine & el.heat & by.combo
# star-of-tomorrow engine type=handcannon for=lead,help p.str=124 p.er=37.1 p.subp=14 atk=411
on inflict: +dmg 18.2 all 20s if mine
on vuln: +dmg 18.2 all 20s if mine

// Arts Units
# type-42 engine type=arts-unit for=lead only=arcane p.int=156 p.er=46.4 p.atkp=25.6 atk=505
on inflict: +dmg 32 self 20s on=arts if mine & int0>=wil0
on soften: +atk 32 self 20s if mine & el.arts & int0>=wil0; +final 9.6 all 25s on=arts if mine & el.arts & int0<wil0
on burst: +final 1*9.6 all 25s on=arts if mine & int0<wil0
// The attack she begins with is part of the ability that gives her the strength, so it counts for the whole of it.
# frigid-eventide engine type=arts-unit for=lead only=typhoeus p.agi=156 p.atkp=39 p.arts=25.6 atk=505
start: wind=0
on skill: wind=4
on burst: +dmg 6.4 self 30s x4 each on=arts if mine
always: +ap 56 self on=skill,burst
# lone-barge engine type=arts-unit for=lead only=zhuang-fangyi p.wil=156 p.atkp=39 p.electric=25.6 atk=510
on took: +dmg 32 self 20s x2 each on=skill if mine & by.skill & el.burn+el.shock+el.freeze+el.rot>0
on ult: +dmg 64 self 25s on=skill
# delivery-guaranteed engine type=arts-unit for=help only=gilberta p.wil=156 p.er=46.4 p.nature=25.6 atk=500
on status: +dmg 24.8 all 15s on=arts if mine & el.lift & by.combo
# starry-beach engine type=arts-unit for=help only=ardelia p.int=156 p.heal=46.4 p.subp=25.6 atk=495
on took: +final 16 all 25s on=arts if mine & el.rot
# chivalric-virtues engine type=arts-unit for=heal p.wil=156 p.hp=78 p.heal=16 atk=485
on healed: +atk 14.4 all 15s if mine
# detonation-unit engine type=arts-unit for=lead,help p.main=132 p.ap=78 p.subp=16 atk=490
on burst: +final 14.4 all 15s on=arts if mine
# junction-point engine type=arts-unit for=lead,help p.int=156 p.er=46.4 p.nature=11.2 atk=490
on soften: +atk 9.6 self 20s x2 each if mine & el.arts & by.combo; +atk 2.4 allies 20s x2 each if mine & el.arts & by.combo
on inflict: +atk 9.6 self 20s x2 each if mine & by.combo; +atk 2.4 allies 20s x2 each if mine & by.combo
# opus-etch engine type=arts-unit for=lead,help need=nature p.wil=156 p.nature=43.3 p.atkp=11.2 atk=485
on inflict: +dmg 11.2 allies 15s on=arts if mine & el.nature & by.skill
# suffering engine type=arts-unit for=lead need=nature p.agi=156 p.nature=43.3 p.ap=24 atk=490
on burst: +dmg 5.6 self 25s x4 each on=nature if mine
# flickers engine type=arts-unit for=lead need=electric p.wil=156 p.electric=43.3 p.atkp=11.2 atk=490
on amped: +dmg 8.8 self 30s x3 each on=electric if el.electric
# oblivion engine type=arts-unit for=lead p.int=156 p.arts=43.3 p.cr=8 atk=495
on ult: +dmg 38.4 self 15s on=arts
on combo: +dmg 19.2 self 15s on=arts
# monaihe engine type=arts-unit for=lead,help p.wil=124 p.er=37.1 p.mainp=14 p.ap=70 atk=411
# stanza engine type=arts-unit for=lead,help p.int=124 p.atkp=31.2 p.hp=28 atk=411
on ult: +atk 22.4 allies.physical 20s; +atk 22.4*(1-self.heat) allies.heat 20s; +atk 22.4*(1-self.electric) allies.electric 20s; +atk 22.4*(1-self.cryo) allies.cryo 20s; +atk 22.4*(1-self.nature) allies.nature 20s
# arts-identifier engine type=arts-unit for=help p.int=124 p.ap=62 p.hp=28 atk=411
on burst: +dmg 22.4 all 15s on=heat,electric if mine & by.combo
on status: +dmg 22.4 all 15s on=heat,electric if mine & by.combo
# wild-wanderer engine type=arts-unit for=lead,help need=electric p.int=124 p.electric=34.7 p.ap=28 atk=411
on react: +dmg 22.4 all 15s on=physical,electric if mine & el.electric

// Every piece of level 70, fully improved: gloves, armour and kits. "none" belongs to no set.
# aethertech-gloves piece set=aethertech slot=gloves p.agi=84 p.str=55 p.ap=44.9
# aethertech-light-gloves piece set=aethertech slot=gloves p.wil=84 p.agi=55 p.skills=29.9
# aethertech-plating piece set=aethertech slot=armor p.str=113 p.wil=75 p.down=26.9
# aethertech-analysis-band piece set=aethertech slot=kit p.str=41 p.wil=27 p.phys=29.9
# aethertech-stabilizer piece set=aethertech slot=kit p.agi=41 p.str=27 p.ap=53.8
# aethertech-stabilizer-t1 piece set=aethertech slot=kit p.agi=41 p.str=27 p.phys=29.9
# aethertech-watch piece set=aethertech slot=kit p.str=41 p.agi=27 p.skill=53.8
# bonekrusha-gloves piece set=bonekrusha slot=gloves p.wil=84 p.agi=55 p.cryo=24.9 p.electric=24.9
# bonekrusha-wristband piece set=bonekrusha slot=gloves p.str=84 p.agi=55 p.heat=24.9 p.nature=24.9
# bonekrusha-wristband-t1 piece set=bonekrusha slot=gloves p.agi=84 p.str=55 p.cryo=24.9 p.electric=24.9
# bonekrusha-heavy-armor piece set=bonekrusha slot=armor p.agi=113 p.int=75 p.er=16
# bonekrusha-heavy-armor-t1 piece set=bonekrusha slot=armor p.agi=113 p.str=75 p.combo=26.9
# bonekrusha-heavy-armor-t2 piece set=bonekrusha slot=armor p.agi=113 p.str=75 p.cryo=14.9 p.electric=14.9
# bonekrusha-poncho piece set=bonekrusha slot=armor p.wil=113 p.str=75 p.combo=26.9
# bonekrusha-poncho-t1 piece set=bonekrusha slot=armor p.wil=113 p.agi=75 p.er=16
# bonekrusha-figurine piece set=bonekrusha slot=kit p.wil=41 p.agi=27 p.skill=53.8
# bonekrusha-figurine-t1 piece set=bonekrusha slot=kit p.wil=41 p.int=27 p.combo=53.8
# bonekrusha-figurine-t2 piece set=bonekrusha slot=kit p.wil=41 p.int=27 p.skill=53.8
# bonekrusha-mask piece set=bonekrusha slot=kit p.agi=41 p.str=27 p.down=53.8
# bonekrusha-mask-t1 piece set=bonekrusha slot=kit p.agi=41 p.str=27 p.cr=13.5
# bonekrusha-mask-t2 piece set=bonekrusha slot=kit p.agi=41 p.str=27 p.skill=53.8
# deep-rampart-gauntlets piece set=deep-rampart slot=gloves p.agi=84 p.wil=55 p.ap=44.9
# deep-rampart-armor piece set=deep-rampart slot=armor p.agi=113 p.wil=75 p.ap=26.9
# deep-rampart-comms piece set=deep-rampart slot=kit p.agi=41 p.wil=27 p.ap=53.8
# eternal-xiranite-channeling-gloves piece set=eternal-xiranite slot=gloves p.int=84 p.str=55 p.combo=44.9
# eternal-xiranite-gloves piece set=eternal-xiranite slot=gloves p.int=84 p.str=55 p.er=26.7
# eternal-xiranite-gloves-t1 piece set=eternal-xiranite slot=gloves p.int=84 p.wil=55 p.er=26.7
# eternal-xiranite-hands piece set=eternal-xiranite slot=gloves p.wil=84 p.agi=55 p.er=26.7
# eternal-xiranite-hvy-gauntlets piece set=eternal-xiranite slot=gloves p.wil=84 p.str=55 p.er=26.7
# eternal-xiranite-wraps piece set=eternal-xiranite slot=gloves p.wil=84 p.int=55 p.er=26.7
# eternal-xiranite-armor piece set=eternal-xiranite slot=armor p.wil=113 p.int=75 p.ap=26.9
# eternal-xiranite-light-armor piece set=eternal-xiranite slot=armor p.wil=143 p.er=16
# eternal-xiranite-light-armor-t1 piece set=eternal-xiranite slot=armor p.int=113 p.wil=75 p.subp=13.5
# eternal-xiranite-mod-armor piece set=eternal-xiranite slot=armor p.int=113 p.str=75 p.combo=26.9
# eternal-xiranite-overalls piece set=eternal-xiranite slot=armor p.int=113 p.str=75 p.er=16
# eternal-xiranite-auxiliary-arm piece set=eternal-xiranite slot=kit p.wil=41 p.int=27 p.er=32
# eternal-xiranite-bracing-slab piece set=eternal-xiranite slot=kit p.wil=53 p.subp=26.9
# eternal-xiranite-bracing-slab-t1 piece set=eternal-xiranite slot=kit p.wil=41 p.agi=27 p.er=32
# eternal-xiranite-heavy-slab piece set=eternal-xiranite slot=kit p.str=41 p.wil=27 p.er=32
# eternal-xiranite-power-core piece set=eternal-xiranite slot=kit p.int=41 p.str=27 p.er=32
# eternal-xiranite-power-core-t1 piece set=eternal-xiranite slot=kit p.int=41 p.wil=27 p.heal=26.9
# eternal-xiranite-rangefinder piece set=eternal-xiranite slot=kit p.int=41 p.str=27 p.combo=53.8
# frontiers-blight-res-gloves piece set=frontiers slot=gloves p.agi=84 p.int=55 p.skill=44.9
# frontiers-fiber-gloves piece set=frontiers slot=gloves p.wil=84 p.str=55 p.skills=29.9
# frontiers-fiber-gloves-t1 piece set=frontiers slot=gloves p.int=84 p.agi=55 p.er=26.7
# frontiers-hvy-gauntlets piece set=frontiers slot=gloves p.agi=84 p.str=55 p.er=26.7
# frontiers-lite-gloves piece set=frontiers slot=gloves p.wil=84 p.agi=55 p.er=26.7
# frontiers-armor piece set=frontiers slot=armor p.str=113 p.int=75 p.ult=33.6
# frontiers-armor-t1 piece set=frontiers slot=armor p.str=113 p.agi=75 p.skill=26.9
# frontiers-armor-t2 piece set=frontiers slot=armor p.agi=113 p.int=75 p.skill=26.9
# frontiers-armor-t3 piece set=frontiers slot=armor p.agi=113 p.int=75 p.subp=13.5
# frontiers-hvy-steel-plate piece set=frontiers slot=armor p.agi=113 p.str=75 p.er=16
# frontiers-lite-armor piece set=frontiers slot=armor p.wil=113 p.agi=75 p.er=16
# frontiers-protection-suit piece set=frontiers slot=armor p.int=113 p.agi=75 p.er=16
# frontiers-analyzer piece set=frontiers slot=kit p.str=53 p.ult=67.3
# frontiers-comm piece set=frontiers slot=kit p.str=41 p.agi=27 p.combo=53.8
# frontiers-comm-t1 piece set=frontiers slot=kit p.str=41 p.int=27 p.cryo=29.9 p.electric=29.9
# frontiers-composite-rha piece set=frontiers slot=kit p.agi=41 p.str=27 p.subp=26.9
# frontiers-compressed-slab piece set=frontiers slot=kit p.wil=41 p.agi=27 p.ap=53.8
# frontiers-extra-o2-tube piece set=frontiers slot=kit p.agi=41 p.int=27 p.subp=26.9
# frontiers-extra-o2-tube-t1 piece set=frontiers slot=kit p.int=41 p.agi=27 p.subp=26.9
# frontiers-o2-tube piece set=frontiers slot=kit p.wil=53 p.phys=29.9
# grizzled-edge-gauntlets piece set=grizzled-edge slot=gloves p.str=84 p.wil=55 p.ap=44.9
# grizzled-edge-gauntlets-t1 piece set=grizzled-edge slot=gloves p.agi=84 p.str=55 p.ap=44.9
# grizzled-edge-armor piece set=grizzled-edge slot=armor p.str=113 p.wil=75 p.phys=14.9
# grizzled-edge-armor-t1 piece set=grizzled-edge slot=armor p.agi=113 p.str=75 p.ap=26.9
# grizzled-edge-push-knife piece set=grizzled-edge slot=kit p.str=41 p.wil=27 p.phys=29.9
# grizzled-edge-push-knife-t1 piece set=grizzled-edge slot=kit p.agi=41 p.str=27 p.phys=29.9
# hot-work-gauntlets piece set=hot-work slot=gloves p.int=84 p.str=55 p.heat=24.9 p.nature=24.9
# hot-work-gauntlets-t1 piece set=hot-work slot=gloves p.wil=84 p.int=55 p.heat=24.9 p.nature=24.9
# hot-work-gloves piece set=hot-work slot=gloves p.str=84 p.wil=55 p.ap=44.9
# hot-work-hands-ppe piece set=hot-work slot=gloves p.int=84 p.wil=55 p.heat=24.9 p.nature=24.9
# hot-work-exo-rig piece set=hot-work slot=armor p.int=113 p.wil=75 p.heat=14.9 p.nature=14.9
# hot-work-exoskeleton piece set=hot-work slot=armor p.str=113 p.agi=75 p.heat=14.9 p.nature=14.9
# hot-work-insulation-slab piece set=hot-work slot=kit p.int=41 p.wil=27 p.skills=35.9
# hot-work-power-bank piece set=hot-work slot=kit p.str=41 p.agi=27 p.ap=53.8
# hot-work-power-cartridge piece set=hot-work slot=kit p.wil=41 p.int=27 p.ap=53.8
# hot-work-pyrometer piece set=hot-work slot=kit p.int=53 p.skill=53.8
# lynx-gauntlets piece set=lynx slot=gloves p.wil=84 p.str=55 p.heal=22.4
# lynx-gauntlets-t1 piece set=lynx slot=gloves p.wil=84 p.agi=55 p.er=26.7
# lynx-gloves piece set=lynx slot=gloves p.str=84 p.wil=55 p.er=26.7
# lynx-cuirass piece set=lynx slot=armor p.wil=113 p.int=75 p.heal=13.5
# lynx-cuirass-t1 piece set=lynx slot=armor p.wil=113 p.agi=75 p.er=16
# lynx-heavy-armor piece set=lynx slot=armor p.str=113 p.wil=75 p.heal=13.5
# lynx-aegis-injector piece set=lynx slot=kit p.wil=53 p.heal=26.9
# lynx-connector piece set=lynx slot=kit p.str=41 p.wil=27 p.safe=21.2
# lynx-connector-t1 piece set=lynx slot=kit p.str=41 p.wil=27 p.hp=53.8
# lynx-connector-t2 piece set=lynx slot=kit p.str=53 p.hp=53.8
# lynx-slab piece set=lynx slot=kit p.wil=41 p.int=27 p.mainp=26.9
# mi-security-gloves piece set=mi-security slot=gloves p.agi=84 p.str=55 p.skill=44.9
# mi-security-gloves-t1 piece set=mi-security slot=gloves p.agi=84 p.int=55 p.ult=56.1
# mi-security-hands-ppe piece set=mi-security slot=gloves p.int=84 p.agi=55 p.basic=29.9
# mi-security-hands-ppe-t1 piece set=mi-security slot=gloves p.int=84 p.wil=55 p.cr=11.2
# mi-security-armor piece set=mi-security slot=armor p.agi=113 p.str=75 p.ap=26.9
# mi-security-armor-t1 piece set=mi-security slot=armor p.agi=113 p.int=75 p.er=16
# mi-security-overalls piece set=mi-security slot=armor p.int=113 p.agi=75 p.basic=17.9
# mi-security-overalls-t1 piece set=mi-security slot=armor p.int=113 p.wil=75 p.cr=6.7
# mi-security-overalls-t2 piece set=mi-security slot=armor p.wil=113 p.agi=75 p.skill=26.9
# mi-security-armband piece set=mi-security slot=kit p.str=41 p.wil=27 p.cryo=29.9 p.electric=29.9
# mi-security-push-knife piece set=mi-security slot=kit p.wil=41 p.int=27 p.heat=29.9 p.nature=29.9
# mi-security-push-knife-t1 piece set=mi-security slot=kit p.wil=41 p.agi=27 p.skill=53.8
# mi-security-scope piece set=mi-security slot=kit p.agi=41 p.str=27 p.skill=53.8
# mi-security-scope-t1 piece set=mi-security slot=kit p.agi=41 p.int=27 p.cr=13.5
# mi-security-toolkit piece set=mi-security slot=kit p.int=41 p.agi=27 p.cr=13.5
# redeemer-gloves piece set=none slot=gloves p.agi=111 p.ult=58.5
# redeemer-hands piece set=none slot=gloves p.str=111 p.skills=31.2
# rift-trekker-gauntlets piece set=none slot=gloves p.str=111 p.basic=31.2
# rift-trekker-gloves piece set=none slot=gloves p.int=111 p.er=27.9
# rift-trekker-hands piece set=none slot=gloves p.wil=111 p.skill=46.8
# rift-trekker-hvy-gauntlets piece set=none slot=gloves p.agi=111 p.heat=26 p.nature=26
# rift-trekker-lite-wraps piece set=none slot=gloves p.int=111 p.combo=46.8
# rift-trekker-wraps piece set=none slot=gloves p.wil=111 p.cryo=26 p.electric=26
# redeemer-armor piece set=none slot=armor p.int=149 p.er=16.7
# redeemer-plates piece set=none slot=armor p.agi=149 p.basic=18.7
# rift-trekker-heavy-armor piece set=none slot=armor p.str=149 p.ap=28.1
# rift-trekker-hvy-plate piece set=none slot=armor p.str=149 p.cryo=15.6 p.electric=15.6
# rift-trekker-light-armor piece set=none slot=armor p.wil=149 p.heal=14
# rift-trekker-lite-armor piece set=none slot=armor p.wil=149 p.ult=35.1
# rift-trekker-overalls piece set=none slot=armor p.int=149 p.heat=15.6 p.nature=15.6
# rift-trekker-steel-armor piece set=none slot=armor p.agi=149 p.combo=28.1
# redeemer-seal piece set=none slot=kit p.int=55 p.er=33.4
# redeemer-seal-t1 piece set=none slot=kit p.wil=55 p.cr=14
# redeemer-tag piece set=none slot=kit p.str=55 p.safe=21.9
# redeemer-tag-t1 piece set=none slot=kit p.agi=55 p.combo=56.2
# rift-trekker-armor-slab piece set=none slot=kit p.agi=55 p.subp=28.1
# rift-trekker-rock-pick piece set=none slot=kit p.str=55 p.skill=56.2
# rift-trekker-silver-blade piece set=none slot=kit p.agi=55 p.er=33.4
# pulser-labs-gloves piece set=pulser-labs slot=gloves p.wil=84 p.int=55 p.cryo=24.9 p.electric=24.9
# pulser-labs-light-gauntlets piece set=pulser-labs slot=gloves p.wil=84 p.str=55 p.cryo=24.9 p.electric=24.9
# pulser-labs-disruptor-suit piece set=pulser-labs slot=armor p.int=113 p.wil=75 p.ap=26.9
# pulser-labs-light-armor piece set=pulser-labs slot=armor p.wil=113 p.str=75 p.cryo=14.9 p.electric=14.9
# pulser-labs-armor-slab piece set=pulser-labs slot=kit p.wil=41 p.str=27 p.er=32
# pulser-labs-calibrator piece set=pulser-labs slot=kit p.int=53 p.ap=53.8
# pulser-labs-invasion-core piece set=pulser-labs slot=kit p.wil=53 p.ult=67.3
# pulser-labs-probe piece set=pulser-labs slot=kit p.int=41 p.agi=27 p.ap=53.8
# qingbo-gauntlets piece set=qingbo slot=gloves p.agi=84 p.str=55 p.skills=29.9
# qingbo-gloves piece set=qingbo slot=gloves p.int=84 p.wil=55 p.er=26.7
# qingbo-heavy-armor piece set=qingbo slot=armor p.agi=113 p.str=75 p.er=16
# qingbo-light-armor piece set=qingbo slot=armor p.int=113 p.wil=75 p.ap=26.9
# qingbo-bamboo-cutter piece set=qingbo slot=kit p.str=41 p.agi=27 p.heat=29.9 p.nature=29.9
# qingbo-cask piece set=qingbo slot=kit p.int=41 p.wil=27 p.ap=53.8
# qingbo-positioning-kit piece set=qingbo slot=kit p.agi=41 p.str=27 p.skill=53.8
# qingbo-positioning-kit-t1 piece set=qingbo slot=kit p.agi=41 p.str=27 p.phys=29.9
# swordmancer-tac-gauntlets piece set=swordmancer slot=gloves p.agi=84 p.str=55 p.ult=56.1
# swordmancer-tac-gauntlets-t1 piece set=swordmancer slot=gloves p.str=84 p.wil=55 p.ap=44.9
# swordmancer-tac-gloves piece set=swordmancer slot=gloves p.str=84 p.wil=55 p.phys=24.9
# swordmancer-fiber-armor piece set=swordmancer slot=armor p.str=113 p.wil=75 p.phys=14.9
# swordmancer-heavy-armor piece set=swordmancer slot=armor p.agi=113 p.str=75 p.ap=26.9
# swordmancer-heavy-armor-t1 piece set=swordmancer slot=armor p.agi=113 p.str=75 p.phys=14.9
# swordmancer-light-armor piece set=swordmancer slot=armor p.str=113 p.wil=75 p.er=16
# swordmancer-dagger piece set=swordmancer slot=kit p.agi=41 p.str=27 p.ult=67.3
# swordmancer-flint piece set=swordmancer slot=kit p.agi=41 p.str=27 p.phys=29.9
# swordmancer-micro-filter piece set=swordmancer slot=kit p.str=41 p.wil=27 p.phys=29.9
# swordmancer-nav-beacon piece set=swordmancer slot=kit p.str=53 p.ap=53.8
# deepsink-gloves piece set=tide-surge slot=gloves p.int=84 p.wil=55 p.skills=29.9
# tide-surge-gauntlets piece set=tide-surge slot=gloves p.str=84 p.wil=55 p.cryo=24.9 p.electric=24.9
# tide-fall-light-armor piece set=tide-surge slot=armor p.int=113 p.str=75 p.er=16
# tide-fall-light-armor-t1 piece set=tide-surge slot=armor p.int=113 p.wil=75 p.er=16
# wave-swell-heavy-armor piece set=tide-surge slot=armor p.str=113 p.wil=75 p.cryo=14.9 p.electric=14.9
# hanging-river-o2-tube piece set=tide-surge slot=kit p.str=41 p.wil=27 p.cryo=29.9 p.electric=29.9
# turbid-cutting-torch piece set=tide-surge slot=kit p.int=41 p.str=27 p.basic=35.9
# turbid-cutting-torch-t1 piece set=tide-surge slot=kit p.int=41 p.wil=27 p.heat=29.9 p.nature=29.9
# type-50-yinglung-gloves piece set=type-50 slot=gloves p.agi=84 p.int=55 p.combo=44.9
# type-50-yinglung-gloves-t1 piece set=type-50 slot=gloves p.wil=84 p.agi=55 p.combo=44.9
# type-50-yinglung-hands-ppe piece set=type-50 slot=gloves p.int=84 p.str=55 p.combo=44.9
# type-50-yinglung-heavy-armor piece set=type-50 slot=armor p.str=113 p.wil=75 p.phys=14.9
# type-50-yinglung-heavy-armor-t1 piece set=type-50 slot=armor p.agi=113 p.str=75 p.er=16
# type-50-yinglung-heavy-armor-t2 piece set=type-50 slot=armor p.agi=113 p.int=75 p.combo=26.9
# type-50-yinglung-light-armor piece set=type-50 slot=armor p.wil=113 p.str=75 p.skills=17.9
# type-50-yinglung-soft-armor piece set=type-50 slot=armor p.int=113 p.str=75 p.combo=26.9
# type-50-yinglung-beacon piece set=type-50 slot=kit p.int=41 p.str=27 p.combo=53.8
# type-50-yinglung-knife piece set=type-50 slot=kit p.wil=41 p.agi=27 p.combo=53.8
# type-50-yinglung-knife-t1 piece set=type-50 slot=kit p.int=41 p.str=27 p.skills=35.9
# type-50-yinglung-radar piece set=type-50 slot=kit p.str=41 p.wil=27 p.phys=29.9
# type-50-yinglung-radar-t1 piece set=type-50 slot=kit p.agi=41 p.str=27 p.ult=67.3
# type-50-yinglung-radar-t2 piece set=type-50 slot=kit p.agi=41 p.int=27 p.combo=53.8
# xiranflow-gloves piece set=xiranflow slot=gloves p.wil=84 p.int=55 p.cryo=24.9 p.electric=24.9
# xiranflow-light-armor piece set=xiranflow slot=armor p.wil=113 p.int=75 p.cryo=14.9 p.electric=14.9
# xiranflow-baton piece set=xiranflow slot=kit p.wil=41 p.int=27 p.skill=53.8
`;export{e as default};