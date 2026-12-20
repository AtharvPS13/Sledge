import './actions.mjs'

// Metres along the snow ribbon, metres right of its centre and metres above it.
// No wall clock, document, account or storage in the simulation.
const dt = 1 / 120
const clamp = (x, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, x))
const { abs, sin, cos, PI, floor, min, max } = Math
const mix = (a, b, f) => a + (b - a) * f
function random(seed) {
  return () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296
}
const riders = ['Santa', 'Workshop elf', 'Reindeer']
const hints = [
  'Steady turns and a longer boost.',
  'Quick turns and a shorter boost.',
  'Jump higher and stay aloft longer.',
]
const finishTime = 51
export function engine(time) {
  // Cruise, slow for the viaduct, open the throttle in the tunnel, brake at the station.
  if (time < 24) return time * 8.9
  if (time < 32) return 213.6 + (time - 24) * 7.15
  if (time < 40) return 270.8 + (time - 32) * 9.2
  return 344.4 + ((time - 40) * (404 - 344.4)) / (finishTime - 40)
}
const rail = (d) => 7.6 - 4.35 * clamp((d - 178) / 9) * clamp((285 - d) / 25) - 1.35 * clamp((d - 292) / 24)
const deck = (d) => 1.1 * clamp((d - 150) / 32) * clamp((310 - d) / 40)
const roof = (d) => deck(d) + 3.1
const lip = (d, x) => (x > 1.35 && d <= 182 ? clamp((d - 169) / 13) * 1.85 : 0)
const ice = (d) => d > 111 && d < 148
const split = (d) => d > 182 && d < 270
// The brass bells hang above the star line. A blue kicker sends you up
// automatically, leaving both thumbs free to steer or time a spin.
const bells = [
  { d: 24, x: -1.45 },
  { d: 75, x: 1.9 },
  { d: 132, x: -2 },
  { d: 369, x: -1.8 },
]
const onKicker = (g) => g.grounded && bells.find((b) => b.d - g.d > 5 && b.d - g.d <= 9 && abs(g.x - b.x) < 1.36)
const canSpin = (g) => g.flight && !g.spin && g.vy > -3
function spin(g) {
  g.spin = 0.001
  g.direction = g.vx < 0 ? -1 : 1
}
const cracks = [
  { d: 116, x: 1.4, width: 2.45 },
  { d: 212, x: 1.6, width: 2.15 },
  { d: 296, x: -1.45, width: 2.1 },
]
const onCar = (d, x, t) => {
  const offset = engine(t) - d
  return offset > 5 && offset < 48 && abs(x - rail(d)) < 1.57
}
export function race(seed, rider = 0) {
  const roll = random(seed)
  const stars = [14, 24, 34, 65, 75, 85, 122, 132, 142, 204, 219, 234, 285, 298, 311, 356, 369, 382].map(
    (d, i) => ({ d, x: [0, -0.7, -1, 1, 1.8, 2, -1, -1.8, -2, -1, -1, -1, 2, 1, 0, -1.8, -1, 0][i] }),
  )
  const obstacles = [52, 95, 155, 228, 275, 328, 349, 394].map((d, i) => ({
    d: d + floor(roll() * 5),
    x: i === 3 ? -2.7 : [0, -2.5, 2.5][floor(roll() * 3)],
    kind: ['log', 'gate', 'branch', 'bank', 'log', 'sack', 'branch', 'bank'][i],
    width: [1.7, 2.2, 1.6, 1, 1.7, 1.25, 1.6, 1.4][i],
  }))
  return {
    seed,
    rider,
    stars,
    obstacles,
    wildlife: [40, 130, 308].map((d) => ({ z: d + roll() * 25, verge: -5.7 - roll() * 1.2 })),
    t: 0,
    d: 0,
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    speed: 0,
    lives: 3,
    score: 0,
    bank: 0,
    boost: 0,
    grace: 0,
    buffer: 0,
    guard: 0,
    surge: 0,
    carve: 0,
    bells: 0,
    letter: false,
    spins: 0,
    armed: null,
    rotation: 0,
    spin: 0,
    chain: 0,
    style: 0,
    flight: null,
    rampSpun: false,
    shield: false,
    grounded: true,
    riding: false,
    route: '',
    note: '',
    until: 0,
    done: false,
  }
}

function notify(g, note, seconds = 0.9) {
  g.note = note
  g.until = g.t + seconds
}
function damage(g) {
  if (g.guard > 0) return
  g.chain = 0
  if (g.shield) {
    g.shield = false
    notify(g, 'Seal broken')
  } else {
    g.lives--
    g.speed *= 0.37
    g.boost = 0
    notify(g, 'Ouch!  −1 ♥')
  }
  g.guard = 1.5
}
function collect(g, star) {
  star.caught = true
  g.spark = g.t + 0.33
  if (++g.score % 3 === 0 && g.bank < 2) {
    g.bank++
    notify(g, 'North Star ready')
  }
}
function step(g, input) {
  const { d, x, y, rider, grounded } = g
  const turn = input.turn || 0
  g.t += dt
  for (const key of ['boost', 'buffer', 'grace', 'guard', 'surge']) g[key] = max(0, g[key] - dt)
  if (input.jump) {
    // Accept one tap anywhere on the blue paint or during the climb.
    const strip = onKicker(g)
    if (strip) g.armed = strip
    else if (canSpin(g)) spin(g)
    else if (!g.flight) g.buffer = 0.17
  }
  if (input.boost && g.bank && !g.boost) {
    g.bank--
    g.boost = [2.35, 1.8, 2][rider]
    notify(g, 'North Star!')
  }
  input.jump = input.boost = false
  const ramp = d >= 173 && d <= 182.9 && x > 1.35
  if (g.buffer && (grounded || g.grace)) {
    g.vy = (ramp ? 12.6 : 7.35) + (rider === 2 ? 1.7 : 0)
    g.buffer = g.grace = 0
    g.grounded = false
    // An early jump can land back on the red ramp. Keep the second launch,
    // but each ramp can award only one spin.
    g.flight = ramp && !g.rampSpun ? 'ramp' : null
    if (g.riding) g.route = 'Express'
    g.riding = false
  }
  const powder = abs(x) > 4.2 && grounded && !g.riding
  const grip = grounded ? (ice(d) ? 2.25 : rider === 1 ? 16 : 10) : 5.5
  g.vx += ((rider === 1 ? 7.3 : 6.1) * turn - g.vx) * grip * dt
  if (turn && !powder && grounded) g.carve += dt
  else {
    if (!turn && g.carve > 0.27 && !powder && grounded) g.surge = 0.55
    g.carve = 0
  }
  const target = (powder ? 5.4 : 8.1) + (g.boost ? 3.45 : 0) + (g.surge ? 0.8 : 0)
  g.speed += (target - g.speed) * dt * (grounded ? 2.4 : 0.38)
  g.d = min(404, d + g.speed * dt)
  g.x = clamp(x + g.vx * dt, -5, 5)
  const crossing = (z) => (z - d) / (g.d - d)
  for (const bell of bells) {
    const launch = bell.d - 5
    if (d >= launch || launch > g.d) continue
    if (g.grounded && abs(mix(x, g.x, crossing(launch)) - bell.x) < 1.36) {
      g.flight = 'kicker'
      g.grounded = false
      g.vy = rider === 2 ? 13.5 : 12.2
      if (g.armed === bell) spin(g)
    }
    g.armed = null
  }
  if (g.spin) g.spin = min(1, g.spin + dt * 2.8)
  const height = roof(g.d)
  const over = onCar(g.d, g.x, g.t) && split(g.d)
  if (g.riding && (!over || g.d >= 262)) {
    g.grounded = g.riding = false
    g.grace = 0.1
    if (g.d >= 262) damage(g)
  }
  if (!g.riding && g.grounded && y > lip(g.d, g.x) + 0.1) {
    g.grounded = false
    g.grace = 0.12
  }
  if (!g.grounded) {
    g.vy -= 22 * dt
    g.y += g.vy * dt
    if (over && y >= roof(d) && g.y <= height && g.vy < 0) {
      g.riding = g.grounded = true
      g.route = 'Roof'
      notify(g, 'Aboard the Express')
    } else if (g.y <= lip(g.d, g.x) && g.vy <= 0) {
      g.grounded = true
    }
  }
  if (g.grounded) {
    if (g.flight) {
      if (g.spin === 1) {
        if (g.flight === 'ramp') g.rampSpun = true
        g.spins++
        g.style += 150 * max(1, g.chain)
        g.surge = 1.45
        g.spark = g.t + 0.36
        notify(g, g.riding ? 'Roof spin!  ·  360°' : '360°  ·  Landing boost')
      }
      if (g.spin) g.rotation += g.direction
      g.spin = 0
      g.flight = null
    }
    g.y = g.riding ? height : lip(g.d, g.x)
    g.vy = 0
  }
  if (split(g.d) && g.y < height - 0.15 && !g.riding && g.vy <= 0) {
    // The bank catches a miss and guides it clear of the viaduct piers.
    if (!g.route && g.x > 1) {
      g.route = 'Chute'
      notify(g, 'Snow chute')
    }
    g.x = min(g.x, rail(g.d) - 2.65)
    if (!g.route && g.d > 197) g.route = 'Arches'
  }

  // Sweep the travel segment through each gate at its exact course coordinate.
  for (const bell of bells)
    if (d < bell.d && bell.d <= g.d) {
      const f = crossing(bell.d)
      if (abs(mix(x, g.x, f) - bell.x) < 1.46 && mix(y, g.y, f) > 1.9) {
        g.bells++
        g.style += 250 * ++g.chain
        g.spark = g.t + 0.4
        notify(g, g.bells === 4 ? 'All four bells!' : 'Bell ' + g.bells + '  ·  ×' + g.chain)
      } else g.chain = 0
    }
  // The letter flies across both routes. Jump from the matching surface,
  // including the carriage below you, to snatch it at the same course mark.
  if (d < 222 && g.d >= 222) {
    const f = crossing(222)
    const at = mix(x, g.x, f),
      above = mix(y, g.y, f)
    const high = above > roof(222)
    if (abs(at - (high ? rail(222) : -1.45)) < 1.5 && above - (high ? roof(222) : 0) > 0.58) {
      g.letter = true
      g.style += 500
      g.spark = g.t + 0.55
      notify(g, 'Mira’s letter  ·  +500', 1.3)
    }
  }
  for (const gap of cracks)
    if (d < gap.d && gap.d <= g.d) {
      const f = crossing(gap.d)
      if (abs(mix(x, g.x, f) - gap.x) < gap.width && mix(y, g.y, f) < 0.35) {
        damage(g)
        // Bounce out of the broken ice. A shield still prevents the hit.
        g.grounded = false
        g.vy = 5
      }
    }
  for (const star of g.stars)
    if (!star.caught && d < star.d && star.d <= g.d) {
      const f = crossing(star.d)
      const at = mix(x, g.x, f)
      // Jumping for the letter leaves the roof before the 219 m star.
      const overCar = split(star.d) && mix(y, g.y, f) >= roof(star.d) && onCar(star.d, at, g.t - dt * (1 - f))
      if (abs(at - star.x) < 1.28 || overCar) collect(g, star)
    }
  if (d < 78 && g.d >= 78 && abs(g.x - 1.8) < 1.6) {
    g.shield = true
    notify(g, 'Wax seal · one free hit')
  }
  for (const o of g.obstacles)
    if (d < o.d && g.d >= o.d) {
      const f = crossing(o.d)
      if (abs(mix(x, g.x, f) - o.x) < o.width && mix(y, g.y, f) < 1) damage(g)
    }
  g.done = g.lives === 0 || g.d === 404
}

