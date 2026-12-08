import {departments, specialties, sterilizers, toolCategories, washers} from './libraries';

/**
 * Built-in Greek → English medical glossary (no external service), used to show names that
 * hospitals type in Greek — departments, specialties, library entries — in the English UI.
 * Matching ignores accents, case and extra spaces. A whole-name match wins; otherwise the name
 * is translated word by word, but only when every Greek word is known. Anything else stays as
 * the hospital wrote it.
 */

/** Uppercase, accent-free, single-spaced: "Αίθουσα  τοκετών" → "ΑΙΘΟΥΣΑ ΤΟΚΕΤΩΝ". */
export const normalizeGreek = (value: string) =>
  value
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLocaleUpperCase('el-GR')
    .replace(/\s*([/&,-])\s*/g, ' $1 ')
    .replace(/\s+/g, ' ')
    .trim();

/** Whole names (hospital departments, units, specialties, CSSD terms). */
const PHRASES: Array<[string, string]> = [
  // Departments and units
  ['Κεντρική Αποστείρωση', 'Central Sterile Services'],
  ['Αποστείρωση', 'Sterilization'],
  ['Τμήμα Αποστείρωσης', 'Sterilization Department'],
  ['Χειρουργείο', 'Operating Theatre'],
  ['Χειρουργεία', 'Operating Theatres'],
  ['Κεντρικό Χειρουργείο', 'Main Operating Theatre'],
  ['Χειρουργείο Ημέρας', 'Day Surgery'],
  ['Αίθουσα Τοκετών', 'Delivery Suite'],
  ['Μαιευτήριο', 'Maternity Unit'],
  ['Μαιευτική Κλινική', 'Obstetrics Ward'],
  ['Μαιευτική Γυναικολογική Κλινική', 'Obstetrics & Gynaecology Ward'],
  ['ΜΕΘ', 'ICU'],
  ['Μονάδα Εντατικής Θεραπείας', 'Intensive Care Unit'],
  ['ΜΕΝΝ', 'NICU'],
  ['Μονάδα Εντατικής Νοσηλείας Νεογνών', 'Neonatal Intensive Care Unit'],
  ['ΜΑΦ', 'HDU'],
  ['Μονάδα Αυξημένης Φροντίδας', 'High Dependency Unit'],
  ['ΜΕΘ Παίδων', 'Paediatric ICU'],
  ['ΤΕΠ', 'Emergency Department'],
  ['Τμήμα Επειγόντων Περιστατικών', 'Emergency Department'],
  ['Επείγοντα', 'Emergency'],
  ['Μονάδα IVF', 'IVF Unit'],
  ['Μονάδα Εξωσωματικής Γονιμοποίησης', 'IVF Unit'],
  ['Μονάδα Τεχνητού Νεφρού', 'Dialysis Unit'],
  ['Αιμοδυναμικό Εργαστήριο', 'Cardiac Catheterization Lab'],
  ['Ενδοσκοπικό Τμήμα', 'Endoscopy Unit'],
  ['Ενδοσκοπήσεις', 'Endoscopy'],
  ['Εξωτερικά Ιατρεία', 'Outpatient Clinics'],
  ['Ακτινολογικό Τμήμα', 'Radiology Department'],
  ['Ακτινολογικό', 'Radiology'],
  ['Μικροβιολογικό Εργαστήριο', 'Microbiology Laboratory'],
  ['Βιοϊατρική Υπηρεσία', 'Biomedical Engineering'],
  ['Βιοϊατρική Τεχνολογία', 'Biomedical Engineering'],
  ['Τεχνική Υπηρεσία', 'Technical Services'],
  ['Προμήθειες', 'Procurement'],
  ['Γραφείο Προμηθειών', 'Procurement Office'],
  ['Φαρμακείο', 'Pharmacy'],
  ['Αποθήκη', 'Warehouse'],
  ['Διοίκηση', 'Administration'],
  ['Νοσηλευτική Υπηρεσία', 'Nursing Service'],
  ['Διαχείριση', 'Administration'],
  ['Οδοντιατρείο', 'Dental Clinic'],
  ['Οδοντιατρική Κλινική', 'Dental Clinic'],
  // Specialties
  ['Γενική Χειρουργική', 'General Surgery'],
  ['Ορθοπεδική', 'Orthopaedics'],
  ['Ορθοπαιδική', 'Orthopaedics'],
  ['Γυναικολογία', 'Gynaecology'],
  ['Μαιευτική', 'Obstetrics'],
  ['Νευροχειρουργική', 'Neurosurgery'],
  ['Ουρολογία', 'Urology'],
  ['Καρδιοχειρουργική', 'Cardiac Surgery'],
  ['Θωρακοχειρουργική', 'Thoracic Surgery'],
  ['Αγγειοχειρουργική', 'Vascular Surgery'],
  ['Πλαστική Χειρουργική', 'Plastic Surgery'],
  ['Παιδοχειρουργική', 'Paediatric Surgery'],
  ['Οφθαλμολογία', 'Ophthalmology'],
  ['Ωτορινολαρυγγολογία', 'ENT'],
  ['ΩΡΛ', 'ENT'],
  ['Γναθοχειρουργική', 'Maxillofacial Surgery'],
  ['Στοματική και Γναθοπροσωπική Χειρουργική', 'Oral & Maxillofacial Surgery'],
  ['Λαπαροσκοπική Χειρουργική', 'Laparoscopic Surgery'],
  ['Ρομποτική Χειρουργική', 'Robotic Surgery'],
  ['Βαριατρική Χειρουργική', 'Bariatric Surgery'],
  ['Καρδιολογία', 'Cardiology'],
  ['Παθολογία', 'Internal Medicine'],
  ['Παιδιατρική', 'Paediatrics'],
  ['Νεογνολογία', 'Neonatology'],
  ['Αναισθησιολογία', 'Anaesthesiology'],
  ['Γαστρεντερολογία', 'Gastroenterology'],
  ['Πνευμονολογία', 'Pulmonology'],
  ['Δερματολογία', 'Dermatology'],
  ['Οδοντιατρική', 'Dentistry'],
  // Instrument categories and CSSD terms
  ['Λαβίδες', 'Forceps'],
  ['Ψαλίδια', 'Scissors'],
  ['Βελονοκάτοχα', 'Needle Holders'],
  ['Άγκιστρα', 'Retractors'],
  ['Διαστολείς', 'Dilators'],
  ['Λαπαροσκοπικά', 'Laparoscopic'],
  ['Ενδοσκοπικά', 'Endoscopic'],
  ['Νυστέρια', 'Scalpels'],
  ['Λαβές Νυστεριού', 'Scalpel Handles'],
  ['Αιμοστατικές Λαβίδες', 'Haemostatic Forceps'],
  ['Ανατομικές Λαβίδες', 'Dissecting Forceps'],
  ['Χειρουργικές Λαβίδες', 'Surgical Forceps'],
  ['Κοχλίες', 'Screws'],
  ['Πλάκες', 'Plates'],
  ['Τρυπάνια', 'Drills'],
  ['Περιέκτες', 'Containers'],
  ['Κοντέινερ', 'Containers'],
  ['Κλίβανος', 'Sterilizer'],
  ['Κλίβανος Ατμού', 'Steam Sterilizer'],
  ['Πλυντήριο', 'Washer-disinfector'],
  ['Πλυντικό Απολυμαντικό', 'Washer-disinfector'],
  ['Υπέρηχοι', 'Ultrasonic Cleaner'],
];

