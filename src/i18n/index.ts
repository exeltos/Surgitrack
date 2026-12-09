import {translateToEnglish} from '../core/glossary';

export type Lang = 'el' | 'en';

const readStoredLang = (): Lang => {
  try {
    return localStorage.getItem('surgitrack-lang') === 'en' ? 'en' : 'el';
  } catch {
    return 'el';
  }
};

let current: Lang = readStoredLang();

/** Called by the preferences provider whenever the language changes (before the re-render). */
export const setI18nLang = (lang: Lang) => {
  current = lang;
};
export const getI18nLang = () => current;
/** A name quoted inside a sentence: «…» in Greek, “…” in English. */
export const quoted = (text: string) => (current === 'en' ? `“${text}”` : `«${text}»`);

/** The English dictionary is loaded on demand, so Greek users don't download it. */
let en: Record<string, string> = {};
let englishLoad: Promise<void> | null = null;
export const loadEnglish = (): Promise<void> =>
  (englishLoad ??= import('./en').then(
    module => {
      en = module.en;
    },
    error => {
      englishLoad = null;
      throw error;
    },
  ));

/**
 * UI text in the current language. The Greek text is the key: in Greek it is shown as is, in
 * English it is looked up in the dictionary (falling back to the Greek). "{0}", "{1}"… in the
 * text are replaced by the extra arguments, so word order can differ between languages.
 */
export function tr(greek: string, ...args: Array<string | number | null | undefined>): string {
  const text = current === 'en' ? (en[greek] ?? greek) : greek;
  if (!args.length) return text;
  return text.replace(/\{(\d+)\}/g, (match, index: string) => {
    const value = args[Number(index)];
    return value === undefined || value === null ? '' : String(value);
  });
}

/**
 * Like tr(), for a Greek word with more than one English meaning in the app: the dictionary
 * entry "context|Greek" wins (e.g. "stage|Καθαρισμός" → "Cleaning", while "Καθαρισμός" alone is
 * the "Clear" button).
 */
export function trc(context: string, greek: string, ...args: Array<string | number | null | undefined>): string {
  if (current === 'en' && en[`${context}|${greek}`]) return tr(`${context}|${greek}`, ...args);
  return tr(greek, ...args);
}

/**
 * Stored texts written before a wording change («Set» in Greek text is now «Σετ», «καταχώρηση» «καταχώριση»): shown in the current wording in both
 * languages, so old and new records read alike.
 */
const RENAMED: Record<string, string> = {
  'Δημιουργία Set': 'Δημιουργία Σετ',
  'Εκτός Set': 'Εκτός Σετ',
  'Μεταφορά εργαλείου σε Set': 'Μεταφορά εργαλείου σε Σετ',
  'Αφαίρεση εργαλείου από Set': 'Αφαίρεση εργαλείου από Σετ',
  'Προσθήκη εργαλείου στη σύνθεση Set': 'Προσθήκη εργαλείου στη σύνθεση Σετ',
  'Καταχώρηση σε τμήμα': 'Καταχώριση σε τμήμα',
  'Η έλλειψη έγινε αποδεκτή τεκμηριωμένα και το Set προωθήθηκε με απόκλιση.':
    'Η έλλειψη έγινε αποδεκτή τεκμηριωμένα και το Σετ προωθήθηκε με απόκλιση.',
};
const renamed = (segment: string) => RENAMED[segment.trim()] ?? segment;

/** Record fields whose edits are written as «Πεδίο: «παλιό» → «νέο»» (core/editChanges.ts). */
const EDITED_FIELD =
  /^(Ονομασία|Κωδικός|Barcode|Τμήμα|Ειδικότητα|Κατασκευαστής|Κατηγορία|Σημειώσεις|Σειριακός αριθμός|Ημερομηνία αγοράς|Εγγύηση έως|Κόστος|Όριο χρήσεων|Έλεγχος φθοράς|Πολλές χρήσεις ανά χειρουργείο|Ιδιοκτησία|Ιδιοκτήτης): (.+)$/;

/**
 * Stored record text that carries numbers or names: "Φορτίο L-12" → "Load L-12". A pattern with " · " in it is
 * matched against the whole text, before the text is split into its " · " parts.
 */