// Never consume an edge-triggered input on a stale animation timestamp.
export function advance(g, input, elapsed) {
  if (elapsed <= 0) return
  g.remainder = (g.remainder || 0) + min(elapsed, 0.15)
  while (!g.done && g.remainder >= dt) {
    step(g, input)
    g.remainder -= dt
  }
}
// Palette and packed slice runs for bodies, sack, scarf, hooves and wings.
const palette = [
  0x171938, 0x6e2033, 0xc51d32, 0xff3b36, 0xff7361, 0xfff5d5, 0xc1dbed, 0xffbc83, 0xe4784d, 0x93512a, 0x4d2630,
  0xe79537, 0xffd24e, 0xfff098, 0x193773, 0x386dba, 0x94c6ff, 0x51518d, 0x433267, 0x8c50ae, 0x48dfea, 0x075258,
  0x009577, 0x62df8f, 0x34203b, 0xfffff5, 0x93b4db, 0xff9a40, 0x741942, 0x074367, 0xf18375, 0x773944, 0x2bbdb7,
  0xbdf8ff,
]
const stacks = [
  'A0:21L1M0:21L1A1:2111A1;21L;M1:2111M1;21L;A2:223;A2?2132A2O2132A2T224<M2:223;M2?2132M2O2132M2T224<@3=@1G1@4<A1H<A4:312;A4W223<M4:312;M4W223<?5?212=?5G212=?5O212=@5<A11<@5=7122@5A7162@5I7162@5Q7132A5:2213A5;321;A5?6122A5G6122A5O6122C5:121;G5=31H<J5=6122J5?51E2M5:2213M5;321;O5:121;O5?212=O5A1262O5G212=O5I1262O5O212=O5Q1132P5=112<P5A116<P5I116<P5Q113<@6=21F2A6X212=C6I5172C6P5160G6<31=<H6I11<<I6I6172I6P5160M6X212=N6=2142N6A1182N6P2132O6G1122O6O1112@7=2122@7?21C=@7R2112B7C=1;2C7N5412C7O5325C7Q525HI7N5412I7O5325I7Q525HN7=2122N7?214=N7N214=N7R2112O7C11;=@8Q231:@8R231;A8B>2<5N8Q231:N8R231;C9Q514>C9U521HI9Q514>I9U521HB:C=1;2C:O5112C:P414?C:T511HG:P1112G:Q113HI:O5112I:P414?I:T511HM:P1112M:Q113H>;O414>A;B>2<0F;N111<G;N324IN;O414>><O413>><R331>A<R?11<E<N2345J<N2345N<O413>P<R231>>=L4235>=O421>>=P322>?=G5453A=P223?B=C=442B=L2413B=M<212C=N2146D=G9462D=R232IG=N3245J=R232IL=N1146M=G5453M=L1413M=P213?N=L4235N=O421>O=P322>O=R121>C>N2426C>P2225C>R1215F>R4215L>N1426L>P2235N>P113?>?L4215>?M3225>?O312>>?Q112>??Q312@A?M3316A?N2136D?M9212E?N7326E?P7125M?M3336N?L4215N?P2116N?Q112>O?Q312@P?M2225P?O212>>@O3115A@N2226A@P1216B@P324IE@P7115E@Q1125F@Q413:J@Q2125L@P324IO@P1216P@O2115?AG2153?AL1113@AL3315@AM1335AAC?197CAL;417CAT521IDAM9417EAP324IHAP1115HAQ113:IAP325ILAT221INAL3315PAG2153PAM1335QAL1113@BA@376@BH3346ABM2235BBP121NCBH;347CBM1227CBO221NCBP214IDBN:217EBO7217HBP1117LBO221NLBP214IMBM1317NBH3346NBM2235NBP121NPBB1366CCP211NECP1117FCP4148JCP2117LCP211N@DL2125@DN1115ADN7140ADR1110BDL1126BDR552MCDM1117GDR1110GDS3117HDN1127HDP1128HDR1117IDN7140IDR1110JDR552MNDL2125ODR1110PDL1126?EBB370?EI334<?EMB320@EA1516AE@532>AEO7420AEQ751<AER151<BEI=340CET111@FE@531;FEA:31>GER151<HEO1127IEO7420IEQ751<IER151<KE@531>KET111@OEI334<OER151<BFT211?DFT111IEFT211?GF?311<HFO1317HFP123<JFT211?LFT111IMFT211?BGT321DEGT121QFGT121DJGT321DMGT121QNGT121D@HBA266@HH3246@HL2125@HN1115AHA?216AHN7110BHL1226CHH;167HHN1117HHP1217IHN7110NH:4345NHH3246NHL2125PHL1226?I@B116?IA11?6@IL2146AIP7110BIN?126BIR511<BIS411=CIH;166IIP7110JIR511<JIS411=MI:1445NI94215NI>4415NIL2126PIA1116RI:1445?J@1216?JAC1?I@J?@22I@JP>11INJP3222PJ@1216?KAC1>I?KO=11I@KP<11ILKO321FLKP222FNK9434INK=4315NKR2113OKO311I@LAA1>2@LO<212ML>1413NLP412FOLO321F@MA12>2AMA?2>3KM=2442LMO3212MM;1333MM?4522NM>3313OMP312FPMA12>2@NO2112BNO3114ENO7112NN;3233ONO2112AOA?1=3AON1113BON5114GON9113CPB51;3HP?3262HPE8183KPA6242MP=4122EQA3193HQE8153KQ?2122',
  '?69>1:9>79@6:;@782919J782919?88161;B88411;F881515G88311;L88141;B98311;E981315G981315H98211;B:8221;D:81115H:81115I:8121;@;7221=D;8111;H;8111;J;7221=B<8411<G<8311<L<8111<>=9@2;KB=8811;L=8111;>?821<:@?9>1;:B?8811:L?8211:>@8;11<>@9411<>@:21:<@@:276?@@@214<B@9288=B@A<13<D@9311<D@:276?D@@:11<F@:116<G@9256FG@?211<I@82683K@8311<K@9256FK@?311<M@9116<GC?221FKC?321FMC9126F@E@221?DE@321?FE:126?GE;2223KE;3123KF;2123@G<222=DG<312=DH<212=',
  'C0:;14;C0R;14;A1=22FEC1:134;C1R;33;C1U131;D19932<D1;:32;D1=931;D1U932<M1:131;M1=22EEM1U131;N1R121E@3=31G;C3>=1D;M3=311;N3R212;?4HB132@4<A1<<@4KA19<?5?212=?5G212=?5IB122?5O212=@5<711<@5=712K@5A716K@5K714K@5Q713KA5?612KA5G611KA5H>112A5O612KG5<32<2G5K31:2J5<711<J5=612KJ5?519KJ5K614KJ5O515KO5?212=O5A116KO5G212=O5O212=O5Q113KP5=112<P5A116<P5K114<P5Q113<?6H1132@6=21FFB6H<112B6I1122C6I517>C6P5160H6I11<2I6I517>I6P5160N6=21FFP6H1132@7=212F@7?21C=@7R211FB7C=1;FC7N541>C7O5325C7Q525HI7N541>I7O5325I7Q525HN7=212FN7?214=N7N214=N7R211FO7C11;=A8B>2<5C9Q514>C9U521HI9Q514>I9U521HB:C=1;FC:O511>C:P414?C:T511HG:P111>G:Q113HI:O511>I:P414?I:T511HM:P111>M:Q113H>;O4243A;B>2<0F;N421<N;O4243>=L4335>=O4313>=P3233?=GC35FA=P2232B=C=34FB=L<32FM=P2232N=L4335N=O4313O=P3233>?P4113>?Q1123??Q3124N?P4113N?Q1123O?Q3124>@L2145?@G125F@@B@1>2P@G215FP@L2145?AL111F@ABA1?3QAG116F@BA@319@BB@1>2BBP321NEBP7117FBQ411:GBR2115LBP321NPBB11<9>CK222<@CBA269@CH3149@CL213;ACO1117BCL1229BCN<117BCO311NCCH;267ECO7117ECP1117FCP4148JCP2117LCO311NNCH3139NCK2119NCL213;OCO1117PCK252<PCM1219=DH4137=DK1417@DK1117@DL212;@DN111;ADH2149ADN7140ADR1110BDR552MGDR1110GDS3117HDN1127HDP1128HDR1117IDN7140IDR1110JDR552MNDH1149NDL212;ODH4137ODK1117ODR1110RDK1417=EH2337=EL211N>EK1317?EBB370?EI334<?EMB320@EA1419AE@532>AEO7420AEQ751<AER151<BEI=340CET111@FE@531;FEA:31>GER151<HEO1127IEO7420IEQ751<IER151<KE@531>KET111@OEI332<OEK132<OER151<QEH2317REI1427REL111N<FH1337BFT211?DFT111IEFT211?GF?311<HFO1317HFP123<JFT211?LFT111IMFT211?SFH1337BGT321PEGT121QFGT121PJGT321PMGT121QNGT121P=HH1137@HBA169@HH3149@HL212;@HN111;AHA?119AHN7110BHL1129CHH;167HHN1117HHP1217IHN7110NHH3149NHL212;PHL1129RHH1117?I@B1@EAIP7110BIR511<BIS411=IIP7110JIR511<JIS411=?J@121E?JAC2?G@J?@22G@JP@21GPJ@121E@LA@1?<AMA>1>FANA<1<FBOA:1:FCO;353<DO:121:BP;133<BPA818FCP:131<CP>331<EP:131<FP;133<CQA616FDQ:121<BR>124ECR?316EFRA114EBS<112ECS>314EDSB211E',
  'J?85222J?:5223J?<5225J?>5353J@11223J@35212J@45223J@65225K@21212L@11223M@21212N@11223JA=5113',
  'F7C5119F7D55:;D8D24:;E8A1719E8B742;E8N742;F8A541;F8P541;K8A1719K8D24:;D9A1639D9N1519E9?7219E9@2619E9P1519G9@321;G9Q321;J9@2619K9P1519L9A1539L9N1519C:C14:9F:>5119F:Q1419J:Q1419M:C13:9E;?2119F;>1119F;S443<G;<3745G;@3119G;Q3319G;V2110J;>1129K;?1119B<B111:B<H111:B<M111:D<?3215D<D22:9E<B7429E<N7229F<<1635F<A5319F<D519;F<M4219F<P5219G<;3615G<@3315J<<1345J<M111;K<?1215K<D22:9N<B111:N<H111:N<M111:A=A222<A=G222<A=L222<E=Q1129F=;1515F=D5199F=R5119J=M1119M=A222<M=C1149M=G222<M=I1139M=L222<B>@2112B>C2242B>I2232C>A1122C>G1422C>L:372C>S3312D>D8269D>J:322E>?1119F>?1415J>S4312K>?1119L>@2112L>A1192M>C1442M>I1412M>N1152A?M223<B?@1132B?G1122C?@132<C?B1312D??2622D?A931<D?B1129F?@6612F?S4212J?<1135J??2612L?@131<L?B2212L?C1272M?@1122M?G1322M?L1312M?M213<M?P1232C@C9142C@I9112C@J1222D@B8112D@G8122M@A1212M@M1222M@O211<N@M112<CAC1142CAI1112CAL1132CAO:139DAB92<>DAN9112DAR8119EAS6119EAT6635EAW1425FAW413:JAW1425MAB1112MAJ1122CB=:122CB?1322CBM1259DBA911>DBN9119DBO1149DBT1455EBO794;EBS6415EBY6215FB?4312FBW4225KBS1:1;KBT1455LB?1322LBO1139CC64222CC=4222CCU1235DCL8219DCM982;DCO185;ECG711=ECK6319GC6322;GC8337<GCF311=GCH311=HCE111=HCI111=JC63222JC=3222LCO166;LCU1235CD84225CD:4233CDM1219CDN147;EDY1115FDW4115FDX4433JD83225JD:3233JDY1115MDN147;BEO135;BEV211NDEL1219EEL741;EEW1215EEX1233FEW4213FE[4113GE6312<JEW1215JEX1233LEU111;LEV211NNEO135;CFU2220DFT131;EFS661;FF[1113GF[3114KFT131;KFU2220EGT623;?HO5339BHR212;CHN121;CHT111;CHU2110CHV1110DHV1115DHW111IKHU2110KHV1110LHV1115LHW111IMHN121;MHO5339MHR212;MHT111;?IR321NCIR112;CIT312:FIT522;KIT312:LIO125;MIR112;OIR321N>JO1239DJT212;KJT212;RJO1239?KO2139CKO252:EKO614;KKO252:KKQ112;PKO2139>NO522:MNO622:=PO222:APO212:MPO212:QPO222:@QO232;BQO122:MQO122:NQO232;=RO222=QRO222=',
  'C0A435:I0A435:D2@3119J2@3119D3@3245J3@3245D5@3549J5@3549',
  'C0M435:I0M435:D2L3119J2L3119D3L3245J3L3245D5L3549J5L3549',
  'C6I;11BC6J517BC6Q111BD6Q3530E6D615BG6Q111BI6J517BI6Q111BJ6Q3530M6Q111BB7C=29<C7B;21<C7L;21<C7M533BC7P131BC7Q1330D7P3310D7T3310G7P131BG7Q1330I7M533BI7P131BI7Q1330J7P3310J7T3310M7P131BM7Q1330A9D>16BB9C<11BB9J<11BC9B:11BC9K;12BE9A611B@:O2422A:A>1<0F:M421<N:O2422?;M441<?;N141<?;O1222@;G246C@;N2212@;Q2212A;A>160B;G<160B;N141<B;O1222M;M441<M;N141<M;O1222N;G246CN;N2212N;Q2212P;N141<P;O1222?<G136C@<F231CA<D>32BB<C<31BB<F<31BB<G136CC<B:31BC<G:35BE<A631BE<L631BM<G136CN<F231CP<G136C@=N221<N=N221<@?G116CA?A?3>3ABD>549ABH154@BBC<519BBH<119BBI115@CBB:519CBI:519CBJ215@EBA6519EBJ6519EBK:51@EBL912@EBN231@EBO121@FBO4328GBN2318GBQ2318IBN411@JBO121@KBJ451@MBI251@NBH151@?CH233@BCH135@BCM2124CCH:419CCJ243@DCM821@DCN121@ECL941@ICN321@LCM2124MCH131@OCH233@BDM211@CDN111@DDO2120JDO2120LDM211@LDN111@>EH133@AEM>220AEO2210CEO422<GEO2210IEO422<MEO2210QEH133@?FH123@BFH1119BFI114@EFQ1115KFQ1115MFH1119PFH123@@GA@3?<AJB>1>CBKB<1<CJK=353<DLB:1:CIL=133<JL<331<JL@331<ML=133<EMB418CIM@125BIME415CJMA324BGNB216BINE413BHOB414B',
  'J>54242J?94213J?:422<J?<4263J@84113',
  'D3J325<J3J325<D4H232;J4H232;D5J222;J5J222;F6E5330F6H4120F6J4745D7H8825D7J2665E7C7120E7E1:30F7N6625J7J2645K7E1:30D8C1850E8762>AK8B1830L8C11;0C9E1650C9J1445F9E5920F9G4415F9P4415J9G1910L9C1770L9J1445M9E1670E:B6630F:A5510C=J1920D=J8115D=K1155E=K6;50F=G4510K=K1155L=J1940D>J8910D>K1360E>P7310K>K1950C?L1750D?H8120D?Q827;L?N1230B@K1550D@I8610E@C7120E@H7110M@K1550DAK1650DAP928<EAH6410LAN1520DCP9310DCQ3316DCR2220FCR1316GCQ3220JCQ3316JCR2220LCR1316DER2116GEQ3110JER2116DFP8110',
  '<<C11:A=<C33;5@<C43:A5=B8280<=J123A',
  'L<C53:AQ<C31;5Q=C22;5S=B8280S=J1245',
]

// One interleaved mesh per reusable model or stretch of track. Positions in
// course space keep depth continuous between the moving cars and the snow.
const vertex = `
attribute vec3 p;
attribute vec4 ink;
uniform vec4 cam, pose, angles, light, curve;
uniform vec3 fog;
uniform float aspect, lens, layer, clock;
uniform vec4 windowView;
uniform vec3 chase;
varying vec4 tint;
void main() {
  float night = light.x, sunset = light.y;
  vec3 color = ink.rgb;
  if (layer > 0.) {
    vec2 xy = p.xy;
    if (ink.w < 0.) {
      float h = clamp((xy.y-.28)*1.45,0.,1.);
      color = mix(fog, mix(vec3(.026,.38,.73),vec3(.39,.14,.46),sunset), h);
      color = mix(color, mix(fog, vec3(.016,.031,.16),h),night);
    } else {
      if (p.z < 0.) {
        float f=fract(clock*(.21-p.z*.009)+p.z*.37);
        xy+=vec2(.82,-.83)*f;
        if (-p.z>layer) xy.y=3.;
      } else xy.x += curve.w * p.z;
      if (ink.w >= 4. && p.z > 0.) {
        xy.y += sin(xy.x * 9. + clock*.48) * .057;
        color *= .94+.28*sin(xy.x*62.+clock*.73);
      }
      if (ink.w == 2.) color = mix(mix(color,vec3(1.,.65,.39),sunset),vec3(.84,.96,1.),night);
      else if (ink.w == 1.) color *= mix(vec3(1.),vec3(1.,.62,.64),sunset);
      else if (ink.w == 3.) color = mix(color,vec3(.77,.86,1.),night);
      else if (ink.w<4.) color *= mix(vec3(1.),vec3(.37,.45,.79),night);
    }
    gl_Position=vec4(xy.x/aspect,xy.y-xy.x*chase.y-chase.x*.55,0.999,1.);
    tint=vec4(color, ink.w>3. ? (ink.w-4.)*night : ink.w==1. ? .14 : 1.);
    return;
  }
  vec3 v = p * pose.w;
  v.yz = mat2(angles.z,angles.w,-angles.w,angles.z)*v.yz;
  v.x += angles.y * v.y;
  v.xz = mat2(cos(angles.x),-sin(angles.x),sin(angles.x),cos(angles.x))*v.xz;
  v += pose.xyz;
  float d=v.z, z=d-cam.z;
  float bend=5.2*sin(d*.049)+2.6*sin(d*.095);
  float bank=.083*sin(.094*d);
  float hill=3.7*sin(d*.069)+1.16*sin(d*.135);
  float x=v.x-cam.x+bend-curve.x-curve.y*z;
  float y=v.y+hill-curve.z+bank*v.x-cam.y;
  float depth=z+cam.w;
  if (windowView.z > 0.) {
    vec2 ray = vec2(x-windowView.x,z-windowView.y);
    depth=dot(ray,windowView.zw*vec2(-1.,1.));
    x=dot(ray,windowView.wz);
  }
  y-=chase.x*z+chase.y*x;
  gl_Position=vec4(x*lens/aspect,y*lens+depth*chase.z,depth*1.006-.40,depth);
  float glow=clamp(ink.w,0.,1.);
  color *= mix(vec3(1.),vec3(1.,.80,.73),sunset*(1.-glow));
  color *= mix(vec3(1.),vec3(.37,.51,.87),night*(1.-glow));
  if(ink.w<0.) {
    float glint=sin(d*1.4+v.x*2.1);
    color+=vec3(.045,.03,.0)*glint;
    if(d>111. && d<148.) color+=vec3(.06,.13,.15)*max(0.,sin(v.x*.83+clock*.9+d*.6));
    float band=abs(fract((light.z-d)/1.55)-.5);
    float lit=smoothstep(.13,.36,band)*smoothstep(-3.,2.,v.x)
      *step(d,light.z-5.)*step(light.z-48.,d);
    color+=lit*vec3(.64,.34,.06)*(.25+.75*night);
  }
  float rim = clamp((v.x-2.)*.22,0.,1.) * step(d,light.z) * step(light.z-48.,d);
  color += vec3(.24,.095,.016)*night*rim*(1.-glow);
  color=mix(color,fog,smoothstep(11.,light.w,depth)*(.96-glow*.27));
  tint=vec4(color,ink.w>1.?ink.w-1.:1.);
}`
const fragment = `
precision mediump float;
varying vec4 tint;
void main(){ gl_FragColor=tint; }`