/** Single words, for names made of known parts ("Ουρολογική Κλινική" → "Urology Ward"). */
const WORDS: Array<[string, string]> = [
  ['Κλινική', 'Ward'],
  ['Τμήμα', 'Department'],
  ['Μονάδα', 'Unit'],
  ['Εργαστήριο', 'Laboratory'],
  ['Ιατρείο', 'Clinic'],
  ['Ιατρεία', 'Clinics'],
  ['Υπηρεσία', 'Service'],
  ['Αίθουσα', 'Room'],
  ['Αίθουσες', 'Rooms'],
  ['Κέντρο', 'Centre'],
  ['Κεντρική', 'Central'],
  ['Κεντρικό', 'Main'],
  ['Γενική', 'General'],
  ['Γενικό', 'General'],
  ['Α', 'A'],
  ['Β', 'B'],
  ['Γ', 'C'],
  ['Δ', 'D'],
  ['Ε', 'E'],
  ['Α΄', 'A'],
  ['Β΄', 'B'],
  ['Γ΄', 'C'],
  ['Παίδων', 'Paediatric'],
  ['Παιδιατρική', 'Paediatric'],
  ['Παιδοχειρουργική', 'Paediatric Surgery'],
  ['Χειρουργική', 'Surgical'],
  ['Χειρουργικό', 'Surgical'],
  ['Χειρουργείο', 'Operating Theatre'],
  ['Χειρουργεία', 'Operating Theatres'],
  ['Παθολογική', 'Internal Medicine'],
  ['Ορθοπεδική', 'Orthopaedic'],
  ['Ορθοπαιδική', 'Orthopaedic'],
  ['Γυναικολογική', 'Gynaecology'],
  ['Μαιευτική', 'Obstetrics'],
  ['Ουρολογική', 'Urology'],
  ['Νευροχειρουργική', 'Neurosurgery'],
  ['Νευρολογική', 'Neurology'],
  ['Καρδιολογική', 'Cardiology'],
  ['Καρδιοχειρουργική', 'Cardiac Surgery'],
  ['Θωρακοχειρουργική', 'Thoracic Surgery'],
  ['Αγγειοχειρουργική', 'Vascular Surgery'],
  ['Πλαστική', 'Plastic Surgery'],
  ['Οφθαλμολογική', 'Ophthalmology'],
  ['Οφθαλμιατρική', 'Ophthalmology'],
  ['Ωτορινολαρυγγολογική', 'ENT'],
  ['ΩΡΛ', 'ENT'],
  ['Γναθοχειρουργική', 'Maxillofacial Surgery'],
  ['Οδοντιατρική', 'Dental'],
  ['Πνευμονολογική', 'Pulmonology'],
  ['Γαστρεντερολογική', 'Gastroenterology'],
  ['Δερματολογική', 'Dermatology'],
  ['Νεφρολογική', 'Nephrology'],
  ['Αιματολογική', 'Haematology'],
  ['Ογκολογική', 'Oncology'],
  ['Ψυχιατρική', 'Psychiatry'],
  ['Αναισθησιολογικό', 'Anaesthesiology'],
  ['Αναισθησιολογικό Τμήμα', 'Anaesthesiology Department'],
  ['Ενδοσκοπικό', 'Endoscopy'],
  ['Ακτινολογικό', 'Radiology'],
  ['Μικροβιολογικό', 'Microbiology'],
  ['Βιοχημικό', 'Biochemistry'],
  ['Αιμοδοσία', 'Blood Bank'],
  ['Φαρμακείο', 'Pharmacy'],
  ['Αποθήκη', 'Warehouse'],
  ['Αποστείρωση', 'Sterilization'],
  ['Αποστείρωσης', 'Sterilization'],
  ['Ημέρας', 'Day'],
  ['Βραχείας', 'Short-Stay'],
  ['Νοσηλείας', 'Care'],
  ['Εντατικής', 'Intensive'],
  ['Θεραπείας', 'Care'],
  ['Νεογνών', 'Neonatal'],
  ['Ενηλίκων', 'Adult'],
  ['Επειγόντων', 'Emergency'],
  ['Επείγοντα', 'Emergency'],
  ['Τοκετών', 'Delivery'],
  ['Εξωτερικά', 'Outpatient'],
  ['και', '&'],
  ['/', '/'],
  ['&', '&'],
  ['-', '-'],
];

