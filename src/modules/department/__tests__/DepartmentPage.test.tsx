import {fireEvent, screen} from '@testing-library/react';
import {describe, expect, it} from 'vitest';
import {useSurgi} from '../../../store/SurgiStore';
import {renderPage} from '../../../test/renderPage';
import DepartmentPage from '../DepartmentPage';

/** Gives the next not yet relabelled Set of the Χειρουργείο, or instrument inside one, a new barcode. */
function Relabel() {
  const {sets, tools, reissueBarcode} = useSurgi();
  const ids = new Set(sets.filter(set => set.department === 'Χειρουργείο').map(set => set.id));
  const next =
    sets.find(set => ids.has(set.id) && !set.legacyBarcodes?.length) ??
    tools.find(tool => tool.setId && ids.has(tool.setId) && !tool.legacyBarcodes?.length);
  return (
    <button
      type="button"
      disabled={!next}
      onClick={() => next && reissueBarcode('setId' in next ? 'TOOL' : 'SET', next.id)}
    >
      relabel
    </button>
  );
}

const department = {
  id: 'u-or',
  name: 'Νοσηλεύτρια Χειρουργείου',
  role: 'DEPARTMENT' as const,
  department: 'Χειρουργείο',
};

describe('Department page', () => {
  it('shows only the Sets at /department, without a Sets / instruments switch', () => {
    renderPage(<DepartmentPage />, {path: '/department', signedIn: department});
    expect(screen.getByText('ΣΕΤ ΕΡΓΑΛΕΙΩΝ')).toBeInTheDocument();
    expect(document.querySelector('.department-category-tabs')).toBeNull();
  });

  it('shows the standalone instruments at /department/tools', () => {
    renderPage(<DepartmentPage />, {path: '/department/tools', signedIn: department});
    expect(screen.getByText('ΜΕΜΟΝΩΜΕΝΑ ΕΡΓΑΛΕΙΑ')).toBeInTheDocument();
  });

  it('lets someone viewing a department from the Overview switch to its instruments on the same page', () => {
    renderPage(<DepartmentPage />, {path: '/overview/department?d=Χειρουργείο'});
    fireEvent.click(screen.getByRole('button', {name: /Μεμονωμένα εργαλεία/}));
    expect(screen.getByText('ΜΕΜΟΝΩΜΕΝΑ ΕΡΓΑΛΕΙΑ')).toBeInTheDocument();
  });

  it('counts on the Sets page the open problems reported on instruments inside its Sets', () => {
    renderPage(<DepartmentPage />, {path: '/department', signedIn: department});
    // Demo Χειρουργείο: 1 open report names a Set, 3 more name an instrument inside one of its Sets.
    expect(screen.getByRole('button', {name: /Ανοικτές εκκρεμότητες/}).textContent).toContain('4');
  });

  it('keeps counting an open problem after its Set or instrument gets a new barcode', () => {
    renderPage(
      <>
        <Relabel />
        <DepartmentPage />
      </>,
      {path: '/department', signedIn: department},
    );
    const relabel = screen.getByRole('button', {name: 'relabel'});
    while (!(relabel as HTMLButtonElement).disabled) fireEvent.click(relabel);
    expect(screen.getByRole('button', {name: /Ανοικτές εκκρεμότητες/}).textContent).toContain('4');
  });

  it('offers the department the same filters as Sterilization: company, limit of uses, usage and expiry', () => {
    renderPage(<DepartmentPage />, {path: '/department/tools', signedIn: department});
    const rows = () =>
      document.querySelectorAll('.department-assets-panel a, .department-assets-panel button.department-row').length;
    const before = rows();
    fireEvent.click(screen.getByRole('button', {name: /Φίλτρα/}));
    const selects = screen.getAllByRole('combobox') as HTMLSelectElement[];
    const texts = selects.map(s => s.options[0].textContent);
    expect(texts).toEqual(
      expect.arrayContaining(['Όλες οι εταιρείες', 'Με ή χωρίς όριο', 'Όλοι οι τύποι χρήσης', 'Κάθε λήξη']),
    );
    const limit = selects.find(s => s.options[0].textContent === 'Με ή χωρίς όριο')!;
    fireEvent.change(limit, {target: {value: 'LIMITED'}});
    expect(rows()).toBeLessThanOrEqual(before);
  });
});
