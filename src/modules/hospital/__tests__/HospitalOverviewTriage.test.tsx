import type {ReactNode} from 'react';
import {fireEvent, render, screen, within} from '@testing-library/react';
import {MemoryRouter} from 'react-router-dom';
import {beforeEach, describe, expect, it} from 'vitest';
import {AppPreferencesProvider} from '../../../core/AppPreferences';
import {LibraryStoreProvider} from '../../../core/LibraryStore';
import {SurgiProvider} from '../../../store/SurgiStore';
import HospitalOverviewPage from '../HospitalOverviewPage';

const Wrapper = ({children}: {children: ReactNode}) => (
  <MemoryRouter>
    <AppPreferencesProvider>
      <LibraryStoreProvider>
        <SurgiProvider dataMode="DEMO">{children}</SurgiProvider>
      </LibraryStoreProvider>
    </AppPreferencesProvider>
  </MemoryRouter>
);

describe('the overview: what needs attention', () => {
  beforeEach(() => {
    sessionStorage.clear();
    localStorage.clear();
    sessionStorage.setItem('surgitrack-demo-role', 'ADMIN');
  });

  it('comes first, one row per kind, each opening the list that holds what it counts', () => {
    render(<HospitalOverviewPage />, {wrapper: Wrapper});
    const list = screen.getByRole('list', {name: 'Χρειάζεται προσοχή'});
    const rows = within(list).getAllByRole('link');
    expect(rows.length).toBeGreaterThan(0);
    // The first card of the page.
    expect(list.closest('.dash-grid')?.firstElementChild).toBe(list.closest('section'));
    // Few uses left: the instrument list filtered on «few left»; none left: the one filtered on «finished».
    for (const row of rows) {
      const href = row.getAttribute('href') || '';
      if (/κοντά στο όριο χρήσεων/.test(row.textContent || '')) expect(href).toMatch(/\/(tools|sets)\?.*usage=LOW/);
      if (/εξαντλημένες χρήσεις/.test(row.textContent || '')) expect(href).toMatch(/\/(tools|sets)\?.*usage=EXHAUSTED/);
    }
    expect(
      within(list)
        .getAllByRole('link')
        .some(row => /κοντά στο όριο χρήσεων/.test(row.textContent || '')),
    ).toBe(true);
  });

  it('shows the changes to the equipment first, and every movement on request', () => {
    render(<HospitalOverviewPage />, {wrapper: Wrapper});
    expect(screen.getByRole('tab', {name: /Αλλαγές εξοπλισμού/})).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByRole('list', {name: 'Αλλαγές εξοπλισμού'})).toBeInTheDocument();
    expect(screen.queryByRole('list', {name: 'Τελευταίες κινήσεις'})).toBeNull();
    fireEvent.click(screen.getByRole('tab', {name: 'Όλες οι κινήσεις'}));
    expect(screen.getByRole('list', {name: 'Τελευταίες κινήσεις'})).toBeInTheDocument();
  });

  it('opens the activity on today and filters it by the days chosen, in place', () => {
    render(<HospitalOverviewPage />, {wrapper: Wrapper});
    const range = (name: RegExp) => screen.getByRole('button', {name});
    expect(range(/Σήμερα/)).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByText('Κινήσεις σήμερα.')).toBeInTheDocument();
    fireEvent.click(range(/14 ημέρες/));
    expect(range(/14 ημέρες/)).toHaveAttribute('aria-pressed', 'true');
    expect(range(/Σήμερα/)).toHaveAttribute('aria-pressed', 'false');
    expect(screen.getByText('Κινήσεις των τελευταίων 14 ημερών.')).toBeInTheDocument();
    expect(screen.getByRole('list', {name: 'Αλλαγές εξοπλισμού'})).toBeInTheDocument();
  });
});