function renderer(canvas, display) {
  const gl = canvas.getContext('webgl', { alpha: false, antialias: false, powerPreference: 'low-power' })
  if (!gl) return
  const buffers = []
  const program = gl.createProgram()
  function close() {
    for (const buffer of buffers) gl.deleteBuffer(buffer)
    gl.deleteProgram(program)
    gl.getExtension('WEBGL_lose_context')?.loseContext()
  }
  for (const [type, source] of [
    [gl.VERTEX_SHADER, vertex],
    [gl.FRAGMENT_SHADER, fragment],
  ]) {
    const shader = gl.createShader(type)
    gl.shaderSource(shader, source)
    gl.compileShader(shader)
    gl.attachShader(program, shader)
    gl.deleteShader(shader)
  }
  gl.linkProgram(program)
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    close()
    return
  }
  gl.useProgram(program)
  const u = {}
  for (const name of [
    'clock',
    'windowView',
    'chase',
    'cam',
    'pose',
    'angles',
    'light',
    'curve',
    'fog',
    'lens',
    'aspect',
    'layer',
  ])
    u[name] = gl.getUniformLocation(program, name)
  const pos = gl.getAttribLocation(program, 'p'),
    ink = gl.getAttribLocation(program, 'ink')
  gl.enableVertexAttribArray(pos)
  gl.enableVertexAttribArray(ink)
  gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA)
  gl.depthFunc(gl.LEQUAL)

  let mesh = []
  function point(a, c, k = 1, effect = 0) {
    mesh.push(...a, ((c >> 16) * k) / 255, (((c >> 8) & 255) * k) / 255, ((c & 255) * k) / 255, effect)
  }
  function tri(a, b, c, color, k, effect) {
    point(a, color, k, effect)
    point(b, color, k, effect)
    point(c, color, k, effect)
  }
  function quad(a, b, c, d, color, k, effect) {
    tri(a, b, c, color, k, effect)
    tri(a, c, d, color, k, effect)
  }
  function box(x, y, z, w, h, l, c, effect, bottom = false) {
    const a = x - w / 2,
      b = x + w / 2,
      f = z - l / 2,
      r = z + l / 2,
      t = y + h
    quad([a, y, f], [b, y, f], [b, t, f], [a, t, f], c, 0.88, effect)
    quad([a, y, f], [a, y, r], [a, t, r], [a, t, f], c, 0.73, effect)
    quad([b, y, f], [b, y, r], [b, t, r], [b, t, f], c, 0.98, effect)
    quad([a, t, f], [a, t, r], [b, t, r], [b, t, f], c, 1.12, effect)
    if (bottom) {
      quad([a, y, r], [b, y, r], [b, t, r], [a, t, r], c, 0.81, effect)
      quad([a, y, f], [a, y, r], [b, y, r], [b, y, f], c, 0.6, effect)
    }
  }
  function floorPatch(x, z, w, l, y, color, effect) {
    quad([x - w, y, z - l], [x + w, y, z - l], [x + w, y, z + l], [x - w, y, z + l], color, 1, effect)
  }
  function cone(x, y, z, r, h, c, n = 6, tip = 0, effect = 0) {
    const at = (i, r, y) => [x + r * cos((i * 2 * PI) / n), y, z + r * sin((i * 2 * PI) / n)]
    for (let i = 0; i < n; i++)
      quad(
        at(i, r, y),
        at(i + 1, r, y),
        at(i + 1, tip, y + h),
        at(i, tip, y + h),
        c,
        0.88 + 0.16 * cos((i * 2 * PI) / n),
        effect,
      )
  }
  function upload() {
    const buffer = gl.createBuffer()
    buffers.push(buffer)
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer)
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(mesh), gl.STATIC_DRAW)
    const count = mesh.length / 7
    mesh = []
    return (x = 0, y = 0, z = 0, scale = 1, yaw = 0, lean = 0, pitch = 0) => {
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer)
      gl.vertexAttribPointer(pos, 3, gl.FLOAT, false, 28, 0)
      gl.vertexAttribPointer(ink, 4, gl.FLOAT, false, 28, 12)
      gl.uniform4f(u.pose, x, y, z, scale)
      gl.uniform4f(u.angles, yaw, lean, cos(pitch), sin(pitch))
      gl.drawArrays(gl.TRIANGLES, 0, count)
    }
  }

  const roll = random(24)
  // Sky, lights and cut-paper ridges, all drawn before the depth pass.
  for (const [a, b] of [
    [-2, 0.28],
    [0.28, 0.98],
    [0.98, 1.52],
  ])
    quad([-5, a, 0], [5, a, 0], [5, b, 0], [-5, b, 0], 0, 1, -1)
  for (let i = 0; i < 120; i++) {
    const x = roll() * 5 - 2.5,
      y = 0.32 + roll() * 0.68,
      s = 0.002 + roll() ** 4 * 0.009
    quad([x - s, y, 0], [x, y + s * 1.6, 0], [x + s, y, 0], [x, y - s * 1.6, 0], 0xfff5c4, 1, 4.95)
  }
  for (let i = 0; i < 70; i++) {
    const a = i * 0.05 - 1.75,
      b = a + 0.05
    const ribbon = (x) => 0.59 + 0.09 * sin(x * 5) + 0.075 * cos(x * 3)
    const top = (x) => [x, ribbon(x) + 0.29 + 0.07 * sin(x * 25), 0.18]
    const base = (x) => [x, ribbon(x), 0.18]
    for (const [x, high] of [
      [a, 0],
      [b, 0],
      [b, 1],
      [a, 0],
      [b, 1],
      [a, 1],
    ])
      point(high ? top(x) : base(x), high ? 0x915eff : 0x44ffd6, 1, high ? 4.08 : 4.91)
  }
  // Each bell adds a pair of shooting stars. Batch their fading tails with the sky.
  for (let i = 1; i <= 9; i++) {
    const x = ((i % 3) - 1) * 0.38 - 0.18 * (i % 2) - 0.28
    point([x - 0.22, 1.38, -i], 0x79ccff, 1, 4)
    point([x + 0.005, 1.164, -i], 0xffedb7, 1, 5)
    point([x - 0.005, 1.156, -i], 0xffedb7, 1, 5)
    quad([x - 0.009, 1.16, -i], [x, 1.18, -i], [x + 0.009, 1.16, -i], [x, 1.14, -i], 0xfffeed, 1, 5)
  }
  const sun = [-0.19, 0.62, 0.11]
  for (const r of [0.252, 0.199, 0.162, 0.131, 0.109])
    for (let i = 0; i < 40; i++) {
      const edge = (a) => [sun[0] + r * cos((a * PI) / 20), sun[1] + r * sin((a * PI) / 20), 0.11]
      tri(sun, edge(i), edge(i + 1), 0xffeda5, 1, r > 0.11 ? 1 : 2)
    }
  for (let i = 0; i < 18; i++) {
    const x = roll() * 5 - 2.5,
      y = 0.41 + roll() * 0.37,
      l = 0.13 + roll() * 0.36
    tri([x - l, y, 0.16], [x, y + 0.025, 0.16], [x + l, y, 0.16], 0xffefdc, 0.93)
  }
  for (let i = -10; i <= 10; i++) {
    const x = i * 0.315 + 0.11 * roll(),
      y = 0.35 + 0.23 * roll() + 0.062 * cos(i * 1.8),
      z = 0.3
    const summit = [x, y, z],
      a = [x - 0.46, 0.1, z],
      b = [x + 0.42, 0.1, z],
      c = [x - 0.08, 0.11, z]
    tri(a, summit, c, 0x4d789e)
    tri(b, summit, c, 0x88b9d0)
    tri([x - 0.28, 0.1, z], summit, [x - 0.16, 0.1, z], 0x3f668d)
    tri([x + 0.12, 0.1, z], summit, [x + 0.19, 0.1, z], 0xa3ccdc)
    tri([x - 0.04, 0.1, z], summit, [x + 0.065, 0.1, z], 0xfff5d9)
    const l = [x - 0.21, mix(y, 0.1, 0.21 / 0.46), z],
      r = [x + 0.21, mix(y, 0.1, 0.5), z]
    tri(l, summit, [x - 0.035, y - 0.14, z], 0xc6e2ed)
    tri(r, summit, [x - 0.035, y - 0.14, z], 0xfff3d8)
    tri(summit, [x + 0.075, y - 0.08, z], [x + 0.035, y - 0.19, z], 0xfff3d8)
    tri(summit, [x - 0.125, y - 0.11, z], [x - 0.14, y - 0.18, z], 0xc6e2ed)
  }
  for (let i = -23; i <= 23; i++) {
    const x = i * 0.14,
      h = 0.27 + roll() * 0.095
    tri([x - 0.32, -0.25, 0.56], [x, h, 0.56], [x + 0.4, -0.25, 0.56], 0x5686a0, 0.76 + 0.25 * roll())
  }
  // Cut a jagged fir line into the nearer paper ridge.
  for (let i = 0; i < 230; i++) {
    const x = i * 0.021 - 2.4,
      y = 0.237 + 0.055 * sin(x * 9) + 0.042 * cos(x * 5)
    const h = 0.04 + 0.085 * sin(17 * i) ** 2
    tri([x - 0.042, 0.08, 0.8], [x, y + h, 0.8], [x + 0.042, 0.08, 0.8], i % 3 ? 0x365f82 : 0x407299)
  }
  const sky = upload()
  const white = 0xfff7e6,
    snow = 0xe1f4ff,
    red = 0xe63231,
    pine = 0x163568,
    gold = 0xffbb47,
    wood = 0x824038
  function tree(x, z, h, y = 0) {
    const r = h * 0.27
    for (let j = 0; j < 7; j++) {
      const edge = (a) => [x + r * cos((a * 2 * PI) / 7), y + 0.045, z + r * sin((a * 2 * PI) / 7)]
      tri([x - r, y + 0.034, z + 0.3], edge(j), edge(j + 1), 0x94bdd7)
    }
    box(x, y - 0.3, z, 0.32, h * 0.44, 0.32, wood)
    for (let i = 0; i < 3; i++) {
      const r = h * (0.24 - i * 0.045),
        base = y + h * (0.2 + i * 0.23)
      cone(x, base, z, r, h * 0.39, pine, 5)
      cone(x, base + h * 0.092, z, r * 0.86, h * 0.325, snow, 5)
      for (let j = 0; j < 5; j++) {
        const a = j * PI * 0.4
        const rim = (a, k, v) => [x + r * k * cos(a), base + v * h, z + r * k * sin(a)]
        tri(rim(a, 0.86, 0.092), rim(a + 0.63, 0.83, 0.037), rim(a + 1.26, 0.86, 0.092), snow, 0.93 + 0.1 * cos(a))
        if (x < 0 && i < 2 && j % 2 === 0) {
          const [u, v, w] = rim(a, 1, 0.03)
          disc(u, v, w, 0.083, j === 2 ? 0xff7243 : 0xffe596, 5, 1)
        }
      }
    }
  }
  function lodge(x, z, k) {
    const h = 2.9 * k
    box(x, 0, z, 4 * k, h, 3 * k, wood)
    box(x, 0.08, z, 4.26 * k, 0.36, 3.3 * k, 0x544052)
    box(x, h * 0.68, z, 4.2 * k, 0.15, 3.2 * k, 0xe07f46)
    tri([x - 2 * k, h, z - 1.5 * k], [x + 2 * k, h, z - 1.5 * k], [x, h + 1.6 * k, z - 1.5 * k], wood)
    for (const s of [-1, 1]) {
      const a = x + s * 2.6 * k,
        b = z - 1.95 * k,
        c = z + 1.95 * k
      quad([x, h + 1.8 * k, b], [x, h + 1.8 * k, c], [a, h - 0.1, c], [a, h - 0.1, b], snow, s === 1 ? 1 : 0.84)
      for (const j of [-1, 1])
        box(x + s * 1.25 * k, 0.85 * k, z + j * 1.5 * k, 0.68 * k, 0.9 * k, 0.12, 0xffd369, 1)
      for (const j of [-1, 1]) box(x + s * 2 * k, 0.85 * k, z + j * 0.78 * k, 0.1, 0.9 * k, 0.65 * k, 0xffbd4d, 1)
    }
    box(x, 0, z - 1.51 * k, 0.9 * k, 1.8 * k, 0.1, 0x442943)
    // Warm lights tucked just under the snowy eaves.
    for (let j = -4; j <= 4; j++) {
      const a = j * 0.51
      const b = 1.42 - abs(a) * 0.73
      box(x + a * k, h + b * k, z - 1.9 * k, 0.14, 0.14, 0.14, j % 2 ? 0xff7051 : 0xffdd7a, 1)
    }
    box(x + k, h, z, 0.55, 2 * k, 0.56, wood)
    box(x + k, h + 2 * k, z, 0.68, 0.18, 0.7, snow)
  }
  function arch(x, z, w, h) {
    for (const s of [-1, 1]) {
      box(x + s * (w + 0.5), -0.6, z, 1.05, h + 1, 1.8, 0x536184)
      box(x + s * (w + 0.5), h - 1.5, z, 1.3, 0.3, 2, 0x9da4bc)
    }
    for (let i = 0; i < 12; i++) {
      const side = (j, d) => [x + w * cos((j * PI) / 12), h - 1.55 + 1.55 * sin((j * PI) / 12), d]
      const a = side(i, z - 0.9),
        b = side(i + 1, z - 0.9)
      quad(a, b, [b[0], h + 0.65, z - 0.9], [a[0], h + 0.65, z - 0.9], 0x78829a, i % 2 ? 0.86 : 1)
      quad(a, b, side(i + 1, z + 0.9), side(i, z + 0.9), 0x283058)
    }
    box(x, h + 0.64, z, w * 2 + 2, 0.26, 2.15, snow)
    for (let i = -3; i <= 3; i++) box(x + (i * w) / 3, h + 0.36, z - 0.96, 0.22, 0.23, 0.15, gold, 1)
  }
  // Keep the near pier outside the lane. Each arch can leave the roof
  // camera's sight line independently of the trees and rails behind it.
  const arches = [210, 234].map((z) => {
    arch(-2.8, z, 3.45, 5)
    return [z, upload()]
  })
  const flags = [12, 60, 348, 384].map((z) => {
    bunting(z)
    return [z, upload()]
  })
  // Suspension cables and lanterns trace the edge of the ravine.
  function ravine(d, s) {
    const x = 5.08 * s
    const cable = (z) => [x, 4.4 - 3.5 * sin((PI * ((z - 264) % 24)) / 24), z]
    const a = cable(d),
      b = cable(d + 2)
    quad(a, b, [x, b[1] + 0.13, d + 2], [x, a[1] + 0.13, d], wood)
    box(x, -0.6, d, 0.09, a[1] + 0.62, 0.09, wood)
    box(x, a[1] - 0.17, d, 0.23, 0.27, 0.23, gold, 1)
    if (!(d % 24)) {
      box(x, -13, d, 0.42, 18, 0.52, red)
      cone(x, 5, d, 0.48, 0.58, snow)
    }
    quad([x, 0, d], [x, 0, d + 2], [x, -1, d + 2], [x, -1, d], wood)
  }
  function glacier(x, z, h) {
    const tip = [x * 0.84, h, z]
    for (let j = 0; j < 5; j++) {
      const facet = (i, k) => {
        const angle = i * PI * 0.4
        return [mix(x + cos(angle) * 2.6, tip[0], k), mix(-2, h, k), z + 3.5 * sin(angle) * (1 - k)]
      }
      const a = facet(j, 0.67),
        b = facet(j + 1, 0.67)
      quad(facet(j, 0), facet(j + 1, 0), b, a, [0x4f8dd7, 0x195a95, 0x359dce, 0x88f4ff, 0x4ab6eb][j], 1, 0.36)
      tri(a, b, tip, j % 2 ? 0xbcf7ff : 0xf9fdff, 1, 0.42)
    }
  }
  function brokenIce(gap) {
    const l = gap.x - gap.width,
      r = gap.x + gap.width,
      d = gap.d
    floorPatch(gap.x, d, gap.width, 2, -0.16, 0x133560)
    for (let i = 0; i < 9; i++) {
      const a = mix(l, r, i / 9),
        b = mix(l, r, (i + 1) / 9)
      for (const s of [-1, 1]) {
        const z = d + s * 2
        tri(
          [a, 0.025, z],
          [b, 0.025, z],
          [(a + b) / 2, 0, z - s * (0.35 + 0.53 * sin(i * 2) ** 2)],
          i % 2 ? 0x89ebff : white,
          1,
          0.6,
        )
      }
    }
    for (const x of [l, r]) {
      box(x, 0, d - 1.8, 0.12, 1.26, 0.12, red, 0.65)
      box(x, 0.81, d - 1.8, 0.14, 0.25, 0.14, white, 1)
    }
    for (let i = 0; i < 7; i++)
      box(mix(l, r, (i + 0.5) / 7), 0.05, d - 2.3, (gap.width * 2) / 7, 0.08, 0.4, i % 2 ? white : red, 1)
  }
  function bunting(z) {
    const sag = (i) => [-5.5 + i * 0.55, 7.2 - 1.46 * sin((i * PI) / 20), z]
    for (let i = 0; i < 20; i++) {
      const a = sag(i),
        b = sag(i + 1)
      tri(a, b, [a[0] + 0.27, a[1] - 0.61, z], [red, white, gold, 0x269e96][i % 4], 1, 0.76)
      box(a[0], a[1], z, 0.13, 0.16, 0.15, 0xfff4ad, 1)
    }
    for (const x of [-5.5, 5.5]) box(x, 0, z, 0.22, 7.5, 0.23, wood)
  }
  function belfry(x, z) {
    box(x, -1, z, 4.3, 12, 4, wood)
    for (const y of [1, 4, 7, 10.5]) {
      box(x, y, z, 4.65, 0.25, 4.34, red)
      box(x, y + 0.21, z, 4.74, 0.14, 4.46, snow)
      if (y < 7) for (const u of [-1, 0, 1]) box(x + u, y + 0.91, z - 2, 0.51, 1.44, 0.14, gold, 1)
    }
    disc(x, 8.94, z - 2.08, 1.55, pine, 16)
    disc(x, 8.94, z - 2.1, 1.34, 0xffdf93, 16, 1)
    for (let j = 0; j < 12; j++) {
      const a = (j * PI) / 6
      box(x + 1.15 * sin(a), 8.86 + 1.15 * cos(a), z - 2.14, 0.14, 0.15, 0.06, wood)
    }
    box(x, 8.87, z - 2.17, 0.18, 1, 0.08, pine)
    box(x - 0.4, 8.85, z - 2.17, 0.8, 0.16, 0.08, pine)
    cone(x, 11, z, 3.74, 5.5, 0x245790, 4, 0.26)
    cone(x, 12, z, 3.26, 4.7, snow, 4, 0.1)
    cone(x, 16.5, z, 0.52, 1.14, gold, 6, 0.05, 1)
  }
  const chunks = []
  for (let start = -12; start < 500; start += 12) {
    for (let d = start; d < start + 12; d += 2) {
      const surface = ice(d) ? 0x52c8e5 : d % 4 ? 0xd4edfb : 0xd9f0fc
      const bridge = d >= 288 && d < 336
      for (const s of [-1, 1]) {
        if (bridge) {
          ravine(d, s)
          floorPatch(s * 4.6, d + 1, 0.6, 1, 0, snow)
          floorPatch(s * 14, d + 1, 14, 1, -12, 0x357aa7)
        } else floorPatch(s * 16, d + 1, 12, 1, 0, 0xb9daee, -1)
        floorPatch(s * 4.34, d + 1, 0.33, 1, 0.014, white, -1)
        const x = s * (4.67 + roll() * 0.77)
        tri([s * 4.3, 0.04, d], [x, 0.04, d + 1.4], [s * 4.4, 0.04, d + 2], snow)
        if (d % 6 === 0) {
          box(s * 5.25, -0.16, d, 0.13, 1, 0.13, red)
          box(s * 5.25, 0.59, d, 0.16, 0.17, 0.16, white)
        }
      }
      const gap = cracks.find((gap) => d === gap.d || d === gap.d - 2)
      if (gap) {
        const l = gap.x - gap.width,
          r = gap.x + gap.width
        floorPatch((l - 4.1) / 2, d + 1, (l + 4.1) / 2, 1, 0, surface, -1)
        floorPatch((r + 4.1) / 2, d + 1, (4.1 - r) / 2, 1, 0, surface, -1)
        if (gap.d === d) brokenIce(gap)
      } else floorPatch(0, d + 1, 4.1, 1, 0, surface, -1)
      for (let j = 0; j < 3; j++) {
        const x = roll() * 8 - 4
        if (gap) continue
        tri([x, 0.018, d], [x + 0.06, 0.018, d + 0.5], [x, 0.018, d + 1.1], ice(d) ? white : 0xbcdced)
      }
      if (d >= 168 && d < 182) {
        const a = lip(d, 2),
          b = lip(d + 2, 2)
        quad([1.35, a, d], [5, a, d], [5, b, d + 2], [1.35, b, d + 2], snow)
        for (const x of [1.35, 5]) quad([x, 0, d], [x, a, d], [x, b, d + 2], [x, 0, d + 2], 0x86b7d5)
        if (d >= 172)
          for (const s of [-1, 1])
            quad(
              [3.2, a + 0.2, d + 0.9],
              [3.2 + s * 1.2, a + 0.06, d],
              [3.2 + s * 1.2, a + 0.14, d + 0.6],
              [3.2, a + 0.27, d + 1.4],
              0xf15133,
              1,
              1,
            )
      }
      if (d >= 112 && d < 148 && !gap) {
        for (const s of [-1, 1]) {
          const k = sin(d * 15)
          tri([s * 4, 0.038, d], [s * (2 + k), 0.042, d + 0.65], [s * 4, 0.038, d + 0.26], 0xb7f6ff, 1, 0.55)
          tri(
            [s * (2.4 + k), 0.042, d + 0.48],
            [s * (1.6 + k), 0.044, d + 1.32],
            [s * (2.2 + k), 0.042, d + 0.55],
            0xcdefff,
            1,
            0.44,
          )
        }
      }
      const left = rail(d),
        right = rail(d + 2),
        a = deck(d),
        b = deck(d + 2)
      const strip = (w, y, k, c) =>
        quad(
          [left + k - w, a + y, d],
          [left + k + w, a + y, d],
          [right + k + w, b + y, d + 2],
          [right + k - w, b + y, d + 2],
          c,
        )
      strip(1.74, 0.045, 0, 0x544354)
      for (const s of [-1, 1]) strip(0.095, 0.14, s * 0.93, 0xd4c5b5)
      box(left, a + 0.06, d, 2.95, 0.065, 0.32, wood)
      if (a > 0) {
        box(left, a - 0.45, d, 3.42, 0.48, 2.3, 0x575678)
        if (!(d % 6)) box(left, 0, d, 2, max(0, a - 0.3), 1, 0x423954)
      }
    }
    chunks.push([start, upload()])
    if (start === 84 || start === 240) {
      for (const x of [-13, 13]) {
        box(x, -1, start, 0.38, 13, 0.56, wood)
        box(x, 10.52, start, 2, 0.45, 0.72, red)
      }
      box(0, 10.68, start, 27, 0.12, 0.15, 0x243052)
    }
    if (start === 348 || start === 396) belfry(-8.9, start + 5)
    if (start >= 96 && start < 156) {
      for (const s of [-1, 1])
        for (let j = 0; j < 3; j++) glacier(s * (s < 0 ? 8.7 : 12), start + j * 4, 3 + 9 * roll())
    }
    for (let j = 0; j < 5; j++) {
      const d = start + roll() * 12,
        s = j % 2 ? 1 : -1,
        x = s * (s > 0 ? 11 + roll() * 9 : 6.7 + roll() * 9)
      if ((start === 348 || start === 396) && s < 0) continue
      if (d >= 288 && d < 336) {
        tree(x * 1.4, d, 7 + roll() * 8, -12)
      } else if (d < 7 || d > 397 || (d > 278 && d < 382 && j < 3)) lodge(x, d, 0.72 + roll() * 0.73)
      else if (d < 158 || d > 265 || j === 0) tree(x, d, 2.4 + roll() * 5.7)
    }
    if (start === 264) arch(rail(268), 268, 2.15, 4.85)
    // Keep each piece in its own visibility interval, including the far portal.
    if (start >= 264 && start < 300) {
      for (let z = start === 264 ? 269 : start + 2; z < start + 12; z += 3) {
        const x = rail(z)
        box(x - 2.28, 0, z, 0.55, 5.5, 3.25, 0x353350)
        box(x, 5.4, z, 5.21, 1.3, 3.25, 0x32375c, 0, true)
        cone(x + 1, 6.6, z, 3.95, 3.6, 0x91aac6, 7)
        cone(x + 1, 7.8, z, 2.75, 2.75, snow, 7)
      }
    }
    if (start === 300) arch(rail(301), 301, 2.1, 4.85)
    if (start === 396) {
      arch(0, 404, 5.5, 5.6)
      for (let j = 0; j < 24; j++)
        box(j * 0.45 - 5.2, 4.62 + (j % 2) * 0.46, 403, 0.46, 0.46, 0.1, j % 2 ? white : 0x232443)
    }
    if (start === 0 || start === 396) {
      for (let i = 0; i < 5; i++) {
        box(-5.8, 0, start + i * 4, 0.3, 5, 0.3, wood)
        box(-5.8, 3.65, start + i * 4, 0.6, 0.9, 0.6, gold, 1)
        box(-5.8, 3.52, start + i * 4, 0.72, 0.14, 0.72, wood)
        box(-5.8, 4.55, start + i * 4, 0.71, 0.13, 0.71, wood)
        for (let j = 0; j < 6; j++) {
          const y = 4.84 - 0.58 * sin((j * PI) / 6)
          box(-4.45, y, start + i * 4 + j * 0.67, 0.31, 0.26, 0.8, pine)
          box(-4.45, y - 0.17, start + i * 4 + j * 0.67, 0.15, 0.18, 0.18, j % 2 ? red : gold, 1)
        }
      }
      box(-6.9, 5, start + 8, 5, 0.33, 20, wood)
      box(-6.9, 5.31, start + 8, 5.2, 0.34, 20, snow)
    }
    if (start > 264 && start < 396) {
      for (const sign of [-1, 1]) {
        const x = sign * 5.54
        box(x, 0, start, 0.14, 2.5, 0.14, 0x272f46)
        cone(x, 2.5, start, 0.2, 0.5, 0xffdc74, 6, 0.26, 1)
        cone(x, 3, start, 0.38, 0.33, 0x293855)
        cone(x, 3.16, start, 0.27, 0.21, snow)
      }
    }
    if (start === 108) {
      lodge(-9, 116, 1.35)
      for (let j = 0; j < 14; j++) {
        const a = (j * PI) / 7
        box(-6.1, 1.6 + 1.6 * sin(a), 116 + 1.6 * cos(a), 0.5, 0.65, 0.65, wood)
      }
    }
    chunks.at(-1).push(upload())
  }

  function disc(x, y, z, r, c, n = 12, e = 0) {
    const edge = (i) => [x + r * sin((i * PI * 2) / n), y + r * cos((i * PI * 2) / n), z]
    for (let i = 0; i < n; i++) tri([x, y, z], edge(i), edge(i + 1), c, 1, e)
  }
  const navy = 0x202343
  function chassis(length) {
    box(0, 0.42, 0, 3, 0.38, length, navy, 0, true)
    box(0, 0.76, 0, 3.14, 0.13, length, gold)
    for (const s of [-1, 1])
      for (const j of [-1, 1]) {
        box(s * 1.19, 0.17, j * (length / 2 - 0.83), 0.42, 0.55, 1.48, navy)
        box(s * 1.4, 0.27, j * (length / 2 - 0.83), 0.08, 0.19, 1.31, red)
      }
  }
  chassis(6)
  box(0, 0.86, 0, 2.96, 2, 5.96, red, 0, true)
  box(0, 1.35, 0, 3.02, 0.08, 6, gold)
  box(0, 2.63, 0, 3.11, 0.12, 6, gold)
  box(0, 2.77, 0, 3.16, 0.3, 6.08, 0x2a3951)
  box(0, 3.045, 0, 2.92, 0.055, 6, 0x677397)
  for (const s of [-1, 1]) {
    for (let j = 0; j < 4; j++) {
      box(s * 1.49, 1.62, (j - 1.5) * 1.45, 0.07, 0.83, 1.13, 0xffcc55, 1)
      box(s * 1.53, 1.65, (j - 1.5) * 1.45, 0.05, 0.04, 1.1, white, 1)
      box(s * 1.53, 1.65, (j - 1.5) * 1.45, 0.05, 0.79, 0.07, wood)
    }
    box(s * 1.4, 3.09, 0, 0.12, 0.035, 6.1, gold, 1)
    box(s * 0.96, 1.66, -3, 0.62, 0.84, 0.08, 0xffd359, 1)
    disc(s * 1.28, 1.13, -3.06, 0.105, 0xff6045, 9, 1)
  }
  box(0, 1, -3.01, 0.93, 1.6, 0.09, 0x9d1e32)
  box(0, 1.7, -3.08, 0.62, 0.73, 0.08, gold, 1)
  const mail = upload()
  chassis(5)
  box(0, 0.85, 1.39, 2.92, 2, 1.98, red, 0, true)
  box(0, 1.77, 1.41, 3, 0.84, 1.31, 0xffd367, 1, true)
  box(0, 2.84, 1.42, 3.24, 0.22, 2.27, navy, 0, true)
  for (let i = 0; i < 16; i++) {
    const rim = (j, z) => [0.96 * sin((j * PI) / 8), 1.55 + 0.96 * cos((j * PI) / 8), z]
    quad(rim(i, -2.45), rim(i + 1, -2.45), rim(i + 1, 0.54), rim(i, 0.54), pine, 0.88 + 0.28 * cos((i * PI) / 8))
    for (const z of [-2.46, -1.57, -0.58, 0.4])
      quad(rim(i, z), rim(i + 1, z), rim(i + 1, z + 0.09), rim(i, z + 0.09), gold, 1, 1)
  }
  disc(0, 1.55, -2.48, 0.98, gold, 16)
  disc(0, 1.55, -2.5, 0.85, navy, 16)
  disc(0, 1.55, -2.54, 0.46, red, 16)
  disc(0, 1.55, -2.56, 0.31, 0xffed92, 16, 1)
  cone(0, 2.37, -1.9, 0.27, 0.84, navy, 10, 0.5)
  cone(0, 3.17, -1.9, 0.53, 0.14, gold, 10, 0.53)
  cone(0, 2.36, -0.58, 0.32, 0.52, gold, 9, 0.18)
  for (let i = 0; i < 16; i++) {
    const a = (i * PI) / 8
    disc(0.68 * sin(a), 1.55 + 0.68 * cos(a), -2.53, 0.116, pine, 6)
    if (i % 2 === 0) disc(0.68 * sin(a), 1.55 + 0.68 * cos(a), -2.565, 0.057, i % 4 ? red : gold, 6, 1)
  }
  box(0, 0.39, -2.51, 3.26, 0.44, 0.28, red)
  for (const x of [-1.14, 1.14]) {
    disc(x, 0.65, -2.67, 0.25, navy)
    disc(x, 0.65, -2.7, 0.16, gold)
    box(x, 0.9, -2.25, 0.15, 0.65, 0.16, navy)
    box(x, 1.42, -2.25, 0.31, 0.35, 0.32, 0xffd062, 1)
  }
  for (const s of [-1, 1]) {
    for (let j = 0; j < 3; j++) {
      const x = s * 1.53,
        z = j * 1.59 - 1.56
      for (let i = 0; i < 12; i++) {
        const rim = (k) => [x, 0.56 + 0.49 * sin((k * PI) / 6), z + 0.49 * cos((k * PI) / 6)]
        tri([x, 0.56, z], rim(i), rim(i + 1), i % 2 ? red : 0x811d34)
      }
    }
  }
  const loco = upload()
  box(0, 0, 0, 0.08, 0.124, 3.55, gold, 1, true)
  const rod = upload()
  cone(0, 0, 0, 0.64, 0.52, 0xffecda, 7, 0.5, 0.5)
  cone(0, 0.5, 0, 0.5, 0.2, white, 7, 0.06, 0.5)
  const puff = upload()
  for (let j = 0; j < 10; j++) {
    const edge = (i) => [sin((i * PI) / 5) * (i % 2 ? 0.28 : 0.56), cos((i * PI) / 5) * (i % 2 ? 0.28 : 0.56), 0]
    tri([0, 0, -0.25], edge(j), edge(j + 1), j % 2 ? 0xffc11c : 0xfff58a, 1, 1)
    tri([0, 0, 0.25], edge(j), edge(j + 1), j % 2 ? 0xffd235 : 0xff852b, 1, 1)
  }
  const star = upload()
  // A suspended bell and its brass sounding ring. The centre stays open.
  for (let j = 0; j < 36; j++) {
    const edge = (i, r, z = 0) => [r * cos((i * PI) / 18), r * sin((i * PI) / 18), z]
    quad(edge(j, 1.66), edge(j + 1, 1.66), edge(j + 1, 1.88), edge(j, 1.88), j % 3 ? gold : white, 1, 1)
    quad(edge(j, 1.66), edge(j + 1, 1.66), edge(j + 1, 1.66, 0.25), edge(j, 1.66, 0.25), 0xde4624, 1, 1)
    if (!(j % 3)) tri(edge(j - 0.45, 1.86), edge(j + 0.45, 1.86), edge(j, 2.23), 0xffdd6b, 1, 1)
  }
  cone(0, 1.1, 0, 0.52, 0.22, gold, 8, 0.36, 1)
  cone(0, 1.32, 0, 0.36, 0.56, 0xffde65, 8, 0.22, 1)
  disc(0, 1.06, -0.18, 0.15, red, 8, 1)
  for (const s of [-1, 1]) tri([0, 1.92, 0], [s * 0.6, 2.34, 0], [s * 0.6, 1.81, 0], red, 1, 1)
  const chime = upload()
  box(0, -0.49, 0, 1.55, 0.98, 0.11, 0xfff4cd, 1, true)
  for (let i = 0; i < 10; i++)
    for (const side of [-1, 1])
      box((i - 4.5) * 0.155, side * 0.437 - 0.045, -0.063, 0.155, 0.1, 0.02, i % 2 ? red : pine, 1)
  tri([-0.74, 0.38, -0.08], [0.74, 0.38, -0.08], [0, -0.18, -0.08], 0xe89961, 1, 1)
  tri([-0.74, 0.38, -0.09], [0.74, 0.38, -0.09], [0, -0.09, -0.09], white, 1, 1)
  disc(0, -0.08, -0.11, 0.16, red, 8, 1)
  const letter = upload()
  for (const s of [-1, 1]) {
    tri([0, 0, 0.78], [s * 0.63, 0.24, -0.51], [0, 0.05, -0.22], white, 1, 1)
    tri([0, 0, 0.78], [s * 0.44, 0.11, -0.15], [0, -0.19, -0.6], s > 0 ? 0xffca4f : 0xff964e, 1, 1)
  }
  const glider = upload()
  floorPatch(0, -2, 1.36, 2, 0.052, 0x1264c0, 0.85)
  for (const s of [-1, 1]) {
    floorPatch(s * 1.34, -2, 0.065, 2, 0.08, 0x66ffff, 1)
    for (let j = -4; j < 0; j++)
      quad(
        [0, 0.089, j + 0.6],
        [s * 1.16, 0.089, j],
        [s * 1.16, 0.089, j + 0.32],
        [0, 0.089, j + 0.92],
        0x7cffff,
        1,
        1,
      )
  }
  const kicker = upload()
  // Warm airborne lanterns drift over the icy ravine.
  cone(0, 0, 0, 0.39, 0.75, 0xff6435, 6, 0.64, 1)
  cone(0, 0.75, 0, 0.64, 0.38, 0xffbb57, 6, 0.36, 1)
  box(0, -0.11, 0, 0.49, 0.26, 0.48, white, 1)
  const lantern = upload()
  box(0, 0, 0, 2.14, 1.72, 1.8, red, 0.35, true)
  box(0, 1.71, 0, 2.33, 0.21, 1.93, snow)
  box(0, 1.91, 0, 0.16, 0.96, 0.15, navy)
  for (const s of [-1, 1]) {
    box(s * 0.48, 0.59, -0.91, 0.85, 0.93, 0.05, 0xffd276, 1)
    box(s * 1.08, 0.59, 0, 0.08, 0.93, 1.44, 0xffd276, 1)
  }
  box(0, 0.36, -0.91, 2.19, 0.09, 0.06, gold, 1)
  const gondola = upload()
  for (let j = 0; j < 32; j++) {
    const a = (j * PI) / 16
    const p = (r, z) => [cos(a) * r, sin(a) * r, z]
    tri(p(1, 0.22), p(1.025, 0.18), p(0.86 + 0.09 * sin(13 * j), 2 + 1.3 * cos(j)), j % 3 ? 0x99fbff : gold, 1, 1)
  }
  const slipstream = upload()
  disc(0, 0, 0, 0.6, 0xb31834, 12, 1)
  disc(0, 0, -0.03, 0.45, 0xff5948, 12, 1)
  box(0, -0.25, -0.08, 0.11, 0.5, 0.03, white, 1)
  box(0, -0.055, -0.08, 0.5, 0.11, 0.03, white, 1)
  const seal = upload()
  const hazards = {}
  for (const name of ['log', 'branch', 'bank', 'gate', 'sack']) {
    if (name === 'log' || name === 'branch') {
      box(0, 0, 0, 3.2, 0.77, 0.71, wood)
      box(0, 0.73, 0, 3.24, 0.12, 0.74, snow)
      for (const s of [-1, 1]) {
        box(s * 1.24, 0, 0, 0.19, 0.83, 0.77, gold)
        if (name === 'branch') box(s * 0.74, 0.65, 0, 0.23, 0.64, 0.22, wood)
      }
    } else if (name === 'bank') {
      cone(0, 0, 0, 1.27, 1.03, 0x97b8d9, 7, 0.38)
      cone(0, 0.68, 0, 0.8, 0.58, snow, 7, 0.14)
      box(0, 0.7, 0, 0.12, 1, 0.15, red)
      tri([0, 1.7, 0], [0.7, 1.52, 0], [0, 1.28, 0], red)
    } else if (name === 'gate') {
      for (let i = 0; i < 10; i++) box(0.21 + i * 0.42, 0, 0, 0.425, 0.52, 0.22, i % 2 ? red : white, 0.55, true)
    } else {
      cone(0, 0, 0, 0.72, 1.22, 0xca4c36, 8, 0.4)
      cone(0, 1.17, 0, 0.25, 0.47, gold, 8, 0.65)
      box(0, 0.54, 0, 1.34, 0.17, 1.33, gold)
    }
    hazards[name] = upload()
  }
  box(0, 0, 0, 0.22, 0.84, 0.24, gold, 1, true)
  box(0, 0.7, -0.22, 0.25, 0.2, 0.58, wood, 0, true)
  const crank = upload()
  for (let i = 0; i < 12; i++) {
    const edge = (j) => [cos((j * PI) / 6), 0, sin((j * PI) / 6) * 1.45]
    tri([0, 0, 0], edge(i), edge(i + 1), 0x273664, 1, 1.43)
  }
  const shadow = upload()
  floorPatch(0, 0, 0.039, 0.34, 0.038, 0x95b9d6)
  const track = upload()
  for (let j = 0; j < 9; j++) {
    const x = sin(j * 2.41),
      z = -j * 0.121
    tri([x * 0.19, 0.11, z], [x * 0.28, 0.11, z], [x * 0.25, 0.13 + j * 0.046, z], white, 1, 1)
  }
  const spray = upload()
  for (let i = 0; i < 12; i++) {
    const a = (i * PI) / 6
    const edge = (a, r) => [cos(a) * r, sin(a) * r, 0]
    tri(edge(a - 0.12, 0.66), edge(a + 0.12, 0.66), edge(a, 1), gold, 1, 1)
  }
  const burst = upload()
  const snowflakes = []
  for (let i = 0; i < 100; i++) {
    const x = roll() * 22 - 11,
      y = roll() * 11,
      z = roll() * 21,
      s = 0.018 + roll() * 0.024
    tri([x - s, y, z], [x + s, y, z], [x, y + s * 2, z], white, 1, 1)
    if (i === 31 || i === 99) snowflakes.push(upload())
  }
  // Carved, palette-indexed horizontal runs. Seven characters store the
  // corner, three extents and ink. Rig each piece around its own hinge.
  const pivots = [
    [0, 0, 0],
    [0, 6, -7],
    [0, 0, 0],
    [4, 16, -6],
    [0, 0, 0],
    [0, 9, -6],
    [0, 9, 6],
    [0, 6, 0],
    [4, 16, -6],
    [0, 3, 0],
    [-4, 13, 0],
    [4, 13, 0],
  ]
  const parts = stacks.map((data, i) => {
    const [a, b, f] = pivots[i]
    if (data.length % 7) throw Error('Invalid slice')
    for (let j = 0; j < data.length; j += 7) {
      const [x, y, z, w, h, d, c] = Array.from(data.slice(j, j + 7), (s) => s.charCodeAt(0) - 48)
      box(x + w / 2 - 24 - a, y - b, z + d / 2 - 24 - f, w, h, d, palette[c], 0.44, true)
    }
    return upload()
  })
  function character(id, x, y, z, yaw, k, lean, bounce, air) {
    const first = [0, 2, 4, 7, 9][id],
      scale = k * 0.059
    for (let i = first; i < first + (id === 2 || id === 4 ? 3 : 2); i++) {
      const [a, b, f] = pivots[i],
        h = b - pivots[first][1]
      let tilt = lean,
        pitch = 0,
        swing = 0
      if (i === 1) tilt = -lean * 1.8
      if (i === 3 || i === 8) {
        swing = lean * 2
        pitch = -0.1 + sin(bounce) * 0.18
      }
      if (i === 5 || i === 6) pitch = (i === 5 ? 1 : -1) * (air || sin(bounce) * 0.41)
      if (i > 9) tilt = (i === 10 ? 1 : -1) * sin(bounce) * 0.75
      parts[i](
        x + ((a + lean * h) * cos(yaw) + f * sin(yaw)) * scale,
        y + h * scale,
        z + (f * cos(yaw) - (a + lean * h) * sin(yaw)) * scale,
        scale,
        yaw + swing,
        tilt,
        pitch,
      )
    }
  }
  let quality = 1,
    detailed = false,
    steady = 0,
    width = 0,
    height = 0,
    slow = 0
  const observer = new ResizeObserver(([entry]) => {
    width = entry.contentRect.width
    height = entry.contentRect.height
  })
  observer.observe(canvas)
  width = canvas.clientWidth
  height = canvas.clientHeight
  function draw(g, menu, elapsed, ghost, replay) {
    if (!height || !width) return
    const aspect = width / height
    const wide = width >= 960 && height >= 610 && aspect >= 4 / 3
    const panorama = wide && display.panorama && !menu && !replay
    if (detailed !== (wide && display.hd)) {
      detailed = wide && display.hd
      quality = 1
      slow = steady = 0
    }
    // Isolated long frames need no quality change. Sustained missed refreshes do.
    slow = max(0, slow + (elapsed > 0.026 ? 1 : -0.14))
    steady = elapsed < 0.022 ? steady + elapsed : 0
    if (slow > 5) {
      quality = max(0.52, quality * 0.86)
      slow = 0
    } else if (quality < 1 && steady > 4) {
      // Recover resolution after startup or a transient stall, without
      // repeatedly reallocating the drawing buffer near the threshold.
      quality = min(1, quality + 0.08)
      steady = 0
    }
    const pixels = detailed ? 2073600 : 905000
    const scale = min(detailed ? 2 : min(1.5, devicePixelRatio), Math.sqrt(pixels / (width * height))) * quality
    const w = floor(width * scale),
      h = floor(height * scale)
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w
      canvas.height = h
      gl.viewport(0, 0, w, h)
    }
    const { d, t, x, y, vy, vx, rider } = g,
      front = engine(t)
    const night = clamp((d - 119) / 76) * clamp((395 - d) / 70)
    const sunset = clamp(1 - abs(d - 125) / 74) + clamp(1 - abs(d - 380) / 46) * 0.61
    const bend = (z) => 5.2 * sin(z * 0.049) + 2.6 * sin(z * 0.095)
    const hill = (z) => 3.7 * sin(z * 0.069) + 1.16 * sin(z * 0.135)
    const slope = (bend(d + 9) - bend(d - 4)) / 13
    const pitch = clamp(y * 0.69, 0, 3.6)
    const portrait = aspect < 0.85,
      zoom = clamp((aspect - 0.4) / 0.85)
    // Keep the turned runners and antlers between the sign and the phone controls.
    const room = clamp((height - 560) / 260)
    const platformHeight = width < 290 ? 1.37 : wide ? 2.42 : portrait ? 1.59 + room * 0.21 : 1.74
    const riderScale =
      width < 290 ? 0.69 : wide ? 1.48 : portrait ? 0.76 + room * 0.19 : height < 535 ? 0.81 : 1.06
    const lens = replay
      ? 1.02
      : menu
        ? 1.61
        : (1.12 + 0.5 * zoom - (panorama ? 0.13 : 0)) * (1 - 0.13 * clamp((g.speed - 8) / 3))
    const grade = (hill(d + 18) - hill(d)) / 18
    const tiny = width < 290
    gl.uniform3f(
      u.chase,
      replay ? 0 : grade * 0.78,
      replay || menu ? 0 : vx * 0.009,
      menu ? 0.36 : tiny ? 0.48 : 0.25,
    )
    gl.uniform1f(u.clock, t)
    if (replay) {
      // Seat 24 is in the third carriage. Track the pass from its left window.
      const car = front - 20.32
      const cx = rail(car) - 1.59 + bend(car) - bend(d) - slope * (car - d)
      const dx = max(0.6, cx - x),
        dz = d - car,
        len = Math.hypot(dx, dz)
      gl.uniform4f(u.windowView, cx, car - d, dx / len, dz / len)
      gl.uniform4f(u.cam, 0, deck(car) + 2.1 + hill(car) - hill(d) + y * 0.64, d, 0)
    } else {
      gl.uniform4f(u.windowView, 0, 0, 0, 0)
      gl.uniform4f(
        u.cam,
        menu ? (wide ? -1.14 : 0) : x * mix(0.79, 1, clamp(y - 3)),
        menu ? platformHeight : 4.25 - 0.52 * zoom + pitch + (panorama ? 1.48 : 0),
        d,
        menu ? 5.85 : 6.18 + zoom * 1.18 + (panorama ? 1.75 : 0),
      )
    }
    gl.uniform4f(u.curve, bend(d), slope, hill(d), -slope * 0.63)
    gl.uniform4f(u.light, night, sunset, front, quality < 0.75 ? 43 : 64)
    gl.uniform3f(
      u.fog,
      mix(0.93, 0.32, night),
      mix(0.92 - 0.31 * sunset, 0.42, night),
      mix(0.96 - 0.47 * sunset, 0.72, night),
    )
    gl.uniform1f(u.aspect, aspect)
    gl.uniform1f(u.lens, lens)
    gl.clear(gl.DEPTH_BUFFER_BIT | gl.COLOR_BUFFER_BIT)
    gl.disable(gl.DEPTH_TEST)
    gl.enable(gl.BLEND)
    gl.uniform1f(u.layer, 1 + 2 * (g.bells || 0))
    sky()
    gl.uniform1f(u.layer, 0)
    gl.disable(gl.BLEND)
    gl.enable(gl.DEPTH_TEST)
    for (const [z, drawFlags] of flags) if (z > d && z < d + 46) drawFlags()
    for (const [z, drawArch] of arches) {
      if (z < d + 64 && z > d - (y >= 3 ? 0 : 8)) drawArch()
    }
    for (const [z, road, trees] of chunks)
      if (z + 12 > d - (replay ? 42 : 8) && z < d + (quality < 0.75 ? 44 : 64)) {
        road()
        if (z - d < 48 || quality > 0.75) trees()
      }
    const engineZ = menu ? 3 : front - 2.5,
      engineX = menu ? (portrait ? 2.35 : 3.65) : rail(engineZ)
    if (!replay && (menu || (engineZ > d - 10 && engineZ < d + 62))) {
      loco(engineX, deck(engineZ), engineZ, 1, menu ? 0.18 : PI)
      for (const s of [-1, 1])
        rod(
          engineX + s * 1.57,
          deck(engineZ) + 0.46 + sin(t * 13) * 0.19,
          engineZ + cos(t * 13) * 0.15,
          1,
          menu ? 0.18 : 0,
        )
      for (let j = 0; j < 5; j++) {
        const life = (t * 0.78 + j * 0.2) % 1
        puff(
          engineX + sin(j) * life * 0.42,
          deck(engineZ) + 3.32 + life * 2.94,
          engineZ + (menu ? -1.8 : 1.8) - life * 2,
          0.36 + life,
        )
      }
    }
    for (let i = 0; i < 7; i++) {
      const z = menu ? 8.6 + i * 6.1 : front - 8.08 - i * 6.12
      if (!replay && z > d - 10 && z < d + 60)
        mail(menu ? engineX + 0.44 : rail(z), deck(z), z, 1, menu ? 0 : (rail(z + 3) - rail(z - 3)) / 6)
    }
    if (menu) {
      gl.enable(gl.BLEND)
      shadow(0, 0.06, 0, riderScale * 0.81)
      gl.disable(gl.BLEND)
      character(rider, 0, 0.08, 0, PI - 0.48 + display.turn + 0.22 * sin(t * 1.2), riderScale, 0, t * 7, 0)
      for (const k of [0, 1]) snowflakes[k](sin(t) * 0.65, 1 - ((t + k * 3) % 6) * 1.25, -4)
      return
    }
    for (const z of [84, 240])
      if (z > d && z < d + 49) {
        const offset = sin(t * 0.48) * 12
        for (const s of [-1, 1]) gondola(s * offset, 7.87, z + s * 0.98, 1, 0, 0.052 * sin(t * 2))
      }
    if (d > 184 && d < 222) {
      const bob = 0.16 * sin(t * 5)
      letter(-1.45, 2.02 + bob, 222, 1, 0.2 * cos(t), 0.1)
      if (g.riding || y > 3) letter(rail(222), roof(222) + 2.02 + bob, 222, 1, 0.2 * cos(t), 0.1)
    }
    if (g.letter && d < 262) {
      for (const s of [-1, 1])
        for (let j = 0; j < 3; j++) {
          const age = d - 222
          const spread = min(age * 0.21, 3 + j) + sin(t * 3 + j)
          glider(
            x + s * spread,
            y + 1 + age * 0.14 + 0.35 * sin(t * 4 + j),
            d + age * (0.24 + j * 0.08),
            0.48,
            s * 0.17,
            s * 0.48,
          )
        }
    }
    for (const bell of bells)
      if (bell.d > d && bell.d < d + 46) {
        kicker(bell.x, 0, bell.d - 5)
        chime(bell.x, 4.36 + 0.09 * sin(t * 4), bell.d, 1, 0, 0.06 * sin(t * 3))
      }
    if (d > 239)
      for (let j = 0; j < 26; j++) {
        const z = 285 + j * 4.4
        if (z > d - 3 && z < d + 49)
          lantern(
            (j % 2 ? -1 : 1) * (5.8 + 4 * sin(j) ** 2),
            3.3 + 7 * cos(j * 7) ** 2 + sin(t + j),
            z,
            0.7 + 0.25 * cos(j),
          )
      }
    for (const o of g.obstacles) {
      const delta = o.d - d
      if (delta < -4 || delta > 45) continue
      const progress = clamp((24 - delta) / 19)
      if (o.kind === 'gate') {
        character(3, o.x - 2.36, 0, o.d, PI, 1.12, 0.04, t * 7, 0)
        crank(o.x - 1.97, 1, o.d - 0.72, 1, 0, 0, t * 6)
        hazards.gate(o.x - 2.1, 0.34, o.d, 1, 1.5 * (1 - progress))
      } else if (o.kind === 'sack') {
        gl.enable(gl.BLEND)
        shadow(o.x, 0.06, o.d, 0.42 + progress)
        gl.disable(gl.BLEND)
        character(4, o.x, 4.35, o.d, PI, 1.15, 0, t * 12, 0)
        hazards.sack(o.x, 3.34 * (1 - clamp((11 - delta) / 9) ** 2), o.d)
      } else hazards[o.kind](o.x, 0.02, o.d)
    }
    for (const { z, verge } of g.wildlife)
      if (z - d < 27 && z > d - 2)
        character(2, verge, 0.25 + abs(sin(t * 4)), z - 4 + 2 * sin(t), 1.1, 0.86, 0, t * 7, 0)
    for (const s of g.stars)
      if (!s.caught && s.d > d - 1 && s.d < d + 44) {
        const high = split(s.d) && onCar(s.d, rail(s.d), t)
        star(s.x, 1 + 0.1 * sin(t * 4 + s.d), s.d, 1, sin(t * 3) * 0.69)
        if (high) star(rail(s.d), roof(s.d) + 1, s.d, 1, sin(t * 3) * 0.69)
      }
    if (d > 46 && d < 78) seal(1.8, 1, 78, 1, sin(t) * 0.5)
    if (ghost) {
      gl.enable(gl.BLEND)
      gl.blendColor(0.8, 0.93, 1, 0.29)
      gl.blendFunc(gl.CONSTANT_ALPHA, gl.ONE_MINUS_CONSTANT_ALPHA)
      gl.depthMask(false)
      character(
        ghost.rider,
        ghost.x,
        ghost.y + 0.02,
        ghost.d,
        ghost.vx * 0.06 + ghost.spin * PI * 2,
        1,
        ghost.vx * 0.03,
        t * 9,
        0,
      )
      gl.depthMask(true)
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA)
      gl.disable(gl.BLEND)
    }
    gl.enable(gl.BLEND)
    shadow(x, (g.riding ? roof(d) : lip(d, x)) + 0.065, d, 0.65 - 0.07 * (y > 0 && !g.riding ? y : 0))
    gl.disable(gl.BLEND)
    if (!g.riding)
      for (const trail of g.trail || [])
        for (const side of [-0.32, 0.32]) track(trail[0] + side, trail[2], trail[1], 1, trail[3])
    if (g.grounded && g.speed > 3 && !g.riding)
      for (const s of [-1, 1])
        spray(
          x + s * 0.41 - vx * 0.081,
          y + 0.03,
          d - 0.65,
          0.42 + 0.06 * abs(vx) + 0.09 * sin(t * 37 + s),
          vx * 0.08,
        )
    if ((g.boost || g.surge > 0.62) && !replay) {
      const k = 0.88 + 0.07 * sin(t * 26)
      slipstream(x * 0.79, 4.25 - 0.52 * zoom + pitch, d - 5.46 - zoom * 1.18, k)
    }
    if (g.boost > 0)
      for (const s of [-1, 1]) star(x + s * 0.62, y + 0.53 + 0.22 * sin(t * 13 + s), d - 0.64, 0.27, 0)
    if (g.t < g.spark) burst(x, y + 1, d - 0.5, (0.44 + g.t - g.spark) * 3.4)
    if (d > 354 && g.bells === 4) {
      for (let j = 0; j < 6; j++) {
        const age = (t * 0.81 + j * 0.35) % 1
        burst((j % 2 ? 1 : -1) * (4 + j), 9 + j - 3 * age ** 2, 406 - j * 1.9, 0.1 + age * 3.8, 0, j * 0.11)
      }
    }
    if (g.guard <= 0 || floor(t * 10) % 3)
      character(
        rider,
        x,
        y + 0.04,
        d,
        vx * 0.07 + (g.direction || 1) * g.spin * 2 * PI,
        1,
        vx * 0.032,
        t * 11,
        g.grounded ? 0 : 0.74 * clamp(1 - abs(vy) / 14),
      )
    for (let i = 0; i < (quality > 0.75 ? 2 : 1); i++) snowflakes[i](0, -(t % 4) * 1.8, d - (d % 6))
  }
  return {
    draw,
    close() {
      observer.disconnect()
      close()
    },
  }
}

