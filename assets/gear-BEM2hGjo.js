var e=`// Disc sets and W-Engines in the notation of the kits. "for" says who may wear them, "p." is what stands on the character's own page. Whoever has a W-Engine of their own ("only") wears that one, not refined; A-rank agents wear the A-rank ones everybody can get, fully refined.
// woodpecker... : two pieces under p., four pieces below.
# woodpecker set for=crit p.cr=8
always: +atk 0.85*24 self
# puffer set for=crit p.pen=8
always: +dmg 20 self on=ult; +atk 0.25*15 self
# shockstar set for=stun p.impp=6
always: +daze 20 self on=basic,dash,counter
# freedom set for=ano,anohelp p.ap=30
on ex: +bu 20 all 8s
# hormone set for=crit,ano p.atkp=10
always: +atk 0.4*25 self
# soulrock set for=none p.defp=16
# swing set for=help p.erp=20
on chain: +dmg 15 all 12s
on ult: +dmg 15 all 12s
# chaosjazz set for=ano,anohelp p.ap=30
always: +dmg 15 self on=fire,electric; +dmg 20 self on=ex,assist if front==0
# protopunk set for=shield p.hp=0
on any-parry: +dmg 15 all 10s
# inferno set for=crit el=fire p.own=10
always: +cr 28 self if is.fire
# chaotic set for=crit,ano el=ether p.own=10
always: +cd 20+0.7*33*(is.ether>0) self
# thunder set for=crit,ano el=electric p.own=10
always: +atk 28 self if is.electric
# polar set for=crit el=ice p.own=10
always: +dmg 20 self on=basic,dash
on anomaly: +dmg 20 self 12s on=basic,dash if el.ice+el.frost>0
# fanged set for=crit,ano el=physical p.own=10
on anomaly: +dmg 35 self 12s if el.physical
# branch set for=crit p.cd=16
always: +cd 30 self if am0>=115
on anomaly: +cr 12 self 15s if el.ice+el.frost>0
# astral set for=help p.atkp=10
always: +dmg 0.6*24 front
# shadow set for=after p.afterp=15
always: +dmg 15 self on=after,dash; +atk 0.9*12 self; +cr 0.9*12 self
# phaethon set for=ano p.amp=8
on any-ex: +ap 45 self 8s
on ally-ex: +dmg 25 self 8s on=ether
# yunkui set for=sheer p.hpp=10
always: +cr 0.9*12 self; +sheer 0.8*10 self
# summit set for=stun p.daze=6
on ex: +cd 15+15*(cr>=50) all 15s
on chain: +cd 15+15*(cr>=50) all 15s
# dawn set for=crit p.basicp=15
always: +dmg 15 self on=basic; +dmg 20 self on=basic; +dmg 0.9*20 self on=basic if self.attack
# moonlight set for=support p.erp=20
on ex: +dmg 18 all 25s
on ult: +dmg 18 all 25s
# whitewater set for=crit el=physical p.own=10
on veil: +cr 10 self 45s; +cr 10 self 30s if self.attack; +atk 10 self 30s if self.attack
# shining set for=ano,anohelp el=ether p.own=10
always: +ap 0.8*36 self
on open: +dmg 25 self 18s
# bunny set for=defense p.hpp=10
on ex: +dmg 6 all 25s x3
on any-parry: +dmg 6 all 25s x3
# chained set for=ano el=ice p.own=10
on bloom: +ap 48 self 30s if mine
on anomaly: +ano 16 self 30s if mine & el.ice+el.frost>0; +dis 16 self 30s if mine & el.ice+el.frost>0
# salon set for=ano,anohelp el=wind p.own=10
on ex: +ap 25 self 40s x2
on anomaly: +dmg 18 self 40s if mine & el.wind
# skyablaze set for=crit el=ether p.own=10
always: +cd 30 self; +atk 0.9*10 self
# feathered set for=ano,anohelp p.ap=30
always: +ap 50 self; +mult 15 self on=flash
# rose set for=sharp p.defp=16
always: +dmg 15 self; +cr 8 self if def0>=1000; +cr 8 self if def0>=1800
# monument set for=sharp p.defp=16
always: +cr 12 self; +shred 20 self on=fire
# bloodwing set for=stun p.erp=20
always: +cd 30 self; +daze 5 self
on ex: +dmg 8 each.armorer 25s if cr>=50
on chain: +dmg 8 each.armorer 25s if cr>=50

// W-Engines
# street-superstar engine for=attack atk=594 p.atkp=25
always: +dmg 0.8*72 self on=ult
# starlight-engine engine for=attack atk=594 p.atkp=25
always: +atk 0.5*19.2 self
# gilded-blossom engine for=attack atk=594 p.atkp=25
always: +atk 9.6 self; +dmg 24 self on=ex
# marcato-desire engine for=attack atk=594 p.cr=20
always: +atk 0.8*9.6 self; +atk 0.8*9.6 self if is.any
# housekeeper engine for=attack atk=624 p.atkp=25
always: +er 0.72*(front==0) self; +dmg 0.3*72 self on=physical
# starlight-engine-replica engine for=attack atk=624 p.atkp=25 only=billy-kid stars=4
always: +dmg 0.9*57.6 self on=physical
# drill-rig-red-axis engine for=attack atk=624 p.erp=50
always: +dmg 0.6*80 self on=basic,dash if self.electric
# cannon-rotor engine for=attack atk=594 p.cr=20
always: +atk 12 self
on act/6: atk 200 as=dot
# demara-battery-mark-ii engine for=stun atk=624 p.impp=15
always: +dmg 24 self on=electric
# steam-oven engine for=stun atk=594 p.erp=50
always: +imp 0.8*25.6 self
# precious-fossilized-core engine for=stun atk=594 p.impp=15
always: +daze 0.5*16+0.25*16 self
# the-simmering-pot engine for=stun atk=594 p.impp=15
always: +daze 0.7*11.5 self; +dmg 0.7*11.5 self
# box-cutter engine for=stun atk=624 p.impp=15
always: +daze 0.5*16 self; +dmg 0.5*24 self on=physical
# six-shooter engine for=stun atk=594 p.impp=15
always: +daze 0.8*38.4 self on=ex
# rainforest-gourmet engine for=anomaly atk=594 p.ap=75
always: +atk 0.6*40 self
# weeping-gemini engine for=anomaly atk=594 p.atkp=25
always: +ap 48*min(4,1+0.3*anomalies) self if anomalies>0
# electro-lip-gloss engine for=anomaly atk=594 p.ap=75
always: +atk 16 self if is.any; +dmg 25 self if is.any
# roaring-ride engine for=anomaly atk=624 p.atkp=25
always: +atk 0.5*12.8 self; +ap 0.5*64 self; +bu 0.5*40 self
# boisterous-echoes engine for=anomaly atk=594 p.ap=75
always: +dmg 20 self if is.any
# slice-of-time engine for=support atk=594 p.pen=20
on any-ex/12: dec 48 all; energy 1.1 self
on any-chain/12: dec 55 all; energy 1.1 self
on any-assist/12: dec 40 all; energy 1.1 self
# the-vault engine for=support atk=624 p.erp=50
always: +dmg 0.25*24 all if self.ether; +er 0.2 self if self.ether
# bashful-demon engine for=support atk=624 p.atkp=25
always: +dmg 24 self on=ice
on ex: +atk 3.2 all 12s x4
# kaboom-the-cannon engine for=support atk=624 p.erp=50
always: +atk 0.8*12 all
# unfettered-game-ball engine for=support atk=594 p.erp=50
always: +cr 0.6*20 all
# original-transmorpher engine for=defense atk=594 p.hpp=25
always: +hp 12.5 self; +imp 0.8*16 self
# bunny-band engine for=defense atk=594 p.defp=40
always: +hp 12.8 self; +atk 0.5*16 self
# spring-embrace engine for=defense atk=594 p.atkp=25
always: +er 0.1 self
# reel-projector engine for=defense atk=594 p.impp=15
# big-cylinder engine for=defense atk=624 p.defp=40
on act/7.5: def 960 as=dot
# peacekeeper-specialized engine for=defense atk=624 p.atkp=25
always: +er 0.6*0.64 self; +bu 55 self on=ex,assist
# tremor-trigram-vessel engine for=defense atk=624 p.atkp=25
always: +dmg 40 self on=ex,ult
on tick/5: energy 3.2 self
# puzzle-sphere engine for=rupture atk=594 p.atkp=25
always: +cd 0.8*25.6 self; +dmg 0.5*32 self on=ex
# radiowave-journey engine for=rupture atk=594 p.hpp=25
on chain: +sf 128 self 12s x3 each
on ult: +sf 128 self 12s x3 each
# cauldron-of-clarity engine for=rupture atk=594 p.hpp=25
always: +dmg 0.9*19.2 self; +cr 0.9*10.4 self
# grill-o-wisp engine for=rupture atk=624 p.hpp=25
always: +dmg 24 self on=fire
on loss: +cr 24 self 5s
# catty-luck engine for=armorer atk=356 p.defp=40
always: +def 12+0.9*12 self
# bloodmarrow-coffer engine for=armorer atk=356 p.cr=20
always: +dmg min(40,0.8*max(0,cr+0.35*cd0-100)) self
# candlelit-scheme engine for=armorer atk=356 p.defp=40
always: +dmg 0.8*24 self

// Everybody's own W-Engine, as it comes: refined once.
# practiced-perfection engine for=anomaly atk=713 p.atkp=30 only=alice
always: +amf 60 self; +dmg 40 self on=physical
# severed-innocence engine for=attack atk=713 p.cd=48 only=anby-demara-soldier-0
always: +cd 60 self; +dmg 20 self on=electric
# angel-in-the-shell engine for=anomaly atk=713 p.amp=30 only=aria
always: +ap 90 self; +dmg 20 self if front & is.any; +ano 10 self if front
# elegant-vanity engine for=support atk=713 p.atkp=30 only=astra-yao
on swap/5: energy 5 self
on spent: +dmg 10 all 20s x2 if mine & n>=25
# wrathful-vajra engine for=rupture atk=713 p.hpp=30 only=banyue
always: +cr 20 self
on ex: +sheer 9 self 20s x2 each on=fire
# starlight-rider-faceplate engine for=rupture atk=713 p.hpp=30 only=billy-starlight
always: +cr 20 self
on special: +sheer 10 self 30s x2 on=physical
# flamemaker-shaker engine for=anomaly atk=713 p.atkp=30 only=burnice
always: +er 0.6 self if front==0
on ex: +dmg 0.9*70 self 6s; +ap 50 self 6s
on assist: +dmg 0.9*70 self 6s; +ap 50 self 6s
# tusks-of-fury engine for=defense atk=713 p.impp=18 only=caesar
on any-parry: +dmg 18 all 20s; +daze 12 all 20s
on dodge: +dmg 18 all 20s; +daze 12 all 20s
# serpentine-seeker engine for=attack atk=713 p.erp=60 only=cissia
start: seek=10
on spent: seek=min(30,seek+3*floor(n/20)) if mine
on tick: seek=max(0,seek-front)
always: +cr 25 self; +shred 28 self on=electric if seek>0
# crimson-thirst engine for=armorer atk=431 p.defp=48 only=claret
always: +cr 25 self; +dmg 15 self on=electric; +final 10 self on=electric
# yesterday-calls engine for=stun atk=713 p.cr=24 only=dialyn
always: +er 1.5 self if front==0
on ex: +daze 27 self 10s; +cd 30 all 40s
# deep-sea-visitor engine for=attack atk=713 p.cr=24 only=ellen
always: +dmg 25 self on=ice; +cr 0.95*20 self
# heartstring-nocturne engine for=attack atk=713 p.cr=24 only=evelyn
always: +cd 50 self; +res 0.95*25 self on=chain,ult
# fusion-compiler engine for=anomaly atk=684 p.pen=24 only=grace-howard
always: +atk 12 self
on ex: +ap 25 self 8s x3 each
on special: +ap 25 self 8s x3 each
# zanshin-herb-case engine for=attack atk=713 p.cd=48 only=harumasa
always: +cr 10 self; +dmg 40 self on=dash
on anomaly: +cr 10 self 15s
on open: +cr 10 self 15s
# myriad-eclipse engine for=attack atk=713 p.cr=24 only=hugo
always: +cd 45 self; +shred 25 self on=ex,chain,ult
# sharpened-stinger engine for=anomaly atk=713 p.ap=90 only=jane-doe
always: +dmg 0.95*36 self on=physical; +bu 0.95*40 self
# roaring-fur-nace engine for=stun atk=713 p.atkp=30 only=ju-fufu
always: +daze 28 self on=ex,chain,ult
on chain: +dmg 10 all 30s x2 each
on ult: +dmg 10 all 30s x2 each
# requiem-araneae engine for=anomaly atk=713 p.erp=60 only=kafka
on ex: +ap 30 self 30s x3
always: +dmg 0.8*35 self; +dis 0.8*15 self
# hellfire-gears engine for=stun atk=684 p.impp=18 only=koleda
always: +er 0.6 self if front==0
on ex: +imp 10 self 10s x2 each
# blazing-laurel engine for=stun atk=713 p.impp=18 only=lighter
always: +cd 0.9*30 all on=ice,fire
on quick: +imp 25 self 8s
on assist: +imp 25 self 8s
# dreamlit-hearth engine for=support atk=713 p.hpp=30 only=lucia
always: +er 0.4 self
on veil: +dmg 25 all 45s if mine; +hp 15 all 45s if mine
# the-restrained engine for=stun atk=684 p.impp=18 only=lycaon
always: +dmg 0.8*30 self on=basic; +daze 0.8*30 self on=basic
# hailstorm-shrine engine for=anomaly atk=743 p.cr=24 only=miyabi
always: +cd 50 self
on ex: +dmg 20 self 15s x2 each on=ice
on anomaly: +dmg 20 self 15s x2 each on=ice
# neon-fantasies engine for=stun atk=713 p.amp=30 only=nangong-yu
always: +ap 90+0.95*60 self
on ex: +dmg 15 all 40s x2
on basic: +dmg 15 all 40s x2
# steel-cushion engine for=attack atk=684 p.cr=24 only=nekomata
always: +dmg 20 self on=physical; +dmg 0.5*25 self
# chief-sidekick engine for=stun atk=713 p.cr=24 only=norma
always: +impf 30 self; +res 15 self on=fire; +er 0.4 self if front==0
on ex: +dmg 12.5 all 30s x2
# bellicose-blaze engine for=attack atk=713 p.erp=60 only=orphie-and-magus
always: +cr 20 self; +shred 0.85*30 self
# plume-of-rebirth engine for=anomaly atk=713 p.amp=30 only=phoenix
always: +ap 90 self; +dmg 0.9*40 self on=fire
# frostfall-sickle engine for=anomaly atk=713 p.amp=30 only=promeia
always: +dmg 40 self on=ice; +dmg 35 self on=bloom
# sol-exuvia engine for=attack atk=713 p.atkp=30 only=pyrois
always: +cr 20 self; +res 16 self on=ether
# ice-jade-teapot engine for=stun atk=713 p.impp=18 only=qingyi
on basic: +imp 21 self 8s; +dmg 20 all 10s
# ode-of-resurrected-wings engine for=anomaly atk=743 p.atkp=36 only=remielle
always: +ap 96 self
always: +mult 20 self on=flash; +dmg 30 all
# weeping-cradle engine for=support atk=684 p.pen=24 only=rina
always: +er 0.6 self if front==0; +dmg 0.85*20.2 all
# iridescent-starsong engine for=defense atk=713 p.hpp=30 only=robin
always: +lac 15 all; +dmg 0.95*17 all
# crimson-moon-casket engine for=stun atk=713 p.erp=60 only=roxy
always: +cr 24 self; +res 15 self on=wind
on ex: +daze 16 self 50s; +dmg 20 allies 50s
# cordis-germina engine for=attack atk=713 p.cr=24 only=seed
always: +cr 15 self; +dmg 25 self on=electric; +shred 20 self on=basic,ult
# incarcerating-grip engine for=attack atk=713 p.cr=24 only=severian
always: +cr 20 self; +atk 10 self; +res 15 self on=wind
# knights-extolment engine for=attack atk=713 p.cd=48 only=sigrid
always: +cd 64 self; +res 20 self on=ice
# the-brimstone engine for=attack atk=684 p.atkp=30 only=soldier-11
always: +atk 0.9*28 self
# dragonfire-mirage engine for=armorer atk=446 p.defp=48 only=sunbringer
always: +cr 20 self; +dmg 20 self on=fire; +final 10 self on=fire
# thoughtbop engine for=support atk=713 p.erp=60 only=sunna
always: +er 0.6 self if front==0
on ex: +dmg 12.5 all 40s x2; +atk 10 all 40s
# spectral-gaze engine for=stun atk=713 p.cr=24 only=trigger
always: +imp 0.9*20 self if front==0
on ally-act/3: +shred 25 all 5s
# metanukimorphosis engine for=support atk=713 p.erp=60 only=ukinami-yuzuha
on ex: +amf 30 self 40s
on ult: +amf 30 self 40s
on ally-act/8: +ap 60 all 40s
# joyau-dore engine for=anomaly atk=713 p.erp=60 only=velina
always: +ap 70 self
on ex: gold=min(2,gold+1); +ano 7 self 40s x2 on=wind,vortex; +ap 60 all 40s if gold>=2
# flight-of-fancy engine for=anomaly atk=713 p.ap=90 only=vivian
always: +bu 40 self; +ap 0.95*120 self
# timeweaver engine for=anomaly atk=713 p.atkp=30 only=yanagi
always: +bu 30 self on=electric; +ap 75 self if is.any; +dis 25 self if ap>=375
# cloudcleave-radiance engine for=attack atk=743 p.cd=48 only=ye-shunguang
always: +res 20 self on=physical
on veil: +dmg 25 self 40s if mine; +cd 25 self 40s if mine
# krakens-cradle engine for=rupture atk=713 p.hpp=30 only=yidhari,hugie
on loss: +sheer 6 self 25s x3 each on=ice if mine
always: +cr 0.8*20 self
# qingming-birdcage engine for=rupture atk=743 p.hpp=30 only=yixuan
always: +cr 20 self; +dmg 16 self on=ether; +sheer 20 self on=ult,ex
# half-sugar-bunny engine for=defense atk=713 p.hpp=30 only=zhao
always: +er 0.46 self; +atk 10 all; +hp 10 all
on veil: +cd 30 all 60s if mine
# riot-suppressor-mark-vi engine for=attack atk=713 p.cd=48 only=zhu-yuan
always: +cr 15 self; +dmg 0.9*35 self on=basic
`;export{e as default};