/** Instruments, Sets and equipment: the words their names are made of (catalogue order: the noun first). */
const INSTRUMENT_WORDS: Array<[string, string]> = [
  ['Σετ', 'Set'],
  ['Ψαλίδι', 'Scissors'],
  ['Λαβίδα', 'Forceps'],
  ['Άγκιστρο', 'Retractor'],
  ['Βελονοκάτοχο', 'Needle holder'],
  ['Ευθεία', 'straight'],
  ['Ευθύ', 'straight'],
  ['Κυρτό', 'curved'],
  ['Κυρτή', 'curved'],
  ['Ανατομική', 'dissecting'],
  ['Αιμοστατική', 'haemostatic'],
  ['Λαβή', 'Handle'],
  ['Νυστεριού', 'scalpel'],
  ['Σεντονιών', 'towel'],
  ['Τολυπίων', 'sponge'],
  ['Διαστολέας', 'Retractor'],
  ['Κοιλίας', 'abdominal'],
  ['Σωλήνας', 'Tube'],
  ['Αναρρόφησης', 'suction'],
  ['Ίριδος', 'iris'],
  ['Ραμμάτων', 'suture'],
  ['Κύπελλο', 'Bowl'],
  ['Ανοξείδωτο', 'stainless'],
  ['Νεφροειδές', 'Kidney dish'],
  ['Θυρεοειδούς', 'thyroid'],
  ['Αγγειολαβίδα', 'Vascular clamp'],
  ['Οστεοκόπτης', 'Bone cutter'],
  ['Οστεολαβίδα', 'Bone rongeur'],
  ['Ρίνη', 'Rasp'],
  ['Οστών', 'bone'],
  ['Ξέστρο', 'Curette'],
  ['Σφύρα', 'Mallet'],
  ['Σμίλη', 'Osteotome'],
  ['Ανασπαστήρας', 'Elevator'],
  ['Περιοστέου', 'periosteal'],
  ['Οπτική', 'Telescope'],
  ['Θήκη', 'Sheath'],
  ['Αρθροσκοπίου', 'arthroscope'],
  ['Σύλληψης', 'grasping'],
  ['Διπολική', 'bipolar'],
  ['Μικροχειρουργικής', 'microsurgical'],
  ['Επισιοτομής', 'episiotomy'],
  ['Κάτοπτρο', 'Speculum'],
  ['Κόλπου', 'vaginal'],
  ['Τραχήλου', 'cervical'],
  ['Διαστολείς', 'Dilators'],
  ['Μήτρας', 'uterine'],
  ['Υστερόμετρο', 'Uterine sound'],
  ['Υστεροσκόπιο', 'Hysteroscope'],
  ['Οδηγός', 'Guide'],
  ['Βελόνας', 'needle'],
  ['Βελόνα', 'Needle'],
  ['Ωοληψίας', 'oocyte retrieval'],
  ['Λαπαροσκοπική', 'Laparoscopic'],
  ['Λαπαροσκοπικό', 'Laparoscopic'],
  ['Λαπαροσκοπικής', 'laparoscopic'],
  ['Τροκάρ', 'Trocar'],
  ['Κλιπσοβάτο', 'Clip applier'],
  ['Ρεκτοσκοπίου', 'resectoscope'],
  ['Ηλεκτρόδιο', 'Electrode'],
  ['Αγκύλης', 'loop'],
  ['Τραχείας', 'tracheal'],
  ['Μονόδοντο', 'single-tooth'],
  ['Ασκός', 'Bag'],
  ['Αναζωογόνησης', 'resuscitation'],
  ['Παιδικός', 'paediatric'],
  ['Παιδικό', 'paediatric'],
  ['Νεογνικός', 'neonatal'],
  ['Μάσκα', 'Mask'],
  ['Σιλικόνης', 'silicone'],
  ['Βαλβίδα', 'Valve'],
  ['Αποθέματος', 'reservoir'],
  ['Λάμα', 'Blade'],
  ['Λαρυγγοσκοπίου', 'laryngoscope'],
  ['Βασικό', 'basic'],
  ['Ορθοπεδικό', 'orthopaedic'],
  ['Ισχίου', 'hip'],
  ['Γόνατος', 'knee'],
  ['Γυναικολογικής', 'gynaecological'],
  ['Λαπαροτομίας', 'laparotomy'],
  ['Νευροχειρουργικό', 'neurosurgical'],
  ['Συρραφής', 'suture'],
  ['Χολοκυστεκτομής', 'cholecystectomy'],
  ['Ουρολογικό', 'urology'],
  ['Υστεροσκόπησης', 'hysteroscopy'],
  ['Αρθροσκόπησης', 'arthroscopy'],
  ['Γενικής', 'general'],
  ['Κρανιοτομίας', 'craniotomy'],
  ['Τραχειοστομίας', 'tracheostomy'],
  ['Εμβρυομεταφοράς', 'embryo transfer'],
  ['Μικροεπεμβάσεων', 'minor procedures'],
  ['Αγγειοχειρουργικό', 'vascular'],
  ['Απόξεσης', 'D&C'],
  ['Θυρεοειδεκτομής', 'thyroidectomy'],
  ['Βιοψίας', 'biopsy'],
  ['Αναρροφητήρας', 'Aspirator'],
  ['Βλεννών', 'mucus'],
  ['Μαστού', 'breast'],
  ['Πλυντήριο', 'Washer'],
  ['Πλάσμα', 'Plasma'],
];