// Soundscape follows distance, so the joint rhythm stays locked to the train.
function orchestra() {
  if (!window.AudioContext) return
  const audio = new AudioContext()
  const volume = audio.createGain(),
    pan = audio.createStereoPanner()
  volume.gain.value = 0.3
  volume.connect(audio.destination)
  pan.connect(volume)
  const air = audio.createBuffer(1, audio.sampleRate, audio.sampleRate)
  const samples = air.getChannelData(0)
  for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1
  const hiss = audio.createBufferSource(),
    filter = audio.createBiquadFilter(),
    wind = audio.createGain()
  hiss.buffer = air
  hiss.loop = true
  filter.type = 'bandpass'
  hiss.connect(filter).connect(wind).connect(volume)
  wind.gain.value = 0
  hiss.start()
  function tone(hz, duration, level = 0.2, type = 'sine', output = volume) {
    const osc = audio.createOscillator(),
      gain = audio.createGain(),
      start = audio.currentTime
    osc.frequency.value = hz
    osc.type = type
    gain.gain.setValueAtTime(0.001, start)
    gain.gain.linearRampToValueAtTime(level, start + 0.012)
    gain.gain.exponentialRampToValueAtTime(0.001, start + duration)
    osc.connect(gain).connect(output)
    osc.start()
    osc.stop(start + duration)
  }
  let beat = -1,
    stars = 0,
    chimes = 0,
    posted = false,
    landings = 0,
    life = 3,
    grounded = true,
    roof = false
  const notes = [0, 7, 12, 16, 14, 7, 9, 4, 5, 12, 17, 16, 14, 12, 7, 2]
  // Closing the view can cancel a still-pending suspend or resume.
  const setState = (operation) =>
    audio[operation]().catch((error) => {
      if (audio.state !== 'closed') throw error
    })
  return {
    tick(g) {
      const position = engine(g.t)
      const index = floor(position / 2.45)
      pan.pan.value = clamp((rail(position) - g.x) / 9, -1, 1)
      wind.gain.value = g.riding ? 0.03 : g.grounded ? 0.07 : 0.16
      filter.frequency.value = g.grounded ? 1300 + abs(g.vx) * 155 : 480
      if (grounded && !g.grounded) {
        tone(1180, 0.85, 0.14)
        tone(2970, 0.27, 0.055)
      }
      if (!roof && g.riding) tone(330, 0.42, 0.32, 'triangle')
      if (stars !== g.score) tone(880 * 2 ** ((g.score % 3) / 4), 0.45, 0.26)
      if (chimes !== g.bells) {
        const bell = [0, 523, 659, 784, 1047][g.bells]
        tone(bell, 1.4, 0.36)
        tone(bell * 2.01, 0.9, 0.19)
        tone(bell * 2.72, 0.37, 0.08)
        chimes = g.bells
      }
      if (landings !== g.spins) {
        tone(196, 0.23, 0.25, 'triangle')
        tone(392, 0.4, 0.25, 'triangle')
        landings = g.spins
      }
      if (!posted && g.letter) {
        for (const n of [659, 784, 988]) tone(n, 0.76, 0.25)
        posted = true
      }
      if (life !== g.lives) tone(90, 0.5, 0.4, 'sawtooth')
      if (index !== beat && g.grounded) {
        if (beat < 0 || index === 123) for (const n of [523, 659, 783]) tone(n, 1.55, 0.26, 'triangle', pan)
        tone(g.riding ? 285 : 97, 0.09, g.riding ? 0.46 : 0.2, 'triangle', pan)
        if (g.riding) {
          tone(947, 0.065, 0.11, 'triangle', pan)
          tone(1582, 0.11, 0.09, 'sine', pan)
        }
        tone(220 * 2 ** (notes[index % 16] / 12), 0.49, 0.14, 'triangle')
        if (index % 4 === 0) tone(index % 16 < 8 ? 110 : 147, 0.89, 0.17)
      }
      beat = index
      stars = g.score
      life = g.lives
      grounded = g.grounded
      roof = g.riding
    },
    pause: () => setState('suspend'),
    resume: () => setState('resume'),
    close: () => audio.close(),
  }
}

