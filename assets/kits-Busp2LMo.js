var e=`// Wuthering Waves' characters as plain facts, read by core/live.ts. The notation is explained in core/KITS.md.
// "@s1" is an attack from moves.json. Letters: n normal, s skill, l liberation, f forte, i intro, o outro, p passive.
// Four-star characters and Rover count with all their copies, the others without.
// Counters that fill up by hitting (heat, frenzy, resolve ...) are our estimates: how much one string of attacks gives. Factors in front too.

# sanhua 1102 help add=same e=100
intro: @i1; thorn=1; +dmg 20 self 8s on=es; t1
es: @s1; prism=1; wait 10; t0.35
ult: @l1; glacier=1; energy 10 self; wait 16; t0.3
burst: +dmg 120*glacier self now on=f1; @f1; @f2 if glacier>0; @f3 if prism>0; @f4 if thorn>0; +atk 10*(glacier+prism) all 20s; glacier=0; prism=0; thorn=0; t1.6
basic: @n1~5; +cr 15 self 10s
always: +cd 100 self on=f2,f3,f4; +dmg 0.6*35 self
outro: +amp 38 next 14s on=basic
use: ult, es, burst if glacier+prism>0, basic if dec<99

# baizhi 1103 help hp e=175
intro: @i1; heal
es: @s1; heal; con 8*conc; energy 2.5*conc self; conc=0; +atk 15 all 20s; +dmg 12 all 20s on=glacio; wait 16
ult: con 20; heal; ents=6; wait 25; t0.1
basic: @n1~4; conc=4
on tick/2.5: hp 5.27 as=lib,coord if ents>0; heal if ents>0; ents-1 if ents>0
outro: +amp 15 next 30s; heal
use: es if conc>=4, ult if conc==0, basic

# lingyang 1104 lead crit standard e=125
intro: +dmg 50 self now; @i1; lion=min(100,lion+40); energy 10 self; t1.75
ult: @l1; +dmg 50 self 14s on=glacio; vig=time+12; lion=min(100,lion+60); wait 20; t0.05
stride: +mult 150 self now on=f4; @f1; @f2; @f4; @f3; @f4; @f2; @f4; @f3; @f4; @f2; @f5; @f6; con 35; lion=0; t11.7
short: +mult 150 self now on=f4; @f1; @f2; @f4; @f3; @f4; @f5; @f6; con 35; lion=0; t7.5
combo: @n3; @s2; @n4; @s2; @n5; @s2; lion=min(100,lion+60); t3.6
basic: @n1~2
outro: atk 588
use: ult, stride if lion>=100 & time<vig, short if lion>=100 & dec<99, combo if dec<99, basic

# zhezhi 1105 help coord e=125
intro: @i1; aff=min(90,aff+45); t1.3
ult: con 20; ink=21; wait 25; t0.05
basic: @n1~3; aff=min(90,aff+50); t2.25
draw: @s1; @f1; aff-90; herald=2; wait 6; t1.15
paint: +atk 12 self 27s; @f2; @f2; herald=1; t0.95
zenith: +atk 6 self 27s; +dmg 18 self 27s on=basic; @f3; herald=0; t0.9
on tick: atk 65.21 z45.7 as=basic,coord if ink>0; ink-1 if ink>0
outro: +amp 20 next 14s on=glacio; +amp 25 next 14s on=skill; energy 15 partner
hold: herald>0
use: paint if herald>1, ult, zenith if herald==1, draw if aff>=90, basic if dec<99

# youhu 1106 help heal e=100
intro: +dmg 15 self 14s on=glacio; +cr 15 self 14s; @i1; draw=1; t0.82
look: sky=min(4,1+sky*(time<blue)); blue=time+7; atk 257 as=skill; con 10; energy 5 hit; aus=min(4,aus+1); draw=0; t1.02
es: @s1; heal; draw=1; wait 15; t0.5
ult: @l1; draw=1; wait 25; t0.05
frost: @n5; draw=1; full=0; t0.72
poem: +dmg 150 self now; @f1; aus=0; heal; t1.72
basic: @n1~4; full=1; t2.35
always: +atk 20 self; +cd 15*sky self if time<blue
outro: +amp 100 partner 28s on=coord
use: look if draw>0, poem if aus>=4, ult, es, frost if full>0 & dec<99, basic if dec<99

# carlotta 1107 lead crit e=125
start: sub=30
intro: @i1; sub=min(120,sub+30); cry=3; bow=1 if sub>=120; +shred 18 self 6s; t1.22
es: @s1; +shred 18 self 6s; @s2; sub=min(120,sub+10*min(6,cry+3)); cry=0; bow=1 if sub>=120; wait 14; t2.5
tint: @n8; +shred 18 self 6s; @f1; sub=0; wait 22; sooner es 6; t2.5
ult: +mult 80*bow self now; +shred 18 self 12s; @l1; @l2 x4; @l3; sub=0; bow=0; wait 25; t4.9
basic: @n1~2; @n3~5; sub=min(120,sub+30); bow=1 if sub>=120
hold: (en>=115)*(bow>0)
outro: atk 794.2
use: tint if sub>=120, ult if bow>0, es, basic

# hiyuki 1108 lead crit chafe neg bite e=125
start: blade=1
intro: @i1; mark chafe 1; ded=min(300,ded+200); sh=1; t1.07
follow: @n3; mark chafe 1; ded=min(300,ded+100); sh=0; t0.6
es: @s1; @n3; mark chafe 1; ded=min(300,ded+200); sh=0; wait 20; t1.6
basic: @n1~3; mark chafe 1; ded=min(300,ded+100); sh=0; t1.38
splint: @n4; mark chafe 1; ded=0; far=1; t2.03
inward: @l1; do freeze; mark chafe 4; far=0; iai=3; heart=50; fore=1; jad=2; wait 25; t0.05
freeze: mark chafe 0-10 if foe.chafe>=10
chain: @n7~9; mark chafe 1; heart=min(300,heart+57); t1.26
jade: @s2; @s3; heart=min(300,heart+150); jad=0; t1.67
stance: st=1; t0.48
iaido: @f1; do freeze; mark chafe 3 if iai>0; bit=min(3,bit+1) if iai>0; iai-1 if iai>0; heart-100; st=(heart>=100); t0.6
frost: @n13; mark chafe 1; bit=0; blade=min(3,blade+1); t0.2
ult: @l2; @l3 x(blade); @s1; blade=0; fore=0; heart=0; st=0; wait 25; t0.15
on chafe: flick chafe 0.816 if mine & front & team.chafe+team.bane>1
always: +cd 40 self; +amp (30+30*(team.chafe+team.bane>2))*front all on=chafe
outro: +amp 20 allies 20s on=glacio if foe.chafe>0
hold: (far>0)+(ded>=300)+(fore>0)*((iai>0)+(bit>0)+(en>=100))
use: inward if far>0, splint if fore==0 & ded>=300, frost if bit>=3, ult if fore>0 & iai==0 & bit==0, iaido if fore>0 & st>0, stance if fore>0 & heart>=300, jade if fore>0 & jad>0 & heart>=100, chain if fore>0, follow if sh>0, es if fore==0 & dec<99, basic if dec<99

# lucilla 1109 help chafe neg add=chafe e=0
start: trace=0
intro: @i1; mark chafe 1; trace=min(150,trace+100); t0.65
es: @s1; @s3; con 20; mark chafe 1 if team.chafe>1; trace=min(150,trace+50); +res 8 all 30s on=glacio if team.chafe>1; +dmg 25 all 30s on=echo if team.chafe==1; wait 16; t1.9
ult: +dmg 30 self 10s on=basic if team.chafe>1; +dmg 30 self 10s on=echo if team.chafe==1; roll=min(10,roll+4) if team.chafe>1; @l1 if team.chafe>1; @l1 as=echo if team.chafe==1; @l2~3; mark chafe 1 if team.chafe>1; con 20; +cd 40 front 30s on=echo if team.chafe==1; film=1; wait 25; t1.7
show: @l4; @f1 x3 if team.chafe>1; @f1 x3 as=echo if team.chafe==1; tell cast-echo if team.chafe==1; tell cast-echo if team.chafe==1; tell cast-echo if team.chafe==1; mark chafe 2 if team.chafe>1; @l5 if team.chafe>1; @l5 as=echo if team.chafe==1; trace=0; roll=min(10,roll+6) if team.chafe>1; film=0; t3.2
basic: @n1~2; @n4; trace=min(150,trace+50); t1.03
on chafe/0.5: roll-1 if roll>0 & mine==0; mark chafe 2 if roll>0 & mine==0
outro: +amp 60 all 30s on=chafe if team.chafe>1; +amp 50 next 14s on=echo if team.chafe==1
hold: (film>0)+(trace>=150)
use: show if film>0, es, ult if trace>=150, basic if dec<99

# suisui 1110 help heal hp er chafe neg e=175
start: fresh=25
on tick: fresh+1
intro: +cr 80 self now if fresh>=25; +dmg 240 self now if fresh>=25; +wear 750 self now if fresh>=25; @i1; con 18*(fresh>=25); energy 13 hit if fresh>=25; mark chafe 1; fresh=0 if fresh>=25; drizzle=1; fl=0; heal
es: @s1 if drizzle==0; @s3 if drizzle>0; fl=min(600,fl+100) if drizzle>0; cloud=min(120,cloud+40) if drizzle==0; wait 6
awake: +cr 80 self now if fresh>=25; +dmg 240 self now if fresh>=25; +wear 750 self now if fresh>=25; @s2; con 18*(fresh>=25); energy 13 hit if fresh>=25; mark chafe 1; fresh=0 if fresh>=25; drizzle=1; fl=0; cloud=0; heal; wait 15
basic: @n1~3 if drizzle==0; cloud=120 if drizzle==0; @f1~4 if drizzle>0; mark chafe 1 if drizzle>0; fl=min(600,fl+604) if drizzle>0
ult: heal; con 20; scape=30; +early 3 all 30s on=frazzle,burst,chafe,erosion,flare; wait 25; t0.1
on tick: scape-1 if scape>0; walk+1 if plume>0; mark chafe 1 if walk>=6; heal if walk>=6; plume-1 if walk>=6; walk=0 if walk>=6
on used: +atk min(50,max(0,er-200)/1.2) who 6s if scape>0 & mist>0; +pen 6 who 30s on=havoc if scape>0 & el.bane; +res 12 who 30s on=havoc if scape>0 & el.bane
outro: +amp 25 all 30s; +final min(12,0.2*max(0,er-200)) front 24s if scape>0 & fl>=400; plume=floor(fl/200) if scape>0; walk=0; mist=(fl>=600)*(scape>0); drizzle=0; fl=0
hold: drizzle>0 & fl<600
use: awake if drizzle==0 & cloud>=120, es, ult if drizzle>0 & fl>=600, basic

# chixia 1202 lead crit e=150
start: bul=70
intro: @i1; bul=min(70,bul+15); t1.35
daka: @f1 x15; +atk 30 self 10s; @f1 x15; con 10; +atk 30 self 10s; bul-30; hot=1; t3
boom: @f2; +dmg 25 all 15s on=basic; hot=0; t1.15
ult: @l1; bul=min(70,bul+60); wait 20; t0.05
es: @s1; bul=min(70,bul+25); wait 9; t1.1
always: +cr 100 self on=f2; +dmg 50 self on=f2
basic: @n1~4; bul=min(70,bul+12)
hold: hot>0
outro: atk 530
use: ult if bul<=40, boom if hot>0, daka if bul>=30 & dec<99, es if dec<99, basic

# encore 1203 lead crit standard e=125
intro: @i1; may=min(100,may+40); t1.5
es: +dmg 10 self 10s on=fusion; @s1; may=min(100,may+32); wait 10; t1.85
ult: +dmg 10 self 11s; @l1; +dmg 12 self 6s on=fusion; @l2~4; +dmg 10 self 10s on=fusion; @l6; con 10; rave=3; may=100; wait 16; t3.3
rage: +dmg 12 self 6s on=fusion; @l1~4; con 0-20; rave-1; t2.9
rupture: @l6; con 10; @f2; may=0; rave=0; t0.8
welcome: @s2; energy 10 self; may=min(100,may+30); t0.85; wait 10
frenzy: @n6; @f1; may=0
basic: @n1~5; may=min(100,may+43); energy 5 self
hold: rave>0
outro: atk 707
use: rage if rave>1, rupture if rave>0, ult, es if dec<99, welcome if dec<99, frenzy if may>=100 & dec<99, basic

# mortefi 1204 help coord e=125
intro: @i1; ann=min(100,ann+60); t1.47
es: @s1; atk 101.6 as=lib,coord; +dmg 25 self 8s on=f1; ann=min(100,ann+40); hot=time+5; wait 14; t0.48
fugue: @f1; atk 101.6 as=lib,coord; ann=0; t0.95
basic: @n1~4; ann=min(100,ann+50*(1+(time<hot))); t2.7
ult: @l1; +atk 20 all 20s; rhap=17; wait 20; t0.08
always: +cd 30 self on=lib
on tick: atk 31.81*(1.8+p.heavy)*1.15 as=lib,coord if rhap>0; rhap-1 if rhap>0
outro: +amp 38 next 14s on=heavy
use: es, fugue if ann>=100, ult if dec>=75, basic if dec<99, ult

# changli 1205 lead crit e=125
start: ch=2
on tick/12: ch=min(2,ch+1)
intro: @i1; sight=1; air=1; t0.72
charge: +dmg 5*enf self now; @s3; enf=min(4,enf+1); sight=0; t0.63
es: @s1; ch-1; sight=1; air=0; t1.35
rise: @n9; +dmg 5*enf self now; @s3; enf=min(4,enf+1); sight=0; air=1; t2.73
glide: @n7; @n8; sight=1; t1.55
conq: +dmg 5*enf self now; @s2; enf=min(4,enf+1); sight=0; t1.02
ult: +dmg 20 self now; +shred 15 self now; @l1; enf=4; fiery=1; wait 20; t0.1
sac: +dmg 20 self now; +shred 15 self now; +atk 25*fiery self now; @f1; enf=0; fiery=0; air=0; t1.1
basic: @n1~4; sight=1; air=0
hold: enf>=4
outro: +amp 20 next 10s on=fusion; +amp 25 next 10s on=lib
use: sac if enf>=4, ult if enf==0, charge if sight>0 & air>0 & dec<99, es if ch>0 & sight==0 & dec<99, rise if sight>0 & enf<3 & dec<99, conq if sight>0 & dec<99, glide if air>0 & dec<99, basic

# brant 1206 lead heal er crit e=175
intro: @i1; bravo=min(100,bravo+25); step=1; t1.65
ult: @l1; heal; flame=time+12; wait 24; t0.07
second: @n11~13; bravo=min(100,bravo+24*(1+(time<flame))); heal; step=2; t2.27
third: @n14~15; bravo=min(100,bravo+14.4*(1+(time<flame))); heal; step=3; t1.4
fourth: @n16; bravo=min(100,bravo+9.4*(1+(time<flame))); heal; step=0; t0.97
basic: @n7~9; bravo=min(100,bravo+21.9*(1+(time<flame))); heal; step=1; t1.6
ashes: @f1; bravo=0; flame=0; shield; heal; t2.15
always: +atkf min(1560,12*max(0,er-150)) self if time>=flame; +atkf min(2600,20*max(0,er-150)) self if time<flame
outro: +amp 20 next 14s on=fusion; +amp 25 next 14s on=skill; step=0
use: ult, ashes if bravo>=100, second if step==1, third if step==2, fourth if step==3, basic if dec<99

# lupa 1207 lead crit e=125
intro: @i1 if pack<3; hunt=0 if pack>=3; @i2 if pack>=3; pack=0 if pack>=3
es: @s1; wolf=min(100,wolf+15); wait 12; t0.62
fang: @s1; +mult 50 self now on=s2; @s2; wolf=min(100,wolf+30); +atk 12 self 8s; wait 12
ult: hunt=time+35; pack=1; +atk 12 self 8s; @l1; @l2; match=1; wolf=0; wait 20
on any-intro: pack=min(3,pack+1) if time<hunt
air: @n8~9; wolf=min(100,wolf+17+86*match); t1.4
claw: +atk 12 self 8s; @n11; @f1 if match==0; @f2 if match>0; match=0; wolf=0; back=time+8; t3.4
on ally-ult: @f3 if time<back; back=0
basic: @n1~3; wolf=min(100,wolf+25+125*match)
always: +atk 6*pack all if time<hunt; +dmg 10+10*(team.fusion>=3) all on=fusion if time<hunt; +res 3*min(3,team.fusion)+6*(team.fusion>=3) all on=fusion if time<hunt
outro: +amp 20 next 14s on=fusion; +amp 25 next 14s on=basic
use: es if match==0 & en>=125, ult, claw if wolf>=100, air if match>0, echo if dec>=99, fang if match==0 & dec<99, basic if dec<99

# galbrena 1208 lead crit echo e=125
on any-echo: aft=min(40,aft+8) if purge==0 & mine==0 & who.set-moonlit*real*her==0; her=max(her,who.set-moonlit*real) if purge==0 & mine==0
intro: @i1; @n9~10; sin=min(100,sin+49); t2.25
es: @s1; @n6; @n3; sin=min(100,sin+37); wait 5; t2.13
basic: @n3; sin=min(100,sin+24); t0.78
rise: @s2; purge=100; sin=0; wait 13; t0.5
ult: @l1; hell=time+14; wait 25; t0.05
execute: +mult 85*(time<hell) self now; +wear 145*(time<hell) self now; +final 1.5*aft self now; @f2~5; purge=39; t3.95
again: +mult 85*(time<hell) self now; +wear 145*(time<hell) self now; +final 1.5*aft self now; @f3~5; purge=0; aft=0; her=0; t2.3
always: +amp 20 self
hold: purge>0
outro: @o1
use: ult if purge>=100, execute if purge>=100, again if purge>0, rise if sin>=100, es if dec<99, basic

# mornye 1209 help heal def er rup str tuner e=175
intro: @i1; con 20; wide=1; mom=0; do field; t1.7
field: @f1; +bu 50 all 25s; fld=time+25; heal; t0
es: @s1; heal; rest=100; wait 5
geo: @f2; rest=0; wide=1; mom=0; do field; t1.35
air: @n5~7; con 20 if time>=again; again=time+20 if time>=again; mom+40
array: @s2; heal; mom+60; wait 16
inver: @f3; mom=0; seen=time+30
basic: @n1~3 if wide==0; rest=100 if wide==0; do air if wide>0
ult: +cr min(80,0.5*max(0,er-100)) self now; +cd min(160,max(0,er-100)) self now; @l1; heal; fld=time+25; +def 20 all 25s; +bu 50 all 25s; wait 25
on tick/3: heal if time<fld
on tune: +dmg min(40,0.25*max(0,er-100)) all 8s if time<seen; @f4 if team.rup>1
on leave: wide=0
always: +early 1 all on=strain; +final 0.12*foe.strain*tbb self
outro: +amp 25 all 30s
use: geo if wide==0 & rest>=100, air if wide>0 & mom<40, array if wide>0, inver if wide>0 & mom>=100, ult if seen>time+20, es if wide==0, basic

# aemeath 1210 lead crit rup burst neg tuner sigil e=125
start: rupt=(team.rup>=team.burst); full=(rupt*(team.rup>=3)+(1-rupt)*(team.burst>=2)); form=1; sync=36
intro: @i1; sync=min(200,sync+40); star=1; mark burst 1 if rupt==0; tell shift if rupt>0; t0.9
ult: @l1; rate=min(4,rate+1+star); star=0; unb=1; form=1; keep=1; sync=min(200,sync+30); sd=2; wait 25; t0.1
mech: @s4~6; sync=min(200,sync+53); duo=1; mark burst 2 if rupt==0; tell shift if rupt>0; t2.6
girl: @n2~4; sync=min(200,sync+46); duo=1; mark burst 2 if rupt==0; tell shift if rupt>0; t2.35
duet: @f1; @f4 x((5+5*(sd>0))*(1+0.04*trail*(time<tend))) if rupt>0; pop burst 1+0.1*trail+2*(sd>0) if rupt==0; trail=0 if keep==0; keep=0; sync-100; rate=min(4,rate+1); sd-1 if sd>0; duo=0; form=(form==0); t1.28
charged: +amp 200 self now; @s8; sync=200; used=1; t0.97
fin: +amp 25*full self now; @l2; rate=0; sync=0; unb=0; used=0; form=0; t0.05
basic: @s3~5; sync=min(200,sync+36); tell shift if rupt>0; mark burst 1 if rupt==0; t2.9
on tune: @f3 if rupt>0; trail=min(30,trail+10*team.rup) if rupt>0; tend=time+30 if rupt>0
on burst: trail=min(30,trail+1) if rupt==0
always: +cd (rupt*20*min(3,team.rup)+(1-rupt)*30*min(2,team.burst)) self
hold: (unb>0)+(sync<30)
outro: +amp 10 allies 20s; +amp 10 each.rup 20s if rupt>0; +amp 10 each.burst 20s if rupt==0
use: fin if unb>0 & rate>=4 & sync>=200, charged if unb>0 & rate>=4 & used==0, duet if sync>=100 & duo>0, ult if unb==0, mech if form>0 & unb>0, girl if unb>0, basic

# denia 1211 help str burst neg tuner e=125
start: strain=(p.str+(p.burst==0)*(team.str>1)>0); void=20; core=2; press 50 if strain>0
intro: @i1 if form==0; @i2 if form>0; void=min(100,void+25); core=min(3,core+1); mark burst 2 if strain==0
es: @n4; @s1; void=min(100,void+55); mark burst 1 if strain==0; wait 20; t0.35
basic: @n1~4 if form==0; void=min(100,void+51) if form==0; mark burst 2 if strain==0; @n8~11 if form>0; conf=min(100,conf+32) if form>0
ult: @l1; mark burst 2 if strain==0; form=1; +atk 30 self 12s; wait 25; t0.12
claw: +mult 50 self now; @n8~9 as=lib; @n13~14 as=lib; void=0; conf=min(100,conf+45); t1.95
banish: @s3; atk 112*(1+1.5*core) as=lib; con 14.7; energy 2.35 hit; core=0; conf=min(100,conf+55); wait 4; t0.98
fin: @l2; mark burst 2 if strain==0; conf=0; void=0; form=0; field=30; t0.58
on tick: field-1 if field>0; void=min(100,void+1) if form==0
on tick/4: @f1 if field>0; mark burst 2 if field>0 & strain==0
on tick/12: core=min(3,core+1)
always: +dmg 30 all on=fusion if strain==0; +tbb 10+min(40,0.8*max(0,who.bu)) all if strain>0; +early 1 all on=strain if strain>0; +final 0.12*foe.strain*tbb self
hold: form>0
outro: +amp 60 all 30s on=burst if strain==0; +amp 15+25*(p.str>0) next 16s if strain>0
use: es if form==0, ult if form==0, claw if form>0 & void>0, banish if form>0 & core>0, fin if form>0 & conf>=100, basic

# jingran 1212 lead crit hp heavy shield e=125
start: shroud=25
on shielded: shroud=min(50,shroud+15)
intro: +dmg shroud*min(2.5,0.00005*hp) self 15s; @i1; qi=min(300,qi+100); shroud=min(25,20*(team.shield>1))
es: @s1; @s2; qi=min(300,qi+100); shield; wait 15
yang: @s3; @s4; qi=min(300,qi+100); shield; wait 15
basic: @n2~4; qi=min(300,qi+100)
ult: @l1; fire=4; qi=min(300,qi+200); mark3=3; yin=time+15; wait 25
raid: +mult 9.1*min(25,max(0,hp-25000)/1000)*(fire>0) self now on=f1,f2; @f1 x0.5; @f2 x0.5; @l2 if time<yin; fire-1 if fire>0; qi-300; qi+200 if mark3>0; mark3-1 if mark3>0
always: +atkf min(1800,0.036*hp) self; +dmg min(75,0.0015*hp) self on=fusion
hold: time<yin & fire>0
outro: atk 795
use: ult if qi<=100, raid if qi>=300, yang, es, basic

# anna 1213 help rup cnc tuner e=125
start: rupt=(p.rup>0)
intro: @i1; glut=70; eclipse=0; blood=0
es: @s1; glut=min(100,glut+30); wait 12; t0.35
basic: @n1~3 if eclipse==0; glut=min(100,glut+85) if eclipse==0; @n5~8 if eclipse>0; blood=min(100,blood+31) if eclipse>0; tell shift if rupt>0
pyre: @f3; eclipse=1; blood=0; glut=100; heal
cage: @s2; blood=min(100,blood+30); glut=max(0,glut-30); wait 12
waltz: @n6~8; blood=min(100,blood+74); glut=0; bath=min(40,thirst); thirst-min(40,thirst); t2.75
ult: @l1; +tbb 40 self 30s; +dmg 40 self 8s on=basic; thirst=min(100,thirst+40); wait 25
eclip: +dmg 2*thirst self now; @f4; thirst=0; blood=0; again=time+25; wait 25
night: @f5; blood=0
always: +pen 100 self on=answer if rupt==0
on tune: @f2 if rupt>0; @f1 x5 if rupt==0; thirst=min(100,thirst+10*(rupt>0)*team.rup+10*(rupt==0)*team.cnc)
hold: eclipse>0 & glut>0
outro: +amp 15 next 16s; +amp 25 next 16s on=basic if rupt==0; +amp 25 next 16s if rupt>0 & p.rup; +dmg bath next 16s; +tbb min(40,0.8*max(0,p.bu)) partner 30s if bath>0 & (rupt>0)*p.rup+(rupt==0)*p.cnc>0; bath=0; eclipse=0
use: es if eclipse==0 & glut<100, ult, pyre if eclipse==0 & glut>=100, eclip if eclipse>0 & blood>=100, cage if eclipse>0 & glut>0, waltz if eclipse>0 & glut>0, night if eclipse>0 & blood>=100 & time<again-1.5, es if eclipse==0, basic

# calcharo 1301 lead crit standard e=125
intro: @i1 if nec==0; @l2 if nec>0; con 10 if nec>0; nec=0; +dmg 30 self 15s on=skill
es: @s1~3; con 8; energy 10 self; cruel=3; wait 10; t2.82
mercy: @f1; energy 6 self; +dmg 10 self 15s on=lib; cruel=0; t2.1
ult: @l1; gear=time+11; nec=1; kill=5; wait 20; t0.1
envoy: @f2; energy 5 self; kill=0; t2
hounds: @l3; @l4; @l3; @l4; @l3; kill=5; t2.5
basic: @n1~4
hold: time<gear
outro: atk 588
use: envoy if kill>=5, hounds if time<gear, es if dec<99 & time>=gear, ult, mercy if cruel>=3, basic

# yinlin 1302 help coord e=125
intro: @i1; jud=min(100,jud+30); new=1; exe=0; t1.23
four: @n4; jud=min(100,jud+8); new=0; t0.83
es: @s1; +cr 15 self 5s; jud=min(100,jud+30); exe=1; wait 12; t0.63
whip: @n5; atk 20 as=skill; con 5; jud=min(100,jud+25); exe=2; t1.05
exec: +dmg 10 self now on=s2; @s2; +atk 10 self 4s; jud=min(100,jud+10); exe=0; t0.82
ult: @l1; @n1; atk 20 as=skill x2; con 10; jud=min(100,jud+12); wait 16; t0.1
cipher: @f1; jud=0; pun=18; t1.55
basic: @n1~4; jud=min(100,jud+21); t2.4
on tick/1.35: @f2 as=coord if pun>0
on tick: pun-1 if pun>0
outro: +amp 20 next 14s on=electro; +amp 25 next 14s on=lib
use: four if new>0, es, whip if exe==1, exec if exe==2, ult, cipher if jud>=100, basic if dec<99

# yuanwu 1303 help coord def shield e=125
start: wedge=12
intro: @i1; energy 15 self; t1.23
ult: @l1; @s3 if wedge>0; wedge=0; shield; wait 20; t0.05
spark: @s4; @s3 if wedge>0; wedge=0; ready=0; t0.98
es: @s1; con 3; wedge=12; ready=min(100,ready+77); wait 3; t0.5
basic: @n1~5; t2.9
on tick: def 0.83*(7.96+20) as=skill,coord if wedge>0; ready=min(100,ready+10) if wedge>0; wedge-1 if wedge>0
on leave: wedge=12
always: +dmg 50 self on=lib if wedge>0; +def 32 all if wedge>0
use: ult, spark if ready>=100, es if wedge<=2, basic if dec<99
outro: atk 0

# jinhsi 1304 lead crit gains unis e=150
intro: +mult 50 self now; @i1; glow=1
rays: @s2; incar=1; glow=0; wait 12; t1.33
div: @f7; wait 10; t1.4
incarn: @f1~4; incar=2
epi: @f8~9; atk 44.54*inc as=skill; inc=0; incar=0; tell unison if time>=uniq; uni=1 if time>=uniq; uniq=time+25 if time>=uniq; t0.86
ult: @l1; wait 24
basic: @n1~4; glow=1
passes: uni>0
on leave: uni=0
on tick: inc=min(50,inc+(2+2*(team.coord>0))*(0.31+0.62*(time<much)))
always: +dmg 20 self
outro: much=time+20
use: rays if glow>0 & incar==0, ult if incar>0, div if incar==1, incarn if incar==1, epi if incar==2, basic

# xiangli-yao 1305 lead crit e=125
intro: @i1; cap=min(100,cap+20); t1.15
es: @s1; cap=min(100,cap+40); wait 5; t0.6
decode: @f1; @f3; cap=0; t2
ult: @l1; cube=3; wait 25; t0.05
diverge: @l5; @f3; @f2; cube-1; wait 7; t4.32
impale: @l2~4; @f2; cube-1; t3.84
basic: @n1~5; cap=min(100,cap+75); t2.3
always: +dmg 20 self on=electro
hold: cube>0
outro: atk 475
use: ult, diverge if cube>0, impale if cube>0, decode if cap>=100 & dec<99, es if dec<99, basic if dec<99

# augusta 1306 lead crit heavy shield e=125
start: maj=1; crown=1
on tick: tell bulwark if front; tell bulwark if front
intro: @i1; prow=1; asc=min(100,asc+20); t0.92
es: @s1; prow=1; asc=min(100,asc+10); wait 15; t0.58
thunder: @n9~10; prow=0; asc=min(100,asc+16); t1.9
ult: @l1; asc=min(100,asc+40); wait 25; t1.82
plunge: @f1~3; asc=0; maj=min(2,maj+1); t2.77
sun: @l2 x9; @l3; maj=0; crown=0; @n11; asc=4; t0.7
basic: @n5; asc=min(100,asc+8); t0.92
always: +dmg 15*crown self on=electro
on any-outro: maj=min(2,maj+1) if gift>0 & mine==0; crown=1 if gift>0 & mine==0; gift=0 if mine==0
hold: (maj>=2)+(asc>=100)
outro: +amp 15 next 14s; gift=1
use: sun if maj>=2, plunge if asc>=100, thunder if prow>0, es, ult, basic

# buling 1307 help heal flare neg e=150
intro: @i1; heal; mark flare 4
es: @s1~2; @n4; tri=min(4,tri+2); t1.1; wait 15
basic: @n1~2; @n5; tri=min(4,tri+2); t1.5
omen: @n7; con 15; energy 28 self; heal; tri=0; yy=1; t1.5
ult: +cr 20 self now; @f1; con 20; mark flare 6; heal; field=24; yy=0; yin=1; wait 24
on tick/2: @f2 if field>0; mark flare 2 if field>0; field-2 if field>0
on any-intro: yin=min(3,yin+1) if yin>0 & mine==0
always: +dmg 10 front on=skill if yin==2 & field>0; +dmg 50 front on=skill if yin>=3 & field>0
outro: +amp 15 all 30s; heal
hold: en>=110 & yy==0
use: ult if yy>0, omen if tri>=4 & yy==0, es, basic

# rebecca 1308 help crit hack tuner e=125
start: ferv=20
intro: +atk 10 self 12s x2; girl=time+12; @i2; @n6; ferv=min(120,ferv+63); t1.96
es: @s1; ferv=min(120,ferv+26); wait 8; t1.17
basic: @n16; @n11; ferv=min(120,ferv+19); t0.7
bang: +atk 10 self 12s x2; @f3; @n13; ferv=20; t2.73
ult: +atk 20 all 30s; con 25; atk 1093 z740 as=basic; @l4; wait 25; t0.1
always: +cd 30 self if time<girl; +pen 15 self if time<girl; +cd 15 self if time>=girl; +pen 7 self if time>=girl
on tune: @f1; +tbb 30 each.hack 30s
outro: +amp 15 next 14s; +amp 17+18*(p.hack>0) next 14s on=heavy; atk 130
use: bang if ferv>=120, ult, es, basic

# rover-electro 1309 help crit flare neg add=same e=125
intro: @i1; surge=min(120,surge+53); t1.17
basic: @n1~4; surge=min(120,surge+47); t2.81
es: @s1~2; surge=min(120,surge+26); wait 10; t1.53
over: +dmg 20 self 20s on=skill if lead; +mult 20 self now; @f1; mark flare 10; surge=0; +atk 10 all 20s if lead==0; con 0-60 if lead; apex=time+10 if lead; wait 25
thrum: +mult 20 self now; +cd 20 self now; @f2~8; @f16 x9
ult: +mult 20 self now; @l1; mark flare 5; wait 25; t0.05
hold: (time<apex)+(surge>=120)
outro: +amp 25 next 14s if p.neg; apex=0
use: ult if surge>=120, thrum if time<apex, over if surge>=120, es if dec<99, basic if dec<99

# hsin 1311 lead crit unison flare neg coord e=125
start: duo=(team.unis>0)
intro: new=(passed+src>0); tell answers if passed>0 & duo>0; @i3 if form==0 & duo>0 & new>0; @i2 if form==0 & duo>0 & new==0; @i6 if form>0 & duo>0 & new>0; @i5 if form>0 & duo>0 & new==0; @i1 if form==0 & duo==0; @i4 if form>0 & duo==0; +atk 50 self 8s if duo>0 & new>0; src=passed; mark flare 1 if duo==0; ah=min(100,ah+70) if form==0; ih=min(300,ih+52) if form>0 & duo==0; ih=300 if form>0 & duo>0; dom=(form>0)*(duo>0)
first: @n3 if duo>0; @n4; ah=min(100,ah+30)
realm: @f2 if time>=wish; @f1 if time<wish; wish=time+24 if time>=wish; mark flare 1 if duo==0; ah=0; key=1; t2.33
shift: con 20; form=1; key=0; edict=21; uni=time+5 if duo>0; tell unison if duo>0; mark flare 5 if duo==0; @s2 if duo>0; wait 25; t0.07
build: @n10; @s2; ih=300; wait 12; t2.29
pillars: @f5; pop flare 0.35*hot if duo==0; hot=0; mark flare 5 if duo==0; dom=1; ih=300; wait 12
align: @n18~21; ih=0; mark flare 5 if duo==0; t3.09
still: @f4 if time>=law; @f3 if time<law; law=time+24 if time>=law; mark flare 5 if duo==0; dom=0; pil=1; t0.28
ult: @l1; form=0; pil=0; wait 20
es: @s1; ah=min(100,ah+9); wait 12
basic: @n1~4 if form==0; ah=min(100,ah+59) if form==0; @n10 if form>0; @n12~13 if form>0; ih=min(300,ih+164) if form>0 & dom==0
passes: time<uni
on leave: uni=0
on flare: rage=max(0,foe.flare-10)*(duo==0); hot=min(100,hot+rage); mark flare 0-rage if rage>0; had=foe.flare
on flare-hit: mark flare had-foe.flare if duo==0
on tick: @l2 as=coord if edict>0; edict-1 if edict>0
always: +final 3*(1+team.unison) each.unison if duo>0; +dmg 25*min(2,team.flare)+20*has.rover-electro self on=electro if duo==0
hold: form>0 & time>=uni & pil==0
outro: atk 100; +amp 20 allies.unis 30s if duo>0; +amp 20 allies 20s on=electro if duo==0
use: ult if pil>0, still if dom>0 & ih<=0, align if dom>0, pillars if form>0 & ih>=300, build if form>0 & pil==0, shift if key>0, realm if form==0 & ah>=100, first if form==0 & ah>=60, es if form==0, basic

# suoming 1312 help both crit coord unison unis e=125
start: duo=(team.unison+team.unis>2)
intro: +dmg 50 self 15s on=electro; tell answers if passed>0; @i1 if deep==0 & passed==0; @i3 if deep==0 & passed>0; @i2 if deep>0 & passed==0; @i4 if deep>0 & passed>0; chn=deep; half=0; del=min(800,del+200)*deep; deep=1; con 10 if passed>0 & time>=uniq; uniq=time+25 if passed>0 & time>=uniq
ult: tell unison; @l1; del=min(800,del+200); uni=time+5; heart=time+8; wait 25
seal: con 0-20; tell paid; +cd 100 self 12s; @s1; del=0; uni=0; master=time+12; wait 8; t0.4
chain: @n12; del=min(800,del+288); chn=0; t1.08
rain: @n4~5 if half==0; @n11~12 if half>0; con 10 if time<master; del=min(800,del+321); half=1-half; t1.95
mind: @f2; eng=1; t1.12
engrave: @f3 x5; press 6.6; con 0-160; energy 20.5 hit; del=0; deep=0; eng=0; heart=time+8; t2.2
basic: @n1~3 if deep==0; @n4~5 if deep>0; del=min(800,del+300)
fold: @f1; deep=1; del=0
passes: time<uni & lead==0
on tick: @l2 as=coord if crest>0 & front==0; crest-1 if crest>0 & front==0
on leave: master=0; chn=0; crest=0 if time>=uni; crest=6 if time<uni; seals=time+30 if time<uni; uni=0
always: +mult 100 self on=n4,n5,n6,n7,n11,n12 if time<master; +wear 40 self on=n4,n5,n6,n7,n11,n12 if time<master
outro: +dmg 30+40*(p.unison>0) next 8s on=electro if time<heart & (time<seals)+(time<uni)>0; +amp 20 next 8s on=electro; +amp 25 next 8s on=skill if p.unison
use: ult if deep>0, seal if time<uni & lead>0, chain if chn>0, engrave if eng>0, mind if deep>0 & del>=800 & half==0, fold if deep==0 & del>=800, rain if deep>0, basic

# yangyang 1402 help e=100
intro: mel=min(3,mel+1); +dmg 23 self 8s on=aero; @i1; new=1; t0.87
hop: @n6; new=0; t0.6
ult: @l1; wait 16; t0.05
es: mel=min(3,mel+1); @s1; wait 10; t0.42
fall: mel=0; +atk 20 all 20s; @f2; t1.85
basic: @n1; @n5; @n7; mel=min(3,mel+1); energy 10 self if time>=again; again=time+20 if time>=again; t1.2
always: +dmg 40 self on=skill; +dmg 95 self on=f2; +dmg 85 self on=lib
outro: energy 20 next
use: hop if new>0, ult, basic if mel==1, es, fall if mel>=3, basic if dec<99

# aalto 1403 help e=150
intro: @i1; str=0; t1.03
es: @s1 x6; con 0-75; wait 6; t0.1
ult: @l1; +cr 8 self 10s; wait 20; t0.17
basic: @n1~5; str+1; t2.55
always: +atk 15 self; +dmg 30 self on=skill
outro: +amp 23 next 14s on=aero
use: basic if str==0 & dec<99, es, ult, basic if dec<99

# jiyan 1404 lead crit heavy e=125
intro: @i1; +atk 10 self 15s; res=min(60,res+30); t0.92
es: +dmg 20 self now if res>=30 & time>=long; res-30 if res>=30 & time>=long; +dmg 20 self now if time<long; @s1; wait 7; t0.7
ult: con 20; @f1 if res>=30; res=max(0,res-30); long=time+12; wait 16; t0.1
lance: @l1~3; con 0-20
basic: @n1~5; res=min(60,res+30)
always: +cd 12 self
outro: atk 627 if p.heavy
use: ult if res>=30, es if time<long, lance if time<long, es, basic

# jianxin 1405 help heal shield standard e=150
intro: @i1; chi=min(120,chi+21); t1.32
es: @s2; con 8; @s2; con 8; chi=min(120,chi+99); wait 24; t1.87
ult: +dmg 20 self now; con 20; atk 29.83*15 z480 as=lib; @l2; wait 20; t0.12
spiral: @f2 x18; @f3~4; @f6; chi=0; shield; heal; t4.95
basic: @n1~4; chi=min(120,chi+80); t1.6
outro: +amp 38 next 14s on=lib
use: ult, es, spiral if chi>=120, basic if dec<99

# rover-aero 1406 help crit heal erosion neg fleur e=150
intro: +atk 20 self 10s; @i1; ws=min(120,ws+20); air=1; t1.4
cloud: +dmg 15 self 5s on=skill; heal; @f1~2; ws=min(120,ws+50); air=0; fall=1; t0.86
es: @s1; air=1; wait 3; t1.05
high: @n6; fall=0; t0.88
sever: mark erosion min(6,foe.frazzle+foe.bane+foe.burst+foe.chafe+foe.flare); @s2; mark frazzle 0-9; mark bane 0-9; mark burst 0-12; mark chafe 0-12; mark flare 0-12; wait 12
flow: ws=0; later=1; con 20; t0.15
late: later=0; heal; +mult 30 self now; @f3~4
ult: +mult 20 self now; @l1; ws=min(120,ws+25*has.cartethyia); heal; wait 24; t0.05
basic: @n1~3; @n8; ws=min(120,ws+20)
on tick: do late if later>0 & front==0
always: +dmg 15 self on=aero
outro: +early 3 all 30s on=erosion
use: cloud if air>0, ult, flow if ws>=120 & dec>=75, sever if team.erosion>1 & foe.frazzle+foe.burst+foe.chafe+foe.flare>0, high if fall>0 & ws>=120, es if dec<99, basic if dec<99

# ciaccona 1407 help erosion neg heavy e=125
intro: @i1; mark erosion 1; notes=min(3,notes+1); t0.87
basic: @n3~4; @n8~9; @n4; notes=min(3,notes+2); mark erosion 1; solo=time+8; t2.25
es: @s1; mark erosion 1; wait 10; t0.5
beat: +dmg 30 self now; @f1; mark erosion 1; notes=0; t1.02
ult: @l1; shield; song=1; wait 20; t0.12
on enter: song=0
tonic: ton-1; atk 5.1 as=lib; mark erosion 1 if (has.zani+has.phoebe+has.rover-spectro)==0; mark frazzle 1 if (has.zani+has.phoebe+has.rover-spectro)>0
on tick: ton=(ton+0.612)*(song>0); do tonic if ton>=1
always: +dmg 24 all on=aero if (song>0)+(time<solo)>0
outro: +amp 100 all 30s on=erosion
use: es, beat if notes>=3, ult if notes<3, basic

# cartethyia 1409 lead crit hp erosion neg fleur e=125
intro: @i1; mark erosion 2; sw=1; t0.95
basic: @n2~4; mark erosion 1; sw=min(3,sw+1); t2.3
es: @s1; mark erosion 2; con 10; sw=min(3,sw+1); wait 14; t1.05
recall: hp 33.87 as=basic,erosion; energy 1.35 hit; con 1.9; sw=0; ready=1; t0.6
trans: cost 125; wait 25; con 20; form=1; step=0; ready=0; conv=0; +amp 50 all 12s on=erosion; t0.05
tide: @f13; @f12; conv=22; step=1; t1.85
fleur: @f3~5; do tick2; conv=min(120,conv+34); t2.45
tempest: @f14; do tick2; conv=min(120,conv+38); step=2; t1.8
tick2: pop erosion 1; mark erosion 0-1
on tick/3: pop erosion 1 if form>0
blade: +vuln 20*min(5,foe.erosion) self now on=lib; @l1; mark erosion 0-9; form=0; conv=0; @n6; heal; t0.1
always: +amp 17.5 allies on=aero if time<bless & who.front>0 & foe.erosion+foe.frazzle+foe.bane+foe.flare+foe.burst+foe.chafe>0; +dmg 30*(foe.erosion>0)+10*min(3,max(0,foe.erosion-3)) self
hold: (form>0)+(ready>0)*(en>=110)
outro: bless=time+20
use: blade if form>0 & conv>=120, tide if form>0 & step==0, tempest if form>0 & step==1 & conv>=50, fleur if form>0, trans if ready>0, recall if sw>=3 & ready==0, es if dec<99, basic

# iuno 1410 help both heal shield crit e=125
start: arc=2
intro: @i1; sent=min(100,sent+40); refr=1; cyc=0; bless=5; blt=time+10; shield
es: @s1; refr=1; shield; wait 6
refra: @s2; sent=min(100,sent+25); cyc=1; refr=0; shield; wait 8; t1.87
refrb: con 8; cyc=1; refr=0; shield; wait 8; t0.05
fluxa: @f1; cyc=2; shield; t1.45
fluxb: cyc=2; shield; t0.35
ult: @l1; sent=min(100,sent+60); cyc=max(1,cyc); bless=min(10,bless+5); blt=time+10; shield; wait 25
bowa: @f3~5; con 20; sent-50; shield; heal; t2.37
bowb: @f3~4; con 10; sent-25; shield; heal; t1.1
arc: @f7; con 18; sent=max(0,sent-25); arc-1; shield; heal; t0.9
full: @f8; moon=time+30; fresh=time+25; cyc=0; shield; heal; t0.8
basic: @n1~3 if cyc<2; sent=min(100,sent+35) if cyc==1; @n6~8 if cyc==2; shield
on tick: rc+1 if arc<2; arc+1 if rc>=10; rc=0 if rc>=10; +amp 40 allies.shield 10s if time<moon
on act: bless=min(10,bless+2) if time<moon; blt=time+10 if time<moon
on leave: bless=0
always: +amp 4*bless self if time<blt
outro: atk 100; +amp 50 next 14s on=heavy
use: refra if refr>0 & lead>0, refrb if refr>0 & lead==0, ult if cyc>0 & (lead==0)+(sent<50)>0, fluxa if cyc==1 & sent>=25 & lead>0, fluxb if cyc==1 & sent>=25 & lead==0, full if dec>=99 & time>=fresh & (lead==0)+(sent<25)>0, bowa if cyc==2 & sent>=50 & lead>0, bowb if cyc==2 & sent>=25 & lead==0, arc if cyc==2 & sent>0 & arc>0, es if cyc==0, basic

# qiuyuan 1411 help echo crit heavy e=125
intro: @i1; sol=min(600,sol+400); +dmg 30 front 30s on=echo; fol=1; t1.33
es: @s1; wait 14; t1.25
ult: @l1; +cd min(30,2*max(0,cr-50)) front 30s; wait 25; t0.05
ink: @f3; sol=min(600,sol+200); fol=0; t0.89
brush: @f1~4; sol=min(600,sol+400); +dmg 30 front 30s on=echo; t2.6
teach: +final 50 self now; +atk 10 self 20s; tell cast-echo; @f5; cut=1; t1.6
save: +final 50 self now; tell cast-echo; @f6; cut=2; t0.6
give: +final 50 self now; tell cast-echo; @f7; con 30; sol=0; cut=0; t0.93
basic: @n1~3; sol=min(600,sol+100); t1.25
outro: atk 100 as=echo; +amp 50 next 14s on=echo
hold: (sol>=600)+(cut>0)
use: save if cut==1, give if cut==2, ink if fol>0 & sol>=200, es if en<125 & sol>=600, ult, echo if sol>=600, teach if sol>=600, brush if sol>=200, es, basic if dec<99

# sigrika 1412 lead crit echo er e=125
on any-echo: vit=min(60,vit+10) if (real>0)*(rb<3)+(real==0)*(tb<3*(has.qiuyuan+has.lucilla))>0; ra=min(3,ra+real); ta=min(6,ta+1-real); rb+real; tb+1-real
intro: @i1; conv=1; t1.03
basic: @n2~4; @n5; runes=min(4,runes+1+(conv+dive>0)); kind=1+(conv==0); dive=0 if conv==0; conv=0; t2.99
other: @s1; @n3~4; @s2; runes=min(4,runes+1+(conv+dive>0)); kind=2; dive=0 if conv==0; conv=0; wait 10; t3.0
ult: @l1; dive=1; wait 25; t0.05
rune: gift=min(2,gift+(vit>=30)); +mult 50*(vit>=30) self now on=f2,f3; +amp 1.5*vit*(vit<30) self now on=f2,f3; +amp 30*gift self now on=f2,f3; @f1; @f3 if kind==1; @f2 if kind>1; vit=max(0,vit-30); runes-2; stop=min(100,stop+50); t0.95
true: +amp 30*gift self now; @f5; gift=0; stop=0; wait 25; t3.03
always: +dmg 3*min(6,ra+ta) front on=aero; +dmg 3*min(6,ra+ta) front on=echo; +dmg 30*(ra+ta>=6) self on=aero; +dmg 30*(ra+ta>=6)+min(50,2*max(0,er-125)) self on=echo
on leave: gift=0; rb=0; tb=0
hold: (stop>=100)+(runes>=2)
outro: atk 795
use: true if stop>=100, rune if runes>=2, ult if conv==0, other if runes==1 & dec<99, basic if dec<99

# qingxiao 1413 lead crit str tuner e=125
start: lock=1; clear=1; strain=1
intro: @i1; cad=min(100,cad+30); ward=1; fly=1
es: @s1; qin=min(100,qin+45+30*ward); ward=0; wait 20
basic: @n6~8 if fly>0; cad=min(100,cad+31*(1+clear)) if fly>0; @n1~2 if fly==0; qin=min(100,qin+10*(1+clear)) if fly==0; cad=min(100,cad+7*(1+clear)) if fly==0; fly=0; @n3~4; cad=min(100,cad+9*(1+clear)); qin=min(100,qin+17.5*(1+clear))
rise: lock=min(15,lock+3*clear); +vuln lock*2+5*min(7,lock) self now; +dmg lock*2+5*min(7,lock) self now; @n5; trans=1; heart=0; big=clear; qin=0; cad=0; fly=1
tran: +vuln lock*2+5*min(7,lock) self now; +dmg lock*2+5*min(7,lock) self now; +mult 100 self now; @f1~4; heart=100
heaven: +vuln lock*2+5*min(7,lock) self now; +dmg lock*2+5*min(7,lock) self now; +mult 100*big self now; +wear 1900*big self now; @f6; big=0; clear=0; trans=0; fly=1
ult: +vuln lock*2+5*min(7,lock) self now; +dmg lock*2+5*min(7,lock) self now; @l1; clear=1; wait 25
on tune: mark strain 1 if met==0; lock=min(15,lock+2+2*(met==0)); met=1
on leave: fly=0
always: +final 0.12*foe.strain*tbb self; +early 1 all on=strain
hold: trans>0
outro: atk 800
use: heaven if trans>0 & heart>=100, tran if trans>0, rise if qin>=100 & cad>=100, es if ward>0 & fly==0, basic if fly>0, ult if clear==0, es, basic

# rover-spectro 1501 help crit frazzle neg e=125
intro: @i1; dim=min(100,dim+50); new=1; t1.27
spin: +cr 15 self 7s; @f1; +res 10 all 20s on=spectro; @f2; mark frazzle 1; mark frazzle 1; dim-50; new=2*(new==1); wait 6; t0.9
after: +dmg 60 self now on=f3,f4; @f3~4; con 0-8; new=0; t0.78
ult: con 20; @l1; mark frazzle 6; heal; wait 20; t0.05
basic: @n6; +atk 15 self 5s; @n7~8; dim=min(100,dim+50); t1.45
always: +dmg 20 self on=spectro; +dmg 40 self on=lib; +er 20 self
outro: atk 0
use: spin if dim>=50 & new==1, after if new==2, ult, spin if dim>=50 & dec>=80, basic if dec<99

# verina 1503 help standard heal coord atk e=175
intro: @i1; pho=min(4,pho+1); t1.6
es: @s1; con 10 if copies>=2; pho=min(4,pho+1+(copies>=2)); wait 12
ult: @l1; heal; +atk 20 all 20s; phos=12; wait 25
flower: @f2; @f3 if pho>=2; @f4 if pho>=3; con 12*min(3,pho); pho=max(0,pho-3); heal; +atk 20 all 20s
basic: @n1~5; pho=min(4,pho+1)
on tick: @l2 as=coord if phos>0; heal if phos>0; phos-1 if phos>0
outro: +amp 15 all 30s; +atk 20 all 20s; heal
use: es, ult, flower if pho>=1, basic

# lumi 1504 help crit e=125
intro: @i1; yel=100; red=0; mode=0; t1.1
ult: +dmg 30 self now; @l1; +atk 20 all 20s; wait 20; t0.48
pounce: +shred 20 self now; @f6; +atk 10 self 5s; yel=0; mode=1; t1.48
reds: @f2~4; red=100; t2.82
rebound: +shred 20 self now; @f7; +atk 10 self 5s; @n1; @f1 x6; red=0; mode=0; yel=100; t3.55
basic: @n1; @n2 x4; yel=min(100,yel+50); mode=0
always: +dmg 30 self on=basic; +dmg 10 self on=electro if mode>0
outro: atk 74.56*(1+(yel+red>=100))*min(4,(yel+red)/25) as=basic; +amp 38 next 10s on=skill; yel=0; red=0
use: ult, pounce if yel>=100 & mode==0 & dec<99, rebound if red>=100 & dec<99, reds if mode>0 & dec<99, basic

# the-shorekeeper 1505 help heal er hp e=175
intro: @i1 if stage<3; +cr 100 self now if stage>=3; @i2 if stage>=3; stage=0 if stage>=3; heal
es: @n1~3; @f1 x4; @s1 x5; con 0-80; heal; @n2~3; @f1 x3; emp=min(5,emp+7); wait 16; t2.9
ult: con 20; heal; stage=1; realm=time+30; wait 25; t0.1
data: @f2; emp=0; t0.3
basic: @n1~4; @f1 x5; emp=min(5,emp+5); t2.55
on any-intro: stage=min(3,stage+1) if stage>0 & time<realm & mine==0
on tick/3: heal if time<realm
always: +cr min(12.5,0.05*er) all if stage>=2 & time<realm; +cd min(25,0.1*er) all if stage>=3 & time<realm; +er 10 self
outro: +amp 15 all 30s
use: es, data if emp>=5, ult, basic if dec<99

# phoebe 1506 lead crit frazzle heavy neg e=125
start: conf=(team.lead>1); pray=120
on tick: pray=min(120,pray+5)
intro: @i1; t1.2
absol: @f1; mark frazzle 1; voice=60; pray=0; t0.1
confess: @f2; mark frazzle 1; voice=60; pray=0; t0.27
es: @s1; wait 12; t0.35
flash: @s3~5; atk 39 as=basic; con 1.3; +amp 256 self now on=f3 if foe.frazzle>0; @f3; voice-15; t3.05
psalm: @s3~5; atk 39 as=basic; con 1.3; @f3; mark frazzle 5; voice-30; t2.1
ult: +mult 255 self now if conf==0; @l1; mark frazzle 8 if conf>0; wait 25; t0.1
basic: @s3~5; atk 39 as=basic; t1.9
always: +dmg 12 self on=spectro
hold: conf==0 & voice>0
outro: atk 528.41*(1+2.55*(conf==0)); +res 10 all 30s on=spectro if conf>0; +amp 100 all 30s on=frazzle if conf>0
use: absol if voice<=0 & pray>=120 & conf==0, confess if voice<=0 & pray>=120 & conf>0, ult, es if dec<99, flash if voice>0 & conf==0, psalm if voice>0, basic

# zani 1507 lead crit heavy e=125
start: red=50
intro: @i1; +dmg 12 self 14s on=spectro; red=min(100,red+50); t0.98
target: +amp 20 self 14s on=frazzle; @s3 as=frazzle; mark ember 1; blaze=min(100,blaze+10); red=0; t2.48
ult: @l1; blaze=min(150,blaze+50); inf=1; wait 25; t0.05
slash: tell cast-basic; atk 198.81 z40 as=heavy,frazzle; atk 424.07 z91 as=heavy,frazzle; atk 397.63+9.95*min(40,blaze-30) z160 as=heavy,frazzle; con 21; energy 16.4 hit; blaze-70; t4.34
last: @l2; inf=0; t0.05
es: @s1; con 0; @n3; red=min(100,red+50); wait 5; t0.35
basic: @n1~3; red=min(100,red+30)
on frazzle: flick frazzle 0.0975*n*(n+1)+0.045*n; blaze=min(100+50*inf,blaze+5*n); mark ember n; mark frazzle 0-10
hold: inf>0
outro: atk 150*(1+0.1*foe.ember) as=outro,frazzle; mark ember 0-60; +amp 20 allies 20s on=spectro
use: slash if inf>0 & blaze>=70, last if inf>0, target if red>=100 & dec<99, ult if blaze>=60 & dec<99, es, basic if dec<99

# chisa 1508 help heal shield bane neg crit e=125
intro: @i1; ring=min(100,ring+20); +dmg 20 self 12s on=havoc; t0.9
es: @s1; @n6; @n3; ring=min(100,ring+40); do snare; wait 12; t2.7
snare: snare=time+30; +shred 18 each.neg 30s; t0
basic: @n2; @n5; @n3~4; ring=min(100,ring+57); heal
ult: @l1; heal; ring=min(100,ring+40); weave=time+15; +dmg 20 self 12s on=havoc; wait 25; t0.05
saw: @s2; do snare; +mult 120*(time<weave) self now; @f2; @f5; @f3; @f7; @f4; atk 259*(1+1.2*(time<weave)) as=lib; shield; ring=0; weave=0; t3.95
on tick/2: mark bane 1 if time<snare
outro: +early 3 all 35s on=frazzle,burst,chafe,erosion,flare,bane
use: ult if ring<=60, saw if ring>=100, es if dec<99, basic

# lynae 1509 help crit rup str tuner e=125
start: rupt=(p.str==0); strain=(rupt==0)
intro: @i1; over=min(120,over+100); +dmg 25 self 9s on=spectro
es: @s1 if parade==0; over=min(120,over+25) if parade==0; @s2 if parade>0; wait 6
basic: @n1~3 if parade==0; over=min(120,over+50) if parade==0; @n9~13 if parade>0; lumi=1 if parade>0
spark: @n8; over=0; parade=1; lumi=1; t2.07
splash: @f3~5; @f2; lumi=0; +tbb 40 all 30s; wait 25; t3.1
again: @f3~5; @f1; lumi=0; t3.1
ult: @l1; +dmg 24 all 30s; wait 25
on tune: @f6 if rupt>0
on leave: parade=0; lumi=0
always: +final 0.12*foe.strain*tbb self; +early 1 all on=strain if rupt==0
outro: atk 100; +amp 15 next 14s; +amp 25 next 14s on=lib
use: es if parade==0 & over<120, ult, spark if over>=120 & parade==0, splash if parade>0 & lumi>0, again if parade>0 & lumi>0, es, basic

# luuk-herssen 1510 lead crit str tuner basic e=125
start: gold=24; strain=1
on tick: gold+1
intro: @i1; ichor=min(300,ichor+100+200*(gold>=24)); con 12*(gold>=24); gold=0 if gold>=24; air=1; judge=3 if ichor>=300; ichor=0 if ichor>=300
es: @s1; ichor=min(300,ichor+23) if judge==0; judge=3 if ichor>=300; ichor=0 if ichor>=300; wait 8
ring: +mult 110 self now on=s2 if judge>0; +wear 242 self now on=s2 if judge>0; @n6 if air==0; @n9~10; @s2; air=0; aur=1; notes=min(3,notes+1); ichor=min(300,ichor+75) if judge==0; judge=max(0,judge-1); t3.3
breach: +mult 110 self now on=s3 if judge>0; +wear 244 self now on=s3 if judge>0; @n6; @n9~10; @s3; aur=2; notes=min(3,notes+1); ichor=min(300,ichor+75) if judge==0; judge=max(0,judge-1); t3.6
glare: +mult 110 self now on=s4,s6,f1 if judge>0; +wear 315 self now on=s4,f1 if judge>0; @n6; @n9~10; @s4; @s6; @f1; aur=0; notes=min(3,notes+1); ichor=min(300,ichor+92) if judge==0; judge=max(0,judge-1); t3.5
ult: +mult 25*notes self now; @l1; notes=0; wait 25
basic: @n1~4; ichor=min(300,ichor+71) if judge==0; judge=3 if ichor>=300; ichor=0 if ichor>=300
always: +atk 25 self; +amp min(30,0.5*tbb) self if foe.strain>0; +final 0.12*foe.strain*tbb self; +early 1 all on=strain
hold: (aur>0)+(notes>=3)*(en>=100)
on leave: notes=0; aur=0; air=0
outro: atk 500
use: ult if notes>=3, glare if aur==2, breach if aur==1, ring if judge>0, es, basic

# lucy 1511 lead crit heavy hack tuner e=125
intro: @i1; con 10; tcp=min(100,tcp+20); t0.8
es: @s1~3; tcp=min(100,tcp+25); wait 15; t2.85
basic: @n2~4; tcp=min(100,tcp+55); t2.75
dead: algo=1; +dmg 65 self 8s on=spectro; @s4; tcp=0; wait 14; t0.25
shred: @n12~14; root=min(100,root+100); t2.45
multi: @n16; +mult 270 self now on=n17; +wear 571 self now on=n17; @n17; con 16; root=0; deep=1; t2.15
ult: +vuln 5 all 30s; +shred 5 all 30s; @l2; @l3; @l4; @l5; con 20; algo=0; deep=0; wait 25; t0.05
on tune: @f1
hold: algo>0
outro: +amp 25 next 14s on=basic; +amp 20 each.hack 14s
use: ult if deep>0, multi if algo>0 & root>=100, shred if algo>0, dead if tcp>=100 & algo==0, es if algo==0, basic

# lily 1512 help heal hp er e=175
intro: @i1 if cradle==0; +cr min(80,0.5*(er-100)) self now if cradle>0; +cd min(160,er-100) self now if cradle>0; @i2 if cradle>0; con 20 if cradle>0; perf=min(300,perf+130) if cradle>0; cradle=0; aro=0; third=1
es: @s1; perf=min(300,perf+130); wait 13
basic: @n3~4 if third>0; @n1~4 if third==0; perf=min(300,perf+184+137*(third==0)); third=0
tale: @f1 x0.55; con 30; heal; +cr min(80,0.5*(er-100)) self now; +cd min(160,er-100) self now; @f3; con 15; perf=0; sil=1; t3.2
ult: con 20; cradle=time+25; shield; heal; slum=time+50; wait 25; t0.1
on any-intro: aro=min(4,aro+1) if time<cradle & mine==0
on tick/3: heal if time<slum & front==0
always: +atk min(7,max(0,0.1*(er-190)))*aro all if time<cradle
outro: +amp 25 all 30s; +cr min(10,max(0,(er-190)/7)) front 30s on=echo if sil>0; +cd min(20,max(0,2*(er-190)/7)) front 30s on=echo if sil>0; +atk min(7,max(0,0.1*(er-190)))*2 each.unison 30s if sil>0; sil=0
use: tale if perf>=300, ult if sil>0, es if third==0, basic

# lucielle 1513 help heal hp er rup cnc tuner unreleased e=175
start: rupt=(p.rup+(team.cnc<2)*(team.rup>1)>0)
intro: @i1; heal; forge=min(100,forge+50)
es: @s1; heal; forge=min(100,forge+50); wait 16
basic: @n1~3; heal; forge=min(100,forge+50)
chase: @f1; @f2; @f2; @f3; heart=4; forge=0; heal; t3.4
ult: +cr min(80,0.5*(er-100)) self now; +dmg min(120,0.75*(er-100)) self now; @l1; +bu 50 all 30s if heart>=4; +atk min(40,0.25*(er-100)) each.rup 30s if heart>=4 & rupt>0; +atk min(20,0.125*(er-100)) all 30s if heart>=4 & rupt==0 & team.cnc>0; +atk min(20,0.125*(er-100)) each.cnc 30s if heart>=4 & rupt==0; heart=0; wait 25; t0.1
always: +pen 100 self on=answer if rupt==0
on tune: @f6 if rupt>0; @f7 x5 if rupt==0
on tick/4: @f5 if aid>0 & front==0; aid-1 if aid>0 & front==0
outro: +amp 25 all 30s; aid=8
use: chase if forge>=100 & heart<4 & dec<99, ult if heart>=4, es, basic

# taoqi 1601 help def heal shield e=125
intro: @i1; cal=3; str=0; t1.72
count: +dmg 50 self now; @f1~3; energy 20 self; shield; cal=0; t2.32
es: @s1; heal; +def 15 self 8s; +dmg 40 self 8s on=basic,heavy; wait 15; t0.93
ult: @l1; wait 16; t0.05
basic: atk 90 as=basic; @n1; atk 111 as=basic; @n2; con 16.5; energy 6.8 hit; str=1; t3.11
always: +cr 20 self on=lib; +cd 20 self on=lib
outro: +amp 38 next 14s on=skill
use: count if cal>=3, es, basic if str==0 & dec<99, ult, basic if dec<99

# danjin 1602 lead crit e=100
intro: @i1; step=1; t1.72
cross: @s2; rage=min(6,rage*(time<will)+1); will=time+12; @s3; con 16; ruby=min(120,ruby+20); rage=min(6,rage+1); step=0; t0.98
ult: @l1~2; rage=min(6,rage+2); wait 16; t0.05
basic: @n1~3; rage=min(6,rage+2); @s4~6; con 24; ruby=min(120,ruby+40); rage=min(6,rage+2); t3.0
long: @n1~2; rage=min(6,rage+2); @s2~3; will=time+12; @n3; @s4~6; con 40; ruby=min(120,ruby+60); rage=6; t4.0
chaos: +atk 20 all 20s; @f1; ruby=0; t0.55
full: +atk 20 all 20s; @f3; con 50; @f4; ruby=0; t2
always: +dmg 40 self if time<will; +atk 5*min(6,rage) self if time<will; +dmg 30 self on=havoc; +cr 15 self if ruby>=60; +dmg 30 self on=lib,heavy
outro: +amp 23 next 14s on=havoc; rage=0
use: cross if step>0, ult, full if ruby>=120, chaos if ruby>=60 & lead==0, long if lead & dec<99, basic if dec<99

# camellya 1603 lead crit basic e=125
intro: @i1; pis=100
es: @s1; con 8*(pis>0); energy 5*(pis>0)*(bud==0) self; buds=min(10,buds+2); pis=max(0,pis-21); vine=1; wait 4; t1.1
basic: @s2~4; @s6; @s5; con 31*min(1,pis/78); energy 20*min(1,pis/78) self if bud==0; energy 0-13 self if bud>0; buds=min(10,buds+8) if pis>0 & bud==0; pis=max(0,pis-78); bud=0 if pis==0; t4.97
eph: @f1; con 0-70; sweet=50+5*buds; bud=1; pis=100; buds=0; bloom1=1; wait 25; t1.38
ravage: @s7; con 9; vine=0; pis=0; bud=0; t1.38
ult: @l1; wait 25
always: +dmg 15 self on=havoc; +dmg 15 self on=basic; +mult sweet self on=basic if bud>0
on leave: bud=0; vine=0
hold: bud>0
outro: atk 329.24+459.02*bloom1; bloom1=0
use: ravage if bud>0 & pis<25 & vine>0, ult, eph if dec>=100 & bud==0, es if vine==0 & pis>0 & bud==0, basic

# rover-havoc 1604 lead crit e=125
intro: surge=0; umb=30; @i1; fly=1; str=0; t0.85
hop: @n7; umb+9; fly=0; t0.78
es: atk 286.3 as=skill; con 15; energy 8 hit; umb=min(100,umb+40); wait 12; t0.4
basic: @n1~4; umb=min(100,umb+22); t2.1
devast: surge=1; @f1; con 20; +res 10 all 20s on=havoc; umb=0; fresh=1; t1.1
dark: @f2~6; atk 114 as=basic; con 1.45; energy 5.85 hit; str+1; t3.38
take: atk 276.4 as=skill; con 15; energy 6 hit; fresh=0; t0.28
ult: @l1; +res 10 all 20s on=havoc; wait 16; t0.05
on leave: surge=0; umb=0
always: +dmg 30 self on=skill; +dmg 20 self on=havoc if surge>0; +cr 25 self if surge>0
hold: surge>0 & str<2
outro: atk 1146
use: hop if fly>0, es if surge==0, devast if umb>=100 & surge==0, dark if surge>0 & str==0, take if fresh>0, ult if surge>0, dark if surge>0 & str<2, basic if surge==0, dark if surge>0 & dec<99

# roccia 1606 help crit heavy e=125
intro: @i1; imag=min(300,imag+100); new=1; t1.03
last: @n4; imag=min(300,imag+100); new=0; t0.72
ult: @l1; +atkf min(200,10*max(0,cr-50)) all 30s; wait 20; t0.05
es: tell cast-skill; +atk 20 self 12s; atk 205 z46 as=skill; con 20; energy 6 hit; imag=min(300,imag+100); wait 10; t0.95
fancy: tell cast-basic; @f1~3; imag=0; t3.05
basic: @n1~4; imag=min(300,imag+200); t2.5
outro: +amp 20 next 14s on=havoc; +amp 25 next 14s on=basic; new=0
use: last if new>0, ult, es, fancy if imag>=300, basic if dec<99

# cantarella 1607 help heal coord crit echo e=125
intro: @i1; tra=min(5,tra+1); got=0 if time>=reb; reb=time+25 if time>=reb; t1.22
step: tell cast-skill; con 10; tra=min(5,tra+1); wait 6; t0.1
ult: @l1; tra=min(5,tra+3); ink=21; do sing; wait 25; t0.05
dive: @n5; @s2; do sing; @f1~3; atk 43.6 as=basic,coord; @s3; heal; @f5; do sing; heal; tra-3; wait 18; t4.4
sing: +dmg 6 self 10s x2 on=havoc; tell any-echo; t0
basic: @n1~3; tra=min(5,tra+1)
on tick: atk 14.54 as=basic,coord if ink>0; ink-1 if ink>0
on any-echo: con 6 if time<reb & got<6; got+1
outro: +amp 20 next 14s on=havoc; +amp 25 next 14s on=skill
use: step if tra<5, ult, dive if tra>=3, basic if dec<99

# phrolova 1608 lead crit echo e=0
start: after=10; chord=0; fresh=1
intro: fresh=0; imm=(maes>0); maes=0; que=0; @i1 if imm==0; @i2 if imm>0; notes=0; jump=1
open: @f1; notes+1; jump=0; t0.81
es: @s1; @f1; notes+2; wait 12; t1
rush: @n1~3; @f1; notes+2; t2.5
basic: @n1~2; @f1; notes+1; t2.29
coda: @n5; atk 82.55*min(24,after) as=skill; notes=0; chord=1; wait 25; t3
ult: con 20; maes=24; chord=0; t0.33
on tick: maes-1 if maes>0
on tick/3: @l1 if maes>0 & front==0 & que==0 & time>=busy; @l2 if maes>0 & front==0 & que==0 & time>=busy
on any-echo: que=min(10-done,que+1) if maes>0 & front==0 & mine==0 & who.set-moonlit*real*her==0; her=max(her,who.set-moonlit*real) if maes>0 & front==0 & mine==0
on tick/1.3: @l3 if que>0; more=min(100,more+1) if que>0 & after>=24; after=min(24,after+1) if que>0; busy=time+1.5 if que>0; done+1 if que>0; que-1 if que>0
on leave: jump=0; fresh=0
outro: +amp 20 next 14s on=havoc; +amp 25 next 14s on=heavy; que=2*(maes>0); done=0-2*(maes>0); her=0
always: +atk 120 self if maes>0; +cd 2.5*min(24,after)+more self
hold: chord>0
use: coda if notes>=6, ult if chord>0, es if notes==4-2*fresh, rush if fresh>0 & maes==0, open if jump>0, basic

# yangyang-xuanling 1610 lead crit heavy bane neg e=125
start: song=1
intro: @i1; plume=min(2,plume+1); mark bane 1; t0.83
basic: @n1~4; mark bane 1; song=0; t2.52
flow: mark bane 0-1; @f2; plume=min(2,plume+1); do shadow; song=1; st=1; t0.47
turn: mark bane 0-1; @f1; plume=min(2,plume+1); do shadow; song=1; st=2; t0.72
shadow: @l2 if voice>0; voice=0; mark bane 6 if wind>=6; wind=0 if wind>=6
storm: +cd 160 self now if fresh2<=time; fresh2=time+25 if fresh2<=time; @f4; mark bane 2; @f5; @f6~8; plume=0; t5.35
azure: +cd 160 self now if fresh1<=time; fresh1=time+25 if fresh1<=time; @f3; mark bane 2; plume=0; t1.23
ult: @l1; mark bane 9; plume=min(2,plume+1); voice=1; song=0; wait 25; t0.05
on bane/1: wind=min(6,wind+1); oath=min(6,oath+1)
always: +amp 10*min(3,foe.bane)+12*min(3,max(0,foe.bane-3)) self; +cd 25*min(6,3*team.bane) self on=f3,f4,f5,f6,f7,f8
outro: atk 300; +amp 20 allies.bane 20s on=havoc
hold: (plume>=2)+(voice>0)
use: azure if plume>=2 & st==2, storm if plume>=2, turn if voice>0, ult if plume==0 & st==1, flow if song==0 & dec<99, basic if dec<99
`;export{e as default};