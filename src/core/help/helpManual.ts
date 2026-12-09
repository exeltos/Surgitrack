import type {Permission} from '../permissions';

/** One chapter of a screen's manual: title and body, in both languages. */
type Chapter = {el: [string, string]; en: [string, string]};

export type ManualSection = {
  /** Route the section belongs to; the Help Center opens on the section of the current screen. */
  to: string;
  /** Shown only to users with this permission (the same one that opens the screen). */
  permission?: Permission;
  /** A record card rather than a menu page: the paths it covers (e.g. '/tools/'), no "Open screen". */
  detailOf?: string[];
  /** A screen opened from other pages rather than the menu: shown when one of them is in the menu. */
  openedFrom?: string[];
  /** A guide rather than a screen (no screen preview, no "Open screen"); `to` is only its id. */
  guide?: boolean;
  /** The platform owner's (Exeltos) alone: left out for everyone else, hospital administrators included. */
  ownerOnly?: boolean;
  title: {el: string; en: string};
  summary: {el: string; en: string};
  audience: {el: string; en: string};
  chapters: Chapter[];
  steps: {el: string[]; en: string[]};
  checks?: {el: string[]; en: string[]};
  tip?: {el: string; en: string};
  related?: string[];
};

/**
 * The screenshots of a screen section (public/help, taken from the demo hospital), in the order to try them:
 * in English the English shot (`<name>-en.jpg`) first, then the Greek one, which every screen section has.
 */
export const sectionImages = (to: string, lang: 'el' | 'en', base = import.meta.env.BASE_URL): string[] => {
  // One flat folder ('/department/home' → department-home.jpg), which the service worker keeps for offline use.
  const name = `${base}help/${to.replace(/^\//, '').replace(/\//g, '-')}`;
  return lang === 'en' ? [`${name}-en.jpg`, `${name}.jpg`] : [`${name}.jpg`];
};

