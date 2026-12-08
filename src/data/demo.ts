/**
 * The Demo's sample hospital: Sets with the instruments of their specialty, standalone and Stock instruments, and
 * three weeks of Sterilization history written the way the app writes it (dispatch, receipt, washer load,
 * composition, packaging, sterilizer load, release, delivery), with the problems a CSSD meets: a failed wash, a
 * failed cycle, a load not released, a closed recall and an open one.
 *
 * Dates are written as on DEMO_ANCHOR (history up to the day before) and moved to today on loading. What happened
 * «today» is written as minutes before the moment the Demo opens («@-25»: 25 minutes ago; «@-25t»: only the time),
 * see resolveDemoToday, so the day's counters, the open load and the queues always look current.
 */
import type {SurgicalCount} from '../store/types';
import {isoDate, sterileUntil as sterileUntilOf} from '../core/sterileExpiry';
import {formatDate} from '../core/displayDate';
import {demoUsers} from '../core/libraries';
import {DEMO_ANCHOR} from './demoDates';
import type {
  BinEntry,
  DeliveryRecord,
  Issue,
  Movement,
  PreparationRecord,
  ProcessLoadItem,
  ProcessLoadRecord,
  PurchaseOrder,
  RecallCase,
  ReceiptRecord,
  SetAsset,
  SterilizationCycleRecord,
  SterilizationReleaseRecord,
  Tool,
  WorkflowCheckpointRecord,
} from '../types/domain';

// ---------------------------------------------------------------- people (the Demo users of core/libraries)
type Person = {id: string; name: string; department: string};
const user = (id: string): Person => {
  const found = demoUsers.find(u => u.id === id)!;
  return {id: found.id, name: found.name, department: found.department};
};
const people = {
  admin: user('u-admin'),
  ster: user('u-ster'),
  ster2: user('u-ster-2'),
  supervisor: user('u-ster-sup'),
  or: user('u-or'),
  gyn: user('u-gyn'),
  ortho: user('u-ortho'),
  del: user('u-del'),
  ivf: user('u-ivf'),
  icu: user('u-icu'),
  ed: user('u-ed'),
};
/** The department's own user: who sends, hands over and receives its Sets. */
const personOf: Record<string, Person> = {
  Χειρουργείο: people.or,
  'Γυναικολογική Κλινική': people.gyn,
  'Ορθοπεδική Κλινική': people.ortho,
  'Αίθουσα Τοκετών': people.del,
  'Μονάδα IVF': people.ivf,
  ΜΕΘ: people.icu,
  ΤΕΠ: people.ed,
};
const STER = 'Κεντρική Αποστείρωση';

// ---------------------------------------------------------------- instruments
type ToolSeed = {
  code: string;
  name: string;
  manufacturer: string;
  specialty: string;
  cost: number;
  maxUses?: number;
  wearCheck?: boolean;
  multiUse?: boolean;
};
const GEN = 'Γενική Χειρουργική';
const ORTHO = 'Ορθοπεδική';
const NEURO = 'Νευροχειρουργική';
const OBST = 'Μαιευτική';
const GYN = 'Γυναικολογική';
const URO = 'Ουρολογία';
const ANAES = 'Αναισθησιολογία';
const seed = (
  code: string,
  name: string,
  manufacturer: string,
  specialty: string,
  cost: number,
  extra: Partial<ToolSeed> = {},
): ToolSeed => ({code, name, manufacturer, specialty, cost, ...extra});
/** The hospital's instrument kinds, by specialty (codes as the makers' catalogues write them). */
const K = {
  // General surgery: what most Sets hold.
  kocher: seed('12.320.20', 'KOCHER ΕΥΘΕΙΑ 20 CM', 'DEWIMED', GEN, 38),
  mayo: seed('08.280.18', 'ΨΑΛΙΔΙ MAYO ΕΥΘΥ 18 CM', 'AESCULAP', GEN, 64, {wearCheck: true}),
  metz: seed('05.220.18', 'ΨΑΛΙΔΙ METZENBAUM ΚΥΡΤΟ 18 CM', 'AESCULAP', GEN, 92, {wearCheck: true}),
  holder: seed('24.180.20', 'ΒΕΛΟΝΟΚΑΤΟΧΟ MAYO-HEGAR 20 CM', 'DEWIMED', GEN, 85),
  dissect: seed('10.110.16', 'ΛΑΒΙΔΑ ΑΝΑΤΟΜΙΚΗ 16 CM', 'AESCULAP', GEN, 24),
  surgical: seed('11.410.16', 'ΛΑΒΙΔΑ ΧΕΙΡΟΥΡΓΙΚΗ 16 CM', 'KLS MARTIN', GEN, 27),
  pean: seed('15.140.14', 'ΑΙΜΟΣΤΑΤΙΚΗ ΛΑΒΙΔΑ PEAN 14 CM', 'KLS MARTIN', GEN, 31),
  mosquito: seed('15.120.12', 'ΑΙΜΟΣΤΑΤΙΚΗ ΛΑΒΙΔΑ MOSQUITO ΚΥΡΤΗ 12 CM', 'AESCULAP', GEN, 29),
  langenbeck: seed('42.300.01', 'ΑΓΚΙΣΤΡΟ LANGENBECK', 'AESCULAP', GEN, 46, {wearCheck: true}),
  farabeuf: seed('42.310.02', 'ΑΓΚΙΣΤΡΟ FARABEUF', 'DEWIMED', GEN, 41),
  scalpel4: seed('03.004.00', 'ΛΑΒΗ ΝΥΣΤΕΡΙΟΥ No 4', 'B. BRAUN', GEN, 18),
  scalpel3: seed('03.003.00', 'ΛΑΒΗ ΝΥΣΤΕΡΙΟΥ No 3', 'B. BRAUN', GEN, 18),
  backhaus: seed('18.110.11', 'ΛΑΒΙΔΑ ΣΕΝΤΟΝΙΩΝ BACKHAUS 11 CM', 'AESCULAP', GEN, 22),
  foerster: seed('19.250.25', 'ΛΑΒΙΔΑ ΤΟΛΥΠΙΩΝ FOERSTER 25 CM', 'DEWIMED', GEN, 44),
  allis: seed('16.150.15', 'ΛΑΒΙΔΑ ALLIS 15 CM', 'KLS MARTIN', GEN, 36),
  deaver: seed('43.120.25', 'ΑΓΚΙΣΤΡΟ DEAVER 25 MM', 'B. BRAUN', GEN, 58),
  balfour: seed('44.200.00', 'ΔΙΑΣΤΟΛΕΑΣ ΚΟΙΛΙΑΣ BALFOUR', 'B. BRAUN', GEN, 310),
  yankauer: seed('30.400.28', 'ΣΩΛΗΝΑΣ ΑΝΑΡΡΟΦΗΣΗΣ YANKAUER', 'DEWIMED', GEN, 33),
  iris: seed('07.110.11', 'ΨΑΛΙΔΙ ΙΡΙΔΟΣ 11 CM', 'AESCULAP', GEN, 39),
  suture: seed('07.100.14', 'ΨΑΛΙΔΙ ΡΑΜΜΑΤΩΝ 14 CM', 'DEWIMED', GEN, 26),
  bowl: seed('90.100.06', 'ΚΥΠΕΛΛΟ ΑΝΟΞΕΙΔΩΤΟ 600 ML', 'B. BRAUN', GEN, 21),
  kidney: seed('90.110.25', 'ΝΕΦΡΟΕΙΔΕΣ ΑΝΟΞΕΙΔΩΤΟ 25 CM', 'B. BRAUN', GEN, 19),
  thyroid: seed('43.300.00', 'ΑΓΚΙΣΤΡΟ ΘΥΡΕΟΕΙΔΟΥΣ', 'AESCULAP', GEN, 52),
  // Vascular.
  debakey: seed('38.200.20', 'ΛΑΒΙΔΑ DEBAKEY 20 CM', 'B. BRAUN', GEN, 74),
  satinsky: seed('38.400.25', 'ΑΓΓΕΙΟΛΑΒΙΔΑ SATINSKY', 'B. BRAUN', GEN, 265),
  bulldog: seed('38.500.06', 'ΑΓΓΕΙΟΛΑΒΙΔΑ BULLDOG', 'B. BRAUN', GEN, 88),
  potts: seed('38.600.18', 'ΨΑΛΙΔΙ POTTS 25°', 'B. BRAUN', GEN, 182, {wearCheck: true}),
  ryder: seed('38.700.18', 'ΒΕΛΟΝΟΚΑΤΟΧΟ RYDER 18 CM', 'B. BRAUN', GEN, 140),
  // Orthopaedics.
  hohmann: seed('46.240.24', 'ΑΓΚΙΣΤΡΟ HOHMANN 24 MM', 'AESCULAP', ORTHO, 96),
  liston: seed('50.210.20', 'ΟΣΤΕΟΚΟΠΤΗΣ LISTON 20 CM', 'AESCULAP', ORTHO, 240),
  verbrugge: seed('51.300.25', 'ΟΣΤΕΟΛΑΒΙΔΑ VERBRUGGE 25 CM', 'AESCULAP', ORTHO, 215),
  rasp: seed('52.120.00', 'ΡΙΝΗ ΟΣΤΩΝ', 'AESCULAP', ORTHO, 120),
  volkmann: seed('53.400.04', 'ΞΕΣΤΡΟ VOLKMANN No 4', 'AESCULAP', ORTHO, 68),
  mallet: seed('54.500.00', 'ΣΦΥΡΑ ΟΡΘΟΠΕΔΙΚΗ 500 G', 'AESCULAP', ORTHO, 150),
  osteotome: seed('55.110.10', 'ΣΜΙΛΗ LAMBOTTE 10 MM', 'AESCULAP', ORTHO, 105),
  elevator: seed('56.200.10', 'ΑΝΑΣΠΑΣΤΗΡΑΣ ΠΕΡΙΟΣΤΕΟΥ 10 MM', 'AESCULAP', ORTHO, 79),
  weitlaner: seed('45.110.00', 'ΔΙΑΣΤΟΛΕΑΣ WEITLANER', 'AESCULAP', ORTHO, 160),
  arthroScope: seed('28.400.30', 'ΟΠΤΙΚΗ ΑΡΘΡΟΣΚΟΠΗΣΗΣ 30° 4 MM', 'KARL STORZ', ORTHO, 2900, {maxUses: 300}),
  arthroSheath: seed('28.410.00', 'ΘΗΚΗ ΑΡΘΡΟΣΚΟΠΙΟΥ', 'KARL STORZ', ORTHO, 640),
  probe: seed('28.420.00', 'ΑΓΚΙΣΤΡΟ ΨΗΛΑΦΗΣΗΣ', 'KARL STORZ', ORTHO, 210),
  arthroGrasper: seed('28.430.00', 'ΛΑΒΙΔΑ ΣΥΛΛΗΨΗΣ ΑΡΘΡΟΣΚΟΠΗΣΗΣ', 'KARL STORZ', ORTHO, 780, {wearCheck: true}),
  arthroScissors: seed('28.440.00', 'ΨΑΛΙΔΙ ΑΡΘΡΟΣΚΟΠΗΣΗΣ', 'KARL STORZ', ORTHO, 720, {wearCheck: true}),
  // Neurosurgery.
  bipolar: seed('60.200.20', 'ΛΑΒΙΔΑ ΔΙΠΟΛΙΚΗ 20 CM', 'KLS MARTIN', NEURO, 190, {wearCheck: true}),
  adson: seed('45.300.00', 'ΔΙΑΣΤΟΛΕΑΣ ADSON', 'KLS MARTIN', NEURO, 175),
  penfield: seed('61.100.01', 'ΑΝΑΣΠΑΣΤΗΡΑΣ PENFIELD No 1', 'KLS MARTIN', NEURO, 84),
  kerrison: seed('62.300.03', 'ΟΣΤΕΟΛΑΒΙΔΑ KERRISON 3 MM', 'KLS MARTIN', NEURO, 520, {wearCheck: true}),
  microScissors: seed('63.150.18', 'ΨΑΛΙΔΙ ΜΙΚΡΟΧΕΙΡΟΥΡΓΙΚΗΣ 18 CM', 'KLS MARTIN', NEURO, 410, {wearCheck: true}),
  frazier: seed('30.410.09', 'ΣΩΛΗΝΑΣ ΑΝΑΡΡΟΦΗΣΗΣ FRAZIER 9 FR', 'KLS MARTIN', NEURO, 48),
  // Obstetrics and gynaecology.
  cordScissors: seed('07.130.16', 'ΨΑΛΙΔΙ ΟΜΦΑΛΙΟΥ ΛΩΡΟΥ 16 CM', 'AESCULAP', OBST, 57, {wearCheck: true}),
  cordClamp: seed('15.300.16', 'ΛΑΒΙΔΑ ΟΜΦΑΛΙΟΥ ΛΩΡΟΥ 16 CM', 'AESCULAP', OBST, 34),
  episioScissors: seed('07.140.14', 'ΨΑΛΙΔΙ ΕΠΙΣΙΟΤΟΜΗΣ BRAUN-STADLER 14 CM', 'AESCULAP', OBST, 71, {wearCheck: true}),
  greenArmytage: seed('16.400.20', 'ΛΑΒΙΔΑ GREEN-ARMYTAGE 20 CM', 'DEWIMED', OBST, 66),
  doyen: seed('43.200.00', 'ΑΓΚΙΣΤΡΟ ΚΟΙΛΙΑΣ DOYEN', 'DEWIMED', OBST, 98),
  mucus: seed('NEO-MUC-01', 'ΑΝΑΡΡΟΦΗΤΗΡΑΣ ΒΛΕΝΝΩΝ ΣΙΛΙΚΟΝΗΣ', 'B. BRAUN', OBST, 42, {maxUses: 50}),
  cusco: seed('70.100.00', 'ΚΑΤΟΠΤΡΟ ΚΟΛΠΟΥ CUSCO', 'DEWIMED', GYN, 47),
  pozzi: seed('70.200.25', 'ΛΑΒΙΔΑ ΤΡΑΧΗΛΟΥ POZZI 25 CM', 'DEWIMED', GYN, 55),
  hegar: seed('71.300.00', 'ΔΙΑΣΤΟΛΕΙΣ ΤΡΑΧΗΛΟΥ HEGAR', 'DEWIMED', GYN, 230),
  curette: seed('71.400.00', 'ΞΕΣΤΡΟ ΜΗΤΡΑΣ SIMS', 'DEWIMED', GYN, 62),
  sound: seed('71.500.00', 'ΥΣΤΕΡΟΜΕΤΡΟ SIMS', 'DEWIMED', GYN, 39),
  hysteroscope: seed('26.152.00', 'ΥΣΤΕΡΟΣΚΟΠΙΟ BETTOCCHI', 'KARL STORZ', GYN, 3400, {maxUses: 400}),
  scopeSmall: seed('26.120.30', 'ΟΠΤΙΚΗ 30° 2.9 MM', 'KARL STORZ', GYN, 2600, {maxUses: 300}),
  needleGuide: seed('72.100.00', 'ΟΔΗΓΟΣ ΒΕΛΟΝΑΣ ΩΟΛΗΨΙΑΣ', 'KARL STORZ', GYN, 380),
  // Laparoscopy.
  lapGrasper: seed('70.510.05', 'ΛΑΠΑΡΟΣΚΟΠΙΚΗ ΛΑΒΙΔΑ 5MM', 'KARL STORZ', GEN, 420, {maxUses: 30}),
  lapScissors: seed('70.520.05', 'ΛΑΠΑΡΟΣΚΟΠΙΚΟ ΨΑΛΙΔΙ METZENBAUM 5 MM', 'KARL STORZ', GEN, 460, {maxUses: 30}),
  trocar10: seed('70.600.10', 'ΤΡΟΚΑΡ 10 MM', 'KARL STORZ', GEN, 290),
  trocar5: seed('70.600.05', 'ΤΡΟΚΑΡ 5 MM', 'KARL STORZ', GEN, 250),
  scope30: seed('26.003.30', 'ΟΠΤΙΚΗ 30° 10 MM', 'KARL STORZ', GEN, 3800, {maxUses: 400}),
  clipApplier: seed('70.700.10', 'ΚΛΙΠΣΟΒΑΤΟ 10 MM', 'KARL STORZ', GEN, 940, {maxUses: 100, multiUse: true}),
  veress: seed('70.800.12', 'ΒΕΛΟΝΑ VERESS 120 MM', 'KARL STORZ', GEN, 120),
  // Urology.
  resectoSheath: seed('27.050.26', 'ΘΗΚΗ ΡΕΚΤΟΣΚΟΠΙΟΥ 26 FR', 'KARL STORZ', URO, 1250),
  workingElement: seed('27.040.00', 'ΣΤΟΙΧΕΙΟ ΕΡΓΑΣΙΑΣ ΡΕΚΤΟΣΚΟΠΙΟΥ', 'KARL STORZ', URO, 1650),
  loop: seed('27.050.10', 'ΗΛΕΚΤΡΟΔΙΟ ΑΓΚΥΛΗΣ 24 FR', 'KARL STORZ', URO, 95, {maxUses: 10}),
  scope12: seed('27.005.12', 'ΟΠΤΙΚΗ 12° 4 MM', 'KARL STORZ', URO, 3100, {maxUses: 400}),
  // Airway and tracheostomy.
  trousseau: seed('48.100.00', 'ΔΙΑΣΤΟΛΕΑΣ ΤΡΑΧΕΙΑΣ TROUSSEAU', 'AESCULAP', GEN, 118),
  trachHook: seed('48.200.00', 'ΑΓΚΙΣΤΡΟ ΤΡΑΧΕΙΑΣ ΜΟΝΟΔΟΝΤΟ', 'AESCULAP', GEN, 44),
};
type Kind = keyof typeof K;
/** Resuscitation (Ambu): reusable bags, masks and laryngoscope blades, each with the sterilizations its maker allows. */
const ambu = {
  bagAdult: seed('AMBU-MK4-A', 'ΑΣΚΟΣ ΑΝΑΖΩΟΓΟΝΗΣΗΣ AMBU MARK IV ΕΝΗΛΙΚΩΝ', 'AMBU', ANAES, 310, {maxUses: 30}),
  bagChild: seed('AMBU-MK4-P', 'ΑΣΚΟΣ ΑΝΑΖΩΟΓΟΝΗΣΗΣ AMBU MARK IV ΠΑΙΔΙΚΟΣ', 'AMBU', ANAES, 300, {maxUses: 30}),
  bagBaby: seed('AMBU-MK4-N', 'ΑΣΚΟΣ ΑΝΑΖΩΟΓΟΝΗΣΗΣ AMBU MARK IV ΝΕΟΓΝΙΚΟΣ', 'AMBU', ANAES, 295, {maxUses: 30}),
  mask4: seed('AMBU-MSK-4', 'ΜΑΣΚΑ ΣΙΛΙΚΟΝΗΣ AMBU No 4', 'AMBU', ANAES, 48, {maxUses: 50}),
  mask5: seed('AMBU-MSK-5', 'ΜΑΣΚΑ ΣΙΛΙΚΟΝΗΣ AMBU No 5', 'AMBU', ANAES, 48, {maxUses: 50}),
  mask2: seed('AMBU-MSK-2', 'ΜΑΣΚΑ ΣΙΛΙΚΟΝΗΣ AMBU No 2', 'AMBU', ANAES, 45, {maxUses: 50}),
  peep: seed('AMBU-PEEP-20', 'ΒΑΛΒΙΔΑ PEEP 20 AMBU', 'AMBU', ANAES, 76, {maxUses: 40}),
  reservoir: seed('AMBU-RES-1500', 'ΑΣΚΟΣ ΑΠΟΘΕΜΑΤΟΣ O2 1500 ML', 'AMBU', ANAES, 39, {maxUses: 30}),
  blade3: seed('MAC-3', 'ΛΑΜΑ ΛΑΡΥΓΓΟΣΚΟΠΙΟΥ MACINTOSH No 3', 'KARL STORZ', ANAES, 160, {maxUses: 200}),
  blade4: seed('MAC-4', 'ΛΑΜΑ ΛΑΡΥΓΓΟΣΚΟΠΙΟΥ MACINTOSH No 4', 'KARL STORZ', ANAES, 160, {maxUses: 200}),
  blade1: seed('MIL-1', 'ΛΑΜΑ ΛΑΡΥΓΓΟΣΚΟΠΙΟΥ MILLER No 1', 'KARL STORZ', ANAES, 150, {maxUses: 200}),
};