const DATA_PATTERNS: Array<[RegExp, string]> = [
  [/^Χρωματικός μάρτυρας: όπως το Σετ · αλλαγή ταινίας$/, 'Colour marker: as the Set · change the tape'],
  [/^Χρωματικός μάρτυρας: κρατά την ταινία του$/, 'Colour marker: keeps its tape'],
  [/^Χρωματικός μάρτυρας: (.+)$/, 'Colour marker: $1'],
  [/^Νέο barcode · (.+)$/, 'New barcode · $1'],
  [/^Αποτυχία κύκλου (.+)$/, 'Cycle $1 failed'],
  [/^Φορτίο πλυντηρίου (.+)$/, 'Washer load $1'],
  [/^Αποτυχία στην αποδέσμευση φορτίου (.+)$/, 'Release of load $1 failed'],
  [/^Αποδέσμευση φορτίου (.+)$/, 'Load $1 released'],
  [/^Μη αποδέσμευση φορτίου (.+)$/, 'Load $1 not released'],
  [/^Φορτίο (.+)$/, 'Load $1'],
  [/^φορτίο (.+)$/, 'load $1'],
  [/^κύκλος (.+)$/, 'cycle $1'],
  [/^ΑΝΑΚΛΗΣΗ (.+)$/, 'RECALL $1'],
  [/^παρέδωσε (.+)$/, 'handed over by $1'],
  [/^παρέλαβε (.+)$/, 'received by $1'],
  [/^Ολοκλήρωση ελέγχου$/, 'Check completed'],
  // Older records say «χειρουργείου»: a count is any counting department's now.
  [/^Καταμέτρηση (?:χειρουργείου|εργαλείων) υπογεγραμμένη · (\d+)\/(\d+)$/, 'Instrument count signed · $1/$2'],
  [/^Λείπουν: (.+)$/, 'Missing: $1'],
  [/^Καθαρισμός ιστορικού · (\d+) εγγραφές$/, 'History clean-up · $1 entries'],
  [/^Ιστορικό κινήσεων$/, 'Movement history'],
  [/^Αντικατάσταση στη σύνθεση από (.+)$/, 'Replaced in the contents by $1'],
  [/^Αντικατάσταση εργαλείου (.+)$/, 'Replacement for instrument $1'],
  [/^Δημιουργία από (.+)$/, 'Created from $1'],
  [/^Αντίγραφο (.+)$/, 'Copy of $1'],
  [/^Επανέκδοση barcode$/, 'Barcode reissued'],
  [/^Διαγραφή Σετ και (\d+) εργαλείων$/, 'Set and $1 instruments deleted'],
  [/^Διαγραφή Σετ$/, 'Set deleted'],
  // Older records say «Stock».
  [/^(\d+) εργαλεία μεταφέρθηκαν στο (?:Stock|Απόθεμα)$/, '$1 instruments moved to Stock'],
  [/^(\d+) εργαλεία διαγράφηκαν μαζί$/, '$1 instruments deleted with it'],
  [/^Από το Σετ (.+)$/, 'From Set $1'],
  [/^(\d+) κύκλοι$/, '$1 cycles'],
  [/^συνθέσεις (\d+) Σετ$/, 'contents of $1 Sets'],
  [/^Δημιουργία (?:Set|Σετ)$/, 'Set created'],
  [/^(\d+) εργαλεία$/, '$1 instruments'],
  [/^Barcode (.+) → (.+)$/, 'Barcode $1 → $2'],
  [/^Αναμενόμενα (\d+) \/ παραλήφθηκαν (\d+)$/, 'Expected $1 / received $2'],
  [/^Αναμενόμενα (\d+) \/ καταμετρημένα (\d+)$/, 'Expected $1 / counted $2'],
  [/^Αποσύρθηκε \((.+)\)$/, 'Retired ($1)'],
  [/^Επίλυση: (.+)$/, 'Resolved: $1'],
  [/^Αναιρέθηκε η κίνηση: (.+)$/, 'Movement undone: $1'],
  [/^Αναίρεση: (.+)$/, 'Undone: $1'],
  [/^Το στάδιο «(.+)» απενεργοποιήθηκε$/, 'The “$1” stage was turned off'],
  [/^(.+): ενεργοποίηση$/, '$1: turned on'],
  [/^(.+): απενεργοποίηση$/, '$1: turned off'],
  [
    /^σύνθεση & προετοιμασία: αντικαταστάθηκε από (.+) και μεταφέρθηκε στα χαλασμένα \/ Service\.$/,
    'assembly: replaced by $1 and moved to Damaged / Service.',
  ],
  [
    /^Αντικαταστάθηκε από (.+) και μεταφέρθηκε στα χαλασμένα \/ Service\.$/,
    'Replaced by $1 and moved to Damaged / Service.',
  ],
  [/^Παραγγελία (.+)$/, 'Order $1'],
  [/^καταγραφή στην παραλαβή από (.+)$/, 'recorded at receipt by $1'],
  [/^−1 χρήση σε 1 εργαλείο$/, '−1 use on 1 instrument'],
  [/^−1 χρήση σε (\d+) εργαλεία$/, '−1 use on $1 instruments'],
  [/^−(\d+) χρήσεις \(clips\)$/, '−$1 uses (clips)'],
  [/^χωρίς χρήση: (.+)$/, 'not used: $1'],
  [/^Συμπλήρωση ορίου χρήσεων \((\d+)\/(\d+)\)$/, 'Usage limit reached ($1/$2)'],
  [/^(Καρτέλα Σετ|Καρτέλα Εργαλείου|Εφαρμογή κινητού): (.+)$/, '$1: $2'],
  [EDITED_FIELD, '$1: $2'],
  [/^«Ναι»$/, '“Yes”'],
  [/^«Όχι»$/, '“No”'],
  [/^Σετ (.+?): (.+)$/, 'Set $1: $2'],
  [/^(.+) \(ως (.+)\)$/, '$1 (as $2)'],
  // Sterilizer loads (load, in the sterilizer, end of cycle, release).
  [/^Κύκλος (.+) ολοκληρώθηκε$/, 'Cycle $1 completed'],
  [/^Φόρτωση στον (.+)$/, 'Loaded into $1'],
  [/^Αποδεσμεύτηκε$/, 'Released'],
  [/^Βιολογικός δείκτης επιτυχής$/, 'Biological indicator passed'],
  [/^Βιολογικός δείκτης ανεπιτυχής$/, 'Biological indicator failed'],
  // A sterilizer program's whole length: «134°C · 5 min · σύνολο 45 min».
  [/^σύνολο (.+)$/, 'total $1'],
];
/** The patterns that span several " · " parts, tried on the whole text first. */
const WHOLE_PATTERNS = DATA_PATTERNS.filter(([pattern]) => pattern.source.includes(' · '));