export const helpManual: ManualSection[] = [
  {
    to: '/start',
    guide: true,
    title: {el: 'Ξεκινώντας', en: 'Getting started'},
    summary: {
      el: 'Η πρώτη σας σύνδεση, τι βλέπετε στην οθόνη και πού ζητάτε βοήθεια.',
      en: 'Your first sign-in, what you see on screen and where to ask for help.',
    },
    audience: {el: 'Όλοι οι χρήστες', en: 'All users'},
    chapters: [
      {
        el: [
          'Λογαριασμός',
          'Λογαριασμό ανοίγει μόνο ο διαχειριστής του νοσοκομείου σας. Αν σας έστειλε πρόσκληση ή σύνδεσμο εγγραφής, συμπληρώνετε όνομα, επώνυμο, τμήμα και συνθηματικό και βλέπετε αμέσως το όνομα χρήστη σας. Αν γραφτήκατε με τον κοινό σύνδεσμο του νοσοκομείου, πατήστε πρώτα «Επιβεβαίωση email» στο email που θα λάβετε. Συνδέεστε μόλις εγκρίνει ο διαχειριστής.',
        ],
        en: [
          'Account',
          'Only your hospital administrator opens accounts. If you got an invitation or a signup link, you fill in your first name, last name, department and password and see your username at once. If you signed up with the hospital’s shared link, first press “Confirm email” in the email you receive. You can sign in as soon as the administrator approves.',
        ],
      },
      {
        el: [
          'Πρώτη σύνδεση',
          'Μετά την έγκριση λαμβάνετε email «Η πρόσβασή σας στο SurgiTrack εγκρίθηκε» με το όνομα χρήστη σας (π.χ. GN1234) και τον ρόλο σας. Συνδεθείτε με το όνομα χρήστη (ή το email σας) και το συνθηματικό που ορίσατε στην εγγραφή: τουλάχιστον 10 χαρακτήρες, με ένα γράμμα και έναν αριθμό. Αν τον λογαριασμό τον δημιούργησε ο διαχειριστής, πατήστε «Ορισμός κωδικού» στο email.',
        ],
        en: [
          'First sign-in',
          'Once approved you get a “Your access to SurgiTrack was approved” email with your username (e.g. GN1234) and your role. Sign in with your username (or email) and the password you set when signing up: at least 10 characters, with a letter and a number. If the administrator created the account, press “Set password” in the email.',
        ],
      },
      {
        el: [
          'Η οθόνη σας',
          'Το μενού αριστερά δείχνει μόνο όσα επιτρέπει ο ρόλος σας, σε ομάδες: Καθημερινή εργασία, Εξοπλισμός, Ανάλυση, Διαχείριση. Μετά τη σύνδεση ανοίγει η Επισκόπηση, αν υπάρχει στο μενού σας· αλλιώς η πρώτη επιλογή του μενού (για ένα τμήμα, η «Αρχική»). Στο πεδίο σάρωσης της πάνω μπάρας σαρώνετε ή γράφετε barcode και ανοίγει αμέσως το Σετ ή το εργαλείο. Πάνω δεξιά: γλώσσα (EL/EN), «Οδηγός οθόνης» (η πυξίδα), Βοήθεια, προσβασιμότητα (μέγεθος κειμένου, αντίθεση), ειδοποιήσεις και το μενού του λογαριασμού σας με την αλλαγή κωδικού και την αποσύνδεση. Σε κινητό, το κουμπί «Σάρωση» κάτω δεξιά ανοίγει την εφαρμογή σάρωσης.',
        ],
        en: [
          'Your screen',
          'The menu on the left shows only what your role allows, in groups: Daily work, Equipment, Insight, Administration. After signing in the Overview opens if your menu has it; otherwise the first entry of your menu (for a department, “Home”). In the scan field of the top bar, scan or type a barcode and the Set or instrument opens at once. Top right: language (EL/EN), “Screen guide” (the compass), Help, accessibility (text size, contrast), notifications and your account menu with the password change and sign-out. On a phone, the “Scan” button at the bottom right opens the scanning app.',
        ],
      },
      {
        el: [
          'Οδηγός οθόνης',
          'Η πυξίδα της πάνω μπάρας ανοίγει, πάνω από την οθόνη, τι κάνει η οθόνη και τα πρώτα της βήματα. Κλείνει με «Το κατάλαβα»· το «Αναλυτικά στη Βοήθεια» ανοίγει αυτή τη σελίδα του οδηγού. Το νοσοκομείο μπορεί να κλείσει τους οδηγούς για όλους (Ρυθμίσεις → Γενικά → «Οδηγοί οθόνης»).',
        ],
        en: [
          'Screen guide',
          'The compass in the top bar opens, over the screen, what the screen does and its first steps. “Got it” closes it; “More in Help” opens this page of the guide. The hospital can turn the guides off for everyone (Settings → General → “Screen guides”).',
        ],
      },
      {
        el: [
          'Συγχρονισμός σε πολλές συσκευές',
          'Μπορείτε να δουλεύετε από πολλούς υπολογιστές, tablet και κινητά μαζί. Κάθε οθόνη παίρνει αμέσως ό,τι αποθήκευσαν ή διέγραψαν οι άλλες (ζωντανός συγχρονισμός)· αν η ζωντανή σύνδεση δεν είναι διαθέσιμη, ελέγχει κάθε 20 δευτερόλεπτα και μόλις επιστρέψετε στο παράθυρο. Αν δύο συσκευές αλλάξουν ταυτόχρονα το ίδιο Σετ ή εργαλείο, κρατιούνται και οι δύο αλλαγές όταν αφορούν διαφορετικά πεδία· αν αφορούν το ίδιο πεδίο, κρατιέται αυτή που αποθηκεύτηκε πρώτη και εμφανίζεται μήνυμα «Ταυτόχρονη αλλαγή από άλλη συσκευή» με το πεδίο.',
        ],
        en: [
          'Syncing across devices',
          'You can work from several computers, tablets and phones at once. Each screen takes what the others saved or deleted at once (live sync); when the live connection is not available it checks every 20 seconds and as soon as you come back to the window. If two devices change the same Set or instrument at the same time, both changes are kept when they concern different fields; when they concern the same field, the one saved first is kept and a “Changed on another device at the same time” message names the field.',
        ],
      },
      {
        el: [
          'Χωρίς δίκτυο',
          'Αν χαθεί το δίκτυο, εμφανίζεται κάτω στην οθόνη η ειδοποίηση «Χωρίς σύνδεση στο δίκτυο»: ό,τι καταχωρίσετε κρατιέται σε αυτή τη συσκευή και αποθηκεύεται μόλις επανέλθει η σύνδεση, ακόμη κι αν κλείσει η σελίδα (ανοίξτε την ξανά με τον ίδιο χρήστη). Η συσκευή κρατά αντίγραφο των δεδομένων του νοσοκομείου, ώστε η εφαρμογή να ανοίγει αμέσως και να φέρνει μόνο ό,τι άλλαξε· το αντίγραφο σβήνει με την αποσύνδεση και δεν χρησιμοποιείται αν είναι παλαιότερο από μία ημέρα.',
        ],
        en: [
          'Without a network',
          'If the network drops, a “No network connection” notice appears at the bottom of the screen: what you record is kept on this device and saved as soon as the connection is back, even if the page closes (open it again with the same user). The device keeps a copy of the hospital’s data, so the app opens at once and fetches only what changed; the copy is wiped at sign-out and not used when older than a day.',
        ],
      },
      {
        el: [
          'Η κατάσταση στην πάνω μπάρα',
          'Η πάνω μπάρα δείχνει «Ζωντανά» (πράσινο) ή «Συγχρονισμός» (γκρι, έλεγχος ανά 20 δευτερόλεπτα), «Αποθήκευση · N αλλαγές» όσο αποθηκεύονται και «Δεν αποθηκεύτηκε · νέα προσπάθεια» αν κάτι απέτυχε· κρατώντας τον δείκτη του ποντικιού από πάνω φαίνεται η ώρα της τελευταίας επικοινωνίας με τον διακομιστή.',
        ],
        en: [
          'The state in the top bar',
          'The top bar shows “Live” (green) or “Sync” (grey, checking every 20 seconds), “Saving · N changes” while saving and “Not saved · retrying” if something failed; hovering over it shows the time of the last contact with the server.',
        ],
      },
      {
        el: [
          'Κλείδωμα οθόνης',
          'Σε κοινόχρηστα tablet η οθόνη κλειδώνει όταν δεν χρησιμοποιείται για όσο όρισε το νοσοκομείο (προεπιλογή 15 λεπτά). Ξεκλειδώνει με το συνθηματικό του ίδιου χρήστη, ή άλλος χρήστης συνδέεται ως ο εαυτός του· ο συγχρονισμός συνεχίζει από πίσω και τίποτα δεν χάνεται.',
        ],
        en: [
          'Screen lock',
          'On shared tablets the screen locks when it is not used for the time the hospital set (15 minutes by default). It unlocks with the same user’s password, or another user signs in as themselves; syncing goes on behind it and nothing is lost.',
        ],
      },
      {
        el: [
          'Αλλαγές που δεν αποθηκεύτηκαν',
          'Αν φύγετε από μια σελίδα με στοιχεία που δεν έχετε αποθηκεύσει (νέο Σετ ή εργαλείο, επεξεργασία στοιχείων καρτέλας), η εφαρμογή ρωτά πρώτα «Υπάρχουν αλλαγές που δεν αποθηκεύτηκαν». Η επιλογή «Παραμονή» είναι η προεπιλεγμένη· «Έξοδος χωρίς αποθήκευση» τις απορρίπτει. Το ίδιο ισχύει για την αποσύνδεση· αν κλείσετε ή ανανεώσετε την καρτέλα, ρωτά ο φυλλομετρητής.',
        ],
        en: [
          'Unsaved changes',
          'If you leave a page with details you have not saved (a new Set or instrument, editing a card’s details), the app first asks “Some changes are not saved”. “Stay” is the default; “Leave without saving” discards them. The same goes for signing out; if you close or reload the tab, the browser asks.',
        ],
      },
      {
        el: [
          'Ξεχάσατε το συνθηματικό',
          'Στη σελίδα σύνδεσης πατήστε «Ξέχασα τον κωδικό» και γράψτε το email σας· θα λάβετε σύνδεσμο για νέο συνθηματικό. Μετά από πολλές λάθος προσπάθειες η σύνδεση κλειδώνει για 15 λεπτά. Ο διαχειριστής μπορεί επίσης να σας στείλει σύνδεσμο αλλαγής κωδικού.',
        ],
        en: [
          'Forgotten password',
          'On the sign-in page press “Forgot password” and enter your email; you will get a link to a new password. After many wrong attempts sign-in locks for 15 minutes. The administrator can also send you a password change link.',
        ],
      },
    ],
    steps: {
      el: [
        'Κρατήστε το όνομα χρήστη που εμφανίζεται μετά την εγγραφή.',
        'Μετά το email έγκρισης, συνδεθείτε με αυτό και το συνθηματικό σας.',
        'Ανοίξτε τη Βοήθεια (το βιβλίο πάνω δεξιά) σε κάθε οθόνη που δεν γνωρίζετε, ή την πυξίδα για τα πρώτα βήματα.',
      ],
      en: [
        'Keep the username shown after you sign up.',
        'After the approval email, sign in with it and your password.',
        'Open Help (the book icon, top right) on any screen you do not know, or the compass for its first steps.',
      ],
    },
    checks: {
      el: [
        'Βλέπετε το σωστό τμήμα και ρόλο; Αν όχι, ενημερώστε τον διαχειριστή του νοσοκομείου.',
        'Μην μοιράζεστε το συνθηματικό σας: κάθε κίνηση καταγράφεται με το όνομά σας.',
      ],
      en: [
        'Do you see the right department and role? If not, tell the hospital administrator.',
        'Do not share your password: every movement is recorded under your name.',
      ],
    },
    tip: {
      el: 'Η Βοήθεια ανοίγει πάντα στη σελίδα της οθόνης που βλέπετε. Για πρόσβαση, συνθηματικό ή δικαιώματα απευθυνθείτε στον διαχειριστή του νοσοκομείου· για τεχνικό πρόβλημα δείτε «Υποστήριξη».',
      en: 'Help always opens on the page of the screen you are on. For access, password or permissions ask the hospital administrator; for a technical problem see “Support”.',
    },
    related: ['/roles', '/handover', '/scan-app'],
  },
  {
    to: '/start-admin',
    guide: true,
    permission: 'studio.manage',
    openedFrom: ['/hospital'],
    title: {el: 'Στήσιμο νοσοκομείου', en: 'Setting up the hospital'},
    summary: {
      el: 'Ο οδηγός του διαχειριστή: τα βήματα με τη σειρά, από την πρώτη σύνδεση έως την πρώτη μέρα πραγματικής χρήσης.',
      en: 'The administrator’s guide: the steps in order, from the first sign-in to the first day of real use.',
    },
    audience: {el: 'Διαχειριστής νοσοκομείου', en: 'Hospital administrator'},
    chapters: [
      {
        el: [
          'Ο λογαριασμός σας',
          'Η Exeltos δημιουργεί το νοσοκομείο σας, ορίζει ποιες λειτουργίες έχει (π.χ. καταμέτρηση εργαλείων, δοκιμές εξοπλισμού, παραγγελίες) και τη ροή αποστείρωσης, και σας στέλνει πρόσκληση διαχειριστή. Από το email ορίζετε συνθηματικό και συνδέεστε. Αν το νοσοκομείο είναι σε δοκιμαστική περίοδο, όταν λήξει η εφαρμογή κλειδώνει μέχρι την ενεργοποίηση.',
        ],
        en: [
          'Your account',
          'Exeltos creates your hospital, sets which features it has (e.g. instrument count, equipment tests, orders) and its sterilization flow, and sends you an administrator invitation. From the email you set a password and sign in. If the hospital is on a trial, the app locks when it ends until activation.',
        ],
      },
      {
        el: [
          'Τμήματα και βιβλιοθήκες',
          'Στην Οργάνωση → Τμήματα προσθέστε όλα τα τμήματα (Χειρουργείο, ΜΕΘ, Κεντρική Αποστείρωση…) και ορίστε σε ποια ζητείται «Καταμέτρηση» και «Κωδ. ασθενούς». Στις Ρυθμίσεις → Βιβλιοθήκες ελέγξτε ειδικότητες, κατασκευαστές, κλιβάνους με τα προγράμματά τους, πλυντήρια και χρωματικούς μάρτυρες. Στις Ρυθμίσεις → Αποστείρωση διαλέξτε τις δοκιμές κάθε κλιβάνου και πλυντηρίου και την προεπιλεγμένη διάρκεια αποστείρωσης.',
        ],
        en: [
          'Departments and libraries',
          'In Organization → Departments add every department (Operating theatre, ICU, Central Sterile Services…) and set which ones need a “Count” and a “Patient code”. In Settings → Libraries check specialties, manufacturers, sterilizers with their programmes, washers and colour markers. In Settings → Sterilization choose the tests of each sterilizer and washer and the default sterile shelf life.',
        ],
      },
      {
        el: [
          'Εργαλεία και Σετ',
          'Ετοιμάστε το Excel με το «Πρότυπο Excel» της Μαζικής εισαγωγής (Σετ εργαλείων → «Μαζική εισαγωγή», ή Όλα τα εργαλεία → «Ενέργειες» → «Μαζική εισαγωγή»): μία γραμμή ανά εργαλείο, το όνομα του Σετ σε κάθε γραμμή του. Ελέγξτε την προεπισκόπηση και εισάγετε. Η Exeltos μπορεί να κάνει την εισαγωγή για εσάς και να ενοποιήσει τις ονομασίες των εργαλείων.',
        ],
        en: [
          'Instruments and Sets',
          'Prepare the Excel file with the “Excel template” of Bulk import (Instrument sets → “Bulk import”, or All instruments → “Actions” → “Bulk import”): one row per instrument, the Set name on each of its rows. Check the preview and import. Exeltos can run the import for you and unify the instrument names.',
        ],
      },
      {
        el: [
          'Προσωπικό',
          'Στην Οργάνωση → Χρήστες → «Προσθήκη χρήστη»: «Πρόσκληση ατόμου» για έναν έναν (email ή σύνδεσμος), «Κοινός σύνδεσμος νοσοκομείου» για πολλούς ή «Από αρχείο Excel ή CSV». Πρώτα τον Προϊστάμενο Αποστείρωσης, μετά Αποστείρωση και τμήματα. Εγκρίνετε τα αιτήματα (πορτοκαλί) με τον σωστό ρόλο και τμήμα.',
        ],
        en: [
          'Staff',
          'In Organization → Users → “Add user”: “Invite a person” one by one (email or link), “Hospital signup link” for many, or “From an Excel or CSV file”. First the Sterilization supervisor, then Sterilization and the departments. Approve the requests (orange) with the right role and department.',
        ],
      },
      {
        el: [
          'Εξοπλισμός',
          'Εκτυπωτής ετικετών barcode στην Αποστείρωση, σαρωτής barcode (USB ή Bluetooth, λειτουργεί ως πληκτρολόγιο) σε κάθε σημείο παράδοσης-παραλαβής, υπολογιστής ή tablet με Chrome ή Edge, και κινητά για την εφαρμογή σάρωσης. Αν οι κλίβανοι θα συνδεθούν, δείτε «Κλίβανοι & Συσκευές». Για το τμήμα πληροφορικής: η εφαρμογή επικοινωνεί μόνο με τον δικό της ιστότοπο και με το Supabase (https και wss στο *.supabase.co), δεν φορτώνει τίποτα από τρίτους και δεν ανοίγει μέσα σε ξένες σελίδες· αυτό το επιβάλλουν οι κεφαλίδες ασφαλείας του ιστότοπου.',
        ],
        en: [
          'Equipment',
          'A barcode label printer in Sterilization, a barcode scanner (USB or Bluetooth, works as a keyboard) at every handover point, a computer or tablet with Chrome or Edge, and phones for the scanning app. If sterilizers will be connected, see “Sterilizers & devices”. For the IT department: the app talks only to its own site and to Supabase (https and wss on *.supabase.co), loads nothing from third parties and does not open inside other sites; the site’s security headers enforce this.',
        ],
      },
      {
        el: [
          'Εκπαίδευση και έναρξη',
          'Εκπαιδεύστε το προσωπικό στο Demo: ίδιες οθόνες με δοκιμαστικά δεδομένα (την πρόσβαση Demo την ανοίγει η Exeltos). Κολλήστε ετικέτες στα Σετ και στα εργαλεία, ορίστε μέρα έναρξης και από εκείνη τη μέρα κάθε παράδοση και παραλαβή γίνεται με σάρωση.',
        ],
        en: [
          'Training and go-live',
          'Train staff in the Demo: the same screens with test data (Exeltos turns Demo access on). Label the Sets and instruments, set a start day and from that day every handover and receipt is done by scanning.',
        ],
      },
    ],
    steps: {
      el: [
        'Συνδεθείτε ως διαχειριστής από την πρόσκληση της Exeltos.',
        'Τμήματα, βιβλιοθήκες (κλίβανοι με προγράμματα, πλυντήρια) και δοκιμές εξοπλισμού.',
        'Μαζική εισαγωγή εργαλείων και Σετ.',
        'Προσκλήσεις και εγκρίσεις προσωπικού.',
        'Εκτυπωτής, σαρωτές, ετικέτες.',
        'Εκπαίδευση στο Demo και μέρα έναρξης.',
      ],
      en: [
        'Sign in as administrator from the Exeltos invitation.',
        'Departments, libraries (sterilizers with programmes, washers) and equipment tests.',
        'Bulk import of instruments and Sets.',
        'Staff invitations and approvals.',
        'Printer, scanners, labels.',
        'Training in the Demo and a start day.',
      ],
    },
    checks: {
      el: [
        'Όλα τα τμήματα υπάρχουν και είναι ενεργά.',
        'Τα Σετ έχουν σωστή σύνθεση και τμήμα.',
        'Κάθε χρήστης έχει ρόλο και τμήμα· τουλάχιστον ένας Προϊστάμενος Αποστείρωσης.',
        'Ο εκτυπωτής τυπώνει ετικέτα και ο σαρωτής ανοίγει το Σετ από την πάνω μπάρα.',
        'Μία δοκιμαστική αποστολή και παραλαβή ολοκληρώθηκε από τμήμα και Αποστείρωση.',
      ],
      en: [
        'Every department exists and is active.',
        'Sets have the right contents and department.',
        'Every user has a role and department; at least one Sterilization supervisor.',
        'The printer prints a label and the scanner opens the Set from the top bar.',
        'One test dispatch and receipt was completed by a department and Sterilization.',
      ],
    },
    tip: {
      el: 'Για οποιοδήποτε βήμα χρειάζεστε βοήθεια, γράψτε στην Exeltos στο info@exeltos.com (δείτε «Υποστήριξη»).',
      en: 'For help with any step, write to Exeltos at info@exeltos.com (see “Support”).',
    },
    related: ['/hospital', '/import', '/studio', '/roles'],
  },
  {
    to: '/roles',
    guide: true,
    title: {el: 'Ρόλοι: ποιος κάνει τι', en: 'Roles: who does what'},
    summary: {
      el: 'Οι πέντε ρόλοι του νοσοκομείου και τι βλέπει και κάνει ο καθένας.',
      en: 'The hospital’s five roles and what each one sees and does.',
    },
    audience: {el: 'Όλοι οι χρήστες', en: 'All users'},
    chapters: [
      {
        el: [
          'Διαχειριστής νοσοκομείου',
          'Ανοίγει λογαριασμούς και τμήματα (Οργάνωση), ρυθμίζει το νοσοκομείο (Ρυθμίσεις) και βλέπει όλες τις οθόνες. Μπορεί να δει την εφαρμογή όπως τη βλέπει κάθε ρόλος («Προβολή ως»).',
        ],
        en: [
          'Hospital administrator',
          'Opens accounts and departments (Organization), sets up the hospital (Settings) and sees every screen. They can view the app as each role sees it (“View as”).',
        ],
      },
      {
        el: [
          'Προϊστάμενος Αποστείρωσης',
          'Όσα κάνει ο Χρήστης Αποστείρωσης, και επιπλέον: καταχώριση και διαγραφή Σετ και εργαλείων, αλλαγή σύνθεσης, όρια χρήσεων, Επισκόπηση και Δείκτες απόδοσης. Τον ορίζει ο διαχειριστής.',
        ],
        en: [
          'Sterilization supervisor',
          'Everything a Sterilization user does, plus: registering and deleting Sets and instruments, changing Set contents, usage limits, the Overview and the KPIs. The administrator names them.',
        ],
      },
      {
        el: [
          'Χρήστης Αποστείρωσης',
          'Δουλεύει τη ροή της Κεντρικής Αποστείρωσης: παραλαβή, καθαρισμός, σύνθεση, συσκευασία, φόρτωση, αποδέσμευση, αποθήκευση και παράδοση, και βλέπει Εκκρεμότητες, μητρώα, Ιχνηλάτηση και Αναφορές.',
        ],
        en: [
          'Sterilization user',
          'Works the Central Sterile Services flow: Receipt, Cleaning, Assembly, Packaging, Loading, Release, Storage and Delivery, and sees Issues, the registers, Traceability and Reports.',
        ],
      },
      {
        el: [
          'Χρήστης τμήματος',
          'Βλέπει μόνο το δικό του τμήμα: την Αρχική, τα Σετ και τα μεμονωμένα εργαλεία του, τις Λήξεις, τις Εκκρεμότητες και το Ιστορικό του. Στέλνει στην Αποστείρωση, παραλαμβάνει όσα είναι έτοιμα και αναφέρει προβλήματα.',
        ],
        en: [
          'Department user',
          'Sees only their own department: Home, its Sets and standalone instruments, Expiry, its Issues and History. They send to Sterilization, collect what is ready and report problems.',
        ],
      },
      {
        el: [
          'Παρατηρητής',
          'Λογαριασμός μόνο προβολής (π.χ. Νοσηλευτική Διεύθυνση): βλέπει όλο το νοσοκομείο χωρίς να αλλάζει τίποτα.',
        ],
        en: [
          'Viewer',
          'A read-only account (e.g. the Nursing Directorate): sees the whole hospital and changes nothing.',
        ],
      },
    ],
    steps: {
      el: [
        'Δείτε τον ρόλο σας στο μενού του λογαριασμού (πάνω δεξιά).',
        'Αν σας λείπει μια οθόνη που χρειάζεστε, ζητήστε από τον διαχειριστή άλλο ρόλο ή δικαίωμα.',
      ],
      en: [
        'See your role in the account menu (top right).',
        'If a screen you need is missing, ask the administrator for another role or permission.',
      ],
    },
    tip: {
      el: 'Ο διαχειριστής βρίσκει το «Ποιος κάνει τι» στην Οργάνωση → «Ρόλοι & δικαιώματα».',
      en: 'The administrator finds “Who does what” in Organization → “Roles & permissions”.',
    },
    related: ['/start', '/hospital'],
  },
  {
    to: '/handover',
    guide: true,
    title: {el: 'Υπογραφή παράδοσης και παραλαβής', en: 'Handover and receipt signatures'},
    summary: {
      el: 'Πώς υπογράφει το άλλο πρόσωπο όταν ένα Σετ ή εργαλείο αλλάζει χέρια ανάμεσα σε τμήμα και Αποστείρωση.',
      en: 'How the other person signs when a Set or instrument changes hands between a department and Sterilization.',
    },
    audience: {el: 'Χρήστες τμήματος και Αποστείρωσης', en: 'Department and Sterilization users'},
    chapters: [
      {
        el: [
          'Ποιος υπογράφει',
          'Ο συνδεδεμένος χρήστης καταγράφεται αυτόματα για τη δική του πλευρά. Υπογράφει το άλλο πρόσωπο: στην «Παραλαβή» της Αποστείρωσης ο παραδίδων του τμήματος, στην «Παράδοση» ο παραλαμβάνων του τμήματος. Μία υπογραφή καλύπτει όσα είναι στην οθόνη· αν αλλάξουν μετά, ζητείται ξανά.',
        ],
        en: [
          'Who signs',
          'The signed-in user is recorded automatically for their own side. The other person signs: at Sterilization’s “Receipt” the department person handing over, at “Delivery” the department person collecting. One signature covers what is on screen; if that changes afterwards, it is asked for again.',
        ],
      },
      {
        el: [
          'Με κωδικό χρήστη και συνθηματικό',
          'Το άλλο πρόσωπο γράφει τον «Κωδικό χρήστη» και το «Συνθηματικό» του στην ίδια οθόνη και πατά «Υπογραφή». Μετά από πολλές λάθος προσπάθειες η υπογραφή κλειδώνει για 15 λεπτά.',
        ],
        en: [
          'With username and password',
          'The other person enters their “Username” and “Password” on the same screen and presses “Signature”. After many wrong attempts signing locks for 15 minutes.',
        ],
      },
      {
        el: [
          'Με «Το QR μου»',
          'Ο χρήστης τμήματος ανοίγει στο κινητό του την εφαρμογή σάρωσης → «Το QR μου». Το QR αλλάζει κάθε 30 δευτερόλεπτα και ισχύει μία φορά. Η Αποστείρωση το σαρώνει με τον σαρωτή στο πεδίο του κωδικού ή με «Σάρωση QR του άλλου προσώπου», αντί για κωδικό και συνθηματικό. Αν εμφανιστεί ότι έληξε ή χρησιμοποιήθηκε, ζητήστε να ανανεωθεί και σαρώστε ξανά.',
        ],
        en: [
          'With “My QR”',
          'The department user opens the scanning app on their phone → “My QR”. The QR changes every 30 seconds and works once. Sterilization scans it with the scanner into the username field or with “Scan the other person’s QR”, instead of a username and password. If it says it expired or was used, ask for it to be refreshed and scan again.',
        ],
      },
      {
        el: [
          'Τμήματα χωρίς έλεγχο',
          'Για τμήματα που το νοσοκομείο όρισε χωρίς έλεγχο στην παραλαβή ή στην παράδοση, δεν ζητείται υπογραφή: η οθόνη γράφει «Χωρίς υπογραφή · τμήμα χωρίς έλεγχο» και, στην παραλαβή, ποιος έκανε την ηλεκτρονική αποστολή. Ποια τμήματα είναι χωρίς έλεγχο το ρυθμίζει η Exeltos μαζί με τον διαχειριστή.',
        ],
        en: [
          'Departments without the check',
          'For departments the hospital set without the check at receipt or at delivery, no signature is asked: the screen says “No signature · department without the check” and, at receipt, who made the electronic dispatch. Exeltos sets which departments are without the check together with the administrator.',
        ],
      },
      {
        el: [
          'Άλλο τμήμα',
          'Αν ο υπογράφων ανήκει σε άλλο τμήμα από αυτό της παραλαβής ή της παράδοσης, η εφαρμογή το λέει. Όπου η πολιτική της μονάδας το επιτρέπει, γράφετε «Αιτιολόγηση εξαίρεσης» και συνεχίζετε· αλλιώς υπογράφει κάποιος του σωστού τμήματος.',
        ],
        en: [
          'Another department',
          'If the person signing belongs to a different department from the one of the receipt or delivery, the app says so. Where the unit’s policy allows it, you enter an “Exception reason” and go on; otherwise someone from the right department signs.',
        ],
      },
      {
        el: [
          'Εκκρεμεί φυσική παράδοση',
          'Ό,τι έστειλε ένα τμήμα ηλεκτρονικά αλλά δεν έχει φτάσει ακόμα φαίνεται στην «Παραλαβή» ως «Εκκρεμεί φυσική παράδοση», μέχρι να το σαρώσετε. Αν φτάσει κάτι που το τμήμα δεν έστειλε ηλεκτρονικά, η παραλαβή ανοίγει «Παραλαβή χωρίς ηλεκτρονική αποστολή» με «Καταγραφή και παραλαβή».',
        ],
        en: [
          'Physical handover pending',
          'What a department sent electronically but has not arrived yet shows at “Receipt” as “Physical handover pending”, until you scan it. If something arrives that the department did not send electronically, the receipt opens “Receipt without electronic dispatch” with “Record and receive”.',
        ],
      },
    ],
    steps: {
      el: [
        'Σαρώστε τα Σετ και τα εργαλεία της παράδοσης ή της παραλαβής.',
        'Το άλλο πρόσωπο υπογράφει: κωδικός χρήστη και συνθηματικό, ή «Το QR μου».',
        'Ολοκληρώστε· η κίνηση καταγράφεται με τα δύο ονόματα.',
      ],
      en: [
        'Scan the Sets and instruments of the handover or receipt.',
        'The other person signs: username and password, or “My QR”.',
        'Complete; the movement is recorded with both names.',
      ],
    },
    checks: {
      el: ['Υπογράφει το άλλο πρόσωπο, όχι ο συνδεδεμένος χρήστης.', 'Όσα είναι στην οθόνη είναι όσα αλλάζουν χέρια.'],
      en: ['The other person signs, not the signed-in user.', 'What is on screen is what actually changes hands.'],
    },
    tip: {
      el: 'Με «Το QR μου» κανείς δεν πληκτρολογεί συνθηματικό σε ξένη συσκευή: πιο γρήγορο και πιο ασφαλές.',
      en: 'With “My QR” nobody types a password on someone else’s device: quicker and safer.',
    },
    related: ['/sterilization', '/department', '/scan-app'],
  },
  {
    to: '/scan-app',
    guide: true,
    title: {el: 'Εφαρμογή σάρωσης (κινητό)', en: 'Scanning app (phone)'},
    summary: {
      el: 'Το SurgiTrack στο κινητό: μόνο οι σταθμοί σάρωσης που επιτρέπει ο ρόλος σας, σε πλήρη οθόνη και για το ένα χέρι.',
      en: 'SurgiTrack on the phone: only the scanning stations your role allows, full screen and for one hand.',
    },
    audience: {el: 'Όλοι οι χρήστες', en: 'All users'},
    chapters: [
      {
        el: [
          'Εγκατάσταση στο κινητό',
          'Ανοίξτε τη διεύθυνση της εφαρμογής σάρωσης στον φυλλομετρητή του κινητού και προσθέστε την στην αρχική οθόνη· ανοίγει έπειτα σαν εφαρμογή, με δική της σύνδεση. Από την πλήρη εφαρμογή σε κινητό, το κουμπί «Σάρωση» ανοίγει τους ίδιους σταθμούς.',
        ],
        en: [
          'Installing on the phone',
          'Open the scanning app’s address in the phone’s browser and add it to the home screen; it then opens like an app, with its own sign-in. From the full app on a phone, the “Scan” button opens the same stations.',
        ],
      },
      {
        el: [
          'Οι σταθμοί',
          'Τμήμα: «Το QR μου», «Αποστολή στην Αποστείρωση», «Παραλαβή από Αποστείρωση». Αποστείρωση: «Παραλαβή», «Φόρτωση κλιβάνου», «Αποδέσμευση», «Παράδοση». Για όλους: «Αναφορά βλάβης», «Αναζήτηση» και «Λίστες»· για τον διαχειριστή και τον Προϊστάμενο Αποστείρωσης και «Αναφορά» με την ημέρα της Αποστείρωσης. Κάθε σάρωση ακολουθεί τους ίδιους κανόνες και γράφεται στις ίδιες εγγραφές με την πλήρη εφαρμογή.',
        ],
        en: [
          'The stations',
          'Department: “My QR”, “Send to Sterilization”, “Pickup from Sterilization”. Sterilization: “Receipt”, “Sterilizer load”, “Release”, “Delivery”. For everyone: “Fault report”, “Search” and “Lists”; for the administrator and the Sterilization supervisor also “Report” with Sterilization’s day. Every scan follows the same rules and lands in the same records as the full app.',
        ],
      },
      {
        el: [
          'Τι περιμένει',
          'Κάθε σταθμός δείχνει έναν αριθμό με όσα περιμένουν εκεί, ώστε με μια ματιά να ξέρετε πού υπάρχει δουλειά. Κάτω, οι καρτέλες «Αρχική», «Αναζήτηση», «Λίστες» και «Λογαριασμός».',
        ],
        en: [
          'What is waiting',
          'Each station shows a number for what waits there, so one look tells you where there is work. At the bottom, the “Home”, “Search”, “Lists” and “Account” tabs.',
        ],
      },
      {
        el: [
          'Κάμερα ή σαρωτής',
          'Το «Σάρωση» ανοίγει την κάμερα για ένα barcode και κλείνει μόλις το διαβάσει. Μπορείτε επίσης να γράψετε το barcode ή να συνδέσετε σαρωτή Bluetooth: γράφει το barcode και Enter οπουδήποτε στην οθόνη.',
        ],
        en: [
          'Camera or scanner',
          '“Scan” opens the camera for one barcode and closes once it has read it. You can also type the barcode or connect a Bluetooth scanner: it types the barcode and Enter anywhere on the screen.',
        ],
      },
      {
        el: [
          'Παραλαβή από Αποστείρωση',
          'Στο τμήμα σαρώνετε τα αποστειρωμένα Σετ και εργαλεία που έφερε η Αποστείρωση και το πρόσωπο της Αποστείρωσης υπογράφει στο ίδιο κινητό με τον δικό του κωδικό και συνθηματικό. Είναι η ίδια παράδοση με την «Παράδοση» της Αποστείρωσης, καταγραμμένη από την πλευρά του τμήματος.',
        ],
        en: [
          'Pickup from Sterilization',
          'At the department you scan the sterile Sets and instruments Sterilization brought, and the Sterilization person signs on the same phone with their own username and password. It is the same handover as Sterilization’s “Delivery”, recorded from the department’s side.',
        ],
      },
    ],
    steps: {
      el: [
        'Προσθέστε την εφαρμογή σάρωσης στην αρχική οθόνη του κινητού.',
        'Συνδεθείτε με το όνομα χρήστη και το συνθηματικό σας.',
        'Πατήστε τον σταθμό που χρειάζεστε και σαρώστε.',
      ],
      en: [
        'Add the scanning app to the phone’s home screen.',
        'Sign in with your username and password.',
        'Press the station you need and scan.',
      ],
    },
    tip: {
      el: 'Μια νέα έκδοση φορτώνει στην οθόνη των σταθμών, ποτέ στη μέση μιας σάρωσης.',
      en: 'A new version loads on the stations screen, never in the middle of a scan.',
    },
    related: ['/handover', '/department', '/sterilization'],
  },
  {
    to: '/asset-card',
    detailOf: ['/tools/', '/sets/'],
    permission: 'asset.detail.view',
    title: {el: 'Καρτέλα Σετ / εργαλείου', en: 'Set / instrument card'},
    summary: {
      el: 'Όλα όσα αφορούν ένα Σετ ή εργαλείο: στοιχεία, σύνθεση, ιστορικό, φωτογραφίες, χρήσεις και ενέργειες.',
      en: 'Everything about one Set or instrument: details, contents, history, photos, uses and actions.',
    },
    audience: {
      el: 'Όλοι οι χρήστες (οι ενέργειες εξαρτώνται από τον ρόλο)',
      en: 'All users (actions depend on the role)',
    },
    chapters: [
      {
        el: [
          'Στοιχεία',
          'Αριστερά φαίνονται barcode, κωδικός, τμήμα, ειδικότητα, κατασκευαστής, ιδιοκτησία, χρωματικός μάρτυρας, τύπος χρήσης, ημερομηνία αποστείρωσης και λήξη. Όσοι έχουν δικαίωμα τα αλλάζουν με «Επεξεργασία».',
        ],
        en: [
          'Details',
          'On the left: barcode, code, department, specialty, manufacturer, ownership, colour marker, usage type, sterilization date and expiry. Users with the right can change them with “Edit”.',
        ],
      },
      {
        el: [
          'Χρήσεις και όρια',
          'Ο «Τύπος χρήσης» είναι «Χωρίς όριο», «Περιορισμένων χρήσεων» ή «Χρήσεις με έλεγχο φθοράς». Για εργαλεία περιορισμένων χρήσεων φαίνεται το υπόλοιπο· κάθε αποστολή μετά από χρήση αφαιρεί μία χρήση (ή όσες γράψατε για ένα εργαλείο clips) και στο μηδέν το εργαλείο τίθεται αυτόματα εκτός χρήσης. Δείτε «Χρήσεις εργαλείων: όριο, φθορά, clips».',
        ],
        en: [
          'Uses and limits',
          'The “Usage type” is “No limit”, “Limited-use” or “Uses with a wear check”. Limited-use instruments show what is left; each dispatch after use takes one use (or as many as you entered for a clip applier) and at zero the instrument is taken out of use automatically. See “Instrument uses: limits, wear checks, clips”.',
        ],
      },
      {
        el: [
          'Ιστορικό και φωτογραφίες',
          'Οι καρτέλες Ιστορικό, Εκκρεμότητες, Σύνοψη και Σημειώσεις (και Σύνθεση στα Σετ) δείχνουν κάθε κίνηση και αναφορά προβλήματος. Οι φωτογραφίες ανοίγουν από την κάρτα στοιχείων («Άνοιγμα φωτογραφιών»).',
        ],
        en: [
          'History and photos',
          'The History, Issues, Summary and Notes tabs (and Contents on Sets) show every movement and problem report. Photos open from the details card (“Open photos”).',
        ],
      },
      {
        el: [
          'Ενέργειες',
          'Ανάλογα με τον ρόλο: αποστολή προς Αποστείρωση, εκτύπωση barcode και, στο κουμπί «Ενέργειες», αναφορά προβλήματος, διαχείριση (τμήμα, Service, απώλεια· στα εργαλεία και Σετ ή Απόθεμα, στα Σετ και επιστροφή) και «Νέο barcode» όταν η ετικέτα χάθηκε ή φθάρηκε. Μια ενέργεια διαχείρισης αναιρείται από την ειδοποίηση για λίγα δευτερόλεπτα· το ιστορικό κρατά και την αναίρεση.',
        ],
        en: [
          'Actions',
          'Depending on the role: send to Sterilization, print the barcode and, under “Actions”, report a problem, manage (department, Service, loss; for instruments also Set or Stock, for Sets also return) and “New barcode” when the label is lost or worn. A management action can be undone from its notice for a few seconds; the history keeps the undo too.',
        ],
      },
      {
        el: [
          'Προηγούμενη και επόμενη καρτέλα',
          'Όταν ανοίγετε μια καρτέλα από λίστα (Σετ, Όλα τα εργαλεία, Μεμονωμένα, Απόθεμα), δίπλα στο «Πίσω στη λίστα» φαίνεται π.χ. «3 από 24» με βελάκια ‹ ›. Περνάτε στην προηγούμενη ή την επόμενη καρτέλα με τη σειρά και τα φίλτρα της λίστας, και από το πληκτρολόγιο με Alt+← / Alt+→. Το «Πίσω στη λίστα» επιστρέφει πάντα στη λίστα.',
        ],
        en: [
          'Previous and next card',
          'When you open a card from a list (Sets, All instruments, Standalone, Stock), “3 of 24” with ‹ › arrows shows next to “Back to list”. You move to the previous or next card in the list’s order and filters, also with Alt+← / Alt+→ on the keyboard. “Back to list” always returns to the list.',
        ],
      },
    ],
    steps: {
      el: [
        'Ελέγξτε την κατάσταση και το υπόλοιπο χρήσεων.',
        'Δείτε το ιστορικό για την τελευταία κίνηση.',
        'Χρησιμοποιήστε την ενέργεια που χρειάζεστε από πάνω δεξιά.',
      ],
      en: [
        'Check the state and remaining uses.',
        'See the history for the last movement.',
        'Use the action you need from the top right.',
      ],
    },
    related: ['/usage', '/traceability'],
  },
  {
    to: '/overview',
    permission: 'overview.view',
    title: {el: 'Επισκόπηση', en: 'Overview'},
    summary: {
      el: 'Όλο το νοσοκομείο με μια ματιά: η σημερινή δουλειά, ό,τι χρειάζεται προσοχή, η ροή αποστείρωσης και ο εξοπλισμός ανά τμήμα.',
      en: 'The whole hospital at a glance: today’s work, what needs attention, the sterilization flow and the equipment by department.',
    },
    audience: {
      el: 'Διαχειριστής νοσοκομείου και Προϊστάμενος Αποστείρωσης',
      en: 'Hospital administrator and Sterilization supervisor',
    },
    chapters: [
      {
        el: [
          'Σήμερα',
          'Η πρώτη ζώνη μετρά τη σημερινή δουλειά: «Κύκλοι αποστείρωσης», «Κύκλοι πλύσης» και «Φορτία αποδεσμεύτηκαν».',
        ],
        en: [
          'Today',
          'The first band counts today’s work: “Sterilization cycles”, “Washing cycles” and “Loads released”.',
        ],
      },
      {
        el: [
          'Χρειάζεται προσοχή',
          'Ό,τι περιμένει δράση, με σειρά σημασίας: εκκρεμότητες, λήξεις αποστείρωσης, εργαλεία κοντά στο όριο χρήσεων και άλλα. Κάθε γραμμή ανοίγει την αντίστοιχη λίστα με τα σωστά φίλτρα ήδη εφαρμοσμένα. Όταν τίποτα δεν περιμένει, γράφει «Όλα εντάξει: τίποτα δεν περιμένει.».',
        ],
        en: [
          'Needs attention',
          'What is waiting for action, most urgent first: issues, sterility expiry, instruments near their usage limit and more. Each line opens the matching list with its filters already applied. When nothing is waiting, it says “All clear: nothing is waiting.”.',
        ],
      },
      {
        el: [
          'Ροή Αποστείρωσης',
          'Πόσα βρίσκονται σε κάθε στάδιο τώρα, από την παραλαβή έως την παράδοση. Πατώντας ένα στάδιο ανοίγει η Αποστείρωση στην αντίστοιχη καρτέλα.',
        ],
        en: [
          'Sterilization flow',
          'How many are at each stage right now, from Receipt to Delivery. Clicking a stage opens Sterilization on that tab.',
        ],
      },
      {
        el: [
          'Εξοπλισμός και Ανά τμήμα',
          'Το «Εξοπλισμός» δείχνει πού βρίσκεται ο εξοπλισμός: στα τμήματα, στην Αποστείρωση, έτοιμα για παραλαβή, σε Απόθεμα, Service / απολεσθέντα. Το «Ανά τμήμα» δίνει μια μπάρα ανά τμήμα με το ίδιο μοίρασμα και τις ανοικτές εκκρεμότητες· πατώντας ένα τμήμα βλέπετε τη σελίδα του όπως τη βλέπει το ίδιο το τμήμα.',
        ],
        en: [
          'Equipment and By department',
          '“Equipment” shows where the equipment is: in departments, in sterilization, ready for pickup, in stock, Service / lost. “By department” gives one bar per department with the same split and its open issues; clicking a department opens its page as the department itself sees it.',
        ],
      },
      {
        el: [
          'Δραστηριότητα',
          'Οι κινήσεις για «Σήμερα», «7 ημέρες» ή «14 ημέρες». Το «Αλλαγές εξοπλισμού» δείχνει νέα Σετ και εργαλεία, επαναφορές από τον Κάδο και όσα βγήκαν εκτός χρήσης· το «Όλες οι κινήσεις» κάθε κίνηση. Το «Όλο το ιστορικό» ανοίγει την Ιχνηλάτηση › «Όλες οι κινήσεις».',
        ],
        en: [
          'Activity',
          'The movements for “Today”, “7 days” or “14 days”. “Equipment changes” shows new Sets and instruments, restores from the Recycle bin and what went out of use; “All movements” shows every movement. “Full history” opens Traceability › “All movements”.',
        ],
      },
    ],
    steps: {
      el: [
        'Ξεκινήστε από το «Χρειάζεται προσοχή»: η πρώτη γραμμή είναι η πιο επείγουσα.',
        'Πατήστε μια γραμμή για να δείτε ακριβώς ποιες εγγραφές αφορά.',
        'Ελέγξτε τη ροή αποστείρωσης για στάδια που γεμίζουν.',
      ],
      en: [
        'Start with “Needs attention”: the first line is the most urgent.',
        'Click a line to see exactly which records it counts.',
        'Check the sterilization flow for stages that fill up.',
      ],
    },
    tip: {
      el: 'Η Επισκόπηση είναι η αφετηρία της ημέρας· για τάσεις και σύγκριση περιόδων δείτε τους «Δείκτες απόδοσης».',
      en: 'The Overview is where the day starts; for trends and comparing periods see the “KPIs”.',
    },
    related: ['/indicators', '/issues', '/sterilization'],
  },
  {
    to: '/department/home',
    permission: 'department.workspace',
    title: {el: 'Αρχική τμήματος', en: 'Department home'},
    summary: {
      el: 'Η πρώτη οθόνη του τμήματος: τι περιμένει σήμερα, οι χρήσεις του εξοπλισμού και πού βρίσκεται.',
      en: 'The department’s first screen: what is waiting today, its equipment uses and where it is.',
    },
    audience: {el: 'Χρήστες τμήματος', en: 'Department users'},
    chapters: [
      {
        el: [
          'Τι περιμένει σήμερα',
          'Τρεις κάρτες: «Για παραλαβή» (όσα είναι έτοιμα για παραλαβή από την Αποστείρωση), «Λήγουν σύντομα» και «Εκκρεμότητες» του τμήματος. Η καθεμία ανοίγει τη λίστα της.',
        ],
        en: [
          'What is waiting today',
          'Three cards: “For pickup” (what is ready for pickup from Sterilization), “Expiring soon” and the department’s “Issues”. Each opens its list.',
        ],
      },
      {
        el: [
          'Χρήσεις εξοπλισμού',
          'Όσα κοντεύουν στο όριο χρήσεων («Κοντά στο όριο», με τις χρήσεις που απομένουν), όσα «Εξαντλήθηκε» και, στην «Καταμέτρηση χρήσεων», οι χρήσεις των εργαλείων που απλώς μετρούν (έλεγχος φθοράς).',
        ],
        en: [
          'Equipment uses',
          'What is close to its usage limit (“Near the limit”, with the uses left), what is “Used up” and, under “Counted uses”, the uses of instruments that are only counted (wear check).',
        ],
      },
      {
        el: [
          'Ο εξοπλισμός μου',
          'Τι είναι στην Αποστείρωση τώρα («Στην Αποστείρωση») και τι λήγει πρώτο στο τμήμα («Επόμενες λήξεις»).',
        ],
        en: [
          'My equipment',
          'What is in Sterilization now (“In Sterilization”) and what expires first in the department (“Next expiries”).',
        ],
      },
      {
        el: [
          'Συχνότερες χρήσεις',
          'Τα Σετ και τα εργαλεία του τμήματος με τις περισσότερες χρήσεις, ή, όπου δεν καταγράφονται χρήσεις, οι «Συχνότερες αποστολές»: πόσες φορές στάλθηκε το καθένα για αποστείρωση.',
        ],
        en: [
          'Most frequent uses',
          'The department’s Sets and instruments with the most uses or, where uses are not recorded, “Most frequently sent”: how many times each was sent for sterilization.',
        ],
      },
    ],
    steps: {
      el: [
        'Δείτε αν υπάρχει κάτι «Για παραλαβή» και παραλάβετέ το.',
        'Ελέγξτε τι «Λήγουν σύντομα» και στείλτε τα στην Αποστείρωση πριν λήξουν.',
        'Ανοίξτε τις «Εκκρεμότητες» αν υπάρχουν ανοικτές.',
      ],
      en: [
        'See whether anything is “For pickup” and collect it.',
        'Check what is “Expiring soon” and send it to Sterilization before it expires.',
        'Open the “Issues” if there are open ones.',
      ],
    },
    related: ['/department', '/department/tools', '/expiry'],
  },
  {
    to: '/department',
    permission: 'department.workspace',
    title: {el: 'Σετ εργαλείων τμήματος', en: 'Department instrument sets'},
    summary: {
      el: 'Τα Σετ του τμήματος και η ηλεκτρονική αποστολή τους στην Κεντρική Αποστείρωση.',
      en: 'The department’s Sets and sending them electronically to Central Sterile Services.',
    },
    audience: {el: 'Χρήστες τμήματος', en: 'Department users'},
    chapters: [
      {
        el: [
          'Τι βλέπω',
          'Στο μενού, το «Σετ εργαλείων» δείχνει τα Σετ του τμήματος και το «Μεμονωμένα εργαλεία» τα εργαλεία που κυκλοφορούν μόνα τους. Οι κάρτες πάνω φιλτράρουν τη λίστα: «Όλα», «Στο τμήμα», «Σε αποστείρωση» (καθ’ οδόν ή μέσα στην Αποστείρωση), «Έτοιμα για παραλαβή», και η «Ανοικτές εκκρεμότητες» ανοίγει τις Εκκρεμότητες του τμήματος. Ό,τι βρίσκεται στην Αποστείρωση εμφανίζεται «Σε αποστείρωση» με το στάδιο από κάτω (π.χ. «Σύνθεση», «Φόρτωση»). Οι χρήσεις γράφονται «24 / 60 χρήσεις».',
        ],
        en: [
          'What I see',
          'In the menu, “Instrument sets” lists the department’s Sets and “Standalone instruments” the instruments that circulate on their own. The cards above filter the list: “All”, “At department”, “In sterilization” (on the way to or inside Sterilization), “Ready for pickup”, and “Open issues” opens the department’s Issues. Whatever is in Sterilization shows “In sterilization” with the stage under it (e.g. “Assembly”, “Loading”). Uses read “24 / 60 uses”.',
        ],
      },
      {
        el: [
          'Αποστολή προς Αποστείρωση',
          'Μετά τη χρήση πατήστε «Αποστολή προς Αποστείρωση». Ο κωδικός ασθενούς είναι υποχρεωτικός όταν το Σετ έχει εργαλεία περιορισμένων χρήσεων ή όταν το νοσοκομείο τον ζητά για το τμήμα (Οργάνωση → Τμήματα → «Κωδ. ασθενούς»)· αλλιώς είναι προαιρετικός. Ποτέ ονοματεπώνυμο. Στην «Παρατήρηση αποστολής» γράφετε ό,τι πρέπει να ξέρει η Αποστείρωση· τη βλέπει στην Παραλαβή.',
        ],
        en: [
          'Send to Sterilization',
          'After use press “Send to Sterilization”. The patient code is required when the Set has limited-use instruments or when the hospital asks for it for the department (Organization → Departments → “Patient code”); otherwise it is optional. Never a name. In the “Dispatch note” write whatever Sterilization needs to know; it sees it at Receipt.',
        ],
      },
      {
        el: [
          'Εργαλεία με όριο χρήσεων',
          'Για εργαλεία με όριο (π.χ. ρομποτικά) η αποστολή ζητά επιβεβαίωση ότι χρησιμοποιήθηκαν· καταγράφεται μία χρήση και φαίνεται το υπόλοιπο. Ξετσεκάρετε όσα δεν χρησιμοποιήθηκαν: στέλνονται χωρίς να αφαιρεθεί χρήση. Για εργαλεία clips γράφετε στο «Clips / χρήσεις» πόσες χρήσεις έγιναν. Αν είναι η «Τελευταία χρήση · θα τεθεί εκτός χρήσης», το εργαλείο βγαίνει αυτόματα από τη χρήση μετά την αποστολή.',
        ],
        en: [
          'Instruments with a usage limit',
          'For instruments with a limit (e.g. robotic ones) the dispatch asks you to confirm they were used; one use is recorded and the uses left are shown. Untick the ones not used: they are sent without losing a use. For clip appliers enter in “Clips / uses” how many uses were made. If it is the “Last use · will be taken out of use”, the instrument leaves use automatically after the dispatch.',
        ],
      },
      {
        el: [
          'Καταμέτρηση εργαλείων',
          'Στα τμήματα που μετρούν (χειρουργείο, αίθουσα τοκετών, ΤΕΠ ή όποιο ορίσει ο διαχειριστής: Οργάνωση → Τμήματα → «Καταμέτρηση») η «Αποστολή προς Αποστείρωση» ζητά πρώτα καταμέτρηση. Το κουμπί «Καταμέτρηση» ανοίγει το έντυπο: πάνω το μέρος της Αποστείρωσης (σύνθεση, αποδέσμευση, αποστείρωση και λήξη, κύκλος), κάτω τα εργαλεία με «Εστάλη» και «Καταμετρήθηκε». Γράφετε τον κωδικό ασθενούς, τσεκάρετε ή σαρώνετε κάθε εργαλείο ή πατάτε «Όλα παρόντα», και «Υπογραφή καταμέτρησης» (όνομα και ώρα). Μετά ενεργοποιείται η αποστολή. Αν λείπουν εργαλεία, ανοίγει εκκρεμότητα και η Αποστείρωση το βλέπει στην Παραλαβή. Το έντυπο τυπώνεται κενό ή υπογεγραμμένο, και από την Εκτύπωση του Σετ.',
        ],
        en: [
          'Instrument count',
          'In the departments that count (operating theatre, delivery suite, emergency, or any the administrator sets: Organization → Departments → “Count”) “Send to Sterilization” asks for the count first. The “Count” button opens the form: Sterilization’s part on top (contents, release, sterilization and expiry, cycle), the instruments below with “Sent” and “Counted”. Enter the patient code, tick or scan each instrument or press “All present”, then “Sign the count” (name and time). Sending is then enabled. If instruments are missing, an issue opens and Sterilization sees it at Receipt. The form prints blank or signed, also from the Set’s Print menu.',
        ],
      },
      {
        el: [
          'Παραλαβή από την Αποστείρωση',
          'Όταν ένα Σετ δείχνει «Έτοιμα για παραλαβή», η Αποστείρωση το παραδίδει και εσείς υπογράφετε στη δική της οθόνη με τον κωδικό χρήστη και το συνθηματικό σας, ή δείχνοντας «Το QR μου» από το κινητό. Δείτε «Υπογραφή παράδοσης και παραλαβής».',
        ],
        en: [
          'Collecting from Sterilization',
          'When a Set shows “Ready for pickup”, Sterilization hands it over and you sign on its screen with your username and password, or by showing “My QR” on your phone. See “Handover and receipt signatures”.',
        ],
      },
      {
        el: [
          'Αναφορά προβλήματος',
          'Αν λείπει ή έχει φθορά ένα εργαλείο, ανοίξτε το Σετ, πατήστε «Ενέργειες» → «Αναφορά προβλήματος» και δηλώστε το. Η Αποστείρωση το βλέπει στις Εκκρεμότητες.',
        ],
        en: [
          'Report a problem',
          'If an instrument is missing or damaged, open the Set, press “Actions” → “Report a problem” and describe it. Sterilization sees it under Issues.',
        ],
      },
    ],
    steps: {
      el: [
        'Βρείτε το Σετ (αναζήτηση ή σάρωση barcode).',
        'Πατήστε «Αποστολή προς Αποστείρωση».',
        'Συμπληρώστε κωδικό ασθενούς και καταμέτρηση όπου ζητείται και επιβεβαιώστε.',
        'Όταν γίνει «Έτοιμα για παραλαβή», παραλάβετέ το υπογράφοντας με τον κωδικό χρήστη και το συνθηματικό σας ή με «Το QR μου».',
      ],
      en: [
        'Find the Set (search or scan the barcode).',
        'Press “Send to Sterilization”.',
        'Enter the patient code and the count where asked and confirm.',
        'When it shows “Ready for pickup”, collect it, signing with your username and password or with “My QR”.',
      ],
    },
    checks: {
      el: [
        'Ο κωδικός ασθενούς δεν περιέχει ονοματεπώνυμο.',
        'Η χρήση καταγράφηκε για τα εργαλεία περιορισμένων χρήσεων.',
      ],
      en: ['The patient code contains no patient name.', 'The use was recorded for limited-use instruments.'],
    },
    tip: {
      el: 'Σαρώστε το barcode αντί να ψάχνετε με το όνομα: είναι πιο γρήγορο και αποφεύγει λάθη.',
      en: 'Scan the barcode instead of searching by name: it is faster and avoids mistakes.',
    },
    related: ['/department/tools', '/handover', '/issues', '/movements'],
  },
  {
    to: '/department/tools',
    permission: 'department.workspace',
    title: {el: 'Μεμονωμένα εργαλεία τμήματος', en: 'Department standalone instruments'},
    summary: {
      el: 'Τα εργαλεία του τμήματος που κυκλοφορούν μόνα τους, εκτός Σετ, και η αποστολή τους στην Αποστείρωση.',
      en: 'The department’s instruments that circulate on their own, outside any Set, and sending them to Sterilization.',
    },
    audience: {el: 'Χρήστες τμήματος', en: 'Department users'},
    chapters: [
      {
        el: [
          'Τι βλέπω',
          'Η λίστα έχει τις ίδιες κάρτες με τα Σετ του τμήματος («Στο τμήμα», «Σε αποστείρωση», «Έτοιμα για παραλαβή») και για κάθε εργαλείο τις χρήσεις του και τη λήξη αποστείρωσης.',
        ],
        en: [
          'What I see',
          'The list has the same cards as the department’s Sets (“At department”, “In sterilization”, “Ready for pickup”) and for each instrument its uses and sterility expiry.',
        ],
      },
      {
        el: [
          'Αποστολή',
          'Η αποστολή γίνεται όπως για ένα Σετ: «Αποστολή προς Αποστείρωση», κωδικός ασθενούς όπου ζητείται και επιβεβαίωση της χρήσης για εργαλεία με όριο. Στην Αποστείρωση πολλά μεμονωμένα του ίδιου τμήματος μπορούν να συντεθούν μαζί.',
        ],
        en: [
          'Sending',
          'Sending works as for a Set: “Send to Sterilization”, the patient code where asked and confirming the use for instruments with a limit. At Sterilization several standalone instruments of the same department can be assembled together.',
        ],
      },
    ],
    steps: {
      el: ['Βρείτε το εργαλείο (αναζήτηση ή σάρωση barcode).', 'Πατήστε «Αποστολή προς Αποστείρωση» και επιβεβαιώστε.'],
      en: ['Find the instrument (search or scan the barcode).', 'Press “Send to Sterilization” and confirm.'],
    },
    related: ['/department', '/usage'],
  },
  {
    to: '/sterilization',
    permission: 'sterilization.workspace',
    title: {el: 'Αποστείρωση', en: 'Sterilization'},
    summary: {
      el: 'Η ροή της Κεντρικής Αποστείρωσης: παραλαβή, καθαρισμός, σύνθεση, συσκευασία, φόρτωση κλιβάνου, αποδέσμευση φορτίου, αποθήκευση και παράδοση.',
      en: 'The Central Sterile Services flow: Receipt, Cleaning, Assembly, Packaging, Loading, Release, Storage and Delivery.',
    },
    audience: {el: 'Χρήστες και Προϊστάμενος Αποστείρωσης', en: 'Sterilization users and supervisor'},
    chapters: [
      {
        el: [
          'Καρτέλες σταδίων',
          'Κάθε καρτέλα είναι ένα στάδιο με τον αριθμό όσων περιμένουν: Παραλαβή, Καθαρισμός, Σύνθεση, Συσκευασία, Φόρτωση, Στον κλίβανο, Αποδέσμευση, Αποθήκευση, Παράδοση. Τα στάδια που δεν χρησιμοποιεί το νοσοκομείο δεν εμφανίζονται, εκτός αν έχουν ακόμη αντικείμενα. Πάνω από τη λίστα, μια γραμμή λέει τι γίνεται στο στάδιο και έχει τα κουμπιά του (π.χ. «Φόρτωση κλιβάνου»). Η μπάρα «Αναζήτηση & σάρωση» φιλτράρει την καρτέλα καθώς γράφετε· με σάρωση barcode και Enter ανοίγει το αντικείμενο στο στάδιο όπου βρίσκεται. Τα Φίλτρα έχουν τμήμα, ειδικότητα, Σετ ή εργαλεία, «Με σημείωση τμήματος», «Σετ με έλλειψη» και όσα περιμένουν πολλές ώρες.',
        ],
        en: [
          'Stage tabs',
          'Each tab is a stage with the number waiting: Receipt, Cleaning, Assembly, Packaging, Loading, In the sterilizer, Release, Storage, Delivery. Stages the hospital does not use are not shown, unless they still hold items. Above the list, a line says what happens at the stage and holds its buttons (e.g. “Sterilizer load”). The “Search & scan” bar filters the tab as you type; scanning a barcode and pressing Enter opens the item in its stage. The Filters hold department, specialty, Sets or instruments, “With a department note”, “Sets with missing items” and what has waited many hours.',
        ],
      },
      {
        el: [
          'Παραλαβή',
          'Στην «Παραλαβή» οι αποστολές είναι ομαδοποιημένες ανά τμήμα, με την παρατήρηση αποστολής του τμήματος. «Παραλαβή» σε μια γραμμή για ένα, «Παραλαβή όλων» για ό,τι έστειλε ένα τμήμα ή «Μαζική παραλαβή» πάνω από τη λίστα: ταυτοποιείτε τον παραδίδοντα μία φορά και σαρώνετε διαδοχικά τα αντικείμενα του ίδιου τμήματος. Δηλώνετε τυχόν εμφανή απόκλιση· αποκλίσεις (έλλειψη, φθορά) ανοίγουν εκκρεμότητα. Εσείς καταγράφεστε αυτόματα ως παραλαμβάνων· ο παραδίδων υπογράφει (δείτε «Υπογραφή παράδοσης και παραλαβής»).',
        ],
        en: [
          'Receipt',
          'At “Receipt” the dispatches are grouped by department, with the department’s dispatch note. “Receipt” on a row for one item, “Receive all” for what a department sent, or “Batch receipt” above the list: identify the person handing over once and scan the items of the same department one after another. Declare any visible deviation; deviations (missing, damaged) open an issue. You are recorded automatically as the receiver; the person handing over signs (see “Handover and receipt signatures”).',
        ],
      },
      {
        el: [
          'Καθαρισμός',
          'Στον «Καθαρισμό» τσεκάρετε τι μπαίνει στο πλυντήριο και πατάτε «Φόρτωση πλυντηρίου». Διαλέγετε πλυντήριο-απολυμαντή, αριθμό κύκλου και πρόγραμμα, προαιρετικά θερμοκρασία και τιμή A0, και πατάτε «Ολοκλήρωση φορτίου» με «Αποτέλεσμα πλύσης»: «Επιτυχές» ή «Αποτυχία» (τα αντικείμενα μένουν στον καθαρισμό για νέα πλύση). Πλυντήριο με αποτυχημένη δοκιμή ή εκτός λειτουργίας δεν επιλέγεται. Το «Χωρίς πλυντήριο» εμφανίζεται μόνο όταν το επιτρέπει η πολιτική καθαρισμού του νοσοκομείου.',
        ],
        en: [
          'Cleaning',
          'At “Cleaning” tick what goes into the washer and press “Washer load”. Pick the washer-disinfector, the cycle number and the programme, optionally the temperature and the A0 value, and press “Complete load” with the “Wash result”: “Passed” or “Fail” (the items stay in cleaning to be washed again). A washer with a failed test or out of service cannot be picked. “Without a washer” shows only when the hospital’s washing policy allows it.',
        ],
      },
      {
        el: [
          'Σύνθεση',
          'Στη «Σύνθεση» το «Έλεγχος & Σύνθεση» ανοίγει τη λίστα εργαλείων του Σετ για έλεγχο λειτουργικότητας. Εκτυπώνονται εδώ το φύλλο σύνθεσης (A4, με στήλη ελέγχου και υπογραφές) και η ετικέτα barcode. Όταν περιμένουν δύο ή περισσότερα μεμονωμένα εργαλεία, το «Μαζική σύνθεση μεμονωμένων» τα συνθέτει μαζί, ένα τμήμα κάθε φορά, με έναν έλεγχο για όλα, «Εκτύπωση barcode για κάθε εργαλείο» και «Λεπτομέρειες εργαλείου» για αναφορά προβλήματος.',
        ],
        en: [
          'Assembly',
          'At “Assembly” “Inspection & assembly” opens the Set’s instrument list for the function check. The contents sheet (A4, with a check column and signatures) and the barcode label print from here. When two or more standalone instruments are waiting, “Batch assembly of standalone instruments” assembles them together, one department at a time, with one check for all, “Print a barcode for each instrument” and “Instrument details” to report a problem.',
        ],
      },
      {
        el: [
          'Εκκρεμότητες στη Σύνθεση',
          'Ό,τι χρειάζεται ενέργεια εμφανίζεται ως χρωματισμένη γραμμή στη λίστα εργαλείων του Σετ, με κουμπί για τη «Διαχείριση εργαλείου». Οι επιλογές είναι σε τρεις ομάδες: «Το Σετ συνεχίζει» (απόσυρση από το Σετ και συνέχεια, εκτός χρήσης, παραμονή ως έχει), «Αλλαγή σύνθεσης» (αντικατάσταση, Service, Απόθεμα, άλλο Σετ) και «Αναφορά». Εργαλείο που λείπει: «Κάλυψη έλλειψης» με εργαλείο από Απόθεμα, άλλο Σετ ή μεμονωμένο, «Αναφορά», ή «Παραμονή ως έχει» για να συνεχίσει το Σετ με λιγότερα εργαλεία. Εκκρεμότητα του ίδιου του Σετ: «Διορθώθηκε» με σημείωση για το ιστορικό, ή «Παραμονή ως έχει» (η εκκρεμότητα μένει ανοικτή).',
        ],
        en: [
          'Issues during Assembly',
          'Whatever needs action shows as a coloured row in the Set’s instrument list, with a button for “Instrument handling”. The choices are in three groups: “The Set goes on” (withdraw from the Set and go on, out of use, keep as is), “Change the contents” (replacement, Service, Stock, another Set) and “Report”. A missing instrument: “Cover the shortage” with an instrument from Stock, another Set or a standalone one, “Report”, or “Keep as is” so the Set goes on with fewer instruments. An issue on the Set itself: “Fixed” with a note for the history, or “Keep as is” (the issue stays open).',
        ],
      },
      {
        el: [
          'Συσκευασία και διάρκεια αποστείρωσης',
          'Στη «Συσκευασία» το «Έλεγχος συσκευασίας» ελέγχει συσκευασία αποστείρωσης, σήμανση και δείκτη πριν τον κύκλο. Εδώ διαλέγετε για κάθε Σετ ή εργαλείο διάρκεια αποστείρωσης 1, 2, 3 ή 6 μηνών· προτείνεται η προεπιλογή του νοσοκομείου. Η διάρκεια μετρά από την αποδέσμευση και η ημερομηνία λήξης φαίνεται στην καρτέλα του. Αν το νοσοκομείο δεν έχει στάδιο συσκευασίας, η διάρκεια επιλέγεται στη σύνθεση.',
        ],
        en: [
          'Packaging and shelf life',
          'At “Packaging” the “Packaging check” checks the sterile barrier system, labelling and indicator before the cycle. Here you choose a shelf life of 1, 2, 3 or 6 months for each Set or instrument; the hospital default is suggested. It counts from the release and the expiry date shows on its card. If the hospital has no packaging stage, the shelf life is chosen at Assembly.',
        ],
      },
      {
        el: [
          'Φόρτωση κλιβάνου',
          'Στη «Φόρτωση» τσεκάρετε τι μπαίνει στον κλίβανο και πατάτε «Φόρτωση κλιβάνου». Διαλέγετε τον κλίβανο, τον αριθμό κύκλου και ένα από τα προγράμματα αυτού του κλιβάνου, και δηλώνετε ποιοι δείκτες μπήκαν στο φορτίο (χημικός, βιολογικός)· αποτέλεσμα δεικτών εδώ δεν δίνεται. Ο αριθμός κύκλου προτείνεται με το γράμμα του κλιβάνου και τον προηγούμενο κύκλο της ημέρας («Πρώτος κύκλος της ημέρας» αν δεν έγινε άλλος). Κλίβανος σε βλάβη, σε συντήρηση ή με αποτυχημένη δοκιμή δεν επιλέγεται· αν μια δοκιμή εκκρεμεί, η οθόνη το λέει. Κάθε κλίβανος τρέχει έναν κύκλο τη φορά: αν έχει ακόμα κύκλο, πρώτα τελειώνει αυτός. Με «Έναρξη κύκλου» το φορτίο περνά «Στον κλίβανο». Αν διαλέξετε κύκλο από συνδεδεμένη συσκευή, ο κύκλος έχει ήδη τελειώσει και το φορτίο πάει κατευθείαν στην Αποδέσμευση· αν η συσκευή δήλωσε αποτυχία, επιστρέφει σε επανεπεξεργασία.',
        ],
        en: [
          'Sterilizer load',
          'At “Loading” tick what goes into the sterilizer and press “Sterilizer load”. Pick the sterilizer, the cycle number and one of that sterilizer’s programmes, and declare which indicators are in the load (chemical, biological); no indicator result is given here. The cycle number is suggested with the sterilizer’s letter and the day’s previous cycle (“First cycle of the day” when there was none). A sterilizer under repair, in maintenance or with a failed test cannot be picked; when a test is due, the screen says so. Each sterilizer runs one cycle at a time: if it still has one, that one ends first. “Start cycle” moves the load to “In the sterilizer”. If you pick a cycle from a connected device, that cycle has already ended and the load goes straight to Release; if the device reported a failure, it goes back to reprocessing.',
        ],
      },
      {
        el: [
          'Στον κλίβανο',
          'Η καρτέλα «Στον κλίβανο» δείχνει τα φορτία που αποστειρώνονται τώρα: κλίβανο, κύκλο, πρόγραμμα, ποιος φόρτωσε και πότε, την «Πρόοδο κύκλου» όπου υπάρχουν ζωντανά δεδομένα και τα αντικείμενα, που είναι κλειδωμένα μέχρι το τέλος. Όταν τελειώσει ο κύκλος, πατήστε «Τέλος κύκλου» και το φορτίο περνά στην Αποδέσμευση· με «Αποτυχία κύκλου» όλο το φορτίο επιστρέφει σε επανεπεξεργασία. Για προγράμματα με αυτόματο τέλος κύκλου, η γραμμή δείχνει «τελειώνει αυτόματα» και ο κύκλος κλείνει μόνος του.',
        ],
        en: [
          'In the sterilizer',
          'The “In the sterilizer” tab shows the loads being sterilized now: sterilizer, cycle, programme, who loaded it and when, the “Cycle progress” where there is live data, and the items, which are locked until the end. When the cycle ends, press “End of cycle” and the load moves to Release; “Cycle failed” sends the whole load back to reprocessing. For programmes with an automatic end of cycle, the row says “ends automatically” and the cycle closes by itself.',
        ],
      },
      {
        el: [
          'Αποδέσμευση φορτίου',
          'Στην «Αποδέσμευση» κάθε φορτίο που περιμένει είναι μια γραμμή με δικό της κουμπί «Αποδέσμευση». Στο παράθυρο «Αποδέσμευση · φορτίο» τσεκάρετε «Φυσικές παράμετροι κύκλου αποδεκτές» και «Συσκευασίες στεγνές και ακέραιες» και γράφετε το αποτέλεσμα των δεικτών που μπήκαν: «Επιτυχής», «Ανεπιτυχής», «Δεν έγινε» ή, για τον βιολογικό, «Σε αναμονή» όπου το επιτρέπει η πολιτική. Αρκεί ένας επιτυχής δείκτης, εκτός αν η μονάδα απαιτεί συγκεκριμένο. Ανεπιτυχής δείκτης ή «Απόρριψη φορτίου» στέλνει όλο το φορτίο σε επανεπεξεργασία. Το κουμπί «Αποδέσμευση φορτίου» δείχνει πόσα αποδεσμεύονται· τα αντικείμενα περνούν στην «Παράδοση» (ή πρώτα στην «Αποθήκευση», αν το νοσοκομείο τη χρησιμοποιεί).',
        ],
        en: [
          'Load release',
          'At “Release” every waiting load is a row with its own “Release” button. In the “Release · load” window tick “Cycle physical parameters acceptable” and “All packaging dry and intact” and record the result of the indicators placed: “Passed”, “Failed”, “Not done” or, for the biological one, “Pending” where the policy allows it. One passed indicator is enough, unless the unit requires a specific one. A failed indicator or “Reject the load” sends the whole load back to reprocessing. The “Release load” button shows how many are released; the items move to “Delivery” (or first to “Storage”, if the hospital uses it).',
        ],
      },
      {
        el: [
          'Αποτυχία ανά Σετ ή εργαλείο',
          'Αν ένα μόνο Σετ ή εργαλείο του φορτίου δεν περνά (π.χ. βρεγμένη ή σκισμένη συσκευασία), πατήστε «Αποτυχία» στη γραμμή του στο «Περιεχόμενο φορτίου». Αυτό επιστρέφει σε επανεπεξεργασία και τα υπόλοιπα αποδεσμεύονται κανονικά· το έντυπο γράφει τι απέτυχε.',
        ],
        en: [
          'Failure of a single Set or instrument',
          'If just one Set or instrument of the load does not pass (e.g. a wet or torn pack), press “Fail” on its row under “Load contents”. That one goes back to reprocessing and the rest are released as usual; the form records what failed.',
        ],
      },
      {
        el: [
          'Βιολογικός σε αναμονή',
          'Ένα φορτίο που αποδεσμεύτηκε με βιολογικό δείκτη σε αναμονή εμφανίζεται στα «Πρόσφατα αποδεσμευμένα φορτία · δυνατότητα ανάκλησης» με «Βιολογικός σε αναμονή». Όταν βγει το αποτέλεσμα, πατήστε «BI επιτυχής» ή «BI ανεπιτυχής»· ο ανεπιτυχής ανακαλεί όλο το φορτίο (δείτε «Ανάκληση και επανεπεξεργασία»).',
        ],
        en: [
          'Biological pending',
          'A load released with a biological indicator pending shows under “Recently released loads · recall available” with “Biological pending”. When the result is in, press “BI passed” or “BI failed”; a failed one recalls the whole load (see “Recall and reprocessing”).',
        ],
      },
      {
        el: [
          'Έντυπο αποδέσμευσης και αναφορά κύκλου',
          'Το «Έντυπο» (στο παράθυρο της Αποδέσμευσης και στα πρόσφατα αποδεσμευμένα φορτία) τυπώνει σε A4 το έντυπο του φορτίου: τύπο φορτίου, κλίβανο, κύκλο, πρόγραμμα, διάρκεια αποστείρωσης, τους δείκτες με χώρο για να κολλήσετε την ταινία τους, τους ελέγχους, τα αντικείμενα με τη λήξη τους, την απόφαση και την έγκριση με τα στοιχεία του χρήστη και υπογραφή. Από την Αποδέσμευση βγαίνει συμπληρωμένο με ό,τι έχετε επιλέξει εκεί· μετά την αποδέσμευση βγαίνει με την καταχωρισμένη απόφαση. Για κύκλους με δεδομένα από τον κλίβανο, η «Αναφορά κύκλου» τυπώνει θερμοκρασία, πίεση και φάσεις του κύκλου.',
        ],
        en: [
          'Release form and cycle report',
          'The “Form” button (in the Release window and on the recently released loads) prints the load’s A4 form: load type, sterilizer, cycle, programme, shelf life, the indicators with a place to stick their strip, the checks, the items with their expiry, the decision and the approval with the user’s details and signature. From Release it prints filled in with what you ticked there; after the release it prints with the recorded decision. For cycles with data from the sterilizer, the “Cycle report” prints the cycle’s temperature, pressure and phases.',
        ],
      },
      {
        el: [
          'Αποθήκευση και Παράδοση',
          'Η «Αποθήκευση», όπου υπάρχει, είναι προαιρετικός έλεγχος ασφαλούς αποθήκευσης πριν την παράδοση («Έλεγχος αποθήκευσης»). Στην «Παράδοση» τα έτοιμα είναι ομαδοποιημένα ανά τμήμα: «Παράδοση» σε μια γραμμή, «Παράδοση όλων» για ένα τμήμα ή «Μαζική παράδοση». Εσείς καταγράφεστε αυτόματα ως παραδίδων· ο παραλαμβάνων του τμήματος υπογράφει στην ίδια οθόνη, με κωδικό χρήστη και συνθηματικό ή με «Το QR μου», εκτός αν το τμήμα είναι χωρίς έλεγχο.',
        ],
        en: [
          'Storage and Delivery',
          '“Storage”, where it exists, is an optional check of safe storage before delivery (“Storage check”). At “Delivery” the ready items are grouped by department: “Delivery” on a row, “Deliver all” for one department, or “Batch delivery”. You are recorded automatically as the person handing over; the department person collecting signs on the same screen, with username and password or with “My QR”, unless the department is without the check.',
        ],
      },
      {
        el: [
          'Επιστροφή σε στάδιο ή στο τμήμα',
          'Μετά από λάθος (λάθος σάρωση, άλλο tablet), ο Προϊστάμενος Αποστείρωσης και ο διαχειριστής επιστρέφουν ένα αντικείμενο σε προηγούμενο στάδιο ή στο τμήμα με το κουμπί επιστροφής της γραμμής, γράφοντας «Αιτιολογία». Ένα φορτίο στην Αποδέσμευση μπορεί να γυρίσει όλο «Στον κλίβανο», σαν να μην πατήθηκε «Τέλος κύκλου». Η κίνηση καταγράφεται στο ιστορικό με την αιτιολογία και μπορεί να αναιρεθεί.',
        ],
        en: [
          'Return to a stage or to the department',
          'After a mistake (a wrong scan, another tablet), the Sterilization supervisor and the administrator return an item to an earlier stage or to the department with the row’s return button, entering a “Reason”. A load at Release can go back whole to “In the sterilizer”, as if “End of cycle” had not been pressed. The movement is recorded in the history with the reason and can be undone.',
        ],
      },
    ],
    steps: {
      el: [
        'Ανοίξτε την καρτέλα του σταδίου σας.',
        'Σαρώστε ή επιλέξτε το αντικείμενο.',
        'Ολοκληρώστε τον έλεγχο του σταδίου και προωθήστε το στο επόμενο.',
      ],
      en: [
        'Open the tab of your stage.',
        'Scan or select the item.',
        'Complete the stage check and move it on to the next stage.',
      ],
    },
    checks: {
      el: [
        'Η σύνθεση του Σετ ελέγχθηκε πριν τη συσκευασία.',
        'Το φορτίο καταγράφηκε με κλίβανο, πρόγραμμα, αριθμό κύκλου και δείκτες.',
        'Στην αποδέσμευση συμπληρώθηκε τουλάχιστον ένας δείκτης ως επιτυχής.',
      ],
      en: [
        'The Set’s contents were checked before packaging.',
        'The load was recorded with sterilizer, programme, cycle number and indicators.',
        'At release at least one indicator was recorded as passed.',
      ],
    },
    tip: {
      el: 'Ένα αντικείμενο σε ενεργή ανάκληση ή χωρίς υπόλοιπο χρήσεων δεν μπορεί να κυκλοφορήσει: η εφαρμογή το σταματά.',
      en: 'An item under an active recall or with no uses left cannot circulate: the app stops it.',
    },
    related: ['/equipment-tests', '/recall', '/handover', '/sterilizers', '/issues'],
  },
  {
    to: '/equipment-tests',
    guide: true,
    permission: 'sterilization.workspace',
    title: {el: 'Δοκιμές κλιβάνων και πλυντηρίων', en: 'Sterilizer and washer tests'},
    summary: {
      el: 'Οι ημερήσιες και εβδομαδιαίες δοκιμές του εξοπλισμού: πότε ζητούνται, πώς καταγράφονται και τι σταματούν.',
      en: 'The equipment’s daily and weekly tests: when they are due, how they are recorded and what they stop.',
    },
    audience: {el: 'Αποστείρωση και Διαχειριστής', en: 'Sterilization and Administrator'},
    chapters: [
      {
        el: [
          'Ποιες δοκιμές',
          'Κλίβανοι: «Bowie-Dick» κάθε μέρα πριν το πρώτο φορτίο, «Δοκιμή διαρροής κενού» και «Βιολογική δοκιμή (σπόροι)» κάθε εβδομάδα (κλίβανος πλάσματος: μόνο η βιολογική). Πλυντήρια: «Έλεγχος καθαρισμού (δείκτης λερώματος)» κάθε μέρα, «Υπολείμματα πρωτεΐνης» και «Ψεκαστήρες και δοσολογία» κάθε εβδομάδα. Ο διαχειριστής διαλέγει ποιες κάνει ο καθένας στις Ρυθμίσεις → Αποστείρωση → «Δοκιμές εξοπλισμού»· μόνο αυτές ζητούνται πριν τη φόρτωση.',
        ],
        en: [
          'Which tests',
          'Sterilizers: “Bowie-Dick” every day before the first load, “Vacuum leak test” and “Biological test (spores)” every week (a plasma sterilizer: the biological one only). Washers: “Cleaning test (soil indicator)” every day, “Protein residue” and “Spray arms and dosing” every week. The administrator chooses which ones each machine does in Settings → Sterilization → “Equipment tests”; only those are asked for before loading.',
        ],
      },
      {
        el: [
          'Πριν το πρώτο φορτίο',
          'Στις καρτέλες «Φόρτωση» και «Καθαρισμός» της Αποστείρωσης, μια γραμμή «Δοκιμές κλιβάνων» ή «Δοκιμές πλυντηρίων» λέει πού βρίσκονται οι δοκιμές. Όταν μια δοκιμή εκκρεμεί ή απέτυχε, ανοίγει κάρτα υπενθύμισης: κάθε δοκιμή είναι κουμπί, πράσινο όταν είναι εντάξει, πορτοκαλί όταν εκκρεμεί, κόκκινο όταν απέτυχε. Πατήστε το για να γράψετε το αποτέλεσμα. Το «Αργότερα» την κλείνει για την ημέρα· ξαναβγαίνει αν κάτι νέο πάει στραβά.',
        ],
        en: [
          'Before the first load',
          'On Sterilization’s “Loading” and “Cleaning” tabs, a “Sterilizer tests” or “Washer tests” line says where the tests stand. When a test is due or failed, a reminder card opens: each test is a button, green when up to date, orange when due, red when it failed. Press it to record the result. “Later” closes it for the day; it comes back if something new goes wrong.',
        ],
      },
      {
        el: [
          'Αποτυχημένη δοκιμή',
          'Κλίβανος ή πλυντήριο με αποτυχημένη δοκιμή «Δεν φορτώνεται»: δεν επιλέγεται στη φόρτωση μέχρι να περάσει νέα δοκιμή. Οι δοκιμές ελέγχονται ξανά στην αποδέσμευση.',
        ],
        en: [
          'A failed test',
          'A sterilizer or washer with a failed test is “Not to be loaded”: it cannot be picked when loading until a new test passes. The tests are checked again at release.',
        ],
      },
      {
        el: [
          'Συσκευή δοκιμών και ημερήσιο έντυπο',
          'Μια συνδεδεμένη συσκευή δοκιμών γράφει μόνη της τα αποτελέσματα («τα αποτελέσματα μπαίνουν αυτόματα»). Το «Ημερήσιο έντυπο» τυπώνει τις δοκιμές της ημέρας για κλιβάνους ή πλυντήρια. Όλο το ιστορικό είναι στα «Κλίβανοι & Συσκευές» → «Δοκιμές», με φίλτρα και εκτύπωση.',
        ],
        en: [
          'Test device and daily sheet',
          'A connected test device records its own results (“results are recorded automatically”). The “Daily sheet” prints the day’s tests for sterilizers or washers. The full history is in “Sterilizers & devices” → “Tests”, with filters and printing.',
        ],
      },
    ],
    steps: {
      el: [
        'Το πρωί, ανοίξτε τη γραμμή «Δοκιμές κλιβάνων» ή «Δοκιμές πλυντηρίων».',
        'Πατήστε κάθε δοκιμή που εκκρεμεί και γράψτε το αποτέλεσμα.',
        'Φορτώστε μόνο εξοπλισμό με όλες τις δοκιμές εντάξει.',
      ],
      en: [
        'In the morning, open the “Sterilizer tests” or “Washer tests” line.',
        'Press each test that is due and record the result.',
        'Load only equipment whose tests are all up to date.',
      ],
    },
    related: ['/sterilization', '/sterilizers'],
  },
  {
    to: '/recall',
    guide: true,
    permission: 'sterilization.workspace',
    title: {el: 'Ανάκληση και επανεπεξεργασία', en: 'Recall and reprocessing'},
    summary: {
      el: 'Τι γίνεται όταν ένας κύκλος αποτύχει ή ένα φορτίο ανακληθεί μετά την αποδέσμευση, και πώς βρίσκετε τι χρησιμοποιήθηκε ήδη.',
      en: 'What happens when a cycle fails or a load is recalled after release, and how to find what was already used.',
    },
    audience: {el: 'Αποστείρωση και Διαχειριστής', en: 'Sterilization and Administrator'},
    chapters: [
      {
        el: [
          'Πότε ανακαλείται φορτίο',
          'Ένα φορτίο ανακαλείται όταν μετά την αποδέσμευση βγει ανεπιτυχής βιολογικός δείκτης («BI ανεπιτυχής») ή βρεθεί απόκλιση. Από την Αποδέσμευση → «Πρόσφατα αποδεσμευμένα φορτία» πατήστε «Ανάκληση», ή από την Ιχνηλάτηση → «Φορτίο κλιβάνου» → «Ανάκληση φορτίου», με αιτιολογία. Όλα τα Σετ και εργαλεία του φορτίου ανακαλούνται για επανεπεξεργασία.',
        ],
        en: [
          'When a load is recalled',
          'A load is recalled when, after release, a biological indicator fails (“BI failed”) or a deviation is found. From Release → “Recently released loads” press “Recall”, or from Traceability → “Sterilizer load” → “Recall load”, with a reason. All the Sets and instruments of the load are recalled for reprocessing.',
        ],
      },
      {
        el: [
          'Ενεργές ανακλήσεις',
          'Στην Αποδέσμευση, το «Ενεργές ανακλήσεις» δείχνει κάθε ανάκληση με το φορτίο, την αιτία, πόσα είναι ακόμη εκκρεμή και πόσα πρέπει να επιστρέψουν από τα τμήματα. Ένα αντικείμενο σε ενεργή ανάκληση δεν μπορεί να κυκλοφορήσει μέχρι να ξαναπεράσει από τη ροή.',
        ],
        en: [
          'Active recalls',
          'At Release, “Active recalls” shows each recall with its load, the reason, how many are still pending and how many must come back from the departments. An item under an active recall cannot circulate until it has gone through the flow again.',
        ],
      },
      {
        el: [
          'Τι χρησιμοποιήθηκε ήδη σε ασθενή',
          'Στην Ιχνηλάτηση → «Φορτίο κλιβάνου», το «Τι ήταν στο φορτίο» δείχνει για κάθε Σετ ή εργαλείο τον επόμενο κύκλο του, πού είναι τώρα και τον ασθενή στον οποίο χρησιμοποιήθηκε. Από εκεί η Ιχνηλάτηση → «Ασθενής» δίνει όλα όσα χρησιμοποιήθηκαν για αυτόν τον ασθενή.',
        ],
        en: [
          'What was already used on a patient',
          'In Traceability → “Sterilizer load”, “What was in the load” shows for each Set or instrument its next cycle, where it is now and the patient it was used on. From there Traceability → “Patient” gives everything used for that patient.',
        ],
      },
      {
        el: [
          'Ξανά στη ροή',
          'Ό,τι επιστρέφει σε επανεπεξεργασία περνά ξανά από πλύση, έλεγχο και συσκευασία. Στη λίστα του σταδίου φαίνεται γιατί: «Ξανά: αποτυχία κύκλου», «Ξανά: δεν αποδεσμεύτηκε» ή «Ξανά: ανάκληση φορτίου».',
        ],
        en: [
          'Back into the flow',
          'Whatever goes back to reprocessing goes through washing, inspection and packaging again. The stage list shows why: “Again: cycle failed”, “Again: not released” or “Again: load recalled”.',
        ],
      },
    ],
    steps: {
      el: [
        'Βρείτε το φορτίο (Ιχνηλάτηση → «Φορτίο κλιβάνου», κλίβανος και αριθμός κύκλου).',
        'Πατήστε «Ανάκληση φορτίου» και γράψτε την αιτιολογία.',
        'Ενημερώστε τα τμήματα που έχουν αντικείμενα του φορτίου και παρακολουθήστε τις «Ενεργές ανακλήσεις».',
      ],
      en: [
        'Find the load (Traceability → “Sterilizer load”, sterilizer and cycle number).',
        'Press “Recall load” and enter the reason.',
        'Tell the departments holding items of the load and follow the “Active recalls”.',
      ],
    },
    related: ['/sterilization', '/traceability'],
  },
  {
    to: '/sterilizers',
    permission: 'sterilization.workspace',
    title: {el: 'Κλίβανοι & Συσκευές', en: 'Sterilizers & devices'},
    summary: {
      el: 'Οι κλίβανοι, τα πλυντήρια και οι άλλες συσκευές: τι κάνουν τώρα, αποτυχίες, δοκιμές και σύνδεση για τα δεδομένα των κύκλων.',
      en: 'The sterilizers, washers and other devices: what they are doing now, failures, tests and connecting them for cycle data.',
    },
    audience: {el: 'Αποστείρωση και Διαχειριστής', en: 'Sterilization and Administrator'},
    chapters: [
      {
        el: [
          'Καρτέλες και η στήλη «Τώρα»',
          'Οι καρτέλες «Κλίβανοι», «Πλυντήρια» και «Άλλες συσκευές» δείχνουν τον εξοπλισμό με τη στήλη «Τώρα» («Σε εξέλιξη», «Βλάβη», «Συντήρηση», «Ελεύθερος»), τις «Αποτυχίες 30 ημ.» και τον «Τελευταίο κύκλο». Η καρτέλα «Δοκιμές» είναι το ιστορικό δοκιμών κλιβάνων και πλυντηρίων. Πατώντας μια γραμμή ανοίγουν οι λεπτομέρειές της: το φορτίο που τρέχει με την «Πρόοδο κύκλου», οι τελευταίοι κύκλοι και οι δοκιμές του.',
        ],
        en: [
          'Tabs and the “Now” column',
          'The “Sterilizers”, “Washers” and “Other devices” tabs list the equipment with the “Now” column (“Running”, “Breakdown”, “Maintenance”, “Free”), the “Failures, 30 days” and the “Last cycle”. The “Tests” tab is the history of sterilizer and washer tests. Clicking a row opens its details: the running load with its “Cycle progress”, the latest cycles and its tests.',
        ],
      },
      {
        el: [
          'Εκτός λειτουργίας',
          'Από τις λεπτομέρειες, «Εκτός λειτουργίας» με αιτία («Βλάβη» ή «Συντήρηση») και προαιρετική σημείωση· ο κλίβανος ή το πλυντήριο δεν επιλέγεται στη φόρτωση. Με «Επαναφορά σε λειτουργία» επιστρέφει.',
        ],
        en: [
          'Out of service',
          'From the details, “Out of service” with a reason (“Breakdown” or “Maintenance”) and an optional note; the sterilizer or washer cannot be picked when loading. “Put back in service” returns it.',
        ],
      },
      {
        el: [
          'Αποτυχίες',
          'Το «Αποτυχίες και μη αποδεσμεύσεις» στις λεπτομέρειες ενός κλιβάνου δείχνει τους κύκλους που απέτυχαν ή δεν αποδεσμεύτηκαν (στα πλυντήρια, τις «Αποτυχημένες πλύσεις»)· το «Άνοιγμα στην Ιχνηλάτηση» ανοίγει το φορτίο.',
        ],
        en: [
          'Failures',
          '“Failures and loads not released” in a sterilizer’s details shows the cycles that failed or were not released (for washers, the “Failed washes”); “Open in Traceability” opens the load.',
        ],
      },
      {
        el: [
          'Τρεις τρόποι σύνδεσης',
          'Δίκτυο: η συσκευή ή το λογισμικό του κατασκευαστή στέλνει κάθε κύκλο αυτόματα με ένα κλειδί συσκευής («Κλειδί δικτύου»). Αρχείο: εξάγετε τους κύκλους σε USB (CSV ή Excel) και τους ανεβάζετε. Καλώδιο: η συσκευή συνδέεται σε υπολογιστή της Αποστείρωσης (Chrome ή Edge) και ό,τι τυπώνει διαβάζεται αυτόματα.',
        ],
        en: [
          'Three ways to connect',
          'Network: the device or the manufacturer’s software sends every cycle automatically with a device key (“Network key”). File: export the cycles to USB (CSV or Excel) and upload them. Cable: the device connects to a Sterilization computer (Chrome or Edge) and what it prints is read automatically.',
        ],
      },
      {
        el: [
          'Κύκλοι από τη συσκευή',
          'Στη φόρτωση εμφανίζονται οι νέοι κύκλοι των συνδεδεμένων συσκευών· το «Χρήση» συμπληρώνει κλίβανο, αριθμό κύκλου και πρόγραμμα και εσείς ελέγχετε και επιβεβαιώνετε. Αποτυχημένος κύκλος της συσκευής σημειώνεται ως αποτυχία. Κάθε συσκευή κρατά τους κύκλους της με θερμοκρασία, πίεση, διάρκεια και αποτέλεσμα· η στήλη «Φόρτωση» δείχνει αν ο κύκλος είναι «Σε φόρτωση» ή «Διαθέσιμος».',
        ],
        en: [
          'Cycles from the device',
          'When loading, the connected devices’ new cycles are listed; “Use” fills in sterilizer, cycle number and programme and you check and confirm. A cycle the device failed is marked as failed. Each device keeps its cycles with temperature, pressure, duration and result; the “Load” column shows whether a cycle is “In a load” or “Available”.',
        ],
      },
    ],
    steps: {
      el: [
        'Δείτε τη στήλη «Τώρα» για ό,τι τρέχει ή είναι εκτός λειτουργίας.',
        'Ανοίξτε έναν κλίβανο για τους κύκλους, τις αποτυχίες και τις δοκιμές του.',
        'Για σύνδεση: ο διαχειριστής προσθέτει τη συσκευή και διαλέγει «Κλειδί δικτύου», «Αρχείο» ή «Καλώδιο».',
      ],
      en: [
        'Check the “Now” column for what is running or out of service.',
        'Open a sterilizer for its cycles, failures and tests.',
        'To connect: the administrator adds the device and picks “Network key”, “File” or “Cable”.',
      ],
    },
    related: ['/equipment-tests', '/sterilization', '/traceability'],
  },
  {
    to: '/issues',
    permission: 'issue.view',
    title: {el: 'Εκκρεμότητες', en: 'Issues'},
    summary: {
      el: 'Προβλήματα Σετ και εργαλείων μέχρι την επίλυσή τους, και, όπου υπάρχουν, αποσύρσεις, αντικαταστάσεις και παραγγελίες.',
      en: 'Problems with Sets and instruments until they are resolved and, where the hospital has them, withdrawals, replacements and orders.',
    },
    audience: {el: 'Όλοι οι χρήστες', en: 'All users'},
    chapters: [
      {
        el: [
          'Δημιουργία',
          'Εκκρεμότητα δημιουργείται από την καρτέλα Σετ ή εργαλείου («Ενέργειες» → «Αναφορά προβλήματος»), από την «Αναφορά βλάβης» της εφαρμογής σάρωσης ή αυτόματα από απόκλιση στην παραλαβή ή στην καταμέτρηση. Απώλεια και αποστολή σε Service η Αποστείρωση τις δηλώνει από «Ενέργειες» → «Διαχείριση», γιατί αλλάζουν την κατάσταση· ένα τμήμα δηλώνει την απώλεια ως αναφορά και η Αποστείρωση την επιβεβαιώνει.',
        ],
        en: [
          'Creating',
          'An issue is created from a Set or instrument card (“Actions” → “Report a problem”), from the scanning app’s “Fault report”, or automatically from a deviation at receipt or in the count. Sterilization declares a loss or a Service send-off in “Actions” → “Manage”, because they change the state; a department reports a loss and Sterilization confirms it.',
        ],
      },
      {
        el: [
          'Καρτέλες',
          'Η Αποστείρωση και ο διαχειριστής βλέπουν τις καρτέλες «Προβλήματα» (ό,τι δήλωσαν οι χρήστες, για να ελεγχθεί και να επιλυθεί), «Αποσύρσεις & αντικαταστάσεις» (τα εργαλεία που πρέπει να αντικατασταθούν) και «Παραγγελίες» (οι παραγγελίες αγοράς), όταν το νοσοκομείο έχει αυτές τις λειτουργίες. Το αρχείο όλων των βλαβών για εκτύπωση είναι στις Αναφορές › «Ιστορικό βλαβών & απωλειών».',
        ],
        en: [
          'Tabs',
          'Sterilization and the administrator see the “Problems” tab (what users reported, to be checked and resolved), “Withdrawals & replacements” (the instruments to replace) and “Orders” (purchase orders), when the hospital has these features. The printable record of all damage is in Reports › “Damage & loss history”.',
        ],
      },
      {
        el: [
          'Αριθμοί',
          'Πάνω από τη λίστα, τέσσερις κάρτες: «Όλες», «Ανοικτές», «Πάνω από 7 ημέρες» (ανοικτές που περιμένουν πολύ) και «Επιλυμένες». Μετρούν μέσα στο τμήμα, τον τύπο και την αναζήτηση που έχετε επιλέξει· πατώντας μία, η λίστα δείχνει μόνο αυτές.',
        ],
        en: [
          'Numbers',
          'Above the list, four cards: “All”, “Open”, “Over 7 days” (open ones waiting long) and “Resolved”. They count within the department, type and search you chose; pressing one shows only those in the list.',
        ],
      },
      {
        el: [
          'Οι αναφορές ενός εργαλείου μαζί',
          'Η λίστα δείχνει μία γραμμή ανά εργαλείο ή Σετ: πολλές αναφορές του ίδιου εργαλείου είναι μία συζήτηση, με όλες τις σημειώσεις και φωτογραφίες. Από τις «Ενέργειες» μιας αναφοράς, το «Διόρθωση σημείωσης» αλλάζει το κείμενό της και το «Διαγραφή αναφοράς» τη διαγράφει (πηγαίνει στον Κάδο).',
        ],
        en: [
          'One instrument’s reports together',
          'The list shows one row per instrument or Set: several reports on the same instrument are one thread, with all the notes and photos. From a report’s “Actions”, “Correct the note” changes its text and “Delete report” deletes it (it goes to the Recycle bin).',
        ],
      },
      {
        el: [
          'Επίλυση: σε χρήση ή απόσυρση',
          'Το «Επίλυση» ρωτά «Τι αποφασίστηκε μετά τον έλεγχο;». «Ελέγχθηκε · σε χρήση»: το Σετ ή το εργαλείο συνεχίζει να χρησιμοποιείται, με προαιρετική σημείωση (π.χ. «Ακονίστηκε, κόβει κανονικά»). «Απόσυρση»: το εργαλείο βγαίνει από τη χρήση και από το Σετ του, με τις χρήσεις του, και μένει στο ιστορικό· ένα Σετ πηγαίνει στον Κάδο (μπορεί να επανέλθει) και τα εργαλεία του στο Απόθεμα. Σετ αποσύρει μόνο ο Προϊστάμενος Αποστείρωσης ή ο διαχειριστής, και όχι όσο είναι σε πλύσιμο, συσκευασία, κλίβανο, αναμονή αποδέσμευσης ή καθ’ οδόν. Μαζί κλείνουν και οι υπόλοιπες ανοικτές αναφορές του ίδιου εργαλείου.',
        ],
        en: [
          'Resolving: kept in use or withdrawn',
          '“Resolve” asks “What was decided after the check?”. “Checked · in use”: the Set or instrument goes on being used, with an optional note (e.g. “Sharpened, cuts normally”). “Retire”: the instrument leaves use and its Set, with its uses, and stays in the history; a Set goes to the Recycle bin (it can be restored) and its instruments to Stock. Only the Sterilization supervisor or the administrator withdraws a Set, and not while it is being washed, packed, in a sterilizer, waiting for release or on its way. The other open reports on the same instrument close with it.',
        ],
      },
    ],
    steps: {
      el: [
        'Πατήστε την κάρτα «Ανοικτές» (ή «Πάνω από 7 ημέρες» για όσες περιμένουν πολύ).',
        'Ανοίξτε την εκκρεμότητα και δείτε σημειώσεις και φωτογραφίες.',
        'Πατήστε «Επίλυση» και διαλέξτε «Ελέγχθηκε · σε χρήση» ή «Απόσυρση».',
      ],
      en: [
        'Press the “Open” card (or “Over 7 days” for those waiting long).',
        'Open the issue and see its notes and photos.',
        'Press “Resolve” and choose “Checked · in use” or “Retire”.',
      ],
    },
    related: ['/replacements', '/sterilization', '/movements'],
  },
  {
    to: '/replacements',
    permission: 'stock.manage',
    openedFrom: ['/issues'],
    title: {el: 'Αποσύρσεις, αντικαταστάσεις & παραγγελίες', en: 'Withdrawals, replacements & orders'},
    summary: {
      el: 'Τα εργαλεία σε Service, με βλάβη ή φθορά, χαμένα ή εκτός χρήσης: αν υπάρχει ίδιο στο Απόθεμα, αντικατάσταση με ένα κλικ, αλλιώς παραγγελία αγοράς.',
      en: 'Instruments in Service, damaged or worn, lost or out of use: replace from Stock in one click when it holds the same instrument, otherwise record a purchase order.',
    },
    audience: {el: 'Αποστείρωση και Διαχειριστής', en: 'Sterilization and Administrator'},
    chapters: [
      {
        el: [
          'Τι εμφανίζεται',
          'Στην καρτέλα «Αποσύρσεις & αντικαταστάσεις» των Εκκρεμοτήτων: εργαλεία σε Service, με ανοικτή αναφορά βλάβης ή φθοράς, χαμένα, εκτός χρήσης και αποσυρμένα. Για καθένα: το Σετ στο οποίο ανήκει (ή από το οποίο βγήκε), η αιτία, από πότε, και αν το Απόθεμα έχει ίδιο εργαλείο (ίδιος κωδικός ή, χωρίς κωδικό, ίδια ονομασία). Το φίλτρο «Αιτία» περιλαμβάνει και το «Αποσύρθηκε».',
        ],
        en: [
          'What it lists',
          'In the Issues “Withdrawals & replacements” tab: instruments in Service, with an open damage or wear report, lost, out of use and withdrawn. For each: the Set it belongs to (or left), the reason, since when, and whether Stock holds the same instrument (same code or, with no code, the same name). The “Reason” filter includes “Withdrawn” too.',
        ],
      },
      {
        el: [
          'Αριθμοί',
          'Πάνω από τη λίστα, τέσσερις κάρτες: «Προς αντικατάσταση», «Με απόθεμα» (υπάρχει ίδιο στο Απόθεμα), «Χωρίς απόθεμα» (χρειάζεται παραγγελία) και «Σε παραγγελία». Πατώντας μία, η λίστα δείχνει μόνο αυτά.',
        ],
        en: [
          'Numbers',
          'Above the list, four cards: “Need replacement”, “In stock” (Stock holds the same one), “Not in stock” (it needs ordering) and “On order”. Pressing one shows only those in the list.',
        ],
      },
      {
        el: [
          'Αντικατάσταση από Απόθεμα',
          '«Αντικατάσταση» βάζει ένα ίδιο εργαλείο από το Απόθεμα στο Σετ. Αν το χαλασμένο ήταν ακόμα μέσα, βγαίνει για Service. Επιλέξτε πολλά και πατήστε «Αντικατάσταση από Απόθεμα» για όλα μαζί· το ίδιο εργαλείο Αποθέματος δεν δίνεται δύο φορές. Ένα εργαλείο που επέστρεψε επισκευασμένο από Service πηγαίνει στο Απόθεμα με «Επιστροφή».',
        ],
        en: [
          'Replace from Stock',
          '“Replace” puts a matching Stock instrument into the Set. If the damaged one was still in it, it leaves for Service. Select several and press “Replace from Stock” for all at once; one Stock instrument is never used twice. An instrument that came back repaired from Service goes to Stock with “Return”.',
        ],
      },
      {
        el: [
          'Παραγγελία αγοράς',
          'Για όσα δεν υπάρχουν στο Απόθεμα: επιλέξτε τα και «Παραγγελία αγοράς», ή «Νέα παραγγελία» στην καρτέλα «Παραγγελίες». Γίνεται μία γραμμή ανά είδος με την ποσότητα· συμπληρώνετε προμηθευτή και σημείωση και πατάτε «Καταχώριση». Η παραγγελία εκτυπώνεται, σημειώνεται ως παραγγελθείσα ή ακυρωμένη, και με «Παραλαβή στο Απόθεμα» τα νέα εργαλεία καταχωρίζονται αυτόματα στο Απόθεμα με δικά τους barcodes. Αν ήρθε μόνο μέρος της, η «Μερική παραλαβή» κρατά τα υπόλοιπα σε αναμονή για «Παραλαβή υπολοίπων».',
        ],
        en: [
          'Purchase order',
          'For what Stock lacks: select it and “Purchase order”, or “New order” in the “Orders” tab. One line per kind with its quantity; add supplier and note and press “Record”. The order prints, is marked ordered or cancelled, and “Receive into Stock” registers the new instruments in Stock automatically, with their own barcodes. If only part of it came, “Partial receipt” keeps the rest waiting for “Receive the rest”.',
        ],
      },
    ],
    steps: {
      el: [
        'Πατήστε «Προς αντικατάσταση», «Με απόθεμα» ή «Χωρίς απόθεμα», ή φιλτράρετε με αιτία και τμήμα.',
        'Αντικαταστήστε από το Απόθεμα όσα έχουν διαθέσιμο.',
        'Για τα υπόλοιπα καταχωρίστε παραγγελία αγοράς και εκτυπώστε την.',
        'Όταν έρθουν, «Παραλαβή στο Απόθεμα»: τα νέα εργαλεία μπαίνουν στο Απόθεμα με δικά τους barcodes.',
      ],
      en: [
        'Press “Need replacement”, “In stock” or “Not in stock”, or filter by reason and department.',
        'Replace from Stock what it holds.',
        'Record a purchase order for the rest and print it.',
        'When they arrive, “Receive into Stock”: the new instruments enter Stock with their own barcodes.',
      ],
    },
    tip: {
      el: 'Η «Λήψη» (Excel ή PDF / Εκτύπωση) παίρνει ό,τι έχετε επιλέξει, αλλιώς ό,τι δείχνουν τα φίλτρα.',
      en: '“Download” (Excel or PDF / Print) takes your selection, otherwise what the filters show.',
    },
    related: ['/stock', '/issues', '/reports'],
  },
  {
    to: '/expiry',
    title: {el: 'Λήξεις αποστείρωσης', en: 'Sterility expiry'},
    summary: {
      el: 'Τα αποστειρωμένα Σετ και εργαλεία με την ημερομηνία λήξης τους: όσα λήγουν σύντομα και όσα έληξαν.',
      en: 'Sterile Sets and instruments with their expiry date: the ones expiring soon and the expired ones.',
    },
    audience: {
      el: 'Αποστείρωση, Διαχειριστής και τμήματα (το καθένα το δικό του)',
      en: 'Sterilization, Administrator and departments (each its own)',
    },
    chapters: [
      {
        el: [
          'Πότε ειδοποιεί',
          'Ένα Σετ ή εργαλείο «λήγει σύντομα» τον τελευταίο μήνα της αποστείρωσής του (τις τελευταίες 10 ημέρες για δίμηνη, την τελευταία εβδομάδα για μηνιαία). Τότε εμφανίζεται στο καμπανάκι, στο «Χρειάζεται προσοχή» της Επισκόπησης και σε αυτή τη λίστα· το τμήμα το βλέπει στην Αρχική του και στις δικές του ειδοποιήσεις.',
        ],
        en: [
          'When it warns',
          'A Set or instrument is “expiring soon” in the last month of its sterility (the last 10 days for 2 months, the last week for 1 month). It then shows in the bell, in the Overview’s “Needs attention” and in this list; the department sees it on its Home and in its own notifications.',
        ],
      },
      {
        el: [
          'Η λίστα',
          'Οι κάρτες «Λήγουν σύντομα», «Έληξαν» και «Κάθε λήξη» φιλτράρουν τη λίστα. Η στήλη «Λήγει σε» δείχνει πόσες ημέρες μένουν. Το «Λήψη» τη δίνει σε Excel ή PDF / Εκτύπωση.',
        ],
        en: [
          'The list',
          'The “Expiring soon”, “Expired” and “Any expiry” cards filter the list. The “Expires in” column shows the days left. “Download” gives it as Excel or PDF / Print.',
        ],
      },
      {
        el: [
          'Όταν λήξει',
          'Η εφαρμογή μόνο ειδοποιεί και το κρατά στη λίστα «Έληξαν»· δεν το στέλνει αυτόματα για επανεπεξεργασία. Μόλις σταλεί ξανά στην Αποστείρωση, η λήξη σβήνει και ορίζεται νέα στην επόμενη αποδέσμευση.',
        ],
        en: [
          'When it expires',
          'The app only warns and keeps it in the “Expired” list; it does not send it for reprocessing by itself. Once it is sent to Sterilization again, the expiry is cleared and a new one is set at the next release.',
        ],
      },
    ],
    steps: {
      el: [
        'Πατήστε «Λήγουν σύντομα» ή «Έληξαν» για να δείτε μόνο αυτά.',
        'Φιλτράρετε ανά τμήμα και ανοίξτε το Σετ ή το εργαλείο.',
        'Στείλτε το στην Αποστείρωση πριν χρησιμοποιηθεί.',
      ],
      en: [
        'Press “Expiring soon” or “Expired” to see only those.',
        'Filter by department and open the Set or instrument.',
        'Send it to Sterilization before it is used.',
      ],
    },
    tip: {
      el: 'Η προεπιλεγμένη διάρκεια του νοσοκομείου ορίζεται στις Ρυθμίσεις → Αποστείρωση → «Διάρκεια αποστείρωσης (προεπιλογή)».',
      en: 'The hospital’s default shelf life is set in Settings → Sterilization → “Sterile shelf life (default)”.',
    },
    related: ['/sterilization', '/sets', '/department/home'],
  },
  {
    to: '/sets',
    permission: 'asset.registry.view',
    title: {el: 'Σετ εργαλείων', en: 'Instrument sets'},
    summary: {
      el: 'Το μητρώο των Σετ: πού βρίσκονται, τι τους λείπει, πότε λήγουν.',
      en: 'The register of Sets: where they are, what they are missing, when they expire.',
    },
    audience: {el: 'Αποστείρωση και Διαχειριστής', en: 'Sterilization and Administrator'},
    chapters: [
      {
        el: [
          'Κάρτες και φίλτρα',
          'Οι κάρτες πάνω φιλτράρουν με ένα κλικ: «Όλα τα Σετ», «Στο τμήμα», «Έτοιμα για παραλαβή», «Με έλλειψη» και «Πλήρη». Τα υπόλοιπα φίλτρα (τμήμα, ειδικότητα, κατάσταση, λήξη) είναι στο κουμπί «Φίλτρα».',
        ],
        en: [
          'Cards and filters',
          'The cards above filter in one click: “All Sets”, “At department”, “Ready for pickup”, “Missing items” and “Complete”. The other filters (department, specialty, state, expiry) are in the “Filters” button.',
        ],
      },
      {
        el: [
          'Σύνθεση',
          'Κάθε Σετ έχει πρότυπη σύνθεση (τι πρέπει να περιέχει) και τα πραγματικά εργαλεία του. Όταν λείπει κάτι, το Σετ εμφανίζεται «Με έλλειψη». Ο Προϊστάμενος Αποστείρωσης προσθέτει εργαλεία από το Απόθεμα ή αφαιρεί εργαλεία· εργαλείο με δικό του χρώμα που μπαίνει σε Σετ ρωτά αν κρατά το χρώμα του.',
        ],
        en: [
          'Contents',
          'Each Set has template contents (what it should contain) and its actual instruments. When something is missing, the Set shows “Missing items”. The Sterilization supervisor adds instruments from Stock or removes them; an instrument with its own colour joining a Set asks whether it keeps its colour.',
        ],
      },
      {
        el: [
          'Λήψη πολλών Σετ (ZIP)',
          'Τσεκάρετε Σετ στη λίστα και από τη «Λήψη» διαλέξτε «ZIP επιλεγμένων»: ένα Excel με τα εργαλεία κάθε τσεκαρισμένου Σετ. Excel ή PDF / Εκτύπωση όλης της λίστας δίνονται αναλυτικά ή ομαδοποιημένα.',
        ],
        en: [
          'Downloading several Sets (ZIP)',
          'Tick Sets in the list and under “Download” choose “ZIP of ticked”: one Excel file with the instruments of each ticked Set. Excel or PDF / Print of the whole list come itemised or grouped.',
        ],
      },
      {
        el: [
          'Ιδιοκτησία',
          'Ένα Σετ μπορεί να ανήκει στο νοσοκομείο, σε ιατρό ή σε άλλον. Το όνομα του ιατρού εμφανίζεται και στην αναζήτηση.',
        ],
        en: [
          'Ownership',
          'A Set can belong to the hospital, a doctor or someone else. The doctor’s name is searchable.',
        ],
      },
    ],
    steps: {
      el: [
        'Βρείτε το Σετ με αναζήτηση ή φίλτρα.',
        'Ανοίξτε το για σύνθεση, ιστορικό και ενέργειες.',
        'Εκτυπώστε το φύλλο σύνθεσης όταν χρειάζεται.',
      ],
      en: [
        'Find the Set by search or filters.',
        'Open it for contents, history and actions.',
        'Print the contents sheet when needed.',
      ],
    },
    related: ['/tools', '/stock', '/reports', '/import'],
  },
  {
    to: '/tools',
    permission: 'asset.registry.view',
    title: {el: 'Όλα τα εργαλεία', en: 'All instruments'},
    summary: {
      el: 'Το γενικό μητρώο όλων των φυσικών εργαλείων, σε Σετ, μεμονωμένα ή στο Απόθεμα.',
      en: 'The register of every physical instrument, in Sets, standalone or in Stock.',
    },
    audience: {el: 'Αποστείρωση και Διαχειριστής', en: 'Sterilization and Administrator'},
    chapters: [
      {
        el: [
          'Φίλτρα',
          'Οι κάρτες πάνω από τη λίστα φιλτράρουν με ένα κλικ: «Όλα», «Σε Σετ», «Μεμονωμένα», «Απόθεμα». Τα υπόλοιπα φίλτρα βρίσκονται στο κουμπί «Φίλτρα»: τμήμα, ειδικότητα, εταιρεία, θέση, κατάσταση, «Με ή χωρίς όριο» και «Όλοι οι τύποι χρήσης».',
        ],
        en: [
          'Filters',
          'The cards above the list filter in one click: “All”, “In a Set”, “Standalone”, “Stock”. The other filters are in the “Filters” button: department, specialty, manufacturer, location, state, “With or without a limit” and “All usage types”.',
        ],
      },
      {
        el: [
          'Τύπος χρήσης',
          'Κάθε εργαλείο είναι «Χωρίς όριο», «Περιορισμένων χρήσεων» ή «Χρήσεις με έλεγχο φθοράς». Στη λίστα οι χρήσεις φαίνονται π.χ. «11 / 50», με σήμανση «Εξαντλημένο» όταν τελείωσαν και «Σε βλάβη» όταν έχει ανοικτή βλάβη. Το όριο και οι χρήσεις αλλάζουν μόνο από τον διαχειριστή και τον Προϊστάμενο Αποστείρωσης.',
        ],
        en: [
          'Usage type',
          'Each instrument is “No limit”, “Limited-use” or “Uses with a wear check”. In the list the uses read e.g. “11 / 50”, marked “Exhausted” when used up and “Under repair” when it has an open fault. The limit and uses can be changed only by the administrator and the Sterilization supervisor.',
        ],
      },
      {
        el: [
          'Ενέργειες',
          'Το «Νέο Εργαλείο» καταχωρίζει ένα εργαλείο. Στο «Ενέργειες» (⋯) είναι η «Μαζική εισαγωγή», που φέρνει εργαλεία και Σετ από Excel.',
        ],
        en: [
          'Actions',
          '“New instrument” registers one instrument. Under “Actions” (⋯) there is “Bulk import”, which brings instruments and Sets from Excel.',
        ],
      },
    ],
    steps: {
      el: [
        'Αναζητήστε με όνομα, κωδικό, barcode ή σειριακό αριθμό.',
        'Περιορίστε με τις κάρτες ή τα φίλτρα.',
        'Ανοίξτε το εργαλείο για λεπτομέρειες και ενέργειες.',
      ],
      en: [
        'Search by name, code, barcode or serial number.',
        'Narrow down with the cards or the filters.',
        'Open the instrument for details and actions.',
      ],
    },
    tip: {
      el: 'Η λίστα φορτώνει σταδιακά καθώς κάνετε κύλιση· για να βρείτε κάτι γρήγορα χρησιμοποιήστε την αναζήτηση.',
      en: 'The list loads progressively as you scroll; to find something quickly, use search.',
    },
    related: ['/sets', '/stock', '/standalone-tools', '/usage', '/import'],
  },
  {
    to: '/standalone-tools',
    permission: 'asset.registry.view',
    title: {el: 'Μεμονωμένα εργαλεία', en: 'Standalone instruments'},
    summary: {
      el: 'Εργαλεία που χρησιμοποιούνται αυτόνομα σε τμήματα, εκτός Σετ.',
      en: 'Instruments used on their own in departments, outside any Set.',
    },
    audience: {el: 'Αποστείρωση και Διαχειριστής', en: 'Sterilization and Administrator'},
    chapters: [
      {
        el: [
          'Τι είναι',
          'Μεμονωμένο είναι ένα εργαλείο που ανήκει σε τμήμα και κυκλοφορεί μόνο του. Πολλά ρομποτικά εργαλεία με όριο χρήσεων είναι μεμονωμένα.',
        ],
        en: [
          'What it is',
          'A standalone instrument belongs to a department and circulates on its own. Many robotic instruments with a usage limit are standalone.',
        ],
      },
      {
        el: [
          'Όριο χρήσεων',
          'Οι κάρτες «Με όριο χρήσεων», «Αχρησιμοποίητα» (με όριο και καμία χρήση ακόμα), «Λίγες χρήσεις» (σύμφωνα με το όριο ειδοποίησης) και «Εξαντλημένα» (χωρίς καμία χρήση πια, για απόσυρση) φιλτράρουν τη λίστα. Σε κάθε γραμμή φαίνονται οι χρήσεις και το όριο (π.χ. 11 / 50) και η λήξη αποστείρωσης.',
        ],
        en: [
          'Usage limits',
          'The “With usage limit”, “Unused” (a limit and no use yet), “Few uses left” (by the warning threshold) and “Exhausted” (no use left, to be withdrawn) cards filter the list. Each row shows the uses and the limit (e.g. 11 / 50) and the sterility expiry.',
        ],
      },
      {
        el: [
          'Ομαδοποίηση',
          'Το κουμπί «Ομαδοποίηση» ενώνει τα ίδια εργαλεία σε μία γραμμή, με το πλήθος των τεμαχίων, την κατάσταση, τα τμήματα και το εύρος χρήσεων. Το «Εμφάνιση τεμαχίων» ανοίγει τα τεμάχια μιας ομάδας.',
        ],
        en: [
          'Grouping',
          'The “Group” button joins identical instruments into one row, with the number of pieces, the state, the departments and the range of uses. “Show pieces” opens a group’s pieces.',
        ],
      },
    ],
    steps: {
      el: ['Φιλτράρετε με τμήμα ή με τις κάρτες χρήσεων.', 'Ανοίξτε το εργαλείο για λεπτομέρειες.'],
      en: ['Filter by department or with the use cards.', 'Open the instrument for details.'],
    },
    related: ['/tools', '/usage', '/reports'],
  },
  {
    to: '/stock',
    permission: 'stock.manage',
    title: {el: 'Απόθεμα εργαλείων', en: 'Instrument stock'},
    summary: {
      el: 'Διαθέσιμα εργαλεία εκτός Σετ και τμημάτων, έτοιμα να συμπληρώσουν Σετ, και τα ελάχιστα αποθέματα.',
      en: 'Available instruments outside Sets and departments, ready to complete a Set, and the minimum stock levels.',
    },
    audience: {el: 'Αποστείρωση και Διαχειριστής', en: 'Sterilization and Administrator'},
    chapters: [
      {
        el: [
          'Αριθμοί και καρτέλες',
          'Πάνω βλέπετε τους αριθμούς του Αποθέματος (εργαλεία, είδη, με όριο χρήσεων, κάτω από το ελάχιστο)· πατώντας μια κάρτα φιλτράρεται η λίστα, ενώ τα είδη και το «κάτω από το ελάχιστο» ανοίγουν τα Ελάχιστα αποθέματα. Από κάτω, οι καρτέλες «Εργαλεία Αποθέματος» και «Ελάχιστα αποθέματα» αλλάζουν τη λίστα.',
        ],
        en: [
          'Numbers and tabs',
          'At the top are the Stock numbers (instruments, kinds, with a usage limit, below the minimum); tapping a card filters the list, while the kinds and “below the minimum” open Minimum stock levels. Below them, the “Stock instruments” and “Minimum stock levels” tabs switch the list.',
        ],
      },
      {
        el: [
          'Ελάχιστα αποθέματα',
          'Όπου το νοσοκομείο έχει αυτή τη λειτουργία, ο διαχειριστής ορίζει πόσα εργαλεία κάθε είδους πρέπει να υπάρχουν πάντα στο Απόθεμα: διαλέξτε ένα είδος και συμπληρώστε το «Ελάχιστο». Όταν ένα είδος πέσει κάτω από το ελάχιστο, εμφανίζεται ειδοποίηση με πόσα λείπουν, και το «Παραγγελία για όσα λείπουν» ετοιμάζει την παραγγελία αγοράς.',
        ],
        en: [
          'Minimum stock levels',
          'Where the hospital has this feature, the administrator sets how many instruments of each kind must always be in Stock: pick a kind and fill in the “Minimum”. When a kind falls below its minimum, an alert says how many are missing, and “Order what is missing” prepares the purchase order.',
        ],
      },
      {
        el: [
          'Προσθήκη σε Σετ',
          'Η προσθήκη γίνεται μέσα από το Σετ: ανοίξτε το Σετ, πατήστε «Προσθήκη εργαλείων» και διαλέξτε από την καρτέλα Απόθεμα. Στα Σετ εργαλείων η κάρτα «Με έλλειψη» δείχνει τα Σετ που χρειάζονται συμπλήρωση.',
        ],
        en: [
          'Add to a Set',
          'Adding happens from the Set: open the Set, press “Add instruments” and pick from the Stock tab. In Instrument sets the “Missing items” card shows the Sets that need completing.',
        ],
      },
    ],
    steps: {
      el: [
        'Στα Σετ εργαλείων πατήστε «Με έλλειψη» για να δείτε τι λείπει.',
        'Ανοίξτε το Σετ και πατήστε «Προσθήκη εργαλείων».',
        'Διαλέξτε το εργαλείο από την καρτέλα Απόθεμα.',
      ],
      en: [
        'In Instrument sets press “Missing items” to see what is missing.',
        'Open the Set and press “Add instruments”.',
        'Pick the instrument from the Stock tab.',
      ],
    },
    related: ['/sets', '/tools', '/replacements'],
  },
  {
    to: '/usage',
    guide: true,
    title: {el: 'Χρήσεις εργαλείων: όριο, φθορά, clips', en: 'Instrument uses: limits, wear checks, clips'},
    summary: {
      el: 'Οι τρεις τύποι χρήσης, πώς μετρούν οι χρήσεις και τι γίνεται όταν τελειώσουν.',
      en: 'The three usage types, how uses are counted and what happens when they run out.',
    },
    audience: {el: 'Όλοι οι χρήστες', en: 'All users'},
    chapters: [
      {
        el: [
          'Τρεις τύποι χρήσης',
          '«Χωρίς όριο»: οι χρήσεις δεν μετρούν. «Περιορισμένων χρήσεων»: ο κατασκευαστής ορίζει πόσες φορές χρησιμοποιείται (π.χ. ρομποτικά)· φαίνεται το υπόλοιπο. «Χρήσεις με έλεγχο φθοράς»: χωρίς όριο, αλλά οι χρήσεις μετρούν, ώστε να ελέγχεται η φθορά του εργαλείου.',
        ],
        en: [
          'Three usage types',
          '“No limit”: uses are not counted. “Limited-use”: the manufacturer sets how many times it may be used (e.g. robotic instruments); what is left is shown. “Uses with a wear check”: no limit, but the uses are counted so the instrument’s wear can be checked.',
        ],
      },
      {
        el: [
          'Πώς μετρά μια χρήση',
          'Μία χρήση καταγράφεται με κάθε αποστολή προς Αποστείρωση μετά από χρήση σε ασθενή. Όσα δεν χρησιμοποιήθηκαν τα ξετσεκάρετε στην αποστολή: στέλνονται χωρίς να αφαιρεθεί χρήση.',
        ],
        en: [
          'What counts as a use',
          'One use is recorded with every dispatch to Sterilization after use on a patient. Untick the ones not used when sending: they are sent without losing a use.',
        ],
      },
      {
        el: [
          'Clips',
          'Για εργαλεία που χρησιμοποιούνται πολλές φορές σε ένα χειρουργείο (π.χ. κλιπ), η «Χρήσεις ανά χειρουργείο» ορίζεται «Πολλές (π.χ. κλιπ) · ερώτηση στην αποστολή». Η αποστολή ρωτά «Clips / χρήσεις» και αφαιρεί τόσες, ποτέ περισσότερες από όσες απομένουν.',
        ],
        en: [
          'Clips',
          'For instruments used several times in one operation (e.g. clip appliers), “Uses per operation” is set to “Several (e.g. clips) · asked at dispatch”. The dispatch asks for “Clips / uses” and takes that many, never more than are left.',
        ],
      },
      {
        el: [
          'Όταν τελειώσουν',
          'Στο μηδέν το εργαλείο τίθεται αυτόματα εκτός χρήσης και φαίνεται «Εξαντλημένο» στις λίστες· μένει ως ιστορικό στις Αναφορές › «Χρήσεις & αποσύρσεις» και εμφανίζεται στις Αποσύρσεις & αντικαταστάσεις για αντικατάσταση. Για εργαλεία με έλεγχο φθοράς, η «Επίλυση» μιας αναφοράς γράφει «Έλεγχος στις N χρήσεις».',
        ],
        en: [
          'When they run out',
          'At zero the instrument is taken out of use automatically and shows “Exhausted” in the lists; it stays as history in Reports › “Uses & retirements” and appears under Withdrawals & replacements to be replaced. For instruments with a wear check, “Resolve” on a report records “Checked at N uses”.',
        ],
      },
      {
        el: [
          'Διόρθωση χρήσεων',
          'Τον τύπο χρήσης και το όριο τα ορίζει ο Προϊστάμενος Αποστείρωσης ή ο διαχειριστής. Όπου το νοσοκομείο έχει τη χειροκίνητη καταγραφή χρήσεων, οι ίδιοι προσθέτουν ή διορθώνουν με το χέρι τις χρήσεις που έχουν ήδη γίνει, και στη δημιουργία του εργαλείου· η διόρθωση γράφεται στο ιστορικό.',
        ],
        en: [
          'Correcting uses',
          'The usage type and the limit are set by the Sterilization supervisor or the administrator. Where the hospital has manual use records, they also add or correct by hand the uses already made, including when creating the instrument; the correction is recorded in the history.',
        ],
      },
    ],
    steps: {
      el: [
        'Στην καρτέλα του εργαλείου δείτε τον «Τύπο χρήσης» και τις χρήσεις.',
        'Στην αποστολή επιβεβαιώστε τη χρήση ή ξετσεκάρετε ό,τι δεν χρησιμοποιήθηκε.',
        'Αντικαταστήστε έγκαιρα όσα πλησιάζουν στο όριο («Λίγες χρήσεις»).',
      ],
      en: [
        'On the instrument’s card see the “Usage type” and the uses.',
        'When sending, confirm the use or untick what was not used.',
        'Replace in good time what is close to its limit (“Few uses left”).',
      ],
    },
    tip: {
      el: 'Το όριο ειδοποίησης («Λίγες χρήσεις») ορίζεται στις Ρυθμίσεις → Γενικά → «Προειδοποίηση υπολοίπου χρήσεων».',
      en: 'The warning threshold (“Few uses left”) is set in Settings → General → “Remaining-use warning”.',
    },
    related: ['/tools', '/standalone-tools', '/department'],
  },
  {
    to: '/traceability',
    permission: 'traceability.view',
    title: {el: 'Ιχνηλάτηση', en: 'Traceability'},
    summary: {
      el: 'Η διαδρομή ενός Σετ ή εργαλείου, ενός ασθενούς ή ενός φορτίου κλιβάνου, και όλες οι κινήσεις του νοσοκομείου.',
      en: 'The path of a Set or instrument, a patient or a sterilizer load, and all the hospital’s movements.',
    },
    audience: {
      el: 'Αποστείρωση, Προϊστάμενος Αποστείρωσης, Διαχειριστής, Παρατηρητής',
      en: 'Sterilization, Sterilization supervisor, Administrator, Viewer',
    },
    chapters: [
      {
        el: [
          'Σετ ή εργαλείο',
          'Στην καρτέλα «Σετ / εργαλείο» σαρώστε ή γράψτε barcode Σετ (S…) ή εργαλείου (T…), ή ένα όνομα. Αν ταιριάζουν πολλά, εμφανίζεται «Βρέθηκαν N — διαλέξτε ένα». Χωρίς αναζήτηση, η λίστα δείχνει όσα «Κινήθηκαν πρόσφατα». Το αποτέλεσμα δείχνει πού είναι τώρα, τη ροή με τα στάδια (από, έστειλε, παρέδωσε, παρέλαβε, προς), κάθε κίνηση με ημερομηνία, χρήστη και κωδικό ασθενούς, τους κύκλους αποστείρωσης από τους οποίους πέρασε και τον τελευταίο ασθενή. Ένα εργαλείο μέσα σε Σετ δείχνει και τις κινήσεις του Σετ. Το «Καρτέλα Σετ» ή «Καρτέλα εργαλείου» ανοίγει την καρτέλα του.',
        ],
        en: [
          'Set or instrument',
          'On the “Set / instrument” tab scan or type a Set (S…) or instrument (T…) barcode, or a name. When several match, “N found — choose one” lists them. With no search, the list shows what “Moved recently”. The result shows where it is now, the flow through the stages (from, sent by, handed over by, received by, to), every movement with date, user and patient code, the sterilization cycles it went through and the last patient. An instrument in a Set also shows the Set’s movements. “Set card” or “Instrument card” opens its card.',
        ],
      },
      {
        el: [
          'Ασθενής',
          'Η καρτέλα «Ασθενής» δείχνει τους «Ασθενείς» με καταγραφές, με φίλτρο ημερομηνιών· γράψτε τον κωδικό ασθενούς ή διαλέξτε από τη λίστα. Η κάρτα του ασθενούς δείχνει «Τι χρησιμοποιήθηκε», το καθένα με τον κύκλο αποστείρωσης πριν τη χρήση και το αποτέλεσμά του, και την υπογεγραμμένη καταμέτρηση του Σετ όπου υπάρχει. Το «Εκτύπωση για τον φάκελο του ασθενούς» τυπώνει τη σελίδα για τον φάκελο. Ο ασθενής αναζητείται μόνο με κωδικό· ονοματεπώνυμο δεν καταγράφεται.',
        ],
        en: [
          'Patient',
          'The “Patient” tab lists the “Patients” with records, with a date filter; type the patient code or pick one from the list. The patient’s card shows “What was used”, each with the sterilization cycle before the use and its result, and the Set’s signed count where there is one. “Print for the patient’s file” prints the page for the file. Patients are searched by code only; no names are recorded.',
        ],
      },
      {
        el: [
          'Φορτίο κλιβάνου',
          'Η καρτέλα «Φορτίο κλιβάνου» δείχνει τα «Πρόσφατα φορτία»· διαλέξτε κλίβανο και γράψτε τον αριθμό κύκλου, ή πατήστε ένα φορτίο. Το φορτίο δείχνει κατάσταση, κύκλο, πρόγραμμα, δείκτες και το «Τι ήταν στο φορτίο»: για κάθε Σετ ή εργαλείο τον επόμενο κύκλο, πού είναι τώρα και τον ασθενή όπου χρησιμοποιήθηκε. Από εδώ γίνεται η «Ανάκληση φορτίου» (δείτε «Ανάκληση και επανεπεξεργασία»).',
        ],
        en: [
          'Sterilizer load',
          'The “Sterilizer load” tab lists the “Recent loads”; pick a sterilizer and enter the cycle number, or press a load. The load shows its state, cycle, programme, indicators and “What was in the load”: for each Set or instrument its next cycle, where it is now and the patient it was used on. “Recall load” is done from here (see “Recall and reprocessing”).',
        ],
      },
      {
        el: [
          'Όλες οι κινήσεις',
          'Η καρτέλα «Όλες οι κινήσεις» είναι το πλήρες ιστορικό του νοσοκομείου: κάθε παράδοση, παραλαβή, έλεγχος και μετακίνηση, με φίλτρα ημερομηνίας, κατεύθυνσης και ενέργειας και «Λήψη». Για να ανοίγει γρήγορα φορτώνει τις τελευταίες 90 ημέρες· το «Φόρτωση παλαιότερων» φέρνει τις υπόλοιπες. Κάθε κίνηση κρατά τον λογαριασμό με τον οποίο καταχωρίστηκε· όταν διαφέρει από το όνομα της κίνησης, φαίνεται ως «Λογαριασμός: …» με πορτοκαλί χρώμα. Το ιστορικό δεν τροποποιείται.',
        ],
        en: [
          'All movements',
          'The “All movements” tab is the hospital’s full history: every delivery, receipt, check and movement, with date, route and action filters and “Download”. To open quickly it loads the last 90 days; “Load older” brings the rest. Every movement keeps the account it was recorded under; when it differs from the name on the movement, it shows as “Account: …” in orange. The history is never edited.',
        ],
      },
      {
        el: [
          'Εκκαθάριση ιστορικού (Exeltos)',
          'Μόνο η Exeltos (ο κάτοχος της πλατφόρμας), μέσα σε ένα νοσοκομείο, βλέπει το «Εκκαθάριση ιστορικού» στις «Όλες οι κινήσεις». Τσεκάρει τις εγγραφές (ή «Επιλογή όλων των εμφανιζόμενων» μετά από φίλτρα) και πατά «Διαγραφή επιλεγμένων». Η διαγραφή είναι οριστική και καταγράφεται ως νέα εγγραφή.',
        ],
        en: [
          'Clearing history (Exeltos)',
          'Only Exeltos (the platform owner), inside a hospital, sees “Clear history” in “All movements”. They tick the entries (or “Select all shown” after filtering) and press “Delete selected”. The deletion is permanent and is recorded as a new entry.',
        ],
      },
      {
        el: [
          'Λήψη και εκτύπωση',
          'Το κουμπί «Λήψη» δίνει τα αποτελέσματα σε Excel ή PDF / Εκτύπωση, π.χ. για έλεγχο ποιότητας ή για ανάκληση.',
        ],
        en: [
          'Download and print',
          'The “Download” button gives the results as Excel or PDF / Print, e.g. for a quality review or a recall.',
        ],
      },
    ],
    steps: {
      el: [
        'Διαλέξτε τι ψάχνετε: Σετ / εργαλείο, ασθενή, φορτίο κλιβάνου ή όλες τις κινήσεις.',
        'Σαρώστε το barcode, γράψτε τον κωδικό ασθενούς ή διαλέξτε κλίβανο και κύκλο.',
        'Κατεβάστε ή εκτυπώστε τα αποτελέσματα αν χρειάζεται.',
      ],
      en: [
        'Choose what you are looking for: Set / instrument, patient, sterilizer load or all movements.',
        'Scan the barcode, type the patient code or pick the sterilizer and cycle.',
        'Download or print the results if needed.',
      ],
    },
    related: ['/recall', '/reports'],
  },
  {
    to: '/indicators',
    permission: 'indicators.view',
    title: {el: 'Δείκτες απόδοσης', en: 'KPIs'},
    summary: {
      el: 'Πώς μοιράζεται η δουλειά στις ώρες και τις ημέρες, πόσο κρατά ένας κύκλος ανά τμήμα, ποιος χρησιμοποιεί τι, και η ποιότητα.',
      en: 'How the work spreads over hours and days, how long a round takes per department, who uses what, and quality.',
    },
    audience: {
      el: 'Διαχειριστής νοσοκομείου και Προϊστάμενος Αποστείρωσης',
      en: 'Hospital administrator and Sterilization supervisor',
    },
    chapters: [
      {
        el: [
          'Περίοδος και σύγκριση',
          'Διαλέξτε «Σήμερα», «7 ημέρες», «30 ημέρες» ή «90 ημέρες». Κάθε αριθμός συγκρίνεται με την προηγούμενη ίδια περίοδο (π.χ. «↑ 20% από 5 τις προηγούμενες 30 ημέρες» ή «όπως πριν»)· πράσινο όταν η αλλαγή είναι καλή, κόκκινο όταν είναι κακή. Όσοι αριθμοί είναι σύνδεσμοι ανοίγουν τη λίστα τους.',
        ],
        en: [
          'Period and comparison',
          'Choose “Today”, “7 days”, “30 days” or “90 days”. Each figure is compared with the previous period of the same length (e.g. “↑ 20% from 5 in the previous 30 days” or “as before”); green when the change is good, red when it is bad. Figures that are links open their list.',
        ],
      },
      {
        el: [
          'Φόρτος',
          'Το «Φόρτος ανά ημέρα και ώρα» δείχνει κάθε κίνηση της περιόδου ανά ημέρα της εβδομάδας και ώρα, με την «Πιο φορτωμένη ώρα», την «Πιο φορτωμένη ημέρα» και τον «Μέσο όρο ανά ημέρα». Το «Κλίβανοι & Συσκευές» δίνει για κάθε κλίβανο και πλυντήριο τους κύκλους, τους ανεπιτυχείς και τη συχνότερη ημέρα.',
        ],
        en: [
          'Workload',
          '“Load by day and hour” shows every movement of the period by weekday and hour, with the “Busiest hour”, the “Busiest day” and the “Average per day”. “Sterilizers & devices” gives each sterilizer and washer its cycles, the failed ones and its busiest day.',
        ],
      },
      {
        el: [
          'Χρόνος κύκλου',
          'Για κάθε τμήμα, ο «Συνήθης χρόνος επιστροφής» από την αποστολή στην Αποστείρωση ως την επιστροφή στο τμήμα, και σε πόσο χρόνο επιστρέφει το 90% («Το 90% επιστρέφει σε»). Τμήματα πιο αργά ή πιο γρήγορα από το σύνηθες φαίνονται με τη διαφορά (π.χ. «+3 ώρες»).',
        ],
        en: [
          'Turnaround',
          'For each department, the “Typical turnaround” from the dispatch to Sterilization until it is back in the department, and the time within which 90% are back (“90% are back within”). Departments slower or quicker than usual show the difference (e.g. “+3 hours”).',
        ],
      },
      {
        el: [
          'Χρήση',
          'Οι «Χρήσεις σε ασθενή» ανά τμήμα (χρήσεις και ασθενείς), τα «Σετ που χρησιμοποιήθηκαν περισσότερο» (δηλαδή τα είδη επεμβάσεων) και τα «Εργαλεία που χρησιμοποιήθηκαν περισσότερο», συνολικά και σε κάθε τμήμα. Μία χρήση είναι μία αποστολή στην Αποστείρωση με κωδικό ασθενούς.',
        ],
        en: [
          'Use',
          'The “Uses on a patient” by department (uses and patients), the “Most used Sets” (that is, the kinds of operation) and the “Most used instruments”, overall and in each department. One use is one dispatch to Sterilization with a patient code.',
        ],
      },
      {
        el: [
          'Ποιότητα & απώλειες',
          'Οι «Ολοκληρωμένοι κύκλοι» με όσους ήταν ανεπιτυχείς, πήγαν σε επανεπεξεργασία ή ανακλήθηκαν («Ανακλήσεις»)· οι «Εκκρεμότητες ανά είδος» και «Εκκρεμότητες ανά τμήμα»· και οι «Απώλειες και λήξεις τώρα» ανά τμήμα.',
        ],
        en: [
          'Quality & losses',
          'The “Completed cycles” with those that failed, were reprocessed or recalled (“Recalls”); the “Issues by kind” and “Issues by department”; and the “Losses and expiries now” by department.',
        ],
      },
    ],
    steps: {
      el: [
        'Διαλέξτε την καρτέλα: Φόρτος, Χρόνος κύκλου, Χρήση ή Ποιότητα & απώλειες.',
        'Διαλέξτε περίοδο και συγκρίνετε με την προηγούμενη.',
        'Πατήστε έναν αριθμό-σύνδεσμο για να δείτε τις εγγραφές του.',
      ],
      en: [
        'Choose the tab: Workload, Turnaround, Use or Quality & losses.',
        'Choose a period and compare it with the previous one.',
        'Press a linked figure to see its records.',
      ],
    },
    tip: {
      el: 'Δείτε τον φόρτο ανά ώρα πριν αλλάξετε βάρδιες ή ώρες παραλαβής από τα τμήματα.',
      en: 'Check the workload by hour before changing shifts or the departments’ pickup times.',
    },
    related: ['/overview', '/reports', '/sterilizers'],
  },
  {
    to: '/reports',
    permission: 'reports.view',
    title: {el: 'Αναφορές', en: 'Reports'},
    summary: {
      el: 'Έτοιμες αναφορές με φίλτρα και λήψη σε Excel ή PDF.',
      en: 'Ready-made reports with filters and download as Excel or PDF.',
    },
    audience: {el: 'Αποστείρωση και Διαχειριστής', en: 'Sterilization and Administrator'},
    chapters: [
      {
        el: [
          'Διαθέσιμες αναφορές',
          'Απογραφή εξοπλισμού (ανά τμήμα ή ανά ειδικότητα), Ιστορικό βλαβών & απωλειών, Χρήσεις & αποσύρσεις, Φορτία κλιβάνου, Λήξεις αποστείρωσης και Παραδόσεις & παραλαβές. Η σύνθεση ενός Σετ τυπώνεται από την καρτέλα του Σετ και η ιχνηλασιμότητα ασθενούς βρίσκεται στην Ιχνηλάτηση.',
        ],
        en: [
          'Available reports',
          'Equipment inventory (by department or by specialty), Damage & loss history, Uses & retirements, Sterilizer loads, Sterility expiry and Deliveries & receipts. A Set’s contents print from the Set’s card and patient traceability is in Traceability.',
        ],
      },
      {
        el: [
          'Λήψη: Excel, PDF',
          'Το κουμπί «Λήψη» έχει «Excel (.xlsx)», πίνακα με φίλτρα για επεξεργασία, και «PDF / Εκτύπωση», προεπισκόπηση A4 για εκτύπωση ή αποθήκευση ως PDF. Όπου έχει νόημα, η καθεμία δίνεται «αναλυτικά» ή «ομαδοποιημένα» (ένα είδος ανά γραμμή, με σύνολα τεμαχίων και χρήσεων). Όλες παίρνουν τα αποτελέσματα με τα φίλτρα που έχετε ορίσει. Στήλες χωρίς τιμή δεν εμφανίζονται στην οθόνη· η λήψη τις κρατά.',
        ],
        en: [
          'Download: Excel, PDF',
          'The “Download” button has “Excel (.xlsx)”, a table with filters for editing, and “PDF / Print”, an A4 preview to print or save as PDF. Where it makes sense, each comes “itemised” or “grouped” (one kind per row, with totals of pieces and uses). All take the results with the filters you set. Columns with no value are not shown on screen; the download keeps them.',
        ],
      },
      {
        el: [
          'Χρήσεις & αποσύρσεις',
          'Εργαλεία με όριο που συμπλήρωσαν τις χρήσεις τους εμφανίζονται στις λίστες ως «Εξαντλημένο» και μένουν σε αυτή την αναφορά, με ημερομηνία και αιτία, μαζί με όσα αποσύρθηκαν. Τα φίλτρα χρήσεων είναι «Κρίσιμο», «Εξαντλημένα», «Αχρησιμοποίητα», «Χρησιμοποιημένα» και «Εκτός χρήσης».',
        ],
        en: [
          'Uses & retirements',
          'Instruments with a limit that used up their uses show as “Exhausted” in the lists and stay in this report, with date and reason, together with those withdrawn. The use filters are “Critical”, “Exhausted”, “Unused”, “Used” and “Out of use”.',
        ],
      },
    ],
    steps: {
      el: ['Επιλέξτε αναφορά.', 'Ορίστε φίλτρα.', 'Πατήστε «Λήψη» και διαλέξτε Excel ή PDF / Εκτύπωση.'],
      en: ['Pick a report.', 'Set the filters.', 'Press “Download” and choose Excel or PDF / Print.'],
    },
    related: ['/indicators', '/traceability'],
  },
  {
    to: '/movements',
    permission: 'history.view',
    title: {el: 'Ιστορικό', en: 'History'},
    summary: {
      el: 'Η αλυσίδα φύλαξης του τμήματος: κάθε κίνηση των Σετ και των εργαλείων του, ποιος, πότε και από πού προς πού.',
      en: 'The department’s chain of custody: every movement of its Sets and instruments, who, when and from where to where.',
    },
    audience: {
      el: 'Χρήστες τμήματος (οι υπόλοιποι ρόλοι το βρίσκουν στην Ιχνηλάτηση › «Όλες οι κινήσεις»)',
      en: 'Department users (the other roles find it in Traceability › “All movements”)',
    },
    chapters: [
      {
        el: [
          'Πρόσφατο και παλαιότερο ιστορικό',
          'Για να ανοίγει γρήγορα, η εφαρμογή φορτώνει το ιστορικό των τελευταίων 90 ημερών (τις συνθέσεις και τις αποδεσμεύσεις για 7 μήνες, όσο κρατά η μεγαλύτερη διάρκεια αποστείρωσης). Το «Φόρτωση παλαιότερων» φέρνει και τις υπόλοιπες εγγραφές. Τίποτα δεν σβήνεται: όλο το ιστορικό μένει στη βάση.',
        ],
        en: [
          'Recent and older history',
          'To open quickly, the app loads the last 90 days of history (assemblies and releases for 7 months, as long as the longest sterile shelf life). “Load older” brings the rest. Nothing is deleted: all history stays in the database.',
        ],
      },
      {
        el: [
          'Ποιος έκανε την κίνηση',
          'Κάθε εγγραφή κρατά τον λογαριασμό με τον οποίο καταχωρίστηκε· τον γράφει η ίδια η βάση δεδομένων, όχι η συσκευή, και δεν αλλάζει. Όταν ο λογαριασμός διαφέρει από το όνομα της κίνησης, φαίνεται ως «Λογαριασμός: …» με πορτοκαλί χρώμα. Από τις λεπτομέρειες, το «Άνοιγμα καρτέλας» ανοίγει το Σετ ή το εργαλείο.',
        ],
        en: [
          'Who made the movement',
          'Every entry keeps the account it was recorded under; the database itself writes it, not the device, and it never changes. When the account differs from the name on the movement, it shows as “Account: …” in orange. From the details, “Open card” opens the Set or instrument.',
        ],
      },
      {
        el: [
          'Μορφή ημερομηνίας',
          'Όλες οι ημερομηνίες εμφανίζονται με τον ίδιο τρόπο, ημέρα/μήνας/έτος και ώρα σε 24ωρο: 08/10/2026 13:05. Εγγραφές που καταχωρίστηκαν παλαιότερα ως «8/10/26, 1:05 μ.μ.» εμφανίζονται κι αυτές έτσι· η εγγραφή στη βάση δεν αλλάζει.',
        ],
        en: [
          'Date format',
          'All dates show the same way, day/month/year and time in 24 hours: 08/10/2026 13:05. Entries recorded earlier as “8/10/26, 1:05 μ.μ.” show this way too; the entry in the database does not change.',
        ],
      },
      {
        el: [
          'Αμετάβλητο',
          'Οι εγγραφές του ιστορικού δεν τροποποιούνται. Χρησιμοποιήστε τα φίλτρα ημερομηνίας, κατεύθυνσης και ενέργειας για να βρείτε μια κίνηση.',
        ],
        en: [
          'Immutable',
          'History records are never changed. Use the date, route and action filters to find a movement.',
        ],
      },
    ],
    steps: {
      el: ['Φιλτράρετε με ημερομηνία ή barcode.', 'Πατήστε μια κίνηση για πλήρεις λεπτομέρειες.'],
      en: ['Filter by date or barcode.', 'Click a movement for full details.'],
    },
    related: ['/department', '/department/home'],
  },
  {
    to: '/hospital',
    permission: 'studio.manage',
    title: {el: 'Οργάνωση', en: 'Organization'},
    summary: {
      el: 'Οι χρήστες, οι προσκλήσεις, οι αιτήσεις πρόσβασης, τα τμήματα και οι ρόλοι του νοσοκομείου.',
      en: 'The hospital’s users, invitations, access requests, departments and roles.',
    },
    audience: {el: 'Διαχειριστής νοσοκομείου', en: 'Hospital administrator'},
    chapters: [
      {
        el: [
          'Πρόσκληση',
          '«Προσθήκη χρήστη» → «Πρόσκληση ατόμου»: ρόλος, email και (αν θέλετε) τμήμα. «Αποστολή email» στέλνει τον σύνδεσμο εγγραφής· «Αντιγραφή συνδέσμου» τον αντιγράφει για να τον στείλετε όπως θέλετε (Viber, SMS). Ισχύει 7 ημέρες. Ο χρήστης συμπληρώνει όνομα, τμήμα και συνθηματικό και βλέπει αμέσως το όνομα χρήστη του. Μέχρι να κάνει εγγραφή η πρόσκληση φαίνεται εδώ, όπου την ξαναστέλνετε, αντιγράφετε τον σύνδεσμο ή την ακυρώνετε.',
        ],
        en: [
          'Invitation',
          '“Add user” → “Invite a person”: role, email and (if you like) department. “Send email” sends the signup link; “Copy link” copies it to send any way you like (Viber, SMS). It is valid 7 days. The user fills in their name, department and password and sees their username at once. Until they sign up the invitation shows here, where you resend it, copy the link or cancel it.',
        ],
      },
      {
        el: [
          'Κοινός σύνδεσμος και αρχείο',
          'Για πολλούς μαζί: ο «Κοινός σύνδεσμος νοσοκομείου» (10 ημέρες) μοιράζεται στο προσωπικό, κάνουν εγγραφή με τον ίδιο τρόπο, επιβεβαιώνουν το email τους και τους εγκρίνετε. «Από αρχείο Excel ή CSV» (Ονοματεπώνυμο, Email, Τμήμα, Ρόλος) δημιουργεί αμέσως τους λογαριασμούς χωρίς έγκριση και ο καθένας λαμβάνει email με όνομα χρήστη και σύνδεσμο κωδικού.',
        ],
        en: [
          'Hospital link and file',
          'For many at once: share the “Hospital signup link” (10 days) with staff; they sign up the same way, confirm their email and you approve them. “From an Excel or CSV file” (Name, Email, Department, Role) creates the accounts at once, without approval, and each person gets an email with a username and a password link.',
        ],
      },
      {
        el: [
          'Έγκριση',
          'Τα αιτήματα εμφανίζονται πορτοκαλί, με αριθμό στο καμπανάκι (δεν στέλνεται email). Ελέγξτε όνομα, email και τμήμα, ορίστε ρόλο και πατήστε «Έγκριση» ή «Απόρριψη». Με την έγκριση ο χρήστης λαμβάνει ένα email και συνδέεται με το όνομα χρήστη και το συνθηματικό που όρισε· με την απόρριψη λαμβάνει ένα email και ο λογαριασμός του διαγράφεται.',
        ],
        en: [
          'Approval',
          'Requests show in orange, with a count on the bell (no email is sent). Check the name, email and department, set the role and press “Approve” or “Reject”. On approval the user gets one email and signs in with their username and the password they set; on rejection they get one email and their account is removed.',
        ],
      },
      {
        el: [
          'Χρήστες',
          'Η καρτέλα Χρήστες δείχνει «N αιτήματα» όταν περιμένουν εγκρίσεις· τα φίλτρα περιορίζουν τη λίστα ανά τμήμα, ρόλο και πρόσβαση (Ενεργοί, Ανενεργοί, Εκκρεμεί πρόσκληση). Πατώντας έναν χρήστη αλλάζετε ρόλο ή τμήμα ή τον απενεργοποιείτε. «Αποστολή συνδέσμου αλλαγής κωδικού» βοηθά όποιον ξέχασε το συνθηματικό του. Η «Διαγραφή» αφαιρεί εντελώς τον λογαριασμό· το ιστορικό κινήσεών του μένει. Τα ονόματα χρήστη κατεβαίνουν σε Excel ή τυπώνονται ανά τμήμα.',
        ],
        en: [
          'Users',
          'The Users tab shows “N requests” when approvals are waiting; the filters narrow the list by department, role and access (Active, Inactive, Invitation pending). Open a user to change the role or department, or to deactivate them. “Send password change link” helps someone who forgot their password. “Delete” removes the account completely; their movement history stays. The usernames download as Excel or print by department.',
        ],
      },
      {
        el: [
          'Τμήματα',
          'Προσθέστε, μετονομάστε ή απενεργοποιήστε τμήματα. Κάθε τμήμα δείχνει τι έχει, π.χ. «4 χρήστες · 12 Σετ», και τις στήλες «Καταμέτρηση» (το τμήμα μετρά τα εργαλεία πριν την αποστολή) και «Κωδ. ασθενούς» (ο κωδικός ασθενούς είναι υποχρεωτικός στην αποστολή). Τα ονόματα εμφανίζονται στις εγγραφές, στις εισαγωγές και σε όλες τις λίστες· απενεργοποιημένο τμήμα δεν προσφέρεται σε νέους χρήστες.',
        ],
        en: [
          'Departments',
          'Add, rename or deactivate departments. Each department shows what it holds, e.g. “4 users · 12 Sets”, and the “Count” column (the department counts the instruments before sending) and the “Patient code” column (the patient code is required when sending). The names appear in signups, imports and every list; a deactivated department is not offered to new users.',
        ],
      },
      {
        el: [
          'Ρόλοι & δικαιώματα',
          'Η καρτέλα «Ρόλοι & δικαιώματα» δείχνει, μόνο για ανάγνωση, «Ποιος κάνει τι»: τι επιτρέπει κάθε ρόλος, ώστε να διαλέγετε σωστά στις εγκρίσεις. Τα δικαιώματα ανά ρόλο τα ρυθμίζει η Exeltos.',
        ],
        en: [
          'Roles & permissions',
          'The “Roles & permissions” tab shows, read-only, “Who does what”: what each role allows, so you choose correctly when approving. Exeltos sets the permissions of each role.',
        ],
      },
    ],
    steps: {
      el: [
        'Τμήματα: βεβαιωθείτε ότι υπάρχουν όλα, με τη σωστή καταμέτρηση και κωδικό ασθενούς.',
        'Χρήστες → «Προσθήκη χρήστη»: πρόσκληση ατόμου, κοινός σύνδεσμος ή αρχείο.',
        'Εγκρίνετε τις αιτήσεις με τον σωστό ρόλο.',
        'Πατήστε «Ανανέωση» για τις τελευταίες αιτήσεις.',
      ],
      en: [
        'Departments: make sure they all exist, with the right count and patient code.',
        'Users → “Add user”: invite a person, the hospital link or a file.',
        'Approve the requests with the right role.',
        'Press “Refresh” for the latest requests.',
      ],
    },
    checks: {
      el: [
        'Κάθε χρήστης τμήματος έχει το σωστό τμήμα.',
        'Όσοι έφυγαν από το νοσοκομείο είναι ανενεργοί ή διαγραμμένοι.',
      ],
      en: ['Every department user has the right department.', 'People who left the hospital are inactive or deleted.'],
    },
    tip: {
      el: 'Αν ένα email πρόσκλησης δεν φτάνει, ζητήστε να ελέγξουν τα ανεπιθύμητα ή αντιγράψτε τον σύνδεσμο και στείλτε τον εσείς.',
      en: 'If an invitation email does not arrive, ask them to check spam or copy the link and send it yourself.',
    },
    related: ['/start-admin', '/roles', '/studio'],
  },
  {
    to: '/hospitals',
    permission: 'studio.manage',
    title: {el: 'Νοσοκομεία', en: 'Hospitals'},
    summary: {
      el: 'Όλα τα νοσοκομεία της πλατφόρμας: δημιουργία, κατάσταση, λειτουργίες και είσοδος για εργασία μέσα σε ένα νοσοκομείο.',
      en: 'Every hospital on the platform: creation, status, features and entering one to work with its data.',
    },
    audience: {el: 'Exeltos (κάτοχος της πλατφόρμας)', en: 'Exeltos (platform owner)'},
    chapters: [
      {
        el: [
          'Νέο νοσοκομείο',
          '«Νέο νοσοκομείο» με όνομα, κανονική χρήση ή δοκιμαστική περίοδο, και τον διαχειριστή του. Η δοκιμαστική περίοδος είναι άδειο νοσοκομείο με πραγματικά δεδομένα: στη λίστα «Νοσοκομεία» κάθε γραμμή δείχνει τον τύπο χρήσης και το «+30 ημέρες» την παρατείνει· μετά τη λήξη το νοσοκομείο κλειδώνει για όλους εκτός από εσάς, τα δεδομένα μένουν. Για να δείξετε την εφαρμογή σε υποψήφιο πελάτη χρησιμοποιήστε το «Demo αξιολόγησης», που έχει δοκιμαστικά δεδομένα.',
        ],
        en: [
          'New hospital',
          '“New hospital” with a name, standard use or a trial, and its administrator. A trial is an empty hospital with real data: in the “Hospitals” list each row shows its plan and “+30 days” extends it; after it ends the hospital locks for everyone but you, the data stays. To show the app to a prospective customer use an “Evaluation demo”, which has sample data.',
        ],
      },
      {
        el: [
          'Λειτουργίες',
          'Για κάθε νοσοκομείο ενεργοποιείτε τις λειτουργίες που έχει: Αποσύρσεις & αντικαταστάσεις, Παραγγελίες, Ελάχιστα αποθέματα, Συσκευές, Καταμέτρηση εργαλείων, Δοκιμές εξοπλισμού και Χειροκίνητη καταγραφή χρήσεων. Ένα νοσοκομείο χωρίς μια λειτουργία δεν βλέπει τις οθόνες, τους αριθμούς και τις ειδοποιήσεις της.',
        ],
        en: [
          'Features',
          'For each hospital you turn on the features it has: Withdrawals & replacements, Orders, Minimum stock, Devices, Instrument count, Equipment tests and Manual use records. A hospital without a feature does not see its screens, counts or alerts.',
        ],
      },
      {
        el: [
          'Διαχειριστής νοσοκομείου',
          'Από τους «Χρήστες» του μενού της πλατφόρμας επιλέξτε το νοσοκομείο και στείλτε πρόσκληση στον διαχειριστή του. Λαμβάνει απευθείας όνομα χρήστη και σύνδεσμο κωδικού· από εκεί και πέρα προσκαλεί ο ίδιος το προσωπικό του.',
        ],
        en: [
          'Hospital administrator',
          'In the platform menu’s “Users” pick the hospital and invite its administrator. They get a username and a password link straight away; from then on they invite their own staff.',
        ],
      },
      {
        el: [
          'Είσοδος',
          '«Είσοδος» σε κάθε γραμμή της λίστας σας μεταφέρει μέσα στο νοσοκομείο, με τα δικά του δεδομένα και μενού. Η πάνω μπάρα δείχνει πού εργάζεστε· «Επιστροφή στο Studio» επιστρέφει.',
        ],
        en: [
          'Enter',
          '“Enter” on a row of the list takes you into the hospital, with its own data and menu. The top bar shows where you are working; “Back to Studio” takes you back.',
        ],
      },
    ],
    steps: {
      el: [
        'Δημιουργήστε το νοσοκομείο.',
        'Ορίστε δοκιμαστική περίοδο ή κανονική χρήση και τις λειτουργίες του.',
        'Προσκαλέστε τον διαχειριστή του.',
        'Μπείτε για να βοηθήσετε στην εισαγωγή δεδομένων αν χρειάζεται.',
      ],
      en: [
        'Create the hospital.',
        'Set a trial or standard use and its features.',
        'Invite its administrator.',
        'Enter it to help with the data import if needed.',
      ],
    },
    related: ['/platform', '/studio'],
  },
  {
    to: '/studio',
    permission: 'studio.manage',
    title: {el: 'Ρυθμίσεις', en: 'Settings'},
    summary: {
      el: 'Οι ρυθμίσεις του νοσοκομείου, σε κατηγορίες: Νοσοκομείο, Αποστείρωση, Βιβλιοθήκες, Ετικέτες, Γενικά.',
      en: 'The hospital’s settings, by category: Hospital, Sterilization, Libraries, Labels, General.',
    },
    audience: {el: 'Διαχειριστής νοσοκομείου', en: 'Hospital administrator'},
    chapters: [
      {
        el: [
          'Νοσοκομείο',
          'Τα στοιχεία του νοσοκομείου (όνομα, διεύθυνση, στοιχεία επικοινωνίας), που εμφανίζονται στις εκτυπώσεις.',
        ],
        en: ['Hospital', 'The hospital’s details (name, address, contact details), which appear on printouts.'],
      },
      {
        el: [
          'Αποστείρωση: δοκιμές και διάρκεια',
          'Στις «Δοκιμές εξοπλισμού» διαλέγετε ποιες δοκιμές κάνει κάθε κλίβανος και πλυντήριο· μόνο αυτές ζητούνται πριν τη φόρτωση. Εδώ ορίζεται και η «Διάρκεια αποστείρωσης (προεπιλογή)»: 1, 2, 3 ή 6 μήνες. Τα στάδια της ροής και οι πολιτικές της (παραλαβή και παράδοση, τμήματα χωρίς έλεγχο, καθαρισμός, αποδέσμευση με βιολογικό σε αναμονή) τα ρυθμίζει η Exeltos μαζί σας.',
        ],
        en: [
          'Sterilization: tests and shelf life',
          'Under “Equipment tests” you choose which tests each sterilizer and washer does; only those are asked for before loading. The “Sterile shelf life (default)” is set here too: 1, 2, 3 or 6 months. The flow’s stages and its policies (receipt and delivery, departments without the check, washing, release with a biological indicator pending) are set by Exeltos together with you.',
        ],
      },
      {
        el: [
          'Βιβλιοθήκες',
          'Τμήματα, ειδικότητες, κατασκευαστές, προμηθευτές, κατηγορίες εργαλείων, κλίβανοι, πλυντήρια και χρωματικοί μάρτυρες. Ό,τι ορίζεται εδώ εμφανίζεται στις επιλογές όλης της εφαρμογής. Στους «Κλιβάνους», η «Προσθήκη κλιβάνων» προσθέτει πολλούς μαζί με τον τρόπο ονομασίας του νοσοκομείου (Κλίβανος A, B, C… ή 1, 2, 3…)· οι κλίβανοι εμφανίζονται στη Φόρτωση κλιβάνου και τα πλυντήρια στη Φόρτωση πλυντηρίου.',
        ],
        en: [
          'Libraries',
          'Departments, specialties, manufacturers, suppliers, instrument categories, sterilizers, washers and colour markers. Whatever you define here appears in the choices across the app. In “Sterilizers”, “Add sterilizers” adds several at once in the hospital’s naming (Sterilizer A, B, C… or 1, 2, 3…); the sterilizers appear in the Sterilizer load and the washers in the Washer load.',
        ],
      },
      {
        el: [
          'Προγράμματα κλιβάνου',
          'Κάθε κλίβανος έχει τα δικά του «Προγράμματα»: θερμοκρασία, «Αποστείρωση (λεπτά)», «Όλος ο κύκλος (λεπτά)» και όνομα (π.χ. Prion). Στη φόρτωση προσφέρονται μόνο τα προγράμματα του κλιβάνου που διαλέξατε. Το «Τέλος κύκλου» είναι «Χειροκίνητο» (κλείνει όταν πατηθεί «Τέλος κύκλου») ή «Αυτόματο» (κλείνει μόνος του στο τέλος του προγράμματος· χρειάζεται «Όλος ο κύκλος (λεπτά)» σε κάθε πρόγραμμα).',
        ],
        en: [
          'Sterilizer programmes',
          'Each sterilizer has its own “Programmes”: temperature, “Sterilization (min)”, “Whole cycle (min)” and a name (e.g. Prion). When loading, only the programmes of the chosen sterilizer are offered. The “End of cycle” is “By hand” (it closes when “End of cycle” is pressed) or “Automatic” (it closes by itself at the end of the programme; each programme then needs its “Whole cycle (min)”).',
        ],
      },
      {
        el: [
          'Ετικέτες',
          'Η ετικέτα barcode του νοσοκομείου: τρία μεγέθη (50×25, 70×35, 100×58 mm) και κεφαλίδα SurgiTrack, λογότυπο, δικό σας κείμενο ή καμία.',
        ],
        en: [
          'Labels',
          'The hospital’s barcode label: three sizes (50×25, 70×35, 100×58 mm) with a SurgiTrack, logo, custom text or no header.',
        ],
      },
      {
        el: [
          'Γενικά',
          'Η «Προειδοποίηση υπολοίπου χρήσεων» ορίζει πότε ένα εργαλείο εμφανίζεται με «Λίγες χρήσεις». Το «Κλείδωμα οθόνης μετά από αδράνεια» (προεπιλογή 15 λεπτά, ή Ποτέ) κλειδώνει τα κοινόχρηστα tablet. Το «Email υπενθυμίσεων κάθε πρωί» στέλνει γύρω στις 8 στους διαχειριστές (και, αν θέλετε, στον Προϊστάμενο Αποστείρωσης) ό,τι περιμένει, μόνο όταν κάτι περιμένει. Οι «Οδηγοί οθόνης» ορίζουν αν οι χρήστες βλέπουν την πυξίδα με τα πρώτα βήματα κάθε οθόνης.',
        ],
        en: [
          'General',
          'The “Remaining-use warning” sets when an instrument shows as “Few uses left”. “Screen lock after inactivity” (15 minutes by default, or Never) locks shared tablets. “Reminder email every morning” sends what is waiting to the administrators (and, if you like, the Sterilization supervisor) around 8, only when something is waiting. “Screen guides” sets whether users see the compass with each screen’s first steps.',
        ],
      },
    ],
    steps: {
      el: ['Επιλέξτε κατηγορία.', 'Κάντε τις αλλαγές.', 'Αποθηκεύστε· οι αλλαγές ισχύουν αμέσως.'],
      en: ['Pick a category.', 'Make your changes.', 'Save; changes apply at once.'],
    },
    related: ['/hospital', '/start-admin', '/equipment-tests'],
  },
  {
    to: '/import',
    permission: 'asset.create',
    openedFrom: ['/tools', '/sets'],
    title: {el: 'Μαζική εισαγωγή', en: 'Bulk import'},
    summary: {
      el: 'Εισαγωγή εργαλείων και Σετ από Excel ή CSV, με προεπισκόπηση πριν γραφτεί οτιδήποτε.',
      en: 'Import instruments and Sets from Excel or CSV, with a preview before anything is written.',
    },
    audience: {
      el: 'Διαχειριστής και Προϊστάμενος Αποστείρωσης',
      en: 'Administrator and Sterilization supervisor',
    },
    chapters: [
      {
        el: [
          'Το αρχείο',
          'Κατεβάστε το «Πρότυπο Excel». Μία γραμμή ανά εργαλείο: Σετ, κωδικός, όνομα εργαλείου (υποχρεωτικό), ποσότητα, τμήμα, ειδικότητα, κατασκευαστής, μέγιστες χρήσεις, σειριακός αριθμός. Ίδιο όνομα Σετ = ίδιο Σετ· κενό Σετ = μεμονωμένο εργαλείο· κενό τμήμα = Απόθεμα.',
        ],
        en: [
          'The file',
          'Download the “Excel template”. One row per instrument: Set, code, instrument name (required), quantity, department, specialty, manufacturer, max uses, serial number. Same Set name = same Set; no Set = standalone instrument; no department = Stock.',
        ],
      },
      {
        el: [
          'Στήλες και «Ίδιο σε όλες τις γραμμές»',
          'Οι στήλες αναγνωρίζονται αυτόματα· αν μια στήλη δεν βρέθηκε, την αντιστοιχίζετε με το χέρι. Για τμήμα, ειδικότητα και τύπο χρήσης μπορείτε αντί για στήλη να διαλέξετε μία τιμή «Ίδιο σε όλες τις γραμμές». Μετά πατήστε «Έλεγχος γραμμών».',
        ],
        en: [
          'Columns and “The same for every row”',
          'Columns are recognised automatically; if one is not found, you map it by hand. For department, specialty and usage type you can pick one value “The same for every row” instead of a column. Then press “Check rows”.',
        ],
      },
      {
        el: [
          'Προεπισκόπηση',
          'Πριν την εισαγωγή βλέπετε πόσα Σετ, μεμονωμένα και εργαλεία Αποθέματος θα δημιουργηθούν, τη λίστα εργαλείων με αναζήτηση και τις γραμμές με πρόβλημα. Η εισαγωγή μπορεί να γράψει τις ονομασίες ενιαία (κεφαλαία χωρίς τόνους, ίδια γραφή μονάδων) και να χρησιμοποιήσει την ονομασία που ήδη έχει το νοσοκομείο για τον ίδιο κωδικό, ώστε να μη δημιουργηθούν διπλές ονομασίες.',
        ],
        en: [
          'Preview',
          'Before importing you see how many Sets, standalone and Stock instruments will be created, the instrument list with search and the rows with problems. The import can write names uniformly (capitals without accents, units written the same way) and use the name the hospital already has for the same code, so no duplicate names are created.',
        ],
      },
      {
        el: [
          'Αναίρεση',
          'Κάθε εισαγωγή εμφανίζεται στις «Εισαγωγές σε αυτό το νοσοκομείο» και αναιρείται ολόκληρη με «Αναίρεση» (επιβεβαίωση «Αναίρεση εισαγωγής»), όσο κανένα αντικείμενό της δεν έχει χρησιμοποιηθεί.',
        ],
        en: [
          'Undo',
          'Every import appears under “Imports in this hospital” and can be undone in full with “Undo” (confirmed with “Undo import”), as long as none of its items has been used.',
        ],
      },
    ],
    steps: {
      el: [
        'Σετ εργαλείων → «Μαζική εισαγωγή», ή Όλα τα εργαλεία → «Ενέργειες» → «Μαζική εισαγωγή».',
        'Κατεβάστε το πρότυπο και συμπληρώστε το.',
        'Σύρετε το αρχείο στη σελίδα.',
        'Ελέγξτε στήλες, προεπισκόπηση, προβλήματα και ονομασίες.',
        'Πατήστε «Εισαγωγή».',
      ],
      en: [
        'Instrument sets → “Bulk import”, or All instruments → “Actions” → “Bulk import”.',
        'Download the template and fill it in.',
        'Drag the file onto the page.',
        'Check the columns, preview, problems and names.',
        'Press “Import”.',
      ],
    },
    checks: {
      el: [
        'Τα ονόματα τμημάτων είναι ίδια με αυτά της σελίδας Οργάνωση.',
        'Οι γραμμές με πρόβλημα διορθώθηκαν ή δεν χρειάζονται.',
      ],
      en: ['Department names match those in Organization.', 'Rows with problems were fixed or are not needed.'],
    },
    related: ['/sets', '/tools', '/usage'],
  },
  {
    to: '/tools/names',
    permission: 'asset.edit',
    ownerOnly: true,
    openedFrom: ['/tools'],
    title: {el: 'Έλεγχος ονομασιών', en: 'Name check'},
    summary: {
      el: 'Ενιαίες ονομασίες εργαλείων: διορθώσεις γραφής και κωδικοί που έχουν περισσότερες από μία ονομασίες.',
      en: 'Consistent instrument names: spelling fixes and codes that carry more than one name.',
    },
    audience: {el: 'Exeltos (κάτοχος της πλατφόρμας)', en: 'Exeltos (platform owner)'},
    chapters: [
      {
        el: [
          'Διορθώσεις γραφής',
          'Διορθώσεις χωρίς ρίσκο: διπλά κενά, τόνοι, πεζά, λατινικά γράμματα μέσα σε ελληνική λέξη (και αντίστροφα), «12cm» → «12 CM». Αφήστε επιλεγμένες όσες θέλετε και πατήστε «Εφαρμογή σε … εργαλεία».',
        ],
        en: [
          'Spelling fixes',
          'Risk-free fixes: double spaces, accents, lower case, Latin letters inside a Greek word (and the reverse), “12cm” → “12 CM”. Keep the ones you want ticked and press “Apply to … instruments”.',
        ],
      },
      {
        el: [
          'Ίδιος κωδικός',
          'Για κάθε κωδικό με πολλές ονομασίες η εφαρμογή προτείνει την πιο συχνή. Επιλέξτε ποιες ονομασίες μπαίνουν στην ενοποίηση, την τελική ονομασία (ή γράψτε άλλη) και πατήστε «Ενοποίηση». Το «Πιθανό λάθος κωδικός» σημαίνει άλλο εργαλείο με λάθος κωδικό: διορθώστε το από την καρτέλα του.',
        ],
        en: [
          'Same code',
          'For each code with many names the app suggests the most used one. Choose which names join, the final name (or type another) and press “Unify”. “Possibly wrong code” means another instrument with the wrong code: fix it from its card.',
        ],
      },
      {
        el: [
          'Συνθέσεις Σετ',
          'Η αλλαγή ονομασίας περνά και στις πρότυπες συνθέσεις των Σετ. Αν εμφανιστεί «Συνθέσεις Σετ με παλιές ονομασίες», πατήστε «Ενημέρωση συνθέσεων».',
        ],
        en: [
          'Set contents',
          'A rename also reaches the Sets’ template contents. If “Set contents with old names” appears, press “Update contents”.',
        ],
      },
    ],
    steps: {
      el: [
        'Όλα τα εργαλεία → «Ενέργειες» → «Έλεγχος ονομασιών».',
        'Εφαρμόστε τις διορθώσεις γραφής.',
        'Περάστε τους κωδικούς με πολλές ονομασίες· ο αριθμός εργαλείων ανοίγει τη λίστα τους.',
        'Ενημερώστε τις συνθέσεις αν το ζητήσει.',
      ],
      en: [
        'All instruments → “Actions” → “Name check”.',
        'Apply the spelling fixes.',
        'Go through the codes with many names; the instrument count opens their list.',
        'Update the contents if asked.',
      ],
    },
    tip: {
      el: 'Κάθε αλλαγή αναιρείται από την ειδοποίηση που εμφανίζεται αμέσως μετά.',
      en: 'Every change can be undone from the notice that appears right after it.',
    },
    related: ['/tools', '/import', '/sets'],
  },
  {
    to: '/bin',
    permission: 'asset.delete',
    title: {el: 'Κάδος', en: 'Recycle bin'},
    summary: {
      el: 'Ό,τι διαγράφεται μένει 30 ημέρες στον Κάδο και μπορεί να επανέλθει όπως ήταν.',
      en: 'Whatever is deleted stays 30 days in the Recycle bin and can be put back as it was.',
    },
    audience: {el: 'Αποστείρωση και Διαχειριστής', en: 'Sterilization and Administrator'},
    chapters: [
      {
        el: [
          'Τι μπαίνει στον Κάδο',
          'Ο Κάδος είναι μια επιλογή του μενού· όταν έχει κάτι μέσα, το εικονίδιό του δείχνει πόσα είναι. Η λίστα μετρά ανά τύπο: Σετ, Εργαλεία, Βιβλιοθήκες Studio, Ταινίες χρώματος, Συσκευές και Αναφορές προβλημάτων. Κάθε γραμμή δείχνει ποιος το διέγραψε, πότε και σε πόσες ημέρες λήγει («Λήγει σε»). Η αναζήτηση βρίσκει όνομα, barcode ή ποιος το διέγραψε· το «Λήψη» δίνει τη λίστα.',
        ],
        en: [
          'What goes into the Recycle bin',
          'The Recycle bin is a menu entry; when something is in it, its icon shows how many. The list counts by type: Sets, Instruments, Studio libraries, Colour tapes, Devices and Problem reports. Each row shows who deleted it, when and how many days are left (“Expires in”). Search finds a name, a barcode or who deleted it; “Download” gives the list.',
        ],
      },
      {
        el: [
          'Επαναφορά',
          'Το «Επαναφορά» φέρνει πίσω την εγγραφή όπως ήταν πριν τη διαγραφή· μετά από 30 ημέρες σβήνεται οριστικά. Τις βιβλιοθήκες τις επαναφέρει μόνο ο διαχειριστής.',
        ],
        en: [
          'Restore',
          '“Restore” brings the record back as it was before it was deleted; after 30 days it is deleted for good. Only the administrator restores library records.',
        ],
      },
      {
        el: [
          'Οριστική διαγραφή και άδειασμα',
          'Το «Οριστική διαγραφή» σβήνει μία εγγραφή για πάντα και το «Άδειασμα κάδου» όλες· καμία δεν μπορεί να επανέλθει μετά.',
        ],
        en: [
          'Delete for good and empty',
          '“Delete for good” removes one record for ever and “Empty the Recycle bin” all of them; none can be restored afterwards.',
        ],
      },
    ],
    steps: {
      el: ['Ανοίξτε τον Κάδο από το μενού.', 'Βρείτε την εγγραφή και πατήστε «Επαναφορά».'],
      en: ['Open the Recycle bin from the menu.', 'Find the record and press “Restore”.'],
    },
    related: ['/sets', '/tools', '/issues'],
  },
  {
    to: '/platform',
    guide: true,
    ownerOnly: true,
    permission: 'studio.manage',
    title: {el: 'Πλατφόρμα (Exeltos)', en: 'Platform (Exeltos)'},
    summary: {
      el: 'Το μενού του κατόχου της πλατφόρμας έξω από νοσοκομείο: νοσοκομεία, χρήστες, Demo, επικοινωνία και πρότυπη διαμόρφωση.',
      en: 'The platform owner’s menu outside a hospital: hospitals, users, demos, communication and the template set-up.',
    },
    audience: {el: 'Exeltos (κάτοχος της πλατφόρμας)', en: 'Exeltos (platform owner)'},
    chapters: [
      {
        el: [
          'Πλατφόρμα',
          '«Επισκόπηση» της πλατφόρμας, «Νοσοκομεία» (δημιουργία, λειτουργίες, είσοδος), «Χρήστες» (διαχειριστές νοσοκομείων), «Demo αξιολόγησης» και «Εισαγωγή» (μαζική εισαγωγή σε ένα νοσοκομείο που διαλέγετε πρώτα).',
        ],
        en: [
          'Platform',
          'The platform’s “Overview”, “Hospitals” (creation, features, entering one), “Users” (hospital administrators), “Evaluation demos” and “Import” (a bulk import into a hospital you pick first).',
        ],
      },
      {
        el: [
          'Demo αξιολόγησης',
          'Το «Νέο Demo αξιολόγησης» δημιουργεί ένα νοσοκομείο με δοκιμαστικά δεδομένα για υποψήφιο πελάτη και του στέλνει την πρόσβαση με email ή σύνδεσμο. Κάθε Demo έχει διάρκεια, που παρατείνεται, και δείχνει την πορεία του και τα αιτήματα του πελάτη. Το «Επαναφορά δεδομένων» ξαναγεμίζει τα δοκιμαστικά δεδομένα· το «Μετατροπή σε πελάτη» το κάνει νοσοκομείο κανονικής χρήσης (διατήρηση δεδομένων ή καθαρό ξεκίνημα).',
        ],
        en: [
          'Evaluation demos',
          '“New evaluation demo” creates a hospital with sample data for a prospective customer and sends them access by email or link. Each demo has a duration, which can be extended, and shows its progress and the customer’s requests. “Reset data” refills the sample data; “Convert to customer” turns it into a hospital in standard use (keeping the data or starting clean).',
        ],
      },
      {
        el: [
          'Επικοινωνία & υγεία',
          '«Ειδοποιήσεις» προς τους χρήστες, «Αξιολογήσεις» από τα Demo, «Αιτήματα παρουσίασης» από τη δημόσια σελίδα, «Σφάλματα» της εφαρμογής και «Ασφάλεια» (συνδέσεις και πρόσβαση).',
        ],
        en: [
          'Communication & health',
          '“Notices” to users, “Ratings” from the demos, “Demo requests” from the public page, the app’s “Errors” and “Security” (sign-ins and access).',
        ],
      },
      {
        el: [
          'Πρότυπη διαμόρφωση',
          'Οι «Ρόλοι & δικαιώματα» ορίζουν τι κάνει κάθε ρόλος. Στις «Ρυθμίσεις», το «Ρυθμίσεις για» διαλέγει αν αλλάζετε το πρότυπο από το οποίο ξεκινούν τα νέα νοσοκομεία ή ένα νοσοκομείο. Εκεί, στην Αποστείρωση, είναι τα στάδια της ροής και οι πολιτικές: παραλαβή και παράδοση (καταμέτρηση Σετ στην παραλαβή, ελεγχόμενη παραλαβή και παράδοση σε άλλο τμήμα, τμήματα χωρίς έλεγχο), καθαρισμός και αποδέσμευση (απαιτούμενος δείκτης, αποδέσμευση με βιολογικό σε αναμονή), και το Ιστορικό των αλλαγών τους.',
        ],
        en: [
          'Template set-up',
          '“Roles & permissions” sets what each role does. In “Settings”, “Settings for” chooses whether you change the template new hospitals start from or one hospital. There, under Sterilization, are the flow’s stages and policies: receipt and delivery (counting Sets at receipt, controlled receipt and delivery for another department, departments without the check), washing and release (the required indicator, release with a biological indicator pending), and the History of their changes.',
        ],
      },
    ],
    steps: {
      el: [
        'Διαλέξτε την ενότητα από το μενού της πλατφόρμας.',
        'Για ένα νοσοκομείο: «Νοσοκομεία» → «Είσοδος».',
        'Για ρυθμίσεις: «Ρυθμίσεις» → «Ρυθμίσεις για» → πρότυπο ή νοσοκομείο.',
      ],
      en: [
        'Pick the section from the platform menu.',
        'For one hospital: “Hospitals” → “Enter”.',
        'For settings: “Settings” → “Settings for” → template or hospital.',
      ],
    },
    related: ['/hospitals', '/studio'],
  },
];