// ---------------------------------------------------------------- dates
const DAY_MS = 864e5;
const pad = (n: number) => String(n).padStart(2, '0');
/** The day `daysAgo` before the sample's day, at noon. */
const dayOf = (daysAgo: number) => new Date(DEMO_ANCHOR.getTime() - daysAgo * DAY_MS);
const hm = (minutes: number) => `${pad(Math.floor(minutes / 60))}:${pad(minutes % 60)}`;
/** A moment: in the history (days before the sample's day, minute of that day), or today (minutes before now). */
type When = {d: number; m: number} | {ago: number};
const at = (d: number, time: string): When => {
  const [h, m] = time.split(':').map(Number);
  return {d, m: h * 60 + m};
};
const ago = (minutes: number): When => ({ago: minutes});
const later = (w: When, minutes: number): When => {
  if ('ago' in w) return {ago: Math.max(1, w.ago - minutes)};
  const m = w.m + minutes;
  return m >= 1440 ? {d: w.d - 1, m: m - 1440} : {d: w.d, m};
};
const text = (w: When) => ('ago' in w ? `@-${w.ago}` : `${formatDate(dayOf(w.d))} ${hm(w.m)}`);
const dayText = (d: number) => formatDate(dayOf(d));
const isoOf = (w: When) => isoDate(dayOf('ago' in w ? 0 : w.d));
const timeOf = (w: When) => ('ago' in w ? `@-${w.ago}t` : hm(w.m));
const untilOf = (w: When, months: number) => sterileUntilOf(dayOf('ago' in w ? 0 : w.d), months);

