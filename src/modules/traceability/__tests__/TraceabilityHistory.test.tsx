import {fireEvent, screen, within} from '@testing-library/react';
import {describe, expect, it} from 'vitest';
import {renderPage} from '../../../test/renderPage';
import TraceabilityPage from '../TraceabilityPage';

// Both tests draw the whole demo history (hundreds of rows), which takes several seconds on a CI runner.
describe('Traceability › All movements', {timeout: 15_000}, () => {
  it('shows the hospital history as a tab of Traceability', () => {
    renderPage(<TraceabilityPage />, {path: '/traceability?tab=history'});
    // Role queries are scoped: the history list has hundreds of rows, and a search over the whole page is slow.
    const tabs = screen.getByRole('tablist');
    expect(within(tabs).getByRole('tab', {name: /Όλες οι κινήσεις/})).toHaveAttribute('aria-selected', 'true');
    // The explanation is the tooltip of «Οι εγγραφές δεν αλλάζουν»; the download sits on the search line.
    expect(screen.getByText('Οι εγγραφές δεν αλλάζουν').closest('small')).toHaveAttribute(
      'title',
      'Αμετάβλητο ιστορικό παραδόσεων, παραλαβών, ελέγχων και μετακινήσεων.',
    );
    // Looked for in the search line only: every row of the list is a button too, and a search over all of them is slow.
    const searchLine = document.querySelector('.movement-filter-bar') as HTMLElement;
    expect(within(searchLine).getByRole('button', {name: /Λήψη/})).toBeInTheDocument();
    expect([...document.querySelectorAll('h1')].map(h => h.textContent)).toEqual(['Ιχνηλάτηση']);
  });

  it('opens a movement in the search with its barcode', () => {
    renderPage(<TraceabilityPage />, {path: '/traceability?tab=history'});
    const row = document.querySelector('.ledger-row') as HTMLElement;
    fireEvent.click(row);
    fireEvent.click(screen.getByRole('link', {name: /^Ιχνηλάτηση$/}));
    // The item in the card beside the list.
    expect(screen.getByRole('link', {name: /Καρτέλα (Σετ|εργαλείου)/})).toBeInTheDocument();
    expect(document.querySelector('.trace-item-head .mono')?.textContent).toMatch(/^[ST]\d+/);
  });
});
