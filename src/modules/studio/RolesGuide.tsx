import {Building2, Crown, Eye, ShieldCheck, Sparkles, Stethoscope} from 'lucide-react';
import type {ReactNode} from 'react';
import {useAppPreferences} from '../../core/AppPreferences';
import {hospitalRoleNames} from '../../config/demoRoles';

type Row = {
  icon: ReactNode;
  name: {el: string; en: string};
  who: {el: string; en: string};
  sees: {el: string; en: string};
  does: {el: string; en: string};
};

const rows: Row[] = [
  {
    icon: <Crown size={18} />,
    name: {el: 'Διαχειριστής πλατφόρμας', en: 'Platform owner'},
    who: {
      el: 'Ο ιδιοκτήτης του SurgiTrack. Δεν ανήκει σε νοσοκομείο.',
      en: 'The owner of SurgiTrack. Belongs to no hospital.',
    },
    sees: {el: 'Όλα τα νοσοκομεία, το Studio και το Demo.', en: 'All hospitals, Studio and the Demo.'},
    does: {
      el: 'Δημιουργεί νοσοκομεία, ορίζει τον Διαχειριστή κάθε νοσοκομείου και μπαίνει σε οποιοδήποτε νοσοκομείο. Μέσα σε νοσοκομείο, από το «Προβολή ως», βλέπει ό,τι βλέπει κάθε ρόλος.',
      en: 'Creates hospitals, names each hospital administrator and can enter any hospital. Inside a hospital, "view as" shows exactly what each role sees.',
    },
  },
  {
    icon: <Building2 size={18} />,
    name: hospitalRoleNames.ADMIN,
    who: {
      el: 'Τον δημιουργεί ο διαχειριστής πλατφόρμας. Δεν ανήκει σε τμήμα.',
      en: 'Created by the owner. Belongs to no department.',
    },
    sees: {
      el: 'Μόνο το δικό του νοσοκομείο: Επισκόπηση, όλα τα τμήματα και όλα τα δεδομένα του.',
      en: 'Only their own hospital: overview, all departments and all its data.',
    },
    does: {
      el: 'Τμήματα, σύνδεσμος εγγραφής, έγκριση χρηστών, ρόλοι, ορισμός Προϊσταμένου Αποστείρωσης, barcode, ρυθμίσεις. Δεν βλέπει άλλα νοσοκομεία.',
      en: 'Departments, signup link, user approval, roles, naming the Sterilization supervisor, barcodes, settings. Never sees other hospitals.',
    },
  },
  {
    icon: <ShieldCheck size={18} />,
    name: hospitalRoleNames.STERILIZATION_SUPERVISOR,
    who: {
      el: 'Χρήστης της Αποστείρωσης που ορίζει ο Διαχειριστής.',
      en: 'A Sterilization user named by the hospital administrator.',
    },
    sees: {
      el: 'Επισκόπηση νοσοκομείου, Αποστείρωση, Εργαλεία, Σετ, Απόθεμα, Αναφορές, Ιστορικό.',
      en: 'Hospital overview, Sterilization, instruments, Sets, Stock, reports, history.',
    },
    does: {
      el: 'Ό,τι ο Χρήστης Αποστείρωσης, και επιπλέον καταχωρεί εργαλεία και Σετ, εκδίδει barcode, αλλάζει τη σύνθεση των Σετ και διαχειρίζεται το Service.',
      en: 'Everything a Sterilization user does, plus registering instruments and Sets, issuing barcodes, changing Set contents and handling Service.',
    },
  },
  {
    icon: <Sparkles size={18} />,
    name: hospitalRoleNames.STERILIZATION,
    who: {el: 'Υπάλληλος της Αποστείρωσης.', en: 'Sterilization staff.'},
    sees: {
      el: 'Αποστείρωση, Εργαλεία, Σετ, Απόθεμα, Αναφορές, Ιστορικό όλου του νοσοκομείου.',
      en: 'Sterilization, instruments, Sets, Stock, reports and history of the whole hospital.',
    },
    does: {
      el: 'Παραλαβή, πλύσιμο, σύνθεση, κλίβανος, παράδοση και αναφορές προβλημάτων.',
      en: 'Receipt, cleaning, assembly, sterilization, delivery and problem reports.',
    },
  },
  {
    icon: <Stethoscope size={18} />,
    name: hospitalRoleNames.DEPARTMENT,
    who: {
      el: 'Υπάλληλος ενός τμήματος (π.χ. Χειρουργείο). Προϊστάμενος και απλός χρήστης έχουν τα ίδια.',
      en: 'Staff of one department (e.g. operating theatre). A supervisor and other staff have the same access.',
    },
    sees: {
      el: 'Μόνο τα Σετ και τα εργαλεία του τμήματός του, τις εκκρεμότητες και το ιστορικό του.',
      en: 'Only their department’s Sets and instruments, its issues and its history.',
    },
    does: {
      el: 'Αποστολή στην Αποστείρωση, παραλαβή και αναφορές προβλημάτων.',
      en: 'Sending to sterilization, receiving back and problem reports.',
    },
  },
  {
    icon: <Eye size={18} />,
    name: hospitalRoleNames.VIEWER,
    who: {
      el: 'Όποιος χρειάζεται να βλέπει χωρίς να αλλάζει: διεύθυνση, γραφείο ποιότητας, ελεγκτής, επιθεωρητής.',
      en: 'Anyone who needs to look without changing anything: management, quality office, auditor, inspector.',
    },
    sees: {
      el: 'Όλο το νοσοκομείο: Επισκόπηση, Εργαλεία, Σετ, Απόθεμα, Εκκρεμότητες, Αναφορές, Ιστορικό, Ιχνηλάτηση.',
      en: 'The whole hospital: Overview, Instruments, Sets, Stock, Issues, Reports, History, Traceability.',
    },
    does: {
      el: 'Τίποτα δεν αλλάζει: ούτε αποστολή, ούτε παραλαβή, ούτε αναφορά. Εκτυπώνει και εξάγει αναφορές. Δεν μπορεί να του δοθεί ενέργεια, ούτε από τα Δικαιώματα.',
      en: 'Changes nothing: no sending, receiving or reporting. Prints and exports reports. No action can be granted, not even in Permissions.',
    },
  },
];

