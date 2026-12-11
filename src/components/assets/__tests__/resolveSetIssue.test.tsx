import type {ReactNode} from 'react';
import {MemoryRouter} from 'react-router-dom';
import {act, fireEvent, render, screen} from '@testing-library/react';
import {beforeEach, describe, expect, it} from 'vitest';
import {LibraryStoreProvider} from '../../../core/LibraryStore';
import {SurgiProvider, useSurgi} from '../../../store/SurgiStore';
import {canRetireNow, isMovable} from '../../../core/replacements';
import ResolveIssueDialog from '../ResolveIssueDialog';

let store: ReturnType<typeof useSurgi>;
function Harness() {
  store = useSurgi();
  const set = store.sets.find(s => canRetireNow(s) && store.tools.some(t => t.setId === s.id));
  const issue = set && store.issues.find(i => i.asset.startsWith(`${set.barcode} `) && i.status === 'OPEN');
  return set && issue ? <ResolveIssueDialog issue={issue} set={set} onClose={() => undefined} /> : null;
}
const wrapper = ({children}: {children: ReactNode}) => (
  <MemoryRouter>
    <LibraryStoreProvider>
      <SurgiProvider dataMode="DEMO">{children}</SurgiProvider>
    </LibraryStoreProvider>
  </MemoryRouter>
);

describe('resolving a Set report', () => {
  beforeEach(() => {
    sessionStorage.clear();
    localStorage.clear();
    sessionStorage.setItem('surgitrack-demo-role', 'ADMIN');
  });

  it('can take the Set out of use: to the recycle bin, its instruments to the Stock, the report withdrawn', () => {
    render(<Harness />, {wrapper});
    // A Set that can leave use, with an open report of its own.
    const set = store.sets.find(s => canRetireNow(s) && store.tools.some(t => t.setId === s.id))!;
    act(() => store.reportSetIssue(set.id, [], 'Βλάβη', 'Καμμένο μοτέρ', []));
    const issue = store.issues.find(i => i.asset.startsWith(`${set.barcode} `) && i.status === 'OPEN')!;
    const members = store.tools.filter(t => t.setId === set.id).map(t => t.id);
    expect(screen.getByText('Το Σετ συνεχίζει να χρησιμοποιείται.')).toBeTruthy();
    fireEvent.click(screen.getByRole('radio', {name: /^Απόσυρση/}));
    fireEvent.click(screen.getByRole('button', {name: 'Απόσυρση'}));
    expect(store.sets.some(s => s.id === set.id)).toBe(false);
    expect(store.tools.filter(t => members.includes(t.id)).every(t => t.mode === 'STOCK' && !t.setId)).toBe(true);
    const closed = store.issues.find(i => i.id === issue.id)!;
    expect(closed.status).toBe('RESOLVED');
    expect(closed.note).toContain('Επίλυση: Αποσύρθηκε (Σετ)');
  });
});

function ServiceHarness() {
  store = useSurgi();
  const set = store.sets.find(s => isMovable(s) && store.issues.some(i => i.asset.startsWith(`${s.barcode} `)));
  const issue = set && store.issues.find(i => i.asset.startsWith(`${set.barcode} `) && i.status === 'OPEN');
  return set && issue ? <ResolveIssueDialog issue={issue} set={set} onClose={() => undefined} /> : null;
}

describe('sending for Service when assessing a report', () => {
  beforeEach(() => {
    sessionStorage.clear();
    localStorage.clear();
    sessionStorage.setItem('surgitrack-demo-role', 'ADMIN');
  });

  it('closes the report with that decision and sends the Set for Service', () => {
    const {rerender} = render(<ServiceHarness />, {wrapper});
    const set = store.sets.find(s => isMovable(s) && store.tools.some(t => t.setId === s.id))!;
    act(() => store.reportSetIssue(set.id, [], 'Βλάβη', 'Δεν κλειδώνει', []));
    rerender(<ServiceHarness />);
    const shown = store.sets.find(s => isMovable(s) && store.issues.some(i => i.asset.startsWith(`${s.barcode} `)))!;
    const issue = store.issues.find(i => i.asset.startsWith(`${shown.barcode} `) && i.status === 'OPEN')!;
    fireEvent.click(screen.getByRole('radio', {name: /^Αποστολή σε Service/}));
    fireEvent.click(screen.getByRole('button', {name: 'Αποστολή σε Service'}));
    expect(store.sets.find(s => s.id === shown.id)!.state).toBe('SERVICE');
    const closed = store.issues.find(i => i.id === issue.id)!;
    expect(closed.status).toBe('RESOLVED');
    expect(closed.note).toContain('Στάλθηκε σε Service');
    // Sending opens the Service record of its own, as from «Διαχείριση».
    expect(
      store.issues.some(i => i.asset.startsWith(`${shown.barcode} `) && i.status === 'OPEN' && i.type === 'Service'),
    ).toBe(true);
  });
});

describe('a lost Set', () => {
  beforeEach(() => {
    sessionStorage.clear();
    localStorage.clear();
    sessionStorage.setItem('surgitrack-demo-role', 'ADMIN');
  });

  it('cannot be withdrawn from its report: its missing instruments must not reach the Stock', () => {
    render(<Harness />, {wrapper});
    const set = store.sets.find(s => canRetireNow(s) && store.tools.some(t => t.setId === s.id))!;
    act(() => store.reportSetIssue(set.id, [], 'Βλάβη', 'Καμμένο μοτέρ', []));
    act(() => store.markLost('SET', set.id, 'Δεν επέστρεψε'));
    const lost = store.sets.find(s => s.id === set.id)!;
    expect(lost.state).toBe('LOST');
    const issue = store.issues.find(i => i.asset.startsWith(`${set.barcode} `) && i.status === 'OPEN')!;
    render(<ResolveIssueDialog issue={issue} set={lost} onClose={() => undefined} />, {wrapper});
    expect(screen.getAllByText('Όχι όσο το Σετ είναι δηλωμένο ως χαμένο.').length).toBeGreaterThan(0);
  });
});