// Up to 90 seconds at 20 Hz. The same samples drive the ghost and Seat 24.
function recording(rider) {
  const data = new Float32Array(1800 * 6)
  let count = 0
  return {
    record(g) {
      while (count < 1800 && count <= g.t * 20) {
        data.set([g.d, g.x, g.y, g.vx, g.vy, g.rotation + (g.direction || 1) * g.spin], count * 6)
        count++
      }
    },
    at(t) {
      const i = clamp(t * 20, 0, count - 1),
        a = floor(i) * 6,
        b = min(a + 6, (count - 1) * 6)
      const value = (n) => mix(data[a + n], data[b + n], i % 1)
      return { rider, t, d: value(0), x: value(1), y: value(2), vx: value(3), vy: value(4), spin: value(5) }
    },
  }
}

export function advice(g) {
  const d = g.d
  if (g.armed && onKicker(g)) return 'Spin ready!'
  if (canSpin(g) || onKicker(g)) return 'Tap Spin or press ↑'
  if (d > 158 && d < 183 && g.grounded) {
    const gap = engine(g.t) - d
    if (gap > 46 || gap < 3) return 'Train out of reach · keep left'
    return d < 173 ? '← Arches　·　Boost right for roof →' : g.x > 1.35 ? 'Jump now!' : '← Under the arches'
  }
  if (g.riding && d > 236) return 'Tunnel! Jump left ←'
  for (const gap of cracks) {
    if (!g.riding && gap.d > d && gap.d - d < 16 && g.grounded && abs(g.x - gap.x) < gap.width) {
      if (gap.d - d < g.speed * 0.53) return 'Jump now!'
      return gap.x > 0 ? 'Ice break!  ← Keep left' : 'Ice break!  Keep right →'
    }
  }
  if (d > 204 && d < 222 && (g.riding || g.x < 0.1))
    return g.grounded && 222 - d <= g.speed * 0.52 ? 'Jump for the letter!' : 'Catch Mira’s letter  ·  +500'
  // Give a jump cue only when the rider is on a collision course.
  for (const o of g.obstacles)
    if (o.d - d < 24 && o.d > d) {
      if (g.riding || g.y >= roof(d)) break
      if (g.grounded && abs(g.x - o.x) < o.width && o.d - d < g.speed * 0.55) return 'Jump now!'
      if (o.d - d < 16 || o.kind === 'gate' || o.kind === 'sack') {
        const name = {
          gate: 'Striped gate',
          sack: 'Falling sack',
          branch: 'Branch',
          log: 'Log',
          bank: 'Snowbank',
        }[o.kind]
        return name + ' · ' + (o.x < 0 ? 'left' : o.x > 0 ? 'right' : 'centre')
      }
    }
  if (g.t < g.until) return g.note
  if (d > 104 && d < 116) return 'Millpond · slippery ice'
  if (d < 8) return 'Beat the train · 3 stars charge boost'
  for (const bell of bells) {
    if (bell.d - d > 5 && bell.d - d < 19) return bell.x < 0 ? '← Tap Spin on blue' : 'Tap Spin on blue →'
  }
  if (g.riding && d > 199) return 'Mail car · stay between the lines'
  if (d > 378) return 'Sledge Station'
  return ''
}

