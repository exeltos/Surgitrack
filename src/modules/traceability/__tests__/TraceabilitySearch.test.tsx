import {fireEvent, screen, within} from '@testing-library/react';
import {describe, expect, it} from 'vitest';
import {renderPage} from '../../../test/renderPage';
import TraceabilityPage from '../TraceabilityPage';

const field = () => screen.getByRole('searchbox', {name: 'Barcode (S…, T…) ή όνομα Σετ/εργαλείου'});

describe('TraceabilityPage search', () => {
  it('shows every Set and instrument a typed name fits, in the list, and opens the one picked', () => {
    renderPage(<TraceabilityPage />, {path: '/traceability'});
    // Accents and case aside: «ορθοπεδικό» fits «ΟΡΘΟΠΕΔΙΚΟ».
    fireEvent.change(field(), {target: {value: 'ορθοπεδικό'}});
    // Enter with several does not open the first: they stay in the list to choose from.
    fireEvent.keyDown(field(), {key: 'Enter'});
    fireEvent.submit(field().closest('form')!);
    const found = screen.getByRole('region', {name: /Βρέθηκαν \d+ — διαλέξτε ένα/});
    const rows = within(found).getAllByRole('button');
    expect(rows.length).toBeGreaterThan(1);
    expect(screen.queryByRole('link', {name: /Καρτέλα (Σετ|εργαλείου)/})).toBeNull();
    // The list below says them: no second list over it.
    expect(screen.queryByRole('listbox', {name: 'Προτάσεις'})).toBeNull();
    const barcode = rows[0].querySelector('b')!.textContent!;
    fireEvent.click(rows[0]);
    expect(screen.getByRole('link', {name: /Καρτέλα (Σετ|εργαλείου)/})).toBeInTheDocument();
    expect(document.querySelector('.trace-item-head .mono')?.textContent).toBe(barcode);
  });

  it('opens the one item a typed name fits', () => {
    renderPage(<TraceabilityPage />, {path: '/traceability'});
    fireEvent.change(field(), {target: {value: '000321'}});
    expect(screen.queryByRole('region', {name: /Βρέθηκαν/})).toBeNull();
    fireEvent.submit(field().closest('form')!);
    expect(document.querySelector('.trace-item-head .mono')?.textContent).toBe('S000321');
  });

  it('offers the items that moved last, as a list, before anything is typed', () => {
    renderPage(<TraceabilityPage />, {path: '/traceability'});
    const recent = screen.getByRole('region', {name: 'Κινήθηκαν πρόσφατα'});
    expect(recent.querySelectorAll('li').length).toBeGreaterThan(0);
    expect(screen.queryByRole('region', {name: 'Ιστορικό'})).toBeNull();
  });

  it('keeps the last searches in the empty field, not in the list', () => {
    renderPage(<TraceabilityPage />, {path: '/traceability'});
    fireEvent.change(field(), {target: {value: 'S000341'}});
    fireEvent.submit(field().closest('form')!);
    fireEvent.change(field(), {target: {value: ''}});
    fireEvent.blur(field());
    expect(screen.queryByRole('list', {name: 'Πρόσφατες αναζητήσεις'})).toBeNull();
    fireEvent.focus(field());
    const menu = screen.getByRole('list', {name: 'Πρόσφατες αναζητήσεις'});
    // Tab from the field to a recent search keeps the menu open.
    const button = within(menu).getByRole('button', {name: /S000341/});
    fireEvent.blur(field(), {relatedTarget: button});
    expect(screen.getByRole('list', {name: 'Πρόσφατες αναζητήσεις'})).toBeInTheDocument();
    fireEvent.click(within(menu).getByRole('button', {name: /S000341/}));
    expect(document.querySelector('.trace-item-head .mono')?.textContent).toBe('S000341');
  });
});
