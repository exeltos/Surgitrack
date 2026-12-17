import {act, fireEvent, screen, within} from '@testing-library/react';
import {describe, expect, it} from 'vitest';
import {renderPage} from '../../../test/renderPage';
import {useSurgi} from '../../../store/SurgiStore';
import type {SurgiStoreValue} from '../../../store/types';
import SetDetailPage from '../SetDetailPage';

const admin = {id: 'u-admin', name: 'Διαχειριστής', role: 'ADMIN' as const, department: ''};
let store: SurgiStoreValue;
const Probe = () => {
  store = useSurgi();
  return null;
};
/** A complete Set at rest, in the Demo. */
const pickSet = () => {
  renderPage(<Probe />, {signedIn: admin});
  return store.sets.find(
    s =>
      s.state === 'IN_DEPARTMENT' &&
      store.tools.filter(t => t.setId === s.id).length === s.expected &&
      store.tools.filter(t => t.setId === s.id).length > 2,
  )!;
};
const open = (id: string) =>
  renderPage(
    <>
      <Probe />
      <SetDetailPage />
    </>,
    {path: `/sets/${id}`, route: '/sets/:id', signedIn: admin},
  );
const dialog = () => screen.queryByRole('dialog', {name: /λείπ|παραπάνω/});

describe('a Set whose instruments differ from its composition', () => {
  it('shows nothing for a complete Set', () => {
    const set = pickSet();
    open(set.id);
    expect(dialog()).toBeNull();
  });

  it('tells what happened on opening, and «Παραμονή ως έχει» makes its composition what it holds', () => {
    const set = pickSet();
    open(set.id);
    act(() => store.retireForWear(store.tools.find(t => t.setId === set.id)!.id, 'Κατεστραμμένο'));
    const box = dialog()!;
    expect(box).toBeInTheDocument();
    expect(within(box).getByText('Τι έγινε')).toBeInTheDocument();
    expect(within(box).getByText(/Απόσυρση/)).toBeInTheDocument();
    expect(within(box).getByRole('radio', {name: /Αντικατάσταση/})).toBeChecked();
    expect(within(box).getByRole('radio', {name: /Προσθήκη εργαλείου/})).toBeInTheDocument();
    fireEvent.click(within(box).getByRole('radio', {name: /Παραμονή ως έχει/}));
    fireEvent.click(within(box).getByRole('button', {name: 'Παραμονή ως έχει'}));
    const after = store.sets.find(s => s.id === set.id)!;
    expect(after.expected).toBe(store.tools.filter(t => t.setId === set.id).length);
    expect(dialog()).toBeNull();
  });

  it('«Αντικατάσταση» opens «Προσθήκη εργαλείων» searching for the one that left', () => {
    const set = pickSet();
    open(set.id);
    const tool = store.tools.find(t => t.setId === set.id && t.code)!;
    act(() => store.retireForWear(tool.id, 'Κατεστραμμένο'));
    const box = dialog()!;
    fireEvent.click(within(box).getByRole('button', {name: 'Συνέχεια'}));
    expect(screen.getByRole('dialog', {name: 'Προσθήκη εργαλείων στο Σετ'})).toBeInTheDocument();
    expect(screen.getByDisplayValue(tool.code)).toBeInTheDocument();
  });

  it('«Αργότερα» closes it', () => {
    const set = pickSet();
    open(set.id);
    act(() => store.retireForWear(store.tools.find(t => t.setId === set.id)!.id, 'Κατεστραμμένο'));
    fireEvent.click(within(dialog()!).getByRole('button', {name: 'Αργότερα'}));
    expect(dialog()).toBeNull();
  });
});