// ---------------------------------------------------------------- Sets
type SetSpec = {
  id: string;
  code: string;
  name: string;
  department: string;
  specialty: string;
  manufacturer: string;
  state: SetAsset['state'];
  category: string;
  createdAt: string;
  items: Array<[Kind, number]>;
  colorTapes?: string[];
  uses?: number;
  maxUses?: number;
  notes?: string;
  ownership?: SetAsset['ownership'];
  ownerName?: string;
};
const SURGICAL = 'Χειρουργικά Σετ';
const SMALL = 'Μικρά Σετ';
const OBSTETRIC = 'Μαιευτικά Σετ';
const setSpecs: SetSpec[] = [
  {
    id: 's1',
    code: 'ORTHO-BASIC',
    name: 'ΣΕΤ ΟΡΘΟΠΕΔΙΚΟ ΒΑΣΙΚΟ',
    department: 'Χειρουργείο',
    specialty: ORTHO,
    manufacturer: 'AESCULAP',
    state: 'IN_DEPARTMENT',
    category: SURGICAL,
    createdAt: '10/01/2020',
    uses: 24,
    items: [
      ['hohmann', 2],
      ['liston', 1],
      ['verbrugge', 1],
      ['rasp', 1],
      ['volkmann', 1],
      ['mallet', 1],
      ['osteotome', 1],
      ['elevator', 1],
      ['weitlaner', 1],
      ['kocher', 2],
      ['scalpel4', 1],
      ['mayo', 1],
    ],
  },
  {
    id: 's2',
    code: 'LAP-GEN',
    name: 'ΣΕΤ ΛΑΠΑΡΟΣΚΟΠΙΚΟ ΒΑΣΙΚΟ',
    department: 'Χειρουργείο',
    specialty: GEN,
    manufacturer: 'KARL STORZ',
    state: 'READY_FOR_PICKUP',
    category: SURGICAL,
    createdAt: '12/02/2021',
    uses: 17,
    items: [
      ['lapGrasper', 3],
      ['lapScissors', 1],
      ['trocar10', 2],
      ['trocar5', 2],
      ['scope30', 1],
      ['clipApplier', 1],
      ['veress', 1],
      ['scalpel4', 1],
    ],
  },
  {
    id: 's3',
    code: 'GYN-LAP',
    name: 'ΣΕΤ ΓΥΝΑΙΚΟΛΟΓΙΚΗΣ ΛΑΠΑΡΟΤΟΜΙΑΣ',
    department: 'Γυναικολογική Κλινική',
    specialty: GYN,
    manufacturer: 'DEWIMED',
    state: 'IN_DEPARTMENT',
    category: SURGICAL,
    createdAt: '03/03/2019',
    items: [
      ['doyen', 1],
      ['balfour', 1],
      ['greenArmytage', 2],
      ['kocher', 2],
      ['metz', 1],
      ['mayo', 1],
      ['holder', 2],
      ['surgical', 1],
      ['foerster', 1],
      ['backhaus', 1],
    ],
  },
  {
    id: 's4',
    code: 'NEURO-01',
    name: 'ΣΕΤ ΝΕΥΡΟΧΕΙΡΟΥΡΓΙΚΟ ΒΑΣΙΚΟ',
    department: 'Χειρουργείο',
    specialty: NEURO,
    manufacturer: 'KLS MARTIN',
    state: 'IN_PREPARATION',
    category: SURGICAL,
    createdAt: '20/03/2022',
    items: [
      ['bipolar', 2],
      ['adson', 1],
      ['penfield', 1],
      ['kerrison', 1],
      ['microScissors', 1],
      ['frazier', 1],
      ['dissect', 1],
      ['holder', 1],
      ['scalpel3', 1],
    ],
  },
  {
    id: 's5',
    code: 'DELIVERY-01',
    name: 'ΣΕΤ ΦΥΣΙΟΛΟΓΙΚΟΥ ΤΟΚΕΤΟΥ',
    department: 'Αίθουσα Τοκετών',
    specialty: OBST,
    manufacturer: 'AESCULAP',
    state: 'IN_DEPARTMENT',
    category: OBSTETRIC,
    createdAt: '02/04/2020',
    uses: 18,
    items: [
      ['cordScissors', 1],
      ['cordClamp', 2],
      ['episioScissors', 1],
      ['holder', 1],
      ['dissect', 1],
      ['cusco', 1],
      ['foerster', 1],
      ['kidney', 1],
      ['mayo', 1],
      ['mucus', 1],
    ],
  },
  {
    id: 's6',
    code: 'CSECTION-01',
    name: 'ΣΕΤ ΚΑΙΣΑΡΙΚΗΣ ΤΟΜΗΣ',
    department: 'Αίθουσα Τοκετών',
    specialty: OBST,
    manufacturer: 'DEWIMED',
    state: 'READY_FOR_PICKUP',
    category: OBSTETRIC,
    createdAt: '05/04/2021',
    uses: 27,
    maxUses: 30,
    items: [
      ['doyen', 1],
      ['greenArmytage', 2],
      ['kocher', 2],
      ['mayo', 1],
      ['metz', 1],
      ['holder', 2],
      ['dissect', 1],
      ['surgical', 1],
      ['cordScissors', 1],
    ],
  },
  {
    id: 's7',
    code: 'EPISIO-01',
    name: 'ΣΕΤ ΕΠΙΣΙΟΤΟΜΗΣ',
    department: 'Αίθουσα Τοκετών',
    specialty: OBST,
    manufacturer: 'KLS MARTIN',
    state: 'PENDING_STERILIZATION',
    category: OBSTETRIC,
    createdAt: '08/04/2023',
    items: [
      ['episioScissors', 1],
      ['holder', 1],
      ['dissect', 1],
      ['surgical', 1],
      ['mosquito', 2],
      ['suture', 1],
      ['kidney', 1],
    ],
  },
  {
    id: 's8',
    code: 'ORTHO-HIP',
    name: 'ΣΕΤ ΟΡΘΟΠΕΔΙΚΟ ΙΣΧΙΟΥ',
    department: 'Ορθοπεδική Κλινική',
    specialty: ORTHO,
    manufacturer: 'AESCULAP',
    state: 'PENDING_STERILIZATION',
    category: SURGICAL,
    createdAt: '15/05/2024',
    colorTapes: ['solid-02', 'solid-05'],
    items: [
      ['hohmann', 3],
      ['liston', 1],
      ['verbrugge', 2],
      ['rasp', 2],
      ['volkmann', 1],
      ['mallet', 1],
      ['osteotome', 1],
      ['elevator', 1],
      ['weitlaner', 1],
      ['kocher', 1],
      ['scalpel4', 1],
      ['mayo', 1],
    ],
  },
  {
    id: 's9',
    code: 'IVF-OPU',
    name: 'ΣΕΤ ΩΟΛΗΨΙΑΣ',
    department: 'Μονάδα IVF',
    specialty: GYN,
    manufacturer: 'KARL STORZ',
    state: 'AWAITING_RELEASE',
    category: OBSTETRIC,
    createdAt: '15/05/2024',
    colorTapes: ['solid-11'],
    items: [
      ['cusco', 1],
      ['pozzi', 1],
      ['foerster', 2],
      ['bowl', 2],
      ['kidney', 1],
      ['needleGuide', 1],
    ],
  },
  {
    id: 's10',
    code: 'LAP-CHOLE',
    name: 'ΣΕΤ ΛΑΠΑΡΟΣΚΟΠΙΚΗΣ ΧΟΛΟΚΥΣΤΕΚΤΟΜΗΣ',
    department: 'Χειρουργείο',
    specialty: GEN,
    manufacturer: 'KARL STORZ',
    state: 'IN_WASHING',
    category: SURGICAL,
    createdAt: '15/05/2024',
    colorTapes: ['solid-03'],
    items: [
      ['lapGrasper', 3],
      ['lapScissors', 1],
      ['trocar10', 2],
      ['trocar5', 2],
      ['scope30', 1],
      ['clipApplier', 1],
      ['veress', 1],
      ['yankauer', 1],
      ['scalpel4', 1],
    ],
  },
  {
    id: 's11',
    code: 'ER-SUTURE',
    name: 'ΣΕΤ ΣΥΡΡΑΦΗΣ ΤΕΠ',
    department: 'ΤΕΠ',
    specialty: GEN,
    manufacturer: 'DEWIMED',
    state: 'IN_WASHING',
    category: SMALL,
    createdAt: '15/05/2024',
    items: [
      ['holder', 1],
      ['dissect', 1],
      ['surgical', 1],
      ['suture', 1],
      ['iris', 1],
      ['mosquito', 1],
      ['scalpel3', 1],
    ],
  },
  {
    id: 's12',
    code: 'ORTHO-KNEE',
    name: 'ΣΕΤ ΟΡΘΟΠΕΔΙΚΟ ΓΟΝΑΤΟΣ',
    department: 'Ορθοπεδική Κλινική',
    specialty: ORTHO,
    manufacturer: 'AESCULAP',
    state: 'IN_PREPARATION',
    category: SURGICAL,
    createdAt: '15/05/2024',
    colorTapes: ['solid-02', 'number-05-2'],
    items: [
      ['hohmann', 2],
      ['langenbeck', 2],
      ['liston', 1],
      ['verbrugge', 1],
      ['rasp', 1],
      ['volkmann', 1],
      ['mallet', 1],
      ['osteotome', 1],
      ['elevator', 1],
      ['weitlaner', 1],
      ['kocher', 1],
      ['scalpel4', 1],
      ['mayo', 1],
    ],
  },
  {
    id: 's13',
    code: 'URO-TUR',
    name: 'ΣΕΤ ΟΥΡΟΛΟΓΙΚΟ TUR',
    department: 'Χειρουργείο',
    specialty: URO,
    manufacturer: 'KARL STORZ',
    state: 'IN_PACKAGING',
    category: SURGICAL,
    createdAt: '15/05/2024',
    colorTapes: ['solid-14'],
    notes: 'Μόνο χειροκίνητος καθαρισμός των θηκών πριν από το πλυντήριο.',
    items: [
      ['resectoSheath', 2],
      ['workingElement', 2],
      ['loop', 3],
      ['scope12', 1],
      ['foerster', 1],
      ['kidney', 1],
      ['bowl', 1],
    ],
  },
  {
    id: 's14',
    code: 'GYN-HYST',
    name: 'ΣΕΤ ΥΣΤΕΡΟΣΚΟΠΗΣΗΣ',
    department: 'Γυναικολογική Κλινική',
    specialty: GYN,
    manufacturer: 'KARL STORZ',
    state: 'IN_STERILIZATION',
    category: SURGICAL,
    createdAt: '15/05/2024',
    uses: 41,
    maxUses: 60,
    notes: 'Χειρισμός με προσοχή – ευαίσθητο οπτικό.',
    items: [
      ['hysteroscope', 1],
      ['scopeSmall', 1],
      ['cusco', 1],
      ['pozzi', 1],
      ['sound', 1],
      ['hegar', 1],
      ['foerster', 1],
      ['kocher', 1],
      ['bowl', 1],
    ],
  },
  {
    id: 's15',
    code: 'GEN-LAPAROT',
    name: 'ΣΕΤ ΓΕΝΙΚΗΣ ΛΑΠΑΡΟΤΟΜΙΑΣ',
    department: 'Χειρουργείο',
    specialty: GEN,
    manufacturer: 'B. BRAUN',
    state: 'IN_STERILIZATION',
    category: SURGICAL,
    createdAt: '15/05/2024',
    colorTapes: ['stripes-01-02'],
    items: [
      ['balfour', 1],
      ['deaver', 2],
      ['kocher', 4],
      ['pean', 2],
      ['metz', 1],
      ['mayo', 1],
      ['holder', 2],
      ['dissect', 1],
      ['surgical', 1],
      ['scalpel4', 1],
      ['foerster', 1],
      ['yankauer', 1],
    ],
  },
  {
    id: 's16',
    code: 'CSECTION-02',
    name: 'ΣΕΤ ΚΑΙΣΑΡΙΚΗΣ ΤΟΜΗΣ Β',
    department: 'Αίθουσα Τοκετών',
    specialty: OBST,
    manufacturer: 'DEWIMED',
    state: 'AWAITING_RELEASE',
    category: OBSTETRIC,
    createdAt: '15/05/2024',
    uses: 12,
    maxUses: 30,
    items: [
      ['doyen', 1],
      ['greenArmytage', 2],
      ['kocher', 2],
      ['mayo', 1],
      ['metz', 1],
      ['holder', 2],
      ['dissect', 1],
      ['surgical', 1],
      ['cordScissors', 1],
    ],
  },
  {
    id: 's17',
    code: 'NEURO-02',
    name: 'ΣΕΤ ΚΡΑΝΙΟΤΟΜΙΑΣ',
    department: 'Χειρουργείο',
    specialty: NEURO,
    manufacturer: 'KLS MARTIN',
    state: 'AWAITING_RELEASE',
    category: SURGICAL,
    createdAt: '15/05/2024',
    colorTapes: ['solid-06'],
    items: [
      ['bipolar', 2],
      ['adson', 2],
      ['penfield', 2],
      ['kerrison', 2],
      ['microScissors', 1],
      ['frazier', 2],
      ['holder', 1],
      ['scalpel3', 1],
      ['dissect', 1],
    ],
  },
  {
    id: 's18',
    code: 'ICU-TRACH',
    name: 'ΣΕΤ ΤΡΑΧΕΙΟΣΤΟΜΙΑΣ',
    department: 'ΜΕΘ',
    specialty: GEN,
    manufacturer: 'AESCULAP',
    state: 'READY_FOR_PICKUP',
    category: SMALL,
    createdAt: '15/05/2024',
    items: [
      ['trousseau', 1],
      ['trachHook', 2],
      ['mosquito', 2],
      ['mayo', 1],
      ['holder', 1],
      ['dissect', 1],
      ['scalpel3', 1],
    ],
  },
  {
    id: 's19',
    code: 'IVF-ET',
    name: 'ΣΕΤ ΕΜΒΡΥΟΜΕΤΑΦΟΡΑΣ',
    department: 'Μονάδα IVF',
    specialty: GYN,
    manufacturer: 'KARL STORZ',
    state: 'IN_DEPARTMENT',
    category: OBSTETRIC,
    createdAt: '15/05/2024',
    colorTapes: ['solid-11', 'solid-01'],
    items: [
      ['cusco', 1],
      ['pozzi', 1],
      ['foerster', 1],
      ['bowl', 1],
      ['kidney', 1],
      ['sound', 1],
    ],
  },
  {
    id: 's20',
    code: 'ER-MINOR',
    name: 'ΣΕΤ ΜΙΚΡΟΕΠΕΜΒΑΣΕΩΝ ΤΕΠ',
    department: 'ΤΕΠ',
    specialty: GEN,
    manufacturer: 'DEWIMED',
    state: 'IN_DEPARTMENT',
    category: SMALL,
    createdAt: '15/05/2024',
    items: [
      ['holder', 1],
      ['dissect', 1],
      ['surgical', 1],
      ['mayo', 1],
      ['mosquito', 2],
      ['scalpel3', 1],
      ['kidney', 1],
      ['iris', 1],
    ],
  },
  {
    id: 's21',
    code: 'VASC-01',
    name: 'ΣΕΤ ΑΓΓΕΙΟΧΕΙΡΟΥΡΓΙΚΟ',
    department: 'Χειρουργείο',
    specialty: GEN,
    manufacturer: 'B. BRAUN',
    state: 'IN_DEPARTMENT',
    category: SURGICAL,
    createdAt: '15/05/2024',
    colorTapes: ['solid-04'],
    uses: 55,
    maxUses: 60,
    items: [
      ['debakey', 2],
      ['satinsky', 1],
      ['bulldog', 2],
      ['potts', 1],
      ['ryder', 2],
      ['metz', 2],
      ['farabeuf', 1],
      ['langenbeck', 1],
      ['mosquito', 2],
      ['kocher', 2],
      ['dissect', 1],
      ['scalpel4', 1],
      ['yankauer', 1],
    ],
  },
  {
    id: 's22',
    code: 'GYN-DC',
    name: 'ΣΕΤ ΑΠΟΞΕΣΗΣ',
    department: 'Γυναικολογική Κλινική',
    specialty: GYN,
    manufacturer: 'AESCULAP',
    state: 'READY_FOR_PICKUP',
    category: SMALL,
    createdAt: '15/05/2024',
    items: [
      ['cusco', 1],
      ['pozzi', 1],
      ['hegar', 1],
      ['curette', 2],
      ['sound', 1],
      ['foerster', 1],
      ['kidney', 1],
    ],
  },
];
let setSerial = 320;
export const sets: SetAsset[] = [];
const tools: Tool[] = [];
let toolSerial = 1200;
let serialNumber = 20000;
/** A purchase date and its three-year warranty, as records store them. */
const purchase = (date: string) => {
  const [d, m, y] = date.split('/');
  return {purchaseDate: date, warrantyUntil: `${d}/${m}/${Number(y) + 3}`};
};
const add = (
  kind: ToolSeed,
  mode: Tool['mode'],
  opts: {
    setId?: string;
    department?: string;
    state?: Tool['state'];
    uses?: number;
    maxUses?: number;
    bought?: string;
  } = {},
) => {
  toolSerial++;
  serialNumber++;
  const uses = opts.uses ?? (toolSerial % 17) + 4;
  const maxUses = opts.maxUses ?? kind.maxUses;
  const tool: Tool = {
    id: `t${toolSerial}`,
    barcode: `T${String(toolSerial).padStart(6, '0')}`,
    code: kind.code,
    name: kind.name,
    department: opts.department,
    specialty: kind.specialty,
    manufacturer: kind.manufacturer,
    mode,
    setId: opts.setId,
    state: opts.state || (mode === 'STOCK' ? 'IN_STOCK' : 'IN_DEPARTMENT'),
    uses,
    sterilizations: uses + 2,
    maxUses,
    // Wear is checked on the Sets' instruments (counted with each use of the Set).
    wearCheck: maxUses || mode !== 'SET_MEMBER' ? undefined : kind.wearCheck,
    multiUse: kind.multiUse,
    serialNumber: `SN-${serialNumber}`,
    cost: kind.cost,
    ...purchase(opts.bought || '15/01/2026'),
  };
  tools.push(tool);
  return tool;
};
const setFrom = (spec: SetSpec, serial?: number): SetAsset => {
  const barcode = `S${String(serial ?? ++setSerial).padStart(6, '0')}`;
  const count = spec.items.reduce((sum, [, n]) => sum + n, 0);
  const set: SetAsset = {
    id: spec.id,
    barcode,
    code: spec.code,
    name: spec.name,
    department: spec.department,
    specialty: spec.specialty,
    manufacturer: spec.manufacturer,
    state: spec.state,
    expected: count,
    actual: count,
    category: spec.category,
    createdAt: spec.createdAt,
    colorTapes: spec.colorTapes,
    uses: spec.uses,
    maxUses: spec.maxUses,
    notes: spec.notes,
    ownership: spec.ownership,
    ownerName: spec.ownerName,
  };
  sets.push(set);
  let i = 0;
  for (const [kind, quantity] of spec.items)
    for (let q = 0; q < quantity; q++, i++)
      add(K[kind], 'SET_MEMBER', {
        setId: set.id,
        department: set.department,
        state: set.state,
        uses: 6 + ((i * 7 + set.barcode.charCodeAt(6)) % 30),
        bought: spec.createdAt,
      });
  return set;
};
setSpecs.forEach(spec => setFrom(spec));
// Resuscitation Sets (low temperature: the plasma sterilizer).
const resuscitationSets: Array<{
  id: string;
  code: string;
  name: string;
  department: string;
  state: SetAsset['state'];
  items: Array<[keyof typeof ambu, number]>;
}> = [
  {
    id: 's23',
    code: 'RESUS-ADULT',
    name: 'ΣΕΤ ΑΝΑΖΩΟΓΟΝΗΣΗΣ ΕΝΗΛΙΚΩΝ AMBU',
    department: 'ΤΕΠ',
    state: 'IN_DEPARTMENT',
    items: [
      ['bagAdult', 26],
      ['mask4', 41],
      ['mask5', 18],
      ['peep', 33],
      ['reservoir', 26],
      ['blade3', 120],
      ['blade4', 96],
    ],
  },
  {
    id: 's24',
    code: 'RESUS-PAED',
    name: 'ΣΕΤ ΑΝΑΖΩΟΓΟΝΗΣΗΣ ΠΑΙΔΙΚΟ AMBU',
    department: 'ΜΕΘ',
    state: 'PENDING_STERILIZATION',
    items: [
      ['bagChild', 14],
      ['mask2', 22],
      ['reservoir', 14],
      ['blade1', 61],
    ],
  },
];
for (const resus of resuscitationSets) {
  setSerial++;
  const set: SetAsset = {
    id: resus.id,
    barcode: `S${String(setSerial).padStart(6, '0')}`,
    code: resus.code,
    name: resus.name,
    department: resus.department,
    specialty: ANAES,
    manufacturer: 'AMBU',
    state: resus.state,
    expected: resus.items.length,
    actual: resus.items.length,
    category: 'Σετ Αναζωογόνησης',
    createdAt: '01/06/2026',
    colorTapes: ['solid-01'],
  };
  sets.push(set);
  for (const [key, uses] of resus.items)
    add(ambu[key], 'SET_MEMBER', {
      setId: set.id,
      department: set.department,
      state: set.state,
      uses,
      bought: '01/06/2026',
    });
}
// Two newer Sets: a thyroid Set made this month, and a doctor's own arthroscopy Set.
setFrom({
  id: 's25',
  code: 'THYR-01',
  name: 'ΣΕΤ ΘΥΡΕΟΕΙΔΕΚΤΟΜΗΣ',
  department: 'Χειρουργείο',
  specialty: GEN,
  manufacturer: 'AESCULAP',
  state: 'IN_PACKAGING',
  category: SURGICAL,
  createdAt: '14/09/2026',
  items: [
    ['thyroid', 2],
    ['langenbeck', 2],
    ['mosquito', 4],
    ['metz', 1],
    ['mayo', 1],
    ['holder', 1],
    ['dissect', 1],
    ['surgical', 1],
    ['scalpel3', 1],
  ],
});
setFrom({
  id: 's26',
  code: 'ARTHRO-DR',
  name: 'ΣΕΤ ΑΡΘΡΟΣΚΟΠΗΣΗΣ',
  department: 'Ορθοπεδική Κλινική',
  specialty: ORTHO,
  manufacturer: 'KARL STORZ',
  state: 'IN_STERILIZATION',
  category: SURGICAL,
  createdAt: '22/09/2026',
  ownership: 'DOCTOR',
  ownerName: 'Δρ. Α. Παπαστεργίου',
  notes: 'Ιδιοκτησία ιατρού· επιστρέφεται στον ιατρό μετά τη χρήση.',
  items: [
    ['arthroScope', 1],
    ['arthroSheath', 1],
    ['probe', 1],
    ['arthroGrasper', 1],
    ['arthroScissors', 1],
    ['foerster', 1],
  ],
});
const setOf = (code: string) => sets.find(set => set.code === code)!;
const membersOf = (set: SetAsset) => tools.filter(tool => tool.setId === set.id);
const memberOf = (code: string, kind: Kind, nth = 0) =>
  membersOf(setOf(code)).filter(tool => tool.code === K[kind].code)[nth];