/**
 * A stored text as one known entry: a record wording («Διαγραφή Σετ» there is "Set deleted", not the button), a stage
 * (stored places are stages, never buttons: «Καθαρισμός» there is the Cleaning stage, not "Clear"), else the UI text.
 */
const known = (text: string) => hospitalNames[text] || en[`record|${text}`] || en[`stage|${text}`] || en[text];

/** The English names the hospital gave its own things (sterilizers, washers): stored records name them in Greek. */
let hospitalNames: Record<string, string> = {};
export function setHospitalNames(names: Array<{el?: string; en?: string}>) {
  hospitalNames = {};
  for (const {el, en: english} of names) if (el && english && el !== english) hospitalNames[el.trim()] = english;
}

const applyPattern = (text: string, patterns: Array<[RegExp, string]>, inner: (value: string) => string) => {
  for (const [pattern, english] of patterns) {
    if (pattern.test(text))
      return text.replace(pattern, (...m) => english.replace(/\$(\d)/g, (_, i) => inner(String(m[Number(i)]))));
  }
  return null;
};

// English quotes in English text: a value stored as «x» is shown as “x”.
const englishQuotes = (text: string) => text.replace(/«([^«»]*)»/g, '“$1”');

const translateSegment = (segment: string): string => {
  const trimmed = renamed(segment).trim();
  if (!trimmed || !/[\u0370-\u03ff\u1f00-\u1fff]/.test(trimmed)) return englishQuotes(segment);
  return englishQuotes(
    known(trimmed) || applyPattern(trimmed, DATA_PATTERNS, trDataSegment) || (translateToEnglish(trimmed) ?? trimmed),
  );
};
// Captured parts may themselves be translatable ("ως Χειρουργείο").
const trDataSegment = (value: string) => (current === 'en' ? translateSegment(value) : value);

/**
 * Text stored in records (movement steps, locations, issue types, notes written by the app) is
 * kept in Greek; in the English UI it is shown translated: the whole text if known, else each
 * " · "-separated part, using the UI dictionary, record patterns and the medical glossary.
 */
export function trData(text: string | null | undefined): string {
  if (!text) return text ?? '';
  if (current !== 'en')
    // Records written before «Stock» was renamed «Απόθεμα» still say Stock.
    return text
      .replace(/\bStock\b/g, 'Απόθεμα')
      .split(/( · )/)
      .map(renamed)
      .join('');
  const whole = renamed(text).trim();
  const exact = known(whole) || applyPattern(whole, WHOLE_PATTERNS, trData);
  if (exact) return exact;
  return text
    .split(/( · | → )/)
    .map(part => (part === ' · ' || part === ' → ' ? part : translateSegment(part)))
    .join('');
}
