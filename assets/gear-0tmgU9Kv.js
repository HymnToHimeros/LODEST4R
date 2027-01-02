var e=`// Echo sets (Sonata effects) and weapons in the notation of the kits. In the first line: "only" whose own weapon it is (one copy), "for" who may wear it, "need" which kind of kit it asks for, "n" how many pieces, "stars=5" for five-star weapons anybody can have, "p." what stands on the character's own page. "m." is what the set's usual Echo in the first place gives instead of 12% for the element and 12% for a kind of attack, "gives" that helpers wear one which does something for the next one instead. "hit" says how much that Echo itself does, in % of ATK or ("hit.hp") of HP, "hit.el" with which element.
// "partner 15s" goes to whoever comes next and lasts its full time, "next 15s" ends when they leave: that depends on whether the text says "until switched out". Factors in front (0.8*30) are our guess of how often an effect is there.
# freezing set for=lead el=glacio p.own=10 hit=405
on cast-basic: +dmg 30 self 15s on=glacio
on cast-heavy: +dmg 30 self 15s on=glacio
# molten set for=lead el=fusion p.own=10 hit=405
on cast-skill: +dmg 30 self 15s on=fusion
# thunder set for=lead el=electro p.own=10 hit=405
on cast-skill: +dmg 15 self 15s on=electro
on cast-heavy: +dmg 1*15 self 15s on=electro
# gale set for=lead el=aero p.own=10 hit=405
on intro: +dmg 30 self 15s on=aero
# celestial set for=lead el=spectro p.own=10 hit=243.2
on intro: +dmg 30 self 15s on=spectro
# eclipse set for=lead el=havoc p.own=10 hit=529.2
on cast-basic: +dmg 30 self 15s on=havoc
on cast-heavy: +dmg 30 self 15s on=havoc
# rejuvenating set for=heal m.er=8 hit=0 hit.hp=15.9 hit.el=spectro
on healed: +atk 15 all 30s if mine
on echo: +atk 10 all 20s
# moonlit set for=help p.er=10 m.er=0 hit=310.6 hit.el=havoc
on echo: energy 10; heron=time+15
on outro: +atk 22.5 partner 15s; +dmg 12 partner 15s if time<heron
# lingering set for=lead,help p.atkp=10 m.er=0 hit=528.6 hit.el=electro
on echo: +atk 12 self 15s
always: +atk 5*min(4,floor(stayed/1.5)) self; +dmg 60 self on=outro
# frosty set for=lead el=glacio p.skill=12 hit=405
on cast-skill: +dmg 22.5 self 15s on=glacio
on cast-lib: +dmg 18 self 5s on=skill x2
# radiance set for=lead,help el=spectro need=frazzle p.own=10 hit=356.4
on frazzle/1: +cr 20 self 15s if mine
on ember/1: +cr 20 self 15s if mine
on tick: +dmg 15 self 15s on=spectro if foe.frazzle+foe.ember>=10
# midnight set for=lead,help el=havoc p.own=10 hit=405
on outro: atk 480 as=outro; +dmg 15 partner 15s on=havoc
# empyrean set for=help need=coord p.er=10 m.er=0 hit=405 hit.el=electro
always: +dmg 120 self on=coord; +atk 0.9*20 front
# tidebreaking set for=lead,help need=er p.er=10 hit=368 hit.el=fusion
always: +atk 15 self; +dmg 30 self if er>=250
# welkin set for=lead,help el=aero need=erosion p.own=10 m.own=12 hit=0
on outro: atk 405 as=echo
on erosion: +dmg 15 all 20s on=aero; +dmg 15 self 20s on=aero
# windward set for=lead,help el=aero need=aero p.own=10 m.own=12 hit=0
on outro: atk 405 as=echo if self.fleur==0
on cast-echo: atk 355.7 as=echo if self.fleur>0
always: +dmg 8*self.fleur self on=aero; +cr 10 self if foe.erosion>0; +dmg 30 self on=aero if foe.erosion>0
# clawprint set for=lead,help el=fusion p.own=10 m.own=12 m.lib=12 hit=273.6
on cast-lib: +dmg 15 all 35s on=fusion; +dmg 20 self 35s on=lib
# dream set for=lead need=echo n=3 m.own=12 m.echo=20 hit=457.2
always: +cr 20 self if en<1; +dmg 35 self on=echo if en<1
# crown set for=lead,help need=shield n=3 hit=301
on shielded: +atk 6 self 4s x5; +cd 4 self 4s x5
on bulwark: +atk 6 self 4s x5 if mine; +cd 4 self 4s x5 if mine
# harmony set for=lead,help need=heavy n=3 hit=273.6
on cast-echo: +dmg 30 self 4s on=heavy; +dmg 4.0 all 30s on=echo if real>0; +dmg 4 all 30s x3 on=echo if real==0
# flamewing set for=lead el=fusion need=echo n=3 m.own=12 m.echo=20 hit=273.6
on deals-echo: +cr 20 self 6s on=heavy; ech=time+6
on deals-heavy: +cr 20 self 6s on=echo; hev=time+6
always: +dmg 16 self on=fusion if time<ech & time<hev
# fate set for=lead,help need=bane n=3 m.own=12 m.lib=12 hit=458.6
on echo: atk 200 as=echo
on bane: +atk 20 self 5s if mine; +dmg 30 self 5s on=lib if mine
# neonlight set for=help el=spectro p.own=10 m.er=0 hit=273.6 hit.el=spectro
on echo: laser=time+15
on outro: +dmg 10 partner 15s if time<laser; +atk 15+min(15,0.3*p.tbb) next 15s
# halo set for=heal m.er=10 hit=351 hit.el=fusion
on healed: +atk min(25,0.2*(100+bu)) all 4s if mine
# gilded set for=lead el=spectro p.own=10 hit=161
on deals-basic: +dmg 30 self 5s on=spectro
on cast-lib: gild=1
on leave: gild=0
always: +dmg 40 self on=basic if gild>0
# trailblazing set for=lead,help el=fusion need=burst,rup p.own=10 m.er=0 hit=273.6
always: +dmg 25*self.sigil self on=lib
on burst: +cr 20 self 8s if mine; +dmg 20 self 8s on=fusion if mine
on shift: +cr 20 self 8s if mine; +dmg 20 self 8s on=fusion if mine
# chromatic set for=help el=fusion need=burst p.own=10 m.er=0 hit=273.6
on echo: trick=time+15
on burst: +dmg 10 self 15s on=fusion if mine
on outro: +dmg 25 partner 15s on=fusion; +dmg 12 partner 15s on=fusion if time<trick
# truename set for=lead,help el=aero need=echo p.own=10 m.own=12 m.echo=20 hit=273.6
on deals-echo: +cr 20 self 5s on=echo; +dmg 15 self 5s on=aero
# snowfall set for=lead,help el=glacio need=chafe p.own=10 m.own=12 m.lib=12 gives hit=273.6
on chafe: +dmg 10 self 15s on=glacio if mine; snow=1 if mine & time>=fall; fall=time+25 if mine & time>=fall
on deals-lib: cold=time+6 if snow>0; ext=6 if snow>0; snow=0; cold+4 if time<cold & ext>0; ext-1 if time<cold & ext>0
always: +cr 25 self if time<cold
on outro: +dmg 25 partner 15s on=glacio if snow>0; +dmg 12 partner 15s on=glacio if lead==0; snow=0
# reel set for=help need=rup,str p.atkp=10 m.er=0 hit=405 hit.el=spectro
on echo: moth=time+15
on outro: +atk 12 partner 15s if time<moth
always: +tbb 20 all
# shattered set for=lead,help need=hack n=1 m.cr=15 hit=164.2
always: +dmg 35 self on=basic,heavy
# feathered set for=lead,help need=bane,chafe p.er=10 m.own=12 m.heavy=12 gives hit=237.6
on bane: +cr 20 self 15s if mine; +dmg 35 self 15s on=heavy if mine
on chafe: +atk min(25,0.1*er) all 10s if mine
# purge set for=lead el=aero need=str p.own=10 m.own=20 hit=405
always: +cd 20 self; +dmg 30 self on=aero
# lamp set for=lead only=jingran p.hpp=10 m.own=12 m.heavy=12 hit=0 hit.hp=10.2
always: +cr 5*min(4,floor(stayed/0.5)) self; +dmg 15 self on=fusion if stayed>=2
# vigil set for=lead,help el=electro need=flare,unison p.own=10 m.own=20 gives hit=273.6
on echo: fray=time+15
on outro: +dmg 12 partner 15s on=electro if time<fray & lead==0
on flare: +cr 15 self 30s if mine; +dmg 22.5 self 30s on=electro if mine
on unison: +cr 15 self 30s if mine; +dmg 22.5 self 30s on=electro if mine
on answers: +cr 15 self 30s if mine; +dmg 22.5 self 30s on=electro if mine
# flash set for=help el=electro need=flare p.own=10 m.er=0 hit=273.5
on echo: fray=time+15
on flare: +dmg 10 self 15s on=electro if mine
on outro: +dmg 25 partner 15s on=electro; +dmg 12 partner 15s on=electro if time<fray
# yearning set for=heal m.er=10 hit=273.6 hit.el=fusion
on healed: +atk 10 all 30s if mine; +atk 15 each.gains 30s if mine; +atk 15 each.unison 30s if mine & team.unison>1
# thorns set for=help need=cnc p.fus=10 m.er=0 hit=273.6 hit.el=fusion
on echo: pole=time+15
on outro: +atk 40 next 15s; +atk 10 partner 15s if time<pole
# tomorrow set for=help only=lucielle m.er=10 hit=0 hit.hp=17.1
on healed: +dmg min(25,0.1*er) all 30s if mine

// 4-star weapons, all five copies
# discord engine type=broadblade for=help,lead atk=337.5 p.er=51.8
on es/20: con 16
# overture engine type=sword for=help,lead atk=337.5 p.er=51.8
on es/20: con 16
# cadenza engine type=pistols for=help,lead atk=337.5 p.er=51.8
on es/20: con 16
# marcato engine type=gauntlets for=help,lead atk=337.5 p.er=51.8
on es/20: con 16
# variation engine type=rectifier for=help,lead atk=337.5 p.er=51.8
on es/20: con 16
# waning-redshift engine type=broadblade for=help,lead atk=462.5 p.atkp=18.2
on es/20: energy 10 self; +atk 20 self 16s
# endless-collapse engine type=sword for=help,lead atk=462.5 p.atkp=18.2
on es/20: energy 10 self; +atk 20 self 16s
# relativistic-jet engine type=pistols for=help,lead atk=462.5 p.atkp=18.2
on es/20: energy 10 self; +atk 20 self 16s
# celestial-spiral engine type=gauntlets for=help,lead atk=462.5 p.atkp=18.2
on es/20: energy 10 self; +atk 20 self 16s
# fusion-accretion engine type=rectifier for=help,lead atk=462.5 p.atkp=18.2
on es/20: energy 10 self; +atk 20 self 16s
# meditations-on-mercy engine type=broadblade for=help,lead atk=462.5 p.atkp=18.2 need=neg
on tick: mer=0 if time>=mert; mert=time+10 if front>0 & foe.frazzle+foe.erosion+foe.burst+foe.chafe+foe.flare+foe.bane>0; mer=min(4,mer+1) if front>0 & foe.frazzle+foe.erosion+foe.burst+foe.chafe+foe.flare+foe.bane>0
always: +atk 8*mer self
# fables-of-wisdom engine type=sword for=help,lead atk=462.5 p.atkp=18.2 need=neg
on tick: mer=0 if time>=mert; mert=time+10 if front>0 & foe.frazzle+foe.erosion+foe.burst+foe.chafe+foe.flare+foe.bane>0; mer=min(4,mer+1) if front>0 & foe.frazzle+foe.erosion+foe.burst+foe.chafe+foe.flare+foe.bane>0
always: +atk 8*mer self
# romance-in-farewell engine type=pistols for=help,lead atk=462.5 p.atkp=18.2 need=neg
on tick: mer=0 if time>=mert; mert=time+10 if front>0 & foe.frazzle+foe.erosion+foe.burst+foe.chafe+foe.flare+foe.bane>0; mer=min(4,mer+1) if front>0 & foe.frazzle+foe.erosion+foe.burst+foe.chafe+foe.flare+foe.bane>0
always: +atk 8*mer self
# legend-of-drunken-hero engine type=gauntlets for=help,lead atk=462.5 p.atkp=18.2 need=neg
on tick: mer=0 if time>=mert; mert=time+10 if front>0 & foe.frazzle+foe.erosion+foe.burst+foe.chafe+foe.flare+foe.bane>0; mer=min(4,mer+1) if front>0 & foe.frazzle+foe.erosion+foe.burst+foe.chafe+foe.flare+foe.bane>0
always: +atk 8*mer self
# waltz-in-masquerade engine type=rectifier for=help,lead atk=462.5 p.atkp=18.2 need=neg
on tick: mer=0 if time>=mert; mert=time+10 if front>0 & foe.frazzle+foe.erosion+foe.burst+foe.chafe+foe.flare+foe.bane>0; mer=min(4,mer+1) if front>0 & foe.frazzle+foe.erosion+foe.burst+foe.chafe+foe.flare+foe.bane>0
always: +atk 8*mer self
# broadblade-41 engine type=broadblade for=help atk=412.5 p.er=32.4
always: +atk 0.8*24 self
# helios-cleaver engine type=broadblade for=lead atk=412.5 p.atkp=30.4
on cast-skill: hel=time+14 if time>=hel-2
always: +atk 6*min(4,floor((14-hel+time)/2)) self if time<hel
# autumntrace engine type=broadblade for=lead atk=412.5 p.cr=20.2
on tick: aut=0 if time>=autt; autt=time+7 if front>0; aut=min(5,aut+1) if front>0
always: +atk 12.8*aut self
# aureate-zenith engine type=broadblade for=lead atk=412.5 p.cd=40.5
on ult: +atk 23 self 15s; +dmg 34.5 self 15s on=heavy
# somnoire-anchor engine type=sword for=lead atk=462.5 p.atkp=18.2
on tick: his=min(10,his+1) if front>0
on leave: his=0
always: +atk 4*his self; +cr 12 self if his>=10
# commando-of-conviction engine type=sword for=lead,help atk=412.5 p.atkp=30.4
on intro: +atk 30 self 15s
# lunar-cutter engine type=sword for=lead atk=412.5 p.atkp=30.4
on enter: oath=6 if time>=oat; oat=time+12 if time>=oat; oad=0
on tick: oad+1; oath=max(0,oath-1) if oad>=2; oad=0 if oad>=2
always: +atk 4*oath self
# lumingloss engine type=sword for=lead atk=387.5 p.atkp=36.4
on es: +dmg 64 self 10s on=basic,heavy
# feather-edge engine type=sword for=lead atk=412.5 p.cr=20.2
on ult: +atk 23 self 15s; +dmg 34.5 self 15s on=lib
# pistols-26 engine type=pistols for=lead,help atk=387.5 p.atkp=36.4
always: +atk 0.7*24 self
# undying-flame engine type=pistols for=lead,help atk=412.5 p.atkp=30.4
on intro: +dmg 40 self 15s on=skill
# novaburst engine type=pistols for=lead atk=412.5 p.atkp=30.4
always: +atk 0.7*24 self
# thunderbolt engine type=pistols for=lead atk=387.5 p.atkp=36.4
on tick: thb=0 if time>=thbt; thbt=time+10 if front>0; thb=min(3,thb+1) if front>0
always: +dmg 23*thb self on=skill
# solar-flame engine type=pistols for=lead atk=412.5 p.cr=20.2
on tick: sol4=0 if time>=sol4t; sol4t=time+7 if front>0; sol4=min(4,sol4+1) if front>0
always: +atk 7.2*sol4 self; +dmg 7.2*sol4 self on=heavy
# gauntlets-21d engine type=gauntlets for=help atk=387.5 p.er=38.9
always: +atk 0.6*16 self
# amity-accord engine type=gauntlets for=help atk=337.5 p.defp=61.5
on intro: +dmg 40 self 15s on=lib
# hollow-mirage engine type=gauntlets for=lead,help atk=412.5 p.atkp=30.4
on ult: +atk 0.7*15 self; +def 0.7*15 self
# stonard engine type=gauntlets for=lead,help atk=412.5 p.cr=20.2
on es: +dmg 54 self 15s on=lib
# aether-strike engine type=gauntlets for=lead atk=412.5 p.cd=40.5
on ult: +atk 23 self 15s; +dmg 34.5 self 15s on=lib
# dauntless-evernight engine type=broadblade for=help atk=337.5 p.defp=61.5
on intro: +atk 16 self 15s; +def 30 self 15s
# call-of-the-abyss engine type=rectifier for=help atk=337.5 p.er=51.8
# oceans-gift engine type=rectifier for=lead,help atk=462.5 p.atkp=18.2 need=frazzle
on tick: gift=0 if time>=giftt; giftt=time+6 if front>0 & foe.frazzle>0; gift=min(4,gift+1) if front>0 & foe.frazzle>0
always: +dmg 10*gift self on=spectro
# rectifier-25 engine type=rectifier for=help atk=337.5 p.er=51.8
on es: +atk 24 self 10s
# jinzhou-keeper engine type=rectifier for=lead,help atk=387.5 p.atkp=36.4
on intro: +atk 16 self 15s; +hp 20 self 15s
# comet-flare engine type=rectifier for=help atk=412.5 p.hpp=30.4
# augment engine type=rectifier for=lead,help atk=412.5 p.cr=20.2
on ult: +atk 48 self 15s
# radiant-dawn engine type=rectifier for=lead atk=412.5 p.cd=40.5
on es: +atk 28.8 self 10s; +dmg 28.8 self 10s on=basic

// 5-star weapons everybody can get, one copy
# lustrous-razor engine type=broadblade for=help,lead atk=587.5 p.atkp=36.4 p.er=12.8 stars=5
on cast-skill: +dmg 7 self 12s on=lib x3
# emerald-of-genesis engine type=sword for=help,lead atk=587.5 p.cr=24.3 p.er=12.8 stars=5
on cast-skill: +atk 6 self 10s x2
# static-mist engine type=pistols for=help,lead atk=587.5 p.cr=24.3 p.er=12.8 stars=5
on outro: +atk 10 next 14s
# abyss-surges engine type=gauntlets for=help,lead atk=587.5 p.atkp=36.4 p.er=12.8 stars=5
on cast-skill: +dmg 10 self 8s on=basic
on cast-basic: +dmg 10 self 8s on=skill
# cosmic-ripples engine type=rectifier for=help,lead atk=500 p.atkp=54 p.er=12.8 stars=5
on cast-basic: +dmg 16 self 8s on=basic
# radiance-cleaver engine type=broadblade for=help,lead atk=587.5 p.cd=48.6 p.atkp=12 need=str stars=5
always: +dmg 24 self on=lib if foe.strain>0
# laser-shearer engine type=sword for=help,lead atk=587.5 p.er=38.9 p.atkp=12 need=str stars=5
always: +dmg 24 self on=skill if foe.strain>0
# boson-astrolabe engine type=rectifier for=help,lead atk=525 p.er=38.9 p.atkp=12 stars=5
on tune: +atk 12 self 14s; +dmg 12 self 14s on=basic
# phasic-homogenizer engine type=pistols for=help,lead atk=587.5 p.cd=48.6 p.atkp=12 stars=5
on tune: +dmg 20 self 14s
# pulsation-bracer engine type=gauntlets for=help,lead atk=587.5 p.cr=24.3 p.atkp=12 need=str stars=5
always: +dmg 24 self on=basic if foe.strain>0
// Weapons made for one character, one copy
# ages-of-harvest engine type=broadblade for=lead atk=587.5 p.cr=24.3 p.own=12 only=jinhsi
on cast-intro: +dmg 24 self 12s on=skill
on cast-skill: +dmg 24.0 self 12s on=skill
# azure-oath engine type=sword for=lead atk=587.5 p.cr=24.3 p.own=12 only=yangyang-xuanling
on bane: +amp 36 self 8s on=heavy if mine; +pen 12 self 8s on=heavy if mine
# blazing-brilliance engine type=sword for=lead atk=587.5 p.cd=48.6 p.atkp=12 only=changli
on cast-skill: fe=min(14,fe+5)
on tick: fe=min(14,fe+2) if front; fend=time+12 if fe>=14 & fend==0; fe=0 if fend>0 & time>=fend; fend=0 if time>=fend
always: +dmg 4*fe self on=skill
# blazing-justice engine type=gauntlets for=lead atk=587.5 p.cd=48.6 p.atkp=12 only=zani
on cast-basic: +pen 8 self 6s; +amp 50 self 6s on=frazzle
# bloodpacts-pledge engine type=sword for=help atk=587.5 p.er=38.9 only=rover-aero
on healed: +dmg 26 self 6s on=skill if mine
on flow: +amp 26 front 30s on=aero
# blooming-jadehaven engine type=rectifier for=lead atk=587.5 p.cr=24.3 p.own=12 only=hsin
always: +amp 36 self on=skill; +res 10 self on=skill; +amp 30 all on=flare
# daybreakers-spine engine type=gauntlets for=lead atk=587.5 p.cr=24.3 p.atkp=12 only=luuk-herssen
on deals-basic: +dmg 20 self 4s on=spectro
always: +amp 20 self on=basic if front; +pen 10 self on=basic if front
# defiers-thorn engine type=sword for=lead atk=412.5 p.hpp=84.2 only=cartethyia
always: +pen 8 self; +amp 20 self if foe.erosion>0
# emerald-sentence engine type=sword for=help atk=587.5 p.cr=24.3 p.atkp=12 only=qiuyuan
on cast-intro: +dmg 20 all 30s on=echo
on cast-echo: +dmg 30 self 12s on=heavy x2
# everbright-polestar engine type=sword for=lead atk=587.5 p.cr=24.3 p.own=12 only=aemeath
on burst: +pen 32 self 8s on=lib if mine; +res 10 self 8s on=lib if mine
on shift: +pen 32 self 8s on=lib if mine; +res 10 self 8s on=lib if mine
# firstlights-herald engine type=rectifier for=help atk=412.5 p.er=77 p.hpp=12 only=suisui
on ult/20: con 8
on outro: +atk 20 all 6s
always: +atk 20 all if stayed>=1
# forged-dwarf-star engine type=rectifier for=help atk=500 p.cr=36 p.atkp=12 only=denia
always: +dmg 36 self on=lib; +atk 24 each.burst if strain==0; +atk 24.0 each.str if strain>0
# freeze-frame engine type=rectifier for=help atk=587.5 p.cr=24.3 p.atkp=12 only=lucilla
on chafe: +dmg 30 self 12s if mine; +atk 24 all 30s if mine
# frostburn engine type=sword for=lead atk=587.5 p.cr=24.3 p.atkp=12 only=hiyuki
on chafe: +amp 28 self 8s on=glacio if mine; +pen 10 self 8s on=lib if mine; +amp 20 all 6s on=chafe if mine&front
# glint-of-clouds engine type=sword for=lead atk=500 p.cr=36 p.atkp=12 only=qingxiao
always: +dmg 56 self; +pen 10 self
# kumokiri engine type=broadblade for=help atk=500 p.cr=36 p.atkp=12 only=chisa
always: +dmg 24 self on=lib
on frazzle: +dmg 24 who 15s
on erosion: +dmg 24 who 15s
on burst: +dmg 24 who 15s
on chafe: +dmg 24 who 15s
on flare: +dmg 24 who 15s
on bane: +dmg 24 who 15s
# lethean-elegy engine type=rectifier for=lead atk=587.5 p.cr=24.3 p.atkp=12 only=phrolova
always: +dmg 32 self on=skill; +amp 32 self on=echo; +pen 8 self
# meow engine type=pistols for=help atk=412.5 p.er=77 p.hpp=12 only=lucielle
on ult/20: con 8
on ult: +atk 20 all 30s
# lullaby engine type=pistols for=help atk=412.5 p.er=77 p.hpp=12 only=lily
on ult/20: con 8
on outro: sooth=time+30
always: +atk 16 each.gains if time<sooth; +atk 16 each.unison if time<sooth & team.unison>1; +dmg 24 all on=echo if time<sooth
# luminous-hymn engine type=rectifier for=lead atk=500 p.cr=36 p.atkp=12 only=phoebe
always: +dmg 42 self on=basic,heavy if foe.frazzle>0
on outro: +amp 30 all 30s on=frazzle
# lux-and-umbra engine type=pistols for=lead atk=587.5 p.cd=48.6 p.atkp=12 only=galbrena
always: +amp 24 self on=heavy,echo; +pen 8 self
# moongazers-sigil engine type=gauntlets for=help atk=500 p.cr=36 p.atkp=12 only=iuno
on cast-intro: +dmg 20 self 15s on=lib
on cast-lib: +dmg 20 self 15s on=lib
always: +pen 36 self on=lib
# nightmares-desire engine type=rectifier for=help atk=587.5 p.cr=24.3 p.atkp=12 only=anna
on cast-skill: +dmg 12 self 8s on=basic
on pyre: +dmg 24 self 30s on=fusion; +dmg 24 all 30s
# red-spring engine type=sword for=lead atk=587.5 p.cr=24.3 p.atkp=12 only=camellya
always: +dmg 30 self on=basic
on eph: +dmg 40 self 10s on=basic
# rime-draped-sprouts engine type=rectifier for=help atk=500 p.cd=72 p.atkp=12 only=zhezhi
on cast-skill: +dmg 12 self 6s on=basic x3
on outro: +dmg 52 self 27s on=coord
# skull-thrasher engine type=pistols for=help atk=500 p.cd=72 p.atkp=12 only=rebecca
on cast-intro: +dmg 24 self 14s on=basic
always: +dmg 12 self on=basic; +atk 24 all
# solsworn-ciphers engine type=gauntlets for=lead atk=587.5 p.cd=48.6 p.atkp=12 only=sigrika
on cast-intro: +amp 32 self 15s on=echo
on cast-echo: +amp 32 self 15s on=echo
always: +pen 10 self
# spectral-trigger engine type=pistols for=lead atk=587.5 p.cd=48.6 p.atkp=12 only=lucy
on cast-skill: +dmg 20 self 14s x2
always: +amp 30 self on=heavy if front; +pen 10 self on=heavy if front
# spectrum-blaster engine type=pistols for=help atk=587.5 p.cr=24.3 p.atkp=12 only=lynae
always: +dmg 36 self on=basic
on spark: +dmg 24 all 30s
# starfield-calibrator engine type=broadblade for=help atk=412.5 p.er=77 p.defp=16 only=mornye
on ult/20: con 8
on healed: +cd 20 all 4s if mine
# stellar-symphony engine type=rectifier for=help atk=412.5 p.er=77 p.hpp=12 only=the-shorekeeper
on ult/20: con 8
on es: +atk 14 all 30s
# stringmaster engine type=rectifier for=help atk=500 p.cr=36 p.own=12 only=yinlin
always: +atk 24 self; +atk 12 self if front==0
# the-last-dance engine type=pistols for=lead atk=500 p.cd=72 p.atkp=12 only=carlotta
on cast-intro: +dmg 48 self 5s on=skill
on cast-lib: +dmg 48 self 5s on=skill
# thousandfold-deliverance engine type=broadblade for=lead atk=412.5 p.hpp=72.2 p.own=12 only=jingran
always: +cd 4*min(6,1+floor(stayed/0.5)) self if front; +cr 12 self on=heavy if stayed>=2.5; +pen 30 self on=heavy if stayed>=1
# thunderflare-dominion engine type=broadblade for=lead atk=675 p.cr=12.1 p.atkp=12 only=augusta
on cast-intro: +dmg 20 self 15s on=heavy
on cast-skill: +dmg 20 self 15s on=heavy
on shielded: +pen 7.2 self 7s x5 on=heavy
on bulwark: +pen 7.2 self 7s x5 on=heavy if mine
# tragicomedy engine type=gauntlets for=help atk=587.5 p.cr=24.3 p.atkp=12 only=roccia
on cast-basic: +dmg 48 self 3s on=heavy
on cast-intro: +dmg 48 self 3s on=heavy
# unflickering-valor engine type=sword for=lead atk=412.5 p.er=77 p.cr=8 only=brant
on cast-lib: +dmg 24 self 10s on=basic
always: +dmg 24 self on=basic
# unspoken-rue engine type=sword for=help atk=587.5 p.cr=24.3 p.atkp=12 only=suoming
on unison: +dmg 30 self 30s on=electro if mine; +dmg 24 all 30s on=electro if mine & lead==0; +dmg 24 self now on=electro if mine & lead>0
on paid: +dmg 40 self 14s on=electro if mine
# verdant-summit engine type=broadblade for=lead atk=587.5 p.cd=48.6 p.own=12 only=jiyan
on cast-intro: +dmg 24 self 14s on=heavy x2
on cast-lib: +dmg 24 self 14s on=heavy x2
# veritys-handle engine type=gauntlets for=lead atk=587.5 p.cr=24.3 p.own=12 only=xiangli-yao
on cast-lib: +dmg 48 self 20s on=lib
# whispers-of-sirens engine type=rectifier for=help atk=500 p.cd=72 p.atkp=12 only=cantarella
on any-echo: drm=min(2,drm+1) if mine
on leave: drm=0
always: +dmg 40 self on=basic if drm>0; +res 12 self if drm>1
# wildfire-mark engine type=broadblade for=lead atk=587.5 p.cd=48.6 p.atkp=12 only=lupa
on cast-intro: +dmg 24 self 10s on=lib
on cast-lib: +dmg 24 self 10s on=lib
on claw: +dmg 24 all 30s on=fusion
# woodland-aria engine type=pistols for=help atk=500 p.cr=36 p.atkp=12 only=ciaccona
on erosion: +dmg 24 self 10s if mine
always: +res 10 all on=aero if foe.erosion>0
`;export{e as default};