// Stock: new instruments for replacements (the minimums in the library settings say how many of each are wanted).
const stockOf = (kind: ToolSeed, count: number, bought: string) => {
  const list: Tool[] = [];
  for (let i = 0; i < count; i++) list.push(add(kind, 'STOCK', {uses: 0, bought}));
  return list;
};
stockOf(K.mayo, 3, '12/03/2026');
stockOf(K.kocher, 4, '12/03/2026');
stockOf(K.dissect, 2, '12/03/2026');
stockOf(K.holder, 1, '20/06/2025');
stockOf(K.surgical, 1, '20/06/2025');
stockOf(K.mosquito, 2, '12/03/2026');
stockOf(K.scalpel4, 2, '20/06/2025');
stockOf(K.loop, 3, '02/07/2026');
stockOf(ambu.bagAdult, 2, '01/06/2026');
stockOf(ambu.bagChild, 1, '01/06/2026');

// Standalone instruments in use by the departments.
type Standalone = {
  kind: ToolSeed;
  department: string;
  state?: Tool['state'];
  uses?: number;
  bought?: string;
  /** Days ago of its last release and the shelf life given (for the sterile ones). */
  last?: number;
  shelf?: number;
};
const standaloneSpecs: Standalone[] = [
  {kind: K.mayo, department: 'ΜΕΘ', last: 9, bought: '04/11/2019'},
  {kind: K.holder, department: 'ΜΕΘ', last: 16, bought: '04/11/2019'},
  {kind: K.kocher, department: 'ΤΕΠ', last: 5, bought: '18/02/2022'},
  {kind: K.dissect, department: 'ΤΕΠ', last: 12, bought: '18/02/2022'},
  {kind: K.pozzi, department: 'Γυναικολογική Κλινική', last: 7, bought: '09/09/2021'},
  {kind: K.cusco, department: 'Γυναικολογική Κλινική', last: 70, shelf: 2, bought: '09/09/2021'},
  {kind: K.hohmann, department: 'Ορθοπεδική Κλινική', last: 11, bought: '30/06/2023'},
  {kind: K.mallet, department: 'Ορθοπεδική Κλινική', last: 79, shelf: 3, bought: '30/06/2023'},
  {kind: K.lapGrasper, department: 'Χειρουργείο', uses: 27, last: 4, bought: '10/02/2025'},
  {kind: K.lapGrasper, department: 'Χειρουργείο', uses: 28, last: 6, bought: '10/02/2025'},
  {kind: K.clipApplier, department: 'Χειρουργείο', uses: 96, last: 3, bought: '05/05/2025'},
  {kind: K.scope30, department: 'Χειρουργείο', uses: 212, last: 163, shelf: 6, bought: '17/10/2022'},
  {kind: K.kocher, department: 'Αίθουσα Τοκετών', last: 8, bought: '11/01/2024'},
  {kind: K.holder, department: 'Αίθουσα Τοκετών', uses: 47, last: 13, bought: '11/01/2024'},
  {kind: K.dissect, department: 'Αίθουσα Τοκετών', last: 19, bought: '11/01/2024'},
  {kind: K.cordClamp, department: 'Αίθουσα Τοκετών', last: 4, bought: '11/01/2024'},
  {kind: K.cusco, department: 'Μονάδα IVF', last: 6, bought: '03/03/2025'},
  {kind: K.cusco, department: 'Μονάδα IVF', last: 14, bought: '03/03/2025'},
  {kind: K.pozzi, department: 'Μονάδα IVF', last: 6, bought: '03/03/2025'},
  {kind: K.pozzi, department: 'Μονάδα IVF', last: 21, bought: '03/03/2025'},
  {kind: K.foerster, department: 'Μονάδα IVF', last: 10, bought: '03/03/2025'},
  {kind: K.bowl, department: 'Μονάδα IVF', last: 10, bought: '03/03/2025'},
  // In the Sterilization flow right now.
  {kind: K.mayo, department: 'Αίθουσα Τοκετών', state: 'PENDING_STERILIZATION', bought: '11/01/2024'},
  {kind: K.holder, department: 'ΤΕΠ', state: 'IN_WASHING', bought: '18/02/2022'},
  {kind: K.pozzi, department: 'Γυναικολογική Κλινική', state: 'IN_PREPARATION', bought: '09/09/2021'},
  {kind: K.hohmann, department: 'Ορθοπεδική Κλινική', state: 'IN_PACKAGING', bought: '30/06/2023'},
  {kind: K.yankauer, department: 'Χειρουργείο', state: 'IN_STERILIZATION', bought: '10/02/2025'},
  {kind: K.cusco, department: 'Μονάδα IVF', state: 'AWAITING_RELEASE', bought: '03/03/2025'},
  {kind: K.clipApplier, department: 'Χειρουργείο', state: 'AWAITING_RELEASE', uses: 41, bought: '05/05/2025'},
  {kind: K.mayo, department: 'ΜΕΘ', state: 'READY_FOR_PICKUP', bought: '04/11/2019'},
  // Ambu bags and blades kept in the departments, one per resuscitation trolley.
  {kind: ambu.bagAdult, department: 'ΜΕΘ', uses: 28, last: 17, bought: '01/06/2026'},
  {kind: ambu.bagAdult, department: 'Χειρουργείο', uses: 29, last: 10, bought: '01/06/2026'},
  {kind: ambu.bagAdult, department: 'ΤΕΠ', uses: 11, state: 'IN_WASHING', bought: '01/06/2026'},
  {kind: ambu.bagBaby, department: 'Αίθουσα Τοκετών', uses: 17, last: 15, bought: '01/06/2026'},
  {kind: ambu.bagBaby, department: 'Αίθουσα Τοκετών', uses: 24, last: 2, bought: '01/06/2026'},
  {kind: ambu.mask4, department: 'ΜΕΘ', uses: 47, last: 17, bought: '01/06/2026'},
  {kind: ambu.blade3, department: 'Χειρουργείο', uses: 188, last: 10, bought: '01/06/2026'},
];
const standalone = standaloneSpecs.map(spec =>
  add(spec.kind, 'STANDALONE', {department: spec.department, state: spec.state, uses: spec.uses, bought: spec.bought}),
);
const standaloneAt = (department: string, kind: ToolSeed, state: Tool['state'] = 'IN_DEPARTMENT', nth = 0) =>
  standalone.filter(t => t.department === department && t.code === kind.code && t.state === state)[nth];
// Two with their own colour marker (not a Set's).
standaloneAt('ΜΕΘ', K.mayo).colorMode = 'OWN';
standaloneAt('ΜΕΘ', K.mayo).colorTapes = ['solid-07'];
standaloneAt('ΤΕΠ', K.kocher).colorMode = 'OWN';
standaloneAt('ΤΕΠ', K.kocher).colorTapes = ['solid-09'];
standaloneAt('Χειρουργείο', K.scope30).notes = 'Χειρισμός με προσοχή – ευαίσθητο οπτικό.';

// Out of use: instruments that reached their use limit, and one broken beyond repair.
const retired: Tool[] = [];
['02/09/2026 10:20', '03/09/2026 11:20', '04/09/2026 12:20'].forEach((when, i) => {
  const tool = add(K.lapGrasper, 'STANDALONE', {
    department: ['Χειρουργείο', 'ΤΕΠ', 'Αίθουσα Τοκετών'][i],
    uses: 30,
    maxUses: 30,
    bought: '10/02/2025',
  });
  tool.state = 'RETIRED';
  tool.retiredAt = when;
  tool.retiredReason = 'Συμπλήρωση ορίου χρήσεων';
  // Sterilization took them off the shelf when they were retired.
  tool.retiredNoticeSeenAt = when.replace(/ \d\d:\d\d$/, ' 14:05');
  tool.retiredNoticeSeenBy = people.ster.name;
  retired.push(tool);
});
// A bag that reached its 30 sterilizations: its out-of-use notice still waits for Sterilization.
const retiredBag = add(ambu.bagAdult, 'STANDALONE', {department: 'ΜΕΘ', uses: 30, bought: '01/06/2026'});
retiredBag.state = 'RETIRED';
retiredBag.retiredAt = '28/09/2026 09:40';
retiredBag.retiredReason = 'Συμπλήρωση ορίου χρήσεων';
retired.push(retiredBag);

// What each Set's template says it holds, written from its instruments.
for (const set of sets) {
  const lines = new Map<string, {code: string; name: string; quantity: number}>();
  for (const tool of membersOf(set)) {
    const line = lines.get(tool.code) || {code: tool.code, name: tool.name, quantity: 0};
    line.quantity += 1;
    lines.set(tool.code, line);
  }
  set.compositionTemplate = [...lines.values()];
}
/** One more of this kind in the Set's template than it holds: shown as missing. */
const expectOneMore = (set: SetAsset, kind: ToolSeed) => {
  const line = set.compositionTemplate!.find(l => l.code === kind.code);
  if (line) line.quantity += 1;
  else set.compositionTemplate!.push({code: kind.code, name: kind.name, quantity: 1});
  set.expected += 1;
};
// Short Sets: what their reports say is missing really is.
expectOneMore(setOf('NEURO-01'), K.penfield);
expectOneMore(setOf('ORTHO-KNEE'), K.langenbeck);
expectOneMore(setOf('ER-MINOR'), K.suture);
// Taken out of a Set: in Service (at Biomedical Engineering) or lost, so the Set misses one.
const takenOut: Array<{set: SetAsset; kind: ToolSeed; state: 'SERVICE' | 'LOST'; at: string}> = [
  {set: setOf('ORTHO-BASIC'), kind: K.pean, state: 'SERVICE', at: '22/09/2026 10:15'},
  {set: setOf('GYN-LAP'), kind: K.dissect, state: 'SERVICE', at: '25/09/2026 12:40'},
  {set: setOf('DELIVERY-01'), kind: K.surgical, state: 'LOST', at: '26/09/2026 09:05'},
];
const takenOutTools = takenOut.map(item => {
  const tool = add(item.kind, 'STANDALONE', {
    department: item.state === 'SERVICE' ? 'Βιοϊατρική Υπηρεσία' : undefined,
    state: item.state,
    uses: 21,
    bought: item.set.createdAt,
  });
  expectOneMore(item.set, item.kind);
  return tool;
});
// The vascular Set's Farabeuf broke and was replaced from Stock (the new one is in the Set, the old one is out of use).
const newFarabeuf = memberOf('VASC-01', 'farabeuf');
newFarabeuf.uses = 2;
newFarabeuf.sterilizations = 3;
Object.assign(newFarabeuf, purchase('12/03/2026'));
const brokenFarabeuf = add(K.farabeuf, 'STANDALONE', {department: 'Χειρουργείο', uses: 38, bought: '15/05/2024'});
brokenFarabeuf.state = 'RETIRED';
brokenFarabeuf.retiredAt = '24/09/2026 10:10';
brokenFarabeuf.retiredReason = 'Βλάβη';
brokenFarabeuf.replacedBy = newFarabeuf.barcode;
brokenFarabeuf.retiredNoticeSeenAt = '24/09/2026 10:15';
brokenFarabeuf.retiredNoticeSeenBy = people.supervisor.name;
// Instruments with a use limit are always below it while in use: the use that reaches it takes them out of use.
tools
  .filter(tool => tool.maxUses && tool.state !== 'RETIRED' && tool.uses >= tool.maxUses)
  .forEach((tool, index) => {
    tool.uses = tool.maxUses! - 1 - (index % 3);
  });
// A Set with a new barcode label (the old one was worn): it still answers to the old barcode.
setOf('ER-SUTURE').legacyBarcodes = ['S000301'];
export {tools};

// ---------------------------------------------------------------- records
export const movements: Movement[] = [];
export const receipts: ReceiptRecord[] = [];
export const deliveries: DeliveryRecord[] = [];
export const preparations: PreparationRecord[] = [];
export const workflowCheckpoints: WorkflowCheckpointRecord[] = [];
export const processLoads: ProcessLoadRecord[] = [];
export const sterilizationCycles: SterilizationCycleRecord[] = [];
export const sterilizationReleases: SterilizationReleaseRecord[] = [];
export const issues: Issue[] = [];
export const counts: SurgicalCount[] = [];
let seq = 0;
const nextId = (prefix: string) => `${prefix}-${String(++seq).padStart(4, '0')}`;

type AnyAsset = SetAsset | Tool;
const kindOf = (a: AnyAsset): 'SET' | 'TOOL' => ('mode' in a ? 'TOOL' : 'SET');
const label = (a: AnyAsset) => `${a.barcode} · ${a.name}`;
const departmentOf = (a: AnyAsset) => a.department || 'Τμήμα';
const loadItem = (a: AnyAsset): ProcessLoadItem => ({
  assetId: a.id,
  assetKind: kindOf(a),
  barcode: a.barcode,
  assetName: a.name,
  department: departmentOf(a),
});
const toolIdsOf = (a: AnyAsset) => (kindOf(a) === 'SET' ? membersOf(a as SetAsset).map(t => t.id) : [a.id]);
const base = (a: AnyAsset) => ({
  workflowVersion: 1,
  assetId: a.id,
  assetKind: kindOf(a),
  barcode: a.barcode,
  assetName: a.name,
  department: departmentOf(a),
});
const move = (a: AnyAsset, when: When, from: string, to: string, status: string, by: string, extra = {}) => {
  const movement: Movement = {
    id: nextId('m'),
    asset: label(a),
    assetKind: kindOf(a),
    from,
    to,
    status,
    at: text(when),
    by,
    ...extra,
  };
  movements.push(movement);
  return movement;
};

// Patients: one code per use, never repeated (PT-2026-0041 is today's episiotomy, searched in the screens).
let patientNo = 100;
const newPatient = () => `PT-2026-0${++patientNo}`;
/** The departments that write the patient with a Set's dispatch (single instruments go without one). */
const PATIENT_DEPARTMENTS = [
  'Χειρουργείο',
  'Ορθοπεδική Κλινική',
  'Αίθουσα Τοκετών',
  'Μονάδα IVF',
  'Γυναικολογική Κλινική',
];

