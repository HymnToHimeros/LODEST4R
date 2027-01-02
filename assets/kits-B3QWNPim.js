var e=`// Zenless Zone Zero's agents as plain facts, read by core/live.ts. The notation is explained in core/KITS.md.
// "@ex" is an attack from moves.json, "/2" its second hit only. A line that is missing means the plain attack of that name.
// Agents of the lower rank count with all their copies, those marked "standard" with two (everybody gets them over time), the others without. Reworked agents have their potential complete.
// Factors in front (0.8*25) are ours: how much of the time something is active.

# anby-demara 1011 help add=same e=120
basic: +daze 64 self now on=basic2; @basic/1-3; @basic2
ex: +daze 74 self now; @ex; +dmg 45 self 12s on=basic; cost 60
chain: @chain; energy 6 partner if p.electric
ult: @ult; energy 6 partner if p.electric
always: +dmg 30 self on=basic2 if open
use: ex if open==0, basic

# nekomata 1021 lead standard crit add=support,same e=120
start: purr=40
on tick: purr=min(60,purr+1); atk 30 if paw>0; paw-1 if paw>0; energy 0.7 if copies>=2
claw: @counter2; purr-40; paw=40
ex: @ex; purr=min(60,purr+5); cost 40
chain: @chain; purr=min(60,purr+10)
ult: @ult; purr=min(60,purr+20)
counter: @counter if purr<30; @counter2 if purr>=30; paw=40 if purr>=30; +dmg 35 self 30s x2 on=ex,counter if extra & purr>=30; purr-30 if purr>=30; +dmg 60 self 40s
quick: @quick; +dmg 60 self 40s
on anomaly: +dmg 35 self 30s x2 on=ex,counter if extra & el.physical
always: +cd 60 self if paw>0; +res 16*(0.5+0.5*open) self on=physical if copies>=1
use: claw if purr>=40, ex, basic

# nicole-demara 1031 help evades add=same e=120
ex: @ex/2-3; +shred 40 all 6s; +dmg 25 all 6s on=ether if extra; +cr 15 all 12s; quick; cost 60
chain: @chain; +shred 40 all 7s; +dmg 25 all 7s on=ether if extra; +cr 15 all 12s; quick
ult: @ult; +shred 40 all 7s; +dmg 25 all 7s on=ether if extra; +cr 15 all 12s; energy 10 allies; energy 20 partner; quick
basic: @basic2; +shred 40 all 3.5s; +dmg 25 all 3.5s on=ether if extra
on tick/15: energy 5 self
use: ex if open, ex if en>=100, basic

# soldier-11 1041 lead standard crit add=same e=120
ex: @ex; +dmg 70 self now on=basic2; @basic2/4-5; fire=6; cost 80
chain: @chain; do big
ult: @ult; do big
burn: +dmg 70 self now; @basic2/1-5; fire=max(0,fire-5)
basic: +dmg 70 self now; @basic2/1-4 x0.7
big: +dmg 70 self now; @basic2/4; @basic2/6; @basic2/7 x6; fire=0
always: +dmg 10 self on=fire if extra; +dmg 22.5 self on=fire if extra & open; +cd 48 self if extra; +dmg 32 self on=basic,dash,counter if copies>=2
on enter/50: energy 80-en if copies>=1 & en<40
use: ex if fire<=2, burn if fire>=3, basic

# yidhari 1051 lead crit sheer hp add=stun,support e=120
start: energy 60 self
basic: @basic2/3-4; @basic/4 x1.3; dec 200; lose 30
ex: @special2; @ex2; @basic2/3; atk 0; heal; cost 60
chain: @chain/2 if veil; @chain/1 if veil==0
ult: @ult; +hp 5 all 30s; veil=30
on tick: veil-1 if veil>0
always: +dmg 85 self; +cd 27 self if extra
use: ex, basic

# corin 1061 lead crit add=same e=120
basic: @basic; charge=40
ex: @ex; atk 3*charge as=ex; charge=0; +res 10 self 5s on=physical; cost 80
chain: @chain; +dmg 12 self 15s; energy 7.2 self; +res 10 self 5s on=physical
ult: @ult; +dmg 12 self 15s; +res 10 self 5s on=physical
always: +dmg 0.7*37.5 self on=basic,ex,ult,chain; +dmg 35 self if open & extra
use: ex, basic

# caesar 1071 help imp add=always e=120
start: +atkf 1000 front
ex: @ex/1; @ex2; cost 60; +vuln 25 all 30s; t2.5
assist: @assist; +vuln 25 all 30s
chain: @chain
ult: @ult
basic: @basic/1-3; @basic/5-7
use: ex if open==0, basic

# billy-kid 1081 lead crit evades add=same e=120
basic: @basic/3-4 x6; t3
ex: +cr 26 self now; @ex; cost 60
chain: @chain; big=min(2,big+1)
ult: +dmg 50*big self now if extra; @ult; big=0
counter: +dmg 25 self now; @counter; energy 2.7 self
always: +dmg 50 self on=basic; +dmg 27 self
use: ex, basic

# miyabi 1091 lead crit frost add=support,anomaly,same e=120
start: snow=3
basic: @basic
draw: +dmg 60 self now if extra; +res 30 self now if ready>0; @basic2/3; snow-6; ready=0; t3
ex: @ex/1; snow=min(6,snow+2); cost 40
ult: @ult; snow=min(6,snow+3); +dmg 30 self 12s on=ice
on anomaly: atk 1500 if el.frost; snow=min(6,snow+1) if el.frost; +cd 10 all 10s if el.frost; +bu 20 all 10s if el.frost
on disorder: snow=min(6,snow+2) if extra; ready=1 if extra
always: +bu min(80,cr) self
use: draw if snow>=6, ex, basic

# koleda 1101 help standard add=rupture,armorer,same e=120
on ex/45: energy 60 if copies>=2
ex: +daze 60+15*(copies>=1) self now; @ex/1-2; @ex/3 if has.ben; oven=min(2,oven+1); burnt=min(2,burnt+1); cost 60
chain: @chain; oven=min(2,oven+1)
ult: @ult/1; @ult/2 if has.ben; oven=2
assist: @assist; oven=min(2,oven+1)
smash: +daze 60+10*oven self now; @basic/5-6; @basic/7 if has.ben; oven=0; +dmg 35 all 40s
on close: burnt=0
basic: @basic/1-4
always: +cd 35 all; +lac 12 all; +dmg 35*burnt all on=chain if extra & open
use: smash if oven>=1, ex if open==0, basic

# anton 1111 lead crit add=same e=120
basic: @basic
ex: @ex; burst=1; cost 40
drill: +dmg 35 self now; @basic2; energy 0-42 self; atk 100 as=dot if is.electric & extra
chain: @chain; +cr 10 all 12s
ult: @ult; +cr 10 all 12s
on tick: burst=0 if en<8
always: +dmg 24 self if burst>0
use: ex if burst==0 & en>=100, drill if burst>0 & en>=40, basic

# ben 1121 help add=same e=120
ex: @ex/1-2 x0.5; @ex/3-4 x0.5; +cr 16 all 30s if extra; shield; +daze 20 all 12s on=basic,counter; cost 60; t2.5
always: +atkf 0.8*def0 self
use: ex if open==0, basic

# soukaku 1131 help add=same e=120
ex: @ex/1 x1.5; @ex/2 x3; @special2/2; +atkf min(1000,0.4*atk0) partner 30s; +atkf min(1000,0.4*atk0) self 30s; +dmg 20 all 30s on=ice if extra; +res 10 all 8s on=ice; quick; cost 90; t3
chain: @chain; +atkf min(500,0.2*atk0) partner 22s
ult: @ult; @special2/2; +atkf min(1000,0.4*atk0) partner 30s; +dmg 20 all 30s on=ice if extra; energy 10 allies; energy 20 partner
basic: +dmg 45 self now; @basic2
use: ex, basic

# lycaon 1141 help standard add=anomaly,same e=120
start: prey=1
basic: +daze 80 self now; @basic/2; @basic/4; @basic/6; @basic/8; @basic/11
counter: +daze 80 self now; @counter
ex: +daze 22*(copies>=1) self now; @ex/2; +res 25 all 30s on=ice; +dmg 30 all 30s on=physical,fire,electric,ether,wind; cost 60
on any-chain: energy 5 if copies>=2
assist: @assist2; +res 25 all 30s on=ice; +dmg 30 all 30s on=physical,fire,electric,ether,wind; hunt=8 if prey>0; prey=0; quick
waltz: @assist2; +res 25 all 30s on=ice; +dmg 30 all 30s on=physical,fire,electric,ether,wind; t0
on open: prey=1; energy 5 if copies>=2
on tick: do waltz if hunt==1; hunt-1 if hunt>0 & front==0
on tick/1.5: +imp 15 self now; @basic/1-3 if hunt>0 & front==0
always: +stun 35 all if open & extra
use: ex if open==0, basic

# lucy 1151 help add=same,rupture e=120
ex: @ex/2; +atkf min(600,0.258*atk0+104) all 28s; +cd 10 all 28s; boars=1; quick; cost 60
chain: @chain; +atkf min(600,0.258*atk0+104) all 15s; quick
ult: @ult; +atkf min(600,0.258*atk0+104) all 15s; energy 10 allies; energy 20 partner; quick
on tick: @basic2 x0.13 if boars>0
on ally-ex/5: atk 300 if boars>0; @basic3 if boars>0
basic: @basic/1-3; @basic/5
use: ex if open==0, basic

# lighter 1161 help add=attack,camp e=120
on tick: morale=min(100,morale+2.9)
on spent: morale=min(100,morale+0.26*n)
rush: @basic/13-14; @basic/16; morale-80; +res 15 all 30s on=fire,ice; +dmg min(75,20*(1.25+0.025*max(0,imp-170))) all 30s on=fire,ice if extra; +imp 16 self 6s; extend 3; t3.5
ex: @ex; cost 60
basic: @basic/1-3; @basic/9-12
use: rush if morale>=80, ex if open==0, basic

# burnice 1171 lead ano add=anomaly,camp e=120
start: heat=100
basic: @basic
spin: +bu 65 self now if extra; @basic2; atk 350*(1+min(30,ap/10)/100) u80 as=afterburn; heat-20; ember+2; scorch=1; t2
ex: +bu 65 self now if extra; @ex2; heat=min(100,heat+70); scorch=1; cost 50; t2.8
ult: @ult; heat=min(100,heat+50); scorch=1
chain: @chain; scorch=1
on tick: atk 350*(1+min(30,ap/10)/100)/1.35 u80/1.35*(1+0.65*extra) as=afterburn if scorch>0 & front==0 & heat>=6; heat-5.9 if scorch>0 & front==0 & heat>=6; ember+0.75 if front==0
on enter: @ex3 as=ex if ember>=12; bloom 300 if ember>=12 & is.any; ember=0 if ember>=12
always: +early 3 all on=fire if extra; +am 25*min(1,max(0,er0-1.8)) self; +dmg 20*min(1,max(0,er0-1.8)) self
use: ex, spin if heat>=20, basic

# grace-howard 1181 lead standard ano evades add=anomaly,same e=120
always: +res 8.5 all on=electric if copies>=2; +bu 8.5 all on=electric if copies>=2
basic: @basic/1-4; zap=8; pulse=max(0,pulse-8); energy 2 all if copies>=1
ex: +bu 130 self now if zap>=8; +dmg 30 self 25s on=electric if zap>=8; @ex; +ano 18 self 12s x2 on=ano-electric if extra; do pulse if zap>=8 & had>=8; zap=0; had=pulse; cost 40
cycle: +bu 130 self now; +dmg 30 self 25s on=electric; @special3; do pulse x3; pulse=0; had=0; zap=0
toss: +bu 130 self now; +dmg 30 self 25s on=electric; @special; do pulse if had>=8; zap=0; had=pulse
pulse: bloom 350 if is.any; t0
ult: @ult; zap=8; pulse=25; had=25
use: ex, toss if zap>=8, basic

# ellen 1191 lead crit add=stun,same e=120
basic: +cd 100 self now on=basic2,basic4,dash; @dash/1; @dash/3; @basic2; @basic4/3
ex: +cd 100 self now on=basic4; @ex; @ex2; @basic4/3; cost 80; t3
chain: @chain
always: +dmg 27 self on=ice if extra; +cd 43 self if extra; +res 9 self on=ice if extra; +cd 100 self on=chain,ult
use: ex, basic

# harumasa 1201 lead crit add=stun,anomaly e=120
ex: @ex2; @basic4 x6; mark=min(8,mark+6+2*(extra&(open+is.any>0))); +atk 12 self 12s; +res 15 self 12s on=dash2,counter2; cost 60
chain: @chain; @basic3; @basic4 x6; mark=min(8,mark+6+2*(extra&(open+is.any>0))); +atk 12 self 12s; +res 15 self 12s on=dash2,counter2
ult: @ult; @chain2 as=ult; +atk 12 self 12s; +res 15 self 12s on=dash2,counter2
slash: @dash2 x0.667; @counter2 x2 if open; mark-4; t0.75
basic: @basic; @basic3; @basic4 x2; mark=min(8,mark+2+2*(extra&(open+is.any>0)))
on anomaly/12: mark=min(8,mark+6)
always: +dmg 40 self if extra & (open+is.any>0); +cr 25 self on=dash2,counter2,ult; +cd 72 self on=dash2,counter2,ult
use: slash if mark>=4, ex, basic

# rina 1211 help standard pen evades add=same e=120
always: +pen (0.95+0.35*(copies>=1))*min(30,0.25*pen+12) allies; +atkf (0.95+0.05*(copies>=1))*min(576,8*pen) all; +deff (0.95+0.05*(copies>=1))*min(468,6.5*pen) all; +dmg 12 self if copies>=2; +early 3 all on=electric if extra; +dmg 10 all on=electric if is.electric & extra; +pen 1.6 self
ex: @ex; clean=13; quick; cost 60
chain: @chain; clean=13; quick
ult: @ult; clean=13; energy 10 allies; energy 20 partner; quick
on tick/2.5: @basic3/1; fright+1; @basic4 if fright>=6; fright=0 if fright>=6
use: ex, basic

# yanagi 1221 lead ano add=anomaly,same e=120
basic: @basic/3-5; @special; @basic2/3-5
ex: @ex; polar 15 32; +mult 250 all 15s on=dis; +dmg 20 self 15s on=electric; cost 40
ult: @ult; polar 15 32
chain: @chain
always: +dmg 10 self on=electric; +pen 9 self; +bu 0.8*45 self on=basic if extra
use: ex, basic

# zhu-yuan 1241 lead crit evades add=support,same e=120
start: shells=6
basic: @basic; shells=min(9,shells+2)
shot: +dmg 40+40*open self now; @basic2/4-6; shells-5
ex: @ex; shells=min(9,shells+3); +cr 30 self 10s if extra; cost 60
chain: @chain; shells=min(9,shells+3); +cr 30 self 10s if extra
ult: @ult; shells=min(9,shells+3); +cr 30 self 10s if extra
assist: @assist; shells=min(9,shells+3)
rush: +dmg 40+40*open self now; @dash2/2; @basic2/6; shells-4
use: ex, shot if shells>=5, rush if shells>=4, basic

# qingyi 1251 help add=attack,same e=120
basic: @basic/1; @basic/3; @basic/4 x8; @basic/6; volt=min(100,volt+45)
ex: @ex; volt=min(100,volt+45); cost 60
moon: @basic3 x1.12; volt=0; marks=min(20,marks+10)
chain: +dmg 3*marks self now; @chain
always: +stun 4*marks all; +daze 20 self on=basic if extra; +atkf min(600,6*max(0,imp-120)) self if extra
on close: marks=0
use: moon if volt>=75 & marks<20, ex if open==0, basic

# jane-doe 1261 lead ano add=anomaly,same e=120
basic: @basic/4-6; @basic2 x0.4
ex: @ex2; cost 60
counter: @counter2
always: +anocr 40+0.16*ap all on=ano-physical; +anocd 50 all on=ano-physical; +anocd 30 self on=new-physical; +early 5 all on=physical; +bu 0.85*25 self; +bu 20+15*is.any self if extra; +atkf 0.85*min(600,2*max(0,ap-120)) self
use: ex, basic

# seth 1271 help er add=same e=120
start: will=75
ex: @ex/2; will=min(100,will+75); cost 80; t3
rush: @basic2; atk 500; will-75; +ap 100 partner 35s; +bu 20 all 20s if extra; shield; quick
chain: @chain; will=min(100,will+75); +bu 20 all 20s if extra
ult: @ult; will=min(100,will+75)
assist: @assist; +ap 100 partner 35s; quick
use: rush if will>=75, ex if open==0, basic

# piper 1281 lead ano add=anomaly,same e=120
ex: @special2/3 x0; @ex x4; power=30; @ex2; +dmg 18 all 16s if extra; cost 100; t5.5
ult: @ult; power=30; +dmg 18 all 16s if extra
basic: @basic
always: +bu 0.9*4*power self; +dmg 0.9*(10+power) self on=ex2,ult
on anomaly/30: energy 20 all
use: ex, basic

# hugo 1291 lead crit add=stun,same e=120
basic: @basic/1-4; @basic/6; @basic2/1; @basic2/3
ex: +dmg 40 self now if open & extra; @ex; atk 1000+280*min(5,left)+100*max(0,left-5) as=ex if open; +daze 20 self now if open==0; shut min(25,5*left) if open; cost 40
ult: +dmg 40 self now if open & extra; @ult; atk 1000+280*min(5,left)+100*max(0,left-5) as=ult if open; shut min(25,5*left) if open
chain: +dmg 15 self now if extra; @chain; dark=6
on open: dark=6
on tick: dark-1 if dark>0
counter: @counter/1; @counter/3
quick: @quick/1; @quick/3
always: +atkf 300 self if team.stun==1; +atkf 900 self if team.stun>=2; +cr 12 self if dark>0; +cd 25 self if dark>0
use: ex if open, ex if open==0 & en>=80, basic

# orphie-and-magus 1301 help crit add=stun,support e=120
start: warm=100
on ally-act/5: @special2 as=after if front==0 & en<60; @ex2 as=after if front==0 & en>=60; energy 0-30 self if front==0 & en>=60; warm=min(125,warm+20)
ex: @ex as=after; @basic/6 as=after; warm=min(125,warm+20); cost 30
laser: @ex3 as=after; @ex4 as=after; warm-100; +atkf min(700,280+200*max(0,er0-1.6)) all 30s; +shred 25 all 30s on=after if extra; quick; t3
chain: @chain as=after; warm=min(125,warm+20)
ult: @ult as=after; warm=min(125,warm+20)
basic: @basic/1-5; @basic/6 as=after
always: +cr 25 self; +dmg 85 self on=after
use: laser if warm>=100, ex if front>0, basic

# astra-yao 1311 help atk evades add=attack,anomaly,rupture e=120
start: +dmg 20 all; +cd 25 all
on ally-act/3: sing=en>=25; energy 0-25 self if sing; @special2 as=ex if sing; @special2 as=ex if sing & extra; +atkf min(1200,0.35*atk0) all 30s; quick who if sing
special: @special/1
chain: @chain; quick; heal
ult: @ult; heal; ask partner chain; ask other chain
basic: @basic/1-2; @basic/4
use: special if time<2, basic

# vivian 1331 help ano add=anomaly,same e=120
start: flight=2
frock: give=min(flight,5-guard); guard+give; flight-give; t0
ex: @ex; @ex2; flight=min(8,flight+4); do frock; cost 80; t3
chain: @chain; @basic3; flight=min(8,flight+2); do frock; t1.5
ult: @ult; @basic3; flight=min(8,flight+5); do frock; t1
assist: @assist; @basic3; flight=min(8,flight+2); do frock; t1.5
bloom: @basic4 as=basic; bloom 1.65*ap*(0.4+0.14*(is.physical+is.ice+is.frost)) if is.any; guard-1; +dmg 7 all 30s x3; +am 6 self 30s x3; t0
on ally-ex/1.5: do refill if is.any & flight>=1 & guard<5
refill: flight-1; guard+1; t0
on ally-ex: do bloom if guard>=1
on ex: do bloom if guard>=1
on anomaly/0.5: do bloom if guard>=1 & mine==0 & extra
on any-parry/10: flight=min(8,flight+1) if mine==0
on tick: atk 100 as=prophecy if is.any
basic: @basic; @basic2; @basic3; flight=min(8,flight+1); do frock
always: +ano 12 all on=ano-ether if extra; +dis 12 all on=dis-ether if extra; +dis 15 all; +bu 35 self on=basic4
use: ex, basic

# zhao 1341 help hp stay1 add=attack,anomaly,support e=120
start: cold=100; +atkf 1000 all; +hp 5 all; veil
on tick: cold+2
on tick/1: do entry if cold>=100
entry: cold-100; veil; @assist; @basic2; hp 60 as=basic; quick; t0
always: +dmg 10+min(30,max(0,(hp0-15000)/400)) all if extra; +cr 1.4*hp0/1000 self
ex: @ex; cold+20; @basic2; hp 60 as=basic; heal; quick; cost 80; t2.5
chain: @chain; cold+5
ult: @ult; cold+20; hp 60 as=basic
assist: @assist2; hp 60 as=basic; quick
use: ex, basic

# pulchra 1351 help evades add=attack,rupture,same e=120
ex: @ex; gait=1; +dmg 30 all 15s if extra; cost 55
chain: @chain; gait=1; +dmg 30 all 15s if extra
ult: @ult; gait=1; +dmg 30 all 15s if extra
assist: @assist; gait=1; +dmg 30 all 15s if extra
on ally-ex/3: +dmg 15 self now if gait>0; @special2/1 x7 as=after if gait>0; @special2/2 as=after if gait>0; +dmg 30 all 15s if gait>0 & extra
always: +daze 30 self if gait>0; +cr 10 self; +atk 10 self if gait>0
use: ex if open==0, basic

# trigger 1361 help crit add=attack,same e=120
start: purge=50
basic: @basic2/1 x3; @basic2/3; purge=min(100,purge+75)
ex: @ex; sup=min(10,sup+4); quick; cost 60
ult: @ult; sup=min(10,sup+6); quick
on ally-act/3: @basic3 as=after if purge>=3; +weak 35 all 5s if purge>=3; purge-3 if purge>=3
on ally-act/1: @basic3 as=after if sup>0; +weak 35 all 5s if sup>0; sup-1 if sup>0
on ally-ex/10: @basic4 as=after if purge>=5; +weak 35 all 5s if purge>=5; purge-5 if purge>=5
on ally-ult/10: @basic4 as=after if purge>=5; purge-5 if purge>=5
always: +daze min(75,1.5*max(0,cr-40)) self on=after if extra
use: ex if open==0, basic

# yixuan 1371 lead crit sheer hp add=stun,support,defense e=120
start: energy 60 self
ex: @ex; tech=min(120,tech+40); cost 60; t3
fury: @ult2 as=ult; +cd 40 self 15s if extra; @basic3; @basic4; tech=0; t3
ult: @ult; +cd 40 self 15s if extra
on ally-ult: energy 20 self if extra
on anomaly/10: energy 10 self if mine
on dodge: energy 5 self
always: +dmg 60 self on=ex,ult,chain,assist,basic3,basic4
use: fury if tech>=120, ex, basic

# anby-demara-soldier-0 1381 lead crit after add=stun,support e=120
basic: @basic; thunder=min(3,thunder+1.9)
counter: @counter; thunder=min(3,thunder+1.5)
ex: @ex; thunder=3; cost 60
chain: @chain as=after; thunder=min(3,thunder+1)
ult: @ult as=after; thunder=3
assist: @assist; thunder=min(3,thunder+1)
quick: @quick; thunder=min(3,thunder+0.5)
azure: @special2/1 x3; @special2/2 x3 as=after; @special3 as=after; @special4 as=after; thunder=0; t2.4
on ally-after/5: thunder=min(3,thunder+1)
always: +dmg 25 self; +cr 10 self if extra; +cd 0.35*cd all on=after; +dmg 50 all on=after if extra & front>0
use: azure if thunder>=3, ex, basic

# ju-fufu 1391 help atk add=attack,rupture e=120
start: might=0
on tick/4: @basic2 as=huwei; might=min(200,might+20); do roar if might>=100
roar: @chain2 as=chain,after; might-100; mom=min(15,mom+4) if open; t0
on tick: @dash3 as=huwei if mom>0 & front==0; might=min(200,might+25) if mom>0 & front==0; mom-1 if mom>0 & front==0; do roar if might>=100
ex: @ex; might=min(200,might+80); mom=min(15,mom+3); cost 60
ult: @ult; might=min(200,might+100); mom=min(15,mom+6)
assist: @assist; mom=min(15,mom+1)
on any-act/20: might=min(200,might+100) if open
always: +cd 20+min(30,max(0,(atk-2800)/20)) all; +dmg 20 all on=chain; +dmg 40 all on=ult; +final 10 all on=chain; +final 25 all on=ult; +impf 50+min(20,max(0,(atk0-2800)*0.034)) self; +daze 50 self on=huwei; +stun 20 all if open & extra
on ally-ult: dec 300 who if extra & who.attack+who.rupture>0
use: ex if open==0, basic

# alice 1401 lead ano add=anomaly,support e=120
start: blade=300
basic: @basic/1-4; blade=min(300,blade+54); do fifth
fifth: @basic/5 if edge==0; @basic/6 if edge>0; edge=0; blade=min(300,blade+26)
ex: @ex; blade=min(300,blade+100); do fifth; cost 40
waltz: @basic2/3; proc physical same; blade=0; do fifth; t4
ult: @ult; blade=min(300,blade+200)
chain: @chain; blade=min(300,blade+30); do fifth
counter: @counter; blade=min(300,blade+25); do fifth
quick: @quick; blade=min(300,blade+20); do fifth
assist: @assist; blade=min(300,blade+75); do fifth
on anomaly: blade=min(300,blade+10) if mine; edge=1 if mine; +bu 25 self 30s if mine
on disorder: blade=min(300,blade+30) if extra
on tick: bloom 19 if is.physical
always: +mult 110 all on=dis-physical; +ap 1.6*max(0,am-140) self if extra
use: waltz if blade>=300, ex, basic

# ukinami-yuzuha 1411 help atk am add=anomaly,same e=120
start: candy=3
ex: @ex; candy=min(6,candy+2); scare=40; +atkf min(1200,0.4*atk0) all 40s; +dmg 15 all 40s; quick; cost 60
chain: @chain; candy=min(6,candy+1); quick
ult: @ult; candy=min(6,candy+2); scare=40; +atkf min(1200,0.4*atk0) all 40s; +dmg 15 all 40s; energy 25 allies; quick
assist: @assist2; candy=min(6,candy+1); @basic4 el=partner pale if scare>0
on tick: @basic3 el=partner pale if scare>0; scare-1 if scare>0
on ally-act/8: @basic2 as=after if candy>=1; @basic4 el=partner pale if candy>=1 & scare>0; candy-1 if candy>=1
on tick/3: @basic5/1 if front==0
always: +bu 0.2*min(100,max(0,am-100)) all if extra; +ano 0.2*min(100,max(0,am-100)) all if extra; +dis 0.2*min(100,max(0,am-100)) all if extra; +bu 25 self on=basic3,basic4
use: ex if scare<=12, ex if open==0 & en>=110, basic

# pan-yinhu 1421 help atk stay1 add=rupture,same e=120
ex: @ex; @special2; +sf min(720,0.24*atk0) partner 25s; +dmg 30 all 14s if extra; energy 2 self; quick; heal; cost 60
ult: @ult; heal
use: ex, basic

# ye-shunguang 1431 lead crit add=support,defense e=120
start: force=2
basic: @basic; force=min(6,force+1)
counter: @counter; force=min(6,force+0.24)
assist: @assist2
ex: @ex; force=min(6,force+1); cost 60
mind: +weak min(110,opened) self now if open==0; @assist; @basic7/1 x2; @ex2/1 x0.3333; @basic5 x2; @basic4; @ex3; force=spare; spare=0; veil; t8
ult: +weak min(110,opened) self now if open==0; @ult; @basic7/1 x2; @ex2/1 x0.3333; @basic5 x2; @basic4; @ult2 as=ult; force=min(6,force+spare); spare=0; veil; t6.5
on veil: spare=min(3,max(spare,force+3-6)) if extra & mine==0; force=min(6,force+3) if extra & mine==0
always: +cr 30 self; +dmg 25 self
use: mind if force>=6, ex, basic

# manato 1441 lead crit sheer hp add=support,stun e=120
basic: +cd 50 self now; @basic2; energy 0.9*14 self
ex: @ex; heal; cost 80
assist: @assist/2
always: +hp 8 self; +cr 9.5 self; +dmg 0.95*20+20+10 self on=fire; +res 8 self on=fire
use: ex, basic

# lucia 1451 help hp stay1 add=rupture,stun e=120
start: dream=60
basic: @basic/1-4; do whim if deep==0; do upgrade if deep>0
ex: @ex; hp 70 as=ex; well=well+16 if deep>0; gain=60; do rise; do dark; do whim if deep==0; do upgrade if deep>0; cost 60
chain: @chain; hp 70 as=chain; gain=40; do rise; do dark
ult: @ult; hp 70 as=ult; well=well+32 if deep>0; next=1 if deep>0; gain=100; do rise; do dark; heal; quick
whim: @basic/5; gain=40; do rise; t0
upgrade: @basic/6; hp 70 as=basic; rest=8; +dmg 20 all 12s; do dark; do sink; t0
rise: dream=min(100,dream+gain) if deep==0; do wake if deep==0 & dream>=100; t0
wake: deep=1; well=40; veil; quick; t0
dark: +sf min(900,12+7.4*hp0/200) all 20s; +cd 30 all 20s if extra; t0
sink: dream=max(0,dream-25); deep=0 if dream<=0; gain=100*next if deep==0; do rise if deep==0 & next>0; next=0 if deep>0; t0
assist: @assist; hp 70 as=assist; gain=40; do rise; do dark
counter: @counter/1 if deep==0; @counter/2 if deep>0; gain=20; do rise
on ally-act: do after if deep>0 & dream>=25 & rest<=0
after: @quick/3 as=after; hp 70 as=after; rest=8; +dmg 20 all 12s; do dark; do sink; t0
on tick: rest-1 if rest>0; well-1 if well>0; deep=0 if well<=0
always: +hp 5 all if well>0
use: ex, basic

# evelyn 1321 lead crit add=stun,support e=120
basic: @basic; ember=min(100,ember+60)
garrote: @basic2; @basic3; ember-100; tether=min(3,tether+2)
snare: @chain; tether=1
ex: @ex; ember=min(100,ember+40); cost 60
ult: @ult; tether=min(3,tether+1)
always: +cr 0.9*25 self; +dmg 30 self on=chain,ult if extra; +mult 25 self on=chain,ult if extra & cr>=80
use: snare if tether>=3, garrote if ember>=100, ex, basic

# seed 1461 lead crit add=attack e=120
start: steel=60
on spent: steel=min(150,steel+0.5*n) if who.attack
basic: @basic; @basic2; steel=min(150,steel+35)
bloom: @basic2; @basic3; @basic4; steel-120
ex: @ex; @basic2; steel=min(150,steel+20); cost 60
ult: @ult; steel=min(150,steel+60)
on tick: energy 2*front partner if extra
always: +atkf 0.95*1000 each.attack if team.attack>=2; +cd 0.95*30 each.attack if team.attack>=2; +dmg 0.95*25 each.attack if team.attack>=2; +dmg 30 self on=basic2,basic3,basic4,ult if extra; +res 25 self on=basic2,basic3,basic4,ult if extra
use: bloom if steel>=120, ex, basic

# banyue 1471 lead crit sheer hp add=support,stun e=120
basic: @basic2; t3.1
ex: @ex; @ex5; wrath=min(150,wrath+30); cost 60; t1.9
fury: +dmg 10 self now if extra; @basic3; @ex; @ex5; @ex3; @ex6; @basic5; @basic4; energy 40 self; wrath=0; t7
on parry: wrath=min(150,wrath+4)
on dodge: wrath=min(150,wrath+4)
start: energy 60 self; wrath=120
always: +sf 300 self; +dmg 36 self on=fire; +cd 36 self
use: fury if wrath>=120, ex, basic

# dialyn 1481 help crit add=attack,rupture e=120
start: stars=60
on tick: stars=min(120,stars+0.6)
ex: +cd 50 self now if extra; @ex2; @ex3; @ex4; stars=min(120,stars+22.5); flat 9.6*p.atk if extra & p.attack; flat 12*p.sf if extra & p.rupture; +dmg 40 all 30s if extra; sour=1; cost 75
call: @ex; stars-90; ask partner ult; quick
ult: @ult; +dmg 40 all 30s if extra
on open: extend 2 if sour>0; +stun 30 all 14s if sour>0; sour=0
always: +impf min(100,2*max(0,cr0-50)) self
use: call if stars>=90 & open, ex if open==0, basic

# sunna 1491 help atk add=attack,same e=120
start: claws=2; energy 15 self if extra
ex: @ex/2; @ex2/1; +atkf min(1050,0.3*atk0) all 40s; +atkf 50 all 40s; +stun 30 all 40s if extra; veil; quick; gaze=1; cost 70
chain: @chain; quick; gaze=1
ult: @ult; claws=min(6,claws+6); heal; quick; gaze=1
on veil: claws=min(6,claws+2)
on anomaly/10: claws=min(6,claws+1)
on ally-act/4: lendx who 300 cr100 cd150 as=gaze if gaze>0 & who.attack; lendx who 480 cr100 cd150 as=gaze if gaze>0 & who.anomaly; gaze=0; @basic2 if claws>=1; gaze=1 if claws>=1; claws-1 if claws>=1
use: ex, basic

# aria 1501 lead ano am add=stun,support,anomaly,same e=120
basic: @basic; fans=min(8,fans+1)
ex: @ex; @ex2; fans=min(8,fans+6); cost 80
pitch: +bu 20 self now; @basic2/3 if rage==0; @basic2/5 if rage>0; bloom 1.75*am0*(1+0.5*open) if is.any; fans-2
chain: @chain; fans=min(8,fans+4)
ult: @ult; fans=min(8,fans+6); rage=15; +atkf 50 all 30s; veil
on veil/1: fans=min(8,fans+4) if extra
on tick: rage-1 if rage>0
always: +ap 90 self; +early 3 all on=ether if extra
use: pitch if fans>=2, ex, basic

# nangong-yu 1511 help am add=anomaly,same e=120
start: beats=30
on tick: beats=min(100,beats+3.8)
on anomaly/6: beats=min(100,beats+12)
on anomaly: vib=min(4,vib+1) if open & rung==0
on disorder: vib=min(4,vib+1) if open & rung==0
on bloom: vib=min(4,vib+1) if open & rung==0
on tick: boom=vib>=4; rung=1 if boom; vib=0 if boom; bloom 450*2 if boom & is.any; boom=0
on open: extend 3; dance=2 if extra; rung=0; free=1 if extra; energy 40 self if extra
on close: bloom 450*(1+0.25*vib) if vib>0 & is.any; vib=0
smash: @basic2/2-3; beats-100; +dmg 25 all 30s; polar 25 if open & is.any & dance>0; dance=max(0,dance-1)
ex: @ex; +dmg 25 all 30s; polar 25 if open & is.any & dance>0; dance=max(0,dance-1); cost 40
ult: @ult; +atkf 50 all 30s; veil
basic: @basic
always: +ap 120 self; +impf max(0,am0-110) self; +bu 35 self on=basic2,ex; +daze 20 self on=basic2,ex; +bu 30 all if open & extra; +bu 30 all on=chain if open & extra; +stun 30 all
use: smash if beats>=100, ex if open & dance>0, ex if open==0, basic

# cissia 1521 lead crit er add=stun,same e=120
start: venom=3; got=6
corrode: @basic3; atk 335; t0
on tick/5: do corrode if venom>0; venom-1 if venom>0
basic: @basic; more=2+open; do gain
kiss: @basic2; do corrode venom; venom=0; got-6; quick
ex: @ex/1; @basic/4; more=5+open; do gain; quick; cost 60
chain: @chain; more=3; do gain; quick
ult: @ult; more=3; do gain; +cd 5 all 30s; veil; quick
gain: got+more; do corrode max(0,venom+more-6); venom=min(6,venom+more); t0
always: +shred min(25,6+max(0,(er0-1.4)/0.12)) all on=electric; +cd 40 all if extra; +cd 10 self if extra; +cr 15 self; +daze 40+20*(team.electric>=2) self on=basic3
use: kiss if got>=6 & venom>=2, ex, basic

# billy-starlight 1531 lead crit sheer hp add=stun,defense,support e=120
start: energy 60 self; grit=30
on tick: grit=min(120,grit+0.5)
basic: @basic/4; @special; @ex; grit=min(120,grit+22); lose 16
ex: @special; @ex; @ex3; heal; lose 16; grit=min(120,grit+8); cost 60
star: @basic2; grit-100
chain: @chain; grit=min(120,grit+15)
on dodge: grit=min(120,grit+8)
always: +cd 90 self; +dmg 40 self on=chain,ult,ex,basic2 if extra
use: star if grit>=100, ex, basic

# promeia 1541 lead ano am add=anomaly,support e=120
start: trial=2
basic: @basic; chill+19; do turn; t4.5
ex: @ex; @special2; chill+7.2; do turn; cost 40; t2.1
counter: @counter; @basic/5; chill+20.1; do turn; t2.1
turn: trial=min(2,trial+1) if chill>=50; chill-50 if chill>=50; t0
judge: @ex2; bloom 635 if is.any; trial-1; @basic/5; chill+5.8; do turn; t2
chain: @chain; bloom 100 if is.any; @basic/5; chill+10.6; do turn; t2
ult: @ult; bloom 250 if is.any; @special3; chill+13.8; do turn; t1
quick: @quick; chill+2.4
assist: @assist; @basic/5; chill+12.9; do turn; t2.1
on anomaly: chill+5 if el.ice
on disorder: chill+5
on vortex: chill+5
on bloom: chill+15 if mine==0; dec 100 self if mine; do turn
always: +ap 1.5*max(0,am0-150) self; +ano 0.35*max(0,am0-150) all on=bloom; +shred 40 all on=bloom if extra; +bu 30 self if extra; +early 3 all on=ice,frost if extra
use: judge if trial>=1 & is.any, ex, basic

# pyrois 1551 lead crit add=stun,support e=120 ult=2000
start: rays=30
on tick: rays=min(60,rays+0.5); energy 0.37 if sun
basic: @basic; rays=min(60,rays+10)
slash: @basic2/3-4; rays-30
ex: @ex; @special2; rays=min(60,rays+15); cost 40
chain: @chain; rays=min(60,rays+10); dec 300 self if extra
ult: do right if sun & left<=4; do upper if sun & left>4; do lower if sun==0; @special2
lower: @ult2; sun=1; t0
upper: +cd 40 self 21s on=ult if open; @ult; rays=min(60,rays+30); t0
right: @ult4; atk 2250 as=ult if open; shut 0 if open; t0
hold: sun & max(open==0,min(left>4,dec<2700))
always: +dmg 40*sun self; +cd 40 self if extra
use: slash if rays>=30, ex, basic

# velina 1561 help ano er add=anomaly,same e=120
start: gust=45
ex: @ex; @ex2; gust=min(135,gust+90); cost 90
storm: @ex3; gust-90; do sweep; quick; t1.5
sweep: +bu 15 self now if extra; +daze 30 self now if extra; @special2/1 x10; atk 391 el=partner as=special; bloom 255 el=wind if is.wind; +bu 14 all 35s; t0
ult: @ult; bloom 680 el=wind if is.wind & extra; quick
on vortex/3: bite+1; @special3 if bite<=2; bloom 145 el=wind if bite<=2; do sweep if bite>2; bite=0 if bite>2
basic: @basic
always: +dmg min(35,21*max(0,er0-1.2)) self; +am min(84,50*max(0,er0-1.2)) self; +ano 10 self on=wind if extra; +ano 10 self on=vortex if extra; +mult 50 self on=vortex
use: storm if gust>=90, ex, basic

# norma 1571 help crit add=attack,rupture,same e=120
start: heat=60
on tick: heat=min(100,heat+1.5); nah-1 if nah>0; missile-1 if missile>0
on tick/3: @special2 if nah>0 & missile==0
on tick/2: @special2 if nah>0 & missile>0; @ex2/1 if nah>0 & missile>0 & open==0; @ex2/2 if nah>0 & missile>0 & open
ex: @ex/1; @ex/2 if open==0; @ex/3 if open; @ex/4; @ex/5 if open==0; @ex/6 if open; heat=min(100,heat+24); nah=48; cost 60; t2.5
hat: @basic2; heat-80; missile=8; ask partner chain
ult: @ult; heat=min(100,heat+30)
on open: extend 2 if extra; missile=8
always: +cd 1.7*min(50,max(0,cr0-50)) self; +daze 0.8*min(50,max(0,cr0-50)) self on=ex,special,ult; +atkf min(1200,1.25*got.sf) self; +atkf 870 self if extra & nah>0; +dmg 20 all if extra & nah>0; +stun 30 all if extra
use: hat if heat>=80, ex if open==0, basic

# remielle 1581 help ano noparry add=anomaly,same e=120
start: flow=0; rad=120
on anomaly: capture 3 if flow>0
on tick: flow-1 if flow>0
on tick/3: @special2 x0.3 if flow>0
ex: @ex; rad=120; cost 60
glide: @special2; flow=20; rad=0; drop; +dmg 18 all 60s
back: @assist2; flash 320*(1+0.002*ap); @basic4; flash 320*(1+0.002*ap); drop; extend 3; flow=0; rad=120
ult: @ult; flash 336*(1+0.002*ap)
hold: (kept<1)+(kept<3)*(flow>1)
basic: @basic
always: +final 0.02*ap+10*(team.anomaly>=3) all on=ano,dis; +atkf min(1600,0.12*atk0) all if extra & team.anomaly==2; +atkf min(1600,0.4*atk0) all if extra & team.anomaly>=3; +bu 15 all if extra
use: back if kept>=3, back if kept>=1 & flow<=1, glide if rad>=120 & flow==0, ex if flow==0, basic

# sigrid 1591 lead crit add=support,stun e=120
basic: @basic; do spear
spear: @basic2 if stage==0; @basic3 if stage==1; @basic4 if stage==2; stage=(stage+1)%3; t1.6
ex: @ex2; do spear; cost 50
counter: @counter; do spear
assist: @assist; do spear
chain: +dmg 20 self 50s on=basic2,basic3,basic4; @chain; @basic2; @basic3; @basic4
ult: @ult; do spear
always: +cr 0.95*66 self; +stun 20 self; +atkf 840 self if extra; +dmg 15 self if extra & is.wind
use: ex, basic

# sunbringer 1601 lead crit sharp parries add=stun,defense,armorer e=120
start: energy 60 self
basic: @basic/1-4; gash=min(3,gash+0.8); do maim if gash>=1
maim: @basic/5 x floor(gash) as=maim; wish=min(160,wish+40*floor(gash)); tell maim; gash=gash-floor(gash); t0
ex: @ex2; @ex5; gash=min(3,gash+1.6); do maim if gash>=1; cost 60
gather: @basic3 as=ember; @ex3 as=ember; @ex6 as=ember; wish-120
chain: @chain; gash=min(3,gash+0.6); do maim if gash>=1
ult: @ult as=ember; @ult2 as=ember if wish>=60; extend 1; wish=max(0,wish-60)
assist: @assist; gash=min(3,gash+0.8); do maim if gash>=1
on maim: wish=min(160,wish+40) if mine==0
always: +cr 40 self; +shred 20 self; +mult 60 self on=ember; +daze 50 self on=parry; +mult 40 each.armorer on=maim; +lac 25 each.armorer if extra
use: gather if wish>=120, ex, basic

# claret 1611 lead crit sharp add=stun,armorer,same e=120
start: energy 60 self
ex: @ex; ink=16; gash=min(3,gash+0.5); cost 60
forge: @basic2; gash=min(3,gash+1.1)
burial: @special2/1; @special3; @special2/3 x min(3,floor(gash)) as=maim; tell maim; gash=max(0,gash-3); do link; t2.7
link: @basic3; @basic2/3; gash=min(3,gash+0.6); t2.5
chain: @chain; ink+2 if ink>0; gash=min(3,gash+0.5); do slash if ink>0
slash: @basic2/3; gash=min(3,gash+0.5); t1.3
ult: @ult; energy 10 self; gash=min(3,gash+1); do slash if ink>0
assist: @assist2; gash=min(3,gash+1)
on tick: ink=max(0,ink-1) if front
on anomaly/18: dec 300 self if el.wind & extra
always: +cr 0.95*30 self; +lac 25 each.armorer if extra
use: burial if ink>0 & gash>=3, burial if ink>0 & open & gash>=2, ex if ink==0, forge if ink>0, basic

# roxy 1621 help crit er add=attack,rupture,armorer e=120
start: energy 40 self if extra
ex: +bu 30 self 50s if extra; @ex/1; @ex/2 x2.17; @ex2/1; @ex2/2 x3; @special2; @special3/1 x3; @special3/3; cost 75; t4.5; +cd min(40,0.4*cr) all 50s if is.wind; +lac min(20,0.2*cr) each.armorer 50s if is.wind
ult: @ult
assist: @assist2
on anomaly: +cd min(40,0.4*cr) all 50s if el.wind; +lac min(20,0.2*cr) each.armorer 50s if el.wind
on open: extend 2 if extra
always: +atkf min(960,500*max(0,er0-1.2)) self; +impf min(76.8,40*max(0,er0-1.2)) self; +dmg 80 self if extra; +stun 30 all if extra; +stirs 8 all if extra; +early 20 all on=wind if extra
use: ex, basic

# severian 1631 lead crit add=support,stun,camp e=120
basic: @basic/1-4; flow=min(150,flow+20)
spin: @basic2; flow=min(150,flow+35)
hunt: @basic3; flow-100; t2.4
ex: @ex; cost 80; do spin; do spin
counter: @basic2; flow=min(150,flow+50)
chain: @chain; flow=min(150,flow+35)
ult: @ult; flow=min(150,flow+100)
always: +cd 60 self; +dmg 25 self; +dmg 30 self if team.wind>=2; +atkf 8.5*min(100,cr) self if extra
use: hunt if flow>=100, ex, basic

# phoenix 1641 lead ano am add=anomaly,same e=120
basic: @basic; pyre=min(120,pyre+18)
ex: @ex2; @ex3; @ex; @basic/3-4; pyre=min(120,pyre+57); cost 80
purge: @basic2; bloom 445 if is.any; pyre-90
chain: @chain; pyre=min(120,pyre+15)
ult: @ult; @chain2; bloom 597 if is.any; pyre=min(120,pyre+15); quick
on tick/8: atk 50 as=ex if anomalies>0
always: +ap 85 self; +anocr 30+0.7*min(100,max(0,am0-155)) all; +anocd 25+15*extra all; +anocd 40 self on=bloom
use: purge if pyre>=90, ex, basic

# kafka 1651 lead ano er add=support,anomaly e=120
ex: @special2; @ex/1 x2; @ex/2; polar 45 60 light; show=min(120,show+45); cost 60
ex2: +bu 50 self now; @special2; @ex2/1 x2; @ex2/2; show=min(120,show+45); cost 60
echo: @basic2; polar 25 28; show-90
basic: @basic; polar 1 2.3 light if is.any
ult: @ult; polar 25 28 if is.any
on struck/10: polar 3 4.6 light if is.any
always: +ap 90 self; +weak 35 all on=dis if open==0; +am min(140,83.3*max(0,er0-1.2)) self if extra; +early 4 self on=electric if extra
use: echo if show>=90 & is.any, ex if is.any, ex2, basic

# robin 1661 help hp stay1 noparry add=armorer,stun e=120
start: dec 3000 self if extra; shield
on ally-act/10: sing=en>=40; energy 0-40 self if sing; @ex as=after if sing; hp 140 as=after if sing; @special2 as=after if sing==0; star=min(160,star+20); shield
glow: @assist; @special; star-120; beat=1; shield; quick
chain: @chain; @special; shield; quick
ult: @ult; @special; beat=1; energy 20 each.armorer; shield; quick
assist: @assist2; @special; shield; quick
on maim: energy 15 self
basic: @basic
always: +dmg 20 all; +deff min(800,80*max(0,(hp0-16000)/1000))*(1+0.25*beat) all; +atkf 800 each.stun if extra
use: glow if star>=120, basic

# cecilia 1671 help crit add=attack,same e=120
start: notes=4; energy 80 self if extra
ex: @ex; notes=min(6,notes+2); +cd 35 all 50s; +stun 20 all 50s if extra; do song if notes>=4; cost 80
song: @ex2; chorus=8; notes-4; veil; +atkf 50 all 50s; +stun 20 all 50s if extra; t0.5
on tick: chorus-1 if chorus>0
on ally-act/10: @ex3 as=after; notes=min(6,notes+1)
on ally-act/1: @basic2 as=after if chorus>0 & who.attack
ult: @ult; dec 500 each.attack; quick
always: +atkf 200+20*min(50,max(0,cr0-50)) all; +early 10+10*(team.wind==1) all on=wind if extra; +am 1.8*min(50,max(0,cr0-50)) self if extra & team.wind==1; +vuln 0.2*min(50,max(0,cr0-50)) all if extra & team.wind>=2 & is.wind
use: ex, basic

# hugie 1691 lead crit sheer hp add=support,stun,camp e=120
start: energy 60 self
basic: @ex3; combo=min(6,combo+3)
ex: @ex2/1; heal; combo=min(6,combo+1); cost 60
finish: @ex4 if big<1; @ex5 if big>0; @ex6; combo=1; big=max(0,big-1)
ult: @ult; big=1; combo=6
on ally-act/20: dec 200 self if extra
counter: @counter/1
always: +cr min(40,2*max(0,(hp0-10500)/400)) self; +dmg 20 self on=ice if extra; +dmg 0.9*15 self on=ex3,ex6 if extra
use: finish if combo>=6, ex, basic
`;export{e as default};