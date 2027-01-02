var e=`// Endfield's characters as plain facts, read by core/live.ts. The notation is explained in core/KITS.md, "Everybody on the field".
// Numbers are for skills at rank 12. Four- and five-star characters count with all their potentials, six-star ones with none.
// "blade" means basic attacks deal physical damage whatever the element.
// How long attacks take and when their blows land was measured by Andre's Bench (andresbench.moe, data from the Talos Wiki). The few seconds nobody measured are our estimates, listed in README.md.
// Factors in front (0.7*20) are our guess of how often something is there.

# akekuri 1 help blade e=108 gives=19 fin=2.5
basic: atk 180 el=physical; atk 111 el=physical z17 as=basic,final; t3.98; lands3.13
skill: cost 100; atk 320 z10; inflict heat; t1.57
combo: wait 9; atk 360 el=physical z10; sp+7.5*(1+min(0.75,0.0015*int0)); sp+7.5*(1+min(0.75,0.0015*int0)); energy 10 self; still0.6; t1.5
ult: sp+80/3; sp+80/3; sp+80/3; link; +atk 10 all 8s; t1.87
on open: cue
on node: cue
on sp: +atk 10 self 10s x5 if mine
use: skill

# alesh 2 help blade e=85 gives=19 fin=3
start: k=0
basic: atk 186 el=physical; atk 124 el=physical z17 as=basic,final; t3.99; lands3.36
skill: cost 100; k=foe.cryo; atk 450 el=physical z10; take arts if k>0; react cryo 1 if k>0; sp+15+10*k if k>0; t2.0
combo: wait 8; atk 300+180*min(0.4,0.1+0.0005*int0) el=physical z10; sp+15+10*min(0.4,0.1+0.0005*int0); energy 10 self; +atk 15*min(0.4,0.1+0.0005*int0) all 10s; t2.28
ult: atk 1225 z20; inflict cryo; sp+25; t2.6
on took: cue if el.burn+el.shock+el.freeze+el.rot>0
on react/3: energy 4 self if el.cryo; energy 8 self if el.cryo & mine
on sealed/3: energy 4 self
on unsealed: cue
use: skill if foe.cryo>=need, skill if sp>=280

# antal 3 stay1 e=90 gives=15 fin=1.4
start: focus=0
basic: atk 192; atk 115 z15 as=basic,final; t3.3; lands2.90
skill: cost 100; atk 200; focus=60; +vuln 13 all 60s on=electric,heat; t1.13
combo: wait 24; atk 340 z10; again; energy 10 self; still0.67; t1.03
ult: +amp 22 all 12s on=electric,heat; t1.43
on tick: focus-1 if focus>0
on inflict: cue if focus>0
on state: cue if focus>0
use: skill if focus<=1, skill if sp>=290

# arcane 4 lead first e=100 gives=17 fin=2.3
start: trap=0; field=0
basic: atk 245; atk 106 z17 as=basic,final; t4.01; lands3.23
skill: cost 100; atk 500 z10; inflict nature; back 30 if trap>0; +vuln 4 all 2s on=nature,cryo if trap>0; atk 120 z5 as=combo if trap>0; atk 500 as=combo if trap>0; trap=0; t0.83
combo: wait 12; atk 80 z5; +vuln 4 all 4s on=nature,cryo; trap=4; energy 10 self; still0.6; t0.57
ult: atk 180 z10; react nature 1; +amp 24 self 20s on=arts; field=2; t1.6
lock: sp<100
makes: nature 25 x1.1
on inflict: cue if el.nature>0; cue if foe.arts>=2
on final: atk 360 as=ult if field>0; atk 1440 z10 as=ult if field==1; field-1 if field>0
on tick: atk 120 z5 as=combo if trap==1; trap-1 if trap>0
use: skill if trap>0, skill

# arclight 5 lead first blade e=76.5 gives=17 fin=2.6
start: trig=0
basic: atk 191 el=physical; atk 107 el=physical z16 as=basic,final; t3.5; lands2.73
skill: cost 100; atk 202 el=physical z5; atk 405 z5 if foe.shock>0; sp+50 if foe.shock>0; trig+1 if foe.shock>0; take shock; +dmg 0.104*int0 all 15s on=electric if trig>=2; trig=0 if trig>=2; t1.5
combo: wait 3; atk 350 el=physical z5; sp+10; energy 5 self; still0.5; t1.2
ult: atk 350 z10; inflict electric; atk 550 z10; k=foe.electric; take arts if k>0; react electric 1 if k>0; t1.9
on react: cue if el.electric
on took: cue if el.shock
use: skill if foe.shock>0

# ardelia 6 stay2 e=90 gives=18 fin=2.8
basic: atk 276; atk 124 z18 as=basic,final; t4.33; lands3.47
skill: cost 100; atk 320 z10; heal; atk 320 if foe.rot>0; +vuln 20 all 30s on=physical,arts if foe.rot>0; take rot; t1.6
combo: wait 17; atk 350 z10; react nature 1 7; energy 10 self; still0.8; t0.8
ult: atk 990 z18; heal; t2.7
on final: cue if foe.arts==0 & foe.vuln==0
use: skill if foe.rot>0, skill if sp>=290

# argent-flow 7 lead first blade e=80 gives=25
start: bolt=0; sun=0
basic: atk 345 el=physical; atk 135 el=physical z23 as=basic,final; t4.44; lands3.64
skill: cost 100; atk 350 el=physical z10; lift; t1.5
skill2: cost 100; atk 700 z10; k=foe.electric; take arts if k>0; react electric 1+k; vulnerable 1 if k>0; +ap 45 all 20s; bolt=0; t1.5
combo: wait 18; atk 360 z10; inflict electric; bolt=20; energy 10 self; still0.2; t1.43
ult: atk 525 z5; inflict electric; crush; atk 750 z5; t2.1
blast: atk sun*330*(1+0.006*ap) as=sunder; sun=0; t0
always: +mult 20 all on=crush if sun>0
on vuln: cue
makes: electric wide
on react: sun=min(12,sun+n) if mine & el.electric
on broken: do blast if el.crush & sun>0
on crushed: do blast if sun>0
on tick: bolt-1 if bolt>0
hold: (foe.vuln==0)+(sun<3*(need-1))
use: skill2 if bolt>0 & (need<3)+(cool.combo<=0)+(bolt<=1), skill if bolt<=0 & cool.combo<=1.5

# avywenna 8 lead blade e=85 gives=19 fin=2
start: lances=0; big=0
basic: atk 199 el=physical; atk 113 el=physical z17 as=basic,final; t4.23; lands3.19
skill: cost 100; atk 150 z5; atk 168*(1+0.15*soft.electric)*lances z5*lances; atk 432*(1+0.15*soft.electric)*big z10*big; energy 6*(lances+big) self; inflict electric if big>0; lances=0; big=0; t1.32
combo: wait 12; atk 380 z10; lances=min(6,lances+3); energy 18 self; still0.5; t0.73
ult: atk 950 z20; big=min(2,big+1); energy 6 self; +vuln 10 all 10s on=electric; t1.53
always: +dmg 8 self on=electric
on final: cue if foe.electric+foe.shock>0
use: skill if lances+big>=3, skill if sp>=280

# camille 9 help e=130 gives=20 fin=1.7
start: bat=0
basic: atk 246; atk 113 z18 as=basic,final; t4.04; lands3.09
skill: cost 100; atk 200 z10; inflict heat; bat=45; +vuln 7 all 45s on=heat; t0.63
combo: wait 18; atk 300 z10; sp+20; energy 10 self; atk 100 if bat>0; link if bat>0; do feast if bat>0; do feast if bat>0; still0.6; t1.97
ult: atk 600 z15; inflict heat; sp+40; atk 500 z20 as=combo; sp+40; link; do feast; do feast; t2.33
on tick: bat-1 if bat>0
on took: cue if el.heat
feast: +dmg 4 self 40s x5 on=heat; +dmg 1 allies 40s x5 on=heat; t0
use: skill if bat<=2, skill if foe.heat<4

# catcher 10 stay1 blade e=72 gives=25 fin=2.5
basic: atk 288 el=physical; atk 160 el=physical z22 as=basic,final; t4.92; lands3.75
skill: cost 100; wait 4; back 40; atk 400 z20; vulnerable 1; shield; t3.6
combo: wait 33; atk 280 z10; shield; energy 10 self; still0.57; t1.43
ult: atk 1005 z20; knock 1; t1.3
on struck: cue
use: skill if strike

# chen-qianyu 11 lead blade e=59.5 gives=18 fin=2.2
basic: atk 227; atk 90 z16 as=basic,final; t3.61; lands2.95
skill: cost 100; atk 418 z10; lift; +atk 8 self 10s x5; t1.07
combo: wait 12; atk 297; lift; energy 10 self; +atk 8 self 10s x5; still0.63; t0.9
ult: atk 1660 z35; +atk 8 self 10s x5; t1.67
always: +dmg 8 self on=physical; +dmg 0.5*20 self
on vuln: cue
use: skill

# da-pan 12 lead blade e=76.5 gives=21 fin=2.1
start: fire0=0; prep=0
basic: atk 251; atk 136 z20 as=basic,final; t4.14; lands3.58
skill: cost 100; atk 300 z10; lift; vulnerable 1 if fire0<=0; fire0=45 if fire0<=0; t2.6
combo: wait 19; atk 650 z15; +dmg 6*foe.vuln self 10s on=physical; crush 1.2; energy 10 self; hasten 40 if prep>0; prep-1 if prep>0; still0.6; t1.23
ult: lift 1; atk 700; knock 1; prep=min(3,prep+1); t1.57
always: +dmg 8 self on=physical
on tick: fire0-1 if fire0>0
on vuln: cue if n>=4
use: skill

# ember 13 stay2 blade e=100 gives=28 fin=2.4
basic: atk 355 el=physical; atk 184 el=physical z25 as=basic,final; t5.44; lands4.24
skill: cost 100; atk 390 z15; knock; t2.09
combo: wait 18; atk 230 el=physical z10; knock; heal; energy 10 self; still0.5; t1.37
ult: atk 650 z25; shield; t1.63
on struck: cue; +atk 9 self 7s x3 if lead
use: skill

# endministrator 14 lead crushes blade e=80 gives=20 fin=1.7
start: seal=0
basic: atk 258; atk 90 z18 as=basic,final; t4.15; lands3.56
skill: cost 100; atk 350 z10; crush; t1.19
combo: wait 15; atk 100 z10; seal=5; tell sealed; energy 10 self; still0.87; t1.0
ult: atk 800 z25; atk 600 if seal>0; do shards if seal>0; t1.5
on ally-combo: cue
on tick: seal-1 if seal>0
shards: seal=0; atk 400 as=combo; +atk 30 self 15s; tell unsealed; t0
always: +final 20 all on=physical if seal>0
on state: do shards if seal>0
use: skill if foe.vuln>=need & ripe, skill if sp>=250

# estella 15 help blade e=63 gives=19 fin=2.1
basic: atk 203 el=physical; atk 90 el=physical z17 as=basic,final; t4.4; lands3.15
skill: cost 100; atk 490 z10; inflict cryo; t1.53
combo: wait 17; atk 360 el=physical z10; atk 270 el=physical if foe.freeze>0; +vuln 15 all 9s on=physical if foe.freeze>0; back 15 if foe.freeze>0; lift 1; energy 10 self; still0.6; t1.1
ult: atk 1100 el=physical z20; lift 1 if soft.physical; t1.83
on react/1: cue if el.cryo; energy 5 self if el.cryo & mine
use: skill

# fluorite 16 help e=90 gives=15 fin=1.8
start: slow=0
basic: atk 186; atk 135 z15 as=basic,final; t3.7; lands2.90
skill: cost 100; atk 420 z10; inflict nature; slow=9; t1.17
combo: wait 38; atk 380 z10; again; energy 10 self; still0.53; t0.93
ult: atk 1000 z20; again if foe.cryo+foe.nature>=2; t1.9
always: +dmg 20 self if slow>0; +atk 0.3*20 self
on inflict: cue if n>=2 & el.cryo+el.nature>0
on inflict/1: sooner combo 1 if el.cryo+el.nature>0
on tick: slow-1 if slow>0
use: skill

# gilberta 17 stay1 e=90 gives=16 fin=1.7
basic: atk 240; atk 112 z16 as=basic,final; t3.57; lands2.97
skill: cost 100; atk 349 z10; inflict nature; heal; t4.13
combo: wait 19; atk 315 z5; lift 1; heal; energy 10 self; still0.6; t1.8
ult: atk 750 z20; inflict nature; +vuln 30+3*foe.vuln all 5s on=arts; t1.77
always: +er 7 each.guard; +er 7 each.caster; +er 7 each.supporter
on react: cue
use: skill

# kay 18 lead blade stay1 e=150 gives=20 fin=2.6
start: arms=3; hot=0; out=0
basic: atk 250 el=physical; atk 132 el=physical z17 as=basic,final; t4.54; lands3.19
skill: cost 100; hot=min(3,hot+out); arms=min(3,arms+out); out=0; atk 300+100*hot z10; inflict nature; react heat 1 5 if hot>=3; hot=0; t1.8
combo: wait 6; atk 70 z5; sp+12; burstof nature; arms-1; out+1; energy 5 self; still0.6; t0.57
ult: atk 600 z20; inflict nature; sp+50; heal; t2.5
on inflict: cue if el.nature & arms>0
on burst: cue if arms>0
on tick/3: hot=min(3,hot+1) if out>0; arms+1 if out>0; +dmg 1.5 all 15s x3 on=arts if out>0; +dmg 1.5 all 15s x3 on=nature if out>0; out-1 if out>0
use: skill if hot+out>=3, skill if sp>=250

# laevatain 19 lead first e=300 gives=20 fin=1.9
start: flame=0; state=0
basic: atk 234; atk 119 z18 as=basic,final; t3.51; lands3.21
twilight: atk 588 as=basic; inflict heat; atk 456 z18 as=basic,final; t3.4
skill: cost 100; atk 210 z10 if state<=0; atk 700 z20 if state>0; flame+1; t1.6
skill2: cost 100; atk 210 z10 if state<=0; atk 700 z20 if state>0; atk 770 z10 if state<=0; atk 900 z10 if state>0; react heat 1 5; energy 100 self; flame=0; t4.28
combo: wait 9; atk 540 z10; flame=min(4,flame+1); +res 20 self 20s on=heat if flame>=4; energy 25 self; still0.6; t1.4
ult: state=15; t2.07
on final: flame=min(4,flame+foe.heat); take arts if foe.heat>0; +res 20 self 20s on=heat if flame>=4
on finish: flame=min(4,flame+foe.heat); take arts if foe.heat>0; +res 20 self 20s on=heat if flame>=4
changed: state>0
on tick: state-1 if state>0
on react: cue if el.heat+el.nature>0
use: skill2 if flame>=4, skill if flame<4, twilight if state>0, basic

# last-rite 20 lead selfish e=240 gives=30 fin=2.2
start: mirage=0; k=0
basic: atk 345; atk 203 z25 as=basic,final; t5.63; lands4.47
skill: cost 100; mirage=1; back 30; energy 16 self; t0.1
combo: wait 8; k=foe.cryo; take arts if k>0; atk 160; +vuln 4*k all 15s on=cryo; atk 160+240*k z15; energy 40+15*k self; still0.6; t2.53
ult: +vuln 0.5*frail.cryo self now on=cryo; atk 1600 z20; t2.87
on final: atk 320 as=skill if mirage>0; inflict cryo if mirage>0; mirage=0
on inflict: cue if el.cryo & n>=3
use: skill if mirage==0 & foe.cryo<4

# lifeng 21 lead blade e=90 gives=21 fin=2.6
start: sus=0
basic: atk 199; atk 152 z19 as=basic,final; t3.77; lands3.07
skill: cost 100; atk 440 z10; +vuln 12 all 12s on=physical if foe.vuln==0; sus=12 if foe.vuln==0; knock; t2.47
combo: wait 15; atk 480 z10; link; energy 10 self; still0.93; t1.7
ult: atk 400 z5; knock; atk 400 z5; knock; atk 600 z5 if linked>0; t1.9
on final: cue if sus>0; cue if foe.torn>0
on status: atk 100 as=blow if mine & el.knock
on tick: sus-1 if sus>0
use: skill

# liino 22 stay2 e=160 gives=20 fin=2.3
start: song=0; boon=0; show=0
basic: atk 243; atk 100 z19 as=basic,final; t3.69; lands3.29
skill: cost 25; atk 240 z3; song=60; heal; t1.7
combo: wait 8; atk 360 z5; heal; energy 20 self; boon=1; still0.93; t2.3
ult: atk 960 z20; react electric 1; +amp min(60,0.04*wil0) all 15s on=electric,nature; song=15; show=15; heal; t2.6
always: +atk 10 all if song>0
on tick: atk 180 as=ult if show==1; song-1 if song>0; show-1 if show>0
on tick/10: atk 120 as=skill if song>0 & show<=0
on tick/3: atk 120 as=ult if show>0; heal if song>0
on react: cue if song>0
on took: cue if song>0 & el.burn+el.shock+el.freeze+el.rot>0
on any-skill: back 10 if boon>0 & who.electric+who.nature>0; boon=0
use: skill if song<=1
idle: song+show>0

# mi-fu 23 lead first crushes blade e=80 gives=28
start: step=0
basic: atk 298; atk 172 z25 as=basic,final; t4.16; lands3.76
skill1: cost 100; back 50; atk 150; step=1; t0.8
skill2: cost 50; atk 200 z5; step=2*(foe.vuln>=3); crush; t1.1
skill3: cost 50; atk 600*(1+0.2*max(open,soft.physical)) z10 as=crush; tell crushed; step=0; t1
combo: wait 19; atk 250 z10; +vuln 5 all 16s on=physical; step=max(1,step); energy 10 self; still0.37; t1.51
ult: lift 1; atk 700 z20; step=max(1,step); t2.4
on vuln: cue if n>=3
use: skill3 if step==2, skill2 if step==1 & foe.vuln>=3+(need>3) & ripe, skill1 if step==0

# mimino 24 stay1 blade e=117 gives=16 fin=1.9
start: pad=0
basic: atk 221; atk 106 z16 as=basic,final; t3.63; lands3.03
skill1: cost 100; back 50; pad=1; t0.37
skill2: cost 50; atk 100 z10; pad=0; vulnerable 1; +amp 7 all 4s on=physical; shield; t0.37
combo: wait 19; atk 570 z5; pad=0; vulnerable 1; +amp 10 all 11s on=physical; shield; energy 10 self; still0.63; t1.23
ult: lift 1; +vuln 1.1*(10+min(12,0.02*wil0)) all 12s on=physical; atk 1452 z15; t2.03
always: +dmg 8 self on=physical
on status: cue if pad>0 & el.lift+el.knock>0
on react: cue if pad>0 & el.cryo
on sealed: cue if pad>0
use: skill1 if pad==0, skill2 if pad==1 & sp>=120

# perlica 25 lead e=68 gives=15 fin=1.9
basic: atk 209; atk 127 z15 as=basic,final; t3.93; lands3.00
skill: cost 100; atk 400 z10; inflict electric; t0.97
combo: wait 19; atk 180*(1+(foe.vuln>0)) z10; react electric 1 9; +final 4 all 9s on=arts; energy 10 self; still0.83; t0.87
ult: +cr 30 self now; atk 1000 z20; t1.7
always: +dmg 30 self if open
on react: +atk 20 self 5s x2 if mine & el.electric
on final: cue
use: skill

# pogranichnik 26 lead first breaks blade e=90 gives=20 fin=2.4
start: oath=0; had=0; rec=0
basic: atk 275; atk 97 z18 as=basic,final; t4.47; lands3.79
skill: cost 100; k=foe.vuln; atk 430 z10; breach; sp+10*k-5 if k>0; t2.08
combo: wait 17; atk 95 z3; sp+5; atk 122 z3 if had>=2; sp+7 if had>=2; atk 149 z4 if had==3; sp+13 if had==3; atk 297 z9 if had>=4; sp+23 if had>=4; +atk 8 self 10s if oath>0; +ap 8 self 10s if oath>0; do guard if oath>0; energy 10 self; still0.8; t3.1
ult: atk 300 z10; oath=5; t2.53
on broken: had=n; cue
on sp: rec+n if mine; +atk 8 self 20s x3 each if rec>=80; +ap 8 self 20s x3 each if rec>=80; rec-80 if rec>=80
guard: atk 100 as=ult; sp+10; atk 450 z15 as=ult if oath==1; sp+40 if oath==1; oath-1; t0
on state: +atk 8 who 10s if oath>0; +ap 8 who 10s if oath>0; do guard if oath>0
use: skill if foe.vuln>=need & ripe==0, skill if foe.vuln>=need & spends.crushes==0, skill if sp>=280

# purrchena 27 stay2 blade e=85 gives=23 fin=2.1
basic: atk 224; atk 230 z21 as=basic,final; t4.89; lands3.99
skill: cost 100; back 20+20*strike; atk 400 z20 el=nature; inflict nature; energy 10 self if strike; shield; t1.6
combo: wait 22; atk 170 z4; heal; energy 10 self; still0.67; t0.9
ult: atk 1200 z25; +vuln 4 all 5s on=arts; t4.53
on struck: cue
use: skill

# rossi 28 lead blade crit e=110 gives=21 fin=2.6
start: claw=0
basic: atk 300; atk 113 z18 as=basic,final; t4.63; lands3.34
skill: cost 100; atk 192 z5; atk 288 z15 el=heat if foe.vuln>0; do bleed 2; claw=25 if foe.vuln>0; +final 12 all 25s on=physical,heat if foe.vuln>0; lift; t1.57
combo: wait 14; k=foe.arts; atk 450+180*k z5; do bleed 2; take arts if k>0; +cr 25 self 15s; +cd 50 self 15s; lift; vulnerable 1; energy 20 self; t1.2
ult: +cd 60 self now; atk 600 el=heat; atk 1000 el=heat z25; do bleed 30; inflict heat; t1.93
on tick: atk 30 as=claw if claw>0; claw-1 if claw>0
on inflict: cue if foe.vuln>0
on vuln: cue if foe.arts>0
bleed: atk 24*min(1,max(0,cr)/100)*(1+0.5*(foe.burn>0)) el=heat as=scratch if claw>0; t0
use: skill

# si 29 lead e=80 gives=20 fin=1.9
start: ink=0; had=0
basic: atk 237; atk 144 z18 as=basic,final; t4.12; lands3.68
skill: cost 100; atk 100 z10; inflict cryo if p.heat==0; inflict heat if p.heat>0; ink=20; +final 12 all 20s; t1.17
combo: wait 15; atk 750+100*had z10; energy 10 self; still0.8; t0.7
ult: atk 500 z20; +amp 36 all 12s on=cryo,heat; hasten 100 partner; t1.97
on took: had=n if el.cryo+el.heat>0; cue if el.cryo+el.heat>0
on tick: ink-1 if ink>0
use: skill if ink<=1

# snowshine 30 stay2 blade e=80 gives=25 fin=3.1
basic: atk 256 el=physical; atk 225 el=physical z23 as=basic,final; t5.03; lands3.92
skill: cost 100; wait 4; back 40; atk 450 z20; inflict cryo; energy 10 self; shield; t4.93
combo: wait 23; heal; energy 10 self; still0.53; t0.53
ult: atk 1100 z20; react cryo 1 8; t2.03
on struck: cue
use: skill if strike

# tangtang 31 lead first e=90 gives=18 fin=1.6
start: pool=0
basic: atk 268; atk 113 z18 as=basic,final; t3.87; lands3.37
skill: cost 100; atk 180 z10; inflict cryo; +vuln 5*pool all 15s on=arts if pool>0; atk 300*(1+pool); back 20*pool if pool>0; pool=0; t1.7
combo: wait 12; atk 240 z10; pool=min(2,pool+1); energy 10 self; still0.87; t1.07
ult: atk 1020 z20; inflict cryo; +vuln 5*pool all 15s on=arts if pool>0; atk 480*(1+pool); pool=0; t2.77
on inflict: cue if el.cryo
on burst: cue
use: skill if pool>=2, skill if pool>=1, skill if foe.cryo==0

# typhoeus 32 lead e=200 gives=21 fin=2.4
start: sign=4; arr=0; k=0
basic: atk 283; atk 125 z17 as=basic,final; t3.97; lands3.13
shot: atk 65*(1+0.6*(arr>0)) as=skill; burstof nature 1+0.3*(k>0) if arr>0; arr-1 if arr>0; do taste if k>0; t0
taste: k-1; sign=min(8,sign+1); energy 12 self; t0
volley: k=foe.nature; atk 50 as=skill; take arts if k>0; do shot; do shot; do shot; do shot; atk 100 z20 as=skill; burstof nature 1+0.3*(k>0); do taste if k>0; sp+21 if lead; tell final if lead; t0
skill: cost 100; do volley; t3.5
combo: wait 19; arr=min(4,arr+floor(sign/2)); sign=0; atk 200 z10; atk 500; +dmg 10 all 5s on=burst; do volley; energy 10 self; still0.83; t4.5
ult: atk 300 z20; arr=min(4,arr+2); atk 500; do volley; still2.1; t5
on burst: sign=min(8,sign+1); cue if sign>=8
use: skill

# wulfgard 33 lead e=76.5 gives=18 fin=2.1
basic: atk 272; atk 152 z18 as=basic,final; t4.5; lands3.50
skill: cost 100; k=foe.burn+foe.shock; atk 230 z5; inflict heat if k==0; atk 850 z5 if k>0; back 20 if k>0; take burn; take shock if k>0; t1.1
combo: wait 19; atk 135 z10; inflict heat; energy 10 self; still0.6; t1.03
ult: atk 360 z15; react heat 1; hasten 100; t1.57
on inflict: cue
on react: +dmg 30 self 10s on=heat if mine & el.heat; +dmg 15 allies 10s on=heat if mine & el.heat
use: skill

# xaihi 34 stay2 e=72 gives=15 fin=1.9
start: aux=0
basic: atk 191; atk 124 z15 as=basic,final; t3.43; lands2.93
skill: cost 100; aux=2; t1.03
combo: wait 7; atk 450 z10; inflict cryo; +final 10 all 5s on=cryo; energy 10 self; still0.9; t0.87
ult: +amp 1.1*min(36,24+0.03*int0) all 12s on=cryo,nature; t1.53
on final: heal if aux>0; +amp 20 front 25s on=arts if aux>0; cue if aux==1; aux-1 if aux>0
use: skill if aux==0

// Her ultimate fires 76 shots: measured by Andre's Bench (andresbench.moe).
# yvonne 35 lead crit e=220 gives=17 fin=2
start: k=0
basic: atk 272; atk 126 z17 as=basic,final; t3.07; lands2.50
skill: cost 100; k=foe.cryo+foe.nature; take arts if k>0; atk 250 z10; atk 150+200*k if k>0; react cryo 1 if k>0; energy 10+30*k self if k>0; atk 189 z17 as=basic,final if k>0; sp+17 if k>0 & lead; tell final if k>0 & lead; t1.17
combo: wait 18; atk 600 z10; react cryo 1; energy 20 self; still0.67; t0.67
ult: +cr 0.93*30 self 9s; +cd 0.87*60 self 9s; atk 20*76 as=basic; atk 300 z20 as=basic,final; atk 600 as=basic,final if foe.freeze>0; take freeze; sp+17 if lead; tell final if lead; still2.07; t9.1
always: +cd 20 self if foe.cryo>0; +cd 40 self if foe.freeze>0
on final: cue if foe.freeze>0
use: skill if foe.cryo+foe.nature>=need

# zhuang-fangyi 36 lead first e=240 gives=18 fin=1.9
start: blade=0; state=0; lv=0; new=0; b1=0; b2=0; b3=0; b4=0; s1=0; s2=0; s3=0; s4=0
basic: atk 263; atk 108 z18 as=basic,final; t4.27; lands3.40
storm: atk 360 as=basic; atk 300 z18 as=basic,final; t2.4
add: b4=b3; s4=s3; b3=b2; s3=s2; b2=b1; s2=s1; b1=new; s1=36; blade=min(9,b1+b2+b3+b4); t0
strike: +amp 18+2*blade self 5s on=electric; atk (45+9*lv)*(blade+5) z15 as=skill if state<=0; atk (81+18*lv)*(blade+5) z15 as=skill if state>0; energy 6*blade self; inflict electric if state>0; t0
skill: cost 100; lv=foe.shock; new=min(3,lv+1)*(lv>0)+(lv==0)*(blade<3); do add if new>0; take shock if lv>0; do strike; t1.53
combo: wait 17; k=foe.electric; atk 360*(1+0.5*(state>0)) z10; take arts if k>0; react electric min(4,foe.shock+1) if k>0; energy 10+10*k self; hasten 75 if state>0; still0.6; t1.17
ult: state=25; new=3; do add; lv=0; do strike; t2.63
on final: cue if foe.electric>0
on finish: cue if foe.electric>0
on tick: state-1 if state>0; s1-1; s2-1; s3-1; s4-1; b1=0 if s1<=0; b2=0 if s2<=0; b3=0 if s3<=0; b4=0 if s4<=0; blade=min(9,b1+b2+b3+b4)
use: skill if foe.shock>0, skill, storm if state>0, basic`;export{e as default};