const button = (action, text, extra = '') => `<button type="button" data-do="${action}" ${extra}>${text}</button>`
const exitButton = button('exit', 'Exit')
const pauseButton = button('pause', 'Pause')
const restart = button('start', 'Restart', 'data-action="secondary"')
const turnNames = ['Left', 'Centre', 'Right']

// The alternative uses the same seeded course and timetable in six decisions.
function turnInfo(g) {
  const i = g.turn,
    hazard = g.obstacles[[0, 1, 2, 3, 5, 7][i]]
  return { hazard, lane: Math.sign(g.stars[3 * i + 1].x) + 1, blocked: Math.sign(hazard.x) + 1 }
}
function turnStep(g, lane) {
  const { blocked, lane: goal } = turnInfo(g)
  if (lane === blocked) damage(g)
  if (lane === goal) {
    for (const star of g.stars.slice(g.turn * 3, g.turn * 3 + 3)) collect(g, star)
    if (g.turn === 1) g.shield = true
  }
  g.t += lane === blocked ? 10 : 8.2
  g.guard = 0
  g.d = [56, 103, 161, 259, 338, 404][g.turn++]
  g.done = !g.lives || g.turn === 6
}

// Project gravity onto the horizontal axis of the screen. Device coordinates
// stay portrait when the browser rotates. No compass or absolute heading needed.
export function inclination(beta, gamma, angle) {
  if (!Number.isFinite(beta) || !Number.isFinite(gamma)) return
  const rad = PI / 180
  return sin(gamma * rad) * cos(beta * rad) * cos(angle * rad) + sin(beta * rad) * sin(angle * rad)
}

