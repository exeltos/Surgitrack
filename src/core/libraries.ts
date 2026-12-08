/** A sterilizer or washer taken out of use (a breakdown or maintenance): it cannot be chosen for a load until put back. */
export type OutOfService = {reason: 'BREAKDOWN' | 'MAINTENANCE'; note?: string; since: string; by: string};
/**
 * The tests of a sterilizer (the Bowie-Dick every day, the leak test and a spore test every week) and of a
 * washer-disinfector (the cleaning test every day, the protein residue test and the spray arms every week).
 */
export type EquipmentTestKind = 'BOWIE_DICK' | 'LEAK' | 'BIOLOGICAL' | 'CLEANING' | 'PROTEIN' | 'SPRAY';
/** Which kind of equipment has tests. */
export type TestedEquipment = 'STERILIZER' | 'WASHER';
export type EquipmentTest = {
  id: string;
  kind: EquipmentTestKind;
  result: 'PASS' | 'FAIL';
  /** When it was done, as records store it (08/10/2026 13:05). */
  at: string;
  by: string;
  note?: string;
};
export type LibraryItem = {
  id: string;
  el: string;
  en: string;
  active?: boolean;
  code?: string;
  /** A sterilizer's cycle letter (A, B…): its cycles are numbered A1, A2… each day. None set: by its place in the list. */
  cyclePrefix?: string;
  outOfService?: OutOfService;
  /** A sterilizer's tests, newest first (the last ones only). */
  tests?: EquipmentTest[];
  /** A sterilizer's programs, as offered when a load starts (none set: the usual ones, see sterilizerPrograms). */
  programs?: string[];
  /**
   * How a sterilizer's cycle ends: «AUTO» by itself at its program's whole-cycle length, «MANUAL» by «Τέλος κύκλου».
   * None set (before the choice existed): by itself wherever a program gives its length.
   */
  cycleEnd?: 'AUTO' | 'MANUAL';
  /**
   * The tests this sterilizer or washer is held to (Settings → Sterilization); none set: the usual ones for its
   * kind (a plasma sterilizer has no Bowie-Dick or vacuum leak test). See testKindsOf.
   */
  testKinds?: EquipmentTestKind[];
};
export const departments: LibraryItem[] = [
  {id: 'ster', code: 'STER', el: 'Κεντρική Αποστείρωση', en: 'Central Sterile Services'},
  {id: 'or', code: 'OR', el: 'Χειρουργείο', en: 'Operating Theatre'},
  {id: 'ortho', code: 'ORTHO', el: 'Ορθοπεδική Κλινική', en: 'Orthopaedic Ward'},
  {id: 'gyn', code: 'GYN', el: 'Γυναικολογική Κλινική', en: 'Gynaecology Ward'},
  {id: 'delivery', code: 'DEL', el: 'Αίθουσα Τοκετών', en: 'Delivery Suite'},
  {id: 'ivf', code: 'IVF', el: 'Μονάδα IVF', en: 'IVF Unit'},
  {id: 'icu', code: 'ICU', el: 'ΜΕΘ', en: 'ICU'},
  {id: 'ed', code: 'ED', el: 'ΤΕΠ', en: 'Emergency Department'},
  {id: 'biomed', code: 'BIO', el: 'Βιοϊατρική Υπηρεσία', en: 'Biomedical Engineering'},
  {id: 'proc', code: 'PROC', el: 'Προμήθειες', en: 'Procurement'},
];
export const specialties: LibraryItem[] = [
  {id: 'gen', el: 'Γενική Χειρουργική', en: 'General Surgery'},
  {id: 'ortho', el: 'Ορθοπεδική', en: 'Orthopaedics'},
  {id: 'gyn', el: 'Γυναικολογική', en: 'Gynaecology'},
  {id: 'neuro', el: 'Νευροχειρουργική', en: 'Neurosurgery'},
  {id: 'uro', el: 'Ουρολογία', en: 'Urology'},
  {id: 'anaes', el: 'Αναισθησιολογία', en: 'Anaesthesiology'},
];
export const manufacturers: LibraryItem[] = [
  {id: 'aesculap', el: 'AESCULAP', en: 'AESCULAP'},
  {id: 'dewimed', el: 'DEWIMED', en: 'DEWIMED'},
  {id: 'kls', el: 'KLS MARTIN', en: 'KLS MARTIN'},
  {id: 'storz', el: 'KARL STORZ', en: 'KARL STORZ'},
  {id: 'bbraun', el: 'B. BRAUN', en: 'B. BRAUN'},
  {id: 'ambu', el: 'AMBU', en: 'AMBU'},
];
export const suppliers: LibraryItem[] = [
  {id: 'medline', el: 'MedLine Surgical', en: 'MedLine Surgical'},
  {id: 'hellasmed', el: 'Hellas Medical Supplies', en: 'Hellas Medical Supplies'},
  {id: 'biotec', el: 'BioTech Service', en: 'BioTech Service'},
];
export const toolCategories: LibraryItem[] = [
  {id: 'forceps', el: 'Λαβίδες', en: 'Forceps'},
  {id: 'scissors', el: 'Ψαλίδια', en: 'Scissors'},
  {id: 'holders', el: 'Βελονοκάτοχα', en: 'Needle Holders'},
  {id: 'retractors', el: 'Άγκιστρα / Διαστολείς', en: 'Retractors'},
  {id: 'lap', el: 'Λαπαροσκοπικά', en: 'Laparoscopic'},
  {id: 'airway', el: 'Αναζωογόνηση / Αεραγωγός', en: 'Resuscitation / Airway'},
];
export const sterilizers: LibraryItem[] = [
  {id: 'aut1', code: 'AUT-01', cyclePrefix: 'A', el: 'Κλίβανος Ατμού 01', en: 'Steam Sterilizer 01'},
  {id: 'aut2', code: 'AUT-02', cyclePrefix: 'B', el: 'Κλίβανος Ατμού 02', en: 'Steam Sterilizer 02'},
];
export const washers: LibraryItem[] = [
  {id: 'wd1', code: 'WD-01', el: 'Πλυντήριο 1', en: 'Washer 1'},
  {id: 'wd2', code: 'WD-02', el: 'Πλυντήριο 2', en: 'Washer 2'},
];
/**
 * The Demo hospital's people (all names made up): the admin, Sterilization staff with their supervisor, one user
 * for each clinical department and a read-only viewer. The sample records name the same people.
 */