/** A term of the glossary: its name and explanation in each language. */
export type GlossaryTerm = {term: {el: string; en: string}; el: string; en: string};

export const glossary: GlossaryTerm[] = [
  {
    term: {el: 'Όνομα χρήστη', en: 'Username'},
    el: 'Ο προσωπικός κωδικός σύνδεσης (π.χ. GN1234: τα αρχικά και τέσσερα ψηφία). Εμφανίζεται αμέσως μετά την εγγραφή και στο email έγκρισης· συνδέεστε με αυτό ή με το email σας.',
    en: 'Your personal sign-in code (e.g. GN1234: your initials and four digits). It shows right after you sign up and in the approval email; you sign in with it or with your email.',
  },
  {
    term: {el: 'Αίτηση πρόσβασης', en: 'Access request'},
    el: 'Η εγγραφή ενός νέου χρήστη (με το συνθηματικό που όρισε) που περιμένει την έγκριση του διαχειριστή του νοσοκομείου· μέχρι τότε δεν μπορεί να συνδεθεί.',
    en: 'A new user’s signup (with the password they set) waiting for the hospital administrator to approve it; until then they cannot sign in.',
  },
  {
    term: {el: 'Πρότυπη σύνθεση', en: 'Template contents'},
    el: 'Τι πρέπει να περιέχει ένα Σετ (κωδικός, ονομασία, ποσότητα). Συγκρίνεται με τα πραγματικά εργαλεία του για να φανούν οι ελλείψεις.',
    en: 'What a Set should contain (code, name, quantity). It is compared with its actual instruments to show what is missing.',
  },
  {
    term: {el: 'Παρατηρητής', en: 'Viewer'},
    el: 'Λογαριασμός μόνο προβολής (π.χ. Νοσηλευτική Διεύθυνση): βλέπει επισκόπηση, μητρώα, εκκρεμότητες, ιστορικό και αναφορές όλου του νοσοκομείου, χωρίς να αλλάζει τίποτα. Τον δημιουργεί ο διαχειριστής του νοσοκομείου.',
    en: 'A read-only account (e.g. the Nursing Directorate): sees the overview, registers, issues, history and reports of the whole hospital and changes nothing. The hospital administrator creates it.',
  },
  {
    term: {el: 'Σετ', en: 'Set'},
    el: 'Ομάδα εργαλείων με συγκεκριμένη σύνθεση που αποστειρώνεται και κυκλοφορεί μαζί.',
    en: 'A group of instruments with defined contents, sterilized and circulated together.',
  },
  {
    term: {el: 'Μεμονωμένο εργαλείο', en: 'Standalone instrument'},
    el: 'Εργαλείο που ανήκει σε τμήμα και κυκλοφορεί μόνο του, εκτός Σετ.',
    en: 'An instrument that belongs to a department and circulates on its own.',
  },
  {
    term: {el: 'Απόθεμα', en: 'Stock'},
    el: 'Διαθέσιμα εργαλεία εκτός Σετ και τμημάτων, για συμπλήρωση Σετ.',
    en: 'Available instruments outside Sets and departments, used to complete Sets.',
  },
  {
    term: {el: 'Ελάχιστο απόθεμα', en: 'Minimum stock'},
    el: 'Πόσα εργαλεία ενός είδους πρέπει να υπάρχουν πάντα στο Απόθεμα· κάτω από αυτό η εφαρμογή ειδοποιεί.',
    en: 'How many instruments of one kind must always be in Stock; below it the app alerts.',
  },
  {
    term: {el: 'Όριο χρήσεων', en: 'Usage limit'},
    el: 'Πόσες φορές επιτρέπεται να χρησιμοποιηθεί ένα εργαλείο περιορισμένων χρήσεων. Μειώνεται κατά μία σε κάθε αποστολή μετά από χρήση (ή κατά όσα clips δηλωθούν).',
    en: 'How many times a limited-use instrument may be used. One use is counted on each dispatch after use (or as many as the clips declared).',
  },
  {
    term: {el: 'Έλεγχος φθοράς', en: 'Wear check'},
    el: 'Τύπος χρήσης χωρίς όριο όπου οι χρήσεις μετρούν, ώστε να ελέγχεται η φθορά του εργαλείου.',
    en: 'A usage type with no limit in which uses are counted, so the instrument’s wear can be checked.',
  },
  {
    term: {el: 'Εκτός χρήσης', en: 'Out of use'},
    el: 'Εργαλείο που συμπλήρωσε το όριο χρήσεων ή αποσύρθηκε· φαίνεται «Εξαντλημένο» στις λίστες και μένει ως ιστορικό στις αναφορές.',
    en: 'An instrument that reached its usage limit or was withdrawn; it shows “Exhausted” in the lists and stays as history in reports.',
  },
  {
    term: {el: 'Απόσυρση', en: 'Withdrawal'},
    el: 'Η οριστική έξοδος ενός Σετ ή εργαλείου από τη χρήση μετά από έλεγχο (π.χ. φθορά)· το Σετ πηγαίνει στον Κάδο και τα εργαλεία του στο Απόθεμα.',
    en: 'A Set or instrument leaving use for good after a check (e.g. wear); a Set goes to the Recycle bin and its instruments to Stock.',
  },
  {
    term: {el: 'Service', en: 'Service'},
    el: 'Επισκευή από τον προμηθευτή ή τον κατασκευαστή· το εργαλείο είναι εκτός Σετ μέχρι να επιστρέψει.',
    en: 'Repair by the supplier or manufacturer; the instrument is out of its Set until it comes back.',
  },
  {
    term: {el: 'Κωδικός ασθενούς', en: 'Patient code'},
    el: 'Αναγνωριστικό για ιχνηλασιμότητα, χωρίς ονοματεπώνυμο.',
    en: 'An identifier for traceability, without the patient name.',
  },
  {
    term: {el: 'Barcode', en: 'Barcode'},
    el: 'Μοναδικός κωδικός κάθε Σετ (S…) ή εργαλείου (T…) για σάρωση.',
    en: 'The unique scan code of each Set (S…) or instrument (T…).',
  },
  {
    term: {el: 'Ηλεκτρονική αποστολή', en: 'Electronic dispatch'},
    el: 'Η «Αποστολή προς Αποστείρωση» που κάνει το τμήμα στην εφαρμογή πριν φέρει φυσικά το Σετ ή το εργαλείο.',
    en: 'The “Send to Sterilization” a department records in the app before it physically brings the Set or instrument.',
  },
  {
    term: {el: 'Το QR μου', en: 'My QR'},
    el: 'Ζωντανό QR υπογραφής στην εφαρμογή σάρωσης του χρήστη τμήματος· αλλάζει κάθε 30 δευτερόλεπτα, ισχύει μία φορά και υπογράφει μια παράδοση ή παραλαβή αντί για κωδικό και συνθηματικό.',
    en: 'A live signature QR in the department user’s scanning app; it changes every 30 seconds, works once and signs a handover or receipt instead of a username and password.',
  },
  {
    term: {el: 'Τμήμα χωρίς έλεγχο', en: 'Department without the check'},
    el: 'Τμήμα για το οποίο το νοσοκομείο δεν ζητά υπογραφή στην παραλαβή ή στην παράδοση.',
    en: 'A department for which the hospital asks no signature at receipt or at delivery.',
  },
  {
    term: {el: 'Πρόγραμμα κλιβάνου', en: 'Sterilizer programme'},
    el: 'Θερμοκρασία και χρόνοι ενός κύκλου, ορισμένοι για κάθε κλίβανο· στη φόρτωση διαλέγετε ένα από τα προγράμματα του κλιβάνου.',
    en: 'The temperature and times of a cycle, set for each sterilizer; when loading you pick one of the sterilizer’s programmes.',
  },
  {
    term: {el: 'Δοκιμή Bowie-Dick', en: 'Bowie-Dick test'},
    el: 'Η ημερήσια δοκιμή διείσδυσης ατμού του κλιβάνου πριν το πρώτο φορτίο· με αποτυχία ο κλίβανος δεν φορτώνεται.',
    en: 'The sterilizer’s daily steam penetration test before the first load; if it fails the sterilizer is not loaded.',
  },
  {
    term: {el: 'Αποδέσμευση', en: 'Release'},
    el: 'Έλεγχος μετά τον κύκλο αποστείρωσης που επιτρέπει τη χρήση του αντικειμένου.',
    en: 'The check after a sterilization cycle that allows the item to be used.',
  },
  {
    term: {el: 'Πλύση', en: 'Washing'},
    el: 'Ο κύκλος του πλυντηρίου-απολυμαντή στο στάδιο του καθαρισμού· καταγράφεται ως φορτίο πλυντηρίου με αποτέλεσμα «Επιτυχές» ή «Αποτυχία».',
    en: 'The washer-disinfector cycle at the Cleaning stage; it is recorded as a washer load with a “Passed” or “Fail” result.',
  },
  {
    term: {el: 'Φορτίο', en: 'Load'},
    el: 'Τα Σετ και τα εργαλεία που μπαίνουν μαζί στον ίδιο κύκλο κλιβάνου ή πλυντηρίου· αποδεσμεύονται ή επιστρέφουν σε επανεπεξεργασία μαζί, εκτός από όσα σημειωθούν ένα ένα ως αποτυχία.',
    en: 'The Sets and instruments that go into the same sterilizer or washer cycle; they are released or sent back to reprocessing together, except those marked as failed one by one.',
  },
  {
    term: {el: 'Χημικός / βιολογικός δείκτης', en: 'Chemical / biological indicator'},
    el: 'Δείκτες που μπαίνουν στο φορτίο και δείχνουν αν ο κύκλος πέτυχε. Δηλώνονται στη φόρτωση, το αποτέλεσμά τους γράφεται στην αποδέσμευση· αρκεί ένας επιτυχής.',
    en: 'Indicators placed in the load that show whether the cycle worked. They are declared at loading and their result is recorded at release; one passed indicator is enough.',
  },
  {
    term: {el: 'BI σε αναμονή', en: 'BI pending'},
    el: 'Βιολογικός δείκτης του οποίου το αποτέλεσμα δεν έχει βγει ακόμα· όπου το επιτρέπει η πολιτική, το φορτίο αποδεσμεύεται και ανακαλείται αν ο δείκτης βγει ανεπιτυχής.',
    en: 'A biological indicator whose result is not in yet; where the policy allows it, the load is released and recalled if the indicator fails.',
  },
  {
    term: {el: 'Διάρκεια / λήξη αποστείρωσης', en: 'Shelf life / sterility expiry'},
    el: 'Πόσο μένει αποστειρωμένο ένα Σετ ή εργαλείο (1, 2, 3 ή 6 μήνες από την αποδέσμευση). Ειδοποίηση τον τελευταίο μήνα (10 ημέρες για δίμηνη, μία εβδομάδα για μηνιαία).',
    en: 'How long a Set or instrument stays sterile (1, 2, 3 or 6 months from the release). It warns in the last month (10 days for 2 months, a week for 1 month).',
  },
  {
    term: {el: 'Επανεπεξεργασία', en: 'Reprocessing'},
    el: 'Νέο πέρασμα από πλύση, έλεγχο και συσκευασία μετά από αποτυχία κύκλου, μη αποδέσμευση ή ανάκληση.',
    en: 'Going through washing, inspection and packaging again after a failed cycle, a load not released or a recall.',
  },
  {
    term: {el: 'Ανάκληση', en: 'Recall'},
    el: 'Διαδικασία που μπλοκάρει την κυκλοφορία των αντικειμένων ενός φορτίου μετά την αποδέσμευση (π.χ. ανεπιτυχής βιολογικός) και τα στέλνει σε επανεπεξεργασία.',
    en: 'A procedure that stops the items of a load from circulating after release (e.g. a failed biological indicator) and sends them to reprocessing.',
  },
  {
    term: {el: 'Αναφορά κύκλου', en: 'Cycle report'},
    el: 'Η εκτύπωση των δεδομένων ενός κύκλου από τον κλίβανο: θερμοκρασία, πίεση και φάσεις.',
    en: 'The printout of a cycle’s data from the sterilizer: temperature, pressure and phases.',
  },
  {
    term: {el: 'Χρωματικός μάρτυρας', en: 'Colour marker'},
    el: 'Έγχρωμες ταινίες που αναγνωρίζουν το Σετ ή το εργαλείο με μια ματιά.',
    en: 'Coloured tapes that identify a Set or instrument at a glance.',
  },
];