/** The department sends it to Sterilization (electronically, with the patient it was used on). */
const send = (a: AnyAsset, when: When, opts: {patient?: string | null; note?: string; atReceiptBy?: Person} = {}) => {
  const sender = personOf[departmentOf(a)] || people.or;
  const patient =
    opts.patient === null
      ? undefined
      : (opts.patient ??
        (kindOf(a) === 'SET' && PATIENT_DEPARTMENTS.includes(departmentOf(a)) ? newPatient() : undefined));
  const status = opts.atReceiptBy
    ? `Αποστολή προς αποστείρωση · χωρίς ηλεκτρονική αποστολή από το τμήμα · καταγραφή στην παραλαβή από ${opts.atReceiptBy.name}`
    : `Ηλεκτρονική αποστολή · ${sender.name} · αναμονή φυσικής παραλαβής`;
  move(a, when, departmentOf(a), STER, status, opts.atReceiptBy?.name || sender.name, {
    ...(patient ? {patientCode: patient} : {}),
    ...(opts.note ? {note: opts.note} : {}),
  });
  return patient;
};
let handoverNo = 0;
/** Whether the other party signed with their own password: ICU hands over without a signature (exempt). */
const verified = (department: string) => {
  handoverNo++;
  if (department === 'ΜΕΘ') return undefined;
  return handoverNo % 19 !== 7;
};
type ReceiptExtra = Partial<ReceiptRecord> & {deliverer?: Person; receiver?: Person};
/** Sterilization receives it from the department's nurse, who signs. */
const receive = (a: AnyAsset, when: When, opts: ReceiptExtra = {}) => {
  const {deliverer = personOf[departmentOf(a)] || people.or, receiver = people.ster, ...extra} = opts;
  const record: ReceiptRecord = {
    ...base(a),
    id: nextId('rc'),
    fromDepartment: departmentOf(a),
    toDepartment: STER,
    deliveredByUserId: deliverer.id,
    deliveredByName: deliverer.name,
    deliveredByDepartment: deliverer.department,
    receivedByUserId: receiver.id,
    receivedByName: receiver.name,
    receivedByDepartment: STER,
    at: text(when),
    visibleDeviation: false,
    counterpartyVerified: verified(departmentOf(a)),
    ...extra,
  };
  receipts.push(record);
  move(
    a,
    when,
    departmentOf(a),
    'Καθαρισμός',
    record.visibleDeviation
      ? 'Φυσική παραλαβή · εμφανής απόκλιση'
      : record.checkPerformed
        ? 'Φυσική παραλαβή + καταμέτρηση'
        : 'Φυσική παραλαβή · χωρίς εμφανή απόκλιση',
    `${receiver.name} · παρέδωσε ${deliverer.name}`,
  );
  return record;
};

// Washer-disinfectors: each counts its own cycles.
const WASHERS = {WD1: 'Πλυντήριο 1', WD2: 'Πλυντήριο 2'};
const washerCycle: Record<string, number> = {[WASHERS.WD1]: 4180, [WASHERS.WD2]: 3920};
const WASH_PROGRAM = 'Θερμική απολύμανση';
const WASH_CHECKS = [true, true, true];
/** A washer load: passed (the items go on to assembly) or failed (they stay in washing). */
const wash = (
  items: AnyAsset[],
  when: When,
  washer: string,
  by: Person,
  opts: {failed?: boolean; temperature?: number; a0?: number; note?: string} = {},
) => {
  const id = nextId('W-DEMO');
  const cycleNumber = String(++washerCycle[washer]);
  const load: ProcessLoadRecord = {
    id,
    workflowVersion: 1,
    kind: 'WASHING',
    equipment: washer,
    cycleNumber,
    program: WASH_PROGRAM,
    status: opts.failed ? 'FAILED' : 'PASSED',
    items: items.map(loadItem),
    washTemperature: opts.temperature ?? 90 + (washerCycle[washer] % 4),
    washA0: opts.a0 ?? (washerCycle[washer] % 3 ? 3000 : 6000),
    note: opts.note,
    createdByUserId: by.id,
    createdByName: by.name,
    createdAt: text(when),
    completedAt: text(when),
  };
  processLoads.push(load);
  for (const a of items) {
    if (opts.failed) {
      move(
        a,
        when,
        'Καθαρισμός',
        'Καθαρισμός',
        `Φορτίο πλυντηρίου ${id} · ${washer} · ${cycleNumber} · ΑΠΟΤΥΧΙΑ`,
        by.name,
      );
      continue;
    }
    workflowCheckpoints.push({
      ...base(a),
      id: nextId('wc'),
      stageId: 'WASHING',
      checks: WASH_CHECKS,
      note: `Φορτίο ${id} · ${washer} · κύκλος ${cycleNumber}`,
      completedByUserId: by.id,
      completedByName: by.name,
      completedByDepartment: STER,
      completedAt: text(when),
    });
    move(
      a,
      when,
      'Καθαρισμός',
      'Σύνθεση',
      `Φορτίο πλυντηρίου ${id} · ${washer} · ${cycleNumber} · ${WASH_PROGRAM}`,
      by.name,
    );
  }
  return load;
};
/** Inspection and assembly: every instrument checked (a short Set notes what is missing). */
const prepare = (a: AnyAsset, when: When, by: Person, note?: string) => {
  const ids = toolIdsOf(a);
  preparations.push({
    ...base(a),
    id: nextId('prep'),
    preparedByUserId: by.id,
    preparedByName: by.name,
    preparedByDepartment: STER,
    at: text(when),
    toolIds: ids,
    checkedToolIds: ids,
    allOk: !note,
    processChecks: {cleanDry: true, functionIntegrity: true, assembly: true, packaging: true, labelIndicator: true},
    ...(note ? {note} : {}),
  });
  move(a, when, 'Σύνθεση', 'Συσκευασία', 'Σύνθεση / προετοιμασία ολοκληρώθηκε · προς κλιβανισμό', by.name);
};
/** Packaging and labelling, with the shelf life chosen for the label. */
const pack = (a: AnyAsset, when: When, by: Person, months: number) => {
  workflowCheckpoints.push({
    ...base(a),
    id: nextId('pc'),
    stageId: 'PACKAGING',
    checks: [true, true, true],
    completedByUserId: by.id,
    completedByName: by.name,
    completedByDepartment: STER,
    completedAt: text(when),
    shelfLifeMonths: months,
  });
  move(a, when, 'Συσκευασία', 'Φόρτωση', 'Ολοκλήρωση ελέγχου · Συσκευασία', by.name);
};

// Sterilizers: the cycles of the day are numbered with each one's letter (A1, A2…), as the app does.
const STERILIZERS = {
  A: {name: 'Κλίβανος Ατμού 01', program: '134°C · 5 min · σύνολο 45 min', minutes: 45},
  B: {name: 'Κλίβανος Ατμού 02', program: '134°C · 5 min', minutes: 55},
  C: {name: 'Κλίβανος Ατμού 03', program: '134°C · 5 min', minutes: 55},
  P: {name: 'Πλάσμα STERRAD 100NX', program: 'Standard · σύνολο 47 min', minutes: 47},
};
type Letter = keyof typeof STERILIZERS;
const cyclesOfDay = new Map<string, number>();
const cycleNumberFor = (letter: Letter, day: number) => {
  const key = `${letter}${day}`;
  const n = (cyclesOfDay.get(key) || 0) + 1;
  cyclesOfDay.set(key, n);
  return `${letter}${n}`;
};
const cycleIdOf = (load: ProcessLoadRecord, a: AnyAsset) => `cyc-${load.id}-${a.id}`;
/** Into the sterilizer: the load is open until the cycle ends. */
const load = (
  items: AnyAsset[],
  when: When,
  letter: Letter,
  by: Person,
  opts: {id?: string; cycleNumber?: string; program?: string} = {},
) => {
  const sterilizer = STERILIZERS[letter];
  const id = opts.id || nextId('L-DEMO');
  const cycleNumber = opts.cycleNumber || cycleNumberFor(letter, 'ago' in when ? 0 : when.d);
  const record: ProcessLoadRecord = {
    id,
    workflowVersion: 1,
    kind: 'STERILIZATION',
    equipment: sterilizer.name,
    cycleNumber,
    program: opts.program || sterilizer.program,
    status: 'OPEN',
    items: items.map(loadItem),
    chemicalIndicatorResult: 'NOT_RECORDED',
    createdByUserId: by.id,
    createdByName: by.name,
    createdAt: text(when),
  };
  processLoads.push(record);
  for (const a of items)
    move(
      a,
      when,
      'Φόρτωση',
      'Στον κλίβανο',
      `Φορτίο ${id} · ${sterilizer.name} · κύκλος ${cycleNumber} · σε εξέλιξη`,
      by.name,
    );
  return record;
};
/** The end of the cycle: one cycle record per item; a failed cycle sends the items back to washing. */
const endCycle = (
  record: ProcessLoadRecord,
  when: When,
  by: Person,
  opts: {failed?: boolean; note?: string; indicator?: SterilizationCycleRecord['indicatorResult']} = {},
) => {
  record.completedAt = text(when);
  record.status = opts.failed ? 'FAILED' : 'AWAITING_RELEASE';
  if (opts.note) record.note = opts.note;
  for (const item of record.items) {
    const a = assetById(item);
    sterilizationCycles.push({
      ...base(a),
      id: cycleIdOf(record, a),
      loadId: record.id,
      sterilizer: record.equipment,
      cycleNumber: record.cycleNumber,
      program: record.program,
      indicatorResult: opts.indicator || 'NOT_RECORDED',
      result: opts.failed ? 'FAILED' : 'PASSED',
      ...(opts.note ? {note: opts.note} : {}),
      completedByUserId: by.id,
      completedByName: by.name,
      completedByDepartment: STER,
      completedAt: text(when),
      toolIds: toolIdsOf(a),
    });
    move(
      a,
      when,
      'Στον κλίβανο',
      opts.failed ? 'Επανεπεξεργασία' : 'Αποδέσμευση',
      `Φορτίο ${record.id} · ${record.equipment} · ${record.cycleNumber} · ${opts.failed ? 'ΑΠΟΤΥΧΙΑ' : 'επιτυχές'}`,
      by.name,
    );
  }
};
const assetById = (item: ProcessLoadItem): AnyAsset =>
  item.assetKind === 'SET' ? sets.find(s => s.id === item.assetId)! : tools.find(t => t.id === item.assetId)!;
/** The last release of each Set and instrument: its label's sterilization and expiry dates come from it. */
const lastRelease = new Map<string, {on: string; time: string; months: number; until: string}>();
/** Load release: indicators checked and the load released (or not, when an indicator failed). */
const release = (
  record: ProcessLoadRecord,
  when: When,
  by: Person,
  opts: {
    decision?: 'RELEASED' | 'REPROCESS';
    biological?: SterilizationReleaseRecord['biologicalIndicatorResult'];
    chemical?: 'PASS' | 'FAIL';
    packagingOk?: boolean;
    note?: string;
    shelf?: (a: AnyAsset) => number;
  } = {},
) => {
  const decision = opts.decision || 'RELEASED';
  const biological = opts.biological || 'NOT_REQUIRED';
  const chemical = opts.chemical || 'PASS';
  Object.assign(record, {
    status: decision,
    chemicalIndicatorResult: chemical,
    biologicalIndicatorResult: biological,
    physicalParametersOk: true,
    packagingIntegrityOk: opts.packagingOk ?? true,
    releasedAt: text(when),
    ...(opts.note ? {note: opts.note} : {}),
  });
  for (const item of record.items) {
    const a = assetById(item);
    const months = opts.shelf?.(a) ?? 6;
    const shelf =
      decision === 'RELEASED'
        ? {
            shelfLifeMonths: months,
            sterileUntil: untilOf(when, months),
            sterilizedOn: isoOf(when),
            sterilizedTime: timeOf(when),
          }
        : {};
    sterilizationReleases.push({
      ...base(a),
      id: nextId('rel'),
      loadId: record.id,
      cycleRecordId: cycleIdOf(record, a),
      cycleNumber: record.cycleNumber,
      sterilizer: record.equipment,
      physicalParametersOk: true,
      chemicalIndicatorOk: chemical === 'PASS',
      packagingIntegrityOk: opts.packagingOk ?? true,
      biologicalIndicatorResult: biological,
      decision,
      ...(opts.note ? {note: opts.note} : {}),
      releasedByUserId: by.id,
      releasedByName: by.name,
      releasedByDepartment: STER,
      releasedAt: text(when),
      ...shelf,
    });
    if (decision === 'RELEASED')
      lastRelease.set(a.id, {on: isoOf(when), time: timeOf(when), months, until: untilOf(when, months)});
    move(
      a,
      when,
      'Αποδέσμευση',
      decision === 'RELEASED' ? 'Παράδοση' : 'Επανεπεξεργασία',
      `${decision === 'RELEASED' ? 'Αποδέσμευση' : 'Μη αποδέσμευση'} φορτίου ${record.id} · κύκλος ${record.cycleNumber}`,
      by.name,
    );
  }
};
/** Delivery to the department, signed by its nurse. */
const deliver = (a: AnyAsset, when: When, by: Person, batchId?: string) => {
  const receiver = personOf[departmentOf(a)] || people.or;
  deliveries.push({
    ...base(a),
    id: nextId('dl'),
    ...(batchId ? {batchId} : {}),
    department: departmentOf(a),
    deliveredByUserId: by.id,
    deliveredByName: by.name,
    deliveredByDepartment: STER,
    receivedByUserId: receiver.id,
    receivedByName: receiver.name,
    receivedByDepartment: departmentOf(a),
    at: text(when),
    counterpartyVerified: verified(departmentOf(a)),
  });
  move(
    a,
    when,
    STER,
    departmentOf(a),
    `Παράδοση / παραλαβή ολοκληρώθηκε · παρέδωσε ${by.name} · παρέλαβε ${receiver.name}`,
    by.name,
  );
};

// ---------------------------------------------------------------- three weeks of history
/** The resuscitation equipment goes through the plasma sterilizer (silicone and plastics). */
const lowTemperature = (a: AnyAsset) => a.manufacturer === 'AMBU' || /^(AMBU|MAC|MIL)-/.test((a as Tool).code || '');
const implant = (a: AnyAsset) => a.specialty === ORTHO && kindOf(a) === 'SET';
/** The shelf life given at packaging: 3 months for the busy Sets, 6 for the rest. */
const SHORT_SHELF = new Set(['LAP-CHOLE', 'ER-SUTURE', 'ER-MINOR', 'EPISIO-01', 'GEN-LAPAROT', 'VASC-01']);
const shelfDefault = (a: AnyAsset) => (kindOf(a) === 'SET' && SHORT_SHELF.has((a as SetAsset).code) ? 3 : 6);
const shelfOverride = new Map<string, number>();
// Sets kept on the shelf a long time: one expired in its department, one expired on the pickup shelf, one about to.
shelfOverride.set(setOf('GYN-LAP').id, 3);
shelfOverride.set(setOf('CSECTION-01').id, 2);
shelfOverride.set(setOf('IVF-ET').id, 2);
const shelfFor = (a: AnyAsset) => shelfOverride.get(a.id) ?? shelfDefault(a);

