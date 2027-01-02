var e=`// Relic sets, planar ornaments and Light Cones in the notation of the kits. "for" says who may wear them. Whoever has a Light Cone of their own ("only") has one copy of it; the 4-star ones and those from the shop, which everybody can get, have all five.
// Relic sets, all four pieces
# scholar set for=crit
always: +cr 8 self; +dmg 20 self on=skill,ult; +dmg 25 self on=skill if schol>0
on ult: schol=1
on skill: schol=0
# captain set for=crit
always: +cd 16 self
on targeted: hlp=min(2,hlp+1)
on pre-ult: +atk 48 self 1t if hlp>=2; hlp=0 if hlp>=2
# duke set for=crit
always: +dmg 20 self on=fua; +atk 0.7*48 self
# valorous set for=crit
always: +atk 12 self; +cr 6 self
on fua: +dmg 36 self 1t on=ult
# pioneer set for=crit,dot,ehr
always: +dmg 12 self if debuffs>=1; +cr 4*1.5 self; +cd 8*1.5 self if debuffs==2; +cd 12*1.5 self if debuffs>=3
# genius set for=crit,nihility
always: +dmg 10 self on=quantum; +pen 20 self
# poet set for=crit el=quantum
start: slow0=spd
always: +dmg 10 self on=quantum; +spd 0-8 self; +cr 32 self if slow0<95; +cr 20 self if slow0>=95&slow0<110
# hero set for=crit,help path=remembrance
always: +atk 12 self; +spd 6 self if summoned>0; +cd 30 self if summoned>0
# deliverer set for=crit,help,stay path=remembrance
always: +cr 8 self; +hp 24 self if summoned>0; +dmg 15 all if summoned>0
# disciple set for=hp
always: +hp 12 self; +cr 16 self
# navigator set for=crit
start: isee=1
always: +atk 12 self; +dmg 18*isee self on=skill,ult
on skill: isee=min(3,isee+1)
on turn: isee=max(0,isee-1)
on ult: isee=max(0,isee-1)
# heretic set for=crit
always: +cd 16 self; +dmg 36 self on=basic
on pre-basic: +atk 20 self 2t
# eagle set for=crit,help,stay,dot,break
on ult: adv 25 self
# hunter set for=crit el=ice
always: +dmg 10 self on=ice
on ult: +cd 25 self 2t
# champion set for=crit el=physical
always: +dmg 10 self on=physical; +atk 0.9*25 self
# firesmith set for=crit el=fire
always: +dmg 10 self on=fire; +dmg 12 self on=skill; +dmg 0.4*12 self on=fire
# band set for=crit el=lightning
always: +dmg 10 self on=lightning
on pre-skill: +atk 20 self 1t
# wastelander set for=crit el=imaginary
always: +dmg 10 self on=imaginary; +cr 10 self if debuffs>=1
# twice-attack set for=help,dot,crit
always: +atk 24 self
# magical set for=joy
always: +cd 16 self; +pen 10+min(10,floor(line0/5)) self on=joy
on punch: line0+n
# diviner set for=joy,joyhelp
start: far=spd
always: +spd 6 self; +cr 10 self if far>=120&far<160; +cr 18 self if far>=160; +el 10 all if told>0
on elation: told=1
# actor set for=joyhelp
always: +spd 6 self
on aid: +el 16 partner 3t; +cd 12 all 3t if bang>=10
# cavalry set for=break,helpbreak
always: +be 16 self; +pen 10 self on=break if be>=150; +pen 15 self on=super if be>=250
# prisoner set for=dot
always: +atk 12 self; +pen 6*min(3,debuffs) self
# messenger set for=help,stay
always: +spd 6 self
on aid: +spd 12 all 1t
# watchmaker set for=helpbreak
always: +be 16 self
on ult: +be 30 all 2t
# sacerdos set for=help1
always: +spd 6 self
on aid: +cd 18 partner 2t x2
# smith set for=shred
always: +hp 12 self; +cd 28 self if shredded
on attack: +dmg 15 all 2t
# recluse set for=shield
always: +cd 15 all
# goddess set for=heal
always: +spd 12 self; +cd 15 all
# passerby set for=heal
start: sp+1
// Planar ornaments, both pieces
# rutilant ring for=crit
always: +cr 8 self; +dmg 20 self on=basic,skill if cr>=70
# salsotto ring for=crit
always: +cr 8 self; +dmg 15 self on=ult,fua if cr>=50
# glamoth ring for=crit,dot
always: +atk 12 self; +dmg 12 self if spd>=135&spd<160; +dmg 18 self if spd>=160
# station ring for=crit,dot,help
always: +atk 12 self; +atk 12 self if spd>=120
# izumo ring for=crit
always: +atk 12 self; +cr 12 self if samepath>0
# duran ring for=crit
always: +dmg 25 self on=fua; +cd 25 self
# stars ring for=crit
always: +atk 24 self if fell>0; +cd 0.5*12 all
on fua: fell=2
on end: fell=max(0,fell-1)
# banana ring for=crit summon
always: +cd 16 self; +cd 32 self if summons>0&summoned>0
# dreams ring for=crit
always: +dmg 12*(4-crowd) self if crowd<4; +dmg 9*min(4,crowd-4) self if crowd>4
# tengoku ring for=crit,joy
always: +cd 16 self; +cd 32 self if liv>0
on any-turn: gone0=0
on sp: gone0+n; liv=3 if gone0>=3
on end: liv=max(0,liv-1)
# anchorage ring for=crit companion
always: +cr 8 self; +cd 32 self if team.companion>=2
# bone ring for=hp
always: +hp 12 self; +cd 28 self if hp>=5000
# revelry ring for=dot
always: +atk 12 self; +dmg 24 self on=dot if atk>=3600; +dmg 12 self on=dot if atk>=2400&atk<3600
# enterprise ring for=dot,ehr
always: +ehr 10 self; +atk min(25,0.25*ehr) self
# institute ring for=crit
always: +dmg min(32,0.2*max(0,emax-200)) self if emax>=200
# punklorde ring for=joy
always: +el 8 self; +cd 32 self if el>=80; +cd 20 self if el>=40&el<80
# moment ring for=joyhelp
start: adv 40 self if el>=40
always: +spd 6 self
# talia ring for=break,helpbreak
always: +be 16 self; +be 20 self if spd>=145
# kalpagni ring for=break,helpbreak
always: +spd 6 self; +be 40 self
# keel ring for=help,stay
always: +cd 10 all
# fleet ring for=help,stay
always: +hp 12 self; +atk 8 all if spd>=120
# amphoreus ring for=help,crit,stay path=remembrance
always: +cr 8 self; +spd 8 all if summoned>0
# vonwacq ring for=help,stay
start: adv 40 self if spd>=120
always: +err 5 self
# penacony ring for=help,stay
always: +err 5 self; +dmg 10*who.same allies
# lushaka ring for=help,stay
always: +err 5 self; +atk 12 partner
# tree ring for=stay
always: +spd 6 self
# subspace ring for=helpbreak
always: +spd 6 self; +be 18 all if spd>=145
// Light Cones of their own, one copy: name, number in the game's data, wearer
# milky-way cone=23000 only=himeko
always: +atk 9*min(5,foes) self
on broke: +dmg 30 self 1t
# in-the-night cone=23001 only=seele
always: +cr 18 self; +dmg 6*min(6,floor(max(0,spd-100)/10)) self on=basic,skill; +cd 12*min(6,floor(max(0,spd-100)/10)) self on=ult
# irreplaceable cone=23002 only=clara
always: +atk 24 self; +dmg 0.8*24 self
# battle-isnt-over cone=23003 only=bronya
always: +err 10 self
on skill: +dmg 30 partner 1t
on ult: sp+0.5
# name-of-the-world cone=23004 only=welt
always: +dmg 24 self if debuffs>=1; +atk 24 self on=skill
# moment-of-victory cone=23005 only=gepard
always: +def 24+0.5*24 self; +ehr 24 self
# patience cone=23006 only=kafka
always: +dmg 24 self
on attack: +spd 4.8 self 99t x3; dot atk 60 1f erode
# incessant-rain cone=23007 only=silver-wolf
always: +ehr 24 self; +cr 12 self if debuffs>=3
on attack: +vuln 12/foes foes 1f
# echoes cone=23008 only=luocha
always: +atk 24 self
on attack: energy 3*min(3,hits)
on ult: +spdf 12 all 1t
# unreachable-side cone=23009 only=blade
always: +cr 18 self; +hp 18 self; +dmg 24 self on=basic; +dmg 0.5*24 self on=ult,fua
# before-dawn cone=23010 only=jing-yuan
always: +cd 36 self; +dmg 18 self on=skill,ult; +dmg 48 self on=fua
# shut-her-eyes cone=23011 only=fu-xuan
always: +hp 24 self; +err 12 self; +dmg 0.9*9 all
# sleep-like-the-dead cone=23012 only=yanqing
always: +cd 30 self; +cr 0.33*36 self
# time-waits cone=23013 only=bailu
always: +hp 18 self
# own-sword cone=23014 only=jingliu
always: +cd 20 self; +dmg 0.9*3*14 self; +pen 0.9*12 self
# brighter cone=23015 only=imbibitor-lunae
always: +cr 18 self
on basic: +atk 18 self 2t x2; +err 6 self 2t x2
# worrisome cone=23016 only=topaz
always: +cr 18 self; +dmg 30 self on=fua; +cd 24 all
# night-of-fright cone=23017 only=huohuo
always: +err 12 self; +atk 0.9*12 all
# instant-gaze cone=23018 only=argenti
always: +cd 36 self; +dmg 0.36*min(180,emax) self on=ult
# past-self cone=23019 only=ruan-mei
start: energy 10 all
always: +be 60 self
on ult: +dmg 24 all 3t; sp+1 if be>=150
# baptism cone=23020 only=dr-ratio
always: +cd 20+8*min(3,debuffs) self
on pre-ult: +dmg 36 self 2t; +pen 24 self 2t on=fua
# escapade cone=23021 only=sparkle
always: +cd 32 self; +cr 10 allies; +cd 28 allies
# reforged-remembrance cone=23022 only=black-swan
always: +ehr 40 self; +atk 0.9*20 self; +pen 0.9*28.8 self on=dot
# unjust-destiny cone=23023 only=aventurine
always: +def 40 self; +cd 40 self; +vuln 0.9*10 foes
# passing-shore cone=23024 only=acheron
always: +cd 36 self; +dmg 24 self; +dmg 24 self on=ult
on attack: sap
# whereabouts cone=23025 only=firefly
always: +be 60 self; +vuln 24 self on=break
# nightglow cone=23026 only=robin
always: +err 0.85*15 self; +atk 48 self if con>0; +dmg 24 all if con>0
# second-life cone=23027 only=boothill
always: +be 60 self; +pen 20 self on=break; +spd 12 self if be>=150
# hope-priceless cone=23028 only=jade
always: +cr 16 self; +dmg 12*min(4,floor(max(0,cd-120)/20)) self on=fua; +pen 20 self on=ult,fua
# many-springs cone=23029 only=jiaoqiu
always: +ehr 60 self; +vuln 24 foes
# dance-at-sunset cone=23030 only=yunli
always: +cd 36 self
on ult: +dmg 36 self 2t x2 on=fua
# venture-forth cone=23031 only=feixiao
always: +cr 15 self; +pen 0.9*54 self on=ult
# scent cone=23032 only=lingsha
always: +be 60 self
on ult: +vuln 10+8*(be>=150) foes 2f
# ninjutsu cone=23033 only=rappa
start: energy 3000/emax% self
always: +be 60 self
on ult: rai=2
on basic: adv 50 self if rai==1; rai=max(0,rai-1)
# grounded-ascent cone=23034 only=sunday
on aid: energy 6; +dmg 15 partner 3t x3; hymn+1; sp+1 if hymn>=2; hymn=0 if hymn>=2
# long-road cone=23035 only=tingyun-fugue
always: +be 60 self
on broke: +vuln 18 foes 2f x2 on=break
# woven-gold cone=23036 only=aglaea spd=12
always: +cd 54 self; +dmg 54 self on=basic
# unreachable-veil cone=23037 only=the-herta
always: +cr 12 self
on pre-ult: +dmg 60 self 3t on=skill,ult
on ult: sp+1 if cost>=140
# time-flower cone=23038 only=tribbie
start: energy 21
always: +cd 36 self; +cd 48 all
on fua: energy 12
# flame-of-blood cone=23039 only=mydei
always: +hp 18 self; +dmg 60 self on=skill,ult
on pre-skill: lose 6 self
on pre-ult: lose 6 self
# farewells cone=23040 only=castorice
always: +hp 30 self; +pen 30 self
on wing: adv 12 self
# cast-to-flames cone=23041 only=anaxa
always: +dmg 60 self; +pen 12 foes
on turn: energy 10
# rainbows cone=23042 only=hyacine
always: +spd 18 self; +vuln 18 foes if after>0
on basic: lose 1 all; flat 2.5*teamhp as=add if after>0
on skill: lose 1 all; flat 2.5*teamhp as=add if after>0
on ult: lose 1 all; flat 2.5*teamhp as=add
# lies-dance cone=23043 only=cipher
always: +spd 18 self; +pen 16+8*(spd>=170) foes
# burns-the-dawn cone=23044 only=phainon spd=12
always: +pen 18 self; +dmg 60 self if form>0
# coronation cone=23045 only=saber
always: +cd 36 self
on pre-ult: +atk 80 self 2t
on ult: energy 10% self
# hell-ideals cone=23046 only=archer
always: +cr 16 self; +atk 40 self
on skill: +atk 10 self 99t x4
# ocean-sing cone=23047 only=hysilens
always: +ehr 40 self; +vuln 30 foes on=dot; +spd 10 all
# golden-blood cone=23048 only=cerydra
always: +atk 64 self
on ult: sp+1
on skill: +dmg 54 partner 3t on=skill
# evernights-stars cone=23049 only=march-7th-evernight
always: +hp 30 self; +dmg 30 self; +pen 20 memo
on evey: energy 8 if mem>=16
# her-flame cone=23050 only=the-dahlia
always: +be 60 self; +final 32 self on=break; +final 32 partner on=break
on ult: sp+1
# worlds-apart cone=23051 only=dan-heng-permansor-terrae
always: +atk 64 self; +dmg 12*who.summon all if redo>0
on ult: +dmg 24 all 3t; redo=3
on turn: redo=max(0,redo-1)
# this-love cone=23052 only=cyrene
always: +spd 18 self; +vuln 16 foes if awake>0; +cd 25.6 all if awake>0
# flowery-world cone=23053 only=sparxie maxsp=3:elation
always: +cd 48 self; +pen 20 self on=joy; +el 20 all
# decided-to-see cone=23054 only=yao-guang
start: energy 15 fix; fort=3
always: +spd 18 self; +cr 10 all if fort>0; +cd 30 all if fort>0; +err 12 self if fort>0
on ult: fort=3
on end: fort=max(0,fort-1)
# colors cone=23055 only=pearl
always: +def 48 self
on elation: +vuln 22 foes 3f; energy 10 fix
# finale-of-a-lie cone=23056 only=ashveil
always: +cr 18 self; +atk 40 self; +vuln 20 foes
# cosmic-city cone=23057 only=silver-wolf-lv-999
always: +spd 18 self; +pen 20 self on=joy
on ult: punch 20
# bloom-again cone=23058 only=evanescia
always: +cd 60 self; +err 10+0.03*min(360,max(0,emax-120)) self
on elation: +vuln 15 foes 2f
# reforged-in-hellfire cone=23059 only=blade-mortenax
start: energy 2000/emax% self
always: +hp 30 self
on skill: +cd 30 foes 2f; +cd 30 self 2t
# lights-the-night cone=23060 only=himeko-nova
always: +pen 32 self; +dmg 20*sail self on=assist; +dmg 60 self on=ult if sail>=3
on assist: energy 6; sail=min(3,sail+1)
# flickering-stars cone=23061 only=rin-tohsaka
always: +cr 18 self; +pen 20 all if crown>0; +dmg 72 self on=skill if crown>0
on any-turn: spent0=0
on sp: spent0+n; crown=3 if spent0>=4
on turn: crown=max(0,crown-1)
# as-you-behold cone=23062 only=gilgamesh
always: +atk 18 self; +err 10 self; +dmg min(72,0.2*emax) self on=ult; +cd 24 all
# rise-and-sing cone=23063 only=robin-summeretto
start: adv 30 self; mel=2
always: +hp 30 self; +spd 20 all if mel>0
on ult: sp+1
on end: mel=max(0,mel-1)
# rides-the-surf cone=23064 only=aventurine-waveflair
always: +cr 18 self
on elation: +spd 24 self 99t; +el 0.8*40 self 99t; surf+1; sp+1 if surf>=3; surf=0 if surf>=3
# first-echo cone=23065 only=aha spd=12
always: +pen 16 all
on skill: punch 10 if lull<=0; lull=2 if lull<=0
on turn: lull=max(0,lull-1)
# rainy-days cone=23066 only=ellen
always: +cd 24 self; +err 12 self; +atk 20 self; +pen 24 self on=basic,ult
# like-her cone=23067 only=astra-yao
always: +atk 36 self
on ult: adv 24 all; +cd 40 all 4t
// Light Cones anybody can get, five copies
# secret-vow cone=21012 for=destruction
always: +dmg 40 self; +dmg 0.5*40 self
# fall-of-an-aeon cone=24000 for=destruction stars=5
on attack: +atk 16 self 99t x4
on broke: +dmg 24 self 2t
# bygone-blood cone=21058 for=destruction
always: +cr 20 self; +dmg 40 self on=skill,ult
# sound-hunt cone=22003 for=destruction,hp
always: +hp 24 self; +cd 0.9*36 self
# indelible cone=21042 for=destruction,break
always: +cr 0.6*30 self; +be 56 self
# swordplay cone=21010 for=hunt
always: +dmg 0.8*5*16 self
# cruising cone=24001 for=hunt stars=5
always: +cr 16+0.5*16 self; +atk 0.3*40 self
# at-the-end cone=21062 for=hunt
always: +cd 40 self; +dmg 40 self on=skill,fua
# shadowed-by-night cone=21047 for=hunt,break
always: +be 56 self; +spd 0.7*12 self
# peaceful-day cone=21034 for=erudition
always: +dmg 0.4*min(160,emax) self
# calculus cone=24004 for=erudition stars=5
always: +atk 12+8*min(5,foes) self; +spd 16 self if foes>=3
# clamor cone=21013 for=erudition
start: energy 32
always: +dmg 64 self on=ult
# birth-of-the-self cone=21006 for=erudition
always: +dmg 48+0.5*48 self on=fua
# scented-in-wheat cone=21060 for=erudition
always: +cr 20 self; +dmg 40 self on=ult,fua
# charmony-fall cone=21045 for=erudition,break
always: +be 56 self; +spd 0.6*16 self
# good-night cone=21001 for=nihility
always: +dmg 24*min(3,debuffs) self
# pearls-of-sweat cone=21015 for=nihility
on attack: +pen 16 foes 1f
# tutorial cone=22000 for=nihility
always: +ehr 40 self
on attack: energy 8 if shredded
# choreo cone=21044 for=nihility
always: +cr 16 self; +cd 48 self if shredded
# eyes-of-the-prey cone=21008 for=nihility,dot
always: +ehr 40 self; +dmg 48 self on=dot
# solitary-healing cone=24003 for=nihility,helpbreak stars=5
always: +be 40 self
on ult: +dmg 48 self 2t on=dot
# thermae cone=21061 for=nihility
always: +dmg 32 self
on attack: +vuln 16 foes 2f
# fermata cone=21022 for=nihility,helpbreak
always: +be 32 self
# dance cone=21018 for=harmony
on ult: adv 24 all
# past-and-future cone=21025 for=harmony,help1
on skill: +dmg 32 partner 1t
# memories cone=21004 for=harmony,helpbreak
always: +be 56 self
on attack: energy 8
# poised-to-bloom cone=21046 for=harmony
always: +atk 32 self; +cd 32*who.paired all
# victual cone=22005 for=harmony
always: +atk 32 self
on skill: +atk 16 self 99t x3
# tomorrows-journey cone=22002 for=harmony
always: +atk 32 self
on ult: +dmg 30 self 1t
# pursuit-of-the-wind cone=21056 for=harmony
always: +final 24 all on=break
# rendezvous cone=21011 for=harmony
always: +dmg 24*who.same all
# carve-the-moon cone=21032 for=harmony
always: +atk 20/3 all; +cd 24/3 all; +err 12/3 all
# day-one cone=21002 for=preservation
always: +def 24 self
# forever-peaceful cone=21053 for=preservation,shield
always: +dmg 20 all
# universal-market cone=21016 for=preservation
always: +def 32 self
on hit: dot def 80*frac 2f burn; sap frac
# post-op cone=21000 for=abundance
always: +err 16 self
# shared-feeling cone=21007 for=abundance
on skill: energy 4 all
# quid-pro-quo cone=21021 for=abundance
on turn: energy 0.35*16 partner
# what-is-real cone=21035 for=abundance,be
always: +be 48 self
# dreams-montage cone=21048 for=abundance
always: +spd 12 self
on attack: energy 5 if broken
# sweat-now cone=21052 for=remembrance
always: +cr 20 self; +dmg 36 self if summoned>0
# curtain cone=24005 for=remembrance stars=5
always: +spd 12 self
on skill: +dmg 16 all 3t
# victory-in-a-blink cone=21050 for=remembrance
always: +cd 24 self; +dmg 16 all if summoned>0
# greetings cone=21051 for=remembrance
always: +atk 32 self
on ult: +dmg 40 self 3t on=basic
# flower-remembers cone=21057 for=remembrance
always: +cd 40 self; +cd 48 self on=memo
# next-page cone=21054 for=remembrance
always: +hp 32 self
# pink-tomorrow cone=22006 for=remembrance,trailblazer-remembrance
always: +cd 24 self; +dmg 16 all; +dmg 100 self on=basic
# mushy cone=21064 for=elation
always: +el 20 self
on elation: +vuln 10 foes 2f on=joy
# good-luck cone=21065 for=elation
always: +cr 20 self
on elation: +el 20 self 99t x2
# getaway cone=21066 for=elation
always: +el 40 self; +pen 16 self on=elation
# tomorrow-together cone=22007 for=elation
always: +cd 24 self
on ult: +el 12 all 1t
# worlds-end cone=22009 for=elation
always: +cd 10*team.elation+20*(aha.faces>0) self
# brimming cone=24006 for=elation stars=5
always: +atk 40 self
on aid: +el 24 partner 2t
`;export{e as default};