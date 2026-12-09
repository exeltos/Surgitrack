import type {ReactNode} from 'react';
import {render, screen, fireEvent, within} from '@testing-library/react';
import {MemoryRouter} from 'react-router-dom';
import {beforeEach, describe, expect, it, vi} from 'vitest';
import {AppPreferencesProvider} from '../../AppPreferences';
import {LibraryStoreProvider} from '../../LibraryStore';
import {SurgiProvider} from '../../../store/SurgiStore';
import HelpCenter from '../HelpCenter';
import ScreenPreview from '../ScreenPreview';
import {sectionImages} from '../helpManual';

const setup = (role: string, path: string, children: ReactNode) => {
  sessionStorage.setItem('surgitrack-demo-role', role);
  return render(
    <MemoryRouter initialEntries={[path]}>
      <AppPreferencesProvider>
        <LibraryStoreProvider>
          <SurgiProvider dataMode="DEMO">{children}</SurgiProvider>
        </LibraryStoreProvider>
      </AppPreferencesProvider>
    </MemoryRouter>,
  );
};

describe('Help Center', () => {
  beforeEach(() => {
    sessionStorage.clear();
    localStorage.clear();
  });

  it('opens on the current screen and shows only the sections of the role', () => {
    setup(
      'DEPARTMENT',
      '/department',
      <HelpCenter onClose={() => {}} screens={['/department', '/issues', '/movements']} />,
    );
    expect(screen.getByRole('heading', {level: 1, name: 'Σετ εργαλείων τμήματος'})).toBeInTheDocument();
    expect(screen.getByText('Τρέχουσα οθόνη')).toBeInTheDocument();
    expect(screen.queryByText('SurgiTrack Studio')).not.toBeInTheDocument();
    expect(screen.queryByText('Stock εργαλείων')).not.toBeInTheDocument();
  });

  it('shows every chapter on one page, moves to the next section, shows the glossary and closes', () => {
    const onClose = vi.fn();
    setup('ADMIN', '/tools', <HelpCenter onClose={onClose} screens={['/overview', '/tools', '/sets', '/reports']} />);
    expect(screen.getByRole('heading', {level: 1, name: 'Όλα τα εργαλεία'})).toBeInTheDocument();
    // Related sections are links at the end of the article.
    const related = screen.getByRole('group', {name: 'Σχετικές ενότητες'});
    fireEvent.click(within(related).getByRole('button', {name: /Σετ εργαλείων/}));
    expect(screen.getByRole('heading', {level: 1, name: 'Σετ εργαλείων'})).toBeInTheDocument();
    fireEvent.click(screen.getAllByRole('button', {name: /^Όλα τα εργαλεία$/})[0]);
    // Every chapter is on the page at once: no chapter tabs to click through.
    expect(screen.getByRole('heading', {level: 2, name: 'Τύπος χρήσης'})).toBeInTheDocument();
    // The footer goes on to the next section of the list.
    const footer = document.querySelector('.manual-chapter-footer') as HTMLElement;
    const buttons = within(footer).getAllByRole('button');
    const next = buttons[buttons.length - 1];
    const nextTitle = next.textContent || '';
    fireEvent.click(next);
    expect(screen.getByRole('heading', {level: 1, name: nextTitle})).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', {name: 'Ορολογία'}));
    expect(screen.getByText('Όριο χρήσεων')).toBeInTheDocument();
    fireEvent.keyDown(window, {key: 'Escape'});
    expect(onClose).toHaveBeenCalled();
  });

  it('explains the record card on detail pages and leaves out screens the user cannot open', () => {
    setup(
      'DEPARTMENT',
      '/tools/t1',
      <HelpCenter onClose={() => {}} screens={['/department', '/issues', '/movements']} />,
    );
    expect(screen.getByRole('heading', {level: 1, name: 'Καρτέλα Σετ / εργαλείου'})).toBeInTheDocument();
    expect(screen.queryByRole('button', {name: /Εργαλεία$/})).not.toBeInTheDocument();
  });

  it('shows the platform admin only the pages open outside a hospital', () => {
    setup('ADMIN', '/studio', <HelpCenter onClose={() => {}} screens={['/studio', '/hospitals']} />);
    expect(screen.getByRole('heading', {level: 1, name: 'Ρυθμίσεις'})).toBeInTheDocument();
    expect(screen.queryByText('Επισκόπηση')).not.toBeInTheDocument();
    expect(screen.queryByText('Αποστείρωση')).not.toBeInTheDocument();
    expect(screen.queryByText('Καρτέλα Σετ / εργαλείου')).not.toBeInTheDocument();
  });

  it('starts with the getting-started guide and gives the admin the go-live path', () => {
    setup(
      'ADMIN',
      '/',
      <HelpCenter onClose={() => {}} screens={['/overview', '/tools', '/sets', '/hospital', '/studio']} />,
    );
    const nav = screen.getByRole('navigation');
    expect(within(nav).getAllByRole('button')[0]).toHaveTextContent('Ξεκινώντας');
    fireEvent.click(within(nav).getByRole('button', {name: /Στήσιμο νοσοκομείου/}));
    expect(screen.getByRole('heading', {level: 1, name: 'Στήσιμο νοσοκομείου'})).toBeInTheDocument();
    // A guide is not a screen: no screen to open.
    expect(screen.queryByRole('button', {name: /Άνοιγμα οθόνης/})).not.toBeInTheDocument();
    // Screens opened from Instruments and Sets are listed with them.
    expect(within(nav).getByRole('button', {name: /Μαζική εισαγωγή/})).toBeInTheDocument();
    expect(within(nav).getByRole('button', {name: /Έλεγχος ονομασιών/})).toBeInTheDocument();
  });

  it('opens on the name check rather than the record card', () => {
    setup('ADMIN', '/tools/names', <HelpCenter onClose={() => {}} screens={['/overview', '/tools', '/sets']} />);
    expect(screen.getByRole('heading', {level: 1, name: 'Έλεγχος ονομασιών'})).toBeInTheDocument();
  });

  it('shows department users the start guide but not the admin guides', () => {
    setup(
      'DEPARTMENT',
      '/department',
      <HelpCenter onClose={() => {}} screens={['/department', '/issues', '/movements']} />,
    );
    const nav = screen.getByRole('navigation');
    expect(within(nav).getByRole('button', {name: /Ξεκινώντας/})).toBeInTheDocument();
    expect(within(nav).queryByRole('button', {name: /Στήσιμο νοσοκομείου/})).not.toBeInTheDocument();
    expect(within(nav).queryByRole('button', {name: /Μαζική εισαγωγή/})).not.toBeInTheDocument();
  });

  it('tells who to contact for support', () => {
    setup('DEPARTMENT', '/department', <HelpCenter onClose={() => {}} screens={['/department']} />);
    fireEvent.click(screen.getByRole('button', {name: 'Υποστήριξη'}));
    expect(screen.getByRole('heading', {level: 1, name: 'Χρειάζεστε βοήθεια;'})).toBeInTheDocument();
    expect(screen.getByRole('link', {name: 'info@exeltos.com'})).toHaveAttribute('href', 'mailto:info@exeltos.com');
    expect(screen.getByRole('link', {name: /Αποστολή email/}).getAttribute('href')).toMatch(
      /^mailto:info@exeltos\.com\?subject=/,
    );
  });
});

describe('Screen preview images', () => {
  it('tries the English shot first in English and the Greek one in Greek', () => {
    expect(sectionImages('/overview', 'el', '/')).toEqual(['/help/overview.jpg']);
    expect(sectionImages('/department/home', 'en', '/')).toEqual([
      '/help/department-home-en.jpg',
      '/help/department-home.jpg',
    ]);
  });

  it('falls back to the Greek shot when the English one is missing, and hides when none loads', () => {
    const {container} = render(
      <ScreenPreview
        sources={sectionImages('/overview', 'en', '/')}
        title="Overview"
        lang="en"
        onOpenChange={() => {}}
      />,
    );
    const img = () => container.querySelector('img');
    expect(img()).toHaveAttribute('src', '/help/overview-en.jpg');
    fireEvent.error(img() as HTMLImageElement);
    expect(img()).toHaveAttribute('src', '/help/overview.jpg');
    fireEvent.error(img() as HTMLImageElement);
    expect(img()).toBeNull();
  });
});