type Wave = 0 | 1 | 2;
/** Each wave of the day: when the items arrive, are washed, assembled, loaded, released and delivered (minutes). */
const WAVES = [
  {
    send: 7 * 60 + 5,
    receive: 7 * 60 + 35,
    wash: 8 * 60 + 40,
    prep: 9 * 60 + 5,
    load: 10 * 60 + 20,
    deliver: 13 * 60 + 10,
  },
  {send: 11 * 60, receive: 11 * 60 + 30, wash: 12 * 60 + 35, prep: 13 * 60, load: 14 * 60 + 15, deliver: 17 * 60 + 5},
  {
    send: 15 * 60 + 35,
    receive: 16 * 60 + 5,
    wash: 17 * 60 + 10,
    prep: 17 * 60 + 35,
    load: 18 * 60 + 50,
    deliver: 8 * 60 + 20,
  },
] as const;
type Special = {
  washFails?: boolean;
  cycleFails?: boolean;
  notReleased?: boolean;
  fixed?: {
    id: string;
    cycleNumber: string;
    letter: Letter;
    biological?: SterilizationReleaseRecord['biologicalIndicatorResult'];
  };
  noDelivery?: boolean;
  deliveredToday?: number;
  notes?: Record<string, string>;
};
type Round = {asset: AnyAsset; day: number; wave: Wave; patient?: string};
const waveKey = (day: number, wave: Wave) => `${day}|${wave}`;
const rounds = new Map<string, Round[]>();
const specials = new Map<string, Special>();
const plan = (a: AnyAsset, day: number, wave: Wave) => {
  const key = waveKey(day, wave);
  rounds.set(key, [...(rounds.get(key) || []), {asset: a, day, wave}]);
};
/** Rounds every `every` days from `first` back to ten days ago, skipping days kept for special events. */
const planEvery = (a: AnyAsset, first: number, every: number, skip: number[] = [], until = 10) => {
  for (let day = first, k = 0; day <= until; day += every, k++) {
    if (skip.some(s => Math.abs(s - day) < 2)) continue;
    // Yesterday's rounds came in at midday (delivered this morning); earlier ones in any wave.
    const wave = (day <= 1 ? 1 : (day + a.barcode.charCodeAt(6)) % 3) as Wave;
    plan(a, day, wave);
  }
};
const special = (day: number, wave: Wave, items: AnyAsset[], opts: Special) => {
  for (const a of items) plan(a, day, wave);
  specials.set(waveKey(day, wave), opts);
};

// The Sets: how busy each is, and where its last round ended.
planEvery(setOf('ORTHO-BASIC'), 1, 4, [16, 14]);
planEvery(setOf('LAP-GEN'), 3, 3);
planEvery(setOf('GYN-LAP'), 95, 30, [], 120);
planEvery(setOf('NEURO-01'), 3, 6, [9]);
planEvery(setOf('DELIVERY-01'), 1, 3, [4]);
planEvery(setOf('CSECTION-01'), 63, 200, [], 63);
planEvery(setOf('EPISIO-01'), 2, 3);
planEvery(setOf('ORTHO-HIP'), 2, 5);
planEvery(setOf('IVF-OPU'), 3, 4);
planEvery(setOf('LAP-CHOLE'), 2, 3, [9]);
planEvery(setOf('ER-SUTURE'), 2, 3, [16, 14]);
planEvery(setOf('ORTHO-KNEE'), 3, 5);
planEvery(setOf('URO-TUR'), 2, 5, [6]);
planEvery(setOf('GYN-HYST'), 2, 4);
planEvery(setOf('GEN-LAPAROT'), 2, 4, [6]);
planEvery(setOf('CSECTION-02'), 4, 4);
planEvery(setOf('NEURO-02'), 4, 7);
planEvery(setOf('ICU-TRACH'), 4, 6, [1]);
planEvery(setOf('IVF-ET'), 55, 200, [], 55);
planEvery(setOf('ER-MINOR'), 1, 3, [4]);
planEvery(setOf('VASC-01'), 2, 4, [4]);
planEvery(setOf('GYN-DC'), 4, 5, [1]);
planEvery(setOf('RESUS-ADULT'), 7, 7, [3]);
planEvery(setOf('RESUS-PAED'), 7, 7, [3]);
planEvery(setOf('THYR-01'), 3, 5, [], 14);
// Standalone instruments: their last release, and one earlier round for some.
standaloneSpecs.forEach((spec, i) => {
  if (spec.last === undefined) return;
  const tool = standalone[i];
  if (spec.shelf) shelfOverride.set(tool.id, spec.shelf);
  planEvery(tool, spec.last, spec.last > 40 ? 200 : 9 + (i % 4) * 3, [3], Math.max(10, spec.last));
});

// Special events.
/** A failed wash on washer 2 (A0 too low): washed again on washer 1. */
special(9, 0, [setOf('LAP-CHOLE'), setOf('NEURO-01')], {washFails: true});
/** A cycle that stopped (vacuum error): the load goes back to washing and through another sterilizer. */
special(4, 1, [setOf('VASC-01'), setOf('DELIVERY-01'), setOf('ER-MINOR')], {cycleFails: true});
/** Wet packs and a chemical indicator that did not turn: the load is not released and is processed again. */
special(6, 0, [setOf('GEN-LAPAROT'), setOf('URO-TUR')], {notReleased: true});
/** Released, then its spore test came back positive two days later: recalled (closed since). */
special(16, 0, [setOf('ORTHO-BASIC'), setOf('ER-SUTURE')], {
  fixed: {id: 'L-DEMO-0911', cycleNumber: '2026-0911', letter: 'B', biological: 'PENDING'},
});
/** ER-SUTURE back for the recall, and ORTHO-BASIC's next round (it had been used on a patient meanwhile). */
special(14, 1, [setOf('ER-SUTURE'), setOf('ORTHO-BASIC')], {
  notes: {'ER-SUTURE': 'Επιστροφή λόγω ανάκλησης φορτίου.'},
});
/** A device-numbered load (imported from the sterilizer's printout) released last night, still to be picked up. */
special(1, 2, [setOf('ICU-TRACH'), setOf('GYN-DC')], {
  fixed: {id: 'L-DEMO-0928', cycleNumber: '2026-0928', letter: 'A', biological: 'PASS'},
  noDelivery: true,
});
/** The plasma load whose spore test failed yesterday: an open recall. */
special(3, 1, [setOf('RESUS-ADULT'), setOf('RESUS-PAED'), standaloneAt('ΤΕΠ', ambu.bagAdult, 'IN_WASHING')], {});
/** Delivered this morning. */
specials.set(waveKey(1, 1), {...(specials.get(waveKey(1, 1)) || {}), deliveredToday: 200});

const waveOf = (day: number, wave: Wave) => ({
  at: (minutes: number) => later({d: day, m: 0}, minutes),
  ...WAVES[wave],
});
const chunk = <T>(list: T[], size: number) =>
  list.reduce<T[][]>((out, x, i) => (i % size ? out[out.length - 1].push(x) : out.push([x]), out), []);
const steamOrder = (day: number): Letter[] => (day >= 3 ? ['A', 'B', 'C'] : ['A', 'B']);
const BIOLOGICAL_DAYS = new Set([2, 9, 16, 23, 30, 37, 44, 51]);
const plasmaRecall: {load?: ProcessLoadRecord} = {};
/** Delivered after the wave: same afternoon, or next morning for the evening wave (yesterday's evening the same night). */
const deliveryTime = (day: number, wave: Wave, i: number): When =>
  wave < 2
    ? at(day, hm(WAVES[wave].deliver + i * 6))
    : day > 1
      ? at(day - 1, hm(WAVES[2].deliver + i * 6))
      : at(day, hm(21 * 60 + 5 + i * 4));

const processWave = (day: number, wave: Wave, list: Round[]) => {
  const w = waveOf(day, wave);
  const opts = specials.get(waveKey(day, wave)) || {};
  const morning = wave < 2;
  const staff = morning ? people.ster : people.ster2;
  // Dispatch and receipt (a batch per department).
  const byDepartment = new Map<string, Round[]>();
  list.forEach(r => byDepartment.set(departmentOf(r.asset), [...(byDepartment.get(departmentOf(r.asset)) || []), r]));
  let i = 0;
  for (const [department, group] of byDepartment) {
    const batchId = group.length > 1 ? `rb-${day}-${wave}-${department.length}${group[0].asset.id}` : undefined;
    group.forEach((r, j) => {
      const code = kindOf(r.asset) === 'SET' ? (r.asset as SetAsset).code : '';
      r.patient = send(r.asset, w.at(w.send + i * 4 + j), {note: opts.notes?.[code]});
      receive(r.asset, w.at(w.receive + i * 4 + j), {receiver: staff, ...(batchId ? {batchId} : {})});
    });
    i++;
  }
  const items = list.map(r => r.asset);
  // Washing, five to a load, alternating the washers.
  let washAt = w.wash;
  chunk(items, 5).forEach((group, n) => {
    const washer = day <= 1 || (day + wave + n) % 2 ? WASHERS.WD1 : WASHERS.WD2;
    if (opts.washFails && n === 0) {
      wash(group, w.at(washAt), WASHERS.WD2, staff, {
        failed: true,
        temperature: 86,
        a0: 2400,
        note: 'Χαμηλή θερμοκρασία απολύμανσης· A0 κάτω από 3000.',
      });
      wash(group, w.at(washAt + 62), WASHERS.WD1, staff);
      washAt += 62;
    } else wash(group, w.at(washAt + n * 4), washer, staff);
  });
  const shift = washAt - w.wash;
  // Assembly, packaging, then the sterilizers (steam, or plasma for the resuscitation equipment).
  const assemble = (group: AnyAsset[], from: number) =>
    group.forEach((a, n) => {
      prepare(a, w.at(from + n * 5), staff);
      pack(a, w.at(from + n * 5 + 14), staff, shelfFor(a));
    });
  assemble(items, w.prep + shift);
  const steam = items.filter(a => !lowTemperature(a));
  const plasma = items.filter(lowTemperature);
  const groups: Array<{letter: Letter; group: AnyAsset[]}> = [];
  const order = steamOrder(day);
  chunk(steam, 4).forEach((group, n) =>
    groups.push({letter: opts.fixed?.letter || order[(n + wave + day) % order.length], group}),
  );
  if (plasma.length) groups.push({letter: 'P', group: plasma});
  let loadAt = w.load + shift;
  groups.forEach(({letter, group}, n) => {
    const start = w.at(loadAt + n * 3);
    const record = load(group, start, letter, staff, opts.fixed && n === 0 ? opts.fixed : {});
    const minutes = STERILIZERS[letter].minutes;
    const end = later(start, minutes);
    if (opts.cycleFails && n === 0) {
      endCycle(record, later(start, 18), staff, {failed: true, note: 'Διακοπή κύκλου – σφάλμα κενού'});
      // Washed again, assembled again and through the other sterilizer.
      const again = later(start, 40);
      wash(group, again, WASHERS.WD1, staff);
      group.forEach((a, k) => {
        prepare(a, later(again, 25 + k * 5), staff);
        pack(a, later(again, 39 + k * 5), staff, shelfFor(a));
      });
      const second = load(group, later(again, 75), 'A', staff);
      endCycle(second, later(again, 75 + 45), staff, {indicator: 'PASS'});
      release(second, later(again, 75 + 70), people.supervisor, {shelf: shelfFor});
      loadAt += 150;
      return;
    }
    if (opts.notReleased && n === 0) {
      endCycle(record, end, staff, {indicator: 'FAIL'});
      release(record, later(end, 20), people.supervisor, {
        decision: 'REPROCESS',
        chemical: 'FAIL',
        packagingOk: false,
        note: 'Υγρές συσκευασίες· ο χημικός δείκτης δεν άλλαξε πλήρως χρώμα.',
      });
      const again = later(end, 35);
      wash(group, again, WASHERS.WD2, staff);
      group.forEach((a, k) => {
        prepare(a, later(again, 25 + k * 5), staff);
        pack(a, later(again, 39 + k * 5), staff, shelfFor(a));
      });
      const second = load(group, later(again, 70), 'B', staff);
      endCycle(second, later(again, 70 + 55), staff, {indicator: 'PASS'});
      release(second, later(again, 70 + 80), people.supervisor, {shelf: shelfFor});
      loadAt += 150;
      return;
    }
    endCycle(record, end, staff, {indicator: 'PASS'});
    const weekly = letter !== 'P' && n === 0 && BIOLOGICAL_DAYS.has(day);
    const biological =
      opts.fixed?.biological || (letter === 'P' || group.some(implant) || weekly ? 'PASS' : 'NOT_REQUIRED');
    const releaser = biological !== 'NOT_REQUIRED' ? people.supervisor : staff;
    release(record, later(end, 25), releaser, {biological, shelf: shelfFor});
    if (letter === 'P' && day === 3 && wave === 1) plasmaRecall.load = record;
  });
  if (opts.noDelivery) return;
  // Delivery: a batch per department.
  let k = 0;
  for (const [department, group] of byDepartment) {
    const batchId = group.length > 1 ? `db-${day}-${wave}-${department.length}${group[0].asset.id}` : undefined;
    group.forEach(r => {
      const when = opts.deliveredToday ? ago(opts.deliveredToday - k * 7) : deliveryTime(day, wave, k);
      deliver(r.asset, when, morning ? people.ster : people.ster2, batchId);
      k++;
    });
  }
};
// Oldest first, so each item's last release is the one it carries.
[...rounds.entries()]
  .map(([key, list]) => ({day: Number(key.split('|')[0]), wave: Number(key.split('|')[1]) as Wave, list}))
  .sort((a, b) => b.day - a.day || a.wave - b.wave)
  .forEach(({day, wave, list}) => processWave(day, wave, list));

// ---------------------------------------------------------------- the rounds still under way
const LONG = '134°C · 5 min · σύνολο 45 min';
// Yesterday: a load on AUT-02 (after its Bowie-Dick) still waiting for release, its spore test incubating.
const csection2 = setOf('CSECTION-02');
const neuro2 = setOf('NEURO-02');
[csection2, neuro2].forEach((a, i) => {
  send(a, at(2, `16:${10 + i * 25}`));
  receive(a, at(2, `17:${i ? 15 : '02'}`), {receiver: people.ster2});
});
wash([csection2, neuro2], at(2, '18:15'), WASHERS.WD1, people.ster2);
[csection2, neuro2].forEach((a, i) => {
  prepare(a, at(2, `19:${10 + i * 6}`), people.ster2);
  pack(a, at(2, `19:${26 + i * 6}`), people.ster2, 6);
});
const awaiting = load([csection2, neuro2], at(1, '07:05'), 'B', people.ster, {
  id: 'L-DEMO-0931',
  cycleNumber: '2026-0931',
});
endCycle(awaiting, at(1, '07:58'), people.ster);
awaiting.biologicalIndicatorResult = 'PENDING';
awaiting.note = 'Βιολογικός δείκτης σε επώαση.';