/** Runs of words that read as one (checked before the single words). */
const INSTRUMENT_RUNS: Array<[string, string]> = [
  ['Λαβίδα Ανατομική', 'Dissecting forceps'],
  ['Λαβίδα Χειρουργική', 'Surgical forceps'],
  ['Αιμοστατική Λαβίδα', 'Haemostatic forceps'],
  ['Άγκιστρο Ψηλάφησης', 'Probe hook'],
  ['Ομφαλίου Λώρου', 'umbilical cord'],
  ['Φυσιολογικού Τοκετού', 'normal delivery'],
  ['Καισαρικής Τομής', 'caesarean section'],
  ['Στοιχείο Εργασίας', 'Working element'],
  ['Κλίβανος Ατμού', 'Steam Sterilizer'],
  ['Κλίβανο Ατμού', 'Steam Sterilizer'],
  ['Ορθοπεδική Σφύρα', 'Orthopaedic mallet'],
];

const phraseMap = new Map<string, string>();
const wordMap = new Map<string, string>();
// The built-in libraries already carry their own English; they are part of the glossary too.
[...departments, ...specialties, ...toolCategories].forEach(item => {
  if (item.en && item.en !== item.el) phraseMap.set(normalizeGreek(item.el), item.en);
});
PHRASES.forEach(([el, en]) => phraseMap.set(normalizeGreek(el), en));
WORDS.forEach(([el, en]) => wordMap.set(normalizeGreek(el), en));
INSTRUMENT_WORDS.forEach(([el, en]) => {
  const key = normalizeGreek(el);
  if (!wordMap.has(key)) wordMap.set(key, en);
});
const runMap = new Map(INSTRUMENT_RUNS.map(([el, en]) => [normalizeGreek(el), en]));
// The library's sterilizers and washers, by their own English names.
[...sterilizers, ...washers].forEach(item => phraseMap.set(normalizeGreek(item.el), item.en));