export const demoUsers = [
  {
    id: 'u-admin',
    name: 'Αριστείδης Φιλοκώστας',
    email: 'admin@surgitrack.demo',
    role: 'ADMIN',
    department: 'Κεντρική Αποστείρωση',
  },
  {
    id: 'u-ster',
    name: 'Μαρία Παπαδοπούλου',
    email: 'sterilization@surgitrack.demo',
    role: 'STERILIZATION',
    department: 'Κεντρική Αποστείρωση',
  },
  {
    id: 'u-ster-2',
    name: 'Γιώργος Αλεξανδρόπουλος',
    email: 'sterilization2@surgitrack.demo',
    role: 'STERILIZATION',
    department: 'Κεντρική Αποστείρωση',
  },
  {
    id: 'u-ster-sup',
    name: 'Σοφία Μαυρίδου',
    email: 'supervisor@surgitrack.demo',
    role: 'STERILIZATION',
    department: 'Κεντρική Αποστείρωση',
    supervisor: true,
  },
  {id: 'u-or', name: 'Νίκος Δημητρίου', email: 'or@surgitrack.demo', role: 'DEPARTMENT', department: 'Χειρουργείο'},
  {
    id: 'u-gyn',
    name: 'Ελένη Κωνσταντίνου',
    email: 'gyn@surgitrack.demo',
    role: 'DEPARTMENT',
    department: 'Γυναικολογική Κλινική',
  },
  {
    id: 'u-ortho',
    name: 'Παναγιώτης Σταθόπουλος',
    email: 'ortho@surgitrack.demo',
    role: 'DEPARTMENT',
    department: 'Ορθοπεδική Κλινική',
  },
  {
    id: 'u-del',
    name: 'Αικατερίνη Βλάχου',
    email: 'delivery@surgitrack.demo',
    role: 'DEPARTMENT',
    department: 'Αίθουσα Τοκετών',
  },
  {id: 'u-ivf', name: 'Χριστίνα Λαμπράκη', email: 'ivf@surgitrack.demo', role: 'DEPARTMENT', department: 'Μονάδα IVF'},
  {id: 'u-icu', name: 'Δέσποινα Καραγιάννη', email: 'icu@surgitrack.demo', role: 'DEPARTMENT', department: 'ΜΕΘ'},
  {id: 'u-ed', name: 'Κωνσταντίνος Ρήγας', email: 'ed@surgitrack.demo', role: 'DEPARTMENT', department: 'ΤΕΠ'},
  {
    id: 'u-viewer',
    name: 'Ιωάννα Τσακίρη',
    email: 'viewer@surgitrack.demo',
    role: 'VIEWER',
    department: 'Νοσηλευτική Υπηρεσία',
  },
] as const;