// ORTHO-KNEE: received and washed yesterday afternoon, waiting for assembly (one Langenbeck short).
const knee = setOf('ORTHO-KNEE');
send(knee, at(1, '16:05'));
receive(knee, at(1, '16:40'), {
  receiver: people.ster2,
  checkPerformed: true,
  expected: knee.expected,
  actual: knee.expected - 1,
  checkedCount: knee.expected - 1,
  checkResult: 'MISSING',
  checkNote: `Αναμενόμενα ${knee.expected} / παραλήφθηκαν ${knee.expected - 1}`,
});
knee.actual = knee.expected - 1;
wash([knee], at(1, '17:30'), WASHERS.WD1, people.ster2);

// Today, from the first cycle of the morning to the minute the Demo opens.
// AUT-01's first cycle: received last evening, released this morning (ready for pickup).
const lapGen = setOf('LAP-GEN');
const iCuMayoReady = standaloneAt('ΜΕΘ', K.mayo, 'READY_FOR_PICKUP');
[lapGen, iCuMayoReady].forEach((a, i) => {
  send(a, at(1, `17:${20 + i * 12}`));
  receive(a, at(1, `18:${i * 10 + 2}`), {receiver: people.ster2});
});
wash([lapGen, iCuMayoReady], at(1, '18:45'), WASHERS.WD1, people.ster2);
[lapGen, iCuMayoReady].forEach((a, i) => {
  prepare(a, at(1, `19:${20 + i * 6}`), people.ster2);
  pack(a, at(1, `19:${34 + i * 6}`), people.ster2, 6);
});
const a1 = load([lapGen], ago(190), 'A', people.ster, {cycleNumber: 'A1', program: LONG});
endCycle(a1, ago(145), people.ster, {indicator: 'PASS'});
release(a1, ago(120), people.supervisor, {biological: 'PASS', shelf: () => 6});
// AUT-02's first cycle today (after its Bowie-Dick): the ICU's scissors, released.
const b1 = load([iCuMayoReady], ago(128), 'B', people.ster, {cycleNumber: 'B1'});
endCycle(b1, ago(73), people.ster, {indicator: 'PASS'});
release(b1, ago(60), people.ster, {shelf: () => 6});

// AUT-02's second cycle today: ended, waiting for release (no spore test needed).
const ivfOpu = setOf('IVF-OPU');
const ivfCusco = standaloneAt('Μονάδα IVF', K.cusco, 'AWAITING_RELEASE');
const clipApplier = standaloneAt('Χειρουργείο', K.clipApplier, 'AWAITING_RELEASE');
const ivfNote = 'Επόμενη ωοληψία αύριο 08:00.';
[ivfOpu, ivfCusco, clipApplier].forEach((a, i) => {
  send(a, at(1, `15:${10 + i * 9}`), {note: a === ivfOpu ? ivfNote : undefined});
  receive(a, at(1, `15:${45 + i * 4}`), {receiver: people.ster});
});
wash([ivfOpu, ivfCusco, clipApplier], at(1, '16:25'), WASHERS.WD1, people.ster2);
[ivfOpu, ivfCusco, clipApplier].forEach((a, i) => {
  prepare(a, at(1, `17:${5 + i * 6}`), people.ster2);
  pack(a, at(1, `17:${20 + i * 6}`), people.ster2, a === ivfOpu ? 3 : 6);
});
const b2 = load([ivfOpu, ivfCusco, clipApplier], ago(70), 'B', people.ster, {cycleNumber: 'B2'});
endCycle(b2, ago(15), people.ster);

// In the sterilizer now: AUT-01's second cycle, started 25 minutes ago; it ends by itself at 45 minutes.
const gynHyst = setOf('GYN-HYST');
const genLaparot = setOf('GEN-LAPAROT');
const yankauer = standaloneAt('Χειρουργείο', K.yankauer, 'IN_STERILIZATION');
const uroTur = setOf('URO-TUR');
const thyroid = setOf('THYR-01');
send(gynHyst, at(1, '18:40'));
send(genLaparot, ago(215));
send(yankauer, ago(212));
send(uroTur, ago(205));
send(thyroid, ago(203));
receive(gynHyst, ago(175), {receiver: people.ster});
[genLaparot, yankauer, uroTur, thyroid].forEach((a, i) => receive(a, ago(168 - i * 3), {receiver: people.ster}));
wash([gynHyst, genLaparot, yankauer, uroTur, thyroid], ago(120), WASHERS.WD1, people.ster);
prepare(gynHyst, ago(78), people.ster);
prepare(genLaparot, ago(70), people.ster);
prepare(yankauer, ago(66), people.ster);
pack(gynHyst, ago(55), people.ster, 6);
pack(genLaparot, ago(50), people.ster, 3);
pack(yankauer, ago(47), people.ster, 6);
const open = load([gynHyst, genLaparot, yankauer], ago(25), 'A', people.ster, {cycleNumber: 'A2', program: LONG});
open.startedAtMs = -25;
// Packaging: assembled, waiting for their label.
prepare(uroTur, ago(20), people.ster);
prepare(thyroid, ago(10), people.ster);

// The second washer load of the morning: the neurosurgical Set (one short), a doctor's Set and two instruments.
const neuro1 = setOf('NEURO-01');
const arthro = setOf('ARTHRO-DR');
const gynPozzi = standaloneAt('Γυναικολογική Κλινική', K.pozzi, 'IN_PREPARATION');
const orthoHohmann = standaloneAt('Ορθοπεδική Κλινική', K.hohmann, 'IN_PACKAGING');
send(neuro1, ago(125));
receive(neuro1, ago(95), {
  receiver: people.ster,
  checkPerformed: true,
  expected: neuro1.expected,
  actual: neuro1.actual,
  checkedCount: neuro1.actual,
  checkResult: 'MISSING',
  checkNote: `Αναμενόμενα ${neuro1.expected} / παραλήφθηκαν ${neuro1.actual}`,
});
neuro1.actual = neuro1.expected - 1;
[arthro, gynPozzi, orthoHohmann].forEach((a, i) => {
  send(a, ago(130 - i * 4));
  receive(a, ago(92 - i * 2), {receiver: people.ster});
});
wash([neuro1, arthro, gynPozzi, orthoHohmann], ago(60), WASHERS.WD1, people.ster);
prepare(arthro, ago(38), people.ster, 'Σετ ιατρού· ελέγχθηκε παρουσία του επιμελητή.');
pack(arthro, ago(15), people.ster, 3);
prepare(orthoHohmann, ago(30), people.ster);

// Washing: just received.
const lapChole = setOf('LAP-CHOLE');
const erSuture = setOf('ER-SUTURE');
const edHolder = standaloneAt('ΤΕΠ', K.holder, 'IN_WASHING');
send(lapChole, ago(70));
receive(lapChole, ago(40), {
  receiver: people.ster,
  visibleDeviation: true,
  checkPerformed: true,
  expected: lapChole.expected,
  actual: lapChole.actual,
  checkedCount: lapChole.actual,
  checkResult: 'DAMAGE',
  checkNote: 'Φθαρμένη μόνωση σε λαπαροσκοπική λαβίδα.',
  setChecks: {containerOk: true, compositionOk: true, visualOk: false},
  itemChecks: membersOf(lapChole).map((tool, i) => ({
    toolId: tool.id,
    barcode: tool.barcode,
    status: i === 0 ? ('PROBLEM' as const) : ('OK' as const),
  })),
});
send(erSuture, ago(62), {patient: null});
// Brought by an ICU nurse for the Emergency Department: received with the reason.
receive(erSuture, ago(30), {
  receiver: people.ster,
  deliverer: people.icu,
  departmentMismatch: true,
  departmentMismatchReason: 'Παράδοση από τη ΜΕΘ για λογαριασμό του ΤΕΠ.',
});
// Brought without an electronic dispatch: the dispatch is written at receipt.
send(edHolder, ago(31), {atReceiptBy: people.ster, patient: null});
receive(edHolder, ago(30), {receiver: people.ster});

// Waiting at the door: sent electronically, not yet handed over.
const episio = setOf('EPISIO-01');
const deliveryMayo = standaloneAt('Αίθουσα Τοκετών', K.mayo, 'PENDING_STERILIZATION');
send(episio, ago(50), {patient: 'PT-2026-0041'});
send(deliveryMayo, ago(45));
const hip = setOf('ORTHO-HIP');
const hipPatient = send(hip, ago(120), {
  note: 'Το χρειαζόμαστε ξανά για χειρουργείο στις 14:00· παρακαλώ εντός 2 ωρών.',
});

// ---------------------------------------------------------------- recalls
const recallReason = 'Θετικός βιολογικός δείκτης (καλλιέργεια 48 ωρών)';
const recalledLoad = processLoads.find(l => l.id === 'L-DEMO-0911')!;
Object.assign(recalledLoad, {
  status: 'RECALLED',
  biologicalIndicatorResult: 'FAIL',
  recalledAt: `${dayText(14)} 09:05`,
  recallReason,
});
const orthoBasic = setOf('ORTHO-BASIC');
/** ORTHO-BASIC was used on a patient between the release and the recall: the patient is named in the case. */
const exposedPatient = movements.find(
  m => m.asset.startsWith(orthoBasic.barcode) && m.patientCode && m.at.startsWith(dayText(14)),
)?.patientCode;
[orthoBasic, erSuture].forEach(a =>
  move(
    a,
    at(14, '09:05'),
    'Αποδέσμευση',
    'Ανάκληση',
    `ΑΝΑΚΛΗΣΗ rcl-demo-0911 · φορτίο L-DEMO-0911 · ${recallReason}`,
    people.supervisor.name,
  ),
);
const plasmaLoad = plasmaRecall.load!;
const plasmaReason = 'Θετικός βιολογικός δείκτης στο πλάσμα (επώαση 24 ωρών)';
Object.assign(plasmaLoad, {
  status: 'RECALLED',
  biologicalIndicatorResult: 'FAIL',
  recalledAt: `${dayText(1)} 15:10`,
  recallReason: plasmaReason,
});
const resusAdult = setOf('RESUS-ADULT');
const resusPaed = setOf('RESUS-PAED');
const edBag = standaloneAt('ΤΕΠ', ambu.bagAdult, 'IN_WASHING');
[resusAdult, resusPaed, edBag].forEach(a =>
  move(
    a,
    at(1, '15:10'),
    'Αποδέσμευση',
    'Ανάκληση',
    `ΑΝΑΚΛΗΣΗ rcl-demo-plasma · φορτίο ${plasmaLoad.id} · ${plasmaReason}`,
    people.supervisor.name,
  ),
);
// The paediatric Set came back from the ICU last night (used on a patient); the ED bag was handed in this morning.
const paedPatient = send(resusPaed, at(1, '22:30'), {
  patient: 'PT-2026-0198',
  note: 'Το καρότσι ανάνηψης είναι χωρίς παιδικό σετ· επείγον.',
});
send(edBag, ago(80), {patient: null});
receive(edBag, ago(60), {receiver: people.ster});

export const recallCases: RecallCase[] = [
  {
    id: 'rcl-demo-0911',
    loadId: 'L-DEMO-0911',
    cycleNumber: '2026-0911',
    sterilizer: 'Κλίβανος Ατμού 02',
    reason: recallReason,
    openedAt: `${dayText(14)} 09:05`,
    openedByUserId: people.supervisor.id,
    openedByName: people.supervisor.name,
    status: 'CLOSED',
    closedAt: `${dayText(14)} 16:40`,
    items: [
      {
        ...loadItem(orthoBasic),
        currentState: orthoBasic.state,
        patientCode: exposedPatient,
        status: 'CLOSED',
        returnedAt: `${dayText(15)} 11:20`,
      },
      {...loadItem(erSuture), currentState: erSuture.state, status: 'CLOSED', returnedAt: `${dayText(14)} 11:50`},
    ],
  },
  {
    id: 'rcl-demo-plasma',
    loadId: plasmaLoad.id,
    cycleNumber: plasmaLoad.cycleNumber,
    sterilizer: plasmaLoad.equipment,
    reason: plasmaReason,
    openedAt: `${dayText(1)} 15:10`,
    openedByUserId: people.supervisor.id,
    openedByName: people.supervisor.name,
    status: 'OPEN',
    items: [
      // Still in the Emergency Department: to be brought back.
      {...loadItem(resusAdult), currentState: 'IN_DEPARTMENT', status: 'OUTSTANDING'},
      {
        ...loadItem(resusPaed),
        currentState: 'PENDING_STERILIZATION',
        patientCode: paedPatient,
        status: 'RETURNED',
        returnedAt: `${dayText(1)} 22:30`,
      },
      {...loadItem(edBag), currentState: 'IN_WASHING', status: 'REPROCESSING', returnedAt: '@-60'},
    ],
  },
];

// ---------------------------------------------------------------- counts in theatre
{
  const members = membersOf(hip);
  const lost = members[members.length - 1];
  counts.push({
    id: 'c-demo-ortho-hip',
    setId: hip.id,
    assetKind: 'SET',
    patientCode: hipPatient!,
    expected: members.length,
    counted: members.length - 1,
    result: 'MISSING',
    note: `Λείπουν: ${lost.barcode} ${lost.name}`,
    checkedToolIds: members.slice(0, -1).map(tool => tool.id),
    missing: [lost.barcode],
    mode: 'ITEM',
    at: '@-121',
    by: people.ortho.name,
    signed: true,
  });
  const vascular = setOf('VASC-01');
  const sent = movements.find(
    m => m.asset.startsWith(vascular.barcode) && m.patientCode && m.at.startsWith(dayText(2)),
  );
  if (sent)
    counts.push({
      id: 'c-demo-vasc',
      setId: vascular.id,
      assetKind: 'SET',
      patientCode: sent.patientCode!,
      expected: membersOf(vascular).length,
      counted: membersOf(vascular).length,
      result: 'OK',
      note: '',
      checkedToolIds: membersOf(vascular).map(tool => tool.id),
      missing: [],
      mode: 'ITEM',
      at: sent.at,
      by: people.or.name,
      signed: true,
    });
}

