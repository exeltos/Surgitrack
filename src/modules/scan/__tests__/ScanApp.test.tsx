import {act, fireEvent, render, screen, within} from '@testing-library/react';
import {describe, expect, it, vi} from 'vitest';
import {renderPage} from '../../../test/renderPage';
import ScanApp from '../ScanApp';
import ScanCamera from '../ScanCamera';
import {SurgiProvider} from '../../../store/SurgiStore';
import {LibraryStoreProvider} from '../../../core/LibraryStore';

/** Types a barcode the way a person does: «Πληκτρολόγηση», the code, «Προσθήκη». */
const typeBarcode = (code: string) => {
  if (!screen.queryByLabelText('Barcode')) fireEvent.click(screen.getByRole('button', {name: /Πληκτρολόγηση/}));
  fireEvent.change(screen.getByLabelText('Barcode'), {target: {value: code}});
  fireEvent.click(screen.getByRole('button', {name: 'Προσθήκη'}));
};

describe('ScanApp', () => {
  it('opens on the stations the signed-in person may use', () => {
    renderPage(<ScanApp onLogout={() => undefined} />, {path: '/scan'});
    const stations = within(screen.getByRole('navigation', {name: 'Αρχική'}));
    for (const name of ['Παραλαβή', 'Φόρτωση κλιβάνου', 'Αποδέσμευση', 'Παράδοση', 'Αναζήτηση'])
      expect(stations.getByRole('button', {name: new RegExp(name)})).toBeInTheDocument();
  });

  it('receives what is waiting for receipt and refuses the rest, keeping the refusal in view', () => {
    renderPage(<ScanApp onLogout={() => undefined} />, {path: '/scan/receive'});
    expect(screen.getByRole('button', {name: 'Συνέχεια · 0'})).toBeDisabled();
    typeBarcode('s000327');
    expect(screen.getByText(/S000327 · ΣΕΤ ΕΠΙΣΙΟΤΟΜΗΣ προστέθηκε στην παραλαβή/)).toBeInTheDocument();
    expect(screen.getByText('Παραλαβή από Αίθουσα Τοκετών')).toBeInTheDocument();
    typeBarcode('S999999');
    expect(
      within(screen.getByRole('list', {name: 'Δεν προστέθηκαν'})).getByText(/S999999 δεν βρέθηκε/),
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', {name: 'Συνέχεια · 1'}));
    // The person handing over signs before the receipt can be completed.
    expect(screen.getByRole('heading', {name: 'Ολοκλήρωση παραλαβής'})).toBeInTheDocument();
    expect(screen.getByRole('button', {name: /Ολοκλήρωση παραλαβής · 1/})).toBeDisabled();
    expect(screen.getByLabelText('Κωδικός χρήστη')).toBeInTheDocument();
  });

  it('looks up where a Set is and what happened to it last', () => {
    renderPage(<ScanApp onLogout={() => undefined} />, {path: '/scan/lookup'});
    typeBarcode('S000322');
    const card = screen.getByRole('article');
    expect(within(card).getByText('ΣΕΤ ΛΑΠΑΡΟΣΚΟΠΙΚΟ ΒΑΣΙΚΟ')).toBeInTheDocument();
    // The answer first, then where it is in one line; the history behind a tap.
    expect(within(card).getByRole('status')).toBeInTheDocument();
    expect(within(card).getByText(/Έτοιμο για παραλαβή ·/)).toBeInTheDocument();
    expect(within(card).getByText('Τελευταίες κινήσεις')).toBeInTheDocument();
  });
});

describe('ScanApp lookup for a department', () => {
  it('shows only the department’s own equipment', () => {
    renderPage(<ScanApp onLogout={() => undefined} />, {
      path: '/scan/lookup',
      signedIn: {id: 'u-or', name: 'Νοσηλεύτρια Χειρουργείου', role: 'DEPARTMENT', department: 'Χειρουργείο'},
    });
    typeBarcode('S000327');
    expect(screen.queryByRole('article')).not.toBeInTheDocument();
    expect(
      screen.getByText('Ο χρήστης του τμήματος βλέπει μόνο τον εξοπλισμό του δικού του τμήματος.'),
    ).toBeInTheDocument();
    typeBarcode('S000322');
    expect(within(screen.getByRole('article')).getByText('ΣΕΤ ΛΑΠΑΡΟΣΚΟΠΙΚΟ ΒΑΣΙΚΟ')).toBeInTheDocument();
  });
});

describe('ScanApp lists', () => {
  it('lists the Sets and opens what a Set holds', () => {
    renderPage(<ScanApp onLogout={() => undefined} />, {path: '/scan/lists'});
    fireEvent.change(screen.getByRole('searchbox', {name: 'Αναζήτηση'}), {target: {value: 'S000322'}});
    fireEvent.click(screen.getByRole('button', {name: /ΛΑΠΑΡΟΣΚΟΠΙΚΟ ΒΑΣΙΚΟ/}));
    const form = screen.getByRole('region', {name: 'Σύνθεση Σετ'});
    expect(within(form).getAllByRole('listitem').length).toBeGreaterThan(0);
    fireEvent.click(screen.getByRole('button', {name: /Λίστες/}));
    fireEvent.click(screen.getByRole('button', {name: /Μεμονωμένα/}));
    expect(screen.getByRole('button', {name: /Μεμονωμένα/})).toHaveAttribute('aria-pressed', 'true');
  });

  it('shows a department user only their own department', () => {
    renderPage(<ScanApp onLogout={() => undefined} />, {
      path: '/scan/lists',
      signedIn: {id: 'u-or', name: 'Νοσηλεύτρια Χειρουργείου', role: 'DEPARTMENT', department: 'Χειρουργείο'},
    });
    expect(screen.getByRole('button', {name: /ΛΑΠΑΡΟΣΚΟΠΙΚΟ ΒΑΣΙΚΟ/})).toBeInTheDocument();
    expect(screen.queryByRole('button', {name: /ΣΕΤ ΕΠΙΣΙΟΤΟΜΗΣ/})).not.toBeInTheDocument();
  });
});

describe('ScanApp report', () => {
  const staff = {
    id: 'u-ster',
    name: 'Νοσηλεύτρια Αποστείρωσης',
    role: 'STERILIZATION',
    department: 'Κεντρική Αποστείρωση',
  } as const;

  it('is not among the stations of Sterilization staff', () => {
    renderPage(<ScanApp onLogout={() => undefined} />, {path: '/scan', signedIn: staff});
    expect(screen.queryByRole('button', {name: /Αναφορά(?! βλάβης)/})).not.toBeInTheDocument();
  });

  it('shows the day at Sterilization: activity, stages now, and who did what', () => {
    renderPage(<ScanApp onLogout={() => undefined} />, {
      path: '/scan/report',
      signedIn: {...staff, supervisor: true},
    });
    expect(screen.getByRole('heading', {name: 'Αναφορά'})).toBeInTheDocument();
    expect(screen.getByRole('heading', {name: 'Τώρα στην Αποστείρωση'})).toBeInTheDocument();
    expect(screen.getByText('Αναμονή παραλαβής')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', {name: '7 ημέρες'}));
    expect(screen.getByRole('button', {name: '7 ημέρες'})).toHaveAttribute('aria-pressed', 'true');
  });
});

describe('ScanCamera', () => {
  it('takes a Bluetooth/USB scanner’s barcode typed anywhere on the screen', () => {
    const onBarcode = vi.fn();
    render(
      <LibraryStoreProvider>
        <SurgiProvider>
          <ScanCamera onBarcode={onBarcode} />
        </SurgiProvider>
      </LibraryStoreProvider>,
    );
    act(() => {
      for (const key of [...'s000327', 'Enter'])
        document.body.dispatchEvent(new KeyboardEvent('keydown', {key, bubbles: true}));
    });
    expect(onBarcode).toHaveBeenCalledWith('S000327');
  });

  it('opens the camera only when «Σάρωση» is pressed', () => {
    const {container} = render(
      <LibraryStoreProvider>
        <SurgiProvider>
          <ScanCamera onBarcode={vi.fn()} />
        </SurgiProvider>
      </LibraryStoreProvider>,
    );
    expect(container.querySelector('video')).toBeNull();
    fireEvent.click(screen.getByRole('button', {name: 'Σάρωση'}));
    expect(container.querySelector('video')).not.toBeNull();
    fireEvent.click(screen.getByRole('button', {name: /Κλείσιμο κάμερας/}));
    expect(container.querySelector('video')).toBeNull();
  });
});

describe('ScanApp for a department', () => {
  const theatre = {
    id: 'u-or',
    name: 'Νοσηλεύτρια Χειρουργείου',
    role: 'DEPARTMENT' as const,
    department: 'Χειρουργείο',
  };

  it('offers sending, pickup and fault reports, not the Sterilization stations', () => {
    renderPage(<ScanApp onLogout={() => undefined} />, {path: '/scan', signedIn: theatre});
    const stations = within(screen.getByRole('navigation', {name: 'Αρχική'}));
    for (const name of ['Αποστολή στην Αποστείρωση', 'Παραλαβή από Αποστείρωση', 'Αναφορά βλάβης'])
      expect(stations.getByRole('button', {name: new RegExp(name)})).toBeInTheDocument();
    expect(stations.queryByRole('button', {name: /Φόρτωση κλιβάνου/})).not.toBeInTheDocument();
  });

  it('sends a Set after the patient code and the signed count', () => {
    renderPage(<ScanApp onLogout={() => undefined} />, {path: '/scan/send', signedIn: theatre});
    typeBarcode('S000322');
    const refused = () => within(screen.getByRole('list', {name: 'Δεν προστέθηκαν'}));
    expect(refused().getByText(/S000322 · ΣΕΤ ΛΑΠΑΡΟΣΚΟΠΙΚΟ ΒΑΣΙΚΟ: δεν βρίσκεται στο τμήμα/)).toBeInTheDocument();
    typeBarcode('S000321');
    const send = screen.getByRole('button', {name: /Υπογραφή & αποστολή/});
    expect(send).toBeDisabled();
    fireEvent.change(screen.getByLabelText(/Κωδικός ασθενούς/), {target: {value: 'PT-1'}});
    const count = within(screen.getByRole('region', {name: 'Καταμέτρηση εργαλείων'}));
    for (const box of count.getAllByRole('checkbox')) fireEvent.click(box);
    const lives = screen.queryByRole('region', {name: 'Καταγραφή χρήσης'});
    if (lives) fireEvent.click(within(lives).getByRole('checkbox', {name: /Επιβεβαιώνω ότι χρησιμοποιήθηκε/}));
    expect(send).toBeEnabled();
    fireEvent.click(send);
    return screen.findByRole('heading', {name: 'Εστάλη στην Αποστείρωση'});
  });

  it('sends another department’s Set only with a reason picked from the list', () => {
    renderPage(<ScanApp onLogout={() => undefined} />, {path: '/scan/send', signedIn: theatre});
    typeBarcode('S000325');
    expect(screen.getByText(/ενώ εσείς ανήκετε στο/)).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText(/Κωδικός ασθενούς/), {target: {value: 'PT-2'}});
    const lives = screen.queryByRole('region', {name: 'Καταγραφή χρήσης'});
    if (lives) fireEvent.click(within(lives).getByRole('checkbox', {name: /Επιβεβαιώνω ότι χρησιμοποιήθηκε/}));
    const count = screen.queryByRole('region', {name: 'Καταμέτρηση εργαλείων'});
    if (count) for (const box of within(count).getAllByRole('checkbox')) fireEvent.click(box);
    const send = screen.getByRole('button', {name: /αποστολή|Αποστολή/});
    expect(send).toBeDisabled();
    fireEvent.change(screen.getByLabelText('Λόγος εξαίρεσης'), {
      target: {value: 'Κάλυψη βάρδιας / απουσία προσωπικού του τμήματος'},
    });
    expect(send).toBeEnabled();
    fireEvent.click(send);
    return screen.findByRole('heading', {name: 'Εστάλη στην Αποστείρωση'});
  });

  it('does not pick up another department’s Set where the hospital does not allow it', () => {
    renderPage(<ScanApp onLogout={() => undefined} />, {path: '/scan/pickup', signedIn: theatre});
    typeBarcode('S000326');
    expect(
      within(screen.getByRole('list', {name: 'Δεν προστέθηκαν'})).getByText(/ανήκει σε άλλο τμήμα/),
    ).toBeInTheDocument();
  });

  it('records the pickup, signed by the Sterilization person who brought it', async () => {
    renderPage(<ScanApp onLogout={() => undefined} />, {path: '/scan/pickup', signedIn: theatre});
    typeBarcode('S000321');
    expect(
      within(screen.getByRole('list', {name: 'Δεν προστέθηκαν'})).getByText(/δεν είναι έτοιμο για παραλαβή/),
    ).toBeInTheDocument();
    typeBarcode('S000322');
    fireEvent.click(screen.getByRole('button', {name: 'Συνέχεια · 1'}));
    const complete = screen.getByRole('button', {name: /Ολοκλήρωση παραλαβής · 1/});
    expect(complete).toBeDisabled();
    fireEvent.click(screen.getByRole('button', {name: 'Υπογραφή demo'}));
    await screen.findByText('ST1001');
    // Back to change what is handed over: the signature no longer holds.
    fireEvent.click(screen.getByRole('button', {name: /Σάρωση/}));
    fireEvent.click(screen.getByRole('button', {name: 'Συνέχεια · 1'}));
    expect(screen.getByRole('button', {name: /Ολοκλήρωση παραλαβής · 1/})).toBeDisabled();
    fireEvent.click(screen.getByRole('button', {name: 'Υπογραφή demo'}));
    await screen.findByText('ST1001');
    fireEvent.click(screen.getByRole('button', {name: /Ολοκλήρωση παραλαβής · 1/}));
    expect(await screen.findByRole('heading', {name: 'Η παραλαβή καταγράφηκε'})).toBeInTheDocument();
  });

  it('reports a fault on an instrument of the Set', async () => {
    renderPage(<ScanApp onLogout={() => undefined} />, {path: '/scan/issue', signedIn: theatre});
    typeBarcode('S000321');
    fireEvent.change(screen.getByLabelText('Τύπος αναφοράς'), {target: {value: 'Φθορά'}});
    fireEvent.click(within(screen.getByRole('region', {name: 'Εργαλεία με πρόβλημα'})).getAllByRole('checkbox')[0]);
    fireEvent.click(screen.getByRole('button', {name: /Καταχώριση αναφοράς/}));
    expect(await screen.findByRole('heading', {name: 'Η αναφορά καταχωρίστηκε'})).toBeInTheDocument();
  });
});

describe('ScanApp tabs', () => {
  it('moves between home, lookup, lists and the account from the tab bar, and signs out there', () => {
    const onLogout = vi.fn();
    renderPage(<ScanApp onLogout={onLogout} />, {path: '/scan'});
    const tabs = within(screen.getByRole('navigation', {name: 'Πλοήγηση'}));
    fireEvent.click(tabs.getByRole('link', {name: /Λογαριασμός/}));
    expect(screen.getByRole('heading', {name: 'Λογαριασμός'})).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', {name: /Αποσύνδεση/}));
    expect(onLogout).toHaveBeenCalled();
    fireEvent.click(tabs.getByRole('link', {name: /Λίστες/}));
    expect(screen.getByRole('searchbox', {name: 'Αναζήτηση'})).toBeInTheDocument();
  });

  it('is not shown inside a round', () => {
    renderPage(<ScanApp onLogout={() => undefined} />, {path: '/scan/receive'});
    expect(screen.queryByRole('navigation', {name: 'Πλοήγηση'})).not.toBeInTheDocument();
  });
});

describe('ScanApp tabs with a trailing slash', () => {
  it('keeps the tab bar on #/scan/', () => {
    renderPage(<ScanApp onLogout={() => undefined} />, {path: '/scan/'});
    expect(screen.getByRole('navigation', {name: 'Πλοήγηση'})).toBeInTheDocument();
  });
});

describe('ScanApp Demo waiting list', () => {
  it('in the Demo, lists what waits and adds it with a tap, as a scan', () => {
    renderPage(<ScanApp onLogout={() => undefined} />, {path: '/scan/receive', demo: true});
    const waiting = within(screen.getByRole('region', {name: 'Demo · σε αναμονή'}));
    fireEvent.click(waiting.getByRole('button', {name: /S000327/}));
    expect(screen.getByRole('button', {name: 'Συνέχεια · 1'})).toBeEnabled();
  });

  it('is not shown in a real hospital', () => {
    renderPage(<ScanApp onLogout={() => undefined} />, {path: '/scan/receive'});
    expect(screen.queryByRole('region', {name: 'Demo · σε αναμονή'})).not.toBeInTheDocument();
  });
});

describe('ScanApp Demo waiting list, long', () => {
  it('shows the first ones and all of them on request', () => {
    renderPage(<ScanApp onLogout={() => undefined} />, {path: '/scan/lookup', demo: true});
    const waiting = within(screen.getByRole('region', {name: 'Demo · σε αναμονή'}));
    expect(waiting.getAllByRole('listitem')).toHaveLength(12);
    fireEvent.click(waiting.getByRole('button', {name: /Όλα \(/}));
    expect(waiting.getAllByRole('listitem').length).toBeGreaterThan(12);
  });
});

describe('ScanApp sending, an instrument not used', () => {
  it('sends without counting a use for an unticked limited-use instrument', async () => {
    renderPage(<ScanApp onLogout={() => undefined} />, {
      path: '/scan/send',
      signedIn: {id: 'u-or', name: 'Νοσηλεύτρια Χειρουργείου', role: 'DEPARTMENT', department: 'Χειρουργείο'},
    });
    typeBarcode('S000321');
    const lives = within(screen.getByRole('region', {name: 'Καταγραφή χρήσης'}));
    const ticks = lives.getAllByRole('checkbox', {name: /Χρησιμοποιήθηκε:/});
    for (const tick of ticks) fireEvent.click(tick);
    expect(lives.getAllByText('χωρίς χρήση').length).toBe(ticks.length);
  });
});

describe('ScanApp: «Το QR μου» for a department', () => {
  const nurse = {id: 'u-or', name: 'Νοσηλεύτρια Χειρουργείου', role: 'DEPARTMENT' as const, department: 'Χειρουργείο'};

  it('is the first station of a department person, and draws their QR', async () => {
    renderPage(<ScanApp onLogout={() => undefined} />, {path: '/scan', signedIn: nurse});
    const tiles = within(screen.getByRole('navigation', {name: 'Αρχική'})).getAllByRole('button');
    expect(tiles[0]).toHaveTextContent('Το QR μου');
    fireEvent.click(tiles[0]);
    expect(await screen.findByRole('img', {name: 'QR υπογραφής παράδοσης'})).toBeInTheDocument();
    expect(screen.getByText('Αλλάζει κάθε 30 δευτερόλεπτα και ισχύει μία φορά.')).toBeInTheDocument();
  });

  it('is a station of Sterilization too, shown at the department', async () => {
    renderPage(<ScanApp onLogout={() => undefined} />, {path: '/scan'});
    fireEvent.click(screen.getByRole('button', {name: /Το QR μου/}));
    expect(await screen.findByRole('img', {name: 'QR υπογραφής παράδοσης'})).toBeInTheDocument();
    expect(screen.getByText('Δείξτε το στο τμήμα για να υπογράψετε την παράδοση.')).toBeInTheDocument();
  });
});

describe('ScanApp: a handover signed with the other person’s QR', () => {
  it('receipt: the QR of the person handing over signs in place of their password', async () => {
    renderPage(<ScanApp onLogout={() => undefined} />, {path: '/scan/receive'});
    typeBarcode('S000327');
    fireEvent.click(screen.getByRole('button', {name: 'Συνέχεια · 1'}));
    expect(screen.getByText('Σάρωση QR του άλλου προσώπου')).toBeInTheDocument();
    // A Set's barcode is not a signature.
    typeBarcode('S000321');
    expect(await screen.findByText(/Σαρώστε το QR από το κινητό του άλλου προσώπου/)).toBeInTheDocument();
    // The Demo person of Αίθουσα Τοκετών shows their QR.
    typeBarcode('SURGITRACK-PASS:DEMO:TK1042');
    expect(await screen.findByText('TK1042')).toBeInTheDocument();
    expect(screen.getByRole('button', {name: /Ολοκλήρωση παραλαβής · 1/})).toBeEnabled();
  });

  it('pickup at the department: the Sterilization person’s QR signs in place of their password', async () => {
    const theatre = {id: 'u-or', name: 'Νοσηλεύτρια', role: 'DEPARTMENT' as const, department: 'Χειρουργείο'};
    renderPage(<ScanApp onLogout={() => undefined} />, {path: '/scan/pickup', signedIn: theatre});
    typeBarcode('S000322');
    fireEvent.click(screen.getByRole('button', {name: 'Συνέχεια · 1'}));
    expect(screen.getByText('Σάρωση QR του άλλου προσώπου')).toBeInTheDocument();
    typeBarcode('SURGITRACK-PASS:DEMO:ST1001');
    expect(await screen.findByText('ST1001')).toBeInTheDocument();
    expect(screen.getByRole('button', {name: /Ολοκλήρωση παραλαβής · 1/})).toBeEnabled();
  });
});

describe('ScanApp lookup: the answer for an instrument in a Set', () => {
  it('takes the Set’s expiry: an instrument of an expired Set is not «ready to use»', () => {
    renderPage(<ScanApp onLogout={() => undefined} />, {path: '/scan/lookup'});
    typeBarcode('S000323');
    expect(within(screen.getByRole('article')).getByRole('status')).toHaveTextContent('Η αποστείρωση έληξε');
    // The Set's first instrument: it carries no expiry of its own, the Set does.
    typeBarcode('T001228');
    const card = screen.getByRole('article');
    expect(within(card).getByText(/Σετ S000323/)).toBeInTheDocument();
    expect(within(card).getByRole('status')).toHaveTextContent('Η αποστείρωση έληξε');
  });
});
