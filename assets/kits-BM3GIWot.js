var e=`// Silver Palace's characters as plain facts, read by core/live.ts ("swaps"). The notation is explained in core/KITS.md.
// "@skill" is an attack from moves.json. Nobody has extra copies of a character. "s0.6" is when somebody else can take over while the attack finishes.
// An ordinary string of attacks is played in halves, so what it gives is multiplied with "scale".

# alf - lead res e=120
start: shells=6; slugs=0
basic: @basic; shells=min(6,shells+6*scale)
skill: +dmg 20 self 4s on=skill if shells>=5; @slide; shells-1; slugs=min(6,slugs+1)
charged: @charged; slugs=0
ult: @ult; slugs=6
ta: @ta; shells=6
counter: @counter; shells=min(6,shells+2)
exec: @exec
always: +bu 40 self
use: charged if slugs>=6, skill if shells>=1, ult if slugs==0, ta if shells==0, basic

# argos - help e=100
start: bubbles=6; tipsy=0
basic: @basic; bubbles=min(6,bubbles+6*scale)
skill: @skill; +vuln 5 all 50s on=glacies; bubbles=0; s0.8
skill2: @skill2; +vuln 10 all 50s on=glacies; bubbles=0; s0.4
ult: @ult; +amp 8 all 50s; bubbles=6; tipsy=10; s0.3
ta: @ta; bubbles=min(6,bubbles+3)
counter: @counter
exec: @exec
on tick: tipsy-1 if tipsy>0
use: ult if bubbles<6, skill2 if tipsy>0&bubbles>=6, skill if bubbles>=6, basic

# ashley - lead crit e=120
start: flame=80; heat=0; quench=0; ash=102
basic: @basic if quench==0; flame=min(80,flame+24*scale) if quench==0; @qbasic if quench>0; @qfour if quench>0; heat=min(120,heat+120*scale) if quench>0
skill: @skill; heat=min(120,heat+60); flame=0; s1
skill2: @qskill; ash=0; s1.1
charged: @heavy; heat=0; s0.9
ult: @ult; quench=12; s0.3
chariot: @chariot
ta: @ta; s0.8
counter: @counter; flame=min(80,flame+4)
exec: @exec
on tick: flame=min(80,flame+5); atk 13.51 as=ult if quench>0; ash=min(102,ash+12) if quench>0; do chariot if quench==1; quench-1 if quench>0
always: +atk 12 self if quench>0
hold: quench>0
use: ult, charged if quench>0&heat>=120, skill2 if quench>0&ash>=102, skill if flame>=76&quench==0, ta, basic

# bentham - lead res e=120
start: funds=80; assets=0; second=0
basic: @basic; funds=min(80,funds+20.7*scale); second=0
skill: @skill x0.42; funds-40; assets=min(6,assets+2); second=1; +atk 2 self 16s x3
skill2: @skill x0.58; funds-40; assets=min(6,assets+2); second=0; +atk 2 self 16s x3
charged: @charged; assets=0
ult: @ult; s0.4
ta: @ta; +atk 6 self 16s
counter: @counter; funds=min(80,funds+2)
exec: @exec
on tick: funds=min(80,funds+1)
always: +mult 40 all on=ring-glacies
use: charged if assets>=6, ult, ta, skill2 if second>0&funds>=40&assets<=4, skill if funds>=40&assets<=4, basic

# captain-kaboom - help breaker crit e=120
start: pressure=90; current=60
basic: @basic; pressure=min(90,pressure+60*scale)
skill: @skill; pressure=min(90,pressure+60); current=0; s1
charged: +be 12 self 8s; @charged; pressure=0; s1.6
ult: @ult; s0.9
ta: @ta; pressure=min(90,pressure+60)
counter: @counter; pressure=min(90,pressure+15)
exec: @exec
on tick: current=min(60,current+3)
on open/24: energy 20 self
use: charged if pressure>=90, ult, skill if current>=60, basic

# cordelia - help breaker crit e=120
start: speed=0; ridden=0
basic: @basic; atk 30 as=basic if speed>=40; speed=min(120,speed+40*scale)
skill: @ride; speed=min(120,speed+30); ridden=1
basic2: @special; @fourth; atk 25 as=basic if speed>=40; speed=min(120,speed+60); ridden=0
charged: @charged; speed-80; s1.5
ult: @ult; @fourth; speed=min(120,speed+90); ridden=0
ta: @ta
counter: @counter
exec: @exec
on tick: speed=max(0,speed-5) if front==0
on leave: ridden=0
on open/24: energy 20 self
use: charged if speed>=80, ult, basic2 if ridden>0, skill

# cynthia-ii - help e=100
start: sweet=100; fluff=0; amped=0
basic: @basic; sweet=min(100,sweet+62*scale)
charged: @charged; +vuln 15 all 40s; sweet=0; s0.7
skill: @jump; @boosted; +amp 12 all 50s; amped=50; s3.6
skill2: @boosted; +amp 12 all 50s; amped=50; fluff=0; s0.5
ult: @ult
ta: @ta; fluff=100
counter: @counter
exec: @exec
on tick: sweet=min(100,sweet+2.5); amped-1 if amped>0
use: charged if sweet>=100, ult, skill2 if fluff>=100, skill if amped<=4, basic

# detective - lead crit e=120
start: ammo=6; pull=0
basic: @basic; ammo=min(6,ammo+4*scale)
charged: @charged; ammo=min(6,ammo+2); pull=min(100,pull+15); s1.8
skill: @skill; @fifth; @skill3; ammo-1; pull=min(100,pull+60); s3.4
skill2: @hold; pull=0; +atk 6 self 10s x2; s0.9
ult: @ult
ta: @ta; ammo=6
counter: @counter; ammo=min(6,ammo+2)
exec: @exec
use: skill2 if pull>=100, ult, ta, charged if (pull>=85)+(ammo<2), skill, basic

# feys - stay2 help e=100
start: languor=120
basic: @basic; languor=min(120,languor+120*scale); energy 28*scale self
skill: @skill; @relief; shield; +atk 8 all 50s; languor=0; s3
ult: @ult; s0.9
ta: @ta; languor=120
counter: @counter; languor=min(120,languor+30)
exec: @exec
always: +er 30 all
use: skill if languor>=120, ult, basic

# firtho - stay2 help e=100
start: serum=18
basic: @basic; serum=min(18,serum+4.5*scale); energy 40*scale self
skill: @hold; heal; +atk 12 all 50s; serum=0
ult: @ult; s0.3
ta: @ta
counter: @counter; serum=min(18,serum+1.5)
exec: @exec
on tick: serum=min(18,serum+1)
always: +er 30 all
use: skill if serum>=18, ult, basic

# gratia - stay2 help e=100
start: memory=100
basic: @basic; memory=min(100,memory+40*scale); energy 40*scale self
skill: @skill; shield; memory=0; s0.6
ult: @ult; +amp 8 all 50s; s0.3
ta: @ta
counter: @counter
exec: @exec
on tick: memory=min(100,memory+5)
always: +er 45 all
use: ult, skill if memory>=100, basic

# grimm - help e=100
start: intel=60; films=0
basic: @basic; intel=min(60,intel+30*scale)
skill: @skill; @skill2; intel=0; films=3; +vuln 10 all 50s on=fulmen
charged: @charged; films=0; +dmg 40 self 15s on=fulmen
ult: @ult; +amp 8 all 50s; s0.6
ta: @ta; intel=60
counter: @counter; intel=min(60,intel+4)
exec: @exec
on tick: intel=min(60,intel+1)
on ally-ta: @focus if films>0; +dmg 5 who 20s on=fulmen if films>0; films-1 if films>0
use: ult, skill if intel>=60, basic

# gucia - help e=100
start: zeal=0; finds=0
basic: @basic; zeal=min(300,zeal+75*scale); finds=min(300,finds+150*scale)
skill: @skill; +vuln 10 all 50s on=alba; zeal=0; +atk 6 self 10s x2; s1.2
charged: @charged; finds=0; zeal=min(300,zeal+150)
ult: @ult; +vuln 10 all 50s on=alba; +amp 8 all 50s; s0.2
ta: @ta; zeal=min(300,zeal+150); finds=300; +atk 6 self 10s x2
counter: @counter; zeal=min(300,zeal+60)
exec: @exec
use: ult, skill if zeal>=300, charged if finds>=300, basic

# lorin - help breaker res e=120
start: smarts=60; instinct=0
basic: @basic; smarts=min(60,smarts+40*scale)
skill: @skill; smarts=0; instinct=min(2,instinct+1); +be 12 self 5s; s1
skill2: @wallop; instinct=0; s1
ult: @ult; instinct=min(2,instinct+1); s0.4
ta: @ta; smarts=60
counter: @counter; smarts=min(60,smarts+10)
exec: @exec
on tick: smarts=min(60,smarts+6)
on open/24: energy 20 self
always: +rpen 35 self
use: skill2 if instinct>=2, skill if smarts>=60, ult, basic

# morgane - help e=100
start: thoughts=150; torment=0
basic: @basic; torment=min(10,torment+8*scale)
skill: @skill; thoughts=max(0,thoughts-115); torment=10; s0.6
charged: @charged; @torment; torment=0; +rcr 18 all 50s
ult: @ult; +amp 12 all 50s; s0.5
ta: @ta; thoughts=min(150,thoughts+50)
counter: @counter; torment=min(10,torment+3)
exec: @exec
on tick: thoughts=min(150,thoughts+3)
use: ult, charged if torment>=10, skill if thoughts>=115, basic

# red-rose - help unreleased e=100
start: petals=0
basic: @basic; petals=min(6,petals+6*scale)
skill: @skill; @charged; @bloom x3; petals=0; +amp 20 all 50s; +dmg 6 all 50s on=ignis; s3
ult: @ult; @bloom x8; +cd 40+min(20,atk/100) all 50s; +dmg 10 all 50s on=ignis; s0.3
ta: @ta; petals=6
counter: @counter
exec: @exec
use: ult, skill if petals>=6, basic

# rex - lead res e=120
start: rage=120; volts=0; dual=0
basic: @basic; rage=min(120,rage+66*scale); dual=0
skill: @skill; rage-60; volts=min(3,volts+1); dual=1; +atk 6 self 16s x2
skill2: @skill2; rage-60; volts=min(3,volts+1); dual=0
skill3: @skill3; volts=0; dual=0
ult: @ult; rage=120; dual=0
ta: @ta; volts=min(3,volts+1); dual=0
counter: @counter; rage=min(120,rage+4); dual=0
exec: @exec; dual=0
on leave: dual=0
on tick: rage=min(120,rage+1)
always: +bu 40.8 self
use: skill3 if volts>=3, ult if rage<=60, ta, skill2 if dual>0&rage>=60, skill if rage>=60, basic

# skink - help e=100
start: darts=6
basic: @basic; darts=min(6,darts+4*scale)
skill: @hold; darts=0; +amp 8 all 50s; s0.6
ult: @ult; +dmg 15 all 50s on=radiatio; s0.9
ta: @ta; darts=min(6,darts+2)
counter: @counter; darts=min(6,darts+2)
exec: @exec
use: ult, skill if darts>=6, basic

# susan - help e=100
start: single=6; lines=0; joint=0; amped=0
basic: @basic
skill: @skill; single=0; lines=min(2,lines+1); s0.6
skill2: @hold; lines=0; joint=1
charged: @charged; joint=0; +dmg 12 self 5s; s0.7
ult: @ult; +dmg 15 all 50s on=gravitas; +dmg 12 self 5s; s0.8
ta: @ta; lines=min(2,lines+1); +amp 8 all 50s; amped=50; +dmg 12 self 5s; s0.6
counter: @counter
exec: @exec
on tick: single=min(6,single+1); amped-1 if amped>0
use: ult, ta if amped<=5, charged if joint>=1, skill2 if lines>=2, skill if single>=6, basic

# tinsley - lead breaker res crit e=120
start: rounds=0; gaze=0
basic: @charged; rounds=min(3,rounds+3*scale)
skill: +be 12 self 20s; @slash; @shot x3; @heavy; rounds=0; gaze=min(12,gaze+12); s4.6
ult: @ult; @gaze x(gaze); gaze=0; s0.9
ta: @ta; rounds=min(3,rounds+1)
counter: @counter; rounds=min(3,rounds+1)
exec: @exec
on open/24: energy 20 self
always: +rpen 35 self
use: ult if gaze>=9, skill if rounds>=3, ta, basic
`;export{e as default};