// ---------------------------------------------------------------- what else the history shows
// Out of use: the use-limit ones, the broken Farabeuf and its replacement in the vascular Set.
retired.forEach(tool =>
  move(
    tool,
    at(0, '00:00'),
    tool.department || 'Τμήμα',
    'Εκτός χρήσης',
    `Συμπλήρωση ορίου χρήσεων (${tool.maxUses}/${tool.maxUses}) · αυτόματα εκτός χρήσης`,
    people.ster.name,
  ),
);
movements.slice(-retired.length).forEach((m, i) => (m.at = retired[i].retiredAt!));
const vascular = setOf('VASC-01');
move(
  brokenFarabeuf,
  at(6, '10:10'),
  `Set ${vascular.barcode}`,
  'Εκτός χρήσης',
  'Απόσυρση · Βλάβη',
  people.supervisor.name,
);
move(
  newFarabeuf,
  at(6, '10:12'),
  'Απόθεμα',
  `Set ${vascular.barcode}`,
  `Αντικατάσταση εργαλείου ${brokenFarabeuf.barcode}`,
  people.supervisor.name,
);
move(
  brokenFarabeuf,
  at(6, '10:12'),
  `Set ${vascular.barcode}`,
  'Εκτός χρήσης',
  `Αντικατάσταση στη σύνθεση από ${newFarabeuf.barcode}`,
  people.supervisor.name,
);
// Taken out of their Sets.
takenOut.forEach((item, i) => {
  const tool = takenOutTools[i];
  move(
    tool,
    {d: 0, m: 0},
    `Set ${item.set.barcode}`,
    item.state === 'LOST' ? 'Απολεσθέντα' : 'Χαλασμένα / Service',
    item.state === 'LOST' ? 'Δήλωση απώλειας' : 'Αφαίρεση από σύνθεση · προς Service',
    people.ster.name,
  ).at = item.at;
});
// The thyroid Set made this month, and the doctor's Set registered last week.
move(
  thyroid,
  at(16, '11:30'),
  STER,
  thyroid.department,
  `Δημιουργία Σετ · ${membersOf(thyroid).length} εργαλεία`,
  people.supervisor.name,
);
move(
  arthro,
  at(8, '12:15'),
  STER,
  arthro.department,
  `Δημιουργία Σετ · ${membersOf(arthro).length} εργαλεία`,
  people.supervisor.name,
);
// A worn label replaced: the Set keeps answering to its old barcode.
move(erSuture, at(20, '09:40'), STER, STER, `Barcode S000301 → ${erSuture.barcode}`, people.supervisor.name);

// ---------------------------------------------------------------- issues
const issue = (
  id: string,
  a: AnyAsset,
  type: string,
  created: string,
  reportedBy: Person,
  note: string,
  resolved?: {by: Person; at: string; outcome?: Issue['outcome']},
  department = departmentOf(a),
): Issue => ({
  id,
  asset: label(a),
  type,
  status: resolved ? 'RESOLVED' : 'OPEN',
  created,
  department,
  note,
  reportedBy: reportedBy.name,
  ...(resolved
    ? {resolvedBy: resolved.by.name, resolvedAt: resolved.at, ...(resolved.outcome ? {outcome: resolved.outcome} : {})}
    : {}),
});
const damagedMayo = memberOf('ORTHO-BASIC', 'mayo');
const wornMetzenbaum = memberOf('VASC-01', 'metz', 1);
const wornGrasper = memberOf('LAP-CHOLE', 'lapGrasper');
const daysAgo = (days: number, time: string) => `${dayText(days)} ${time}`;
issues.push(
  issue('i1', neuro1, 'Έλλειψη', '@-94', people.ster, `Αναμενόμενα ${neuro1.expected} / παραλήφθηκαν ${neuro1.actual}`),
  issue(
    'i3',
    memberOf('DELIVERY-01', 'cordScissors'),
    'Φθορά',
    daysAgo(5, '11:40'),
    people.del,
    'Οξείδωση στην άρθρωση του ψαλιδιού ομφαλίου λώρου.',
  ),
  issue('i4', knee, 'Έλλειψη', daysAgo(1, '16:42'), people.ster2, 'Λείπει ένα άγκιστρο Langenbeck από τη σύνθεση.'),
  issue(
    'i5',
    wornGrasper,
    'Φθορά',
    '@-39',
    people.ster,
    'Φθαρμένη μόνωση σε λαπαροσκοπική λαβίδα 5mm.',
    undefined,
    lapChole.department,
  ),
  issue(
    'i6',
    setOf('ICU-TRACH'),
    'Service',
    daysAgo(5, '12:00'),
    people.icu,
    'Επισκευή ψαλιδιού από τον προμηθευτή. Επέστρεψε.',
    {
      by: people.supervisor,
      at: daysAgo(4, '09:30'),
    },
  ),
  issue(
    'i7',
    vascular,
    'Βλάβη',
    daysAgo(6, '09:40'),
    people.or,
    'Σπασμένο άγκιστρο Farabeuf· αντικαταστάθηκε από το Απόθεμα.',
    {
      by: people.supervisor,
      at: daysAgo(6, '10:15'),
    },
  ),
  issue('i-recent-1', gynHyst, 'Φθορά', daysAgo(1, '18:42'), people.gyn, 'Χαλαρή άρθρωση σε λαβίδα Kocher.'),
  issue('i-recent-2', setOf('ER-MINOR'), 'Έλλειψη', daysAgo(3, '18:45'), people.ed, 'Λείπει ένα ψαλίδι ραμμάτων.'),
  issue(
    'i8',
    damagedMayo,
    'Βλάβη',
    daysAgo(3, '15:10'),
    people.or,
    'Χαλαρή άρθρωση, δεν κόβει καθαρά.',
    undefined,
    'Χειρουργείο',
  ),
  issue(
    'i9',
    wornMetzenbaum,
    'Φθορά',
    daysAgo(2, '11:30'),
    people.ster,
    'Φθαρμένες λεπίδες στην άκρη.',
    undefined,
    'Χειρουργείο',
  ),
  ...takenOut.map((item, i) =>
    issue(
      `i${10 + i}`,
      takenOutTools[i],
      item.state === 'LOST' ? 'Απώλεια' : 'Βλάβη / Service',
      item.at,
      item.state === 'LOST' ? people.del : people.ster,
      item.state === 'LOST'
        ? 'Δεν επέστρεψε με το Σετ μετά τον τοκετό.'
        : 'Αποστείρωση · σύνθεση & προετοιμασία: μεταφέρθηκε στα χαλασμένα / Service.',
      undefined,
      item.set.department,
    ),
  ),
  issue('i13', erSuture, 'Φθορά', daysAgo(15, '13:20'), people.ed, 'Στομωμένο ψαλίδι ραμμάτων.', {
    by: people.ster,
    at: daysAgo(13, '10:05'),
  }),
  issue('i14', gynHyst, 'Έλλειψη', daysAgo(20, '08:50'), people.gyn, 'Λείπει ο διαστολέας Hegar.', {
    by: people.ster,
    at: daysAgo(19, '12:30'),
  }),
  issue('i15', retiredBag, 'Φθορά', daysAgo(3, '08:10'), people.icu, 'Η βαλβίδα του ασκού δεν κλείνει σωστά.', {
    by: people.supervisor,
    at: retiredBag.retiredAt!,
    outcome: 'RETIRED',
  }),
  issue(
    'i16',
    hip,
    'Έλλειψη',
    '@-119',
    people.ortho,
    `Λείπουν: ${membersOf(hip).slice(-1)[0].barcode} ${membersOf(hip).slice(-1)[0].name}`,
  ),
);
// The admin corrected a typo in one report.
Object.assign(
  issues.find(i => i.id === 'i8')!,
  {editedBy: people.admin.name, editedAt: daysAgo(3, '16:02')},
);

// ---------------------------------------------------------------- replacements and purchase orders
const orderLine = (kind: ToolSeed, quantity: number, reason: string, list: Tool[] = [], received?: number) => ({
  code: kind.code,
  name: kind.name,
  manufacturer: kind.manufacturer,
  quantity,
  ...(received !== undefined ? {received} : {}),
  reason,
  toolIds: list.map(tool => tool.id),
  barcodes: list.map(tool => tool.barcode),
});
// What arrived: new instruments put into Stock when the orders came in.
const arrived = (kind: ToolSeed, count: number, when: string) =>
  stockOf(kind, count, when.slice(0, 10)).map(tool => {
    move(
      tool,
      {d: 0, m: 0},
      'Προμηθευτής',
      'Απόθεμα',
      'Παραλαβή παραγγελίας · νέο εργαλείο στο Απόθεμα',
      people.supervisor.name,
    ).at = when;
    return tool;
  });
const lapArrived = arrived(K.lapGrasper, 2, '18/09/2026 08:45');
const masksArrived = arrived(ambu.mask4, 2, daysAgo(2, '10:30'));
export const purchaseOrders: PurchaseOrder[] = [
  {
    id: 'po-demo-4',
    number: 'ΠΑ-2026-004',
    status: 'OPEN',
    supplier: 'MedLine Surgical',
    note: 'Για το αγγειοχειρουργικό Σετ· να επιβεβαιωθεί η τιμή.',
    lines: [orderLine(K.metz, 2, 'Φθορά', [wornMetzenbaum])],
    createdAt: daysAgo(2, '11:45'),
    createdByName: people.supervisor.name,
  },
  {
    id: 'po-demo-3',
    number: 'ΠΑ-2026-003',
    status: 'PARTIAL',
    supplier: 'Hellas Medical Supplies',
    lines: [orderLine(ambu.mask4, 4, 'Απόθεμα', [], 2)],
    createdAt: daysAgo(12, '09:10'),
    createdByName: people.supervisor.name,
    orderedAt: daysAgo(12, '12:00'),
    receivedBarcodes: masksArrived.map(tool => tool.barcode),
  },
  {
    id: 'po-demo-2',
    number: 'ΠΑ-2026-002',
    status: 'ORDERED',
    supplier: 'Hellas Medical Supplies',
    note: 'Επείγον για το καρότσι ανάνηψης της ΜΕΘ.',
    lines: [orderLine(ambu.bagAdult, 1, 'Εκτός χρήσης', [retiredBag])],
    createdAt: '28/09/2026 10:05',
    createdByName: people.supervisor.name,
    orderedAt: '28/09/2026 12:30',
  },
  {
    id: 'po-demo-5',
    number: 'ΠΑ-2026-005',
    status: 'CANCELLED',
    supplier: 'MedLine Surgical',
    note: 'Διπλή καταχώριση· ακυρώθηκε.',
    lines: [orderLine(K.scalpel4, 3, 'Απόθεμα')],
    createdAt: daysAgo(9, '13:20'),
    createdByName: people.ster.name,
    cancelledAt: daysAgo(9, '13:40'),
  },
  {
    id: 'po-demo-1',
    number: 'ΠΑ-2026-001',
    status: 'RECEIVED',
    supplier: 'MedLine Surgical',
    lines: [orderLine(K.lapGrasper, 2, 'Εκτός χρήσης', retired.slice(0, 2), 2)],
    createdAt: '04/09/2026 09:20',
    createdByName: people.supervisor.name,
    orderedAt: '04/09/2026 11:00',
    receivedAt: '18/09/2026 08:45',
    receivedBarcodes: lapArrived.map(tool => tool.barcode),
  },
];

// ---------------------------------------------------------------- recycle bin (deleted 2 to 20 days ago)
const binTools = stockOf(K.mosquito, 0, '01/01/2026');
export const recycleBin: BinEntry[] = [
  {
    id: 'bin-demo-set',
    kind: 'SET',
    label: 'S000318 · ΣΕΤ ΒΙΟΨΙΑΣ ΜΑΣΤΟΥ',
    detail: 'Διαγραφή Σετ',
    payload: {
      set: {
        id: 's-bin-1',
        barcode: 'S000318',
        code: 'BREAST-BX',
        name: 'ΣΕΤ ΒΙΟΨΙΑΣ ΜΑΣΤΟΥ',
        department: 'Χειρουργείο',
        specialty: GEN,
        manufacturer: 'AESCULAP',
        state: 'IN_DEPARTMENT',
        expected: 0,
        actual: 0,
        category: SMALL,
        createdAt: '11/03/2019',
      },
      tools: binTools,
      toolsDeleted: false,
    },
    deletedAt: isoDate(dayOf(12)),
    deletedByName: people.admin.name,
  },
  {
    id: 'bin-demo-tool',
    kind: 'TOOL',
    label: 'T009001 · ΛΑΒΙΔΑ ΑΝΑΤΟΜΙΚΗ 16 CM',
    detail: 'Διπλή καταχώριση του ίδιου εργαλείου.',
    payload: {
      tools: [
        {
          id: 't-bin-1',
          barcode: 'T009001',
          code: K.dissect.code,
          name: K.dissect.name,
          specialty: GEN,
          manufacturer: K.dissect.manufacturer,
          mode: 'STOCK',
          state: 'IN_STOCK',
          uses: 0,
          sterilizations: 0,
        },
      ],
      toolsDeleted: true,
    },
    deletedAt: isoDate(dayOf(5)),
    deletedByName: people.supervisor.name,
  },
  {
    id: 'bin-demo-issue',
    kind: 'ISSUE',
    label: `Φθορά · ${label(wornGrasper)}`,
    detail: `${daysAgo(2, '08:15')} · ${people.or.name} · Διπλή αναφορά`,
    payload: {
      tools: [],
      toolsDeleted: false,
      issue: issue(
        'i-dup',
        wornGrasper,
        'Φθορά',
        daysAgo(2, '08:15'),
        people.or,
        'Φθαρμένη μόνωση σε λαπαροσκοπική λαβίδα 5mm.',
      ),
    },
    deletedAt: isoDate(dayOf(2)),
    deletedByName: people.admin.name,
  },
  {
    id: 'bin-demo-library',
    kind: 'LIBRARY',
    label: 'Ιατρικές Προμήθειες Θεσσαλίας',
    detail: 'suppliers',
    payload: {
      tools: [],
      toolsDeleted: false,
      library: {
        key: 'suppliers',
        item: {id: 'old-supplier', el: 'Ιατρικές Προμήθειες Θεσσαλίας', en: 'Thessaly Medical Supplies'},
      },
    },
    deletedAt: isoDate(dayOf(20)),
    deletedByName: people.admin.name,
  },
];

// ---------------------------------------------------------------- sterile dates from the last release
// What is sterile carries the dates of its last release; anything back in the flow has none.
for (const a of [...sets, ...tools]) {
  const last = lastRelease.get(a.id);
  if (last && (a.state === 'IN_DEPARTMENT' || a.state === 'READY_FOR_PICKUP')) {
    a.shelfLifeMonths = last.months;
    a.sterilizedOn = last.on;
    a.sterilizedTime = last.time;
    a.sterileUntil = last.until;
  }
}

// Histories are read newest first (live records are prepended); the repository sorts again once today's times are set.
const stamp = (value: string) => {
  const [date = '', time = '00:00'] = value.split(' ');
  const [day, month, year] = date.split('/');
  return `${year}${month}${day}${time}`;
};
movements.sort((a, b) => stamp(b.at).localeCompare(stamp(a.at)));
issues.sort((a, b) => stamp(b.created).localeCompare(stamp(a.created)));
receipts.sort((a, b) => stamp(b.at).localeCompare(stamp(a.at)));
deliveries.sort((a, b) => stamp(b.at).localeCompare(stamp(a.at)));
