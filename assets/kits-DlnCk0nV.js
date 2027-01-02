var e=`// Star Rail's characters as plain facts, read by core/fight.ts. The notation is explained in core/KITS.md.
// First line: name, number in the game's data, part in a team, what their damage or help grows with, energy.
// Traces included, no Eidolons. Percentages are written as in the game. A factor in front (0.5*36) is ours: how often it is active.

# acheron 1308 lead atk crit e=dream:9:12
start: dream+5; ex=1
tech1: atk 200 all b20; qa=1
basic: atk 100 b10
skill: atk 160/60 b20/10; dream+1
ult: +res 20 foes now; +dmg 30 self 3t x3; +dmg 30 self 3t x3; +dmg 30 self 3t x3; atk 372/300 b35/35; atk 25 x6; dream+1 if qa>0; qa=0
fua: atk 300 all b10 as=ult,fua; atk 80 x6 as=ult,fua; dream+1
always: +final 15 self if team.nihility==2; +final 60 self if team.nihility>=3
on debuff: dream+n if who.acheron*ult==0
on turn: ex=1
on ally-attack: do fua if ex>0; ex=0
use: skill

# aglaea 1402 lead atk crit spd e=350 ownsp chrysos
start: energy 50%
tech1: up=1; clock maker 0.35*spd; adv 100 @maker; energy 30; atk 100 all b20
basic: atk 100 b10
basic2: atk 200/90 b20/10; atk 200/90; stack+1 if stack<6; sp0
skill: clock maker 0.35*spd+55*stack; up=1; do memo; e20; adv 100 self
ult: up=1; form=1; clock maker 0.35*spd+55*stack; timer fade 100; adv 100 self; e5
memo: atk 110/66 b10/5 as=memo; e10; stack+1 if stack<6
seam: atk 30 as=add
always: +spd 15*stack self if form>0; +atkf 7.2*spd+3.6*(0.35*spd+55*stack) self if form>0
on maker: do memo; clock maker 0.35*spd+55*stack
on fade: form=0; up=0; stop maker; stack=1 if stack>1; energy 20
on attack: do seam if up>0
use: basic2 if form>0, skill if up==0, basic

# aha 1511 help elation crit joy e=wish:8:18
start: adv 30 self
tech1: aha20 20
basic: joy 50 b10; wish+1
skill: +el 20 partner; aim=1; joy 50 all b10 as=fua; joy 20; sp+1; wish+1
ult: aha 20; faces=3; joy 200 all b20; joy 60 x5
elation: joy 60 all b10; echo 20; wish+1
always: +el 120 self if spd>=125&spd<150; +el 150 self if spd>=150; +cr 12 self if faces>0; +pen 30 self if faces>0; +true 0.4*25 all
on turn: faces-1 if faces>0
on partner-turn: wish+1 if aim>0
on punch: wish+1 if punch>=40&big==0; +cd 40 all 3t if punch>=40&big==0; big=1 if punch>=40
on end: big=0
on tended: wish+1 if thanks==0; thanks=1
on ult: thanks=0
use: skill! if aim==0, skill if turns%2==1, basic

# anaxa 1405 lead atk crit e=140 chrysos
start: energy 30
basic: atk 100 b10; e30
skill: implant 1; +dmg 20*foes self now on=skill; atk 70 x5 b10; e30
again: implant 1; +dmg 20*foes self now on=skill; atk 70 x5 b10 as=skill; e30
ult: atk 160 all b20; e5
always: +cd 140 self if team.erudition==1; +dmg 50 all if team.erudition>=2; +dmg 30 self; +pen 28 self
on skill: do again
on basic: do again
use: skill

# archer 1015 lead atk crit e=220 maxsp=2 reserve=4
start: charge+1
tech1: atk 200 all b20; charge+1
basic: atk 100 b10
skill: sp-1; atk 360 b20; +dmg 100 self now2 x2 on=skill; repeat 5
ult: atk 1000 b30; charge=min(4,charge+2); e5
fua: atk 200 b10; e5; sp+1; charge-1
on ally-attack: do fua if charge>=1
on spgain: +cd 120 self 1t if sp>=4
use: skill if sp>=2, basic

# argenti 1302 lead atk crit e=180
tech1: atk 80 all b20; energy 15
start: energy 2*foes
basic: atk 100 b10; energy 3; apo+1
skill: atk 120 all b10; energy 3*foes; apo+foes
ult: atk 280 all b20; atk 95 x6 b2; energy 3*foes; apo+foes
always: +cr 2.5*min(apo,10) self; +dmg 0.5*15 self
on turn: apo+1
use: skill

# arlan 1008 lead atk crit e=110
tech1: atk 80 all b20
basic: atk 110 b10
skill: lose 15 self; atk 264 b20
ult: +dmg 10 self now; atk 345.6/345.6 b20/20
always: +dmg 0.6*79.2 self
use: skill

# ashveil 1504 lead atk crit e=150
start: charge+2
tech1: atk 100 all; charge=3
basic: atk 100 b10
skill: glut=min(12,glut+1); atk 300 b20; sp+1
ult: glut=min(12,glut+2); atk 400 b30; charge=3; do big; e5
big: atk 200 b5 as=fua; do bite if glut>=4; do bite if glut>=4; do bite if glut>=4
bite: atk 200 as=fua,add; glut-4
fua: charge-1; atk 200 b5; e5; glut=min(12,glut+2)
always: +pen 40 foes; +cd 40 all; +cd 80 all on=fua; +dmg 80+10*glut self on=fua
on ally-attack: energy 8 fix; do fua if charge>=1
use: skill

# asta 1009 help atk spd e=120
tech1: atk 50 all b20
basic: atk 110 b10; heat=min(5,heat+2); dot atk 0.8*55 3f burn
skill: atk 55 x6 b10; heat=min(5,heat+2*min(foes,6)); e36
ult: +spdf 52.8 all 2t; cool=1
always: +atk 15.4*heat all; +dmg 18 all on=fire; +err 15 self if heat>=2
on turn: heat=max(0,heat-2) if turns>=2&cool==0; cool=0
use: skill if heat<3, basic

# astra-yao 1515 help atk crit e=240 unreleased
tech: +atkf 0.24*atk+300 all 3c; note=3; used skill
basic: atk 100 b10; sync+2
basic2: atk 160 all b20; e30; energy 10; sp+1; sync+2
basic3: atk 180/90 b20/10; e10; sp0; sync+2
skill: +atkf 0.24*atk+300 all 3c; note=3; e30
ult: zone=4; atk 320 all b20; do duet if has.ellen; energy 40 if has.ellen==0; e5
duet: do basic2; do bite ellen; do dive ellen
extra: atk 40 as=add
always: +vuln 32 foes if zone>0; +dmg 5*min(sync,10) all on=basic; +dmg 40 all if sync>0; +cr 50 self; +cd min(200,0.1*max(0,atk-2000)) self
on turn: zone-1 if zone>0; note-1 if note>0
on ally-attack: sync+1
on ally-basic: sync+1; do extra if zone>0
use: skill if note==0, basic2

# aventurine-waveflair 1513 lead atk crit joy e=130
tech1: atk 100 all; ferv+2; bang+20
basic: atk 100 b10
skill: atk 240 all b10; joy 40 all if bang>0; punch 4; ferv=min(30,ferv+4); trig=0
ult: atk 400 all b20; joy 72 all if bang>0; punch 6; ferv=min(30,ferv+8); +spd 30 self 4t
elation: one=team.elation==1+(aha.faces>0); joy 60 all b20 as=elation,fua if one>0; joy 18 x10 as=elation,fua if one>0; joy 21 x(ferv) as=elation,fua if one>0&ready>0; joy 60 all b20 if one==0; joy 18 x10 if one==0; joy 21 x(ferv) if one==0&ready>0; ferv=0 if ready>0; ready=0; ahaspd=0; e5
elation2: one=team.elation==1+(aha.faces>0); joy 60 all b10 p20 as=elation,fua if one>0; joy 18 x10 p20 as=elation,fua if one>0; joy 60 all b10 p20 if one==0; joy 18 x10 p20 if one==0; used elation; e5
stir: trig+1; +cd 48 all 3t; ferv=min(30,ferv+2)
always: +el 30+min(200,max(0,spd-140)) self if spd>=140; +el 20 all if team.elation>=2; +el 80 self if team.elation>=2; +cd 48 self; +spd 15 all if aha.faces>0&team.elation==2
on ally-attack: one=team.elation==1+(aha.faces>0); ferv=min(30,ferv+1+(one>0&team.elation==2)); punch 1+(one>0)+(one>0&team.elation==2); bang+2 if one>0; ahaspd+25 if one>0
on ally-basic: do stir if trig<6
on ally-skill: do stir if trig<6
on ally-ult: do stir if trig<6
on ally-fua: do stir if trig<6
on act: do elation2 if ferv>=10&ready==0; ready=1 if ferv>=10
use: skill

# aventurine 1304 stay2 def crit e=110
start: shield
basic: def 100 b10
skill: shield; e30
ult: +cd 15 foes 3f; def 270 b30; bet+4
fua: def 25 x7 b20; bet-7; e7; shield
always: +cr min(48,0.02*max(0,def-1600)) self
on teamhit: bet+frac
on hit: bet+frac
on ally-fua: bet+1 if trig<3; trig+1
on turn: trig=0
on act: do fua if bet>=7
use: basic

# bailu 1211 stay2 hp e=100 standard
basic: atk 100 b10
skill: heal; e30
ult: heal
use: skill if turns%2==0, basic

# black-swan 1307b1 lead atk dot e=120
start: arc+1; +pen 20.8 foes 3f
tech: arc+1.5
basic: atk 100 b10; arc+5*min(1,0.455*(1+0.01*ehr))*(1+0.5*(ep>0)); +pen 20.8 foes 3f
skill: atk 90/90 b20/10; +pen 20.8 foes 3f; arc+5*min(1,0.455*(1+0.01*ehr))*(1+0.5*(ep>0))
ult: ep=2; atk 120 all b20; arc+7.5*min(1,0.455*(1+0.01*ehr)); +pen 20.8 foes 3f; +vuln 25 foes 2f
arcana: +pen 20 self now; atk 240+12*arc all as=dot,wind el=wind; atk 180/180 as=dot,wind if foes>=2; arc=floor(arc/2) if ep==0; ep-1 if ep>0
always: +dmg min(72,0.6*ehr) all; +dotkind 4 foes
on foe-turn: arc=min(50,arc); ticked 1; do arcana if arc>=1
on dot: arc+count*reach*min(1,0.455*(1+0.01*ehr))*(1+0.5*(ep>0))
on burst: +pen 20 self now; atk n*(2.4+0.12*min(50,arc)) all as=dot,wind el=wind; ticked 1
use: skill

# blade-mortenax 1507 help hp crit e=160 over=80
start: energy 75%
basic: hp 50 b10
skill: lose 10 self; hp 72 all b10; hp 24 x4; sp0
extra: lose 10 self; hp 72 all b10 as=skill,fua; hp 24 x4 as=skill,fua; used skill; e55
ult: do ult2 if zone>0; do deploy if zone==0; e5
deploy: +pen 30 foes 2f; +vuln 50 foes 2f; lose 20 self; zone=1; timer fall 70
ult2: hp 350 all b20
always: +cr 20 self if zone>0; +cd 60 self if zone>0; +dmg 50 all if zone>0; +dmg 75 all on=ult if zone>0&team.nihility>=2; +dmg 75 self if zone>0&team.nihility==1
on any-attack: +pen 30 foes 2f if zone>0; +vuln 50 foes 2f if zone>0; charge+1 if zone>0; go=charge>=9; charge-9 if go>0; do extra if go>0; go=0
on hit: charge+1.7*frac if zone>0; energy 7*frac if zone>0; +pen 30 foes 2f if zone>0; +vuln 50 foes 2f if zone>0; sap 1.7*frac if zone>0
on fall: zone=0; energy 75%
use: skill if zone>0, basic

# blade 1205b1 lead hp crit e=130 ownsp
tech1: lose 20 self; tally+20; charge+1; hp 40 all b20
basic: hp 50 b10
basic2: lose 10 self; hp 130/52 b20/10; e30; sp0; tally+10; charge+1
skill: lose 30 self; tally+30; charge+1; hell=3; turnon; e0
ult: hp 150+1.2*min(90,max(50,tally))/60+0.6*min(90,max(50,tally)) b20/20; tally=50; charge+1; e5
fua: hp 130 all b10; e25; charge-5
always: +dmg 40 self if hell>0; +dmg 20 self on=fua
on hit: charge+frac; tally+20*frac
on act: do fua if charge>=5
on turn: hell-1 if hell>0
use: skill if hell==0, basic2

# boothill 1315 lead atk break e=115
tech: weak=1
basic: atk 100 b10
basic2: atk 220 b(20*(1+0.5*min(trick,3))); breakdmg 70+50*(min(trick,3)-1) if broken&trick>=1; e30; sp0
skill: implant 1 if weak>0; weak=0; stand=2; turnon; e0
ult: implant 1; atk 400 b30; delay 40
always: +cr min(30,0.1*be) self; +cd min(150,0.5*be) self; +vuln 30 self if stand>0
on broke: trick+1; energy 10; stand=0
on turn: stand-1 if stand>0
use: skill if stand==0, basic2

# bronya 1101 help cd spd e=120 standard
tech: +atk 15 all 2t
basic: atk 100 b10; adv 30 self
skill: +dmg 66 partner 1t; adv 100 partner; sp+0.33 if copies>=1; fast=copies>=2
ult: +atk 55 all 2t; +cd 0.16*cd+20 all 2t
always: +dmg 10 all
on ally-move: +spd 30 partner 1t if fast>0&who.partner; fast=0 if who.partner
use: skill

# castorice 1407 lead hp crit e=bud:34000:34000 chrysos
tech1: dragon=1; half=1; clock wing 165; adv 100 @wing; +dmg 10 all 3t; lose 40 all
basic: hp 50 b10
skill: lose 30 all; hp 50/30 b20/10; sp0
skill2: lose 40 all; hp 30 all b10; hp 50 all b10 as=skill,memo
ult: dragon=1; clock wing 165; adv 100 @wing; +dmg 10 all 3t
flames: +dmg 30 self now x6; hp 24 all b10 as=memo; +dmg 30 self now x6; hp 28 all as=memo; +dmg 30 self now x6; hp 34 all as=memo; +dmg 30 self now x6; hp 34 all as=memo; hp 40 x6 b5 as=memo; heal; dragon=0; stop wing
ember: +dmg 30 self now x6; hp 24 all b10 as=memo; +dmg 30 self now x6; hp 28 all as=memo; hp 40 x6 b5 as=memo; heal; half=0; dragon=0; stop wing
always: +spd 40 self; +dmg 20*min(pain,3) self; +res 20 foes if dragon>0
on loss: bud+hp if dragon==0; pain+1
on healed: bud+0.12*34000*0.5 if dragon==0
on turn: pain=1 if pain>3
on wing: do flames if half==0; do ember if half>0
lock: ult if dragon>0
use: skill2 if dragon>0, skill

# cerydra 1412 help atk spd e=130 chrysos
tech: mark=1; charge=1; +spdf 20 self 3t; +spdf 20 partner 3t; used skill
basic: atk 100 b10
skill: charge=min(8,charge+1); +spdf 20 self 3t; +spdf 20 partner 3t; mark=1; e30
ult: charge=min(8,charge+2); atk 240 all b20; mark=1; adds=0
add: atk 60 as=add
always: +atkf 0.24*atk partner if mark>0; +cd 72 partner on=skill if (charge>=6)+(coup>0)>0; +res 10 partner if (charge>=6)+(coup>0)>0; +cr 100 self; +cd min(360,0.18*max(0,atk-2000)) self
on partner-ult: charge=min(8,charge+1) if first==0&mark>0; first=1 if mark>0
on partner-skill: energy 5; go=charge>=6&coup==0; charge=min(8,charge+1) if go==0&coup==0; coup=1 if go>0; charge-6 if go>0; again partner if go>0; coup=0
on partner-basic: energy 5; charge=min(8,charge+1) if coup==0
on partner-attack: do add if adds<20&mark>0; adds+1 if mark>0
use: skill! if mark==0, skill if turns%3==0, basic

# cipher 1406 help atk crit spd e=130 chrysos
tech1: atk 100 all
basic: atk 100 b10
skill: +atk 30 self 2t; atk 200/100 b20/10; sap
ult: atk 120 b30; atk 40/40 b0/20; truedmg tally; tally=0
fua: atk 150 b20; e5; shot=0
always: +vuln 40 foes; +cr 25 self if spd>=140&spd<170; +cr 50 self if spd>=170; +cd 100 self on=fua
on dealt: tally+(0.12*n1+0.08*n2)*(1+0.5*(spd>=140)+0.5*(spd>=170))
on turn: shot=1
start: shot=1
on ally-attack: do fua if shot>0
use: skill if sp>=3, basic

# clara 1107 lead atk crit e=110 standard
basic: atk 100 b10
skill: atk 120 all b10; atk 120 all
ult: sv=2; +atk 30 self 2t if copies>=2
fua: atk 160 b10; e5
sfua: atk 320/160 b10 as=fua; e5
always: +dmg 30 self on=fua
on teamhit: k=min(sv,frac); sv-k; do sfua k if k>0
on hit: do fua frac*1.6 if k<=0
use: skill

# cyrene 1415 help hp crit spd e=rec:24:51 chrysos
start: near=team.chrysos-1+has.robin-summeretto; rec+2 if near==1; rec+3 if near==2; rec+6 if near>=3; fut=3
tech1: zone=2
basic: hp 50 b10; rec+1
basic2: hp 30 b10; hp 30 all; rec+3; sp0
skill: rec+3; zone=2; e0
ult: full allies if awake==0; rec+12 if awake==0; awake=1; do gift; e0
gift: nod+1; hp 60 all as=memo b10; +dmg 40 partner 2t if chrysospartner==0; do ode if chrysospartner>0&nod==1; do ode if nod>1&p.aglaea+p.mydei+p.anaxa+p.hysilens>0; do aside if nod==2
ode: +pen 36 partner if p.aglaea; +dmg 72 partner if p.aglaea; energy 70 partner if p.aglaea; +cd 200 partner 1t if p.mydei; adv 100 partner if p.mydei; +dmg 36 partner if p.cipher; +pen 20 foes if p.cipher; eternal=1 partner if p.phainon; +atk 60 partner 1t if p.anaxa; +dmg 40 partner 1t on=skill if p.anaxa; sp+1 if p.anaxa; adv 100 partner if p.anaxa; +dmg 18 partner on=memo if p.march-7th-evernight; +pen 12 partner if p.tribbie; +dmg 60 partner if p.hysilens; energy 60 partner if p.hysilens; +dmg 0.5*50 partner if p.castorice
aside: +cd 30 partner if has.cerydra; +pen 16 foes if has.cipher&has.cerydra==0
always: +dmg 20 all; +true 24 all if zone>0&awake==0; +true 24 all if awake>0; +cr 50 self if awake>0; +hp 24 self if awake>0; +dmg 20 all if spd>=180; +res 2*min(60,max(0,spd-180)) self; +dmg 24 partner if awake>0&has.dan-heng-permansor-terrae
on ally-turn: rec+1 if fut>0; fut-1 if fut>0
on ally-memo: rec+1
on move: fut=3
on turn: zone-1 if zone>0
cost: 12 if awake>0
use: basic2 if awake>0, skill! if zone==0, basic

# dan-heng-permansor-terrae 1414 stay2 atk spd e=135 chrysos companion
start: adv 40 self
tech: bond=1; shield; clock dragon 165; used skill
basic: atk 100 b10
skill: bond=1; shield; clock dragon 165; e30
ult: atk 300 all b20; shield; power=2; e5
breath: atk 80 all b20 as=fua; lend 80 all as=add; lend 40 as=add
always: +atkf 0.15*atk partner if bond>0
on partner-attack: energy 6; adv 15 @dragon
on dragon: shield; do breath if power>0; power-1 if power>0
use: skill! if bond==0, basic

# dan-heng 1002 lead atk crit e=100 companion
tech: +atk 40 self 3t
basic: atk 110 b10
skill: atk 286 b20; sap
ult: atk 561.6 b30
always: +res 0.66*39.6 self; +spd 0.5*20 self; +cr 0.6*12 self
use: skill

# dr-ratio 1305 lead atk crit e=140
basic: atk 100 b10
skill: atk 150 b20; do fua min(1,0.4+0.2*debuffs)
ult: atk 240 b30; folly=2
fua: atk 270 b10; e5
always: +dmg min(50,10*debuffs) self if debuffs>=3; +cr min(15,2.5*debuffs) self; +cd min(30,5*debuffs) self
on ally-attack: do fua if folly>0; folly-1 if folly>0
use: skill

# ellen 1514 lead atk crit e=240 unreleased
start: gotta+3; clock boo 200
tech1: atk 50 all b20; gotta+3; energy 10
basic: atk 100 b10; gotta+1
dive: atk 400/240 b20/10 as=basic; atk 200*3 as=basic
basic2: atk 400/240 b20/10; atk 200*(gotta-3); gotta=0; sp0
skill: +vuln 20 foes on=basic; atk 400/240 b20/10; gotta+2; adv 10*min(2,gotta-6) self if gotta>6; gotta=6 if gotta>6
bite: atk 100 b10 as=basic; gotta+2
ult: atk 400 all b20; atk 240; gotta+1; do dive if has.astra-yao; do basic3 astra-yao if has.astra-yao; adv 100 astra-yao if has.astra-yao
fua: atk 600 b10; e5; gotta+1
always: +vuln 20 foes on=basic; +cd 128 self; +dmg 48 self
on boo: do fua
on ally-attack: gotta+1; adv 10 self if gotta>6; gotta=6 if gotta>6
use: basic2 if gotta>=3, skill

# evanescia 1505 lead atk crit joy e=480 over=60
tech1: atk 100 all b20; bang+20
basic: atk 100 b10
skill: atk 300/150 b20/10; punch 10; joy 16/16 if bang>0
ult: big=1+0.75*(pt>=480&aha.faces>0); pt=0 if big>1; atk 160*big all b20; atk 120*big x(6+(foes==2)+3*(foes==1)); joy 24*big all pmin480; joy 28*big x(6+(foes==2)+3*(foes==1)) pmin480; e5
fua: atk 100 all b10; joy 25 all; energy 10; +vuln 12 foes 3f
elation: joy 110 all b20; bang+5; e5
always: +el 0.2*cd self; +cr 30 self; +pen 10 self if aha.faces>0
on energy: acc+min(240,n); was=loop; loop=1; bang+n if was==0; loop=was; fox=acc>=240; acc-240 if fox>0; do fua if fox>0
on banged: back=loop; loop=1; energy min(100,n) if back==0; loop=back; pt+n if aha.faces>0
on ally-banged: low=who.silver-wolf-lv-999==0&who.aha==0; bang-0.5*n who if low>0; bang+0.5*n if low>0
on ally-bangend: bang+0.5*n
cost: 240
use: skill

# feixiao 1220 lead atk crit e=fly:6:12
start: fly+3
tech1: fly+1; atk 200+100*(foes-1) all b20
basic: atk 100 b10
skill: +atk 48 self 3t; atk 200 b20; do fua
ult: atk 90 x6 b5 as=fua,ult one; atk 160 as=fua,ult; own=1
fua: +dmg 60 self 2t; atk 110 b5; none=0
always: +cd 36 self on=fua
on any-attack: fly+0.5 if own==0; own=0
on ally-attack: do fua if shot>0; shot=0
on turn: shot=1; fly+0.5 if none>0; none=1
use: skill

# firefly 1310b1 lead atk break e=240
start: energy 50%
tech1: atk 200 all b20; implant foes
basic: atk 100 b10
basic2: atk 200 b15; sp+1; e0
skill: lose 40 self; energy 60% self; atk 200 b20; e0; adv 25 self
skill2: e0; implant min(3,foes); atk 200+0.2*min(360,be)/100+0.1*min(360,be) b30/15; sp-1; adv -10 @fade if snap>0&late<3; late+1 if snap>0; snap=0
ult: sam=1; late=0; snap=0; timer fade 70; adv 100 self; e5
always: +spdf 60 self if sam>0; +eff 50 self if sam>0; +vuln 20 self on=break if sam>0; +be 25 self if sam>0; +be 0.08*max(0,atk-1800) self; +sb 100 self if sam>0&be>=150&be<300; +sb 150 self if sam>0&be>=300
on broke: snap=sam if who.firefly
on fade: sam=0
lock: ult if sam>0
use: skill2 if sam>0, skill

# fu-xuan 1208 stay2 hp crit e=135
tech: mat=2
basic: hp 50 b10
skill: mat=3; heal; e30
ult: hp 100 all b20; heal
always: +hpf 0.06*hp all if mat>0; +cr 12 all if mat>0
on turn: mat-1 if mat>0
use: skill if mat==0, basic

# gallagher 1301 stay2 be spd e=110
start: energy 20
tech1: +vuln 13.2 foes 2f on=break; atk 50 all b20
basic: atk 110 b10
basic2: atk 275 b30; sap; sp+1
skill: heal
ult: +vuln 13.2 foes 3f on=break; atk 165 all b20; nec=1; adv 100 self
always: +be 20 self; +eff 20 self
on ally-attack: heal
on basic2: nec=0; heal
use: basic2 if nec>0, basic

# gepard 1104 stay2 def e=100 standard
basic: atk 100 b10
skill: atk 200 b20; sap
ult: shield
always: +atkf 0.35*def self
use: basic

# gilgamesh 1509 lead atk crit e=360
basic: atk 100 b10
tech1: atk 200 all b20; int+3; seen+3
skill: +pen 30 self 3t; atk 280/140 b20/10; int=0; sp0
ult: atk 400 all b40; atk 100 x10 b2; int+2; seen+2; e5
joint: atk 400 all b20 as=fua; lendx saber 600 all; int+3; seen+3; e10; energy 120 saber; +final 100 saber 1u on=ult
always: +cd 25*min(6,seen) self; +atk 20 all; +cd 20 all; +atk min(100,max(0,who.emax-140)) all; +cd min(100,max(0,who.emax-140)) all; +spd 10*int self
on ally-ult: +dmg 40 self 3t on=ult; int+2; seen+2; energy 0.3*cost
on ally-turn: int+1; seen+1; piq=1 if int>=10
on any-attack: joint+1 if has.saber&who.gilgamesh; joint+1 if has.saber&who.saber; jo=1 if joint>=8; joint=0 if jo>0; do joint if jo>0; jo=0
use: skill if piq>0, basic

# guinaifen 1210 help atk ehr dot e=120
start: adv 25 self
tech1: atk 50 x4 b20; +vuln 7.6*min(4,4/foes) foes 3f
basic: atk 110 b10; dot atk 0.9*280 2f burn
skill: atk 132/44 b20/10; dot atk 280 2f burn all
ult: atk 129.6 all b20; burst 96 burn; +vuln 7.6 foes 3f x4
always: +dmg 20 self
on foe-turn: +vuln 7.6 foes 3f x4; energy 2*foes
use: skill

# hanya 1215 help atk spd e=140
tech1: bur=2
basic: atk 110 b10
skill: atk 264 b20; bur=2; cnt=0; +spd 20 self 1t
ult: +spdf 0.21*spd partner 3t; +atk 64.8 partner 3t
always: +dmg 43 all if bur>0
on ally-move: cnt+1 if bur>0; sp+1 if cnt>=2; energy 2 if cnt>=2; bur-1 if cnt>=2; +atk 10 partner 1t if cnt>=2; cnt=0 if cnt>=2
use: skill! if bur==0, basic

# herta 1013 lead atk crit e=110
tech: +atk 40 self 3t
basic: atk 110 b10
skill: +dmg 0.5*45 self now; atk 110 all b10
ult: atk 216 all b20; +atk 25 self 1t
fua: +cr 3 self 99t x5; atk 43.2 all b5 e5
always: +dmg 10 self on=fua
on any-attack: half+0.12*foes; do fua if half>=1; half-1 if half>=1
use: skill

# himeko-nova 1510 lead atk crit e=150 companion
start: dg=has.himeko+has.welt+has.march-7th+has.march-7th-swordmaster+has.march-7th-evernight; use=1
tech: nav=3; used skill
basic: atk 100 b10
skill: nav=3; use=1; e30
skill2: atk 200 all b10 as=skill,assist; atk 32 x4 as=skill,assist; used assist; e18; sp0
free: x=1; atk 200 all b10 as=skill,assist; atk 32 x4 as=skill,assist; used skill; used assist; e18
lent: atk 160 all b10 as=skill,assist; atk 24 x3 as=skill,assist; used skill; used assist; e18
ult: atk 252 all b48; atk 60 x9; atk 80 x3; ex=0; e5
always: +res 20 self; +cd 80 self; +dmg 20 all if nav>0; +dmg 100 self if form==1; +dmg 100 self on=ult if form==1; +cd 100 all if form==2; +cd 100 all on=skill if form==2
on turn: energy 5 if use>0; nav-1 if nav>0; use=1 if nav>0
on ally-turn: can=(use>0&who.companion&dg==0)+(use>0&who.welt+who.himeko+who.march-7th+who.march-7th-swordmaster+who.march-7th-evernight>0); form=1+(dg>0) if can>0; use=0 if can>0; energy 4 who if can>0; do lent if can>0
on ally-ult: tw+1 if form==1; go=form==1&tw>=2&ex<2; tw=0 if go>0; ex+1 if go>0; do free if go>0
on any-attack: charge+hits if form==2&x==0; x=0; ca=charge>=9&ex<2; charge=0 if ca>0; ex+1 if ca>0; do free if ca>0
use: skill if nav==0, skill2

# himeko 1003 lead atk crit break e=120 companion standard
start: charge+1
tech1: +vuln 10 foes 2f on=fire
basic: atk 100 b10
skill: +dmg 0.5*20 self now; atk 200/80 b20/10
ult: atk 230 all b20
fua: atk 140 all b10; e10; charge=0; +spd 20 self 2t if copies>=1
always: +cr 15 self; +dmg 0.5*15 self if copies>=2
on broke: charge=min(3,charge+1)
on any-attack: do fua if charge>=3
use: skill

# hook 1109 lead atk crit e=120
tech1: atk 50 b20; dot atk 50 3f burn all
basic: atk 110 b10; atk 110 as=add; e25
skill: atk 264 b20; dot atk 71.5 3f burn; atk 110 as=add; e35
skill2: +dmg 20 self now; atk 308/88 b20/10; dot atk 71.5 3f burn all; atk 110 as=add; e35; big=0; sp-1
ult: atk 432 b30; atk 110 as=add; big=1; adv 20 self; e15
always: +dmg 20 self
use: skill2 if big>0, skill

# huohuo 1217b1 stay2 hp err e=140
start: energy 30; div=2
basic: hp 50 b10
skill: heal; div=3; e30
ult: energy 20% allies; +atk 40 allies 2t; +atk 24 all 2t if p.big; div=3; e5
on ally-turn: energy 1 if div>0; heal if div>0
on ally-ult: energy 1 if div>0; heal if div>0
on turn: div-1 if div>0
use: skill if div<=1, basic

# hyacine 1409 stay2 hp spd e=140 chrysos
tech: +hp 20 all 2t; pool+(4*(0.3*hp+600))*(1+0.01*min(200,max(0,spd-200))); heal
basic: hp 50 b10; do rain if after>0
skill: heal; energy 45 if ica==0; ica=1; pool+((crowd-1)*(0.08*hp+160)+0.1*hp+200)*(1+0.01*min(200,max(0,spd-200)))*(1+0.72*cyrene.awake); do warm; do rain if after>0; e30
ult: heal; energy 45 if ica==0; ica=1; pool+((crowd-1)*(0.1*hp+200)+0.12*hp+240)*(1+0.01*min(200,max(0,spd-200)))*(1+0.72*cyrene.awake); after=3; do warm; do rain; e5
warm: +dmg 80 self 2t x3 on=memo
rain: flat 20*pool all b10 as=memo; pool=0.5*pool; e5
always: +cr 100 self; +hp 30 all if after>0; +hpf 600 all if after>0; +hp 20 self if spd>=200
on loss: pool+(0.02*hp+20)*(count+(after>0)*crowd*min(1,count))*(1+0.01*min(200,max(0,spd-200)))*(1+0.72*cyrene.awake) if ica>0; do warm if ica>0; heal if ica>0
on turn: after-1 if after>0
use: skill! if ica==0, skill

# hysilens 1410 lead atk dot ehr spd e=110 chrysos
start: zone=3; sp+1
tech1: dot atk 25 2f wind all; dot atk 25 2f bleed all; kind=1
basic: atk 100 b10
skill: +vuln 20 foes 3f; atk 140 all b10
ult: zone=3; atk 200 all b20; sp+1; burst 150; e5
always: +pen 25 foes if zone>0; +dmg min(90,1.5*max(0,ehr-60)) self
on any-attack: kind=(kind+1)%4; dot atk 25 2f wind all if kind==0; dot atk 25 2f bleed all if kind==1; dot atk 25 2f burn all if kind==2; dot atk 25 2f shock all if kind==3
on dot: atk 80*min(8,count)*reach all as=dot if zone>0
on turn: zone-1 if zone>0
use: skill

# imbibitor-lunae 1213 lead atk crit e=140 reserve=3 companion
start: energy 15
tech1: atk 120 all b20; squa+1
basic: atk 100 b10
basic2: +dmg 0.6*60 self now; +cd 0.4*48 self now; atk 500/180 b40/20; e40; sp-3
basic3: +dmg 0.6*60 self now; +cd 0.4*48 self now; atk 500/180 b40/20; e40; sp-1; squa-2; spent+2
basic4: +dmg 0.6*60 self now; +cd 0.4*48 self now; atk 500/180 b40/20; e40; sp0; squa-3; spent+3
basic5: +dmg 0.6*60 self now; +cd 0.4*48 self now; atk 500/180 b40/20; e40; sp-2; squa-1; spent+1
ult: +dmg 0.3*60 self now; atk 300/140 b20/20; squa=min(4,squa+2)
fua: +dmg 240 self 3t; +dmg 26 self now; atk 500 all b10 as=basic,fua; squa=min(4,squa+1); e10
always: +cd 24 self
on sp: spent+n
on act: go=spent>=5; spent-5 if go>0; do fua if go>0; go=0
use: basic4 if squa>=3, basic3 if squa>=2&sp>=1, basic5 if squa>=1&sp>=2, basic2 if sp>=3, basic

# jade 1314 lead atk crit e=140
start: adv 50 self; pawn+foes
tech1: atk 50 all; pawn+15
basic: atk 90/30 b10/5; charge+min(3,foes)
skill: col=3; +spdf 30 other; e30
ult: atk 240 all b20; boost=2; charge+foes; e5
fua: atk 120+80*(boost>0) all b10; e10; boost-1 if boost>0; pawn+5; charge-8
always: +cd 2.4*min(50,pawn) self; +atk 0.5*min(50,pawn) self
on other-attack: atk 25/25 as=add; charge+hits if col>0
on other-turn: pawn+3 if col>0
on act: do fua if charge>=8
on turn: col-1 if col>0
use: skill! if col==0, basic

# jiaoqiu 1218 help atk ehr e=100
start: energy 15
tech1: atk 100 all b20; ash+1; dot atk 180 2f roast all
basic: atk 100 b10; ash+1; dot atk 180 2f roast
skill: atk 150/90 b20/10; ash+2; dot atk 180 2f roast all
ult: atk 100 all b20; ash+1; zone=3; trig=6; dot atk 180 2f roast all
always: +vuln 15+5*(min(ash,5)-1) foes if ash>0; +vuln 15 foes on=ult if zone>0; +atk min(240,4*max(0,ehr-80)) self
on foe-turn: sap min(trig,foes) if trig>0; ash+1 if trig>0; trig=max(0,trig-foes); ash=5 if ash>5
on turn: zone-1 if zone>0
use: skill

# jing-yuan 1204 lead atk crit e=130
start: energy 15; stk=3; clock lord 60
tech: stk=6; clock lord 90
basic: atk 100 b10
skill: atk 100 all b10; stk=min(30,stk+8); clock lord 60+10*(stk-3); adv 100 @lord if stk>=30; +cr 10 self 2t
ult: atk 200 all b20; stk=min(30,stk+15); clock lord 60+10*(stk-3); adv 100 @lord if stk>=30
swing: atk 66 x(stk) b5 as=fua; atk 8.25*stk as=fua if foes==2; atk 22*stk as=fua if foes>=3; stk=3; clock lord 60
always: +dmg 240 self; +cd 25 self on=fua if stk>=6
on lord: do swing
use: skill

# jingliu 1212b1 lead hp crit e=140
tech1: energy 15; syz+1
basic: hp 50 b10
skill: hp 150 b20; syz+1; e35
skill2: lose 5 allies; hp 150/75 b20/10; syz-1; e38; sp0
ult: lose 5 allies if tr>0; hp 180/90 b20/20; syz+1
always: +cr 50 self if tr>0; +cd 44*min(5,moon) self if tr>0; +dmg 20 self on=ult if tr>0; +pen 0.4*25 self
on loss: moon+count if tr>0; tot+count; syz+1 if tot>=20; tot-20 if tot>=20
on teamhit: moon+frac if tr>0; tot+frac
on act: en=1 if syz>=2&tr==0; syz+1 if en>0; tr=1 if en>0; adv 100 self if en>0; en=0; syz=4 if syz>4; moon=0 if syz<=0; tr=0 if syz<=0
use: skill2 if tr>0, skill

# kafka 1005b1 lead atk dot ehr spd e=120
start: shot=2
tech1: atk 50 all; dot atk 290 2f shock all
basic: atk 100 b10
skill: atk 160/60 b20/10; burst (75+50*(foes-1))/foes
ult: atk 80 all b20; dot atk 290 2f shock all; burst 120; shot+1; e5
fua: atk 140 b10; dot atk 290 2f shock; burst 80 one; e10; shot-1
always: +atk 100 all if who.ehr75
on ally-attack: do fua if shot>=1
on end: shot+1; shot=2 if shot>2
use: skill

# lingsha 1222 stay2 atk break spd e=110
tech: clock bun 90; up=1; cnt=3; +vuln 25 foes 2f on=break
basic: atk 100 b10; e30
skill: atk 80 all b10; heal; cnt+3; cnt=5 if cnt>5; clock bun 90 if up==0; up=1; adv 20 @bun
ult: +vuln 25 foes 2f on=break; atk 150 all b20; heal; adv 100 @bun; e5
fua: atk 75 all b10; atk 75 b10; heal
always: +atk min(50,0.25*be) self
on bun: do fua; cnt-1; up=0 if cnt<=0; stop bun if cnt<=0
on teamhit: low+0.25*frac; do fua if low>=1; low-1 if low>=1
use: skill if cnt<=1, basic

# luka 1111 lead atk dot e=130
start: will+1
tech1: atk 50 b20; dot atk 371.8 3f bleed; will+1
basic: atk 110 b10; will=min(4,will+1); energy 3; +atk 5 self 99t x4
basic2: atk 22 x4.5 b4 one; atk 88 b2; burst 85+36 bleed; will-2; sp0
skill: atk 132 b20; dot atk 371.8 3f bleed; will=min(4,will+2); energy 6; +atk 5 self 99t x4
ult: will=min(4,will+2); +vuln 21.6/foes foes 3f; atk 356.4 b30; energy 6; +atk 5 self 99t x4
always: +dmg 15 self
use: basic2 if will>=2, skill if turns%3==0, basic

# luocha 1203 stay2 atk e=100
tech: flow=2
basic: atk 100 b10
skill: heal; flow+1
ult: atk 200 all b20; flow+1
on act: zone=2 if flow>=2; flow-2 if flow>=2
on turn: zone-1 if zone>0; heal
on teamhit: heal
on ally-attack: heal if zone>0
use: basic

# lynx 1110 stay2 hp e=100
basic: hp 55 b10
skill: heal; +hpf 0.14*hp+222.5 partner 2t; +atkf 0.03*hp partner 1t; e30
ult: heal
use: skill if turns%2==0, basic

# march-7th-evernight 1413 lead hp crit e=240 chrysos companion
start: energy 70; mem+1; clock evey 160; adv 100 @evey; evey=1
tech: +cd 0.24*cd memo 2c; mem+1
basic: hp 50 b10
skill: lose 10 self; +cd 0.24*cd memo 2c; mem+2; mem+12 if dark>0; do call if evey==0; e30; sp0
call: evey=1; clock evey 160; adv 100 @evey
ult: do call if evey==0; hp 0.5*200 all b30 as=memo; dark=1; left=2; e5
tap: lose 5 self; +cd 15 self 2t; hp 0.5*(50+10*floor(mem/4)) b10 as=memo; mem+2; e25
dew: lose 5 self; +cd 15 self 2t; hp 0.5*12*mem b30/20 as=memo; hp 0/0.5*6*mem as=memo; +spd 10+min(40,mem) self 1t; mem=0; evey=0; stop evey; left-1 if left>0; sp+1; mem+1; e15; lose 10 self
always: +cr 35 self; +dmg 50 self if evey>0; +dmg 60 self if dark>0; +vuln 30 foes if dark>0; +cd 5 memo if team.remembrance==1; +cd 15 memo if team.remembrance==2; +cd 50 memo if team.remembrance==3; +cd 65 memo if team.remembrance>=4
on turn: dark=0 if left<=0
on move: lose 5 self; +cd 15 self 2t; energy 5; mem+1; adv 100 @evey if mem>=16&evey>0
on ally-memo: energy 5; mem+1
on loss: +cd 60 self 2t if mine>0; mem+2 if mine>0; adv 100 @evey if mem>=16&evey>0
on evey: do dew if mem>=16; do tap if mem<16&evey>0
use: skill

# march-7th-swordmaster 1224 lead atk crit break e=110 companion
start: adv 25 self
tech: energy 30; charge+1
basic: atk 110 b10; atk 22 as=add; charge+1
basic2: +dmg 88 self now; +cd 50 self now if em>0; atk 88 x(4.18+2.77*em) b5 one; atk 22*(4.18+2.77*em) as=add; +cd 60 partner 2t; +be 36 partner 2t; charge-7; em=0; e30; sp0
skill: shi=1; e30
ult: atk 259.2 b30; em=1
fol: atk 60 b5 as=fua; atk 22 as=add; charge=min(10,charge+1); adv 100 self if charge==7; e5
always: +spd 10.8 partner if shi>0; +spd 10 self if shi>0
on turn: energy 5
on any-turn: sh2=1
on partner-basic: do fol if shi>0&sh2>0; sh2=0
on partner-skill: do fol if shi>0&sh2>0; sh2=0
on partner-attack: charge=min(10,charge+1) if shi>0; adv 100 self if shi>0&charge==7
use: skill! if shi==0, basic2 if charge>=7, basic

# march-7th 1001 stay2 def e=120 companion
basic: atk 110 b10
skill: shield
ult: atk 162 all b20; sap
fua: atk 110 b10; def 30; e10
on teamhit: do fua frac if shot>0; shot-frac
on foe-turn: shot=3
use: skill if turns%3==0, basic

# misha 1312 lead atk crit e=100
tech1: hits+2
basic: atk 110 b10
skill: atk 220/88 b20/10; hits+1; sp+1 if again1>0; again1=0
ult: +dmg 30 self now; +pen 0.24*16*min(3,3+hits) foes 3f; atk 71 x(min(10,3+hits+min(5,foes))) b10; hits=0; again1=1
always: +cd 0.6*30 self
on sp: hits+n; energy 2*n
use: skill

# moze 1223 lead atk crit e=120
start: adv 30 self; energy 20
tech: +dmg 30 self 2t
basic: atk 110 b10
skill: atk 165 b20; charge=9; tick=0; gone=1
ult: +dmg 30 self 2t; atk 291.6 b30 as=fua,ult; do fua
fua: atk 201 b10; e10; sp+1 if spd1==0; spd1=1
always: +vuln 25 foes on=fua if charge>0; +cd 40 all if charge>0
hold: charge>0
on ally-attack: atk 33 as=add if charge>0; energy 2 if charge>0; tick+1 if charge>0; charge-1 if charge>0; ex=1 if charge<=0&gone>0; do fua if tick>=3; tick=0 if tick>=3; go self if ex>0; adv 20 self if ex>0; gone=0 if ex>0; ex=0
on ally-turn: spd1=0
use: skill

# mydei 1404 lead hp crit e=160 chrysos
tech1: hp 80 all b20; ch+50
basic: hp 50 b10
skill: lose 0.5*50 self; hp 90/50 b20/10
skill2: lose 0.6*35 self; hp 110/66 b20/10; e30; sp0
god: hp 280/168 b30/20 as=skill; e10
ult: hp 160/100 b20/20; ch+20; e5
always: +hp 50 self if ven>0; +cr min(48,0.012*max(0,hp-4000)) self
on loss: ch+pct if mine>0
on hit: ch+25*frac*(1+0.00025*max(0,min(4000,hp-4000)))
on act: enter=1 if ven==0&ch>=100; ch-100 if enter>0; ven=1 if enter>0; adv 100 self if enter>0; enter=0; do god if ven>0&ch>=150; ch-150 if ven>0&ch>=150
use: skill2 if ven>0, skill

# natasha 1105 stay2 hp e=90
basic: atk 110 b10; hp 40 as=add
skill: heal
ult: heal
use: skill if turns%2==0, basic

# pearl 1503 stay2 def joy e=180
tech: bang+20; deep=2; arch=p.elation
basic: def 90 b10
basic2: def 100 all b30; heal; joy 15 all if bang>0&arch>0; joy 60 all of partner if arch>0; e30; deep-1; sp+1
skill: bang+15; heal; e30
ult: bang+20; deep=3; arch=p.elation; once=0; adv 10 partner if team.elation==1; adv 15 partner if team.elation==2; adv 30 partner if team.elation==3; do spot if team.elation>=4; e5
spot: bang+30 partner; punch 60; turn partner; punch 0-60+6*(aha.faces>0); bang-30 partner if aha.faces==0; bang-27 partner if aha.faces>0
elation: gift=4; e5
always: +el 32+0.03*min(3600,max(0,def-2400)) self if def>=2400
on ally-turn: bang+5
on ally-attack: joy 10 of who if gift>0&team.elation==1; joy 15 of who if gift>0&team.elation==2; joy 20 of who if gift>0&team.elation==3; joy 40 of who if gift>0&team.elation>=4; gift-1 if gift>0
on partner-ult: energy 90 fix if once==0&p.elation; once=1
use: basic2 if deep>0, skill if bang<20, basic

# pela 1106 help atk ehr spd e=110
tech1: atk 80 b20; +pen 20 foes 2f
basic: atk 110 b10; energy 10; atk 40 as=add
skill: atk 231 b20; energy 10; +res 12/foes foes 2f on=ice; atk 40 as=add
ult: +pen 42 foes 2f; atk 108 all b20; energy 10; atk 40 all as=add
always: +dmg 20 self; +ehr 10 all
use: basic

# phainon 1408 lead atk crit e=core:12:15 chrysos
start: core+1; +atk 50 self x2; eternal=0
tech1: sco+2; sp+1; energy 25 all; atk 200 all
basic: atk 100 b10
skill: core+2; atk 300/120 b20/10
blood: atk 250/75 b30/20 as=basic; used basic; sco=min(7,sco+2)
soul: atk (40+30*4/foes)*(1+0.2*(1+foes)) all b15 as=skill,fua; used skill; sco=min(7,sco+foes)
star: atk 45*4*min(sco,4) split b20 as=skill; atk 450 split as=skill; used skill; sco-4 if cerydra.coup==0
ult: form=1; hold allies; hold self; sco=min(7,sco+4); left=8; clock khas 7*0.6*basespd; adv 100 @khas
finale: atk 960 split b20 as=ult; left=8 if eternal>0; sco=min(7,sco+4) if eternal>0; form=0 if eternal==0; go allies if eternal==0; go self if eternal==0; stop khas if eternal==0; core+3 if eternal==0; +spd 15 all 1t if eternal==0; +atk 50 self x2 if eternal==0
always: +atk 80 self if form>0; +hp 270 self if form>0; +dmg 45 self if team.sustain>=1; +cd 72 self if form>0&eternal>0; +cr 16 self if form>0&eternal>0
on targeted: core+1; +cd 30 self 3t
on attack: atk 50 split as=add if form>0&eternal>0
on khas: left-1; act=left>0; do finale if act==0; act=2 if act==1&sco>=4; do star if act==2; do soul if act==1&foes>=3; do blood if act==1&foes<3
lock: ult if form>0
use: skill

# qingque 1201 lead atk crit e=140
tech: luck+0.5
basic: atk 110 b10
basic2: +atk 79.2 self now; +dmg 0.7*81.6 self now; atk 264*(1+0.24*0.9)/110*(1+0.24*0.9) b20/10; e20; sp-1; sp+1
ult: +atk 79.2 self now; +dmg 10+0.5*40.8 self now; atk 216 all b20; ready=1
on turn: luck+0.75; energy 4
on basic2: luck-1 if ready==0; ready=0; +spd 10 self 1t
use: basic2 if ready>0, basic2 if luck>=1, basic

# rappa 1317 lead atk break e=140
tech1: atk 0 all b30; breakdmg 200+120*(foes-1) all; energy 10
basic: atk 100 b10
basic2: atk 200/100 b20/10; atk 100 all b5; breakdmg 60+50*min(10,charge) all; charge=0; ink-1; seal=0 if ink<=0; e20; sp0
skill: atk 120 all b10
ult: seal=1; ink=3; adv 100 self; e5
always: +eff 50 self if seal>0; +be 30 self if seal>0; +sb 60 self if seal>0
on broke: charge+2; energy 10; +vuln 2+min(8,max(0,(atk-2400)/100)) foes 2f on=break
lock: ult if seal>0
use: basic2 if seal>0, skill

# rin-tohsaka 1508 lead atk crit e=160 maxsp=2
start: gem+20; +spd 20 self 3t; j=1
tech: gem+10
basic: atk 100 b10
skill: atk 180 b20
skill2: gem+2*max(0,sp-2); sp-max(0,sp-2); atk 90 all b20; atk 90 x(min(33,floor(gem/3))); gem-3*min(33,floor(gem/3)); +spd 20 self 3t; e30; sp-1
ult: sp+1; +vuln 20 foes 3f; atk 600/200/200 b30/20; gem+12; e5
joint: atk 300 all b20 as=fua; lendx archer 300 all; sp+4
always: +atk 150 self; +res 15 self; +atk 150 archer; +res 15 archer
on sp: gem+n; +cd 70 who 2t
on spgain: gem+n; +cd 70 who 2t
on ally-skill: js+1 if who.archer; go=who.archer&j>0&(sp<=3)+(js>=5)>0; do joint if go>0; j=0 if go>0
on any-turnend: js=0 if who.archer
on end: j=1
use: skill2 if gem>=15, skill2 if sp>=7, skill

# robin-summeretto 1512 help hp crit spd e=140
tech: adv 20 self; vib+6; +dmg 30 all 2t
basic: hp 50 b10
skill: vib+6 if up>0; energy 20 if up==0; up=1; do sing if fever==0&vib>=12; e30
sing: fever=1; hold self ult; clock birds 1.8*spd; clock beat 140
ult: adv 100 partner; energy 20% partner; guest=2; e5
song: hp 0.7*150 all b10 as=memo; e20
always: +pen 15+0.5*vib all if fever>0; +dmg 60+2*vib self if fever>0; +vuln 8*(up>0)+4*(up>0&vib>=6&fever==0)+8*(fever>0) foes; +cr 50 self; +atkf (0.16+0.004*vib)*hp all if vib>0&who.atkown>atkown; +cd 40+1.5*vib all if vib>0&who.atkown<=atkown
on any-attack: energy 3 if gro>0&once==0; gro-1 if gro>0&once==0; once=1; vib+1; vib+2 if guest>0&who.partner; vib=min(50,vib); do sing if fever==0&up>0&vib>=12
on tended: gro=12; vib+1 if hea==0; vib=min(50,vib); hea=1
on moment: once=0; hea=0
on partner-turn: guest-1 if guest>0
on birds: do song
on beat: vib-max(12,0.5*vib); stop beat if vib<=0; stop birds if vib<=0; fever=0 if vib<=0; up=0 if vib<=0; go self if vib<=0; adv 50 self if vib<=0; vib=0 if vib<=0
use: skill! if up==0, skill if fever==0, basic

# robin 1309 help atk err e=160
start: adv 25 self
tech: energy 5
basic: atk 100 b10
skill: +dmg 50 all 3c; aria=3; e35
ult: con=1; adv 100 allies; hold self; timer fade 90; e5
extra: atk 120 as=add cr100 cd150
always: +cd 20 all; +atkf 0.228*atk+200 all if con>0; +cd 25 all on=fua if con>0
on ally-attack: energy 2; do extra if con>0
on fade: con=0; go self; adv 100 self
on turn: aria-1 if aria>0
use: skill! if aria==0, basic

# ruan-mei 1303 help be spd e=130
basic: atk 100 b10
tech: +dmg 32+min(36,0.6*max(0,be-120)) all 3c; +eff 50 all 3c; over=3; used skill
skill: +dmg 32+min(36,0.6*max(0,be-120)) all 3c; +eff 50 all 3c; over=3; e30
ult: +res 25 all 2c; zone=2; e5
always: +spd 10 allies; +be 20 all
on broke: breakdmg 120; breakdmg 50 if zone>0; delay 10+0.2*be if zone>0
on turn: energy 5; over-1 if over>0; zone-1 if zone>0
use: skill! if over==0, basic

# saber 1014 lead atk crit e=360 over=120
start: cor+1; energy 60%; burst=1
tech: +atk 35 self 2t; cor+2; got+2
basic: atk 100 b10
basic2: burst=1; cor+2; got+2; atk 150 all b20; atk 150 all if foes==2; atk 220 all if foes==1; e30; rel=0; sp+1
skill: +cd 50 self 2t; full=0; full=1 if en+30*(1+0.01*err)+8*cor>=360; atk 150+14*cor*full/75+14*cor*full b20/10; energy 8*cor if full>0; cor=0 if full>0; cor+3 if full==0; got+3 if full==0; sp+1 if full>0&burst>0; adv 100 self if full>0&burst>0; burst=0 if full>0
ult: atk 280 all b40; atk 110 x10; rel=1; e5
always: +cr 20 self; +cd 4*min(8,got) self
on any-ult: +dmg 60 self 2t; cor+3; got+3
use: basic2 if rel>0, skill

# sampo 1108 lead atk dot ehr e=120
tech1: delay 25
basic: atk 110 b10; do shear min(1,0.455*(1+0.01*ehr))
skill: atk 61.6 x6 b10; do shear 6*min(1,0.455*(1+0.01*ehr)); burst 48 shear one if ws>=5; e36
ult: +vuln 32 foes 2f on=dot; atk 172.8 all b20; do shear min(1,0.455*(1+0.01*ehr)); e15
shear: ws=min(5,ws+scale); dot atk 72.2*ws/scale 4f shear all
use: skill

# seele 1102b1 lead atk crit e=120
tech1: +dmg 80 self 3t; +res 25 self 3t; +cr 100 self now; atk 360 as=skill
basic: atk 100 b10; adv 20 self
skill: +spd 25 self 3t; atk 360 b20
echo: atk 360 b20 as=skill; e0
ult: +dmg 80 self 3t; +res 25 self 3t; atk 720 b30
on ally-attack: do echo 0.5 if shot>0; shot=0
on turn: shot=1
use: skill

# serval 1103 lead atk crit dot e=100
start: energy 15
tech1: atk 50 b20; dot atk 50 3f shock all
basic: atk 110 b10; atk 66 if foes>=2; atk 79.2 all as=add; energy 4
skill: atk 154/66 b20/10; dot atk 114.4 2f shock all; atk 79.2 all as=add; energy 4
ult: atk 194.4 all b20; dot atk 114.4 2f shock all; atk 79.2 all as=add; energy 4
always: +dmg 30 self
use: skill

# silver-wolf-lv-999 1506 lead atk crit joy spd e=mmr:60:420
tech: joy 96 split p99; punch 1; sp+0.67
basic: atk 100 b10; joy 40 if bang>0; e0
basic2: joy 240 split b10 if bang>0; atk 240 split b10 if bang<=0; joy 288 split if bang>0; joy 100 split if bang>0; atk 100 split if bang<=0; sp+2 if bang>0; punch 3 if bang>0; gm-1; mmr=0 if gm<=0; e0
skill: punch 5; atk 160 all b10; joy 40 all if bang>0; e0
ult: gm=3; adv 100 self; mmr+80; ch=1; e0
elation: joy 90 x6 b10 if gm>0; ch=1 if gm>0; mmr+15 if gm<=0; mmr+20 if p0>=20; mmr+20 if p0>=40; e0
box: joy 96*ch*(1+0.17*(cnt-1)) split; sp+0.67*ch; punch ch; ch=ch*(1-0.8*ch)
always: +cr 0.4*mmr self; +cd 40 self if aha.faces>0; +cd 2*min(0.4*mmr,max(0,cr-100)) self; +final 15*min(2,floor(mmr/60)) self on=basic if gm>0; +el 50+2*min(100,max(0,spd-160)) self if spd>=160
on punch: mmr=max(0,min(300+120*(aha.faces>0),mmr+n))
on banged: mmr+0.2*n if aha.faces>0
on ally-sp: cnt=n; do box if gm>0&bang>0&ch>0.05
lock: ult if gm>0
use: basic2 if gm>0, skill

# silver-wolf 1006b1 help atk ehr spd e=110
start: energy 20
tech1: atk 80 all b20
basic: atk 100 b10; +pen 10 foes 4f
skill: implant 1; +res 13 foes 2f; atk 196 b20; +pen 10 foes 4f
ult: +pen 45 foes 3f; atk 380 all b20
always: +atk min(50,ehr) self
on turn: energy 5
use: skill if sp>=3, basic

# sparkle 1306b1 help cd spd e=110 maxsp=2
tech: sp+3; energy 20 fix
basic: atk 100 b10; energy 10
skill: +cd 0.24*cd+45 partner 2t; +res 10 partner 2t; adv 50 partner; e30; sp+1 if free>0; free=0
ult: bank=min(10,bank+max(0,sp+6-spmax)); sp+6; cip=3; e5
always: +atk 45 all; +vuln (4+6*(cip>0))*min(3,fig) foes
on sp: fig=min(3,fig+n); figt=2; row+n; free=1 if row>=3; energy n if who.partner
on any-turn: row=0
on any-turnend: back=min(bank,spmax-sp); sp+back if back>0; bank-back
on turn: figt-1 if figt>0; fig=0 if figt<=0; cip-1 if cip>0
use: skill!

# sparxie 1501 lead atk crit joy e=160 reserve=3
tech1: atk 50 all; sp+2
basic: atk 100 b10
basic2: s=sp+thr; win=min(3,s/3.2); farm=min(20,s+2*win); thr=0; sp-farm; punch farm+win; punch win*min(8,floor(bang/10)) if aha.faces>0; atk 100+20*farm/50+10*farm b10/5; joy 40/20 if bang>0; joy 20 x(farm) if bang>0; e40; sp+1
ult: punch 2; punch 2 if team.elation==1; punch 4 if team.elation==2; punch 8 if team.elation>=3; thr+1 if team.elation<3; thr+4 if team.elation>=3; atk 50+0.6*el all b20; joy 48 all if bang>0; e5
elation: joy 50*(1+0.5*(aha.faces>0)) all b7; joy 25*(1+0.5*(aha.faces>0)) x20; thr+2; e5
always: +el min(80,0.05*max(0,atk-2000)) self; +cd 8*min(10,punch) all; +pen 15 all if aha.faces>0
use: basic2 if sp+thr>=1, basic

# sunday 1313 help cd spd e=130 companion
start: energy 25
tech: gm=1
basic: atk 100 b10
skill: adv 100 partner+; +dmg 50 partner 2t if gm>0; gm=0; +dmg 30 partner 2t; +dmg 50 partner 2t if p.summon; +cr 20 partner 3t; sp+1 if bea>0; e30
ult: energy 20% partner min40; bea=3; e5
always: +cd 0.3*cd+12 partner if bea>0
on turn: bea-1 if bea>0
use: skill!

# sushang 1206 lead atk crit break e=120
tech1: atk 80 all b20
start: +spd 21 self 2t x2
basic: atk 110 b10; adv 15 self if broken
skill: atk 231 b20; atk 110*(0.33+0.67*broken) as=add; atk 0.5*110*2*(0.33+0.67*broken) as=add if st>0; adv 15 self if broken; sp+1 if broken
ult: +atk 32.4 self 2t; st=2; atk 345.6 b30; adv 100 self
always: +dmg 25 self on=add; +be 40 self
on broke: +spd 21 self 2t x2
on turn: st-1 if st>0
use: skill

# the-dahlia 1321 help be spd e=130
start: energy 35; +be 0.24*be+50 allies 1t
tech1: zone=3
basic: atk 100 b10
skill: zone=3; atk 160/160 b10/10; e30
ult: +pen 18 foes 4f; implant foes; atk 300 split b20; e5
fua: atk 30 x5 b3; superbreak 200 15; sp+1 if spx==0; spx=1-spx; e10
always: +eff 50 all if zone>0; +early 1 all if zone>0; +sb 60 self; +sb 60 partner
on implanted: +spd 30 who 2t; energy min(50,10*n)% who if who.fire; atk 0 all b20 if who.fire&broken==0
on partner-attack: do fua if shot>0; shot=0
on any-turn: shot=1
on tended: +be 0.24*be+50 allies 3t if fed==0; fed=1
on ally-turn: fed=0
on turn: zone-1 if zone>0; fed=0
use: skill! if zone==0, basic

# the-herta 1401 lead atk crit e=220
start: ip+26; ans+26
tech: +atk 60 self 2t
basic: atk 100 b10
skill: atk 210/140 b15/10; ip+3; ans+3
skill2: ins-1; +dmg 50 self now if ip>=42; ip=min(42,ip); two=1+(team.erudition>=2); atk 240+3*8*ip*two/160+2*4*ip*two b20/10; atk 40 all; ip=1; e30; sp-1
ult: +atk 80 self 3t; atk 200+min(99,ans) all b20; ins+1; ins=4 if ins>4; adv 100 self
always: +cd 80 all if team.erudition>=2
on any-attack: ip+hits; ans+hits; ip+1 if team.erudition>=2; ans+1 if team.erudition>=2; ip+2 if team.erudition>=2&who.erudition; ans+2 if team.erudition>=2&who.erudition; energy 3*min(5,max(hits,3*(team.erudition>=2)))
use: skill2 if ins>0, skill

# tingyun-fugue 1225 help be spd e=130
tech1: adv 40 self; +pen 18 foes 2f
basic: atk 100 b10
basic2: atk 100/50 b10/5; sp+1
skill: scorch=3; sp+1 if first==0; first=1; e30
ult: atk 200 all b20; e5
always: +be 30 partner if scorch>0; +be 30 self; +sb 100 all; +luster 40 all
on partner-attack: +pen 18 foes 2f if scorch>0
on broke: delay 15; +be 6+12*(be>=220) allies 2t x2
on turn: scorch-1 if scorch>0
use: skill! if scorch==0, basic2

# tingyun 1202 help atk err spd e=130
tech: energy 50
basic: atk 110 b10; lend 64 as=add if ben>0
skill: +atkf min(0.55*p.atk0,0.27*atk) partner 3t; ben=3; +spd 20 self 1t; e30
ult: energy 60 partner; +dmg 56 partner 2t; +spd 20 partner 1t; e5
always: +dmg 40 self on=basic
on partner-attack: lend 86 as=add if ben>0
on partner-turn: ben-1 if ben>0&old>0; old=ben>0
on turn: energy 5
use: skill if ben<=1, basic

# topaz 1112 lead atk crit e=130
start: clock numby 80
tech: energy 60
basic: atk 100 b10 as=basic,fua
skill: atk 150+150*(win>0) b20 as=skill,fua; sap; e30; energy 10 if win>0; win-1 if win>0
ult: win=2; e5
fua: atk 150+150*(win>0) b20; e5; energy 10 if win>0; win-1 if win>0
always: +vuln 50 foes on=fua; +dmg 15 self; +cd 25 self on=fua if win>0
on numby: own=1; do fua
on any-attack: adv 50 @numby if own==0&(who.fua+win)>0; own=0
use: skill

# trailblazer-destruction 8002 lead atk crit e=120 companion
start: energy 15
basic: atk 110 b10
skill: +dmg 25 self now; atk 137.5/137.5 b20/10
ult: atk 480 b30 if foes==1; +dmg 25 self now if foes>1; atk 288/172.8 b20/20 if foes>1
always: +cr 25 self if broken
on broke: +atk 22 self x2
use: skill

# trailblazer-elation 8010 help atk crit joy e=160 companion
tech: +el 22 all 3t
basic: atk 110 b10
skill: atk 66 all b20; joy 33 all if bang>0; bang+20+2*more; more=0; lift=min(3,lift+1); e30
ult: punch 5; +cd 54 partner 3t if aha.faces<=0; +cd 74 all 3t if aha.faces>0; bang+10+2*lift partner if p.elation; lift=0; +el 12 partner 2t; force partner 20 if p.elation&aha.faces<=0; do elation 3 if aha.faces>0; adv 50 partner if p.elation==0; sp+1; e5
elation: joy 22 x8 b20; joy 66 split; +vuln 10 foes 2f; +cd 100 self 3t; e5
always: +el min(60,0.05*max(0,atk-1000)) self; +cr 15 self
on attack: energy 10 fix; punch 3
on aha: more=team.elation
use: skill if bang<=5, basic

# trailblazer-harmony 8006 help be spd e=140 companion
start: +err 25 self 3t
tech: +be 30 all 2t
basic: atk 110 b10
skill: atk 55 b20; atk 55 x6 b10; sp+1 if first==0; first=1; e42
ult: +be 33 all 3c; dance=3; e5
always: +sb 100*(1.6-0.1*(min(foes,5)-1)) all if dance>0; +be 0.15*be allies
on broke: energy 11; delay 30
on turn: dance-1 if dance>0
use: skill

# trailblazer-preservation 8004 stay2 def e=120 companion
start: mag+4
basic: atk 110 b10; def 25 as=add
basic2: atk 146.3/58.5 b20/10; def 50 as=add; mag-4; e30; sp+1; +def 10 self 99t x3
skill: mag+1; shield; e30
ult: atk 110 all b20; def 165 all; mag+4; shield; +def 10 self 99t x3
on teamhit: mag+0.5*frac
on basic: shield; mag+1
use: basic2 if mag>=4, basic

# trailblazer-remembrance 8008 help atk cd spd e=160 chrysos companion
start: adv 30 self
tech1: delay 50; atk 100 all
basic: atk 110 b10
basic2: atk 132 all b10; atk 132 all as=memo; epic-1; ch+10; e30; sp+1
skill: ch+10 if up>0; do call if up==0; e30
call: up=1; ch+90; clock mem 130
ult: do call if up==0; ch+40; atk 264 all b20 as=memo; epic=min(2,epic+1); e5
bad: atk 39.6 x4 b10 as=memo; atk 99 all as=memo; ch+5; e10
help: adv 100 partner; +true 30+6*(p.emax<=0)+min(20,0.2*max(0,p.emax-100)) partner 3t; +cr 10 partner 3t; ch-100; e10
always: +cd 0.132*cd+26.4 all if up>0
on ally-energy: ch+0.1*n
on ally-move: ch+3 if who.counter&up>0
on ally-memo: energy 8 if me==0; me=1
on turn: me=0
on act: adv 100 @mem if ch>=100
on mem: hp1=ch>=100; do help if hp1>0; do bad if hp1==0
use: skill! if up==0, basic2 if epic>0, basic

# tribbie 1403 help hp crit e=120 chrysos
start: energy 30
tech: num=3
basic: hp 30/15 b10/5
skill: num=3; e30
ult: zone=2; hp 30 all b20; np=0; no=0; e5
fua: hp 18 all b5; e5; +dmg 72 self 3t x3
extra: hp 12*hits as=add
always: +res 24 all if num>0; +vuln 30 foes if zone>0; +hpf 0.09*teamhp self if zone>0
on partner-ult: do fua if np==0; np=1
on ally-ult: do fua if who.partner==0&no<2; no+1 if who.partner==0
on any-attack: do extra if zone>0
on ally-attack: energy 1.5*hits
on turn: num-1 if num>0; zone-1 if zone>0
use: skill! if num==0, basic

# welt 1004b1 help atk ehr crit e=120 companion standard
start: energy 30
tech: delay 20
basic: atk 100 b10; atk 80 as=add; atk 100 as=add; energy 3 if copies>=2
skill: sap; atk 72 x5 b10; atk 86.4 as=add; atk 100 x5 as=add; atk 60 x(min(foes,5)) as=add if copies>=1&w>0; energy 15 if copies>=2; e30
ult: +pen 40 foes 2f; atk 150 all b20; atk 100 all as=add; atk 60 all as=add if copies>=1; delay 12; energy 3*foes if copies>=2; e10
always: +atk min(80,2*max(0,ehr-40)) self
on any-attack: +dmg 10 who 2t x10 if w>0; delay 4 if w>0&late<8; late+1 if w>0
on ult: w=2
on foe-turn: w-1 if w>0; late=0
use: skill

# xueyi 1214 lead atk break crit e=120
tech1: atk 80 all b20
basic: atk 110 b10; karma+2
skill: atk 154/77 b20/10; karma+3
ult: +be 40 self 2t; +dmg 60 self now; +dmg 0.5*10 self now; atk 270 b40; karma+4
fua: +dmg 40 self now; atk 99 x3 b5; e6; karma-6
always: +dmg min(240,be) self
on ally-attack: karma=min(12,karma+1)
on any-attack: do fua if karma>=6
use: skill

# yanqing 1209 lead atk crit e=140 standard
tech: +dmg 30 self 2t
basic: atk 100 b10; atk 30 as=add; do fua 0.6
skill: ss=1; atk 220 b20; atk 30 as=add; do fua 0.6
ult: +cr 60 self 1t; +cd 50 self 1t if ss>0; atk 350 b30; atk 30 as=add; do fua 0.6
fua: atk 50 b10; e10
always: +cr 20 self if ss>0; +cd 30 self if ss>0; +spd 0.7*10 self; +err 10 self if ss>0&copies>=2
on turn: ss=0.5
use: skill

# yao-guang 1502 help joy crit spd e=180
tech: zone=3; punch 3; used skill
basic: atk 90/30 b10/5; punch 3; e30
skill: zone=3; punch 3; e30
ult: punch 5; aha20 20; +res 20 all 3t; punch 10 if aha.faces>0; energy 12 fix if aha.faces>0; e5
elation: +vuln 16 foes 3f; joy 100 all b20; joy 20 x5; sp+1; e5
boon: joy (20+4*(aha.faces>0))*max(1,(100+el)/(100+who.el)) of who
always: +el 0.2*el all if zone>0; +el 30+min(200,max(0,spd-120)) self if spd>=120; +cd 60 self
on any-attack: do boon if bang>0; do boon if bang>0&who.usedsp
on turn: zone-1 if zone>0
use: skill! if zone==0, basic

# yukong 1207 help atk crit spd e=130
start: +spd 10 all 2t
tech1: bow=2
basic: atk 110 b10; atk 88 b10 if cd1==0; cd1=1-cd1
skill: bow=2; fresh=1; e30
ult: atk 410.4 b30; big=bow; bow=min(2,bow+1)
always: +atk 88 all if bow>0; +cr 29.4 all if big>0; +cd 70.2 all if big>0; +dmg 12 all on=imaginary; +dmg 30 self if bow>0
on any-turnend: energy 2 if bow>0; bow-1 if bow>0&fresh==0; fresh=0; big-1 if big>0
use: skill if bow==0, basic

# yunli 1221 lead atk crit e=240
cost: 120
tech1: +dmg 80 self now; atk 220/110 b20/10 as=ult,fua; atk 72 x6 b5 as=ult,fua
basic: atk 100 b10
skill: atk 120/60 b20/10
ult: +cd 100 self now; atk 220/110 b20/10 as=ult,fua; atk 72 x6 b5 as=ult,fua; +atk 30 self 1t; e15; par=1
fua: atk 120/60 b10/10; e10; +atk 30 self 1t
on hit: energy 24*frac; do fua max(0,1.6*frac-par); par=max(0,par-1.6*frac)
use: skill`;export{e as default};