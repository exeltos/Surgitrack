import type {ReactNode} from 'react';
import {act, fireEvent, render, screen, within} from '@testing-library/react';
import {MemoryRouter} from 'react-router-dom';
import {beforeEach, describe, expect, it} from 'vitest';
import {AppPreferencesProvider} from '../../../core/AppPreferences';
import {LibraryStoreProvider} from '../../../core/LibraryStore';
import {SurgiProvider, useSurgi} from '../../../store/SurgiStore';
import type {SurgiStoreValue} from '../../../store/types';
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
let store: SurgiStoreValue;
const Probe = () => {
  store = useSurgi();
  return null;
};
const changes = () => screen.getByRole('list', {name: 'Αλλαγές εξοπλισμού'});

describe('the overview: where an activity row opens', () => {
  beforeEach(() => {
    sessionStorage.clear();
    localStorage.clear();
    sessionStorage.setItem('surgitrack-demo-role', 'ADMIN');
  });

  it('opens a retired instrument’s sheet, and the history of a deleted one showing its own movements', () => {
    render(
      <>
        <Probe />
        <HospitalOverviewPage />
      </>,
      {wrapper: Wrapper},
    );
    const [retired, deleted] = store.tools.filter(t => t.mode === 'STOCK' || t.mode === 'STANDALONE');
    act(() => store.retireForWear(retired.id, 'Κατεστραμμένο'));
    act(() => store.deleteTool(deleted.id));
    // A retired instrument has no card: its row opens its sheet.
    fireEvent.click(within(changes()).getByRole('button', {name: new RegExp(retired.barcode)}));
    expect(document.querySelector('iframe')!.getAttribute('title')).toMatch(new RegExp(`^${retired.barcode} · `));
    fireEvent.click(screen.getByRole('button', {name: 'Κλείσιμο'}));
    // A deleted one: the history, searched by its barcode.
    fireEvent.click(screen.getByRole('tab', {name: /Όλες οι κινήσεις/}));
    const all = screen.getByRole('list', {name: 'Τελευταίες κινήσεις'});
    const row = within(all).getByRole('link', {name: new RegExp(deleted.barcode)});
    expect(row.getAttribute('href')).toMatch(new RegExp(`^/traceability\\?tab=history&preset=1&q=${deleted.barcode}$`));
  });
});