const HEAD_NOUNS = new Set([
  'Ward',
  'Department',
  'Unit',
  'Laboratory',
  'Clinic',
  'Clinics',
  'Service',
  'Room',
  'Rooms',
  'Centre',
  'Set',
]);

const hasGreek = (value: string) => /[Ͱ-Ͽἀ-῿]/.test(value);

/** The English for a Greek name, or undefined when the glossary cannot translate all of it. */
export const translateToEnglish = (greek: string): string | undefined => {
  const key = normalizeGreek(greek);
  if (!key) return undefined;
  if (!hasGreek(key)) return greek.trim();
  const phrase = phraseMap.get(key);
  if (phrase) return phrase;
  const words = key.split(' ');
  const out: string[] = [];
  for (let i = 0; i < words.length; i++) {
    const word = words[i];
    const run = runMap.get(`${word} ${words[i + 1]}`);
    if (run) {
      out.push(run);
      i++;
      continue;
    }
    if (!hasGreek(word)) {
      out.push(word);
      continue;
    }
    const english = wordMap.get(word) ?? phraseMap.get(word);
    if (!english) return undefined;
    out.push(english);
  }
  // Greek puts the head noun first ("Τμήμα Επειγόντων", "Κλινική Παίδων"); English puts it last.
  if (out.length > 1 && HEAD_NOUNS.has(out[0])) out.push(out.shift()!);
  const english = out.join(' ').replace(/\s+/g, ' ').trim();
  return english.charAt(0).toUpperCase() + english.slice(1);
};

/**
 * What to show for a name in the current language: the stored English when it is a real
 * translation, else the glossary's, else the name as the hospital wrote it.
 */
export const localizedName = (greek: string, lang: 'el' | 'en', storedEnglish?: string) => {
  if (lang === 'el') return greek;
  if (storedEnglish && storedEnglish.trim() && storedEnglish !== greek) return storedEnglish;
  return translateToEnglish(greek) ?? greek;
};