/**
 * Who is who in SurgiTrack: the five kinds of hospital user, side by side, for whoever approves people and gives them a
 * role; the platform owner sees their own row too.
 */
export default function RolesGuide({owner = false}: {owner?: boolean}) {
  const {lang} = useAppPreferences();
  const L = (text: {el: string; en: string}) => (lang === 'el' ? text.el : text.en);
  return (
    <section className="roles-guide">
      <header>
        <span className="eyebrow">{lang === 'el' ? 'Ποιος είναι ποιος' : 'WHO IS WHO'}</span>
        <h2>{lang === 'el' ? 'Ρόλοι στο SurgiTrack' : 'Roles in SurgiTrack'}</h2>
        <p>
          {lang === 'el'
            ? 'Για όποιον εγκρίνει χρήστες: το προσωπικό της Αποστείρωσης παίρνει ρόλο Αποστείρωσης, όχι Τμήματος· ένας χρήστης Τμήματος βλέπει μόνο τα Σετ του δικού του τμήματος.'
            : "For whoever approves users: Sterilization staff get the Sterilization user role, not Department; a Department user sees only their own department's Sets."}
        </p>
      </header>
      <div className="roles-guide-table">
        <div className="roles-guide-head">
          <span>{lang === 'el' ? 'Ρόλος' : 'Role'}</span>
          <span>{lang === 'el' ? 'Ποιος είναι' : 'Who'}</span>
          <span>{lang === 'el' ? 'Τι βλέπει' : 'Sees'}</span>
          <span>{lang === 'el' ? 'Τι κάνει' : 'Does'}</span>
        </div>
        {rows
          .filter(row => owner || row.name.el !== 'Διαχειριστής πλατφόρμας')
          .map(row => (
            <div className="roles-guide-row" key={row.name.el}>
              <b>
                {row.icon}
                {L(row.name)}
              </b>
              <span>{L(row.who)}</span>
              <span>{L(row.sees)}</span>
              <span>{L(row.does)}</span>
            </div>
          ))}
      </div>
    </section>
  );
}