const steering = () => `<div role="group" class="steering" aria-label="Steering">
  ${button('buttons', '<span aria-hidden="true">↔</span> Buttons', 'aria-pressed="true"')}
  ${button('tilt', '<svg viewBox="0 0 24 24" aria-hidden="true"><g transform="rotate(21 12 12)" fill="none" stroke="currentColor" stroke-width="2"><rect x="6" y="2" width="12" height="20" rx="3"/><path d="M10 18h4"/></g></svg>Tilt', 'aria-pressed="false"')}
  </div><div class="sensor" role="status"></div>`

export function mount(launcher, onExit) {
  const root = document.createElement('dialog')
  root.className = 'alpine'
  root.setAttribute('aria-label', 'Race the Alpine Express')
  root.innerHTML = '<canvas aria-hidden="true"></canvas><div class="scene"></div>'
  document.body.append(root)
  const startY = scrollY
  root.showModal()
  const canvas = root.firstElementChild,
    scene = root.lastElementChild
  const controller = new AbortController()
  const listen = (node, type, fn) => node.addEventListener(type, fn, { signal: controller.signal })
  const get = (selector) => root.querySelector(selector)
  const focus = (action) => get('[data-do="' + action + '"]')?.focus({ preventScroll: true })
  const media = matchMedia('(prefers-reduced-motion: reduce), (forced-colors: active)')
  let view,
    sound,
    muted = false,
    mode,
    previous,
    last,
    frame,
    seed = floor(Math.random() * 4294967296)
  let g,
    selected = 0,
    input = {},
    best,
    high = 0,
    tape,
    replayTime,
    reader = media.matches
  const held = new Map()
  const display = { hd: false, panorama: false, turn: 0 }
  let drag,
    bearing = 0
  const toggle = (id, label) => button(id, label, `class="wide" aria-pressed="${display[id]}"`)
  let tilt = false,
    pending = false,
    attempt = 0,
    zero,
    angle,
    steer = 0,
    target = 0,
    received = 0
  function resetTilt() {
    zero = undefined
    steer = target = 0
    received = performance.now()
  }
  function orient(e) {
    const next = screen.orientation?.angle ?? window.orientation ?? 0
    const value = inclination(e.beta, e.gamma, next)
    if (value === undefined) return
    if (next !== angle) resetTilt()
    angle = next
    zero ??= value
    received = performance.now()
    const delta = value - zero
    target = Math.sign(delta) * clamp((abs(delta) - 0.035) / 0.24)
  }
  function showSteering(note) {
    const label = get('.sensor')
    if (!label) return
    get('[data-do="buttons"]').setAttribute('aria-pressed', !tilt)
    get('[data-do="tilt"]').setAttribute('aria-pressed', tilt)
    label.textContent = note || (tilt ? 'Hold steady to centre. Lean left or right.' : '')
  }
  function offerSteering(action) {
    if (reader) return
    get('[data-do="' + action + '"]').insertAdjacentHTML('beforebegin', steering())
    showSteering()
  }
  function attachTilt() {
    resetTilt()
    if (mode === 'run' && tilt) window.addEventListener('deviceorientation', orient)
  }
  async function chooseTilt(enable) {
    const token = ++attempt
    pending = false
    tilt = false
    if (!enable) return showSteering()
    const sensor = window.DeviceOrientationEvent
    if (!window.isSecureContext || !sensor) return showSteering('Tilt unavailable. Use Buttons.')
    if (sensor.requestPermission) {
      pending = true
      showSteering('Waiting for motion permission…')
      let granted = false
      try {
        granted = (await sensor.requestPermission()) === 'granted'
      } catch {
        // Restricted or dismissed permission sheet.
      }
      if (token !== attempt) return
      pending = false
      if (!granted) return showSteering('Motion access off. Buttons are ready.')
    }
    tilt = true
    showSteering()
  }
  if (!reader) {
    try {
      view = renderer(canvas, display)
    } catch {
      view = null
    }
    if (!view) reader = true
  }
  function stop() {
    attempt++
    pending = false
    window.removeEventListener('deviceorientation', orient)
    cancelAnimationFrame(frame)
    held.clear()
    drag = null
    input = {}
    sound?.pause()
  }
  function close() {
    if (controller.signal.aborted) return
    stop()
    controller.abort()
    sound?.close()
    view?.close()
    view = sound = g = tape = best = null
    root.close()
    root.remove()
    launcher.focus({ preventScroll: true })
    scrollTo(0, startY)
    onExit?.()
  }
  function show(next, html, action) {
    stop()
    mode = next
    root.dataset.mode = next
    delete scene.dataset.reading
    scene.innerHTML = html
    focus(action)
  }
  function animate() {
    last = performance.now()
    frame = requestAnimationFrame(tick)
  }
  function platform() {
    g = race(seed, selected)
    canvas.hidden = reader
    show(
      'platform',
      `<div class="top"><div>${exitButton}${reader ? '' : button('rotate', '<svg aria-hidden="true" viewBox="0 0 24 24" width="23" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 15a9 9 0 1 0 2-9L3 8M3 2v6h6"/></svg>', 'aria-label="Rotate rider" title="Rotate rider or drag the scene"')}</div>
      ${reader ? '' : '<div>' + toggle('hd', 'HD scenery') + button('text', 'Play by turns') + '</div>'}</div>
      <div class="title"><p>Platform 404</p>
      <svg class="crest" viewBox="0 0 260 54" aria-hidden="true" fill="#ffda94">
        <circle cx="152" cy="26" r="18"/>
        <path fill="#132d59" stroke="#ffda94" stroke-width="2" d="M0 48H50L85 22L98 30L129 4L161 33L179 21L211 48H260"/>
        <path d="M57 48L85 22L77 38L83 36L76 48ZM79 48L129 4L113 30L125 24L112 48ZM165 48L179 21L157 37L162 36L147 48Z"/>
        <path stroke="#ffda94" d="M18 41H53M207 41H242M31 34H63M198 34H229"/>
      </svg><h2>Alpine Express</h2>
      ${reader ? '' : '<div>Beat the train · Ring all four bells</div>'}</div>
      <div class="boarding">
        <div class="choice">${button('prev', '‹', 'aria-label="Previous rider"')}
        <strong aria-live="polite">${riders[selected]}</strong>${button('next', '›', 'aria-label="Next rider"')}</div>
        <p>${reader ? 'Pick a path at each stop. Avoid hazards and collect stars.' : hints[selected]}</p>
        ${button('start', reader ? 'Start turn-based race' : 'Start race', 'class="go" data-action="primary"')}
        ${reader ? '' : '<small>← → or A/D steer · ↑ or Space jumps · B boosts</small>'}
      </div>`,
      'start',
    )
    offerSteering('start')
    if (!reader) animate()
  }
  function hud() {
    const { lives, score, d, bank } = g
    const message = advice(g)
    const ready = canSpin(g) || onKicker(g)
    const gap = Math.round(d - engine(g.t))
    const key = [lives, score, floor(d), bank, message, g.shield, g.style, !!ready, gap].join('/')
    if (scene.dataset.reading === key) return
    scene.dataset.reading = key
    const values = [
      ['.punch', '♥'.repeat(lives) + '♡'.repeat(3 - lives) + (g.shield ? ' ✚' : '')],
      ['.count', '★ ' + score + ' / 18'],
      ['.metres', floor(d) + ' m'],
      ['.gap', gap ? abs(gap) + (gap > 0 ? ' m ahead' : ' m behind') : 'Level'],
      ['.cue', message],
      ['.tally', g.bells + ' / 4' + (g.style ? '  ·  ' + g.style : '')],
      ['[data-do="jump"]', ready ? 'Spin' : 'Jump'],
      ['.signal', bank ? '★'.repeat(bank) : '○'],
    ]
    for (const [selector, value] of values) {
      const el = get(selector)
      if (el.textContent !== value) el.textContent = value
    }
    const boost = get('[data-do="boost"]')
    boost.classList.toggle('lit', !!bank)
    get('.punch').setAttribute('aria-label', lives + ' lives' + (g.shield ? ' and shield' : ''))
    get('.chimes').setAttribute('aria-label', g.bells + ' bells, ' + g.style + ' points')
  }
  const arrows = button('left', '←', 'aria-label="Left"') + button('right', '→', 'aria-label="Right"')
  const centre = button(
    'centre',
    '<svg aria-hidden="true" viewBox="0 0 84 14"><path d="M3 7H81" stroke="currentColor" stroke-dasharray="2 3"/><circle cx="42" cy="7" r="5"/></svg>Recenter',
  )
  function run() {
    if (reader) return turns()
    show(
      'run',
      `<div class="top"><div class="stub"><span class="punch" role="img"></span><span class="count"></span><span class="metres"></span>
      <span class="wide margin"><svg viewBox="0 0 34 24" aria-hidden="true"><path d="M2 2H15V5H13V9H24V6H22V3H29V6H27V9L31 12V16H3V5H2ZM6 5V10H10V5ZM30 16L34 21H30Z" fill-rule="evenodd"/><circle cx="8" cy="19" r="4"/><circle cx="18" cy="19" r="3"/><circle cx="26" cy="19" r="3"/></svg><span class="gap"></span></span></div>
      <div>${toggle('panorama', 'Wide view <kbd>C</kbd>')}${button('mute', muted ? 'Sound on' : 'Mute')}${pauseButton}</div></div>
      <div class="chimes" role="img"><svg aria-hidden="true" viewBox="0 0 24 24"><path d="M10 4a2 2 0 0 1 4 0Q20 6 19 14l3 4H2l3-4Q4 6 10 4M9 19h6a3 3 0 0 1-6 0"/></svg><span class="tally"></span></div>
      <div role="status" class="cue"></div>
      <div class="drive"><div>${tilt ? centre : arrows}</div>
      <div>${button('boost', '<span class="signal"></span>Boost')}${button('jump', 'Jump', 'class="go"')}</div></div>`,
    )
    root.tabIndex = -1
    root.focus({ preventScroll: true })
    if (tilt) attachTilt()
    if (!muted) {
      sound ??= orchestra()
      sound?.resume()
    }
    hud()
    animate()
  }
  function start() {
    g = race(seed, selected)
    g.turn = 0
    g.trail = []
    tape = recording(selected)
    sound?.close()
    sound = null
    run()
  }
  function turns() {
    const { hazard, lane, blocked } = turnInfo(g)
    const directions = ['left', 'centre', 'right']
    const tell = lane === blocked ? 'The stars are in danger. Take a clear path to save time.' : ''
    show(
      'turns',
      `<div class="paper"><h2>Stop ${g.turn + 1} of 6</h2>
      <p role="status">${g.lives} lives · ${g.score} stars${g.shield ? ' · Wax seal' : ''}</p>
      <p>Three stars on the ${directions[lane]}. A ${hazard.kind} blocks the ${directions[blocked]}. ${tell}</p>
      <div>${turnNames.map((name, i) => button(i, name)).join('')}</div>
      ${pauseButton} ${exitButton}</div>`,
      '1',
    )
  }
  function pause() {
    if (!['run', 'turns', 'platform', 'replay'].includes(mode)) return
    previous = mode
    show(
      'paused',
      `<div class="paper"><h2>Game paused</h2><p>${floor(g.d)} m · ${g.score} stars</p>
      ${button('resume', 'Resume', 'class="go" data-action="primary"')} ${restart} ${exitButton}</div>`,
      'resume',
    )
    if (previous !== 'replay') offerSteering('resume')
  }
  function end() {
    const win = g.lives && g.t < finishTime
    high = max(high, g.style)
    if (g.lives && !reader && (!best || best.time > g.t)) best = { tape, time: g.t }
    const points = g.stars
      .map((s, i) => {
        const x = 13 + i * 16,
          y = 9 + floor(31 * (1 + sin(i * 14.5)) * 0.5)
        return `<path transform="translate(${x} ${y})" fill="${s.caught ? '#ffdb78' : '#466787'}" d="M0-8 2-2 7 0 2 2 0 8-2 2-7 0-2-2Z"/>`
      })
      .join('')
    show(
      'result',
      `<div class="paper ticket"><div class="perforated">Seat 24 · ${riders[selected]}${win ? '<b>Express</b>' : ''}</div>
      <h2>${!g.lives ? 'Out of hearts' : win ? 'First to the station!' : 'The train won'}</h2>
      <p>${!g.lives ? floor(g.d) + ' m travelled' : g.t.toFixed(2) + ' s · ' + abs(finishTime - g.t).toFixed(2) + ' s ' + (win ? 'ahead' : 'behind')}</p>
      <svg viewBox="0 0 300 108" aria-hidden="true">
        <defs>
          <linearGradient id="evening" x2="0" y2="1">
            <stop stop-color="#0e2351"/><stop offset=".45" stop-color="#2e4e90"/>
            <stop offset=".77" stop-color="#f79389"/><stop offset="1" stop-color="#ffda8d"/>
          </linearGradient>
        </defs>
        <rect width="300" height="108" fill="url(#evening)"/>${points}
        <path fill="#a9cafa" d="M0 81 27 60 34 65 61 47 117 90 158 61 192 84 248 48 274 71 282 66 300 81V108H0Z"/>
        <path fill="#4165ac" d="M61 47 44 86 117 90ZM158 61 144 93 192 84ZM248 48 217 95 274 71Z"/>
        <path fill="#fff1d8" d="M34 65 61 47 90 69 67 61 70 70 58 57 46 74 49 62ZM215 69 248 48 274 71 253 60 249 70 244 58Z"/>
        <path fill="#142c56" d="M0 76Q42 77 95 97T236 90L267 78 300 82V108H0Z"/>
        <g fill="#ad293d" stroke="#ffda94" stroke-width="1">
          <path d="M95 80H215V91H95ZM74 91V84H85V79H94V91Z"/>
          <path stroke-width="4" stroke-dasharray="4 3" d="M99 85H213M87 84H91"/>
        </g>
        <path fill="#fff2dd" d="M79 84Q67 71 89 72Q93 64 106 69Q115 61 135 67Q109 66 105 73Q80 72 79 84"/>
        <path stroke="#132d59" stroke-width="4" d="M62 93H237M100 93V108M126 93V108M152 93V108M178 93V108M204 93V108"/>
        <path fill="#e5f1ff" d="M0 89Q67 92 114 106Q191 110 300 85V108H0Z"/>
      </svg>
      ${reader ? '' : `<div class="reward">${g.letter ? '<strong>✉ Caught Mira’s letter</strong>' : ''}${g.bells}/4 bells · ${g.spins} spins · ${g.style} pts<br>Best ${high} pts${best ? ' · Fastest ' + best.time.toFixed(2) + ' s' : ''}</div>`}
      <p>For Mira’s brother · ${g.score} of 18 stars</p>
      <div>${button('start', 'Retry', 'class="go" data-action="primary"')} ${button('new', 'New run', 'data-action="secondary"')}
      ${button('rider', 'Change rider', 'data-action="secondary"')}
      ${best && !reader ? button('watch', 'Seat 24 replay', 'data-action="secondary"') : ''} ${exitButton}</div></div>`,
      'start',
    )
  }
  function replay() {
    show('replay', '<div class="window">Seat 24 ' + button('skip', 'Skip') + '</div>', 'skip')
    animate()
  }
  function tick(now) {
    if (now <= last) {
      frame = requestAnimationFrame(tick)
      return
    }
    const elapsed = (now - last) / 1000
    last = now
    let state = g,
      ghost
    if (mode === 'platform') {
      g.t += elapsed
      display.turn = mix(display.turn, bearing, 1 - Math.exp(-elapsed * 14))
    }
    if (mode === 'run') {
      if (tilt) {
        if (now - received > 1800) {
          window.removeEventListener('deviceorientation', orient)
          tilt = false
          get('.drive > div').innerHTML = arrows
          notify(g, 'Tilt unavailable · use arrows', 2.5)
        } else {
          steer = mix(steer, target, 1 - Math.exp(-elapsed * 17))
          get('.drive circle').setAttribute('cx', 42 + Math.round(steer * 36))
        }
      }
      input.turn = clamp(
        held.size ? [...held.values()].reduce((a, b) => a + b, 0) : tilt && abs(steer) > 0.02 ? steer : 0,
        -1,
        1,
      )
      advance(g, input, elapsed)
      tape.record(g)
      if (best && g.t < best.time) ghost = best.tape.at(g.t)
      if (g.grounded && !g.riding && (!g.trail.length || g.d - g.trail.at(-1)[1] > 0.44)) {
        g.trail.push([g.x, g.d, g.y, g.vx * 0.09])
        if (g.trail.length > 12) g.trail.shift()
      }
      if (!muted) sound?.tick(g)
      hud()
      if (g.done) return end()
    }
    if (mode === 'replay') {
      replayTime += min(elapsed, 0.1) * 0.44
      state = { ...race(seed), ...best.tape.at(replayTime) }
      if (state.d > 182) return end()
    }
    view.draw(state, mode === 'platform', elapsed, ghost, mode === 'replay')
    frame = requestAnimationFrame(tick)
  }
  function action(id) {
    if (id === 'exit') return close()
    if (id === 'rotate') {
      bearing += PI / 2
      return
    }
    if (id === 'hd' || id === 'panorama') {
      display[id] = !display[id]
      get('[data-do="' + id + '"]').setAttribute('aria-pressed', display[id])
      return
    }
    if (id === 'tilt' || id === 'buttons') return chooseTilt(id === 'tilt')
    if (id === 'centre') return resetTilt()
    if (pending) return
    if (id === 'pause') return pause()
    if (id === 'resume') return previous === 'platform' ? platform() : previous === 'replay' ? replay() : run()
    if (id === 'rider') return platform()
    if (id === 'new') {
      seed = (seed + 13337) >>> 0
      best = null
      return start()
    }
    if (id === 'start') return start()
    if (id === 'text') {
      reader = true
      return platform()
    }
    if (id === 'skip') return end()
    if (id === 'watch') {
      replayTime = 0
      while (best.tape.at(replayTime).d < 164) replayTime += 0.05
      return replay()
    }
    if (id === 'prev' || id === 'next') {
      selected = (selected + (id === 'prev' ? 2 : 1)) % 3
      platform()
      focus(id)
    } else if (mode === 'turns') {
      turnStep(g, Number(id))
      if (g.done) end()
      else turns()
    } else if (id === 'mute') {
      muted = !muted
      if (muted) sound?.pause()
      else {
        sound ??= orchestra()
        sound?.resume()
      }
      get('[data-do="mute"]').textContent = muted ? 'Sound on' : 'Mute'
    } else if (id === 'boost' || id === 'jump') input[id] = true
    else if (id === 'left' || id === 'right') g.vx = id === 'left' ? -6 : 6
  }
  listen(scene, 'click', (e) => {
    const target = e.target.closest('button')
    if (!target) return
    if (e.detail && target.closest('.drive')) return
    action(target.dataset.do)
    // Pointer users go straight back to jumping with Space. Keyboard users
    // retain native Space/Enter activation while tabbed onto the camera.
    if (e.detail && target.dataset.do === 'panorama') root.focus({ preventScroll: true })
  })
  listen(scene, 'pointerdown', (e) => {
    if (mode === 'platform' && !reader && e.target === scene && !drag) {
      scene.setPointerCapture(e.pointerId)
      drag = { id: e.pointerId, start: e.clientX, from: bearing }
      return
    }
    const target = e.target.closest('.drive button')
    if (!target) return
    e.preventDefault()
    target.setPointerCapture(e.pointerId)
    const id = target.dataset.do
    if (id === 'left' || id === 'right') {
      const side = id === 'left' ? -1 : 1
      held.set(e.pointerId, side)
      g.vx = side * 2
    } else action(id)
  })
  listen(scene, 'pointermove', (e) => {
    if (drag?.id === e.pointerId) bearing = drag.from + (e.clientX - drag.start) * 0.018
  })
  for (const name of ['pointerup', 'pointercancel', 'lostpointercapture'])
    listen(scene, name, (e) => {
      if (drag?.id === e.pointerId) drag = null
      held.delete(e.pointerId)
    })
  listen(root, 'keydown', (e) => {
    if (e.altKey || e.metaKey || e.ctrlKey) return
    const key = e.key.toLowerCase()
    if (mode === 'platform' && ['arrowleft', 'arrowright'].includes(key)) {
      e.preventDefault()
      action(key === 'arrowleft' ? 'prev' : 'next')
    }
    if (mode !== 'run' || (key === ' ' && e.target.closest('button'))) return
    if (key === 'c' && !e.repeat && get('[data-do=panorama]').offsetWidth) return action('panorama')
    const direction = { arrowleft: -1, arrowright: 1, a: -1, d: 1 }[key]
    if (direction) held.set(key, direction)
    else if (['arrowup', ' ', 'b'].includes(key)) {
      if (!e.repeat) input[key === 'b' ? 'boost' : 'jump'] = true
    } else return
    e.preventDefault()
  })
  listen(root, 'keyup', (e) => held.delete(e.key.toLowerCase()))
  listen(root, 'cancel', (e) => {
    e.preventDefault()
    if (mode === 'paused' || mode === 'result') close()
    else pause()
  })
  listen(window, 'blur', () => {
    if (!pending) pause()
  })
  listen(document, 'visibilitychange', () => {
    if (document.hidden) pause()
  })
  listen(window, 'pagehide', close)
  function alternative() {
    reader = true
    view?.close()
    view = null
    platform()
  }
  listen(media, 'change', () => {
    if (media.matches) alternative()
  })
  listen(canvas, 'webglcontextlost', () => {
    if (view) alternative()
  })
  platform()
  return close
}

if (typeof document !== 'undefined') {
  const launch = document.querySelector('[data-alpine-launch]')
  if (launch) {
    launch.addEventListener('click', () => mount(launch))
    launch.hidden = false
  }
}
