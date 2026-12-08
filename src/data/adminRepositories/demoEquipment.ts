import type {EquipmentTest, EquipmentTestKind, LibraryItem} from '../../core/libraries';
import {formatDate} from '../../core/displayDate';
import {demoMinutesAgo} from '../demoDates';

/** A test done `days` ago (0: today) at `time`, as records store it. */
const done = (
  id: string,
  kind: EquipmentTestKind,
  days: number,
  time: string,
  by: string,
  result: EquipmentTest['result'] = 'PASS',
  note?: string,
): EquipmentTest => {
  const day = new Date();
  day.setDate(day.getDate() - days);
  return {id, kind, result, at: `${formatDate(day)} ${time}`, by, ...(note ? {note} : {})};
};
/** A test done today, `minutes` before the Demo opens (before the day's first cycle). */
const doneToday = (id: string, kind: EquipmentTestKind, minutes: number, by: string): EquipmentTest => {
  const at = demoMinutesAgo(minutes);
  const pad = (n: number) => String(n).padStart(2, '0');
  return {id, kind, result: 'PASS', at: `${formatDate(at)} ${pad(at.getHours())}:${pad(at.getMinutes())}`, by};
};
const ster = 'Μαρία Παπαδοπούλου';
const supervisor = 'Σοφία Μαυρίδου';
const admin = 'Αριστείδης Φιλοκώστας';

/**
 * The Demo's sterilizers and washers, as a hospital runs them: two steam sterilizers with today's Bowie-Dick (the
 * first with the usual programs, the second with its own, ended by hand), a third in maintenance after a failed test, a plasma
 * sterilizer held to its spore test only (yesterday's came back positive: its last load is recalled), and two
 * washers, one broken down since yesterday. Dated from today, newest test first, so they always look current.
 */
export function demoSterilizers(): LibraryItem[] {
  return [
    {
      id: 'aut1',
      code: 'AUT-01',
      cyclePrefix: 'A',
      el: 'Κλίβανος Ατμού 01',
      en: 'Steam Sterilizer 01',
      // The usual programs, ended by hand; a cycle imported with its whole length («σύνολο 45 min») ends by itself.
      tests: [
        doneToday('t-aut1-bd0', 'BOWIE_DICK', 205, ster),
        done('t-aut1-bd1', 'BOWIE_DICK', 1, '06:35', ster),
        done('t-aut1-bi2', 'BIOLOGICAL', 2, '07:10', supervisor),
        done('t-aut1-lk3', 'LEAK', 3, '06:20', ster),
      ],
    },
    {
      id: 'aut2',
      code: 'AUT-02',
      cyclePrefix: 'B',
      el: 'Κλίβανος Ατμού 02',
      en: 'Steam Sterilizer 02',
      programs: ['134°C · 5 min', '121°C · 20 min', 'Prion · 134°C · 18 min'],
      cycleEnd: 'MANUAL',
      tests: [
        doneToday('t-aut2-bd0', 'BOWIE_DICK', 130, ster),
        done('t-aut2-bd1', 'BOWIE_DICK', 1, '06:50', ster),
        done('t-aut2-lk4', 'LEAK', 4, '06:30', ster),
        done('t-aut2-bi4', 'BIOLOGICAL', 4, '07:00', supervisor),
      ],
    },
    {
      id: 'aut3',
      code: 'AUT-03',
      cyclePrefix: 'C',
      el: 'Κλίβανος Ατμού 03',
      en: 'Steam Sterilizer 03',
      outOfService: {
        reason: 'MAINTENANCE',
        note: 'Αποτυχία Bowie-Dick· αναμονή τεχνικού για τη στεγανότητα της πόρτας.',
        since: `${formatDate(new Date(Date.now() - 2 * 864e5))} 07:05`,
        by: admin,
      },
      tests: [
        done('t-aut3-bd2', 'BOWIE_DICK', 2, '06:45', ster, 'FAIL', 'Ανομοιόμορφη αλλαγή χρώματος στο κέντρο.'),
        done('t-aut3-bd3', 'BOWIE_DICK', 3, '06:40', ster),
      ],
    },
    {
      id: 'plasma1',
      code: 'PLS-01',
      cyclePrefix: 'P',
      el: 'Πλάσμα STERRAD 100NX',
      en: 'STERRAD 100NX Plasma',
      programs: ['Standard · σύνολο 47 min', 'Flex · σύνολο 42 min'],
      cycleEnd: 'AUTO',
      tests: [
        done(
          't-pls1-bi1',
          'BIOLOGICAL',
          1,
          '15:05',
          supervisor,
          'FAIL',
          'Θετική καλλιέργεια μετά από 24 ώρες· ανάκληση του φορτίου.',
        ),
        done('t-pls1-bi8', 'BIOLOGICAL', 8, '08:15', ster),
      ],
    },
  ];
}

export function demoWashers(): LibraryItem[] {
  return [
    {
      id: 'wd1',
      code: 'WD-01',
      el: 'Πλυντήριο 1',
      en: 'Washer 1',
      tests: [
        doneToday('t-wd1-cl0', 'CLEANING', 210, ster),
        done('t-wd1-pr3', 'PROTEIN', 3, '06:25', ster),
        done('t-wd1-sp3', 'SPRAY', 3, '06:30', ster),
      ],
    },
    {
      id: 'wd2',
      code: 'WD-02',
      el: 'Πλυντήριο 2',
      en: 'Washer 2',
      outOfService: {
        reason: 'BREAKDOWN',
        note: 'Βλάβη αντλίας κυκλοφορίας· ειδοποιήθηκε η Βιοϊατρική Υπηρεσία.',
        since: `${formatDate(new Date(Date.now() - 864e5))} 14:20`,
        by: supervisor,
      },
      tests: [
        done('t-wd2-cl1', 'CLEANING', 1, '06:20', ster),
        done('t-wd2-pr5', 'PROTEIN', 5, '06:10', ster),
        done(
          't-wd2-pr9',
          'CLEANING',
          9,
          '06:05',
          ster,
          'FAIL',
          'Υπολείμματα στο δείκτη καθαρισμού· επανάληψη μετά τον καθαρισμό των φίλτρων.',
        ),
        done('t-wd2-sp9', 'SPRAY', 9, '06:00', ster),
      ],
    },
  ];
}
