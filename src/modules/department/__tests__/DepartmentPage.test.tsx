import {fireEvent, screen} from '@testing-library/react';
import {describe, expect, it} from 'vitest';
import {renderPage} from '../../../test/renderPage';
import DepartmentPage from '../DepartmentPage';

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
});
